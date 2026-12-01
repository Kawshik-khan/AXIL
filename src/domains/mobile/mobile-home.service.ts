/**
 * The mobile app's Home and "Needs you" screens (ADR-133): one call each, read-only.
 *
 * - Home reuses the Owner Assistant's read tools (owner-tools.ts), so a number on Home and the same number in an
 *   assistant answer always agree. Each section needs the permission its data needs; a section the caller's role can't
 *   see comes back `{ available: false, reason: "permission" }` instead of failing the whole screen, and a section whose
 *   data can't be read comes back `reason: "unavailable"`.
 * - "Needs you" lists what is waiting on a person: AI actions waiting for approval, customer chats handed to a person,
 *   and payment exceptions, each only for a role that may see it, with the actions that role may take from the phone.
 *   Payment exceptions are resolved on the web (`web_only`).
 */
import { db } from "@/infrastructure/db";
import { orderRepository } from "@/domains/orders/order.repository";
import { runOwnerTool, type OwnerPrincipal, type OwnerToolResult } from "@/domains/ai/owner-assistant/owner-tools";
import { resolvePeriod } from "@/domains/ai/owner-assistant/periods";
import { paymentOperationsService } from "@/domains/operations/services/payment-operations.service";
import { AlertInboxService } from "@/domains/notifications/alert-inbox.service";
import { PERMISSIONS, type Permission } from "@/lib/permissions";
import { RbacService } from "@/domains/rbac/service";
import { logger } from "@/lib/logger";
import type { RequestContext } from "@/lib/context";

export type Section<T> = ({ available: true } & T) | { available: false; reason: "permission" | "unavailable" };

export interface NeedsYouItem {
  type: "handoff" | "ai_approval" | "payment_exception";
  id: string;
  title: string;
  detail: string;
  created_at: string;
  /** When it should be dealt with by (a chat's reply-by time, an approval's expiry). */
  due_at: string | null;
  deep_link: { screen: "chat" | "approvals" | "orders"; id: string };
  /** What this caller may do about it from the phone. */
  allowed_actions: string[];
  /** Which of allowed_actions need a fresh authenticator code (step-up), e.g. approving an AI action. */
  step_up_actions: string[];
  /** Only the web can deal with it. */
  web_only: boolean;
}

export const NEEDS_YOU_MAX = 50;
const HOME_NEEDS_YOU = 3;

const PAYMENT_TITLES: Record<string, string> = {
  AMOUNT_MISMATCH: "Payment amount doesn't match",
  TRANSACTION_TIMEOUT: "Online payment not confirmed",
  DUPLICATE_PAYMENT: "Possible duplicate payment",
  PROVIDER_API_ERROR: "Payment provider error",
};
const PRIORITY_RANK: Record<string, number> = { URGENT: 0, HIGH: 1, NORMAL: 2, LOW: 3 };
const SEVERITY_RANK: Record<string, number> = { CRITICAL: 0, HIGH: 1, MEDIUM: 2, LOW: 3 };

function principalOf(ctx: RequestContext): OwnerPrincipal {
  return { tenantId: ctx.tenant.id, tenantName: ctx.tenant.name, timezone: ctx.tenant.timezone || "Asia/Dhaka", userId: ctx.user.id, permissions: ctx.permissions };
}

/** The permission check every route uses (it also refuses an inactive user or workspace). */
const can = (ctx: RequestContext, p: Permission) => RbacService.can(ctx, p);

/** A section from one owner tool, or why it isn't there. */
async function toolSection<T extends object>(
  ctx: RequestContext,
  permission: Permission,
  tool: string,
  input: Record<string, unknown>,
  shape: (r: OwnerToolResult) => T
): Promise<Section<T>> {
  if (!can(ctx, permission)) return { available: false, reason: "permission" };
  const out = await runOwnerTool(principalOf(ctx), tool, input);
  if (!out.ok) {
    logger.warn("mobile_home.section_unavailable", { tenant_id: ctx.tenant.id, tool });
    return { available: false, reason: "unavailable" };
  }
  return { available: true, ...shape(out.result) };
}

