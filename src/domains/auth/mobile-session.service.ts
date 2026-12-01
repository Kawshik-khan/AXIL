/**
 * Mobile app sign-in, refresh and sign-out (ADR-130).
 *
 * - Sign-in runs the same password and authenticator checks as the web (AuthService.authenticatePassword /
 *   authenticateMfa) and then starts a mobile session instead of setting a cookie.
 * - The app gets a 15-minute access token and a refresh token `<session id>.<generation>.<secret>`. The secret is an
 *   HMAC (server key) of the session id, the generation and a per-session random seed, so it is never stored and the
 *   token of any earlier generation can still be recognised as genuine.
 * - Every refresh moves to the next generation. A genuine token of an earlier generation presented again means someone
 *   else may hold a copy: the session ends (REFRESH_REUSE). The one exception is the generation replaced in the last 30
 *   seconds, which answers 409 without ending anything, so two refresh calls racing on one phone don't sign it out.
 * - A session ends after 30 days without a refresh, 90 days after sign-in in any case, on sign-out, on "sign out
 *   everywhere" (session_version bump) and when the membership it started with is gone. Each user keeps at most 10 live
 *   phones per workspace.
 */
import { randomBytes, timingSafeEqual } from "crypto";
import { db, type MembershipRecord, type TenantRecord, type UserRecord } from "@/infrastructure/db";
import { AuthService } from "@/domains/auth/service";
import { AuditService } from "@/domains/audit/service";
import type { MfaMethod } from "@/domains/auth/workspace-mfa.service";
import {
  DAY_MS,
  MOBILE_SESSION_ABSOLUTE_DAYS,
  MOBILE_SESSION_IDLE_DAYS,
  mobileSessionEnded,
} from "@/domains/auth/mobile-session-policy";
import { keyedDigest, signMobileAccessToken, MOBILE_ACCESS_TOKEN_TTL_SECONDS } from "@/lib/security";
import {
  AppError,
  AuthenticationError,
  MembershipSuspendedError,
  NotFoundError,
  TenantSuspendedError,
  UserSuspendedError,
  ValidationError,
} from "@/lib/errors";
import type { RequestContext } from "@/lib/context";
import type { RoleName } from "@/lib/permissions";
import type {
  MobilePlatform,
  MobileSessionRecord,
  MobileSessionRevokedReason,
  MobileSessionView,
  MobileTokens,
} from "@/types/mobile-auth";

export interface MobileDevice {
  name: string;
  platform: MobilePlatform;
  app_version?: string;
}

export interface MobileSignIn {
  tokens: MobileTokens;
  user: { id: string; email: string; name: string };
  tenant: { id: string; name: string; slug: string; currency: string };
  role: RoleName;
}

export type MobileSignInStart = ({ mfa_required: false } & MobileSignIn) | { mfa_required: true; mfa_token: string };

export const MAX_MOBILE_SESSIONS_PER_USER = 10;
export const REFRESH_RACE_GRACE_MS = 30_000;
const DIGEST_PURPOSE = "mobile-refresh";
const SESSION_ID = /^mse_[a-f0-9]{24}$/;
const REFRESH_TOKEN = /^(mse_[a-f0-9]{24})\.(\d{1,9})\.([A-Za-z0-9_-]{43})$/;

/** Refused without saying whether the session exists or has ended (the caller may only know its id). */
function refreshRefused(): AppError {
  return new AppError("REFRESH_TOKEN_INVALID", "Please sign in again.", 401);
}

function sessionEndedError(): AppError {
  return new AppError("SESSION_EXPIRED", "This phone was signed out. Please sign in again.", 401);
}

/** The refresh secret of one generation of a session. */
function secretFor(session: Pick<MobileSessionRecord, "id" | "secret_seed">, generation: number): string {
  return Buffer.from(keyedDigest(DIGEST_PURPOSE, `${session.id}:${generation}:${session.secret_seed}`), "hex").toString("base64url");
}

function sameSecret(a: string, b: string): boolean {
  const x = Buffer.from(a);
  const y = Buffer.from(b);
  return x.length === y.length && x.length > 0 && timingSafeEqual(x, y);
}

const iso = (ms: number) => new Date(ms).toISOString();

