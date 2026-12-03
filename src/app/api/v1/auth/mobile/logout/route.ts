import { MobileSessionService } from "@/domains/auth/mobile-session.service";
import { extractRequestContext, apiSuccess, apiError } from "@/lib/api-response";
import { withStore } from "@/lib/store-unit";

/** Signs out the phone making the request (ADR-130). Its refresh and access tokens stop working at once. */
async function handlePOST(request: Request) {
  try {
    const ctx = await extractRequestContext(request);
    return apiSuccess(MobileSessionService.signOutCurrent(ctx));
  } catch (err) {
    return apiError(err);
  }
}

export const POST = withStore("POST", handlePOST);
