/**
 * The alert list inside the app (ADR-132): the workspace's stored owner alerts, shown to each person only for the
 * alerts their role may see (alert-access.ts), with a per-person "read up to" marker for the unread badge. Reads never
 * write; marking read is its own POST.
 */
import { db } from "@/infrastructure/db";
import { ALERT_ROUTES, ALERT_TITLES, isAlertKey, readableAlertKeys } from "@/domains/notifications/alert-access";
import { ValidationError } from "@/lib/errors";
import type { RequestContext } from "@/lib/context";
import type { AlertListItem } from "@/types/push";
import type { NotificationAlertKey } from "@/types/notifications";

export const ALERT_PAGE_MAX = 50;
export const UNREAD_CAP = 99;
const EPOCH = new Date(0).toISOString();

function markerOf(ctx: RequestContext): string {
  return db.findAlertReadMarker(ctx.tenant.id, ctx.user.id)?.last_read_at ?? EPOCH;
}

/** The keys this caller may read, narrowed to one key when asked (an unreadable key gives nothing, not an error). */
function keysFor(ctx: RequestContext, only?: string): NotificationAlertKey[] {
  const readable = readableAlertKeys(ctx.permissions);
  if (!only) return readable;
  return isAlertKey(only) && readable.includes(only) ? [only] : [];
}

/** An opaque position in the list: the last alert's time and id, so alerts sharing a time are never skipped. */
function encodeCursor(a: { created_at: string; id: string }): string {
  return Buffer.from(`${a.created_at}|${a.id}`).toString("base64url");
}

function decodeCursor(cursor: string): { created_at: string; id: string } {
  const [createdAt, id, extra] = Buffer.from(cursor, "base64url").toString("utf8").split("|");
  if (extra !== undefined || !id || !/^oal_[a-z0-9]{1,40}$/.test(id) || Number.isNaN(Date.parse(createdAt ?? "")) || new Date(createdAt).toISOString() !== createdAt) {
    throw new ValidationError("cursor is not valid.");
  }
  return { created_at: createdAt, id };
}

export class AlertInboxService {
  public static list(
    ctx: RequestContext,
    options: { cursor?: string; limit?: number; key?: string } = {}
  ): { alerts: AlertListItem[]; unread_count: number; next_cursor: string | null } {
    const keys = keysFor(ctx, options.key);
    const limit = Math.min(Math.max(options.limit ?? 20, 1), ALERT_PAGE_MAX);
    const readUpTo = markerOf(ctx);
    const after = options.cursor ? decodeCursor(options.cursor) : undefined;
    const page = keys.length ? db.getOwnerAlertsPage(ctx.tenant.id, keys, { after, limit: limit + 1 }) : [];
    const alerts = page.slice(0, limit).map((a) => {
      const key = a.alert_key as NotificationAlertKey;
      return {
        id: a.id,
        alert_key: key,
        title: ALERT_TITLES[key],
        text: a.text,
        route: ALERT_ROUTES[key],
        created_at: a.created_at,
        read: a.created_at <= readUpTo,
      };
    });
    return {
      alerts,
      unread_count: AlertInboxService.unreadCount(ctx),
      next_cursor: page.length > limit ? encodeCursor(alerts[alerts.length - 1]) : null,
    };
  }

  /** Unread alerts this caller may see, capped at 99 (the badge shows "99+"). */
  public static unreadCount(ctx: RequestContext): number {
    const keys = readableAlertKeys(ctx.permissions);
    return keys.length ? db.countOwnerAlertsAfter(ctx.tenant.id, keys, markerOf(ctx), UNREAD_CAP + 1) : 0;
  }

  /** Marks everything up to `upTo` (default now, never later than now) as read for this caller. Never moves back. */
  public static markRead(ctx: RequestContext, upTo?: string): { last_read_at: string; unread_count: number } {
    const now = new Date().toISOString();
    if (upTo !== undefined && Number.isNaN(Date.parse(upTo))) throw new ValidationError("up_to must be a date and time.");
    const wanted = upTo ? new Date(Math.min(Date.parse(upTo), Date.parse(now))).toISOString() : now;
    const current = markerOf(ctx);
    const next = wanted > current ? wanted : current;
    if (next !== current) {
      db.saveAlertReadMarker({ id: `arm_${ctx.tenant.id}_${ctx.user.id}`, tenant_id: ctx.tenant.id, user_id: ctx.user.id, last_read_at: next, updated_at: now });
    }
    return { last_read_at: next, unread_count: AlertInboxService.unreadCount(ctx) };
  }
}