export class MobileSessionService {
  /** Password step. With an authenticator turned on, the app sends the code to /auth/mobile/mfa/verify next. */
  public static async signIn(email: string, password: string, tenantId: string | undefined, device: MobileDevice): Promise<MobileSignInStart> {
    const checked = await AuthService.authenticatePassword(email, password, tenantId);
    if (checked.mfa_required) return checked;
    return { mfa_required: false, ...(await MobileSessionService.start(checked.user, checked.membership, checked.tenant, null, device)) };
  }

  /** Authenticator step: the pending token from signIn plus a code. */
  public static async completeMfa(mfaToken: string, code: string, device: MobileDevice): Promise<MobileSignIn> {
    const { user, membership, tenant, method } = await AuthService.authenticateMfa(mfaToken, code);
    return MobileSessionService.start(user, membership, tenant, method, device);
  }

  private static async start(
    user: UserRecord,
    membership: MembershipRecord,
    tenant: TenantRecord,
    method: MfaMethod | null,
    device: MobileDevice
  ): Promise<MobileSignIn> {
    const now = Date.now();
    // Over the limit: the least recently used phones are signed out to make room
    const live = db
      .getMobileSessionsForUser(tenant.id, user.id)
      .filter((s) => !mobileSessionEnded(s, now))
      .sort((a, b) => a.last_used_at.localeCompare(b.last_used_at));
    for (const old of live.slice(0, Math.max(0, live.length - (MAX_MOBILE_SESSIONS_PER_USER - 1)))) {
      MobileSessionService.end(old, "REPLACED", now, false);
    }

    const session: MobileSessionRecord = {
      id: `mse_${randomBytes(12).toString("hex")}`,
      tenant_id: tenant.id,
      user_id: user.id,
      device_name: device.name,
      platform: device.platform,
      app_version: device.app_version ?? null,
      membership_id: membership.id,
      secret_seed: randomBytes(32).toString("hex"),
      generation: 1,
      sv: user.session_version ?? 1,
      created_at: iso(now),
      last_used_at: iso(now),
      rotated_at: iso(now),
      idle_expires_at: iso(now + MOBILE_SESSION_IDLE_DAYS * DAY_MS),
      absolute_expires_at: iso(now + MOBILE_SESSION_ABSOLUTE_DAYS * DAY_MS),
    };
    db.createMobileSession(session);
    AuthService.recordLogin(user, membership, tenant, method, "mobile", { platform: device.platform });

    return {
      tokens: await MobileSessionService.tokensFor(session, user, membership.role),
      user: { id: user.id, email: user.email, name: user.name },
      tenant: { id: tenant.id, name: tenant.name, slug: tenant.slug, currency: tenant.currency },
      role: membership.role,
    };
  }

  /** The session id in a well-formed refresh token (for counting failed attempts per session). */
  public static sessionIdOf(refreshToken: string): string | null {
    return REFRESH_TOKEN.exec(refreshToken)?.[1] ?? null;
  }

  /**
   * Exchanges a refresh token for a new access token and a new refresh token. Everything sign-in checked is checked
   * again: the account, the membership and the workspace may have changed since.
   */
  public static async refresh(refreshToken: string, now = Date.now()): Promise<MobileSignIn> {
    const parsed = REFRESH_TOKEN.exec(refreshToken);
    if (!parsed) throw refreshRefused();
    const session = db.findMobileSession(parsed[1]);
    const generation = Number(parsed[2]);
    // Only a genuine token gets any answer about the session
    if (!session || generation < 1 || generation > session.generation || !sameSecret(parsed[3], secretFor(session, generation))) {
      throw refreshRefused();
    }
    if (mobileSessionEnded(session, now)) throw sessionEndedError();

    if (generation < session.generation) {
      if (generation === session.generation - 1 && now - Date.parse(session.rotated_at) < REFRESH_RACE_GRACE_MS) {
        throw new AppError("REFRESH_IN_PROGRESS", "This phone just refreshed its sign-in. Use the newest token.", 409);
      }
      MobileSessionService.end(session, "REFRESH_REUSE", now, true);
      throw refreshRefused();
    }

    const user = db.findUserById(session.user_id);
    if (!user) throw refreshRefused();
    if (user.status !== "ACTIVE") throw new UserSuspendedError();
    if ((user.session_version ?? 1) !== session.sv) {
      MobileSessionService.end(session, "SIGNED_OUT_EVERYWHERE", now, true);
      throw sessionEndedError();
    }
    const membership = db.findMembership(session.tenant_id, user.id);
    if (!membership || membership.id !== session.membership_id) {
      MobileSessionService.end(session, "ACCESS_REMOVED", now, true);
      throw new AuthenticationError("User is no longer a member of this workspace.");
    }
    if (membership.status === "SUSPENDED") throw new MembershipSuspendedError();
    const tenant = db.findTenantById(session.tenant_id);
    if (!tenant) throw new AuthenticationError("Associated workspace could not be found.");
    if (tenant.status !== "ACTIVE") throw new TenantSuspendedError(tenant.name);

    const updated = db.updateMobileSession(session.tenant_id, session.id, {
      generation: session.generation + 1,
      rotated_at: iso(now),
      last_used_at: iso(now),
      idle_expires_at: iso(Math.min(now + MOBILE_SESSION_IDLE_DAYS * DAY_MS, Date.parse(session.absolute_expires_at))),
    }) as MobileSessionRecord;

    return {
      tokens: await MobileSessionService.tokensFor(updated, user, membership.role),
      user: { id: user.id, email: user.email, name: user.name },
      tenant: { id: tenant.id, name: tenant.name, slug: tenant.slug, currency: tenant.currency },
      role: membership.role,
    };
  }