function localHourOf(timeZone: string, iso: string): number {
  return Number(new Intl.DateTimeFormat("en-US", { timeZone, hour: "numeric", hourCycle: "h23" }).format(new Date(iso)));
}

export class MobileHomeService {
  public static async home(ctx: RequestContext, now = Date.now()) {
    const tz = ctx.tenant.timezone || "Asia/Dhaka";
    const [sales, lowStock, cod, chats, pending, hourly] = await Promise.all([
      toolSection(ctx, PERMISSIONS.ANALYTICS_READ, "get_sales_summary", { period: "today" }, (r) => ({
        date: r.from_date as string,
        currency: "BDT",
        revenue_bdt: r.revenue_bdt as number,
        orders: r.orders as number,
        cancelled: r.cancelled as number,
        revenue_change: r.revenue_change as { previous: number; change: number; change_pct: number | null },
        orders_change: r.orders_change as { previous: number; change: number; change_pct: number | null },
        compared_with: r.compared_with as { from_date: string; to_date: string },
      })),
      toolSection(ctx, PERMISSIONS.INVENTORY_READ, "get_low_stock", { limit: 1 }, (r) => {
        const first = (r.items as Array<{ product: string; days_of_stock_left: number | null; available: number }>)[0];
        return {
          items: r.low_stock_items as number,
          sold_out: r.sold_out_items as number,
          soonest: first ? { product: first.product, available: first.available, days_of_stock_left: first.days_of_stock_left } : null,
        };
      }),
      toolSection(ctx, PERMISSIONS.PAYMENTS_READ, "get_cod_outstanding", {}, (r) => ({ currency: "BDT", unreconciled_cod_bdt: r.unreconciled_cod_bdt as number })),
      toolSection(ctx, PERMISSIONS.SOCIAL_CONVERSATION_READ, "get_open_escalations", {}, (r) => ({
        open: r.open_escalations as number,
        waiting_for_review: r.waiting_for_review as number,
        oldest_waiting_minutes: r.oldest_waiting_minutes as number | null,
      })),
      MobileHomeService.pendingOrders(ctx),
      MobileHomeService.hourlySales(ctx, tz, now),
    ]);
    // One odd record must not fail the whole screen: these two fall back to "unavailable" like the other sections
    let needs: Section<{ total: number; items: NeedsYouItem[] }>;
    try {
      needs = { available: true, ...MobileHomeService.needsYou(ctx, { limit: HOME_NEEDS_YOU }, now) };
    } catch {
      logger.warn("mobile_home.section_unavailable", { tenant_id: ctx.tenant.id, tool: "needs_you" });
      needs = { available: false, reason: "unavailable" };
    }
    let unread: number | null;
    try {
      unread = AlertInboxService.unreadCount(ctx);
    } catch {
      unread = null;
    }
    return {
      generated_at: new Date(now).toISOString(),
      shop: { name: ctx.tenant.name, timezone: tz, currency: ctx.tenant.currency },
      sales: sales.available && hourly ? { ...sales, hourly_revenue_bdt: hourly } : sales,
      pending_orders: pending,
      low_stock: lowStock,
      unpaid_cod: cod,
      open_chats: chats,
      needs_you: needs,
      unread_alerts: unread,
    };
  }

  private static async pendingOrders(ctx: RequestContext): Promise<Section<{ count: number }>> {
    if (!can(ctx, PERMISSIONS.ORDERS_READ)) return { available: false, reason: "permission" };
    try {
      return { available: true, count: (await orderRepository.countByTenant(ctx.tenant.id, "PENDING")) || 0 };
    } catch {
      return { available: false, reason: "unavailable" };
    }
  }

  /** Today's revenue per local hour (24 numbers, cancelled orders left out), for the sparkline. */
  private static async hourlySales(ctx: RequestContext, tz: string, now: number): Promise<number[] | null> {
    if (!can(ctx, PERMISSIONS.ANALYTICS_READ)) return null;
    try {
      const w = resolvePeriod("today", tz, now);
      const orders = await orderRepository.findInWindow(ctx.tenant.id, w.from, w.to, { includeCancelled: true, endExclusive: true });
      const hours = new Array<number>(24).fill(0);
      for (const o of orders) if (o.status !== "CANCELLED") hours[localHourOf(tz, o.created_at)] += o.grand_total || 0;
      return hours.map((n) => Math.round(n * 100) / 100);
    } catch {
      return null;
    }
  }

