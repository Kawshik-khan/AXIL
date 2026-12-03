import { z } from "zod";
import { ReportScheduleService, REPORT_CADENCES } from "@/domains/reports/report-schedule.service";
import { extractRequestContext, apiSuccess, apiError } from "@/lib/api-response";
import { enforceRateLimit, MINUTE } from "@/lib/rate-limit";
import { parseOrThrow, readJson } from "@/lib/validation";
import { withStore } from "@/lib/store-unit";

const Patch = z
  .object({
    cadence: z.enum(REPORT_CADENCES).optional(),
    weekday: z.number().int().min(0).max(6).nullable().optional(),
    day_of_month: z.number().int().min(1).max(28).nullable().optional(),
    local_hour: z.number().int().min(0).max(23).optional(),
    push: z.boolean().optional(),
    enabled: z.boolean().optional(),
  })
  .strict()
  .refine((b) => Object.keys(b).length > 0, { message: "Nothing to change." });

/** Changes one of the caller's schedules (ADR-134); turning it on or changing it needs the data's permission. */
async function handlePATCH(request: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const ctx = await extractRequestContext(request);
    await enforceRateLimit(`reports:schedules:${ctx.tenant.id}:${ctx.user.id}`, 30, MINUTE);
    const { id } = await params;
    const body = parseOrThrow(Patch, await readJson(request));
    return apiSuccess({ schedule: ReportScheduleService.update(ctx, id, body) });
  } catch (err) {
    return apiError(err);
  }
}

/** Deletes one of the caller's schedules. Anyone else's is 404. Like the session routes, it only stops something. */
async function handleDELETE(request: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const ctx = await extractRequestContext(request);
    const { id } = await params;
    return apiSuccess(ReportScheduleService.remove(ctx, id));
  } catch (err) {
    return apiError(err);
  }
}

export const PATCH = withStore("PATCH", handlePATCH);
export const DELETE = withStore("DELETE", handleDELETE);
