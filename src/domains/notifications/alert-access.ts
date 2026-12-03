/**
 * Who may read or receive each owner alert (ADR-131, ADR-132). One table for the in-app alert list, push and the
 * decision whether an alert is worth recording at all: an alert is only for people whose role can see the data it
 * summarises.
 */
import { db } from "@/infrastructure/db";
import { PERMISSIONS, type Permission } from "@/lib/permissions";
import { RbacService } from "@/domains/rbac/service";
import { mobileSessionUsable } from "@/domains/auth/mobile-session-policy";
import type { NotificationAlertKey } from "@/types/notifications";
import type { MobileSessionRecord } from "@/types/mobile-auth";

export const ALERT_PERMISSION: Record<NotificationAlertKey, Permission> = {
  daily_summary: PERMISSIONS.ANALYTICS_READ,
  low_stock: PERMISSIONS.INVENTORY_READ,
  failed_deliveries: PERMISSIONS.SHIPMENTS_READ,
  cod_weekly: PERMISSIONS.PAYMENTS_READ,
  chat_escalated: PERMISSIONS.SOCIAL_CONVERSATION_READ,
  new_order_high_value: PERMISSIONS.ORDERS_READ,
  payment_failed: PERMISSIONS.PAYMENTS_READ,
};

export const ALERT_TITLES: Record<NotificationAlertKey, string> = {
  daily_summary: "Daily summary",
  low_stock: "Low stock",
  failed_deliveries: "Failed deliveries",
  cod_weekly: "Cash on delivery this week",
  chat_escalated: "A customer wants a person",
  new_order_high_value: "High-value order",
  payment_failed: "Payment failed",
};

/** Which app screen each alert opens. */
export const ALERT_ROUTES: Record<NotificationAlertKey, string> = {
  daily_summary: "reports",
  low_stock: "stock",
  failed_deliveries: "orders",
  cod_weekly: "reports",
  chat_escalated: "inbox",
  new_order_high_value: "orders",
  payment_failed: "alerts",
};

export const ALERT_KEYS = Object.keys(ALERT_PERMISSION) as NotificationAlertKey[];

export function isAlertKey(key: string): key is NotificationAlertKey {
  return key in ALERT_PERMISSION;
}

/** The alert keys a set of permissions may read. */
export function readableAlertKeys(permissions: readonly string[]): NotificationAlertKey[] {
  return ALERT_KEYS.filter((k) => permissions.includes(ALERT_PERMISSION[k]));
}

/**
 * Whether the person behind a mobile session may get this alert now: the session is live (same user, workspace,
 * session_version, membership record), the user is active, the membership isn't suspended, the workspace is active
 * and the role holds the alert's permission.
 */
export function sessionMayReceive(session: MobileSessionRecord | undefined, alertKey: NotificationAlertKey, now = Date.now()): boolean {
  return sessionHasPermission(session, ALERT_PERMISSION[alertKey], now);
}

/** sessionMayReceive for any permission (a scheduled report needs the permission of its report type). */
export function sessionHasPermission(session: MobileSessionRecord | undefined, permission: Permission, now = Date.now()): boolean {
  if (!session) return false;
  const user = db.findUserById(session.user_id);
  if (!user || user.status !== "ACTIVE") return false;
  if (!mobileSessionUsable(session, session.user_id, session.tenant_id, user.session_version ?? 1, now)) return false;
  if (db.findTenantById(session.tenant_id)?.status !== "ACTIVE") return false;
  const membership = db.findMembership(session.tenant_id, session.user_id);
  if (!membership || membership.status === "SUSPENDED" || membership.id !== session.membership_id) return false;
  return RbacService.getPermissionsForRole(membership.role).includes(permission);
}

/** Someone signed in to the mobile app in this workspace may read this alert (so it is worth recording). */
export function hasAppReader(tenantId: string, alertKey: NotificationAlertKey, now = Date.now()): boolean {
  return db.getMobileSessionsForTenant(tenantId).some((s) => sessionMayReceive(s, alertKey, now));
}
