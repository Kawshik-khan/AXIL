import { assertNotKilled, isFeatureEnabled } from "@/lib/safety-gate";
import { resolveImpersonationContext } from "@/lib/impersonation";
import { randomSuffix } from "@/lib/ids";
import { NextResponse } from "next/server";
import { ZodError } from "zod";
import { AppError, isAppError, PlatformAuthRequiredError, PlatformScopeRequiredError, PlatformPermissionDeniedError, ForbiddenError, FeatureNotEntitledError } from "@/lib/errors";
import {
  AUTH_COOKIE_NAME,
  PLATFORM_AUTH_COOKIE_NAME,
  verifyPlatformSessionToken,
  verifyStepUpToken,
  WORKSPACE_STEP_UP_PREFIX,
  verifyMobileAccessToken,
} from "@/lib/security";
import { AuthService } from "@/domains/auth/service";
import {
  RequestContext,
  PlatformContext,
  PlatformRole,
  hasPlatformPermission,
} from "@/lib/context";
import { db } from "@/infrastructure/db";
import { logger } from "@/lib/logger";
import {
  PERMISSIONS,
  PLATFORM_ROLE_PERMISSIONS,
} from "@/lib/permissions";
import { loadTenantRows } from "@/infrastructure/db/tenant-rows";
import { recordServerError } from "@/lib/ops-signals";
import { WorkspaceAccessService } from "@/domains/billing/workspace-access.service";

export function apiSuccess<T>(data: T, meta?: Record<string, unknown>, status = 200) {
  return NextResponse.json(
    {
      data,
      meta: {
        timestamp: new Date().toISOString(),
        ...meta,
      },
    },
    { status }
  );
}

export function apiError(error: unknown, requestId?: string) {
  // Next.js signals "this route is dynamic" by throwing during `next build`; it must propagate, not be logged as a 500
  if (typeof error === "object" && error !== null && (error as { digest?: unknown }).digest === "DYNAMIC_SERVER_USAGE") {
    throw error;
  }
  const reqId = requestId || `req_${randomSuffix()}`;

  if (isAppError(error)) {
    const retryAfter = error.details?.retry_after_sec;
    return NextResponse.json(
      {
        error: {
          code: error.code,
          message: error.message,
          details: error.details,
          request_id: reqId,
        },
      },
      {
        status: error.statusCode,
        ...(typeof retryAfter === "number" ? { headers: { "Retry-After": String(retryAfter) } } : {}),
      }
    );
  }

  // A Zod schema used with .parse() is a client error, not a server error.
  if (error instanceof ZodError) {
    return NextResponse.json(
      {
        error: {
          code: "VALIDATION_ERROR",
          message: "Request body is invalid.",
          details: { issues: error.issues.map((i) => ({ path: i.path.join("."), message: i.message })) },
          request_id: reqId,
        },
      },
      { status: 400 }
    );
  }

  // Unexpected failures: details go to the log only; the client gets a generic message and the request id to quote
  // (FX-17, audit L1). Internal messages used to reach clients, including configuration errors.
  recordServerError(); // counted for the monitoring job's ops alert (O6)
  logger.error("api.unhandled_error", {
    request_id: reqId,
    error: error instanceof Error ? error.message : String(error),
    stack: error instanceof Error ? error.stack?.split("\n").slice(0, 6).join(" | ") : undefined,
  });
  return NextResponse.json(
    {
      error: {
        code: "INTERNAL_SERVER_ERROR",
        message: "An unexpected server error occurred.",
        request_id: reqId,
      },
    },
    { status: 500 }
  );
}

