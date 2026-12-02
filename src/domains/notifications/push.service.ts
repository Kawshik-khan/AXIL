/**
 * Push notifications to the mobile app through Expo's push service (ADR-131).
 *
 * - Devices: a phone registers its Expo push token for its own mobile session (PushDeviceService below). The token is
 *   stored encrypted; a token registered again by another session moves there.
 * - Recipients: for each owner alert, every enabled device in the workspace whose mobile session is still live, whose
 *   user is active, still holds the same membership, has the permission that alert needs (alert-access.ts), and
 *   hasn't muted it.
 * - Sending: only with EXPO_ACCESS_TOKEN set. Without it every recipient gets a NOT_SENT delivery ("Push isn't set up
 *   on this server"); nothing claims success. Calls go through outboundRequest (SSRF guard).
 * - Each (alert, device) is sent at most once. A ticket only means Expo accepted the message; the push-receipts job
 *   fetches the receipt later and turns off devices Expo reports as no longer registered.
 * - The message carries the alert's own text (written without customer names or phone numbers) and ids for the app
 *   to open the right screen, nothing else.
 */
import { randomUUID } from "crypto";
import { db } from "@/infrastructure/db";
import { logger } from "@/lib/logger";
import { outboundRequest } from "@/lib/outbound-http";
import { decryptCredential, encryptCredential, keyedDigest } from "@/lib/security";
import { AuditService } from "@/domains/audit/service";
import { ALERT_PERMISSION, ALERT_ROUTES, ALERT_TITLES, isAlertKey, sessionHasPermission, sessionMayReceive } from "@/domains/notifications/alert-access";
import type { Permission } from "@/lib/permissions";
import { NotificationService } from "@/domains/notifications/notification.service";
import { ValidationError } from "@/lib/errors";
import type { RequestContext } from "@/lib/context";
import type { NotificationAlertKey } from "@/types/notifications";
import type { OwnerAlertRecord } from "@/types/owner-assistant";
import type { MobilePlatform } from "@/types/mobile-auth";
import type { PushDeliveryRecord, PushDeviceRecord, PushDeviceView } from "@/types/push";

const EXPO_SEND_URL = "https://exp.host/--/api/v2/push/send";
const EXPO_RECEIPTS_URL = "https://exp.host/--/api/v2/push/getReceipts";
/** Expo accepts at most 100 messages per send request and 1000 ids per receipts request. */
const SEND_BATCH = 100;
const RECEIPT_BATCH = 1000;
const TOKEN_DIGEST_PURPOSE = "push-token";
export const EXPO_PUSH_TOKEN = /^Expo(nent)?PushToken\[[A-Za-z0-9_-]{8,128}\]$/;
export const NOT_CONFIGURED_REASON = "Push isn't set up on this server.";

/** What a user needs to receive each alert (kept under this name for callers; the table is in alert-access.ts). */
export const PUSH_ALERT_PERMISSION = ALERT_PERMISSION;

export interface PushDispatchResult {
  recipients: number;
  sent: number;
  not_sent: number;
  failed: number;
  reason?: string;
}

interface ExpoTicket {
  status?: string;
  id?: string;
  message?: string;
  details?: { error?: string };
}

export function pushConfigured(env: NodeJS.ProcessEnv = process.env): boolean {
  return Boolean(env.EXPO_ACCESS_TOKEN && env.EXPO_ACCESS_TOKEN.trim().length >= 8);
}

function expoHeaders(): Record<string, string> {
  return {
    "content-type": "application/json",
    accept: "application/json",
    authorization: `Bearer ${(process.env.EXPO_ACCESS_TOKEN ?? "").trim()}`,
  };
}

/** Whether this device's user may receive this alert right now. Synchronous: safe inside the alert's own unit. */
function deviceMayReceive(device: PushDeviceRecord, alertKey: NotificationAlertKey, now: number): boolean {
  if (!device.enabled || device.muted_alerts.includes(alertKey)) return false;
  const session = db.findMobileSession(device.mobile_session_id);
  return session?.user_id === device.user_id && session.tenant_id === device.tenant_id && sessionMayReceive(session, alertKey, now);
}

export class PushService {
  /** The devices an alert would go to now. */
  public static recipients(tenantId: string, alertKey: string, now = Date.now()): PushDeviceRecord[] {
    if (!isAlertKey(alertKey)) return [];
    // A suspended or archived workspace's members can't open the app, so they get no alerts either
    if (db.findTenantById(tenantId)?.status !== "ACTIVE") return [];
    return db.getEnabledPushDevices(tenantId).filter((d) => deviceMayReceive(d, alertKey, now));
  }

