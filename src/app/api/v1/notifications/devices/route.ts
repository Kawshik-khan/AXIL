import { z } from "zod";
import { PushDeviceService } from "@/domains/notifications/push.service";
import { extractRequestContext, apiSuccess, apiError } from "@/lib/api-response";
import { enforceRateLimit, MINUTE } from "@/lib/rate-limit";
import { withStore } from "@/lib/store-unit";
import { parseOrThrow, readJson } from "@/lib/validation";

const Body = z
  .object({
    push_token: z.string().trim().min(1).max(200),
    platform: z.enum(["ios", "android"]),
  })
  .strict();

/**
 * Registers this phone's Expo push token for its mobile session (ADR-131). Only the mobile app can call it (a request
 * signed with a mobile access token); the user and workspace come from that session. Like the session routes it acts
 * only on the caller's own phone, so it needs no permission: what each alert needs is checked when it is sent.
 */
async function handlePOST(request: Request) {
  try {
    const ctx = await extractRequestContext(request);
    await enforceRateLimit(`push:register:${ctx.user.id}`, 20, 15 * MINUTE);
    const body = parseOrThrow(Body, await readJson(request));
    return apiSuccess({ device: PushDeviceService.register(ctx, body) }, undefined, 201);
  } catch (err) {
    return apiError(err);
  }
}

export const POST = withStore("POST", handlePOST);
