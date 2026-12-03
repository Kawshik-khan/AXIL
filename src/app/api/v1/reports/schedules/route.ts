import { z } from "zod";
import { ReportScheduleService, REPORT_CADENCES, REPORT_TYPES } from "@/domains/reports/report-schedule.service";
import { extractRequestContext, apiSuccess, apiError } from "@/lib/api-response";
import { enforceRateLimit, MINUTE } from "@/lib/rate-limit";
import { parseOrThrow, readJson } from "@/lib/validation";
import { withStore } from "@/lib/store-unit";

/** The caller's own report schedules (ADR-134). Read-only. */
async function handleGET(request: Request) {
  try {
    const ctx = await extractRequestContext(request);
    return apiSuccess({ schedules: ReportScheduleService.list(ctx) });
  } catch (err) {
    return apiError(err);
  }
}

const Body = z
  .object({
    report_type: z.enum(REPORT_TYPES),
    cadence: z.enum(REPORT_CADENCES),
    weekday: z.number().int().min(0).max(6).nullable().optional(),
    day_of_month: z.number().int().min(1).max(28).nullable().optional(),
    local_hour: z.number().int().min(0).max(23),
    push: z.boolean().optional(),
  })
  .strict();

/**
 * Schedules a report for the caller (ADR-134). Needs the permission of the report's data (checked in the service with
 * assertCan); it is built with the caller's permissions at run time and only the caller sees it.
 */
async function handlePOST(request: Request) {
  try {
    const ctx = await extractRequestContext(request);
    await enforceRateLimit(`reports:schedules:${ctx.tenant.id}:${ctx.user.id}`, 30, MINUTE);
    const body = parseOrThrow(Body, await readJson(request));
    return apiSuccess({ schedule: ReportScheduleService.create(ctx, body) }, undefined, 201);
  } catch (err) {
    return apiError(err);
  }
}

export const GET = withStore("GET", handleGET);
export const POST = withStore("POST", handlePOST);
