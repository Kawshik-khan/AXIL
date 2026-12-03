import { MobileSessionService } from "@/domains/auth/mobile-session.service";
import { extractRequestContext, apiSuccess, apiError } from "@/lib/api-response";
import { withStore } from "@/lib/store-unit";

/** The caller's own signed-in phones in this workspace (ADR-130). Works from the web too. Read-only. */
async function handleGET(request: Request) {
  try {
    const ctx = await extractRequestContext(request);
    return apiSuccess({ sessions: MobileSessionService.list(ctx) });
  } catch (err) {
    return apiError(err);
  }
}

export const GET = withStore("GET", handleGET);
