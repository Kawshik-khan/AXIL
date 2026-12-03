import { z } from "zod";
import { lowStockRows } from "@/domains/ai/owner-assistant/owner-tools";
import { RbacService } from "@/domains/rbac/service";
import { PERMISSIONS } from "@/lib/permissions";
import { extractRequestContext, apiSuccess, apiError } from "@/lib/api-response";
import { parseOrThrow } from "@/lib/validation";
import { withStore } from "@/lib/store-unit";

const Query = z.object({ limit: z.coerce.number().int().min(1).max(50).optional() }).strict();

/**
 * The phone's Low stock screen (ADR-135): items at or below their reorder point or sold out, soonest to run out
 * first, with 30-day sales and days of stock left — the same numbers as Home and the Owner Assistant. Read-only.
 */
async function handleGET(request: Request) {
  try {
    const ctx = await extractRequestContext(request);
    RbacService.assertCan(ctx, PERMISSIONS.INVENTORY_READ);
    const { limit = 20 } = parseOrThrow(Query, Object.fromEntries(new URL(request.url).searchParams));
    const rows = await lowStockRows(ctx.tenant.id);
    const response = apiSuccess({
      low_stock_items: rows.length,
      sold_out_items: rows.filter((r) => r.sold_out).length,
      sales_window_days: 30,
      items: rows.slice(0, limit),
    });
    response.headers.set("Cache-Control", "private, no-store");
    return response;
  } catch (err) {
    return apiError(err);
  }
}

export const GET = withStore("GET", handleGET);
