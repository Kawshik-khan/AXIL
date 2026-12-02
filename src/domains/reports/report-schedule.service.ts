/**
 * Scheduled reports (ADR-134).
 *
 * - A person schedules a report for themselves: type, daily / weekly (weekday) / monthly (day 1–28), an hour in the
 *   shop's timezone, and whether to push a notice. Creating or turning one on needs the permission of that report's
 *   data; each person keeps at most 10.
 * - The scheduled-reports job (hourly) builds due reports with the person's permissions at that moment
 *   (`ownerPrincipalFor`): someone who lost access gets nothing and the schedule turns itself off with a reason. The
 *   figures come from the Owner Assistant's read tools, so they match Home and the assistant.
 * - One report per schedule and run slot; reports are visible only to their person, and only while they may still see
 *   that type. Building happens outside any store unit; the report and the schedule's next run are saved together.
 */
import { randomUUID } from "crypto";
import { db } from "@/infrastructure/db";
import { runOwnerTool, type OwnerPrincipal, type OwnerToolResult } from "@/domains/ai/owner-assistant/owner-tools";
import { ownerPrincipalFor } from "@/domains/ai/owner-assistant/owner-assistant.service";
import { localDate, resolvePeriod, type Period } from "@/domains/ai/owner-assistant/periods";
import { PushService } from "@/domains/notifications/push.service";
import { PlatformSafetyService } from "@/domains/platform/services/platform-safety.service";
import { RbacService } from "@/domains/rbac/service";
import { NotFoundError, ValidationError } from "@/lib/errors";
import { PERMISSIONS, type Permission } from "@/lib/permissions";
import { logger } from "@/lib/logger";
import type { RequestContext } from "@/lib/context";
import { safeTimeZone } from "@/lib/time-zone";
import type { GeneratedReportRecord, ReportCadence, ReportScheduleRecord, ReportScheduleView, ReportType } from "@/types/reports";

export const REPORT_TYPES = ["sales_summary", "orders_delivery", "cod_payments", "stock"] as const;
export const REPORT_CADENCES = ["daily", "weekly", "monthly"] as const;
export const MAX_SCHEDULES_PER_USER = 10;
export const REPORT_PAGE_MAX = 50;
const HOUR = 3_600_000;
const WEEKDAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

/** The permission each report's data needs (the same as the Owner Assistant tool behind it). */
export const REPORT_PERMISSION: Record<ReportType, Permission> = {
  sales_summary: PERMISSIONS.ANALYTICS_READ,
  orders_delivery: PERMISSIONS.SHIPMENTS_READ,
  cod_payments: PERMISSIONS.PAYMENTS_READ,
  stock: PERMISSIONS.INVENTORY_READ,
};

export const REPORT_TITLES: Record<ReportType, string> = {
  sales_summary: "Sales summary",
  orders_delivery: "Orders & delivery",
  cod_payments: "COD & payments",
  stock: "Stock",
};

export interface ScheduleInput {
  report_type: ReportType;
  cadence: ReportCadence;
  weekday?: number | null;
  day_of_month?: number | null;
  local_hour: number;
  push?: boolean;
}

function localParts(timeZone: string, at: number): { hour: number; weekday: number; day: number } {
  const parts = new Intl.DateTimeFormat("en-US", { timeZone, hourCycle: "h23", hour: "numeric", weekday: "short", day: "numeric" }).formatToParts(new Date(at));
  const get = (type: string) => parts.find((p) => p.type === type)?.value ?? "";
  return { hour: Number(get("hour")), weekday: WEEKDAYS.indexOf(get("weekday")), day: Number(get("day")) };
}

/**
 * The first full hour strictly after `after` whose local hour (and weekday / day of month) in `timeZone` matches. Walks
 * hour by hour, at most 32 days, so it is right across DST and any offset.
 */
export function nextRunAt(s: Pick<ReportScheduleRecord, "cadence" | "weekday" | "day_of_month" | "local_hour">, timeZone: string, after: number): string {
  const start = Math.floor(after / HOUR) * HOUR + HOUR;
  for (let i = 0; i < 24 * 32; i++) {
    const t = start + i * HOUR;
    const p = localParts(timeZone, t);
    if (p.hour !== s.local_hour) continue;
    if (s.cadence === "weekly" && p.weekday !== s.weekday) continue;
    if (s.cadence === "monthly" && p.day !== s.day_of_month) continue;
    return new Date(t).toISOString();
  }
  throw new Error("No run time found within 32 days");
}

/** The period a run covers: a daily report before noon covers yesterday, from noon on today so far. */
export function periodFor(s: Pick<ReportScheduleRecord, "cadence" | "local_hour">): Period {
  if (s.cadence === "weekly") return "last_7_days";
  if (s.cadence === "monthly") return "last_month";
  return s.local_hour < 12 ? "yesterday" : "today";
}

