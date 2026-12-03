import { ReportScheduleService } from "@/domains/reports/report-schedule.service";
import { extractRequestContext, apiSuccess, apiError } from "@/lib/api-response";
import { withStore } from "@/lib/store-unit";

/** One of the caller's reports in full (ADR-134); anyone else's, or a type they can no longer see, is 404. Read-only. */
async function handleGET(request: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const ctx = await extractRequestContext(request);
    const { id } = await params;
    const r = ReportScheduleService.getGenerated(ctx, id);
    return apiSuccess({
      report: { id: r.id, report_type: r.report_type, title: r.title, period: r.period, data: r.data, created_at: r.created_at },
    });
  } catch (err) {
    return apiError(err);
  }
}

export const GET = withStore("GET", handleGET);
