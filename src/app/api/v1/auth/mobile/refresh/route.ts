import { z } from "zod";
import { MobileSessionService } from "@/domains/auth/mobile-session.service";
import { apiError } from "@/lib/api-response";
import { AppError, isAppError } from "@/lib/errors";
import { checkRateLimit, enforceRateLimit, clientKey, MINUTE } from "@/lib/rate-limit";
import { withStore } from "@/lib/store-unit";
import { parseOrThrow, readJson } from "@/lib/validation";
import { mobileSignInResponse } from "../mobile-schemas";

const Body = z.object({ refresh_token: z.string().min(1).max(256) }).strict();

/**
 * New access and refresh tokens for a signed-in phone (ADR-130). The old refresh token stops working; presenting it
 * again later ends the session (copied token). Two calls racing within 30 seconds get 409 instead.
 */
async function handlePOST(request: Request) {
  try {
    const { refresh_token } = parseOrThrow(Body, await readJson(request));
    const client = clientKey(request);
    if (client) await enforceRateLimit(`mobile:refresh:client:${client}`, 120, 15 * MINUTE);
    try {
      return mobileSignInResponse(await MobileSessionService.refresh(refresh_token));
    } catch (err) {
      // Only refused attempts are counted per session, so someone who knows a session id can't use up the real phone's
      // allowance and lock it out; the phone's own valid token is never limited here
      const sessionId = MobileSessionService.sessionIdOf(refresh_token);
      if (sessionId && isAppError(err) && err.statusCode === 401) {
        const failures = await checkRateLimit(`mobile:refresh:failed:${sessionId}`, 30, 15 * MINUTE);
        if (!failures.allowed) {
          throw new AppError("RATE_LIMITED", "Too many requests. Try again later.", 429, { retry_after_sec: failures.retryAfterSec });
        }
      }
      throw err;
    }
  } catch (err) {
    return apiError(err);
  }
}

export const POST = withStore("POST", handlePOST);