  public static hasRecipients(tenantId: string, alertKey: string): boolean {
    return PushService.recipients(tenantId, alertKey).length > 0;
  }

  /**
   * Sends one claimed alert to its recipients. Delivery rows are committed (SENDING) before the network call, so a
   * crash can't lead to a second send. Never throws.
   */
  public static async deliverAlert(alert: OwnerAlertRecord, now = Date.now()): Promise<PushDispatchResult> {
    const result: PushDispatchResult = { recipients: 0, sent: 0, not_sent: 0, failed: 0 };
    if (!isAlertKey(alert.alert_key)) return result;
    const alertKey = alert.alert_key;
    // Checked again at send time, like Telegram: an alert switched off while it waited (quiet hours) isn't sent
    if (!NotificationService.alertEnabled(alert.tenant_id, alertKey)) {
      result.reason = "This alert is switched off.";
      return result;
    }
    return PushService.deliverTo(
      alert,
      () => PushService.recipients(alert.tenant_id, alertKey, now),
      { title: ALERT_TITLES[alertKey], body: alert.text, data: { alert_id: alert.id, alert_key: alertKey, route: ALERT_ROUTES[alertKey] } },
      now
    );
  }

  /**
   * A scheduled report to the phones of the one person it is for (ADR-134), if they may still see its data. Recorded in
   * push_deliveries under the report's id. Never throws.
   */
  public static async deliverToUser(
    ref: { tenant_id: string; id: string },
    userId: string,
    permission: Permission,
    message: { title: string; body: string; data: Record<string, string> },
    now = Date.now()
  ): Promise<PushDispatchResult> {
    return PushService.deliverTo(
      ref,
      () =>
        db.findTenantById(ref.tenant_id)?.status !== "ACTIVE"
          ? []
          : db.getEnabledPushDevices(ref.tenant_id).filter((d) => {
              if (d.user_id !== userId) return false;
              const session = db.findMobileSession(d.mobile_session_id);
              return session?.user_id === d.user_id && session.tenant_id === d.tenant_id && sessionHasPermission(session, permission, now);
            }),
      message,
      now
    );
  }

  /**
   * Sends one message to the devices `pick` returns, once each: delivery rows are committed (SENDING) before Expo is
   * called, so a crash can't lead to a second send. Never throws.
   */
  private static async deliverTo(
    ref: { tenant_id: string; id: string },
    pick: () => PushDeviceRecord[],
    message: { title: string; body: string; data: Record<string, string> },
    now: number
  ): Promise<PushDispatchResult> {
    const result: PushDispatchResult = { recipients: 0, sent: 0, not_sent: 0, failed: 0 };
    try {
      const deliveries = await db.unit(async () => {
        const already = new Set(db.getPushDeliveriesForAlert(ref.tenant_id, ref.id).map((d) => d.device_id));
        const devices = pick().filter((d) => !already.has(d.id));
        const configured = pushConfigured();
        return devices.map((device) => ({
          device,
          delivery: db.createPushDelivery({
            id: `pdl_${randomUUID().replace(/-/g, "").slice(0, 20)}`,
            tenant_id: ref.tenant_id,
            alert_id: ref.id,
            user_id: device.user_id,
            device_id: device.id,
            status: configured ? "SENDING" : "NOT_SENT",
            ...(configured ? {} : { reason: NOT_CONFIGURED_REASON }),
            created_at: new Date(now).toISOString(),
          }),
        }));
      }, () => true);
      result.recipients = deliveries.length;
      if (!deliveries.length) return result;
      if (!pushConfigured()) {
        result.not_sent = deliveries.length;
        result.reason = NOT_CONFIGURED_REASON;
        return result;
      }

      for (let i = 0; i < deliveries.length; i += SEND_BATCH) {
        const batch = deliveries.slice(i, i + SEND_BATCH);
        const messages = batch.map(({ device }) => ({
          to: decryptCredential<{ token: string }>(device.token_encrypted).token,
          title: message.title,
          body: message.body.slice(0, 180),
          data: message.data,
          sound: "default",
          priority: "high",
          channelId: "alerts",
        }));
        const tickets = await PushService.send(messages);
        await db.unit(async () => {
          batch.forEach(({ device, delivery }, idx) => {
            const ticket = tickets.ok ? tickets.data[idx] : undefined;
            if (ticket?.status === "ok" && ticket.id) {
              db.updatePushDelivery(delivery.tenant_id, delivery.id, { status: "SENT", ticket_id: ticket.id, sent_at: new Date().toISOString() });
              result.sent++;
              return;
            }
            const error = ticket?.details?.error;
            const reason = tickets.ok ? `Expo refused the message${error ? ` (${error})` : ""}.` : tickets.reason;
            db.updatePushDelivery(delivery.tenant_id, delivery.id, { status: "FAILED", reason });
            if (error === "DeviceNotRegistered") db.updatePushDevice(device.tenant_id, device.id, { enabled: false, disabled_reason: "DEVICE_NOT_REGISTERED" });
            result.failed++;
            result.reason = reason;
          });
        }, () => true);
      }
    } catch (err) {
      logger.warn("push.deliver_failed", { tenant_id: ref.tenant_id, alert_id: ref.id, error: (err as Error).name });
      result.failed = Math.max(result.failed, result.recipients - result.sent - result.not_sent);
      result.reason = "Push delivery could not be completed.";
      // Nothing is left SENDING: never re-sent, and the record says it failed (it may still have arrived)
      await db.unit(async () => PushService.abandonDeliveries(ref), () => true).catch(() => undefined);
    }
    return result;
  }

