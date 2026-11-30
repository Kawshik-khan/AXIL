import { z } from "zod";
import { MobileSessionService } from "@/domains/auth/mobile-session.service";
import { apiError } from "@/lib/api-response";
import { verifyWorkspaceMfaPendingToken } from "@/lib/security";
import { AppError } from "@/lib/errors";
import { enforceRateLimit, MINUTE } from "@/lib/rate-limit";
import { withStore } from "@/lib/store-unit";
import { parseOrThrow, readJson } from "@/lib/validation";
import { MobileDeviceBody, mobileSignInResponse } from "../../mobile-schemas";

const Body = z
  .object({
    mfa_token: z.string().min(1).max(4096),
    code: z.string().trim().min(6, "Enter the code from your authenticator.").max(32),
    device: MobileDeviceBody,
  })
  .strict();

/** Second sign-in step on the phone for accounts with an authenticator (mirrors /api/v1/auth/mfa/verify). */
async function handlePOST(request: Request) {
  try {
    const { mfa_token, code, device } = parseOrThrow(Body, await readJson(request));
    const pending = await verifyWorkspaceMfaPendingToken(mfa_token);
    if (!pending) {
      throw new AppError("MFA_TOKEN_INVALID", "Sign-in expired. Enter your email and password again.", 401);
    }
    // The same per-account counter as the web step, so code guessing can't be spread over both
    await enforceRateLimit(`wmfa:login:${pending.userId}`, 5, 15 * MINUTE);
    return mobileSignInResponse(await MobileSessionService.completeMfa(mfa_token, code, device));
  } catch (err) {
    return apiError(err);
  }
}

export const POST = withStore("POST", handlePOST);