function checkShape(input: Pick<ScheduleInput, "cadence" | "weekday" | "day_of_month">): { weekday: number | null; day_of_month: number | null } {
  if (input.cadence === "weekly") {
    if (input.weekday === null || input.weekday === undefined) throw new ValidationError("A weekly report needs a weekday (0 = Sunday … 6 = Saturday).");
    return { weekday: input.weekday, day_of_month: null };
  }
  if (input.cadence === "monthly") {
    if (input.day_of_month === null || input.day_of_month === undefined) throw new ValidationError("A monthly report needs a day of the month (1–28).");
    return { weekday: null, day_of_month: input.day_of_month };
  }
  return { weekday: null, day_of_month: null };
}

function view(s: ReportScheduleRecord): ReportScheduleView {
  return {
    id: s.id,
    report_type: s.report_type,
    cadence: s.cadence,
    weekday: s.weekday,
    day_of_month: s.day_of_month,
    local_hour: s.local_hour,
    push: s.push,
    enabled: s.enabled,
    disabled_reason: s.disabled_reason ?? null,
    next_run_at: s.next_run_at,
    last_run_at: s.last_run_at ?? null,
    created_at: s.created_at,
  };
}

function ownSchedule(ctx: RequestContext, id: string): ReportScheduleRecord {
  const s = db.findReportSchedule(ctx.tenant.id, id);
  if (!s || s.user_id !== ctx.user.id) throw new NotFoundError("Report schedule");
  return s;
}

function encodeCursor(r: { created_at: string; id: string }): string {
  return Buffer.from(`${r.created_at}|${r.id}`).toString("base64url");
}

function decodeCursor(cursor: string): { created_at: string; id: string } {
  const [createdAt, id, extra] = Buffer.from(cursor, "base64url").toString("utf8").split("|");
  if (extra !== undefined || !id || !/^rpt_[a-z0-9]{1,40}$/.test(id) || Number.isNaN(Date.parse(createdAt ?? "")) || new Date(createdAt).toISOString() !== createdAt) {
    throw new ValidationError("cursor is not valid.");
  }
  return { created_at: createdAt, id };
}

async function tool(pr: OwnerPrincipal, name: string, input: Record<string, unknown>): Promise<OwnerToolResult> {
  const out = await runOwnerTool(pr, name, input);
  if (!out.ok) throw new Error(`${name}: ${String(out.result.error)}`);
  return out.result;
}

/** The report's figures, read with the person's permissions. Optional parts they can't see are null. */
export async function buildReport(pr: OwnerPrincipal, type: ReportType, period: Period): Promise<Record<string, unknown>> {
  const has = (p: Permission) => pr.permissions.includes(p);
  switch (type) {
    case "sales_summary":
      return { summary: await tool(pr, "get_sales_summary", { period }), top_products: await tool(pr, "get_top_products", { period, limit: 5 }) };
    case "orders_delivery":
      return {
        deliveries: await tool(pr, "get_delivery_issues", { period }),
        returns: has(PERMISSIONS.RETURNS_READ) ? await tool(pr, "get_returns_summary", { period }) : null,
      };
    case "cod_payments": {
      const cod = await tool(pr, "get_cod_outstanding", {});
      const sales = has(PERMISSIONS.ANALYTICS_READ) ? await tool(pr, "get_sales_summary", { period }) : null;
      return { cod, orders_by_payment_method: sales ? sales.by_payment_method : null };
    }
    case "stock":
      return { low_stock: await tool(pr, "get_low_stock", { limit: 10 }) };
  }
}

/** One line for the push notice, from the report's own numbers. */
export function headline(type: ReportType, data: Record<string, unknown>): string {
  const n = (v: unknown) => Number(v ?? 0).toLocaleString("en-BD");
  const get = (k: string) => (data[k] ?? {}) as Record<string, unknown>;
  switch (type) {
    case "sales_summary":
      return `৳${n(get("summary").revenue_bdt)} from ${n(get("summary").orders)} orders`;
    case "orders_delivery":
      return `${n(get("deliveries").delivered)} delivered, ${n(get("deliveries").failed)} failed, ${n(get("deliveries").returned)} returned`;
    case "cod_payments":
      return `৳${n(get("cod").unreconciled_cod_bdt)} COD still to collect`;
    case "stock":
      return `${n(get("low_stock").low_stock_items)} items low on stock`;
  }
}

export class ReportScheduleService {
  public static list(ctx: RequestContext): ReportScheduleView[] {
    return db
      .getReportSchedulesForUser(ctx.tenant.id, ctx.user.id)
      .sort((a, b) => a.created_at.localeCompare(b.created_at))
      .map(view);
  }

