/**
 * Scheduled reports (ADR-134): run times in the shop's timezone, who may schedule and see what, the job building
 * reports with the person's permissions at run time, at most one report per slot, and the push notice.
 */
import assert from "assert";
import { db } from "@/infrastructure/db";
import { AuthService } from "@/domains/auth/service";
import { MobileSessionService } from "@/domains/auth/mobile-session.service";
import { ReportScheduleService, REPORT_PERMISSION, nextRunAt, periodFor } from "@/domains/reports/report-schedule.service";
import { JobsService } from "@/domains/jobs/jobs.service";
import { RbacService } from "@/domains/rbac/service";
import { ASSIGNABLE_ROLES, type RoleName } from "@/lib/permissions";
import { hashPassword } from "@/lib/security";
import { setOutboundTransportForTesting } from "@/lib/outbound-http";
import { resetRateLimitsForTesting } from "@/lib/rate-limit";
import { randomSuffix } from "@/lib/ids";

const GREEN = "\x1b[32m";
const RED = "\x1b[31m";
const RESET = "\x1b[0m";
const BOLD = "\x1b[1m";
let passed = 0;
let failed = 0;
async function runTest(name: string, fn: () => Promise<void> | void) {
  try {
    await fn();
    console.log(`  ${GREEN}✓ PASS${RESET} - ${name}`);
    passed++;
  } catch (err) {
    console.error(`  ${RED}✗ FAIL${RESET} - ${name}`);
    console.error(err);
    failed++;
  }
}

const BASE = "http://localhost:3000/api/v1";
type Handler = (r: Request, ctx?: unknown) => Promise<Response>;
type Json = Record<string, any>; // eslint-disable-line @typescript-eslint/no-explicit-any -- response bodies are free-form JSON

