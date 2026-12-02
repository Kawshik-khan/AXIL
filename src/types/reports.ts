/**
 * Scheduled reports (ADR-134): a person asks for a report on a schedule; the job builds it with that person's
 * permissions at run time, stores it for the app and can push a notice to that person's phones.
 */
export type ReportType = "sales_summary" | "orders_delivery" | "cod_payments" | "stock";
export type ReportCadence = "daily" | "weekly" | "monthly";

export interface ReportScheduleRecord {
  id: string;
  tenant_id: string;
  /** The person it is for: built with their permissions, visible only to them. */
  user_id: string;
  /** Their membership when they scheduled it; removed and invited again, the schedule stops. */
  membership_id: string;
  report_type: ReportType;
  cadence: ReportCadence;
  /** 0 = Sunday … 6 = Saturday, for weekly. */
  weekday: number | null;
  /** 1–28, for monthly (no 29–31, so every month has the day). */
  day_of_month: number | null;
  /** Hour of the day in the shop's timezone. */
  local_hour: number;
  /** Also notify this person's phones when the report is ready (the app always lists it). */
  push: boolean;
  enabled: boolean;
  /** Why the job turned it off (the person lost access to this report's data). */
  disabled_reason?: string;
  next_run_at: string;
  last_run_at?: string;
  created_at: string;
  updated_at: string;
}

export interface GeneratedReportRecord {
  id: string;
  tenant_id: string;
  schedule_id: string;
  user_id: string;
  report_type: ReportType;
  /** The period it covers, as local dates (inclusive). */
  period: { name: string; from_date: string; to_date: string };
  /** The figures, as the Owner Assistant's tools returned them. */
  data: Record<string, unknown>;
  /** One report per schedule and run slot. */
  slot: string;
  created_at: string;
}

export interface ReportScheduleView {
  id: string;
  report_type: ReportType;
  cadence: ReportCadence;
  weekday: number | null;
  day_of_month: number | null;
  local_hour: number;
  push: boolean;
  enabled: boolean;
  disabled_reason: string | null;
  next_run_at: string;
  last_run_at: string | null;
  created_at: string;
}
