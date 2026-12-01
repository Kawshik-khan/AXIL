import { MobileHomeService } from "@/domains/mobile/mobile-home.service";
import { extractRequestContext, apiSuccess, apiError } from "@/lib/api-response";
import { withStore } from "@/lib/store-unit";
import { enforceRateLimit, MINUTE } from "@/lib/rate-limit";

/**
 * The mobile app's Home screen in one call (ADR-133): today's sales with an hourly sparkline, pending orders, low stock,
 * unpaid COD, open customer chats, the top of "Needs you" and the unread alert count. Each section is filled only for a
 * role that may see its data; the others say why they're empty. Read-only.
 */
async function handleGET(request: Request) {
  try {
    const ctx = await extractRequestContext(request);
    // Pull-to-refresh can repeat this; it runs several aggregate reads
    await enforceRateLimit(`mobile:home:${ctx.tenant.id}:${ctx.user.id}`, 60, MINUTE);
    const response = apiSuccess(await MobileHomeService.home(ctx));
    response.headers.set("Cache-Control", "private, no-store");
    return response;
  } catch (err) {
    return apiError(err);
  }
}

export const GET = withStore("GET", handleGET);
