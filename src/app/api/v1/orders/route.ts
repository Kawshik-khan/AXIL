import { z } from "zod";
import { extractRequestContext, apiSuccess, apiError } from "@/lib/api-response";
import { OrderService } from "@/domains/orders/order.service";
import { withStore } from "@/lib/store-unit";
import { parseOrThrow } from "@/lib/validation";
import type { Customer, Order } from "@/types/commerce";
import { readTenantRows } from "@/infrastructure/db/tenant-rows";

/**
 * Paging is bounded (ADR-135): a page is 1–100 orders; out-of-range or non-numeric limit/offset are clamped, never
 * refused (phase-d contract) and never read as the whole table. Other keys are ignored as before.
 */
const clampInt = (min: number, max: number) =>
  z.preprocess((v) => {
    const n = typeof v === "string" ? Number.parseInt(v, 10) : Number.NaN;
    return Number.isFinite(n) ? Math.min(Math.max(n, min), max) : undefined;
  }, z.number().int().optional());
const ListQuery = z.object({
  status: z.string().max(40).optional(),
  payment_status: z.string().max(40).optional(),
  customer_id: z.string().max(100).optional(),
  /** Cut to 200 characters rather than refused, so a long paste in a search box still searches. */
  search: z.string().transform((s) => s.slice(0, 200)).optional(),
  /** Present (even empty, for the first page): keyset paging with next_cursor. */
  cursor: z.string().max(500).optional(),
  limit: clampInt(1, 100),
  offset: clampInt(0, 1_000_000),
  /** `summary`: one light row per order for a phone list (no phone number, address lines, notes or items). */
  fields: z.enum(["full", "summary"]).optional(),
});

type ListedOrder = Order & { customer_name?: string; customer_phone?: string };

/**
 * Customer names for summary rows the list didn't join (keyset pages return bare orders): one tenant-scoped read of
 * just the page's customers.
 */
async function customerNames(tenantId: string, rows: ListedOrder[]): Promise<Map<string, string>> {
  const missing = [...new Set(rows.filter((o) => !o.customer_name && o.customer_id).map((o) => o.customer_id))];
  if (!missing.length) return new Map();
  const customers = await readTenantRows<Customer>("customers", tenantId, { field: "id", values: missing });
  return new Map(customers.map((c) => [c.id, `${c.first_name ?? ""} ${c.last_name ?? ""}`.trim()]));
}

function summaryOf(o: ListedOrder, names: Map<string, string>) {
  return {
    id: o.id,
    order_number: o.order_number,
    status: o.status,
    payment_method: o.payment_method,
    payment_status: o.payment_status,
    fulfillment_status: o.fulfillment_status,
    grand_total: o.grand_total,
    currency: o.currency,
    customer_name: o.customer_name || names.get(o.customer_id) || null,
    district: o.shipping_address_snapshot?.district ?? null,
    source: o.source,
    created_at: o.created_at,
  };
}

async function handleGET(request: Request) {
  try {
    const context = await extractRequestContext(request);
    const raw = Object.fromEntries(new URL(request.url).searchParams);
    const q = parseOrThrow(ListQuery, Object.fromEntries(Object.entries(raw).filter(([k, v]) => v !== "" || k === "cursor")));

    const result = await OrderService.listOrders(context, {
      status: q.status,
      payment_status: q.payment_status,
      customer_id: q.customer_id,
      search: q.search,
      limit: q.limit,
      offset: q.offset,
      cursor: q.cursor,
    });

    let orders: unknown[] = result.orders;
    if (q.fields === "summary") {
      const rows = result.orders as ListedOrder[];
      const names = await customerNames(context.tenant.id, rows);
      orders = rows.map((o) => summaryOf(o, names));
    }
    return apiSuccess(orders, {
      total: result.total,
      next_cursor: result.next_cursor ?? null,
      has_more: result.has_more ?? false,
    });
  } catch (err) {
    return apiError(err);
  }
}

const Address = z
  .object({
    division: z.string().optional(),
    district: z.string().trim().min(1),
    upazila: z.string().optional(),
    area: z.string().optional(),
    address_line_1: z.string().trim().min(1),
    postal_code: z.string().optional(),
  })
  .strict();

/** Strict order body: whole positive quantities, known payment methods, a district (FX-35 step 5, FX-36 M5). */
const CreateOrderBody = z
  .object({
    customer: z
      .object({
        first_name: z.string().trim().min(1),
        last_name: z.string().trim().default(""),
        phone: z.string().trim().min(6),
        email: z.string().email().optional(),
      })
      .strict(),
    delivery_address: Address,
    delivery_zone: z.enum(["INSIDE_DHAKA", "OUTSIDE_DHAKA"]).optional(), // derived from the district on the server
    items: z.array(z.object({ variant_id: z.string().min(1), quantity: z.number().int().positive() }).strict()).min(1),
    payment_method: z.enum(["COD", "BKASH", "NAGAD", "ROCKET", "CARD"]),
    coupon_code: z.string().trim().min(1).optional(),
    notes: z.string().max(2000).optional(),
    warehouse_id: z.string().optional(),
  })
  .strict();

async function handlePOST(request: Request) {
  try {
    const context = await extractRequestContext(request);
    const body = CreateOrderBody.parse(await request.json());

    const order = await OrderService.createOrder(context, body);
    return apiSuccess({ order }, undefined, 201);
  } catch (err) {
    return apiError(err);
  }
}

export const GET = withStore("GET", handleGET);
export const POST = withStore("POST", handlePOST);