  /** One send request to Expo. Never throws. */
  private static async send(messages: unknown[]): Promise<{ ok: true; data: ExpoTicket[] } | { ok: false; reason: string }> {
    try {
      const res = await outboundRequest(EXPO_SEND_URL, { method: "POST", headers: expoHeaders(), body: JSON.stringify(messages), timeoutMs: 10_000 });
      if (res.status < 200 || res.status >= 300) return { ok: false, reason: `Expo answered ${res.status}.` };
      const parsed = JSON.parse(res.body) as { data?: ExpoTicket[] };
      if (!Array.isArray(parsed.data) || parsed.data.length !== messages.length) return { ok: false, reason: "Expo's answer could not be read." };
      return { ok: true, data: parsed.data };
    } catch (err) {
      logger.warn("push.expo_unreachable", { error: (err as Error).name });
      return { ok: false, reason: "Expo could not be reached." };
    }
  }

  /**
   * Fetches receipts for messages Expo accepted 15 minutes to 24 hours ago (the push-receipts job). A receipt error
   * marks the delivery; DeviceNotRegistered also turns the device off.
   */
  public static async checkReceipts(now = Date.now()): Promise<Record<string, unknown>> {
    if (!pushConfigured()) return { skipped: NOT_CONFIGURED_REASON };
    const due = db.getPushDeliveriesAwaitingReceipt(new Date(now - 24 * 3_600_000).toISOString(), new Date(now - 15 * 60_000).toISOString(), RECEIPT_BATCH);
    if (!due.length) return { checked: 0 };
    let ok = 0;
    let errors = 0;
    let devicesDisabled = 0;
    try {
      const res = await outboundRequest(EXPO_RECEIPTS_URL, { method: "POST", headers: expoHeaders(), body: JSON.stringify({ ids: due.map((d) => d.ticket_id) }), timeoutMs: 10_000 });
      if (res.status < 200 || res.status >= 300) return { checked: 0, error: `Expo answered ${res.status}.` };
      const receipts = (JSON.parse(res.body) as { data?: Record<string, ExpoTicket> }).data ?? {};
      await db.unit(async () => {
        const at = new Date(now).toISOString();
        for (const delivery of due) {
          const receipt = receipts[delivery.ticket_id as string];
          if (!receipt) continue; // not ready yet: asked again next run
          if (receipt.status === "ok") {
            db.updatePushDelivery(delivery.tenant_id, delivery.id, { receipt: "OK", receipt_checked_at: at });
            ok++;
            continue;
          }
          const error = receipt.details?.error ?? "error";
          db.updatePushDelivery(delivery.tenant_id, delivery.id, { receipt: "ERROR", receipt_error: error, receipt_checked_at: at });
          errors++;
          if (error === "DeviceNotRegistered" && db.updatePushDevice(delivery.tenant_id, delivery.device_id, { enabled: false, disabled_reason: "DEVICE_NOT_REGISTERED" })) {
            devicesDisabled++;
          }
        }
      }, () => true);
    } catch (err) {
      logger.warn("push.receipts_failed", { error: (err as Error).name });
      return { checked: 0, error: "Expo could not be reached." };
    }
    return { checked: ok + errors, ok, errors, devices_disabled: devicesDisabled };
  }