  /** What is waiting on a person, most urgent first. */
  public static needsYou(ctx: RequestContext, options: { limit?: number } = {}, now = Date.now()): { total: number; items: NeedsYouItem[] } {
    const items: Array<NeedsYouItem & { rank: number }> = [];
    const nowIso = new Date(now).toISOString();

    // As the hand-off queue (/ai/hitl/queue): support.read, and the conversation itself needs social.conversation.read
    if (can(ctx, PERMISSIONS.SUPPORT_READ) && can(ctx, PERMISSIONS.SOCIAL_CONVERSATION_READ)) {
      for (const e of db.getAgentHitlEscalations(ctx.tenant.id).filter((x) => x.status === "PENDING_REVIEW")) {
        const priority = String(e.priority ?? "NORMAL");
        items.push({
          rank: 0 + (PRIORITY_RANK[priority] ?? 2) / 10,
          type: "handoff",
          id: e.id,
          title: "A customer wants a person",
          detail: `${priority.toLowerCase()} priority`,
          created_at: e.created_at,
          due_at: e.sla_due_at ?? null,
          deep_link: { screen: "chat", id: e.conversation_id },
          allowed_actions: can(ctx, PERMISSIONS.SOCIAL_MESSAGE_SEND) ? ["reply"] : [],
          step_up_actions: [],
          web_only: false,
        });
      }
    }

    if (can(ctx, PERMISSIONS.AI_READ)) {
      for (const a of db.getApprovalRequests(ctx.tenant.id, "PENDING").filter((x) => x.expires_at > nowIso)) {
        items.push({
          rank: 1,
          type: "ai_approval",
          id: a.id,
          title: "AI action waiting for approval",
          detail: `${String(a.action ?? "action").replace(/_/g, " ").toLowerCase()} · ${String(a.target_entity_type ?? "item").toLowerCase()} · ${String(a.risk_level ?? "unknown").toLowerCase()} risk`,
          created_at: a.created_at,
          due_at: a.expires_at,
          deep_link: { screen: "approvals", id: a.id },
          allowed_actions: can(ctx, PERMISSIONS.AI_MANAGE) ? ["approve", "reject"] : [],
          // As the decision route: approving needs a fresh code, rejecting doesn't
          step_up_actions: can(ctx, PERMISSIONS.AI_MANAGE) ? ["approve"] : [],
          web_only: false,
        });
      }
    }

    if (can(ctx, PERMISSIONS.FINANCE_READ)) {
      const stored = new Set(db.getPaymentExceptions(ctx.tenant.id).map((x) => x.id));
      for (const p of paymentOperationsService.previewPaymentExceptions(ctx.tenant.id)) {
        // A timeout the preview only detected (not stored yet) gets a new id and "now" on every call: use one that stays
        // the same across refreshes, and the payment's own time
        const detected = !stored.has(p.id);
        const createdAt = detected ? db.getPayments(ctx.tenant.id).find((x) => x.id === p.payment_id)?.created_at ?? p.created_at : p.created_at;
        items.push({
          rank: 2 + (SEVERITY_RANK[p.severity] ?? 2) / 10,
          type: "payment_exception",
          id: detected ? `timeout_${p.payment_id}` : p.id,
          title: PAYMENT_TITLES[p.reason] ?? "Payment needs checking",
          detail: `${p.provider} · ৳${Number(p.amount || 0).toLocaleString("en-BD")}`,
          created_at: createdAt,
          due_at: null,
          deep_link: { screen: "orders", id: p.order_id },
          allowed_actions: [],
          step_up_actions: [],
          web_only: true,
        });
      }
    }

    items.sort((a, b) => a.rank - b.rank || (a.due_at ?? "9999").localeCompare(b.due_at ?? "9999") || a.created_at.localeCompare(b.created_at));
    const limit = Math.min(Math.max(options.limit ?? 20, 1), NEEDS_YOU_MAX);
    return { total: items.length, items: items.slice(0, limit).map(({ rank: _rank, ...rest }) => (void _rank, rest)) };
  }
}
