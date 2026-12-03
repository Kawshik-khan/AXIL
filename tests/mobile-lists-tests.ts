/**
 * The phone's list screens (ADR-135): orders (bounded paging, light summary rows), low stock (same numbers as the
 * Owner Assistant), and the inbox queues the app uses, all with a mobile access token and the caller's permissions.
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
  console.log(`\n${BOLD}MOBILE LIST SCREENS (ADR-135)${RESET}\n`);
  db.clearAllForTesting();

  const orders = (await import("@/app/api/v1/orders/route")) as { GET: Handler };
  const lowStock = (await import("@/app/api/v1/mobile/low-stock/route")) as { GET: Handler };
  const conversations = (await import("@/app/api/v1/social/conversations/route")) as { GET: Handler };
  const auth = (token: string) => ({ authorization: `Bearer ${token}` });
  const json = async (res: Response): Promise<Json> => (await res.json()) as Json;
  const get = async (h: Handler, path: string, token: string) => {
    const res = await h.GET(new Request(`${BASE}/${path}`, { headers: auth(token) }));
    return { status: res.status, body: await json(res) };
  };

  const password = "Lists-Owner-Pass-2026!";
  const shop = await AuthService.registerTenantWithOwner({ email: `owner_${randomSuffix()}@lists.test`, password, name: "Rafi", workspaceName: `Lists ${randomSuffix()}` });
  const other = await AuthService.registerTenantWithOwner({ email: `other_${randomSuffix()}@lists.test`, password, name: "Other", workspaceName: `Other ${randomSuffix()}` });
  const T = shop.tenant.id;
  const ownerCtx: RequestContext = {
    requestId: "req_lists", traceId: "trc_lists",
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
    const email = `${role.toLowerCase()}_${randomSuffix()}@lists.test`;
    const at = new Date().toISOString();
    db.createUser({ id: `usr_${randomSuffix()}`, email, name: role, password_hash: await hashPassword(password), status: "ACTIVE", created_at: at, updated_at: at });
    db.createMembership({ id: `mem_${randomSuffix()}`, tenant_id: T, user_id: db.findUserByEmail(email)!.id, role, created_at: at, updated_at: at });
    return email;
  };
  const roleWithout = (p: string) => ASSIGNABLE_ROLES.find((r) => !RbacService.getPermissionsForRole(r).includes(p as never))!;

  // Fixture: 5 orders, one item low on stock
  const product = await ProductService.createProduct(ownerCtx, { name: "Jamdani Saree", sku: `JMD-${randomSuffix()}`, base_price: 2500, status: "ACTIVE", initial_stock: 9 } as never);
  const variantId = db.getProductVariants(T, product.id)[0].id;
  for (let i = 0; i < 5; i++) {
    await OrderService.createOrder(ownerCtx, {
      customer: { first_name: `Cust${i}`, last_name: "Test", phone: `0171100000${i}` },
      delivery_address: { district: "Dhaka", address_line_1: `House ${i}, Road 7` },
      items: [{ variant_id: variantId, quantity: 1 }],
      payment_method: "COD",
      notes: "secret note",
    } as never);
  }
  const owner = await phone(shop.user.email);

  // ---------------------------------------------------------------------------
  console.log(`${BOLD}Orders${RESET}`);

  await runTest("the summary view gives light rows without phone numbers, address lines, notes or items", async () => {
    const { status, body } = await get(orders, "orders?fields=summary&limit=10", owner);
    assert.strictEqual(status, 200);
    const rows = body.data as Json[];
    assert.strictEqual(rows.length, 5);
    assert.deepStrictEqual(Object.keys(rows[0]).sort(), ["created_at", "currency", "customer_name", "district", "fulfillment_status", "grand_total", "id", "order_number", "payment_method", "payment_status", "source", "status"]);
    const text = JSON.stringify(rows);
    for (const leak of ["0171100000", "Road 7", "secret note"]) assert.ok(!text.includes(leak), leak);
    assert.strictEqual(rows[0].district, "Dhaka");
  });

  await runTest("keyset paging walks every order once; the full view is unchanged", async () => {
    const first = (await get(orders, "orders?fields=summary&limit=2&cursor=", owner)).body;
    assert.strictEqual(first.data.length, 2);
    assert.ok(first.meta.next_cursor);
    const ids = new Set((first.data as Json[]).map((o) => o.id));
    let cursor: string | null = first.meta.next_cursor;
    while (cursor) {
      const page: Json = (await get(orders, `orders?fields=summary&limit=2&cursor=${encodeURIComponent(cursor)}`, owner)).body;
      for (const o of page.data as Json[]) ids.add(o.id);
      cursor = page.meta.next_cursor;
    }
    assert.strictEqual(ids.size, 5);
    for (const o of first.data as Json[]) assert.match(String(o.customer_name), /^Cust\d Test$/, "cursor pages carry the customer's name too");
    const full = (await get(orders, "orders?limit=1", owner)).body.data[0];
    assert.ok("shipping_address_snapshot" in full, "the web's full rows are as before");
  });

  await runTest("a page is at most 100 orders; nonsense paging is clamped, never read as the whole table", async () => {
    for (const q of ["limit=100000", "limit=abc", "limit=-1&offset=-5"]) {
      const r = await get(orders, `orders?${q}`, owner);
      assert.strictEqual(r.status, 200, q);
      assert.ok(r.body.data.length >= 1 && r.body.data.length <= 100, q);
    }
    assert.strictEqual((await get(orders, "orders?limit=-1", owner)).body.data.length, 1, "clamped to one");
    assert.strictEqual((await get(orders, "orders?fields=everything", owner)).status, 400);
    assert.strictEqual((await get(orders, `orders?search=${"x".repeat(500)}`, owner)).status, 200, "a long search is cut, not refused");
  });

  await runTest("another workspace sees none of these orders; a role without orders.read gets 403", async () => {
    assert.deepStrictEqual((await get(orders, "orders?fields=summary", await phone(other.user.email))).body.data, []);
    const token = await phone(await addMember(roleWithout(PERMISSIONS.ORDERS_READ)));
    assert.strictEqual((await get(orders, "orders?fields=summary", token)).status, 403);
  });

  // ---------------------------------------------------------------------------
  console.log(`\n${BOLD}Low stock${RESET}`);

  await runTest("low stock lists the same items and counts as the Owner Assistant, soonest first", async () => {
    // 9 in stock, 5 ordered: 4 left, at or below the default reorder point of 5
    const { status, body } = await get(lowStock, "mobile/low-stock?limit=5", owner);
    assert.strictEqual(status, 200);
    const pr = { tenantId: T, tenantName: shop.tenant.name, timezone: "Asia/Dhaka", userId: shop.user.id, permissions: Object.values(PERMISSIONS) };
    const tool = (await runOwnerTool(pr, "get_low_stock", { limit: 5 })).result as Json;
    assert.ok(body.data.low_stock_items >= 1, "the saree is low");
    assert.ok((body.data.items as Json[]).some((i) => i.variant_id === variantId));
    assert.strictEqual(body.data.low_stock_items, tool.low_stock_items);
    assert.deepStrictEqual((body.data.items as Json[]).map((i) => i.sku), (tool.items as Json[]).map((i) => i.sku));
    for (const i of body.data.items as Json[]) assert.ok(typeof i.variant_id === "string", "the app gets the variant id to open the item");
    assert.ok((tool.items as Json[]).every((i) => !("variant_id" in i)), "the model still gets no ids");
  });

  await runTest("low stock: another workspace sees none of these items; no token is 401", async () => {
    const theirs = (await get(lowStock, "mobile/low-stock", await phone(other.user.email))).body.data;
    assert.ok(!(theirs.items as Json[]).some((i) => i.variant_id === variantId));
    assert.strictEqual((await lowStock.GET(new Request(`${BASE}/mobile/low-stock`))).status, 401);
  });

  await runTest("low stock needs inventory.read; bad limits are refused", async () => {
    const token = await phone(await addMember(roleWithout(PERMISSIONS.INVENTORY_READ)));
    assert.strictEqual((await get(lowStock, "mobile/low-stock", token)).status, 403);
    assert.strictEqual((await get(lowStock, "mobile/low-stock?limit=500", owner)).status, 400);
    assert.strictEqual((await get(lowStock, "mobile/low-stock?tenant_id=x", owner)).status, 400);
  });

  // ---------------------------------------------------------------------------
  console.log(`\n${BOLD}Inbox${RESET}`);

  await runTest("the app's inbox tabs map to the inbox queues and work with a mobile token", async () => {
    for (const queue of ["NEEDS_PERSON", "AGENT", "DONE", "OPEN"]) {
      const { status, body } = await get(conversations, `social/conversations?view=inbox&queue=${queue}&limit=20`, owner);
      assert.strictEqual(status, 200, queue);
      assert.ok(Array.isArray(body.data), queue);
    }
    assert.strictEqual((await get(conversations, "social/conversations?view=inbox&queue=EVERYTHING", owner)).status, 400);
    const token = await phone(await addMember(roleWithout(PERMISSIONS.SOCIAL_CONVERSATION_READ)));
    assert.strictEqual((await get(conversations, "social/conversations?view=inbox&queue=NEEDS_PERSON", token)).status, 403);
  });

  console.log(`\n  Tests Passed: ${passed} | Tests Failed: ${failed}\n`);
  if (failed > 0) process.exit(1);
}

main().catch((err) => {
  console.error("Fatal mobile list test error:", err);
  process.exit(1);
});
