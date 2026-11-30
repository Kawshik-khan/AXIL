import { z } from "zod";
import { MobileSessionService } from "@/domains/auth/mobile-session.service";
import { apiSuccess, apiError } from "@/lib/api-response";
import { enforceRateLimit, clientKey, MINUTE } from "@/lib/rate-limit";
import { withStore } from "@/lib/store-unit";
import { parseOrThrow, readJson } from "@/lib/validation";
import { MobileDeviceBody, mobileSignInResponse } from "../mobile-schemas";

// Strict (ADR-104): role and any other unknown key are rejected. workspace_id only picks which of the caller's
// own workspaces to open (tenantId on /api/v1/auth/login); a workspace they aren't a member of is ignored.
const Body = z
  .object({
    email: z.string({ error: "Email is required." }).trim().min(1, "Email is required.").max(254),
    password: z.string({ error: "Password is required." }).min(1, "Password is required.").max(200),
    workspace_id: z.string().max(100).optional(),
    device: MobileDeviceBody,
  })
  .strict();

/**
 * Mobile app sign-in (ADR-130). Same checks and the same brute-force limits as the web sign-in (the counters are
 * shared, so switching between web and app doesn't buy extra guesses). Returns tokens in the body; sets no cookie.
 */
async function handlePOST(request: Request) {
  try {
    const body = parseOrThrow(Body, await readJson(request));
    const email = body.email.toLowerCase();
    await enforceRateLimit(`login:tenant:email:${email}`, 10, 15 * MINUTE);
    const client = clientKey(request);
    if (client) await enforceRateLimit(`login:tenant:client:${client}`, 50, 15 * MINUTE);

    const start = await MobileSessionService.signIn(body.email, body.password, body.workspace_id, body.device);
    if (start.mfa_required) {
      const challenge = apiSuccess({ mfa_required: true, mfa_token: start.mfa_token });
      challenge.headers.set("Cache-Control", "no-store");
      return challenge;
    }
    return mobileSignInResponse(start);
  } catch (err) {
    return apiError(err);
  }
}

export const POST = withStore("POST", handlePOST);
