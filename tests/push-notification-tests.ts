/**
 * Push notifications to the mobile app (ADR-131): device registration, who receives an owner alert, the Expo calls
 * (stubbed: no network), truthful NOT_SENT without configuration, receipts, and sign-out turning push off.
 */
import assert from "assert";
import { db } from "@/infrastructure/db";
import { AuthService } from "@/domains/auth/service";
import { MobileSessionService } from "@/domains/auth/mobile-session.service";
import { OwnerAlertService, combineChannels } from "@/domains/notifications/owner-alerts.service";
import { PushService, PUSH_ALERT_PERMISSION, NOT_CONFIGURED_REASON } from "@/domains/notifications/push.service";
import { RbacService } from "@/domains/rbac/service";
import { NotificationService } from "@/domains/notifications/notification.service";
import type { RequestContext } from "@/lib/context";
import { PERMISSIONS } from "@/lib/permissions";
import { ASSIGNABLE_ROLES, type RoleName } from "@/lib/permissions";
import { hashPassword } from "@/lib/security";
import { setOutboundTransportForTesting, type OutboundResponse } from "@/lib/outbound-http";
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

interface Call {
  url: string;
  headers: Record<string, string>;
  body: Json | Json[];
}

/** Stubs Expo: `reply` builds the answer for each call. Returns the recorded calls. */
function stubExpo(reply: (call: Call) => OutboundResponse): Call[] {
  const calls: Call[] = [];
  setOutboundTransportForTesting(async (url, options) => {
    const call = { url: url.toString(), headers: (options.headers ?? {}) as Record<string, string>, body: JSON.parse(String(options.body || "{}")) };
    calls.push(call);
    return reply(call);
  });
  return calls;
}
const okTickets = (call: Call): OutboundResponse => ({
  status: 200,
  headers: {},
  body: JSON.stringify({ data: (call.body as Json[]).map((_, i) => ({ status: "ok", id: `tkt_${i}_${randomSuffix()}` })) }),
  truncated: false,
  durationMs: 3,
});

