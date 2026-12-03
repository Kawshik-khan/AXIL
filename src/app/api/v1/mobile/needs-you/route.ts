import { z } from "zod";
import { MobileHomeService, NEEDS_YOU_MAX } from "@/domains/mobile/mobile-home.service";
import { extractRequestContext, apiSuccess, apiError } from "@/lib/api-response";
import { parseOrThrow } from "@/lib/validation";
import { withStore } from "@/lib/store-unit";

const Query = z.object({ limit: z.coerce.number().int().min(1).max(NEEDS_YOU_MAX).optional() }).strict();

/**
 * What is waiting on a person (ADR-133): customer chats handed to a person, AI actions waiting for approval, payment
 * exceptions; each only for a role that may see it, with what that role may do from the phone. Read-only.
 */
async function handleGET(request: Request) {
  try {
    const ctx = await extractRequestContext(request);
    const q = parseOrThrow(Query, Object.fromEntries(new URL(request.url).searchParams));
    const response = apiSuccess(MobileHomeService.needsYou(ctx, { limit: q.limit }));
    response.headers.set("Cache-Control", "private, no-store");
    return response;
  } catch (err) {
    return apiError(err);
  }
}

export const GET = withStore("GET", handleGET);
