/** Shapes of the CommerceOS API responses the app reads (see src/app/api/v1/** in the web project). */

export type RoleName = string;

export interface SignedIn {
  mfa_required: false;
  access_token: string;
  access_expires_in: number;
  refresh_token: string;
  session_id: string;
  user: { id: string; email: string; name: string };
  tenant: { id: string; name: string; slug: string; currency: string };
  role: RoleName;
}
export type SignInStart = SignedIn | { mfa_required: true; mfa_token: string };

export type Section<T> = ({ available: true } & T) | { available: false; reason: "permission" | "unavailable" };

export interface Change {
  previous: number;
  change: number;
  change_pct: number | null;
}

export interface NeedsYouItem {
  type: "handoff" | "ai_approval" | "payment_exception";
  id: string;
  title: string;
  detail: string;
  created_at: string;
  due_at: string | null;
  deep_link: { screen: "chat" | "approvals" | "orders"; id: string };
  allowed_actions: string[];
  step_up_actions: string[];
  web_only: boolean;
}

export interface HomeData {
  generated_at: string;
  shop: { name: string; timezone: string; currency: string };
  sales: Section<{
    revenue_bdt: number;
    orders: number;
    cancelled: number;
    revenue_change: Change;
    orders_change: Change;
    hourly_revenue_bdt?: number[];
  }>;
  pending_orders: Section<{ count: number }>;
  low_stock: Section<{ items: number; sold_out: number; soonest: { product: string; available: number; days_of_stock_left: number | null } | null }>;
  unpaid_cod: Section<{ unreconciled_cod_bdt: number }>;
  open_chats: Section<{ open: number; waiting_for_review: number; oldest_waiting_minutes: number | null }>;
  needs_you: Section<{ total: number; items: NeedsYouItem[] }>;
  unread_alerts: number | null;
}

export interface OrderSummary {
  id: string;
  order_number: string;
  status: string;
  payment_method: string;
  payment_status: string;
  fulfillment_status: string;
  grand_total: number;
  currency: string;
  customer_name: string | null;
  district: string | null;
  source: string;
  created_at: string;
}

export interface OrderItem {
  id: string;
  product_name_snapshot: string;
  sku_snapshot: string;
  unit_price: number;
  quantity: number;
  line_total: number;
}

export interface OrderFull {
  id: string;
  order_number: string;
  status: string;
  subtotal: number;
  grand_total: number;
  shipping_total: number;
  discount_total: number;
  payment_method: string;
  payment_status: string;
  fulfillment_status: string;
  source: string;
  created_at: string;
  customer_name?: string;
  shipping_address_snapshot?: { district?: string; area?: string; address_line_1?: string; upazila?: string };
  items?: OrderItem[];
}

export interface OrderDetail {
  order: OrderFull;
  payments: Array<{ id: string; amount: number; status: string; method?: string; provider?: string }>;
  shipments: Array<{ id: string; status: string; courier?: string; tracking_number?: string }>;
  timeline: Array<{ id: string; event_type?: string; type?: string; created_at: string }>;
}

export interface LowStockItem {
  variant_id: string;
  product: string;
  sku: string;
  available: number;
  reorder_point: number;
  sold_last_30_days: number;
  average_daily_sales: number;
  days_of_stock_left: number | null;
  sold_out: boolean;
}

export interface LowStockData {
  low_stock_items: number;
  sold_out_items: number;
  sales_window_days: number;
  items: LowStockItem[];
}

export interface AlertItem {
  id: string;
  alert_key: string;
  title: string;
  text: string;
  route: string;
  created_at: string;
  read: boolean;
}

export interface AssistantTurn {
  id: string;
  question: string;
  answer: string | null;
  status: string;
  mode: string | null;
  tools_used: string[];
  created_at: string;
  answered_at: string | null;
}

export type InboxQueue = "NEEDS_PERSON" | "AGENT" | "TEAM" | "DONE";

export interface InboxConversation {
  id: string;
  channel_type: string;
  status: string;
  unread_count: number;
  last_message_at: string;
  queue: InboxQueue;
  channel_name?: string;
  customer?: { first_name?: string; last_name?: string; phone?: string };
  owner?: { id: string; name: string };
  last_message?: { text: string; direction: "INBOUND" | "OUTBOUND"; sender_type: string; is_ai: boolean; created_at: string };
  escalation?: { id: string; trigger_reason: string; priority: string; sla_due_at: string; created_at: string };
  metadata?: { agent_shadow_reply?: { text?: string; run_id?: string; message_id?: string; rating?: unknown; at?: string } } & Record<string, unknown>;
}

export interface InboxMeta {
  total: number;
  agent_mode: "AUTONOMOUS" | "SHADOW" | "OFF";
  queues: Record<InboxQueue, number> & { mine: number; oldest_waiting_since: string | null };
}

export interface ChatMessage {
  id: string;
  direction: "INBOUND" | "OUTBOUND";
  sender_type: string;
  message_type: string;
  text: string;
  status: string;
  metadata?: Record<string, unknown>;
  created_at: string;
}

export type ReportType = "sales_summary" | "orders_delivery" | "cod_payments" | "stock";
export type ReportCadence = "daily" | "weekly" | "monthly";

export interface ReportSchedule {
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

export interface GeneratedReportRow {
  id: string;
  report_type: ReportType;
  title?: string;
  period: { name: string; from_date: string; to_date: string };
  created_at: string;
  headline: string;
}

export interface GeneratedReport {
  id: string;
  report_type: ReportType;
  title: string;
  period: { name: string; from_date: string; to_date: string };
  data: Record<string, unknown>;
  created_at: string;
}

export interface MobileSessionRow {
  id: string;
  device_name: string;
  platform: string;
  app_version?: string;
  created_at: string;
  last_used_at: string;
  current: boolean;
}

export interface PushDevice {
  muted_alerts: string[];
  enabled: boolean;
}
