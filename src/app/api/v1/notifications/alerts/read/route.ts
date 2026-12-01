import { z } from "zod";
import { AlertInboxService } from "@/domains/notifications/alert-inbox.service";
import { extractRequestContext, apiSuccess, apiError } from "@/lib/api-response";
import { parseOrThrow, readJson } from "@/lib/validation";
import { withStore } from "@/lib/store-unit";
import { enforceRateLimit, MINUTE } from "@/lib/rate-limit";

const Body = z.object({ up_to: z.string().datetime({ offset: true }).optional() }).strict();

/**
 * Marks the caller's alerts read up to a time (ADR-132). The app sends the newest `created_at` it showed, so alerts that
 * arrived since stay unread; without `up_to` everything up to now is marked. It changes only the caller's own read marker in
 * this workspace, like the session routes, so it needs no permission.
 */
async function handlePOST(request: Request) {
  try {
    const ctx = await extractRequestContext(request);
    await enforceRateLimit(`alerts:read:${ctx.tenant.id}:${ctx.user.id}`, 60, MINUTE);
    const body = parseOrThrow(Body, await readJson(request));
    return apiSuccess(AlertInboxService.markRead(ctx, body.up_to));
  } catch (err) {
    return apiError(err);
  }
}

export const POST = withStore("POST", handlePOST);