  public static create(ctx: RequestContext, input: ScheduleInput, now = Date.now()): ReportScheduleView {
    RbacService.assertCan(ctx, REPORT_PERMISSION[input.report_type]);
    if (db.getReportSchedulesForUser(ctx.tenant.id, ctx.user.id).length >= MAX_SCHEDULES_PER_USER) {
      throw new ValidationError(`You can keep at most ${MAX_SCHEDULES_PER_USER} report schedules.`);
    }
    const shape = checkShape(input);
    const at = new Date(now).toISOString();
    const base = { cadence: input.cadence, ...shape, local_hour: input.local_hour };
    return view(
      db.createReportSchedule({
        id: `rsc_${randomUUID().replace(/-/g, "").slice(0, 20)}`,
        tenant_id: ctx.tenant.id,
        user_id: ctx.user.id,
        membership_id: db.findMembership(ctx.tenant.id, ctx.user.id)?.id ?? "",
        report_type: input.report_type,
        ...base,
        push: input.push ?? true,
        enabled: true,
        next_run_at: nextRunAt(base, safeTimeZone(ctx.tenant.timezone), now),
        created_at: at,
        updated_at: at,
      })
    );
  }

  public static update(
    ctx: RequestContext,
    id: string,
    patch: Partial<Pick<ScheduleInput, "cadence" | "weekday" | "day_of_month" | "local_hour" | "push">> & { enabled?: boolean },
    now = Date.now()
  ): ReportScheduleView {
    const current = ownSchedule(ctx, id);
    const enabled = patch.enabled ?? current.enabled;
    // Changing or turning on a schedule needs the data's permission now; turning it off never does
    if (enabled) RbacService.assertCan(ctx, REPORT_PERMISSION[current.report_type]);
    const cadence = patch.cadence ?? current.cadence;
    const shape = checkShape({
      cadence,
      weekday: patch.weekday !== undefined ? patch.weekday : current.weekday,
      day_of_month: patch.day_of_month !== undefined ? patch.day_of_month : current.day_of_month,
    });
    const base = { cadence, ...shape, local_hour: patch.local_hour ?? current.local_hour };
    return view(
      db.updateReportSchedule(ctx.tenant.id, id, {
        ...base,
        push: patch.push ?? current.push,
        enabled,
        disabled_reason: enabled ? undefined : current.disabled_reason,
        next_run_at: nextRunAt(base, safeTimeZone(ctx.tenant.timezone), now),
      }) as ReportScheduleRecord
    );
  }

  /** Deleting one's own schedule needs no permission (it only stops something). */
  public static remove(ctx: RequestContext, id: string): { deleted: boolean } {
    ownSchedule(ctx, id);
    return { deleted: db.deleteReportSchedule(ctx.tenant.id, id) };
  }

  /** The caller's reports, newest first, only types they may still see. Read-only. */
  public static listGenerated(ctx: RequestContext, options: { cursor?: string; limit?: number } = {}) {
    const types = REPORT_TYPES.filter((t) => ctx.permissions.includes(REPORT_PERMISSION[t]));
    const limit = Math.min(Math.max(options.limit ?? 20, 1), REPORT_PAGE_MAX);
    const after = options.cursor ? decodeCursor(options.cursor) : undefined;
    const page = types.length ? db.getGeneratedReportsPage(ctx.tenant.id, ctx.user.id, types, { after, limit: limit + 1 }) : [];
    const reports = page.slice(0, limit).map((r) => ({
      id: r.id,
      report_type: r.report_type,
      title: REPORT_TITLES[r.report_type],
      headline: headline(r.report_type, r.data),
      period: r.period,
      created_at: r.created_at,
    }));
    return { reports, next_cursor: page.length > limit ? encodeCursor(page[limit - 1]) : null };
  }

  /**
   * One of the caller's reports in full, while they may still see its type. Optional parts stored with a second
   * permission (returns, sales by payment method) are shown only while the caller still holds that one too.
   */
  public static getGenerated(ctx: RequestContext, id: string): GeneratedReportRecord & { title: string } {
    const r = /^rpt_[a-z0-9]{1,40}$/.test(id) ? db.findGeneratedReport(ctx.tenant.id, id) : undefined;
    if (!r || r.user_id !== ctx.user.id || !ctx.permissions.includes(REPORT_PERMISSION[r.report_type])) throw new NotFoundError("Report");
    const data = { ...r.data };
    if ("returns" in data && !ctx.permissions.includes(PERMISSIONS.RETURNS_READ)) data.returns = null;
    if ("orders_by_payment_method" in data && !ctx.permissions.includes(PERMISSIONS.ANALYTICS_READ)) data.orders_by_payment_method = null;
    return { ...r, data, title: REPORT_TITLES[r.report_type] };
  }