export async function extractRequestContext(request: Request): Promise<RequestContext> {
  // Always generated here: a client-chosen id would let a caller forge log correlation or inject text into log lines
  const requestId = `req_${randomSuffix()}`;
  const impersonated = await resolveImpersonationContext(request, requestId, extractPlatformContext);
  const context = impersonated ?? (await resolveCallerContext(request, requestId));
  const mutating = !["GET", "HEAD", "OPTIONS"].includes(request.method.toUpperCase());

  if (impersonated?.impersonation) {
    if (mutating && impersonated.impersonation.mode === "READ_ONLY") {
      throw new ForbiddenError("This support session is read-only.");
    }
    if (mutating) {
      // The workspace sees every change made during a support session in its own audit log, attempts that then fail
      // (a denied permission, a bad body) included
      const auditId = `aud_imp_${randomSuffix()}`;
      db.createAuditLog({
        id: auditId,
        tenant_id: impersonated.tenant.id,
        actor_user_id: impersonated.impersonation.operator_user_id,
        action: "SUPPORT_SESSION_REQUEST",
        resource_type: "impersonation_session",
        resource_id: impersonated.impersonation.session_id,
        metadata: { method: request.method, path: new URL(request.url).pathname, operator_user_id: impersonated.impersonation.operator_user_id },
        created_at: new Date().toISOString(),
      });
      db.keepEvenIfRequestFails("audit_logs", auditId);
    }
    // Every impersonated request is logged (reads go to the log, not the store: GETs never write)
    logger.info("impersonation.request", {
      request_id: requestId,
      session_id: impersonated.impersonation.session_id,
      operator_user_id: impersonated.impersonation.operator_user_id,
      tenant_id: impersonated.tenant.id,
      method: request.method,
      path: new URL(request.url).pathname,
    });
  }

  // Workspace step-up (FX-97 Part A): only a workspace-scoped token issued to this user for their current session.
  // Never for a support session (the operator isn't the user) or a service token (no person to ask for a code).
  const stepUpHeader = request.headers.get("x-step-up-token");
  if (stepUpHeader && !impersonated && context.role !== "SERVICE") {
    const user = db.findUserById(context.user.id);
    const claims = user ? await verifyStepUpToken(stepUpHeader, user.id, user.session_version ?? 1) : null;
    // Only a token issued in this workspace; the action it names is checked by requireStepUp
    if (claims?.action?.startsWith(WORKSPACE_STEP_UP_PREFIX) && claims.tenantId === context.tenant.id) {
      context.stepUpVerified = true;
      context.stepUpAction = claims.action.slice(WORKSPACE_STEP_UP_PREFIX.length);
      context.stepUpJti = claims.jti;
    } else {
      context.stepUpVerified = false;
    }
  }

  const path = new URL(request.url).pathname;
  // Enforced platform controls (FX-34): a paused workspace can still read, but changes nothing, except signing its own
  // sessions out: a pause must never keep a lost phone signed in (ADR-130)
  if (mutating && !SIGN_OUT_PATHS.some((p) => p.test(path))) assertNotKilled(context.tenant.id);
  // Paywall (ADR-125): a workspace from the public sign-up can only finish setup and pay until its plan is paid. A
  // platform operator's support session is not the workspace using the product, so it is never held back.
  WorkspaceAccessService.assertAllowed(context.tenant.id, path, { bypass: Boolean(impersonated?.impersonation) });
  for (const [prefix, flag] of GATED_MODULES) {
    if (path.startsWith(prefix) && !isFeatureEnabled(flag, context.tenant.id)) {
      throw new FeatureNotEntitledError(flag);
    }
  }
  // Zero-hydration: what the route declared its handler reads synchronously (withStore's tenantRows), for the session's
  // tenant only, from Postgres into this request's working set; skipped for a caller the handler will refuse
  const declared = db.declaredTenantRows();
  if (declared && context.permissions.includes(declared.permission)) await loadTenantRows(context.tenant.id, declared.collections);
  return context;
}

/** Routes that only end the caller's own sessions. They stay usable while the platform has the workspace paused. */
const SIGN_OUT_PATHS: RegExp[] = [
  /^\/api\/v1\/auth\/mobile\/logout\/?$/,
  /^\/api\/v1\/auth\/mobile\/sessions\/[^/]+\/?$/,
  /^\/api\/v1\/auth\/sessions\/revoke-all\/?$/,
];

/** Experimental modules behind platform feature flags (FX-34 step 4). No flag defined means not gated. */
const GATED_MODULES: Array<[string, string]> = [
  ["/api/v1/autonomous/", "autonomous"],
  ["/api/v1/enterprise/", "enterprise"],
];

async function resolveCallerContext(request: Request, requestId: string): Promise<RequestContext> {

  // Check Authorization Bearer header
  let token: string | null = null;
  const authHeader = request.headers.get("authorization");
  if (authHeader && authHeader.startsWith("Bearer ")) {
    token = authHeader.substring(7);
    // The mobile app (ADR-130): its access token is honoured from this header only, never from a cookie
    const mobile = await verifyMobileAccessToken(token);
    if (mobile) return AuthService.resolveMobileRequestContext(mobile, requestId);
  }

  // Check Cookie if header is missing
  if (!token) {
    const cookieHeader = request.headers.get("cookie");
    if (cookieHeader) {
      const match = cookieHeader.match(new RegExp(`(?:^|;\\s*)${AUTH_COOKIE_NAME}=([^;]*)`));
      if (match) {
        token = decodeURIComponent(match[1]);
      }
    }
  }

  if (!token) {
    const devContext = devAuthBypassContext(request, requestId);
    if (devContext) return devContext;
    throw new AppError("AUTHENTICATION_REQUIRED", "No authentication session token provided.", 401);
  }

  // A presented token is always verified; an invalid or expired token is never replaced by a fallback identity (audit H1).
  return AuthService.resolveRequestContext(token, requestId);
}

/**
 * Local-development convenience, off by default (audit H1, ADR-103).
 * Applies only when NODE_ENV=development AND DEV_AUTH_BYPASS=1 AND the request carries no token at all.
 * Serves the request as the demo workspace owner (admin@commerceos.io) — never as a platform operator.
 */
const LOOPBACK_HOSTS = new Set(["localhost", "127.0.0.1", "[::1]"]);

const hostnameOf = (hostHeader: string): string => {
  try {
    return new URL(`http://${hostHeader}`).hostname;
  } catch {
    return "";
  }
};

