import { z } from "zod";
import { PushDeviceService } from "@/domains/notifications/push.service";
import { extractRequestContext, apiSuccess, apiError } from "@/lib/api-response";
import { withStore } from "@/lib/store-unit";
import { parseOrThrow, readJson } from "@/lib/validation";
import { EVENT_ALERT_KEYS } from "@/types/notifications";

/** This phone's push registration (ADR-131), or null. Read-only. */
async function handleGET(request: Request) {
  try {
    const ctx = await extractRequestContext(request);
    return apiSuccess({ device: PushDeviceService.current(ctx) });
  } catch (err) {
    return apiError(err);
  }
}

const Patch = z.object({ muted_alerts: z.array(z.enum(EVENT_ALERT_KEYS)).max(EVENT_ALERT_KEYS.length) }).strict();

/** Mutes alerts on this phone only (the workspace's own alert switches are in /notifications/settings). */
async function handlePATCH(request: Request) {
  try {
    const ctx = await extractRequestContext(request);
    const { muted_alerts } = parseOrThrow(Patch, await readJson(request));
    return apiSuccess({ device: PushDeviceService.setMuted(ctx, muted_alerts) });
  } catch (err) {
    return apiError(err);
  }
}

/** Stops push to this phone. Signing the phone out does this too. */
async function handleDELETE(request: Request) {
  try {
    const ctx = await extractRequestContext(request);
    return apiSuccess(PushDeviceService.remove(ctx));
  } catch (err) {
    return apiError(err);
  }
}

export const GET = withStore("GET", handleGET);
export const PATCH = withStore("PATCH", handlePATCH);
export const DELETE = withStore("DELETE", handleDELETE);
