# Gemini implementation prompt — Subscription paywall, platform payment methods, and the Setup guide

> Paste everything below the line into Gemini (with repo access). It is written against the code as of 2026-11-19
> on branch `main`. Every file path and function name below exists today; verify before editing.

---

## Role and ground rules

You are a principal full-stack engineer working in **CommerceOS** (Next.js App Router, React 18, TypeScript strict,
Zod, custom JSON/Postgres store). Before writing any code, read: `AGENTS.md`, `.agent/GOVERNANCE.md` (§2 invariants,
§6 Definition of Done), `.agent/STATUS.md`, `.agent/rules/security.md`, `.agent/rules/tenant-isolation.md`,
`.agent/rules/platform-billing.md`, `.agent/rules/frontend.md`, `.agent/rules/ux.md`, and ADR-123 (subscription billing).

Non-negotiables you must keep (tests enforce several):
- `tenant_id` comes only from the session (`extractRequestContext`); never from body/query/params.
- Every mutation route calls `RbacService.assertCan`; every handler is wrapped in `withStore(...)`.
- **GET handlers never write** (`tests/phase2-readonly-tests.ts`). Return computed state; don't persist it on read.
- `BillingService.settle` stays the **only** writer of a paid subscription; `GatewayPaymentService` stays the only
  place a gateway callback becomes PAID. Do not add a second path.
- Simulated/unconfigured integrations report `NOT_CONFIGURED`/`SIMULATED`, never success.
- No secrets in code or `.env.example`. Credentials stored in the DB are encrypted with `encryptCredential`
  (`src/lib/security.ts`). No `any`, no `console.log`, no raw hex colors in TSX (use `src/styles/tokens.css`).
- Smallest safe change. No new dependencies. Don't rewrite unrelated code.
- The **server** is the access control. Client redirects are UX only.

Work in phases; finish, test and commit each phase before starting the next.

---

## Problem 1 — "No payment method is set up on this CommerceOS installation"

**Symptom:** `src/components/payments/InvoicePayCard.tsx:133` renders that message, so a merchant can never pay a
subscription invoice.

**Root cause:** the platform's own payment methods are read **only from environment variables**
(`src/domains/payments/gateways/gateway-accounts.ts`):
- `platformGateways()` → empty unless `PLATFORM_SSLCOMMERZ_STORE_ID/STORE_PASSWORD` or all four `PLATFORM_BKASH_*` are set.
- `platformManualAccounts()` → all `null` unless `PLATFORM_BILLING_BKASH_NUMBER`, `PLATFORM_BILLING_NAGAD_NUMBER`,
  `PLATFORM_BILLING_BANK_DETAILS` are set.
None are set on this installation, and an operator has no UI to set them.

**Implement:**
1. **Platform-managed payment methods (super-admin).** Add a "Subscription payment methods" section to the super-admin
   console (`src/app/super-admin/(console)/…`) backed by `src/app/api/v1/platform/billing/payment-methods/route.ts`:
   - GET: returns, per method, `{ configured, source: "DATABASE" | "ENV" | null, mode: "SANDBOX" | "LIVE" }` and the
     manual numbers/bank details (manual details are not secret). **Never** return gateway secrets — only masked hints.
   - PUT: platform-RBAC-checked (`PlatformAuthorizationService`, follow `.agent/workflows/create-platform-feature.md`),
     step-up MFA for changing gateway credentials, strict Zod body, platform audit log with before/after (secrets redacted).
   - Store manual accounts in platform settings (`PlatformSettingsService`); store gateway credentials encrypted.
   - Change `platformCredentials()` and `platformManualAccounts()` to read **DB first, env as fallback**, keeping their
     signatures so `BillingService.getOverview` and `GatewayPaymentService` need no changes.
   - Validate a bKash/Nagad number as a BD mobile (`01[3-9]\d{8}`).
2. **Make it visible to operators.** Add a readiness check (where platform health/readiness is computed) that reports
   `billing_payment_methods: NOT_CONFIGURED` when `platformGateways().length === 0` and every manual account is null,
   and show a red banner on the super-admin dashboard linking to the new section.