  /** The scheduled-reports job: builds every due report. */
  public static async runDue(now = Date.now()): Promise<{ built: number; already: number; disabled: number; skipped: number; failed: number; pushed: number }> {
    const stats = { built: 0, already: 0, disabled: 0, skipped: 0, failed: 0, pushed: 0 };
    for (const s of db.getDueReportSchedules(new Date(now).toISOString())) {
      try {
        await ReportScheduleService.runOne(s, now, stats);
      } catch (err) {
        // One bad schedule (or workspace setting) must never stop everyone else's reports
        logger.warn("reports.schedule_failed", { tenant_id: s.tenant_id, schedule_id: s.id, error: (err as Error).name });
        stats.failed++;
        await db
          .unit(async () => db.updateReportSchedule(s.tenant_id, s.id, { next_run_at: new Date(Math.max(now, Date.parse(s.next_run_at)) + 24 * HOUR).toISOString() }), () => true)
          .catch(() => undefined);
      }
    }
    return stats;
  }

  private static async runOne(
    s: ReportScheduleRecord,
    now: number,
    stats: { built: number; already: number; disabled: number; skipped: number; failed: number; pushed: number }
  ): Promise<void> {
    {
      const tenant = db.findTenantById(s.tenant_id);
      const tz = safeTimeZone(tenant?.timezone);
      const advance = () => nextRunAt(s, tz, now);
      // A suspended or paused workspace gets no report this time; the schedule moves on rather than piling up
      if (!tenant || tenant.status !== "ACTIVE" || PlatformSafetyService.isExecutionBlocked("TENANT", s.tenant_id)) {
        await db.unit(async () => db.updateReportSchedule(s.tenant_id, s.id, { next_run_at: advance() }), () => true).catch(() => undefined);
        stats.skipped++;
        return;
      }
      const pr = ownerPrincipalFor(s.tenant_id, s.user_id);
      const permission = REPORT_PERMISSION[s.report_type];
      const membership = db.findMembership(s.tenant_id, s.user_id);
      if (!pr || !pr.permissions.includes(permission) || !membership || (s.membership_id && membership.id !== s.membership_id)) {
        await db
          .unit(async () => db.updateReportSchedule(s.tenant_id, s.id, { enabled: false, disabled_reason: "You no longer have access to this report's data." }), () => true)
          .catch(() => undefined);
        stats.disabled++;
        return;
      }
      // A "today" report that runs after the local day changed (a late run) reports the slot's day: yesterday
      const planned = periodFor(s);
      const periodName = planned === "today" && localDate(tz, now) !== localDate(tz, Date.parse(s.next_run_at)) ? "yesterday" : planned;
      const w = resolvePeriod(periodName, tz, now);
      let data: Record<string, unknown>;
      try {
        data = await buildReport(pr, s.report_type, periodName);
      } catch (err) {
        logger.warn("reports.build_failed", { tenant_id: s.tenant_id, schedule_id: s.id, error: (err as Error).message.slice(0, 120) });
        await db.unit(async () => db.updateReportSchedule(s.tenant_id, s.id, { next_run_at: advance() }), () => true).catch(() => undefined);
        stats.failed++;
        return;
      }
      const saved = await db
        .unit(async () => {
          // The person may have deleted, paused or changed it while the report was being built
          const fresh = db.findReportSchedule(s.tenant_id, s.id);
          if (!fresh || !fresh.enabled || fresh.user_id !== s.user_id || fresh.next_run_at !== s.next_run_at || fresh.report_type !== s.report_type) {
            return { report: undefined, created: false, stale: true } as const;
          }
          const out = db.insertGeneratedReportOnce({
            id: `rpt_${randomUUID().replace(/-/g, "").slice(0, 20)}`,
            tenant_id: s.tenant_id,
            schedule_id: s.id,
            user_id: s.user_id,
            report_type: s.report_type,
            period: { name: periodName, from_date: w.from_date, to_date: w.to_date },
            data,
            slot: s.next_run_at,
            created_at: new Date(now).toISOString(),
          });
          db.updateReportSchedule(s.tenant_id, s.id, { last_run_at: new Date(now).toISOString(), next_run_at: nextRunAt(fresh, tz, now) });
          return { ...out, stale: false } as const;
        }, () => true)
        .catch(() => undefined);
      if (!saved) {
        stats.failed++;
        return;
      }
      if (saved.stale) {
        stats.skipped++;
        return;
      }
      if (!saved.created) {
        stats.already++;
        return;
      }
      stats.built++;
      if (s.push) {
        const push = await PushService.deliverToUser(
          saved.report,
          s.user_id,
          permission,
          { title: `${REPORT_TITLES[s.report_type]} is ready`, body: headline(s.report_type, data), data: { report_id: saved.report.id, report_type: s.report_type, route: "reports" } },
          now
        );
        stats.pushed += push.sent;
      }
    }
  }
}
