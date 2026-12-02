import { z } from "zod";
import { ReportScheduleService, REPORT_PAGE_MAX } from "@/domains/reports/report-schedule.service";
import { extractRequestContext, apiSuccess, apiError } from "@/lib/api-response";
import { parseOrThrow } from "@/lib/validation";
import { withStore } from "@/lib/store-unit";

const Query = z
  .object({
    cursor: z.string().max(200).regex(/^[A-Za-z0-9_-]+$/).optional(),
    limit: z.coerce.number().int().min(1).max(REPORT_PAGE_MAX).optional(),
  })
  .strict();

/** The caller's own built reports (ADR-134), newest first, only types they may still see. Read-only. */
async function handleGET(request: Request) {
  try {
    const ctx = await extractRequestContext(request);
    const q = parseOrThrow(Query, Object.fromEntries(new URL(request.url).searchParams));
    return apiSuccess(ReportScheduleService.listGenerated(ctx, q));
  } catch (err) {
    return apiError(err);
  }
}

export const GET = withStore("GET", handleGET);