3. **Merchant-facing copy.** Replace the dead-end message in `InvoicePayCard` with a clear state: "Online payment isn't
   available yet. Our team has been notified — contact support." plus a support link. No fake "Pay" button.
4. **Ops (document, don't commit secrets):** list the env vars in `docs/render-runbook.md` and in `render.yaml` as
   `sync: false` entries. Sandbox payments only settle subscriptions when `PAYMENTS_SANDBOX_SETTLES=1` and never in
   production (`sandboxSettles("PLATFORM")`) — keep that rule.

---

## Problems 2 & 5 — Dashboard is usable without paying; after setup, access must require a successful payment

**Root cause:** nothing gates workspace access on subscription state. `src/app/(dashboard)/layout.tsx` only checks that
`/api/v1/auth/session` returns 200; `extractRequestContext` (`src/lib/api-response.ts`) checks identity, not billing.
Onboarding (`src/components/onboarding/OnboardingFlow.tsx:158`) can finish with `choose_free_plan: true`, and an
ISSUED (unpaid) invoice changes nothing.

**Target behaviour (state machine):**

| State | When | Merchant can use |
|---|---|---|
| `SETUP_REQUIRED` | self-registered workspace, `settings.onboarding.completed_at` is null | `/onboarding` only |
| `PAYMENT_REQUIRED` | setup done, no subscription that grants access | the activation/pay page only |
| `PAYMENT_PENDING` | an invoice is `PENDING_VERIFICATION` (manual transfer awaiting operator) | "We're checking your payment" page only |
| `ACTIVE` | subscription `ACTIVE`, or `TRIAL` within its window **and** `billing.self_serve_trial` is on | everything |
| `GRACE` | `PAST_DUE` / trial ended but within `billing.past_due_grace_days` | everything + persistent "Pay now" banner |
| `LOCKED` | grace over, `CANCELLED`, `EXPIRED` | billing page only (data kept, nothing deleted) |

**Implement:**
1. **One resolver.** Create `src/domains/billing/workspace-access.service.ts` exporting
   `resolveWorkspaceAccess(tenantId, now?)` → `{ state, reason, next_path, invoice_id? }`. Reuse the existing grace logic
   in `PlatformEntitlementService` (`platform-entitlement.service.ts` ~L92–118) by extracting it into a shared pure
   function — do **not** duplicate the date math. Pure and read-only.
2. **Paid plan required.** Add platform setting `billing.require_paid_subscription` (default `true`). When on:
   remove the "Stay on Free" choice from `PlanStep.tsx` / `OnboardingFlow.tsx`, and make `OnboardingService.update`
   reject `choose_free_plan` with a 409. The last onboarding step creates the invoice and sends the owner to pay.
3. **Server enforcement.** Add `assertWorkspaceAccess(context, pathname)` called inside `extractRequestContext` (one
   place, so no route can forget it). Allow-list when not `ACTIVE`/`GRACE`:
   `/api/v1/auth/**`, `/api/v1/onboarding`, `/api/v1/billing/**`, the platform-invoice gateway callback/return routes
   under `/api/v1/payments/gateway/**`, and logout. Everything else returns **HTTP 402** with
   `{ code: "WORKSPACE_PAYMENT_REQUIRED" | "WORKSPACE_SETUP_REQUIRED" | "WORKSPACE_PAYMENT_PENDING" | "WORKSPACE_LOCKED", next_path }`
   via a new `AppError` subclass in `src/lib/errors.ts`.
   Bypass: platform operators and read-only support impersonation (`src/lib/impersonation.ts`).
   Inbound channel webhooks (Facebook/Instagram/WhatsApp) must still be **accepted and stored** (never drop customer
   messages); only gate the AI auto-reply/outbound sends when `LOCKED` — reuse `assertNotKilled`/entitlement checks.
4. **Who is gated.** Workspaces created by self-registration (they have `settings.onboarding`) and any workspace whose
   paid subscription lapses. Pre-existing workspaces with a valid subscription are unaffected. Seeded demo tenants and
   `DEV_AUTH_BYPASS` keep working in development. Write this rule down in the ADR.
5. **Client UX.** Add `access` to the `/api/v1/auth/session` payload. In `src/app/(dashboard)/layout.tsx`, after the
   session loads, `router.replace(access.next_path)` when the state isn't `ACTIVE`/`GRACE` — before rendering the shell,
   so the dashboard never flashes. Add a global fetch handler: any 402 with those codes redirects to `next_path`.
6. **Activation page** (outside the dashboard shell, e.g. `src/app/activate/page.tsx`): plan summary, amount in BDT,
   available methods from `BillingService.getOverview().payment_options`, reuse `InvoicePayCard`. States: loading,
   choose method, redirecting to gateway, returned-from-gateway (poll invoice status every 3s for up to 60s, then show
   "still confirming — we'll email you"), `PENDING_VERIFICATION`, failed/cancelled (retry), success → `router.replace("/")`.
   Access flips to `ACTIVE` the moment `BillingService.settle` marks the invoice PAID — no extra write.
7. **GRACE banner** in `PlatformNotices`: days left + "Pay now" → activation page.

---

## Problem 4 — Hiding the Setup guide hides it forever; it should only disappear for good when setup is finished

**Root cause:** `LaunchChecklist.tsx` "Hide" sends `PATCH /api/v1/onboarding { dismiss_checklist: true }`;
`OnboardingService.update` sets `checklist_dismissed_at`, and `getStatus` computes
`show_checklist = completed_at && !checklist_dismissed_at && doneCount < total`. There is no way to bring it back and
no nav entry for it.

**Implement:**
1. Rename the intent: "Hide" **collapses** the card; it never removes it. Add `checklist_collapsed: boolean` to
   `OnboardingUpdateSchema` (accept `true`/`false`), store `checklist_collapsed_at | null`. Treat existing
   `checklist_dismissed_at` values as collapsed (read-time compatibility, no migration, GET stays read-only).
2. `getStatus` returns `setup_guide: { visible, collapsed, required_done, required_total, finished }`:
   - **Required** items: `shop`, `delivery`, `payments`, `product`, `channel`, `plan` (plan = paid/ACTIVE subscription,
     not "free chosen"). `first_order` is optional — the owner cannot force it, so it never blocks removal.
   - `finished = required_done === required_total`. When finished, `visible = false` permanently — computed from real
     data, so no write is needed on GET.
3. UI:
   - Collapsed state renders a slim bar on the dashboard: "Setup guide · 4 of 6 done · Show".
   - Add a **"Setup guide"** entry with a progress badge to `FloatingNav` and `CommandPalette`, shown only while
     `!finished`; clicking it expands the card (PATCH `checklist_collapsed: false`) and scrolls to it.
   - When the last required item completes, show a one-time success toast, then the card, bar and nav entry are gone.
4. `/onboarding` stays reachable while `!finished` and redirects to `/` after.

---

## Tests (add to `tests/`, wire into `npm test`)

- `workspace-access-tests.ts`: every state in the table, including grace boundaries, trial flag on/off,
  `PENDING_VERIFICATION`, impersonation/operator bypass, and that a 402 is returned for a gated route and **not** for each
  allow-listed route. Tenant A's paid subscription never unlocks tenant B.
- Extend the RBAC matrix and `security-regression-tests.ts` for the new platform route (non-operator → 403; secrets never
  in GET responses; audit row written with secrets redacted).
- Onboarding: collapse/expand round-trip; legacy `checklist_dismissed_at` reads as collapsed; guide disappears only when
  all required items are done; `choose_free_plan` → 409 when the setting is on.
- `gateway-accounts`: DB beats env; env fallback still works; empty → `NOT_CONFIGURED`.
- `phase2-readonly-tests.ts` must still pass (no GET writes).

## Done means

Run and report the actual output of: `npm run type-check` (0 errors), `npm test`, `npm run test:pg`, and
`BASE_URL=http://localhost:3000 node scripts/smoke-security.mjs` against a server without `DEV_AUTH_BYPASS`.
Manually walk: register → setup → pay (sandbox with `PAYMENTS_SANDBOX_SETTLES=1`) → dashboard unlocks; manual bKash →
"checking your payment" until an operator verifies; hide guide → bring it back from the nav → finish all required
items → guide is gone. Write an ADR for the access gate, update `.agent/STATUS.md`, and list anything you could not
verify (e.g. live gateway credentials). Do not claim live payments work — only sandbox was exercised.
