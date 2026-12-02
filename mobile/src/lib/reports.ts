import type { ReportSchedule, ReportType } from "@/api/types";
import type { Tint } from "@/theme/tokens";
import { WEEKDAYS, hourLabel, ordinal } from "./format";

export const REPORTS: Record<ReportType, { name: string; hint: string; tone: Tint }> = {
  sales_summary: { name: "Sales summary", hint: "Sales, orders, top products", tone: "lilac" },
  orders_delivery: { name: "Orders & delivery", hint: "Shipped, delivered, returns", tone: "sky" },
  cod_payments: { name: "COD & payments", hint: "Collected, unpaid, failed", tone: "peach" },
  stock: { name: "Stock", hint: "Low stock and days left", tone: "mint" },
};

export function scheduleWhen(s: Pick<ReportSchedule, "cadence" | "weekday" | "day_of_month" | "local_hour">): string {
  const at = hourLabel(s.local_hour);
  if (s.cadence === "daily") return `Every day · ${at}`;
  if (s.cadence === "weekly") return `${WEEKDAYS[s.weekday ?? 0]}s · ${at}`;
  return `${ordinal(s.day_of_month ?? 1)} of the month · ${at}`;
}
