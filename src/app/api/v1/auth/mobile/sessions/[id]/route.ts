import { MobileSessionService } from "@/domains/auth/mobile-session.service";
import { extractRequestContext, apiSuccess, apiError } from "@/lib/api-response";
import { withStore } from "@/lib/store-unit";

/**
 * Signs out one of the caller's own phones (ADR-130). Only the caller's sessions in this workspace can be named;
 * anything else is 404. Like "sign out everywhere", it acts on the caller's own sessions, so it needs no permission.
 */
async function handleDELETE(request: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const ctx = await extractRequestContext(request);
    const { id } = await params;
    return apiSuccess(MobileSessionService.revoke(ctx, id));
  } catch (err) {
    return apiError(err);
  }
}

export const DELETE = withStore("DELETE", handleDELETE);
