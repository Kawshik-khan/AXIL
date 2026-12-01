/**
 * The mobile app's Home, Needs-you and config endpoints (ADR-133): numbers agree with the Owner Assistant's tools,
 * sections and items follow the caller's permissions, nothing leaks across workspaces, and GETs write nothing.
 */
import assert from "assert";
import { db } from "@/infrastructure/db";
import { AuthService } from "@/domains/auth/service";
import { MobileSessionService } from "@/domains/auth/mobile-session.service";
import { ProductService } from "@/domains/catalog/product.service";
import { OrderService } from "@/domains/orders/order.service";
import { runOwnerTool } from "@/domains/ai/owner-assistant/owner-tools";
import { RbacService } from "@/domains/rbac/service";
import { ASSIGNABLE_ROLES, PERMISSIONS, type RoleName } from "@/lib/permissions";
import { hashPassword } from "@/lib/security";
import { resetRateLimitsForTesting } from "@/lib/rate-limit";
import { randomSuffix } from "@/lib/ids";
import type { RequestContext } from "@/lib/context";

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
  console.log(`\n${BOLD}MOBILE HOME, NEEDS YOU, CONFIG (ADR-133)${RESET}\n`);
  db.clearAllForTesting();

  const home = (await import("@/app/api/v1/mobile/home/route")) as { GET: Handler };
  const needs = (await import("@/app/api/v1/mobile/needs-you/route")) as { GET: Handler };
  const config = (await import("@/app/api/v1/mobile/config/route")) as { GET: Handler };
  const auth = (token: string) => ({ authorization: `Bearer ${token}` });
  const json = async (res: Response): Promise<Json> => (await res.json()) as Json;
  const getHome = async (token: string) => {
    const res = await home.GET(new Request(`${BASE}/mobile/home`, { headers: auth(token) }));
    return { status: res.status, headers: res.headers, body: await json(res) };
  };
  const getNeeds = async (token: string, q = "") => {
    const res = await needs.GET(new Request(`${BASE}/mobile/needs-you${q}`, { headers: auth(token) }));
    return { status: res.status, body: await json(res) };
  };

  const password = "Home-Owner-Pass-2026!";
  const shop = await AuthService.registerTenantWithOwner({ email: `owner_${randomSuffix()}@home.test`, password, name: "Rafi", workspaceName: `Rupkotha ${randomSuffix()}` });
  const other = await AuthService.registerTenantWithOwner({ email: `other_${randomSuffix()}@home.test`, password, name: "Other", workspaceName: `Other ${randomSuffix()}` });
  const T = shop.tenant.id;
  const ownerCtx: RequestContext = {
    requestId: "req_home", traceId: "trc_home",
    user: { id: shop.user.id, email: shop.user.email, name: shop.user.name, status: "ACTIVE" },
    tenant: { id: T, name: shop.tenant.name, slug: shop.tenant.slug, currency: "BDT", timezone: "Asia/Dhaka", language: "en", status: "ACTIVE" },
    role: "OWNER", permissions: Object.values(PERMISSIONS), timestamp: new Date().toISOString(),
  };
  const phone = async (email: string) => {
    resetRateLimitsForTesting();
    const s = await MobileSessionService.signIn(email, password, undefined, { name: "Phone", platform: "android" });
    assert.ok(!s.mfa_required);
    return s.tokens.access_token;
  };
  const addMember = async (role: RoleName) => {
    const email = `${role.toLowerCase()}_${randomSuffix()}@home.test`;
    const at = new Date().toISOString();
    const id = `usr_${randomSuffix()}`;
    db.createUser({ id, email, name: role, password_hash: await hashPassword(password), status: "ACTIVE", created_at: at, updated_at: at });
    db.createMembership({ id: `mem_${randomSuffix()}`, tenant_id: T, user_id: id, role, created_at: at, updated_at: at });
    return email;
  };
  const roleWithout = (...perms: string[]) => ASSIGNABLE_ROLES.find((r) => perms.every((p) => !RbacService.getPermissionsForRole(r).includes(p as never)));

  // Fixture: two orders today, one low-stock item, one handoff, one approval, one payment exception
  const product = await ProductService.createProduct(ownerCtx, { name: "Jamdani Saree", sku: `JMD-${randomSuffix()}`, base_price: 2500, status: "ACTIVE", initial_stock: 6 } as never);
  const variantId = db.getProductVariants(T, product.id)[0].id;
  for (const [first, phoneNo] of [["Sadia", "01711000001"], ["Mim", "01822000002"]]) {
    await OrderService.createOrder(ownerCtx, { customer: { first_name: first, last_name: "Test", phone: phoneNo }, delivery_address: { district: "Dhaka", address_line_1: "House 1" }, items: [{ variant_id: variantId, quantity: 1 }], payment_method: "COD" } as never);
  }
  const now = new Date();
  const iso = (ms: number) => new Date(now.getTime() + ms).toISOString();
  db.saveAgentHitlEscalation({
    id: `hitl_${randomSuffix()}`, tenant_id: T, conversation_id: `cnv_${randomSuffix()}`, trace_id: "trc", customer_phone_masked: "+88017****0001",
    priority: "HIGH", status: "PENDING_REVIEW", trigger_reason: "asked for a person", sla_due_at: iso(15 * 60_000), created_at: iso(-5 * 60_000), updated_at: iso(-5 * 60_000),
  } as never);
  db.insertApprovalRequest({
    id: `apr_${randomSuffix()}`, tenant_id: T, workflow_id: "wf", task_id: "tk", requested_by_agent: "PRICING", action: "PRICE_CHANGE", risk_level: "MEDIUM",
    target_entity_type: "INVENTORY", target_entity_id: variantId, entity_state_snapshot: {}, payload: {}, reason: "Slow sales", status: "PENDING",
    expires_at: iso(6 * 3_600_000), created_at: iso(-60_000),
  } as never);
  db.insertApprovalRequest({
    id: `apr_${randomSuffix()}`, tenant_id: T, workflow_id: "wf", task_id: "tk2", requested_by_agent: "PRICING", action: "PRICE_CHANGE", risk_level: "LOW",
    target_entity_type: "INVENTORY", target_entity_id: variantId, entity_state_snapshot: {}, payload: {}, reason: "old", status: "PENDING",
    expires_at: iso(-60_000), created_at: iso(-3_600_000),
  } as never);
  db.createPaymentException({ id: `pex_${randomSuffix()}`, tenant_id: T, payment_id: "pay_x", order_id: "ord_x", provider: "BKASH", amount: 1850, reason: "AMOUNT_MISMATCH", severity: "HIGH", status: "OPEN", created_at: iso(-30 * 60_000) } as never);

  const ownerToken = await phone(shop.user.email);

  // ---------------------------------------------------------------------------
  console.log(`${BOLD}Home${RESET}`);

  await runTest("the owner's Home has every section, and its numbers are the Owner Assistant's numbers", async () => {
    const { status, headers, body } = await getHome(ownerToken);
    assert.strictEqual(status, 200);
    assert.strictEqual(headers.get("cache-control"), "private, no-store");
    const d = body.data;
    const pr = { tenantId: T, tenantName: shop.tenant.name, timezone: "Asia/Dhaka", userId: shop.user.id, permissions: Object.values(PERMISSIONS) };
    const sales = (await runOwnerTool(pr, "get_sales_summary", { period: "today" })).result;
    assert.strictEqual(d.sales.available, true);
    assert.strictEqual(d.sales.revenue_bdt, sales.revenue_bdt);
    assert.strictEqual(d.sales.orders, 2);
    assert.strictEqual(d.sales.hourly_revenue_bdt.length, 24);
    assert.strictEqual(d.sales.hourly_revenue_bdt.reduce((a: number, b: number) => a + b, 0), d.sales.revenue_bdt, "the sparkline adds up to the total");
    assert.strictEqual(d.pending_orders.available, true);
    assert.ok(d.pending_orders.count >= 0);
    const low = (await runOwnerTool(pr, "get_low_stock", { limit: 1 })).result;
    assert.strictEqual(d.low_stock.items, low.low_stock_items);
    const cod = (await runOwnerTool(pr, "get_cod_outstanding", {})).result;
    assert.strictEqual(d.unpaid_cod.unreconciled_cod_bdt, cod.unreconciled_cod_bdt);
    assert.strictEqual(d.open_chats.waiting_for_review, 1);
    assert.strictEqual(d.needs_you.total, 3, "handoff + live approval + payment (the expired approval is left out)");
    assert.strictEqual(d.needs_you.items.length, 3);
    assert.strictEqual(typeof d.unread_alerts, "number");
  });

  await runTest("a role without a section's permission gets { available: false, reason: permission } for it", async () => {
    const role = roleWithout(PERMISSIONS.ANALYTICS_READ, PERMISSIONS.PAYMENTS_READ);
    assert.ok(role, "some role sees neither sales nor payments");
    const token = await phone(await addMember(role!));
    const d = (await getHome(token)).body.data;
    assert.deepStrictEqual(d.sales, { available: false, reason: "permission" });
    assert.deepStrictEqual(d.unpaid_cod, { available: false, reason: "permission" });
    assert.ok(!JSON.stringify(d).includes("revenue"), "no revenue anywhere in the answer");
  });

  await runTest("another workspace sees only its own empty numbers", async () => {
    const token = await phone(other.user.email);
    const d = (await getHome(token)).body.data;
    assert.strictEqual(d.sales.orders, 0);
    assert.strictEqual(d.needs_you.total, 0);
    assert.strictEqual(d.open_chats.waiting_for_review, 0);
  });

  await runTest("Home and Needs-you write nothing", async () => {
    const before = JSON.stringify({ a: db.getApprovalRequests(T), e: db.getAgentHitlEscalations(T), p: db.getPaymentExceptions(T), m: db.findAlertReadMarker(T, shop.user.id) ?? null });
    await getHome(ownerToken);
    await getNeeds(ownerToken);
    const after = JSON.stringify({ a: db.getApprovalRequests(T), e: db.getAgentHitlEscalations(T), p: db.getPaymentExceptions(T), m: db.findAlertReadMarker(T, shop.user.id) ?? null });
    assert.strictEqual(after, before);
  });

  // ---------------------------------------------------------------------------
  console.log(`\n${BOLD}Needs you${RESET}`);

  await runTest("items come most urgent first, with deep links and what the owner may do", async () => {
    const { status, body } = await getNeeds(ownerToken);
    assert.strictEqual(status, 200);
    const items = body.data.items as Json[];
    assert.deepStrictEqual(items.map((i) => i.type), ["handoff", "ai_approval", "payment_exception"]);
    const [handoff, approval, payment] = items;
    assert.strictEqual(handoff.deep_link.screen, "chat");
    assert.deepStrictEqual(handoff.allowed_actions, ["reply"]);
    assert.ok(!JSON.stringify(handoff).includes("0001"), "no customer phone, masked or not");
    const keys = ["allowed_actions", "created_at", "deep_link", "detail", "due_at", "id", "step_up_actions", "title", "type", "web_only"];
    for (const i of items) assert.deepStrictEqual(Object.keys(i).sort(), keys, "nothing else: no reason, payload, trigger or phone");
    assert.deepStrictEqual(approval.step_up_actions, ["approve"], "approving needs a fresh code, rejecting doesn't");
    assert.deepStrictEqual(approval.allowed_actions, ["approve", "reject"]);
    assert.strictEqual(payment.web_only, true);
    assert.deepStrictEqual(payment.allowed_actions, []);
    assert.strictEqual(payment.title, "Payment amount doesn't match");
  });

  await runTest("a role sees only the items it may see, and no actions it can't take", async () => {
    const role = roleWithout(PERMISSIONS.AI_READ, PERMISSIONS.FINANCE_READ);
    const token = await phone(await addMember(role!));
    const items = (await getNeeds(token)).body.data.items as Json[];
    assert.ok(items.every((i) => i.type === "handoff"));
    const viewer = ASSIGNABLE_ROLES.find((r) => {
      const p = RbacService.getPermissionsForRole(r);
      return p.includes(PERMISSIONS.AI_READ) && !p.includes(PERMISSIONS.AI_MANAGE);
    });
    if (viewer) {
      const vt = await phone(await addMember(viewer));
      const approval = ((await getNeeds(vt)).body.data.items as Json[]).find((i) => i.type === "ai_approval");
      assert.deepStrictEqual(approval?.allowed_actions, []);
    }
  });

  await runTest("handoffs need support.read as the hand-off queue does; payments need finance.read", async () => {
    const noSupport = ASSIGNABLE_ROLES.find((r) => {
      const p = RbacService.getPermissionsForRole(r);
      return p.includes(PERMISSIONS.SOCIAL_CONVERSATION_READ) && !p.includes(PERMISSIONS.SUPPORT_READ);
    });
    if (noSupport) {
      const items = (await getNeeds(await phone(await addMember(noSupport)))).body.data.items as Json[];
      assert.ok(!items.some((i) => i.type === "handoff"), noSupport);
    }
    const noFinance = roleWithout(PERMISSIONS.FINANCE_READ)!;
    const token = await phone(await addMember(noFinance));
    assert.ok(!((await getNeeds(token)).body.data.items as Json[]).some((i) => i.type === "payment_exception"));
    assert.ok(!JSON.stringify((await getHome(token)).body.data.needs_you).includes("৳"));
  });

  await runTest("a detected payment timeout keeps one id and its payment's time across refreshes, and nothing is stored", async () => {
    const created = new Date(Date.now() - 3 * 3_600_000).toISOString();
    const payId = `pay_${randomSuffix()}`;
    db.createPayment({ id: payId, tenant_id: T, order_id: "ord_timeout", provider: "BKASH", amount: 990, status: "PENDING", created_at: created, updated_at: created } as never);
    const before = db.getPaymentExceptions(T).length;
    const first = ((await getNeeds(ownerToken)).body.data.items as Json[]).find((i) => i.id === `timeout_${payId}`);
    const second = ((await getNeeds(ownerToken)).body.data.items as Json[]).find((i) => i.id === `timeout_${payId}`);
    assert.ok(first && second, "listed with a stable id");
    assert.strictEqual(first!.created_at, created);
    assert.strictEqual(db.getPaymentExceptions(T).length, before, "GET stores nothing");
  });

  await runTest("one malformed record leaves Home working, with Needs-you unavailable or tolerant", async () => {
    db.saveAgentHitlEscalation({
      id: `hitl_${randomSuffix()}`, tenant_id: T, conversation_id: `cnv_${randomSuffix()}`, trace_id: "trc", customer_phone_masked: "x",
      status: "PENDING_REVIEW", trigger_reason: "x", sla_due_at: new Date().toISOString(), created_at: new Date().toISOString(), updated_at: new Date().toISOString(),
    } as never);
    const { status, body } = await getHome(ownerToken);
    assert.strictEqual(status, 200);
    assert.ok(body.data.sales.available);
  });

  await runTest("limit caps the list, total still counts everything; bad queries are refused", async () => {
    const d = (await getNeeds(ownerToken, "?limit=1")).body.data;
    assert.strictEqual(d.items.length, 1);
    assert.ok(d.total >= 3);
    assert.strictEqual((await getNeeds(ownerToken, "?limit=500")).status, 400);
    assert.strictEqual((await getNeeds(ownerToken, "?tenant_id=x")).status, 400);
  });

  await runTest("no token: 401 on Home and Needs-you", async () => {
    assert.strictEqual((await home.GET(new Request(`${BASE}/mobile/home`))).status, 401);
    assert.strictEqual((await needs.GET(new Request(`${BASE}/mobile/needs-you`))).status, 401);
  });

  // ---------------------------------------------------------------------------
  console.log(`\n${BOLD}Config${RESET}`);

  await runTest("config is public, has no shop data, and ignores a malformed version setting", async () => {
    const saved = [process.env.MOBILE_MIN_APP_VERSION, process.env.MOBILE_LATEST_APP_VERSION];
    try {
      process.env.MOBILE_MIN_APP_VERSION = "1.2.0";
      process.env.MOBILE_LATEST_APP_VERSION = "not a version";
      const res = await config.GET(new Request(`${BASE}/mobile/config`, { headers: auth(ownerToken) }));
      assert.strictEqual(res.status, 200);
      const d = (await json(res)).data;
      assert.deepStrictEqual(Object.keys(d).sort(), ["api_version", "latest_app_version", "min_app_version", "push_available"], "a signed-in caller gets no more");
      assert.strictEqual(d.min_app_version, "1.2.0");
      assert.strictEqual(d.latest_app_version, "1.2.0");
      process.env.MOBILE_LATEST_APP_VERSION = "1.1.9";
      const lower = (await json(await config.GET(new Request(`${BASE}/mobile/config`)))).data;
      assert.strictEqual(lower.latest_app_version, "1.2.0", "latest is never below the minimum");
    } finally {
      if (saved[0] === undefined) delete process.env.MOBILE_MIN_APP_VERSION;
      else process.env.MOBILE_MIN_APP_VERSION = saved[0];
      if (saved[1] === undefined) delete process.env.MOBILE_LATEST_APP_VERSION;
      else process.env.MOBILE_LATEST_APP_VERSION = saved[1];
    }
  });

  console.log(`\n  Tests Passed: ${passed} | Tests Failed: ${failed}\n`);
  if (failed > 0) process.exit(1);
}

main().catch((err) => {
  console.error("Fatal mobile home test error:", err);
  process.exit(1);
});
