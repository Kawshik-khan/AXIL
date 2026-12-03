/**
 * The app's alert list and the scheduled alerts in the outbox (ADR-132): who sees which alert, the unread badge and
 * read marker, paging, and the daily summary reaching a shop that has only the app.
 */
import assert from "assert";
import { db } from "@/infrastructure/db";
import { AuthService } from "@/domains/auth/service";
import { MobileSessionService } from "@/domains/auth/mobile-session.service";
import { OwnerAlertService } from "@/domains/notifications/owner-alerts.service";
import { PushService } from "@/domains/notifications/push.service";
import { ALERT_PERMISSION } from "@/domains/notifications/alert-access";
import { JobsService } from "@/domains/jobs/jobs.service";
import { RbacService } from "@/domains/rbac/service";
import { ASSIGNABLE_ROLES, type RoleName } from "@/lib/permissions";
import { hashPassword } from "@/lib/security";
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
type Handler = (r: Request) => Promise<Response>;
type Json = Record<string, any>; // eslint-disable-line @typescript-eslint/no-explicit-any -- response bodies are free-form JSON

async function main() {
  console.log(`\n${BOLD}APP ALERT LIST (ADR-132)${RESET}\n`);
  db.clearAllForTesting();

  const list = (await import("@/app/api/v1/notifications/alerts/route")) as { GET: Handler };
  const unread = (await import("@/app/api/v1/notifications/alerts/unread-count/route")) as { GET: Handler };
  const read = (await import("@/app/api/v1/notifications/alerts/read/route")) as { POST: Handler };
  const auth = (token: string) => ({ authorization: `Bearer ${token}`, "content-type": "application/json" });
  const json = async (res: Response): Promise<Json> => (await res.json()) as Json;
  const getList = async (token: string, query = "") => {
    const res = await list.GET(new Request(`${BASE}/notifications/alerts${query}`, { headers: auth(token) }));
    return { status: res.status, body: await json(res) };
  };
  const getUnread = async (token: string) => (await json(await unread.GET(new Request(`${BASE}/notifications/alerts/unread-count`, { headers: auth(token) })))).data.unread_count as number;
  const markRead = (token: string, body: Json = {}) => read.POST(new Request(`${BASE}/notifications/alerts/read`, { method: "POST", headers: auth(token), body: JSON.stringify(body) }));

  const password = "Inbox-Owner-Pass-2026!";
  const newShop = (label: string) =>
    AuthService.registerTenantWithOwner({ email: `${label}_${randomSuffix()}@inbox.test`, password, name: `${label} owner`, workspaceName: `${label} ${randomSuffix()}` });
  const phone = async (email: string) => {
    resetRateLimitsForTesting();
    const start = await MobileSessionService.signIn(email, password, undefined, { name: "Phone", platform: "android" });
    assert.ok(!start.mfa_required);
    return start.tokens;
  };
  const addMember = async (tenantId: string, role: RoleName) => {
    const email = `${role.toLowerCase()}_${randomSuffix()}@inbox.test`;
    const id = `usr_${randomSuffix()}`;
    const at = new Date().toISOString();
    db.createUser({ id, email, name: role, password_hash: await hashPassword(password), status: "ACTIVE", created_at: at, updated_at: at });
    db.createMembership({ id: `mem_${randomSuffix()}`, tenant_id: tenantId, user_id: id, role, created_at: at, updated_at: at });
    return { id, email };
  };
  const roleWithout = (perm: string) => ASSIGNABLE_ROLES.find((r) => !RbacService.getPermissionsForRole(r).includes(perm as never))!;

  // ---------------------------------------------------------------------------
  console.log(`${BOLD}Scheduled alerts in the outbox${RESET}`);

  const appShop = await newShop("app");
  const appPhone = await phone(appShop.user.email);
  const plainShop = await newShop("plain"); // no Telegram, nobody in the app

  await runTest("the daily summary reaches a shop that has only the app, and is queued (not claimed as sent)", async () => {
    const at = Date.parse("2026-10-14T15:10:00Z"); // 21:10 in Dhaka
    const run = (await JobsService.run("daily-report", "daily-report:inbox", at)) as Json;
    const mine = (run.tenants as Json[]).find((t) => t.tenant_id === appShop.tenant.id);
    assert.ok(mine, "a shop with someone in the app is included");
    assert.strictEqual(mine!.alert, "QUEUED");
    assert.ok(!(run.tenants as Json[]).some((t) => t.tenant_id === plainShop.tenant.id), "no Telegram and no app: skipped");
    const [stored] = db.getOwnerAlerts(appShop.tenant.id, 10);
    assert.strictEqual(stored.alert_key, "daily_summary");
    assert.strictEqual(stored.status, "PENDING");
  });

  await runTest("other scheduled alerts go to push only for people who may see them", async () => {
    const member = await addMember(appShop.tenant.id, roleWithout(ALERT_PERMISSION.daily_summary));
    await phone(member.email);
    const tokens = await phone(member.email);
    // Registered for push, but their role can't see the shop's numbers
    const devices = (await import("@/app/api/v1/notifications/devices/route")) as { POST: Handler };
    await devices.POST(new Request(`${BASE}/notifications/devices`, { method: "POST", headers: auth(tokens.access_token), body: JSON.stringify({ push_token: `ExponentPushToken[${randomSuffix()}${randomSuffix()}]`, platform: "android" }) }));
    await devices.POST(new Request(`${BASE}/notifications/devices`, { method: "POST", headers: auth(appPhone.access_token), body: JSON.stringify({ push_token: `ExponentPushToken[${randomSuffix()}${randomSuffix()}]`, platform: "ios" }) }));
    const users = PushService.recipients(appShop.tenant.id, "daily_summary").map((d) => d.user_id);
    assert.deepStrictEqual(users, [appShop.user.id]);
  });

  // ---------------------------------------------------------------------------
  console.log(`\n${BOLD}The list${RESET}`);

  await runTest("the owner's app lists the alert with title, route and unread count; listing writes nothing", async () => {
    const { status, body } = await getList(appPhone.access_token);
    assert.strictEqual(status, 200);
    const [first] = body.data.alerts as Json[];
    assert.strictEqual(first.alert_key, "daily_summary");
    assert.strictEqual(first.title, "Daily summary");
    assert.strictEqual(first.route, "reports");
    assert.strictEqual(first.read, false);
    assert.deepStrictEqual(Object.keys(first).sort(), ["alert_key", "created_at", "id", "read", "route", "text", "title"]);
    assert.strictEqual(body.data.unread_count, 1);
    assert.strictEqual(db.findAlertReadMarker(appShop.tenant.id, appShop.user.id), undefined, "GET never writes");
  });

  await runTest("a role that can't see an alert's data doesn't get it in the list or the badge", async () => {
    const member = await addMember(appShop.tenant.id, roleWithout(ALERT_PERMISSION.daily_summary));
    const tokens = await phone(member.email);
    const { body } = await getList(tokens.access_token);
    assert.ok(!(body.data.alerts as Json[]).some((a) => a.alert_key === "daily_summary"));
    assert.strictEqual(await getUnread(tokens.access_token), (body.data.alerts as Json[]).filter((a) => !a.read).length);
    const narrowed = await getList(tokens.access_token, "?type=daily_summary");
    assert.deepStrictEqual(narrowed.body.data.alerts, [], "asking for it by name gives nothing either");
  });

  await runTest("another workspace never sees these alerts", async () => {
    const other = await newShop("other");
    const tokens = await phone(other.user.email);
    const { body } = await getList(tokens.access_token);
    assert.deepStrictEqual(body.data.alerts, []);
    assert.strictEqual(body.data.unread_count, 0);
  });

  await runTest("marking read clears the badge, can't be set in the future, and never moves back", async () => {
    const before = await getUnread(appPhone.access_token);
    assert.ok(before >= 1);
    const future = new Date(Date.now() + 86_400_000).toISOString();
    const res = await markRead(appPhone.access_token, { up_to: future });
    assert.strictEqual(res.status, 200);
    const out = (await json(res)).data;
    assert.ok(out.last_read_at <= new Date().toISOString(), "clamped to now");
    assert.strictEqual(out.unread_count, 0);
    const marker = db.findAlertReadMarker(appShop.tenant.id, appShop.user.id)!.last_read_at;
    await markRead(appPhone.access_token, { up_to: "2020-01-01T00:00:00Z" });
    assert.strictEqual(db.findAlertReadMarker(appShop.tenant.id, appShop.user.id)!.last_read_at, marker, "never moves back");
    const { body } = await getList(appPhone.access_token);
    assert.ok((body.data.alerts as Json[]).every((a) => a.read));
    // A new alert after that is unread again
    await new Promise((r) => setTimeout(r, 5));
    OwnerAlertService.enqueue(appShop.tenant.id, "chat_escalated", "A customer asked for a person.", "c-after-read");
    assert.strictEqual(await getUnread(appPhone.access_token), 1);
  });

  await runTest("the read marker is per person: a co-worker's badge is unaffected", async () => {
    const coworker = await addMember(appShop.tenant.id, "ADMIN");
    const tokens = await phone(coworker.email);
    assert.ok((await getUnread(tokens.access_token)) >= 2);
  });

  await runTest("paging: limit and next_cursor walk the list without repeats", async () => {
    const shop = await newShop("paging");
    await phone(shop.user.email);
    const tokens = await phone(shop.user.email);
    for (let i = 0; i < 5; i++) {
      OwnerAlertService.enqueue(shop.tenant.id, "chat_escalated", `alert ${i}`, `p${i}`);
      await new Promise((r) => setTimeout(r, 3));
    }
    const first = (await getList(tokens.access_token, "?limit=2")).body.data;
    assert.strictEqual(first.alerts.length, 2);
    assert.ok(first.next_cursor);
    const second = (await getList(tokens.access_token, `?limit=2&cursor=${first.next_cursor}`)).body.data;
    const third = (await getList(tokens.access_token, `?limit=2&cursor=${second.next_cursor}`)).body.data;
    const ids = [...first.alerts, ...second.alerts, ...third.alerts].map((a: Json) => a.id);
    assert.strictEqual(new Set(ids).size, 5);
    assert.strictEqual(third.next_cursor, null);
  });

  await runTest("bad queries and bodies are refused", async () => {
    assert.strictEqual((await getList(appPhone.access_token, "?limit=500")).status, 400);
    assert.strictEqual((await getList(appPhone.access_token, "?tenant_id=x")).status, 400);
    assert.strictEqual((await getList(appPhone.access_token, "?cursor=bm90LWEtY3Vyc29y")).status, 400);
    assert.strictEqual((await getList(appPhone.access_token, "?before=2026-01-01T00:00:00Z")).status, 400);
    assert.strictEqual((await markRead(appPhone.access_token, { up_to: "soon" })).status, 400);
    assert.strictEqual((await markRead(appPhone.access_token, { user_id: "usr_x" })).status, 400);
  });

  await runTest("the web session sees the same list (it is per person, not per phone)", async () => {
    const { status, body } = await getList(appShop.token);
    assert.strictEqual(status, 200);
    assert.ok((body.data.alerts as Json[]).length >= 2);
  });

  await runTest("no token: 401", async () => {
    const res = await list.GET(new Request(`${BASE}/notifications/alerts`));
    assert.strictEqual(res.status, 401);
  });


  // ---------------------------------------------------------------------------
  console.log(`\n${BOLD}Security review follow-ups${RESET}`);

  await runTest("alerts sharing one timestamp are never skipped between pages", async () => {
    const shop = await newShop("ties");
    const tokens = await phone(shop.user.email);
    for (let i = 0; i < 4; i++) OwnerAlertService.enqueue(shop.tenant.id, "chat_escalated", `tie ${i}`, `t${i}`);
    const same = new Date().toISOString();
    for (const a of db.getOwnerAlerts(shop.tenant.id, 10)) db.updateOwnerAlert(shop.tenant.id, a.id, { created_at: same } as never);
    const seen: string[] = [];
    let cursor: string | null = null;
    do {
      const page: Json = (await getList(tokens.access_token, `?limit=1${cursor ? `&cursor=${cursor}` : ""}`)).body.data;
      seen.push(...(page.alerts as Json[]).map((a) => a.id));
      cursor = page.next_cursor;
    } while (cursor);
    assert.strictEqual(new Set(seen).size, 4);
  });

  await runTest("an alert waiting while the workspace is suspended or paused is not sent", async () => {
    for (const how of ["suspend", "pause"] as const) {
      const shop = await newShop(`closed${how}`);
      await phone(shop.user.email);
      const alert = OwnerAlertService.enqueue(shop.tenant.id, "chat_escalated", "x", "c1")!;
      assert.ok(alert);
      if (how === "suspend") db.updateTenant(shop.tenant.id, { status: "SUSPENDED" } as never);
      else {
        const at = new Date().toISOString();
        db.savePlatformKillSwitch({ id: `ks_${randomSuffix()}`, scope: "TENANT", target_id: shop.tenant.id, is_active: true, reason: "test", activated_by_user_id: "op", activated_at: at, updated_at: at });
      }
      await OwnerAlertService.dispatchOnce();
      const done = db.findOwnerAlert(shop.tenant.id, alert.id)!;
      assert.strictEqual(done.status, "NOT_SENT", how);
      assert.ok((done.reason ?? "").includes("suspended or paused"), how);
      assert.strictEqual(OwnerAlertService.enqueue(shop.tenant.id, "chat_escalated", "y", "c2"), null, `${how}: nothing new is queued`);
    }
  });

  await runTest("the failed-deliveries alert lists counts per courier, never tracking numbers", async () => {
    const { failedDeliveriesText } = await import("@/domains/jobs/jobs.service");
    const text = failedDeliveriesText("Rupkotha", [
      { courier_provider: "PATHAO", status: "FAILED", tracking_number: "TRK-SECRET-1" },
      { courier_provider: "PATHAO", status: "RETURNED", tracking_number: "TRK-SECRET-2" },
      { courier_provider: "REDX", status: "FAILED", tracking_number: "TRK-SECRET-3" },
    ] as Array<{ courier_provider: string; status: string; tracking_number: string }>);
    assert.ok(!text.includes("TRK-SECRET"), text);
    assert.ok(text.includes("PATHAO: 1 failed, 1 returned") && text.includes("REDX: 1 failed"), text);
    assert.ok(text.includes("3 deliveries failed or came back"), text);
  });

  await runTest("up_to with a time-zone offset is compared as the same instant", async () => {
    const shop = await newShop("offset");
    const tokens = await phone(shop.user.email);
    OwnerAlertService.enqueue(shop.tenant.id, "chat_escalated", "x", "o1");
    const created = db.getOwnerAlerts(shop.tenant.id, 1)[0].created_at;
    const asDhaka = new Date(Date.parse(created) + 6 * 3_600_000).toISOString().replace("Z", "+06:00");
    const out = (await json(await markRead(tokens.access_token, { up_to: asDhaka }))).data;
    assert.strictEqual(out.last_read_at, created);
    assert.strictEqual(out.unread_count, 0);
  });

  console.log(`\n  Tests Passed: ${passed} | Tests Failed: ${failed}\n`);
  if (failed > 0) process.exit(1);
}

main().catch((err) => {
  console.error("Fatal alert inbox test error:", err);
  process.exit(1);
});
