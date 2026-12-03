/**
 * Mobile app sessions (ADR-130). A phone signs in once and keeps a refresh token; every API call uses a 15-minute
 * access token. One record per signed-in phone, so a phone can be signed out on its own.
 */
export type MobilePlatform = "ios" | "android";

export type MobileSessionRevokedReason =
  /** The phone signed itself out. */
  | "SIGNED_OUT"
  /** The user signed this phone out from another device. */
  | "REVOKED_BY_USER"
  /** An old refresh token was presented again: someone else may hold a copy, so the session ends. */
  | "REFRESH_REUSE"
  /** "Sign out everywhere" (the user's session_version was bumped). */
  | "SIGNED_OUT_EVERYWHERE"
  /** The user went over the per-user phone limit; the least recently used phone is signed out. */
  | "REPLACED"
  /** The membership the phone signed in with is gone (removed, or removed and invited again). */
  | "ACCESS_REMOVED";

export interface MobileSessionRecord {
  id: string;
  tenant_id: string;
  user_id: string;
  device_name: string;
  platform: MobilePlatform;
  app_version: string | null;
  /** The membership the phone signed in with; a removed-and-re-invited member gets a new one, which ends this session. */
  membership_id: string;
  /**
   * Random per-session value. A refresh token's secret is an HMAC (keyed by the server's CREDENTIALS_ENCRYPTION_KEY) of
   * the session id, the generation and this seed, so it is never stored, and any earlier generation's token can be
   * recognised as genuine (reuse) without keeping a list of old secrets. Useless without the server key.
   */
  secret_seed: string;
  /** Bumped on every refresh; a token of an earlier generation presented again means it was copied. */
  generation: number;
  /** The user's session_version when the phone signed in; a later bump ends this session. */
  sv: number;
  created_at: string;
  last_used_at: string;
  /** When the refresh token was last rotated. */
  rotated_at: string;
  /** No refresh after this: 30 days without use. Moves forward on every refresh, never past absolute_expires_at. */
  idle_expires_at: string;
  /** Sign in again after this, used or not (90 days). */
  absolute_expires_at: string;
  revoked_at?: string;
  revoked_reason?: MobileSessionRevokedReason;
}

/** What the app gets after signing in or refreshing. */
export interface MobileTokens {
  access_token: string;
  /** Seconds until access_token expires. */
  access_expires_in: number;
  refresh_token: string;
  session_id: string;
}

/** A signed-in phone as the user sees it (no token material). */
export interface MobileSessionView {
  id: string;
  device_name: string;
  platform: MobilePlatform;
  app_version: string | null;
  created_at: string;
  last_used_at: string;
  current: boolean;
}