async function main() {
  console.log(`\n${BOLD}SCHEDULED REPORTS (ADR-134)${RESET}\n`);
  db.clearAllForTesting();
  const savedExpo = process.env.EXPO_ACCESS_TOKEN;

  const schedules = (await import("@/app/api/v1/reports/schedules/route")) as { GET: Handler; POST: Handler };
  const scheduleById = (await import("@/app/api/v1/reports/schedules/[id]/route")) as { PATCH: Handler; DELETE: Handler };
  const generated = (await import("@/app/api/v1/reports/generated/route")) as { GET: Handler };
  const generatedById = (await import("@/app/api/v1/reports/generated/[id]/route")) as { GET: Handler };
  const devices = (await import("@/app/api/v1/notifications/devices/route")) as { POST: Handler };
  const auth = (token: string) => ({ authorization: `Bearer ${token}`, "content-type": "application/json" });
  const json = async (res: Response): Promise<Json> => (await res.json()) as Json;
  const create = (token: string, body: Json) => schedules.POST(new Request(`${BASE}/reports/schedules`, { method: "POST", headers: auth(token), body: JSON.stringify(body) }));
  const patch = (token: string, id: string, body: Json) =>
    scheduleById.PATCH(new Request(`${BASE}/reports/schedules/${id}`, { method: "PATCH", headers: auth(token), body: JSON.stringify(body) }), { params: Promise.resolve({ id }) });
  const remove = (token: string, id: string) =>
    scheduleById.DELETE(new Request(`${BASE}/reports/schedules/${id}`, { method: "DELETE", headers: auth(token) }), { params: Promise.resolve({ id }) });
  const listGenerated = async (token: string, q = "") => (await json(await generated.GET(new Request(`${BASE}/reports/generated${q}`, { headers: auth(token) })))).data;
  const getReport = (token: string, id: string) => generatedById.GET(new Request(`${BASE}/reports/generated/${id}`, { headers: auth(token) }), { params: Promise.resolve({ id }) });

  const password = "Report-Owner-Pass-2026!";
  const newShop = (label: string) =>
    AuthService.registerTenantWithOwner({ email: `${label}_${randomSuffix()}@reports.test`, password, name: `${label} owner`, workspaceName: `${label} ${randomSuffix()}` });
  const phone = async (email: string) => {
    resetRateLimitsForTesting();
    const s = await MobileSessionService.signIn(email, password, undefined, { name: "Phone", platform: "android" });
    assert.ok(!s.mfa_required);
    return s.tokens.access_token;
  };
  const addMember = async (tenantId: string, role: RoleName) => {
    const email = `${role.toLowerCase()}_${randomSuffix()}@reports.test`;
    const at = new Date().toISOString();
    const id = `usr_${randomSuffix()}`;
    db.createUser({ id, email, name: role, password_hash: await hashPassword(password), status: "ACTIVE", created_at: at, updated_at: at });
    db.createMembership({ id: `mem_${randomSuffix()}`, tenant_id: tenantId, user_id: id, role, created_at: at, updated_at: at });
    return { id, email };
  };
  const roleWithout = (perm: string) => ASSIGNABLE_ROLES.find((r) => !RbacService.getPermissionsForRole(r).includes(perm as never))!;
  const roleWith = (perm: string) => ASSIGNABLE_ROLES.find((r) => r !== "OWNER" && RbacService.getPermissionsForRole(r).includes(perm as never))!;

  // ---------------------------------------------------------------------------
  console.log(`${BOLD}Run times${RESET}`);

  await runTest("daily, weekly and monthly run times land on the shop's local hour", () => {
    const at = Date.parse("2026-10-14T15:10:00Z"); // Wed 21:10 in Dhaka
    assert.strictEqual(nextRunAt({ cadence: "daily", weekday: null, day_of_month: null, local_hour: 21 }, "Asia/Dhaka", at), "2026-10-15T15:00:00.000Z");
    assert.strictEqual(nextRunAt({ cadence: "daily", weekday: null, day_of_month: null, local_hour: 22 }, "Asia/Dhaka", at), "2026-10-14T16:00:00.000Z");
    assert.strictEqual(nextRunAt({ cadence: "weekly", weekday: 0, day_of_month: null, local_hour: 10 }, "Asia/Dhaka", at), "2026-10-18T04:00:00.000Z", "Sunday 10:00 Dhaka");
    assert.strictEqual(nextRunAt({ cadence: "monthly", weekday: null, day_of_month: 1, local_hour: 9 }, "Asia/Dhaka", at), "2026-11-01T03:00:00.000Z");
    assert.strictEqual(periodFor({ cadence: "daily", local_hour: 8 }), "yesterday");
    assert.strictEqual(periodFor({ cadence: "daily", local_hour: 21 }), "today");
    assert.strictEqual(periodFor({ cadence: "weekly", local_hour: 10 }), "last_7_days");
  });

  // ---------------------------------------------------------------------------
  console.log(`\n${BOLD}Scheduling${RESET}`);

  const shop = await newShop("main");
  const T = shop.tenant.id;
  const owner = await phone(shop.user.email);
  let scheduleId = "";

  await runTest("the owner schedules a daily sales report for 9 PM; it shows in their list", async () => {
    const res = await create(owner, { report_type: "sales_summary", cadence: "daily", local_hour: 21, push: true });
    assert.strictEqual(res.status, 201);
    const s = (await json(res)).data.schedule;
    scheduleId = s.id;
    assert.strictEqual(s.enabled, true);
    assert.strictEqual(new Date(s.next_run_at).getUTCMinutes(), 0);
    const list = (await json(await schedules.GET(new Request(`${BASE}/reports/schedules`, { headers: auth(owner) })))).data.schedules as Json[];
    assert.deepStrictEqual(list.map((x) => x.id), [s.id]);
  });

  await runTest("bad shapes, unknown keys and missing permission are refused", async () => {
    assert.strictEqual((await create(owner, { report_type: "sales_summary", cadence: "weekly", local_hour: 10 })).status, 400, "weekly needs a weekday");
    assert.strictEqual((await create(owner, { report_type: "sales_summary", cadence: "monthly", day_of_month: 31, local_hour: 9 })).status, 400);
    assert.strictEqual((await create(owner, { report_type: "sales_summary", cadence: "daily", local_hour: 24 })).status, 400);
    assert.strictEqual((await create(owner, { report_type: "sales_summary", cadence: "daily", local_hour: 9, user_id: "usr_x" })).status, 400);
    assert.strictEqual((await create(owner, { report_type: "everything", cadence: "daily", local_hour: 9 })).status, 400);
    const member = await addMember(T, roleWithout(REPORT_PERMISSION.sales_summary));
    assert.strictEqual((await create(await phone(member.email), { report_type: "sales_summary", cadence: "daily", local_hour: 9 })).status, 403);
  });

  await runTest("at most 10 schedules per person", async () => {
    const shop2 = await newShop("many");
    const token = await phone(shop2.user.email);
    for (let i = 0; i < 10; i++) assert.strictEqual((await create(token, { report_type: "stock", cadence: "daily", local_hour: i })).status, 201);
    assert.strictEqual((await create(token, { report_type: "stock", cadence: "daily", local_hour: 11 })).status, 400);
  });

  await runTest("another person can't see, change or delete someone's schedule", async () => {
    const coworker = await addMember(T, "ADMIN");
    const token = await phone(coworker.email);
    const list = (await json(await schedules.GET(new Request(`${BASE}/reports/schedules`, { headers: auth(token) })))).data.schedules;
    assert.deepStrictEqual(list, []);
    assert.strictEqual((await patch(token, scheduleId, { enabled: false })).status, 404);
    assert.strictEqual((await remove(token, scheduleId)).status, 404);
    assert.strictEqual(db.findReportSchedule(T, scheduleId)?.enabled, true);
  });

  // ---------------------------------------------------------------------------
  console.log(`\n${BOLD}The job${RESET}`);

  await runTest("at its hour the job builds the report with the owner's numbers, once, and moves the schedule on", async () => {
    const due = Date.parse(db.findReportSchedule(T, scheduleId)!.next_run_at) + 5 * 60_000;
    const run = (await JobsService.run("scheduled-reports", "scheduled-reports:a", due)) as Json;
    assert.strictEqual(run.built, 1);
    const s = db.findReportSchedule(T, scheduleId)!;
    assert.ok(s.last_run_at && s.next_run_at > new Date(due).toISOString(), "moved to the next day");
    const out = await listGenerated(owner);
    assert.strictEqual(out.reports.length, 1);
    assert.strictEqual(out.reports[0].title, "Sales summary");
    assert.match(out.reports[0].headline, /^৳\d[\d,]* from \d+ orders$/);
    const full = (await json(await getReport(owner, out.reports[0].id))).data.report;
    assert.ok(full.data.summary && full.data.top_products);
    assert.strictEqual(full.period.name, "today");
    // The same slot again stores nothing new
    db.updateReportSchedule(T, scheduleId, { next_run_at: s.last_run_at ? new Date(Date.parse(s.next_run_at) - 24 * 3_600_000).toISOString() : s.next_run_at });
    const again = await ReportScheduleService.runDue(due);
    assert.strictEqual(again.already, 1);
    assert.strictEqual((await listGenerated(owner)).reports.length, 1);
  });

  await runTest("only its person sees a report", async () => {
    const reportId = (await listGenerated(owner)).reports[0].id;
    const coworker = await addMember(T, "ADMIN");
    const token = await phone(coworker.email);
    assert.deepStrictEqual((await listGenerated(token)).reports, []);
    assert.strictEqual((await getReport(token, reportId)).status, 404);
    const other = await newShop("other");
    assert.strictEqual((await getReport(await phone(other.user.email), reportId)).status, 404);
  });

  await runTest("someone who lost access gets no report; the schedule turns itself off with a reason", async () => {
    const member = await addMember(T, roleWith(REPORT_PERMISSION.stock));
    const token = await phone(member.email);
    const s = (await json(await create(token, { report_type: "stock", cadence: "daily", local_hour: 7 }))).data.schedule;
    db.updateMembershipRole(T, member.id, roleWithout(REPORT_PERMISSION.stock));
    const out = await ReportScheduleService.runDue(Date.parse(s.next_run_at) + 60_000);
    assert.ok(out.disabled >= 1);
    const after = db.findReportSchedule(T, s.id)!;
    assert.strictEqual(after.enabled, false);
    assert.ok(after.disabled_reason);
    // Turning it back on needs the permission again
    assert.strictEqual((await patch(token, s.id, { enabled: true })).status, 403);
  });

  await runTest("a paused workspace gets no report; the schedule moves on instead of piling up", async () => {
    const paused = await newShop("paused");
    const token = await phone(paused.user.email);
    const s = (await json(await create(token, { report_type: "stock", cadence: "daily", local_hour: 9 }))).data.schedule;
    const at = new Date().toISOString();
    db.savePlatformKillSwitch({ id: `ks_${randomSuffix()}`, scope: "TENANT", target_id: paused.tenant.id, is_active: true, reason: "test", activated_by_user_id: "op", activated_at: at, updated_at: at });
    const due = Date.parse(s.next_run_at) + 60_000;
    const out = await ReportScheduleService.runDue(due);
    assert.ok(out.skipped >= 1);
    assert.deepStrictEqual(db.getGeneratedReportsPage(paused.tenant.id, paused.user.id, ["stock"], { limit: 5 }), []);
    assert.ok(db.findReportSchedule(paused.tenant.id, s.id)!.next_run_at > new Date(due).toISOString());
  });

  await runTest("the push notice goes only to the person's own phones, with ids and the headline", async () => {
    process.env.EXPO_ACCESS_TOKEN = "expo-test-access-token-123";
    const shop3 = await newShop("push");
    const ownerToken = await phone(shop3.user.email);
    const coworker = await addMember(shop3.tenant.id, "ADMIN");
    const coworkerToken = await phone(coworker.email);
    const reg = (token: string) =>
      devices.POST(new Request(`${BASE}/notifications/devices`, { method: "POST", headers: auth(token), body: JSON.stringify({ push_token: `ExponentPushToken[${randomSuffix()}${randomSuffix()}]`, platform: "android" }) }));
    await reg(ownerToken);
    await reg(coworkerToken);
    const s = (await json(await create(ownerToken, { report_type: "stock", cadence: "daily", local_hour: 8, push: true }))).data.schedule;
    const sent: Json[] = [];
    setOutboundTransportForTesting(async (_url, options) => {
      const msgs = JSON.parse(String(options.body)) as Json[];
      sent.push(...msgs);
      return { status: 200, headers: {}, body: JSON.stringify({ data: msgs.map((_, i) => ({ status: "ok", id: `tkt_${i}` })) }), truncated: false, durationMs: 1 };
    });
    try {
      const out = await ReportScheduleService.runDue(Date.parse(s.next_run_at) + 60_000);
      assert.strictEqual(out.pushed, 1);
    } finally {
      setOutboundTransportForTesting(null);
    }
    assert.strictEqual(sent.length, 1, "one phone: the owner's");
    assert.strictEqual(sent[0].title, "Stock is ready");
    assert.match(sent[0].body, /items low on stock$/);
    assert.deepStrictEqual(Object.keys(sent[0].data).sort(), ["report_id", "report_type", "route"]);
  });

  await runTest("pausing and changing a schedule; deleting your own", async () => {
    const off = await patch(owner, scheduleId, { enabled: false });
    assert.strictEqual(off.status, 200);
    assert.strictEqual((await json(off)).data.schedule.enabled, false);
    const weekly = (await json(await patch(owner, scheduleId, { enabled: true, cadence: "weekly", weekday: 5, local_hour: 10 }))).data.schedule;
    assert.strictEqual(weekly.cadence, "weekly");
    assert.strictEqual(weekly.weekday, 5);
    assert.strictEqual((await patch(owner, scheduleId, {})).status, 400);
    assert.strictEqual((await remove(owner, scheduleId)).status, 200);
    assert.strictEqual(db.findReportSchedule(T, scheduleId), undefined);
  });

  await runTest("listing schedules and reports writes nothing; bad queries are refused", async () => {
    const before = JSON.stringify({ s: db.getReportSchedulesForUser(T, shop.user.id), r: db.getGeneratedReportsPage(T, shop.user.id, ["sales_summary", "stock"], { limit: 50 }) });
    await schedules.GET(new Request(`${BASE}/reports/schedules`, { headers: auth(owner) }));
    await listGenerated(owner);
    const after = JSON.stringify({ s: db.getReportSchedulesForUser(T, shop.user.id), r: db.getGeneratedReportsPage(T, shop.user.id, ["sales_summary", "stock"], { limit: 50 }) });
    assert.strictEqual(after, before);
    assert.strictEqual((await generated.GET(new Request(`${BASE}/reports/generated?limit=500`, { headers: auth(owner) }))).status, 400);
    assert.strictEqual((await generated.GET(new Request(`${BASE}/reports/generated?cursor=bm9wZQ`, { headers: auth(owner) }))).status, 400);
  });

  // ---------------------------------------------------------------------------
  console.log(`\n${BOLD}Security review follow-ups${RESET}`);

  await runTest("a workspace with a bad timezone can't stop other workspaces' reports, and a bad zone can't be saved", async () => {
    const bad = await newShop("badtz");
    const good = await newShop("goodtz");
    const badToken = await phone(bad.user.email);
    const goodToken = await phone(good.user.email);
    const sb = (await json(await create(badToken, { report_type: "stock", cadence: "daily", local_hour: 6 }))).data.schedule;
    const sg = (await json(await create(goodToken, { report_type: "stock", cadence: "daily", local_hour: 6 }))).data.schedule;
    db.updateTenant(bad.tenant.id, { timezone: "Foo/Bar" } as never);
    // The bad one is due first, as it would be in the job's order
    db.updateReportSchedule(bad.tenant.id, sb.id, { next_run_at: new Date(Date.parse(sg.next_run_at) - 3_600_000).toISOString() });
    await ReportScheduleService.runDue(Date.parse(sg.next_run_at) + 60_000);
    assert.strictEqual(db.getGeneratedReportsPage(good.tenant.id, good.user.id, ["stock"], { limit: 5 }).length, 1, "the good workspace still got its report");
    const settings = (await import("@/app/api/v1/tenants/current/settings/route")) as Record<string, Handler>;
    const handler = settings.PATCH ?? settings.PUT;
    const res = await handler(new Request(`${BASE}/tenants/current/settings`, { method: "PATCH", headers: auth(good.token), body: JSON.stringify({ timezone: "Foo/Bar" }) }));
    assert.strictEqual(res.status, 400);
  });

  await runTest("parts stored under a second permission are hidden once that permission is gone", async () => {
    const shop4 = await newShop("parts");
    const role = ASSIGNABLE_ROLES.find((r) => {
      const p = RbacService.getPermissionsForRole(r);
      return r !== "OWNER" && p.includes(REPORT_PERMISSION.orders_delivery) && p.includes("returns.read" as never);
    });
    const narrower = ASSIGNABLE_ROLES.find((r) => {
      const p = RbacService.getPermissionsForRole(r);
      return p.includes(REPORT_PERMISSION.orders_delivery) && !p.includes("returns.read" as never);
    });
    if (!role || !narrower) return; // the role matrix has no such pair: nothing to show
    const member = await addMember(shop4.tenant.id, role);
    const token = await phone(member.email);
    const s = (await json(await create(token, { report_type: "orders_delivery", cadence: "daily", local_hour: 14 }))).data.schedule;
    await ReportScheduleService.runDue(Date.parse(s.next_run_at) + 60_000);
    const reportId = (await listGenerated(token)).reports[0].id;
    assert.ok((await json(await getReport(token, reportId))).data.report.data.returns, "returns shown while permitted");
    db.updateMembershipRole(shop4.tenant.id, member.id, narrower);
    const token2 = await phone(member.email);
    assert.strictEqual((await json(await getReport(token2, reportId))).data.report.data.returns, null);
  });

  await runTest("a schedule deleted while its report was being built produces no report", async () => {
    const shop5 = await newShop("stale");
    const token = await phone(shop5.user.email);
    const s = (await json(await create(token, { report_type: "stock", cadence: "daily", local_hour: 13 }))).data.schedule;
    const { OWNER_TOOLS } = await import("@/domains/ai/owner-assistant/owner-tools");
    const original = OWNER_TOOLS.get_low_stock.run;
    OWNER_TOOLS.get_low_stock.run = async (pr, input) => {
      db.deleteReportSchedule(shop5.tenant.id, s.id);
      return original(pr, input);
    };
    try {
      const out = await ReportScheduleService.runDue(Date.parse(s.next_run_at) + 60_000);
      assert.ok(out.skipped >= 1);
    } finally {
      OWNER_TOOLS.get_low_stock.run = original;
    }
    assert.deepStrictEqual(db.getGeneratedReportsPage(shop5.tenant.id, shop5.user.id, ["stock"], { limit: 5 }), []);
  });

  await runTest("removed and invited again: the old schedule stops", async () => {
    const shop6 = await newShop("reinvite");
    const member = await addMember(shop6.tenant.id, "ADMIN");
    const token = await phone(member.email);
    const s = (await json(await create(token, { report_type: "stock", cadence: "daily", local_hour: 15 }))).data.schedule;
    db.removeMembership(shop6.tenant.id, member.id);
    const at = new Date().toISOString();
    db.createMembership({ id: `mem_${randomSuffix()}`, tenant_id: shop6.tenant.id, user_id: member.id, role: "ADMIN", created_at: at, updated_at: at });
    await ReportScheduleService.runDue(Date.parse(s.next_run_at) + 60_000);
    assert.strictEqual(db.findReportSchedule(shop6.tenant.id, s.id)?.enabled, false);
  });

  await runTest("a late run of a 'today' report after midnight reports the slot's day", async () => {
    const shop7 = await newShop("late");
    const token = await phone(shop7.user.email);
    const s = (await json(await create(token, { report_type: "sales_summary", cadence: "daily", local_hour: 23 }))).data.schedule;
    const out = await ReportScheduleService.runDue(Date.parse(s.next_run_at) + 90 * 60_000); // 00:30 the next local day
    assert.strictEqual(out.built, 1);
    const report = db.getGeneratedReportsPage(shop7.tenant.id, shop7.user.id, ["sales_summary"], { limit: 1 })[0];
    assert.strictEqual(report.period.name, "yesterday");
  });

  await runTest("another workspace can't read, change or delete these by id", async () => {
    const shop8 = await newShop("crossa");
    const tokenA = await phone(shop8.user.email);
    const s = (await json(await create(tokenA, { report_type: "stock", cadence: "daily", local_hour: 16 }))).data.schedule;
    await ReportScheduleService.runDue(Date.parse(s.next_run_at) + 60_000);
    const reportId = (await listGenerated(tokenA)).reports[0].id;
    const b = await newShop("crossb");
    const tokenB = await phone(b.user.email);
    assert.strictEqual((await getReport(tokenB, reportId)).status, 404);
    assert.strictEqual((await patch(tokenB, s.id, { enabled: false })).status, 404);
    assert.strictEqual((await remove(tokenB, s.id)).status, 404);
  });

  await runTest("a customer's email in a return reason is masked", async () => {
    const { OWNER_TOOLS } = await import("@/domains/ai/owner-assistant/owner-tools");
    const shop9 = await newShop("mask");
    const at = new Date().toISOString();
    db.createReturn({ id: `ret_${randomSuffix()}`, tenant_id: shop9.tenant.id, order_id: "ord_x", status: "REQUESTED", reason: "Wrong size, mail me at rina.k@example.com", created_at: at, updated_at: at } as never);
    const pr = { tenantId: shop9.tenant.id, tenantName: "x", timezone: "Asia/Dhaka", userId: shop9.user.id, permissions: ["returns.read"] as never };
    const out = (await OWNER_TOOLS.get_returns_summary.run(pr, { period: "today" })) as Json;
    const text = JSON.stringify(out.top_reasons);
    assert.ok(!text.includes("rina.k@example.com") && text.includes("[email]"), text);
  });

  if (savedExpo === undefined) delete process.env.EXPO_ACCESS_TOKEN;
  else process.env.EXPO_ACCESS_TOKEN = savedExpo;

  console.log(`\n  Tests Passed: ${passed} | Tests Failed: ${failed}\n`);
  if (failed > 0) process.exit(1);
}

main().catch((err) => {
  console.error("Fatal report schedule test error:", err);
  process.exit(1);
});
