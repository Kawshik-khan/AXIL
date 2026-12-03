/**
 * Whether a mobile session may still be used (ADR-130). Kept apart from the services so AuthService (every request)
 * and MobileSessionService (sign-in, refresh) apply the same rule without importing each other.
 */
import type { MobileSessionRecord } from "@/types/mobile-auth";

export const MOBILE_SESSION_IDLE_DAYS = 30;
export const MOBILE_SESSION_ABSOLUTE_DAYS = 90;
export const DAY_MS = 24 * 60 * 60 * 1000;

/** Ended at `now`: revoked, or past its idle or absolute expiry. */
export function mobileSessionEnded(session: MobileSessionRecord, now = Date.now()): boolean {
  if (session.revoked_at) return true;
  return Date.parse(session.idle_expires_at) <= now || Date.parse(session.absolute_expires_at) <= now;
}

/**
 * The session exists, belongs to this user in this workspace, hasn't ended, and was started under the user's current
 * session_version ("sign out everywhere" ends it).
 */
export function mobileSessionUsable(
  session: MobileSessionRecord | undefined,
  userId: string,
  tenantId: string,
  sessionVersion: number,
  now = Date.now()
): session is MobileSessionRecord {
  if (!session) return false;
  if (session.user_id !== userId || session.tenant_id !== tenantId) return false;
  if (session.sv !== sessionVersion) return false;
  return !mobileSessionEnded(session, now);
}