  /** Deliveries a crashed worker left SENDING for an abandoned alert: never re-sent. Call inside a unit. */
  public static abandonDeliveries(alert: { tenant_id: string; id: string }): number {
    let n = 0;
    for (const d of db.getPushDeliveriesForAlert(alert.tenant_id, alert.id)) {
      if (d.status !== "SENDING") continue;
      db.updatePushDelivery(d.tenant_id, d.id, { status: "FAILED", reason: "Delivery was interrupted; not re-sent in case the phone already has it." });
      n++;
    }
    return n;
  }
}

function deviceView(d: PushDeviceRecord): PushDeviceView {
  return { id: d.id, platform: d.platform, muted_alerts: d.muted_alerts, enabled: d.enabled, created_at: d.created_at };
}

/** The phone's own push registration. Only the mobile app (a request with a mobile session) can register. */
export class PushDeviceService {
  public static register(ctx: RequestContext, input: { push_token: string; platform: MobilePlatform }): PushDeviceView {
    const sessionId = ctx.mobileSessionId;
    if (!sessionId) throw new ValidationError("Only the mobile app can register for push notifications.");
    if (!EXPO_PUSH_TOKEN.test(input.push_token)) throw new ValidationError("push_token is not an Expo push token.");
    const tokenHash = keyedDigest(TOKEN_DIGEST_PURPOSE, input.push_token);

    // The same phone signed in as someone else, or in another workspace: the token moves to this session
    for (const other of db.findEnabledPushDevicesByTokenHash(tokenHash)) {
      if (other.mobile_session_id === sessionId && other.tenant_id === ctx.tenant.id) continue;
      db.updatePushDevice(other.tenant_id, other.id, { enabled: false, disabled_reason: "MOVED" });
      // Recorded where the registration was, so its owner can see why their phone went quiet
      AuditService.log({
        tenantId: other.tenant_id,
        actorUserId: other.user_id,
        action: "PUSH_DEVICE_MOVED",
        resourceType: "push_device",
        resourceId: other.id,
        metadata: { moved_to_same_workspace: other.tenant_id === ctx.tenant.id },
      });
    }

    const current = db.findPushDeviceForSession(ctx.tenant.id, sessionId);
    const device = current
      ? (db.updatePushDevice(ctx.tenant.id, current.id, {
          token_encrypted: encryptCredential({ token: input.push_token }),
          token_hash: tokenHash,
          platform: input.platform,
        }) as PushDeviceRecord)
      : db.createPushDevice({
          id: `pdv_${randomUUID().replace(/-/g, "").slice(0, 20)}`,
          tenant_id: ctx.tenant.id,
          user_id: ctx.user.id,
          mobile_session_id: sessionId,
          platform: input.platform,
          provider: "expo",
          token_encrypted: encryptCredential({ token: input.push_token }),
          token_hash: tokenHash,
          muted_alerts: [],
          enabled: true,
          created_at: new Date().toISOString(),
          updated_at: new Date().toISOString(),
        });
    if (!current) {
      AuditService.log({
        tenantId: ctx.tenant.id,
        actorUserId: ctx.user.id,
        action: "PUSH_DEVICE_REGISTERED",
        resourceType: "push_device",
        resourceId: device.id,
        metadata: { platform: input.platform, mobile_session_id: sessionId },
      });
    }
    return deviceView(device);
  }

  /** This phone's registration, or null. Read-only. */
  public static current(ctx: RequestContext): PushDeviceView | null {
    if (!ctx.mobileSessionId) return null;
    const device = db.findPushDeviceForSession(ctx.tenant.id, ctx.mobileSessionId);
    return device ? deviceView(device) : null;
  }

  public static setMuted(ctx: RequestContext, muted: NotificationAlertKey[]): PushDeviceView {
    const device = ctx.mobileSessionId ? db.findPushDeviceForSession(ctx.tenant.id, ctx.mobileSessionId) : undefined;
    if (!device) throw new ValidationError("This phone isn't registered for push notifications.");
    return deviceView(db.updatePushDevice(ctx.tenant.id, device.id, { muted_alerts: [...new Set(muted)] }) as PushDeviceRecord);
  }

  public static remove(ctx: RequestContext): { removed: boolean } {
    if (!ctx.mobileSessionId) throw new ValidationError("Only the mobile app can remove its push registration.");
    return { removed: db.disablePushDevicesForSession(ctx.mobileSessionId, "REMOVED").length > 0 };
  }
}

export type { PushDeliveryRecord };