function devAuthBypassContext(request: Request, requestId: string): RequestContext | null {
  if (process.env.NODE_ENV !== "development" || process.env.DEV_AUTH_BYPASS !== "1") {
    return null;
  }
  // `next dev` listens on every interface, and any site the developer visits can send simple cross-site requests.
  // Only same-machine, same-site requests get the bypass identity.
  if (!LOOPBACK_HOSTS.has(hostnameOf(request.headers.get("host") || new URL(request.url).host))) {
    return null;
  }
  const origin = request.headers.get("origin");
  if (request.headers.get("sec-fetch-site") === "cross-site" || (origin && !LOOPBACK_HOSTS.has(hostnameOf(origin.replace(/^https?:\/\//, ""))))) {
    return null;
  }
  const devTenant = db.findTenantById("ten_default_dhaka");
  const devUser = db.findUserByEmail("admin@commerceos.io");
  if (!devTenant || !devUser || devUser.status !== "ACTIVE" || !db.findMembership(devTenant.id, devUser.id)) {
    return null;
  }
  logger.warn("auth.dev_bypass_used", { request_id: requestId, tenant_id: devTenant.id });
  return {
    requestId,
    traceId: `trc_dev_${crypto.randomUUID()}`,
    user: {
      id: devUser.id,
      email: devUser.email,
      name: devUser.name,
      status: devUser.status,
    },
    tenant: {
      id: devTenant.id,
      name: devTenant.name,
      slug: devTenant.slug,
      currency: devTenant.currency,
      timezone: devTenant.timezone,
      language: devTenant.language,
      status: devTenant.status,
    },
    role: "OWNER",
    permissions: Object.values(PERMISSIONS),
    timestamp: new Date().toISOString(),
  };
}

export async function extractPlatformContext(request: Request): Promise<PlatformContext> {
  const requestId = `req_plat_${randomSuffix()}`;
  const clientTrace = request.headers.get("x-trace-id");
  // A caller-supplied trace id is kept only when it is a plain token, so it can't carry text into log lines
  const traceId = clientTrace && /^[A-Za-z0-9_-]{8,64}$/.test(clientTrace) ? clientTrace : `trc_plat_${randomSuffix()}`;

  let token: string | null = null;

  // 1. Check custom X-Platform-Token header
  const customHeader = request.headers.get("x-platform-token");
  if (customHeader) {
    token = customHeader;
  }

  // 2. Check Authorization Bearer header
  if (!token) {
    const authHeader = request.headers.get("authorization");
    if (authHeader && authHeader.startsWith("Bearer ")) {
      token = authHeader.substring(7);
    }
  }

  // 3. Check Platform Cookie
  if (!token) {
    const cookieHeader = request.headers.get("cookie");
    if (cookieHeader) {
      const match = cookieHeader.match(new RegExp(`(?:^|;\\s*)${PLATFORM_AUTH_COOKIE_NAME}=([^;]*)`));
      if (match) {
        token = decodeURIComponent(match[1]);
      }
    }
  }

  // Platform identity comes only from a verified platform session token. There is no header, query-flag, or
  // environment fallback that can grant a platform role in any environment (audit C3, H1; ADR-103).
  if (!token) {
    throw new PlatformAuthRequiredError("Platform session required. Please sign in at /super-admin/login.");
  }

  const claims = await verifyPlatformSessionToken(token);
  if (!claims) {
    throw new PlatformAuthRequiredError("Invalid or expired platform session. Please sign in again.");
  }

  const user = db.findUserById(claims.userId);
  if (!user || user.status !== "ACTIVE") {
    throw new PlatformAuthRequiredError("Platform operator account is suspended or not found.");
  }
  if (claims.sv !== (user.session_version ?? 1)) {
    throw new PlatformAuthRequiredError("This session was signed out. Please sign in again.");
  }

  // The role is resolved from the stored membership, not from the token, so deactivation or a role change
  // takes effect immediately instead of when the token expires.
  const membership = db.findPlatformMembershipByUserId(user.id);
  if (!membership || !membership.is_active) {
    throw new PlatformScopeRequiredError("Account is not an active platform operator.");
  }
  const platformRole = membership.role as PlatformRole;
  const permissions = PLATFORM_ROLE_PERMISSIONS[platformRole] || [];

  // Step-up is recognised only from a signed step-up token issued to this operator.
  let stepUpVerified = false;
  const stepUpHeader = request.headers.get("x-step-up-token");
  if (stepUpHeader) {
    const claims = await verifyStepUpToken(stepUpHeader, user.id, user.session_version ?? 1);
    // A workspace step-up token (enrolled with only the account password) never counts here (FX-97 Part A)
    stepUpVerified = Boolean(claims && !claims.action?.startsWith(WORKSPACE_STEP_UP_PREFIX));
  }

  return {
    requestId,
    traceId,
    scope: "PLATFORM",
    platformUser: {
      id: user.id,
      email: user.email,
      name: user.name,
      status: user.status as "ACTIVE" | "SUSPENDED" | "DEACTIVATED",
    },
    platformRole,
    permissions,
    mfaVerified: claims.mfaVerified === true,
    stepUpVerified,
    timestamp: new Date().toISOString(),
  };
}

