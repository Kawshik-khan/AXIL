/**
 * Push notifications to the mobile app (ADR-131). A phone registers its Expo push token for its mobile session; owner
 * alerts are delivered to every registered phone whose user may see that alert.
 */
import type { MobilePlatform } from "@/types/mobile-auth";

export type PushDeviceDisabledReason =
  /** The phone's mobile session ended (signed out, revoked, expired). */
  | "SIGNED_OUT"
  /** The app removed its own registration. */
  | "REMOVED"
  /** Expo reported the token is no longer valid (app uninstalled, notifications turned off). */
  | "DEVICE_NOT_REGISTERED"
  /** The same token was registered again by another session (the phone signed in as someone else). */
  | "MOVED";

export interface PushDeviceRecord {
  id: string;
  tenant_id: string;
  user_id: string;
  /** The mobile session that registered it: the device only receives while that session is live. */
  mobile_session_id: string;
  platform: MobilePlatform;
  provider: "expo";
  /** The Expo push token, encrypted with CREDENTIALS_ENCRYPTION_KEY. */
  token_encrypted: string;
  /** keyedDigest of the token, to find a token registered again. */
  token_hash: string;
  /** Alert keys this user turned off on this phone. */
  muted_alerts: string[];
  enabled: boolean;
  disabled_reason?: PushDeviceDisabledReason;
  created_at: string;
  updated_at: string;
}

/** One alert to one phone. Sent at most once: a delivery left SENDING by a crashed worker becomes FAILED. */
export interface PushDeliveryRecord {
  id: string;
  tenant_id: string;
  alert_id: string;
  user_id: string;
  device_id: string;
  status: "SENDING" | "SENT" | "NOT_SENT" | "FAILED";
  reason?: string;
  /** Expo's ticket id: the push service accepted the message (not yet proof the phone got it). */
  ticket_id?: string;
  /** Expo's receipt, fetched later by the push-receipts job. */
  receipt?: "OK" | "ERROR";
  receipt_error?: string;
  receipt_checked_at?: string;
  created_at: string;
  sent_at?: string;
}

/** A registered phone as the app sees it (never the token). */
export interface PushDeviceView {
  id: string;
  platform: MobilePlatform;
  muted_alerts: string[];
  enabled: boolean;
  created_at: string;
}

/** How far one person has read the alert list in one workspace (ADR-132). One record per user and workspace. */
export interface AlertReadMarkerRecord {
  /** `arm_<tenant id>_<user id>` */
  id: string;
  tenant_id: string;
  user_id: string;
  /** Alerts created at or before this time count as read. */
  last_read_at: string;
  updated_at: string;
}

/** One alert as the app's list shows it. */
export interface AlertListItem {
  id: string;
  alert_key: string;
  title: string;
  text: string;
  route: string;
  created_at: string;
  read: boolean;
}
