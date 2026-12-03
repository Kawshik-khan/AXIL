/**
 * Mobile app sign-in, refresh and sign-out (ADR-130): the routes under /api/v1/auth/mobile and how a mobile access
 * token is accepted by every other route.
 */
import assert from "assert";
import { db } from "@/infrastructure/db";
import { AuthService } from "@/domains/auth/service";
import { WorkspaceMfaService } from "@/domains/auth/workspace-mfa.service";
import { MAX_MOBILE_SESSIONS_PER_USER, REFRESH_RACE_GRACE_MS } from "@/domains/auth/mobile-session.service";
import { AUTH_COOKIE_NAME, hashPassword } from "@/lib/security";
import { generateTotp } from "@/lib/totp";
import { randomSuffix } from "@/lib/ids";
import { resetRateLimitsForTesting } from "@/lib/rate-limit";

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

const DEVICE = { name: "Rafi's Pixel 8", platform: "android", app_version: "1.0.0" };

async function main() {
  console.log(`\n${BOLD}MOBILE AUTH (ADR-130)${RESET}\n`);
  db.clearAllForTesting();

  const login = (await import("@/app/api/v1/auth/mobile/login/route")) as { POST: Handler };
  const mfaVerify = (await import("@/app/api/v1/auth/mobile/mfa/verify/route")) as { POST: Handler };
  const refresh = (await import("@/app/api/v1/auth/mobile/refresh/route")) as { POST: Handler };
  const sessions = (await import("@/app/api/v1/auth/mobile/sessions/route")) as { GET: Handler };
  const sessionById = (await import("@/app/api/v1/auth/mobile/sessions/[id]/route")) as { DELETE: Handler };
  const logout = (await import("@/app/api/v1/auth/mobile/logout/route")) as { POST: Handler };
  const revokeAll = (await import("@/app/api/v1/auth/sessions/revoke-all/route")) as { POST: Handler };
  const webLogin = (await import("@/app/api/v1/auth/login/route")) as { POST: Handler };
  const platformOverview = (await import("@/app/api/v1/platform/overview/route")) as { GET: Handler };

  const post = (h: Handler, path: string, body: unknown, headers: Record<string, string> = {}) =>
    h.POST(new Request(`${BASE}/${path}`, { method: "POST", headers: { "content-type": "application/json", ...headers }, body: JSON.stringify(body) }));
  const bearer = (token: string) => ({ authorization: `Bearer ${token}` });
  const listSessions = (token: string) => sessions.GET(new Request(`${BASE}/auth/mobile/sessions`, { headers: bearer(token) }));
  const revokeSession = (token: string, id: string) =>
    sessionById.DELETE(new Request(`${BASE}/auth/mobile/sessions/${id}`, { method: "DELETE", headers: bearer(token) }), { params: Promise.resolve({ id }) });
  const json = async (res: Response): Promise<Json> => (await res.json()) as Json;

  const password = "Mobile-Owner-Pass-2026!";
  const shop = await AuthService.registerTenantWithOwner({ email: `owner_${randomSuffix()}@mobile.test`, password, name: "Rafi Ahmed", workspaceName: `Rupkotha ${randomSuffix()}` });
  const other = await AuthService.registerTenantWithOwner({ email: `other_${randomSuffix()}@mobile.test`, password, name: "Other Owner", workspaceName: `Other ${randomSuffix()}` });

  /** Signs in from the app and returns the token response. */
  const signIn = async (email = shop.user.email, device: Json = DEVICE): Promise<Json> => {
    resetRateLimitsForTesting(); // fixtures sign in many times; the limits have their own suite (phase1-integrity)
    const res = await post(login, "auth/mobile/login", { email, password, device });
    assert.strictEqual(res.status, 200, `mobile login answered ${res.status}`);
    return (await json(res)).data;
  };

  // ---------------------------------------------------------------------------
  console.log(`${BOLD}Sign-in${RESET}`);

  await runTest("mobile sign-in returns access and refresh tokens in the body, no cookie, not cacheable", async () => {
    const res = await post(login, "auth/mobile/login", { email: shop.user.email, password, device: DEVICE });
    assert.strictEqual(res.status, 200);
    assert.strictEqual(res.headers.get("set-cookie"), null);
    assert.strictEqual(res.headers.get("cache-control"), "no-store");
    const data = (await json(res)).data;
    assert.strictEqual(data.mfa_required, false);
    assert.ok(typeof data.access_token === "string" && data.access_token.length > 20);
    assert.strictEqual(data.access_expires_in, 900);
    assert.match(data.refresh_token, /^mse_[a-f0-9]{24}\.1\.[A-Za-z0-9_-]{43}$/);
    assert.strictEqual(data.refresh_token.split(".")[0], data.session_id);
    assert.strictEqual(data.tenant.id, shop.tenant.id);
    assert.strictEqual(data.role, "OWNER");
    const stored = db.findMobileSession(data.session_id);
    assert.ok(stored && !JSON.stringify(stored).includes(data.refresh_token.split(".")[2]), "the refresh secret is never stored");
  });

  await runTest("a wrong password, a missing device and unknown keys are refused", async () => {
    assert.strictEqual((await post(login, "auth/mobile/login", { email: shop.user.email, password: "nope", device: DEVICE })).status, 401);
    assert.strictEqual((await post(login, "auth/mobile/login", { email: shop.user.email, password })).status, 400);
    assert.strictEqual((await post(login, "auth/mobile/login", { email: shop.user.email, password, device: { ...DEVICE, platform: "windows" } })).status, 400);
    assert.strictEqual((await post(login, "auth/mobile/login", { email: shop.user.email, password, device: DEVICE, role: "OWNER" })).status, 400);
    assert.strictEqual((await post(login, "auth/mobile/login", { email: shop.user.email, password, device: { ...DEVICE, tenant_id: other.tenant.id } })).status, 400);
  });

  await runTest("workspace_id can't open a workspace the caller isn't a member of", async () => {
    const res = await post(login, "auth/mobile/login", { email: shop.user.email, password, device: DEVICE, workspace_id: other.tenant.id });
    assert.strictEqual(res.status, 200);
    assert.strictEqual((await json(res)).data.tenant.id, shop.tenant.id);
  });

  await runTest("the web sign-in still sets its cookie and issues no mobile session", async () => {
    const before = db.getMobileSessionsForUser(shop.tenant.id, shop.user.id).length;
    const res = await post(webLogin, "auth/login", { email: shop.user.email, password });
    assert.strictEqual(res.status, 200);
    assert.ok((res.headers.get("set-cookie") ?? "").includes(AUTH_COOKIE_NAME));
    assert.strictEqual(db.getMobileSessionsForUser(shop.tenant.id, shop.user.id).length, before);
  });

  await runTest("an account with an authenticator gets mfa_required, then tokens from /auth/mobile/mfa/verify", async () => {
    const email = `mfa_${randomSuffix()}@mobile.test`;
    const mfaShop = await AuthService.registerTenantWithOwner({ email, password, name: "MFA Owner", workspaceName: `MFA ${randomSuffix()}` });
    const { secret } = await WorkspaceMfaService.startEnrollment(mfaShop.user.id, password);
    WorkspaceMfaService.confirmEnrollment(mfaShop.user.id, generateTotp(secret));
    const first = await post(login, "auth/mobile/login", { email, password, device: DEVICE });
    const challenge = (await json(first)).data;
    assert.strictEqual(challenge.mfa_required, true);
    assert.strictEqual(challenge.access_token, undefined);
    assert.strictEqual(db.getMobileSessionsForUser(mfaShop.tenant.id, mfaShop.user.id).length, 0, "no session before the code");
    const wrong = await post(mfaVerify, "auth/mobile/mfa/verify", { mfa_token: challenge.mfa_token, code: "000000", device: DEVICE });
    assert.strictEqual(wrong.status, 401);
    const ok = await post(mfaVerify, "auth/mobile/mfa/verify", { mfa_token: challenge.mfa_token, code: generateTotp(secret, Date.now() + 30_000), device: DEVICE });
    assert.strictEqual(ok.status, 200);
    const data = (await json(ok)).data;
    assert.ok(data.access_token && data.refresh_token);
    assert.strictEqual(db.getMobileSessionsForUser(mfaShop.tenant.id, mfaShop.user.id).length, 1);
  });

  // ---------------------------------------------------------------------------
  console.log(`\n${BOLD}Using the access token${RESET}`);

  await runTest("the access token works as a Bearer header and marks the current phone", async () => {
    const s = await signIn();
    const res = await listSessions(s.access_token);
    assert.strictEqual(res.status, 200);
    const list = (await json(res)).data.sessions as Json[];
    assert.ok(list.some((x) => x.id === s.session_id && x.current === true && x.device_name === DEVICE.name));
    assert.ok(list.every((x) => x.refresh_hash === undefined && x.retired_hashes === undefined), "no token material in the list");
  });

  await runTest("the access token is refused from a cookie", async () => {
    const s = await signIn();
    const res = await sessions.GET(new Request(`${BASE}/auth/mobile/sessions`, { headers: { cookie: `${AUTH_COOKIE_NAME}=${s.access_token}` } }));
    assert.strictEqual(res.status, 401);
  });

  await runTest("the access token gives no platform access", async () => {
    const s = await signIn();
    const res = await platformOverview.GET(new Request(`${BASE}/platform/overview`, { headers: bearer(s.access_token) }));
    assert.ok(res.status === 401 || res.status === 403, `platform route answered ${res.status}`);
  });

  await runTest("a refresh token or a web session token is not an access token", async () => {
    const s = await signIn();
    assert.strictEqual((await listSessions(s.refresh_token)).status, 401);
    // A web token still works by header (unchanged behaviour), but is not a mobile session
    const res = await listSessions(shop.token);
    assert.strictEqual(res.status, 200);
    assert.ok(((await json(res)).data.sessions as Json[]).every((x) => x.current === false));
  });

  // ---------------------------------------------------------------------------
  console.log(`\n${BOLD}Refresh${RESET}`);

  await runTest("refresh rotates both tokens; the new ones work", async () => {
    const s = await signIn();
    const res = await post(refresh, "auth/mobile/refresh", { refresh_token: s.refresh_token });
    assert.strictEqual(res.status, 200);
    assert.strictEqual(res.headers.get("cache-control"), "no-store");
    const next = (await json(res)).data;
    assert.notStrictEqual(next.refresh_token, s.refresh_token);
    assert.strictEqual(next.session_id, s.session_id);
    assert.strictEqual((await listSessions(next.access_token)).status, 200);
  });

  await runTest("the replaced refresh token within 30 seconds answers 409 and ends nothing", async () => {
    const s = await signIn();
    const next = (await json(await post(refresh, "auth/mobile/refresh", { refresh_token: s.refresh_token }))).data;
    const race = await post(refresh, "auth/mobile/refresh", { refresh_token: s.refresh_token });
    assert.strictEqual(race.status, 409);
    assert.strictEqual((await json(race)).error.code, "REFRESH_IN_PROGRESS");
    assert.ok(!db.findMobileSession(s.session_id)?.revoked_at);
    assert.strictEqual((await post(refresh, "auth/mobile/refresh", { refresh_token: next.refresh_token })).status, 200);
  });

  await runTest("reusing an old refresh token later ends the session, and the end survives the 401", async () => {
    const s = await signIn();
    const next = (await json(await post(refresh, "auth/mobile/refresh", { refresh_token: s.refresh_token }))).data;
    const session = db.findMobileSession(s.session_id)!;
    db.updateMobileSession(session.tenant_id, session.id, { rotated_at: new Date(Date.now() - REFRESH_RACE_GRACE_MS - 1000).toISOString() });
    const reuse = await post(refresh, "auth/mobile/refresh", { refresh_token: s.refresh_token });
    assert.strictEqual(reuse.status, 401);
    const ended = db.findMobileSession(s.session_id)!;
    assert.strictEqual(ended.revoked_reason, "REFRESH_REUSE");
    assert.ok(db.findAuditLogs(shop.tenant.id, 500).some((a) => a.action === "MOBILE_SESSION_REUSE_DETECTED" && a.resource_id === s.session_id));
    // Whoever holds the newest tokens is out too
    assert.strictEqual((await post(refresh, "auth/mobile/refresh", { refresh_token: next.refresh_token })).status, 401);
    assert.strictEqual((await listSessions(next.access_token)).status, 401);
  });

  await runTest("malformed, unknown and guessed refresh tokens are 401 without ending the session", async () => {
    const s = await signIn();
    const guessed = `${s.session_id}.1.${"A".repeat(43)}`;
    const future = `${s.session_id}.9.${"A".repeat(43)}`;
    for (const t of ["garbage", `mse_${"0".repeat(24)}.1.${"A".repeat(43)}`, guessed, future]) {
      assert.strictEqual((await post(refresh, "auth/mobile/refresh", { refresh_token: t })).status, 401);
    }
    assert.ok(!db.findMobileSession(s.session_id)?.revoked_at, "a wrong guess doesn't sign the owner out");
    assert.strictEqual((await post(refresh, "auth/mobile/refresh", { refresh_token: s.access_token })).status, 400, "a JWT is too long and malformed");
  });

  await runTest("after 30 idle days refresh answers SESSION_EXPIRED", async () => {
    const s = await signIn();
    db.updateMobileSession(shop.tenant.id, s.session_id, { idle_expires_at: new Date(Date.now() - 1000).toISOString() });
    const res = await post(refresh, "auth/mobile/refresh", { refresh_token: s.refresh_token });
    assert.strictEqual(res.status, 401);
    assert.strictEqual((await json(res)).error.code, "SESSION_EXPIRED");
    assert.strictEqual((await listSessions(s.access_token)).status, 401, "an expired session's access token stops too");
  });

  await runTest("refresh never moves the idle expiry past the 90-day limit", async () => {
    const s = await signIn();
    const soon = new Date(Date.now() + 60 * 60 * 1000).toISOString();
    db.updateMobileSession(shop.tenant.id, s.session_id, { absolute_expires_at: soon });
    assert.strictEqual((await post(refresh, "auth/mobile/refresh", { refresh_token: s.refresh_token })).status, 200);
    assert.strictEqual(db.findMobileSession(s.session_id)?.idle_expires_at, soon);
  });

  await runTest("a suspended membership can't refresh", async () => {
    const email = `staff_${randomSuffix()}@mobile.test`;
    const userId = `usr_${randomSuffix()}`;
    db.createUser({ id: userId, email, name: "Staff", password_hash: await hashPassword(password), status: "ACTIVE", created_at: new Date().toISOString(), updated_at: new Date().toISOString() });
    const memId = `mem_${randomSuffix()}`;
    db.createMembership({ id: memId, tenant_id: shop.tenant.id, user_id: userId, role: "SALES", created_at: new Date().toISOString(), updated_at: new Date().toISOString() });
    const s = await signIn(email);
    assert.strictEqual(s.role, "SALES");
    db.updateMembershipStatus(shop.tenant.id, userId, "SUSPENDED");
    assert.ok((await post(refresh, "auth/mobile/refresh", { refresh_token: s.refresh_token })).status >= 401);
    assert.ok((await listSessions(s.access_token)).status >= 401);
  });

  // ---------------------------------------------------------------------------
  console.log(`\n${BOLD}Signing out${RESET}`);

  await runTest("logout stops this phone's access and refresh tokens at once", async () => {
    const s = await signIn();
    const res = await post(logout, "auth/mobile/logout", {}, bearer(s.access_token));
    assert.strictEqual(res.status, 200);
    assert.strictEqual(db.findMobileSession(s.session_id)?.revoked_reason, "SIGNED_OUT");
    assert.strictEqual((await listSessions(s.access_token)).status, 401);
    assert.strictEqual((await post(refresh, "auth/mobile/refresh", { refresh_token: s.refresh_token })).status, 401);
  });

  await runTest("logout with a web session is refused (no phone to sign out)", async () => {
    assert.strictEqual((await post(logout, "auth/mobile/logout", {}, bearer(shop.token))).status, 400);
  });

  await runTest("a user can sign out their own other phone", async () => {
    const phone = await signIn();
    const tablet = await signIn(shop.user.email, { name: "iPad", platform: "ios" });
    const res = await revokeSession(phone.access_token, tablet.session_id);
    assert.strictEqual(res.status, 200);
    assert.strictEqual(db.findMobileSession(tablet.session_id)?.revoked_reason, "REVOKED_BY_USER");
    assert.strictEqual((await listSessions(tablet.access_token)).status, 401);
    assert.strictEqual((await listSessions(phone.access_token)).status, 200);
  });

  await runTest("another user's phone, or another workspace's, is 404", async () => {
    const mine = await signIn();
    const theirs = await signIn(other.user.email);
    assert.strictEqual((await revokeSession(mine.access_token, theirs.session_id)).status, 404);
    assert.strictEqual((await revokeSession(mine.access_token, "mse_not_a_real_id")).status, 404);
    assert.ok(!db.findMobileSession(theirs.session_id)?.revoked_at);
    // A co-worker in the same workspace can't sign the owner's phone out either
    const email = `cowork_${randomSuffix()}@mobile.test`;
    const userId = `usr_${randomSuffix()}`;
    db.createUser({ id: userId, email, name: "Co-worker", password_hash: await hashPassword(password), status: "ACTIVE", created_at: new Date().toISOString(), updated_at: new Date().toISOString() });
    db.createMembership({ id: `mem_${randomSuffix()}`, tenant_id: shop.tenant.id, user_id: userId, role: "ADMIN", created_at: new Date().toISOString(), updated_at: new Date().toISOString() });
    const coworker = await signIn(email);
    assert.strictEqual((await revokeSession(coworker.access_token, mine.session_id)).status, 404);
    assert.ok(!db.findMobileSession(mine.session_id)?.revoked_at);
  });

  await runTest("sign out everywhere ends every phone", async () => {
    const email = `everywhere_${randomSuffix()}@mobile.test`;
    const owner = await AuthService.registerTenantWithOwner({ email, password, name: "Everywhere", workspaceName: `Everywhere ${randomSuffix()}` });
    const a = await signIn(email);
    const b = await signIn(email, { name: "Second", platform: "ios" });
    const res = await post(revokeAll, "auth/sessions/revoke-all", {}, bearer(a.access_token));
    assert.strictEqual(res.status, 200);
    for (const s of [a, b]) {
      assert.strictEqual((await listSessions(s.access_token)).status, 401);
      assert.strictEqual((await post(refresh, "auth/mobile/refresh", { refresh_token: s.refresh_token })).status, 401);
      assert.strictEqual(db.findMobileSession(s.session_id)?.revoked_reason, "SIGNED_OUT_EVERYWHERE");
    }
    void owner;
  });

  await runTest(`at most ${MAX_MOBILE_SESSIONS_PER_USER} live phones per user: the least recently used is signed out`, async () => {
    const email = `many_${randomSuffix()}@mobile.test`;
    const owner = await AuthService.registerTenantWithOwner({ email, password, name: "Many Phones", workspaceName: `Many ${randomSuffix()}` });
    const first = await signIn(email);
    db.updateMobileSession(owner.tenant.id, first.session_id, { last_used_at: new Date(Date.now() - 60_000).toISOString() });
    // The sign-in counter allows 10 tries per 15 minutes per account; the store helper avoids it here
    for (let i = 0; i < MAX_MOBILE_SESSIONS_PER_USER - 1; i++) {
      const { MobileSessionService } = await import("@/domains/auth/mobile-session.service");
      await MobileSessionService.signIn(email, password, undefined, { name: `Phone ${i}`, platform: "android" });
    }
    assert.ok(!db.findMobileSession(first.session_id)?.revoked_at, "ten phones fit");
    const { MobileSessionService } = await import("@/domains/auth/mobile-session.service");
    await MobileSessionService.signIn(email, password, undefined, { name: "Eleventh", platform: "ios" });
    assert.strictEqual(db.findMobileSession(first.session_id)?.revoked_reason, "REPLACED");
    const live = db.getMobileSessionsForUser(owner.tenant.id, owner.user.id).filter((s) => !s.revoked_at);
    assert.strictEqual(live.length, MAX_MOBILE_SESSIONS_PER_USER);
  });

  await runTest("sign-in is audited with the mobile channel", async () => {
    const s = await signIn();
    assert.ok(db.findAuditLogs(shop.tenant.id, 500).some((a) => a.action === "USER_LOGIN" && (a.metadata as Json).channel === "mobile" && (a.metadata as Json).platform === "android"));
  });

  // ---------------------------------------------------------------------------
  console.log(`\n${BOLD}Security review follow-ups${RESET}`);

  await runTest("a copied token is still caught as reuse after many rotations", async () => {
    const s = await signIn();
    let current = s;
    const pastGrace = () => {
      const session = db.findMobileSession(s.session_id)!;
      db.updateMobileSession(session.tenant_id, session.id, { rotated_at: new Date(Date.now() - REFRESH_RACE_GRACE_MS - 1000).toISOString() });
    };
    for (let i = 0; i < 15; i++) {
      pastGrace();
      const res = await post(refresh, "auth/mobile/refresh", { refresh_token: current.refresh_token });
      assert.strictEqual(res.status, 200);
      current = (await json(res)).data;
    }
    pastGrace();
    assert.strictEqual((await post(refresh, "auth/mobile/refresh", { refresh_token: s.refresh_token })).status, 401);
    assert.strictEqual(db.findMobileSession(s.session_id)?.revoked_reason, "REFRESH_REUSE");
  });

  await runTest("refused refreshes for a session id don't lock out the phone's real token", async () => {
    const s = await signIn();
    const junk = `${s.session_id}.1.${"B".repeat(43)}`;
    let limited = false;
    for (let i = 0; i < 40; i++) {
      const res = await post(refresh, "auth/mobile/refresh", { refresh_token: junk });
      if (res.status === 429) limited = true;
    }
    assert.ok(limited, "a guessing run is slowed down");
    assert.strictEqual((await post(refresh, "auth/mobile/refresh", { refresh_token: s.refresh_token })).status, 200);
  });

  await runTest("a token that isn't genuine gets the same answer whether or not the session ended", async () => {
    const s = await signIn();
    await post(logout, "auth/mobile/logout", {}, bearer(s.access_token));
    const res = await post(refresh, "auth/mobile/refresh", { refresh_token: `${s.session_id}.1.${"C".repeat(43)}` });
    assert.strictEqual((await json(res)).error.code, "REFRESH_TOKEN_INVALID");
  });

  await runTest("while the platform has the workspace paused, phones can still be signed out", async () => {
    const email = `paused_${randomSuffix()}@mobile.test`;
    const owner = await AuthService.registerTenantWithOwner({ email, password, name: "Paused", workspaceName: `Paused ${randomSuffix()}` });
    const a = await signIn(email);
    const b = await signIn(email, { name: "Lost phone", platform: "ios" });
    const now = new Date().toISOString();
    db.savePlatformKillSwitch({ id: `ks_${randomSuffix()}`, scope: "TENANT", target_id: owner.tenant.id, is_active: true, reason: "test", activated_by_user_id: "usr_platform", activated_at: now, updated_at: now });
    assert.strictEqual((await revokeSession(a.access_token, b.session_id)).status, 200);
    assert.strictEqual((await listSessions(b.access_token)).status, 401);
    assert.strictEqual((await post(logout, "auth/mobile/logout", {}, bearer(a.access_token))).status, 200);
    assert.strictEqual((await post(refresh, "auth/mobile/refresh", { refresh_token: a.refresh_token })).status, 401);
  });

  await runTest("a removed member's phone stays signed out, even after they're invited back", async () => {
    const email = `removed_${randomSuffix()}@mobile.test`;
    const userId = `usr_${randomSuffix()}`;
    const stamp = () => new Date().toISOString();
    db.createUser({ id: userId, email, name: "Leaver", password_hash: await hashPassword(password), status: "ACTIVE", created_at: stamp(), updated_at: stamp() });
    db.createMembership({ id: `mem_${randomSuffix()}`, tenant_id: shop.tenant.id, user_id: userId, role: "SALES", created_at: stamp(), updated_at: stamp() });
    const s = await signIn(email);
    db.removeMembership(shop.tenant.id, userId);
    db.createMembership({ id: `mem_${randomSuffix()}`, tenant_id: shop.tenant.id, user_id: userId, role: "SALES", created_at: stamp(), updated_at: stamp() });
    assert.strictEqual((await listSessions(s.access_token)).status, 401);
    assert.strictEqual((await post(refresh, "auth/mobile/refresh", { refresh_token: s.refresh_token })).status, 401);
    assert.strictEqual(db.findMobileSession(s.session_id)?.revoked_reason, "ACCESS_REMOVED");
    // Signing in again after the re-invite works
    assert.ok((await signIn(email)).access_token);
  });

  await runTest("a mobile access token in the platform header is refused", async () => {
    const s = await signIn();
    const res = await platformOverview.GET(new Request(`${BASE}/platform/overview`, { headers: { "x-platform-token": s.access_token } }));
    assert.ok(res.status === 401 || res.status === 403, `platform route answered ${res.status}`);
  });

  await runTest("making room for an eleventh phone is audited", async () => {
    const email = `room_${randomSuffix()}@mobile.test`;
    const owner = await AuthService.registerTenantWithOwner({ email, password, name: "Room", workspaceName: `Room ${randomSuffix()}` });
    const { MobileSessionService } = await import("@/domains/auth/mobile-session.service");
    for (let i = 0; i < MAX_MOBILE_SESSIONS_PER_USER + 1; i++) {
      await MobileSessionService.signIn(email, password, undefined, { name: `Phone ${i}`, platform: "android" });
    }
    assert.ok(db.findAuditLogs(owner.tenant.id, 500).some((a) => a.action === "MOBILE_SESSION_REVOKED" && (a.metadata as Json).reason === "REPLACED"));
  });

  await runTest("retention removes sessions that ended over 30 days ago and keeps the rest", async () => {
    const s = await signIn();
    const live = await signIn();
    const old = new Date(Date.now() - 40 * 24 * 60 * 60 * 1000).toISOString();
    db.updateMobileSession(shop.tenant.id, s.session_id, { revoked_at: old, revoked_reason: "SIGNED_OUT" });
    const removed = db.purgeMobileSessions(new Date(Date.now() - 30 * 24 * 60 * 60 * 1000).toISOString());
    assert.ok(removed >= 1);
    assert.strictEqual(db.findMobileSession(s.session_id), undefined);
    assert.ok(db.findMobileSession(live.session_id));
  });

  console.log(`\n  Tests Passed: ${passed} | Tests Failed: ${failed}\n`);
  if (failed > 0) process.exit(1);
}

main().catch((err) => {
  console.error("Fatal mobile auth test error:", err);
  process.exit(1);
});