  /** The caller's live phones in this workspace. */
  public static list(ctx: RequestContext, now = Date.now()): MobileSessionView[] {
    return db
      .getMobileSessionsForUser(ctx.tenant.id, ctx.user.id)
      .filter((s) => !mobileSessionEnded(s, now))
      .sort((a, b) => b.last_used_at.localeCompare(a.last_used_at))
      .map((s) => ({
        id: s.id,
        device_name: s.device_name,
        platform: s.platform,
        app_version: s.app_version,
        created_at: s.created_at,
        last_used_at: s.last_used_at,
        current: s.id === ctx.mobileSessionId,
      }));
  }

  /** Signs out one of the caller's own phones. Another user's or another workspace's session is "not found". */
  public static revoke(ctx: RequestContext, sessionId: string): { revoked: boolean } {
    const session = SESSION_ID.test(sessionId) ? db.findMobileSession(sessionId) : undefined;
    if (!session || session.tenant_id !== ctx.tenant.id || session.user_id !== ctx.user.id) {
      throw new NotFoundError("Signed-in phone");
    }
    if (mobileSessionEnded(session)) return { revoked: false };
    MobileSessionService.end(session, sessionId === ctx.mobileSessionId ? "SIGNED_OUT" : "REVOKED_BY_USER", Date.now(), false, ctx.user.id);
    return { revoked: true };
  }

  /** Signs out the phone making this request. */
  public static signOutCurrent(ctx: RequestContext): { revoked: boolean } {
    if (!ctx.mobileSessionId) throw new ValidationError("This request didn't come from the mobile app.");
    return MobileSessionService.revoke(ctx, ctx.mobileSessionId);
  }

  private static end(
    session: MobileSessionRecord,
    reason: MobileSessionRevokedReason,
    now: number,
    keepOnFailure: boolean,
    actorUserId = session.user_id
  ): void {
    db.updateMobileSession(session.tenant_id, session.id, { revoked_at: iso(now), revoked_reason: reason });
    // A signed-out phone gets no more alerts (ADR-131)
    const devices = db.disablePushDevicesForSession(session.id, "SIGNED_OUT");
    const audit = AuditService.log({
      tenantId: session.tenant_id,
      actorUserId,
      action: reason === "REFRESH_REUSE" ? "MOBILE_SESSION_REUSE_DETECTED" : "MOBILE_SESSION_REVOKED",
      resourceType: "mobile_session",
      resourceId: session.id,
      metadata: { reason, platform: session.platform },
    });
    // The refresh request that found it answers 401, which would otherwise roll both changes back
    if (keepOnFailure) {
      db.keepEvenIfRequestFails("mobile_sessions", session.id);
      db.keepEvenIfRequestFails("audit_logs", audit.id);
      for (const d of devices) db.keepEvenIfRequestFails("push_devices", d.id);
    }
  }

  private static async tokensFor(session: MobileSessionRecord, user: UserRecord, role: RoleName): Promise<MobileTokens> {
    return {
      access_token: await signMobileAccessToken({
        userId: user.id,
        tenantId: session.tenant_id,
        role,
        email: user.email,
        name: user.name,
        sv: session.sv,
        sid: session.id,
      }),
      access_expires_in: MOBILE_ACCESS_TOKEN_TTL_SECONDS,
      refresh_token: `${session.id}.${session.generation}.${secretFor(session, session.generation)}`,
      session_id: session.id,
    };
  }
}
