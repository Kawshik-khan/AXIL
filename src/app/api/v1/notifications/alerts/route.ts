import { z } from "zod";
import { AlertInboxService, ALERT_PAGE_MAX } from "@/domains/notifications/alert-inbox.service";
import { extractRequestContext, apiSuccess, apiError } from "@/lib/api-response";
import { parseOrThrow } from "@/lib/validation";
import { withStore } from "@/lib/store-unit";

const Query = z
  .object({
    cursor: z.string().max(200).regex(/^[A-Za-z0-9_-]+$/).optional(),
    limit: z.coerce.number().int().min(1).max(ALERT_PAGE_MAX).optional(),
    type: z.string().max(40).regex(/^[a-z_]+$/).optional(),
  })
  .strict();

/**
 * The app's alert list (ADR-132), newest first, with the unread count; `next_cursor` fetches the next page. Each alert is listed only for people whose role
 * may see what it is about; a role that may see none gets an empty list. Read-only (marking read is a POST).
 */
async function handleGET(request: Request) {
  try {
    const ctx = await extractRequestContext(request);
    const params = Object.fromEntries(new URL(request.url).searchParams);
    const q = parseOrThrow(Query, params);
    return apiSuccess(AlertInboxService.list(ctx, { cursor: q.cursor, limit: q.limit, key: q.type }));
  } catch (err) {
    return apiError(err);
  }
}

export const GET = withStore("GET", handleGET);