async function main() {
  console.log(`\n${BOLD}PUSH NOTIFICATIONS (ADR-131)${RESET}\n`);
  db.clearAllForTesting();
  const savedToken = process.env.EXPO_ACCESS_TOKEN;

  const devices = (await import("@/app/api/v1/notifications/devices/route")) as { POST: Handler };
  const current = (await import("@/app/api/v1/notifications/devices/current/route")) as { GET: Handler; PATCH: Handler; DELETE: Handler };
  const logout = (await import("@/app/api/v1/auth/mobile/logout/route")) as { POST: Handler };
  const bearer = (token: string) => ({ authorization: `Bearer ${token}`, "content-type": "application/json" });
  const register = (token: string, pushToken: string, platform = "android") =>
    devices.POST(new Request(`${BASE}/notifications/devices`, { method: "POST", headers: bearer(token), body: JSON.stringify({ push_token: pushToken, platform }) }));
  const json = async (res: Response): Promise<Json> => (await res.json()) as Json;
  const pushToken = () => `ExponentPushToken[${randomSuffix()}${randomSuffix()}]`;

  const password = "Push-Owner-Pass-2026!";
  const newShop = async (label: string) =>
    AuthService.registerTenantWithOwner({ email: `${label}_${randomSuffix()}@push.test`, password, name: `${label} owner`, workspaceName: `${label} ${randomSuffix()}` });
  const phone = async (email: string, tenantId?: string) => {
    resetRateLimitsForTesting();
    const start = await MobileSessionService.signIn(email, password, tenantId, { name: "Test phone", platform: "android" });
    assert.ok(!start.mfa_required);
    return start.tokens;
  };
  const addMember = async (tenantId: string, role: RoleName) => {
    const email = `${role.toLowerCase()}_${randomSuffix()}@push.test`;
    const id = `usr_${randomSuffix()}`;
    const at = new Date().toISOString();
    db.createUser({ id, email, name: role, password_hash: await hashPassword(password), status: "ACTIVE", created_at: at, updated_at: at });
    db.createMembership({ id: `mem_${randomSuffix()}`, tenant_id: tenantId, user_id: id, role, created_at: at, updated_at: at });
    return { id, email };
  };
  const alertsOf = (tenantId: string) => db.getOwnerAlerts(tenantId, 100);
  const ownerCtx = (shop: { user: { id: string; email: string; name: string }; tenant: { id: string; name: string; slug: string } }): RequestContext => ({
    requestId: "req_push", traceId: "trc_push",
    user: { id: shop.user.id, email: shop.user.email, name: shop.user.name, status: "ACTIVE" },
    tenant: { id: shop.tenant.id, name: shop.tenant.name, slug: shop.tenant.slug, currency: "BDT", timezone: "Asia/Dhaka", language: "en", status: "ACTIVE" },
    role: "OWNER", permissions: Object.values(PERMISSIONS), timestamp: new Date().toISOString(),
  });

  // ---------------------------------------------------------------------------
  console.log(`${BOLD}Registering a phone${RESET}`);

  await runTest("only the mobile app can register, with an Expo token; the token is stored encrypted", async () => {
    const shop = await newShop("reg");
    const tokens = await phone(shop.user.email);
    assert.strictEqual((await register(shop.token, pushToken())).status, 400, "a web session has no phone");
    assert.strictEqual((await register(tokens.access_token, "not-a-token")).status, 400);
    const t = pushToken();
    const res = await register(tokens.access_token, t);
    assert.strictEqual(res.status, 201);
    const device = (await json(res)).data.device;
    assert.deepStrictEqual(Object.keys(device).sort(), ["created_at", "enabled", "id", "muted_alerts", "platform"]);
    const stored = db.getEnabledPushDevices(shop.tenant.id)[0];
    assert.ok(stored && !JSON.stringify(stored).includes(t), "the token is never stored in clear");
    assert.strictEqual(stored.user_id, shop.user.id);
    assert.strictEqual(stored.mobile_session_id, tokens.session_id);
    // Registering again from the same phone updates, never duplicates
    assert.strictEqual((await register(tokens.access_token, t)).status, 201);
    assert.strictEqual(db.getEnabledPushDevices(shop.tenant.id).length, 1);
    const got = (await json(await current.GET(new Request(`${BASE}/notifications/devices/current`, { headers: bearer(tokens.access_token) })))).data.device;
    assert.strictEqual(got.id, device.id);
  });

  await runTest("unknown body keys (user, tenant) are refused", async () => {
    const shop = await newShop("keys");
    const tokens = await phone(shop.user.email);
    const res = await devices.POST(new Request(`${BASE}/notifications/devices`, {
      method: "POST", headers: bearer(tokens.access_token), body: JSON.stringify({ push_token: pushToken(), platform: "ios", tenant_id: "ten_other" }),
    }));
    assert.strictEqual(res.status, 400);
  });

  await runTest("a token registered by another account moves there; the old registration stops", async () => {
    const a = await newShop("movea");
    const b = await newShop("moveb");
    const t = pushToken();
    const ta = await phone(a.user.email);
    const tb = await phone(b.user.email);
    await register(ta.access_token, t);
    await register(tb.access_token, t);
    assert.strictEqual(db.getEnabledPushDevices(a.tenant.id).length, 0);
    assert.strictEqual(db.getEnabledPushDevices(b.tenant.id).length, 1);
  });

  // ---------------------------------------------------------------------------
  console.log(`\n${BOLD}Who receives an alert${RESET}`);

  await runTest("without EXPO_ACCESS_TOKEN an alert to a phone is NOT_SENT and nothing is called", async () => {
    delete process.env.EXPO_ACCESS_TOKEN;
    const shop = await newShop("noconf");
    const tokens = await phone(shop.user.email);
    await register(tokens.access_token, pushToken());
    const calls = stubExpo(okTickets);
    try {
      const alert = OwnerAlertService.enqueue(shop.tenant.id, "chat_escalated", "A customer asked for a person.", `c1`);
      assert.ok(alert, "a phone is somewhere to send it, even with no Telegram chat");
      await OwnerAlertService.dispatchOnce();
    } finally {
      setOutboundTransportForTesting(null);
    }
    assert.strictEqual(calls.length, 0);
    const [alert] = alertsOf(shop.tenant.id);
    assert.strictEqual(alert.status, "NOT_SENT");
    assert.ok((alert.reason ?? "").includes(NOT_CONFIGURED_REASON));
    const [delivery] = db.getPushDeliveriesForAlert(shop.tenant.id, alert.id);
    assert.strictEqual(delivery.status, "NOT_SENT");
  });

  await runTest("with no phone and no Telegram chat, no alert is queued", async () => {
    const shop = await newShop("nowhere");
    assert.strictEqual(OwnerAlertService.enqueue(shop.tenant.id, "chat_escalated", "x", "c1"), null);
  });

  process.env.EXPO_ACCESS_TOKEN = "expo-test-access-token-123";

  await runTest("a configured send goes to Expo with the alert text and ids only, and is SENT with a ticket", async () => {
    const shop = await newShop("send");
    const tokens = await phone(shop.user.email);
    const t = pushToken();
    await register(tokens.access_token, t);
    const calls = stubExpo(okTickets);
    try {
      OwnerAlertService.enqueue(shop.tenant.id, "chat_escalated", "A customer on Messenger asked for a person.", "c1");
      await OwnerAlertService.dispatchOnce();
    } finally {
      setOutboundTransportForTesting(null);
    }
    assert.strictEqual(calls.length, 1);
    assert.strictEqual(calls[0].url, "https://exp.host/--/api/v2/push/send");
    assert.strictEqual(calls[0].headers.authorization, "Bearer expo-test-access-token-123");
    const [msg] = calls[0].body as Json[];
    assert.strictEqual(msg.to, t);
    assert.strictEqual(msg.body, "A customer on Messenger asked for a person.");
    const [alert] = alertsOf(shop.tenant.id);
    assert.deepStrictEqual(Object.keys(msg.data).sort(), ["alert_id", "alert_key", "route"]);
    assert.strictEqual(msg.data.alert_id, alert.id);
    assert.strictEqual(alert.status, "SENT");
    assert.deepStrictEqual(alert.channels?.push, { sent: 1, not_sent: 0, failed: 0 });
    const [delivery] = db.getPushDeliveriesForAlert(shop.tenant.id, alert.id);
    assert.strictEqual(delivery.status, "SENT");
    assert.ok(delivery.ticket_id?.startsWith("tkt_"));
  });

  await runTest("each alert goes only to members whose role may see it, in that workspace only", async () => {
    const shop = await newShop("perm");
    const other = await newShop("permother");
    const needed = PUSH_ALERT_PERMISSION.chat_escalated;
    const without = ASSIGNABLE_ROLES.find((r) => !RbacService.getPermissionsForRole(r).includes(needed));
    assert.ok(without, "some role lacks the permission");
    const member = await addMember(shop.tenant.id, without!);
    const ownerPhone = await phone(shop.user.email);
    const memberPhone = await phone(member.email);
    const otherPhone = await phone(other.user.email);
    await register(ownerPhone.access_token, pushToken());
    await register(memberPhone.access_token, pushToken());
    await register(otherPhone.access_token, pushToken());
    const recipients = PushService.recipients(shop.tenant.id, "chat_escalated");
    assert.deepStrictEqual(recipients.map((d) => d.user_id), [shop.user.id]);
  });

  await runTest("a phone that muted an alert doesn't get it", async () => {
    const shop = await newShop("mute");
    const tokens = await phone(shop.user.email);
    await register(tokens.access_token, pushToken());
    const res = await current.PATCH(new Request(`${BASE}/notifications/devices/current`, { method: "PATCH", headers: bearer(tokens.access_token), body: JSON.stringify({ muted_alerts: ["chat_escalated"] }) }));
    assert.strictEqual(res.status, 200);
    assert.strictEqual(PushService.recipients(shop.tenant.id, "chat_escalated").length, 0);
    const bad = await current.PATCH(new Request(`${BASE}/notifications/devices/current`, { method: "PATCH", headers: bearer(tokens.access_token), body: JSON.stringify({ muted_alerts: ["everything"] }) }));
    assert.strictEqual(bad.status, 400);
  });

  await runTest("signing the phone out, or removing the registration, stops its push", async () => {
    const shop = await newShop("signout");
    const a = await phone(shop.user.email);
    const b = await phone(shop.user.email);
    await register(a.access_token, pushToken());
    await register(b.access_token, pushToken());
    assert.strictEqual(PushService.recipients(shop.tenant.id, "chat_escalated").length, 2);
    await logout.POST(new Request(`${BASE}/auth/mobile/logout`, { method: "POST", headers: bearer(a.access_token), body: "{}" }));
    assert.strictEqual(PushService.recipients(shop.tenant.id, "chat_escalated").length, 1);
    await current.DELETE(new Request(`${BASE}/notifications/devices/current`, { method: "DELETE", headers: bearer(b.access_token) }));
    assert.strictEqual(PushService.recipients(shop.tenant.id, "chat_escalated").length, 0);
  });

  await runTest("a suspended member or an ended session gets nothing, even with the device still enabled", async () => {
    const shop = await newShop("susp");
    const member = await addMember(shop.tenant.id, "ADMIN");
    const tokens = await phone(member.email);
    await register(tokens.access_token, pushToken());
    assert.strictEqual(PushService.recipients(shop.tenant.id, "chat_escalated").length, 1);
    db.updateMembershipStatus(shop.tenant.id, member.id, "SUSPENDED");
    assert.strictEqual(PushService.recipients(shop.tenant.id, "chat_escalated").length, 0);
    db.updateMembershipStatus(shop.tenant.id, member.id, "ACTIVE");
    db.updateMobileSession(shop.tenant.id, tokens.session_id, { idle_expires_at: new Date(Date.now() - 1000).toISOString() });
    assert.strictEqual(PushService.recipients(shop.tenant.id, "chat_escalated").length, 0);
  });

  // ---------------------------------------------------------------------------
  console.log(`\n${BOLD}Failures and receipts${RESET}`);

  await runTest("Expo down: FAILED, and the alert is not sent again on the next pass", async () => {
    const shop = await newShop("down");
    const tokens = await phone(shop.user.email);
    await register(tokens.access_token, pushToken());
    const calls = stubExpo(() => ({ status: 503, headers: {}, body: "busy", truncated: false, durationMs: 1 }));
    try {
      OwnerAlertService.enqueue(shop.tenant.id, "chat_escalated", "x", "c1");
      await OwnerAlertService.dispatchOnce();
      await OwnerAlertService.dispatchOnce();
    } finally {
      setOutboundTransportForTesting(null);
    }
    assert.strictEqual(calls.length, 1, "at most once");
    const [alert] = alertsOf(shop.tenant.id);
    assert.strictEqual(alert.status, "FAILED");
    assert.ok((alert.reason ?? "").includes("503"));
  });

  await runTest("a DeviceNotRegistered ticket fails that delivery and turns the device off", async () => {
    const shop = await newShop("dnr");
    const tokens = await phone(shop.user.email);
    await register(tokens.access_token, pushToken());
    stubExpo(() => ({ status: 200, headers: {}, body: JSON.stringify({ data: [{ status: "error", message: "gone", details: { error: "DeviceNotRegistered" } }] }), truncated: false, durationMs: 1 }));
    try {
      OwnerAlertService.enqueue(shop.tenant.id, "chat_escalated", "x", "c1");
      await OwnerAlertService.dispatchOnce();
    } finally {
      setOutboundTransportForTesting(null);
    }
    assert.strictEqual(db.getEnabledPushDevices(shop.tenant.id).length, 0);
    const [alert] = alertsOf(shop.tenant.id);
    assert.strictEqual(alert.status, "FAILED");
  });

  await runTest("receipts: OK is recorded, DeviceNotRegistered turns the device off", async () => {
    const shop = await newShop("rcpt");
    const a = await phone(shop.user.email);
    const b = await phone(shop.user.email);
    await register(a.access_token, pushToken());
    await register(b.access_token, pushToken());
    stubExpo(okTickets);
    try {
      OwnerAlertService.enqueue(shop.tenant.id, "chat_escalated", "x", "c1");
      await OwnerAlertService.dispatchOnce();
    } finally {
      setOutboundTransportForTesting(null);
    }
    const [alert] = alertsOf(shop.tenant.id);
    const deliveries = db.getPushDeliveriesForAlert(shop.tenant.id, alert.id);
    assert.strictEqual(deliveries.length, 2);
    const [good, gone] = deliveries;
    const calls = stubExpo(() => ({
      status: 200, headers: {}, truncated: false, durationMs: 1,
      body: JSON.stringify({ data: { [good.ticket_id!]: { status: "ok" }, [gone.ticket_id!]: { status: "error", details: { error: "DeviceNotRegistered" } } } }),
    }));
    let out: Record<string, unknown>;
    try {
      out = await PushService.checkReceipts(Date.now() + 20 * 60_000);
    } finally {
      setOutboundTransportForTesting(null);
    }
    assert.ok(calls[0].url.endsWith("/getReceipts"));
    assert.strictEqual(out!.ok, 1);
    assert.strictEqual(out!.devices_disabled, 1);
    assert.strictEqual(db.getPushDeliveriesForAlert(shop.tenant.id, alert.id).find((d) => d.id === good.id)?.receipt, "OK");
    assert.strictEqual(db.getEnabledPushDevices(shop.tenant.id).length, 1);
  });

  await runTest("an alert a crashed worker left SENDING fails its pending push deliveries instead of re-sending", async () => {
    const shop = await newShop("stale");
    const tokens = await phone(shop.user.email);
    await register(tokens.access_token, pushToken());
    const alert = OwnerAlertService.enqueue(shop.tenant.id, "chat_escalated", "x", "c1")!;
    const old = new Date(Date.now() - 10 * 60_000).toISOString();
    db.updateOwnerAlert(shop.tenant.id, alert.id, { status: "SENDING", claimed_at: old });
    db.createPushDelivery({ id: `pdl_${randomSuffix()}`, tenant_id: shop.tenant.id, alert_id: alert.id, user_id: shop.user.id, device_id: db.getEnabledPushDevices(shop.tenant.id)[0].id, status: "SENDING", created_at: old });
    const calls = stubExpo(okTickets);
    try {
      await OwnerAlertService.dispatchOnce();
    } finally {
      setOutboundTransportForTesting(null);
    }
    assert.strictEqual(calls.length, 0);
    assert.strictEqual(db.findOwnerAlert(shop.tenant.id, alert.id)?.status, "FAILED");
    assert.ok(db.getPushDeliveriesForAlert(shop.tenant.id, alert.id).every((d) => d.status === "FAILED"));
  });

  await runTest("combineChannels never reports SENT unless a channel delivered", async () => {
    const none = { recipients: 0, sent: 0, not_sent: 0, failed: 0 };
    assert.strictEqual(combineChannels(undefined, none).status, "NOT_SENT");
    assert.strictEqual(combineChannels({ status: "NOT_SENT", reason: "off" }, { recipients: 2, sent: 0, not_sent: 2, failed: 0, reason: NOT_CONFIGURED_REASON }).status, "NOT_SENT");
    assert.strictEqual(combineChannels({ status: "FAILED", reason: "tg" }, { ...none }).status, "FAILED");
    assert.strictEqual(combineChannels({ status: "FAILED", reason: "tg" }, { recipients: 1, sent: 1, not_sent: 0, failed: 0 }).status, "SENT");
  });

  // ---------------------------------------------------------------------------
  console.log(`\n${BOLD}Security review follow-ups${RESET}`);

  await runTest("an alert switched off while it waited is not pushed", async () => {
    const shop = await newShop("switchoff");
    const tokens = await phone(shop.user.email);
    await register(tokens.access_token, pushToken());
    const alert = OwnerAlertService.enqueue(shop.tenant.id, "chat_escalated", "x", "c1")!;
    NotificationService.updateAlerts(ownerCtx(shop), { chat_escalated: false });
    const calls = stubExpo(okTickets);
    try {
      await OwnerAlertService.dispatchOnce();
    } finally {
      setOutboundTransportForTesting(null);
    }
    assert.strictEqual(calls.length, 0);
    const done = db.findOwnerAlert(shop.tenant.id, alert.id)!;
    assert.strictEqual(done.status, "NOT_SENT");
    assert.ok((done.reason ?? "").includes("switched off"));
  });

  await runTest("a suspended workspace's phones get nothing", async () => {
    const shop = await newShop("tsusp");
    const tokens = await phone(shop.user.email);
    await register(tokens.access_token, pushToken());
    assert.strictEqual(PushService.recipients(shop.tenant.id, "chat_escalated").length, 1);
    db.updateTenant(shop.tenant.id, { status: "SUSPENDED" } as never);
    assert.strictEqual(PushService.recipients(shop.tenant.id, "chat_escalated").length, 0);
  });

  await runTest("a role change takes the alert away at once", async () => {
    const shop = await newShop("role");
    const member = await addMember(shop.tenant.id, "ADMIN");
    const tokens = await phone(member.email);
    await register(tokens.access_token, pushToken());
    assert.strictEqual(PushService.recipients(shop.tenant.id, "payment_failed").length, 1);
    const without = ASSIGNABLE_ROLES.find((r) => !RbacService.getPermissionsForRole(r).includes(PUSH_ALERT_PERMISSION.payment_failed))!;
    db.updateMembershipRole(shop.tenant.id, member.id, without);
    assert.strictEqual(PushService.recipients(shop.tenant.id, "payment_failed").length, 0);
  });

  await runTest("sign out everywhere turns push off; a bare session-version bump sends nothing either", async () => {
    const shop = await newShop("everywhere");
    const a = await phone(shop.user.email);
    await register(a.access_token, pushToken());
    const revokeAll = (await import("@/app/api/v1/auth/sessions/revoke-all/route")) as { POST: Handler };
    await revokeAll.POST(new Request(`${BASE}/auth/sessions/revoke-all`, { method: "POST", headers: bearer(a.access_token), body: "{}" }));
    assert.strictEqual(db.getEnabledPushDevices(shop.tenant.id).length, 0);
    const b = await phone(shop.user.email);
    await register(b.access_token, pushToken());
    db.bumpSessionVersion(shop.user.id);
    assert.strictEqual(db.getEnabledPushDevices(shop.tenant.id).length, 1, "still enabled");
    assert.strictEqual(PushService.recipients(shop.tenant.id, "chat_escalated").length, 0, "but not a recipient");
  });

  await runTest("a removed and re-invited member's old phone gets nothing", async () => {
    const shop = await newShop("reinvite");
    const member = await addMember(shop.tenant.id, "ADMIN");
    const tokens = await phone(member.email);
    await register(tokens.access_token, pushToken());
    db.removeMembership(shop.tenant.id, member.id);
    const at = new Date().toISOString();
    db.createMembership({ id: `mem_${randomSuffix()}`, tenant_id: shop.tenant.id, user_id: member.id, role: "ADMIN", created_at: at, updated_at: at });
    assert.strictEqual(PushService.recipients(shop.tenant.id, "chat_escalated").length, 0);
  });

  await runTest("a token moved by another account is audited where it was", async () => {
    const a = await newShop("auda");
    const b = await newShop("audb");
    const t = pushToken();
    await register((await phone(a.user.email)).access_token, t);
    await register((await phone(b.user.email)).access_token, t);
    assert.ok(db.findAuditLogs(a.tenant.id, 100).some((l) => l.action === "PUSH_DEVICE_MOVED"));
  });

  await runTest("a web session can't touch the phone routes, and one workspace's phone can't change another's", async () => {
    const a = await newShop("isoa");
    const b = await newShop("isob");
    const ta = await phone(a.user.email);
    const tb = await phone(b.user.email);
    await register(ta.access_token, pushToken());
    const webPatch = await current.PATCH(new Request(`${BASE}/notifications/devices/current`, { method: "PATCH", headers: bearer(a.token), body: JSON.stringify({ muted_alerts: ["chat_escalated"] }) }));
    assert.strictEqual(webPatch.status, 400);
    assert.strictEqual((await current.DELETE(new Request(`${BASE}/notifications/devices/current`, { method: "DELETE", headers: bearer(a.token) }))).status, 400);
    assert.strictEqual((await current.PATCH(new Request(`${BASE}/notifications/devices/current`, { method: "PATCH", headers: bearer(tb.access_token), body: JSON.stringify({ muted_alerts: ["chat_escalated"] }) }))).status, 400);
    await current.DELETE(new Request(`${BASE}/notifications/devices/current`, { method: "DELETE", headers: bearer(tb.access_token) }));
    const device = db.getEnabledPushDevices(a.tenant.id)[0];
    assert.ok(device && device.muted_alerts.length === 0, "workspace A's phone is untouched");
  });

  await runTest("the 21st registration within 15 minutes is 429", async () => {
    const shop = await newShop("burst");
    const tokens = await phone(shop.user.email);
    resetRateLimitsForTesting();
    let last = 0;
    for (let i = 0; i < 21; i++) last = (await register(tokens.access_token, pushToken())).status;
    assert.strictEqual(last, 429);
  });

  await runTest("a failure inside delivery leaves no delivery SENDING", async () => {
    const shop = await newShop("broken");
    const tokens = await phone(shop.user.email);
    await register(tokens.access_token, pushToken());
    const device = db.getEnabledPushDevices(shop.tenant.id)[0];
    db.updatePushDevice(shop.tenant.id, device.id, { token_encrypted: "not-decryptable" });
    const alert = OwnerAlertService.enqueue(shop.tenant.id, "chat_escalated", "x", "c1")!;
    stubExpo(okTickets);
    try {
      await OwnerAlertService.dispatchOnce();
    } finally {
      setOutboundTransportForTesting(null);
    }
    assert.ok(db.getPushDeliveriesForAlert(shop.tenant.id, alert.id).every((d) => d.status === "FAILED"));
    assert.strictEqual(db.findOwnerAlert(shop.tenant.id, alert.id)?.status, "FAILED");
  });

  await runTest("retention removes old deliveries and turned-off devices", async () => {
    const shop = await newShop("purge");
    const tokens = await phone(shop.user.email);
    await register(tokens.access_token, pushToken());
    const device = db.getEnabledPushDevices(shop.tenant.id)[0];
    const old = new Date(Date.now() - 40 * 24 * 3_600_000).toISOString();
    db.createPushDelivery({ id: `pdl_${randomSuffix()}`, tenant_id: shop.tenant.id, alert_id: "oal_x", user_id: shop.user.id, device_id: device.id, status: "SENDING", created_at: old });
    const cutoff = new Date(Date.now() - 30 * 24 * 3_600_000).toISOString();
    assert.ok(db.purgePushDeliveries(cutoff) >= 1);
    assert.strictEqual(db.purgePushDevices(cutoff), 0, "an enabled device stays");
    db.disablePushDevicesForSession(tokens.session_id, "SIGNED_OUT");
    const idx = db.getEnabledPushDevices(shop.tenant.id).length;
    assert.strictEqual(idx, 0);
    // Pretend it was turned off long ago
    (db as unknown as { data: { push_devices: Array<{ id: string; updated_at: string }> } }).data.push_devices.find((d) => d.id === device.id)!.updated_at = old;
    assert.strictEqual(db.purgePushDevices(cutoff), 1);
  });

  if (savedToken === undefined) delete process.env.EXPO_ACCESS_TOKEN;
  else process.env.EXPO_ACCESS_TOKEN = savedToken;

  console.log(`\n  Tests Passed: ${passed} | Tests Failed: ${failed}\n`);
  if (failed > 0) process.exit(1);
}

main().catch((err) => {
  console.error("Fatal push notification test error:", err);
  process.exit(1);
});
