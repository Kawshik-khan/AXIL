import { z } from "zod";
import type { MobileSignIn } from "@/domains/auth/mobile-session.service";
import { apiSuccess } from "@/lib/api-response";

/** The phone signing in (ADR-130). Shown back to the user in their list of signed-in phones. */
export const MobileDeviceBody = z
  .object({
    name: z.string({ error: "Device name is required." }).trim().min(1, "Device name is required.").max(80),
    platform: z.enum(["ios", "android"], { error: "platform must be ios or android." }),
    app_version: z
      .string()
      .trim()
      .max(32)
      .regex(/^[0-9A-Za-z.+-]+$/, "app_version may contain letters, digits, '.', '+' and '-' only.")
      .optional(),
  })
  .strict();

/** Tokens are never cached by a proxy or the app's HTTP cache. */
export function mobileSignInResponse(result: MobileSignIn, status = 200) {
  const response = apiSuccess(
    {
      mfa_required: false,
      ...result.tokens,
      user: result.user,
      tenant: result.tenant,
      role: result.role,
    },
    undefined,
    status
  );
  response.headers.set("Cache-Control", "no-store");
  return response;
}
