import { AlertInboxService } from "@/domains/notifications/alert-inbox.service";
import { extractRequestContext, apiSuccess, apiError } from "@/lib/api-response";
import { withStore } from "@/lib/store-unit";

/** The unread badge for the app's alert list (ADR-132): at most 100 is counted ("99+"). Read-only. */
async function handleGET(request: Request) {
  try {
    const ctx = await extractRequestContext(request);
    return apiSuccess({ unread_count: AlertInboxService.unreadCount(ctx) });
  } catch (err) {
    return apiError(err);
  }
}

export const GET = withStore("GET", handleGET);
