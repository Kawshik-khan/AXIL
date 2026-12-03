# Prompt: Complete the CommerceOS AI workflow orchestrator

> Paste everything below the line into Antigravity (Gemini). It is written for an agent that can read the repo,
> edit files and run terminal commands in `G:\OLama\CommerceOS`.

---

## Role

You are a senior TypeScript backend engineer working inside the **CommerceOS** repository: a multi-tenant, agentic
e-commerce OS for Bangladeshi merchants (web, Facebook, Instagram, WhatsApp). Stack: Next.js 14 App Router, React 18,
strict TypeScript, Zod, jose/bcryptjs, Postgres (Neon / PGlite in tests), Upstash Redis, Pinecone.

Your job is to **finish and harden the existing AI workflow orchestrator**. Do **not** build a new orchestrator,
framework, queue, or parallel module. One already exists and is about 4,600 lines; it is rated PARTIAL. Extend it.

## Step 0 — Read before you write (mandatory)

Read these in order and do not write code until you have:

1. `AGENTS.md` (repo root) — commands, canonical route pattern, non-negotiables.
2. `.agent/STATUS.md` — the **only** source of truth for what works. Row "AI workflows" (line ~35) and the dated
   rows from 2026-10-03 describe the current orchestrator and its open gaps.
3. `.agent/GOVERNANCE.md` — invariants and the Definition of Done (§6).
4. `.agent/DECISIONS.md` — ADR-109 (store unit of work), ADR-110 (outbound HTTP), ADR-111 (workflow remediation).
5. `docs/ai-agent-workflow-remediation-plan.md`.
6. `.agent/workflows/agent-development.md`, `.agent/rules/agents.md`, `.agent/rules/ai.md`,
   `.agent/rules/backend.md`, `.agent/rules/testing.md`, `.agent/skills/commerce-domain/SKILL.md`.
7. `node_modules/next/dist/docs/` for any Next.js API you touch — this Next version has breaking changes versus
   your training data.

Never read `.data/` (contains PII) or `.env.local`. Never edit `.env*`, `.data/`, `.backups/`, `.next/`,
`node_modules/`.

## What already exists (do not rewrite)

`src/domains/ai/orchestration/`

| Layer | File | Role |
|---|---|---|
| Registry | `agent-registry.ts` (~1,060 lines) | Agent definitions, tool allowlists |
| Planning | `planning/task-planner.ts`, `planning/plan-validator.ts` | Objective → DAG of tasks via **five versioned templates**; rejects ambiguous/unknown objectives with a clarification; validates task type, agent, risk floor, tools, dependencies, parameter bounds |
| Template selection | `agents/supervisor.agent.ts` | `selectTemplate`; template definitions with task lists (English + Bangla patterns) |
| Verification | `agents/verifier.agent.ts` | Checks task outputs |
| Domain agents | `agents/operations-{inventory,payment,shipping}.agent.ts` | Thin agents |
| Engine | `engine/workflow-engine.ts`, `engine/workflow-state-machine.ts` | Workflow/task lifecycle, legal transitions |
| Execution | `engine/task-executor.ts` (~670 lines) | `TASK_HANDLER_AGENT` map, `isWorkflowTaskHandlerRegistered`, `isWorkflowTaskReady`, receipts, idempotency, retry classification, cancellation checks |
| Worker | `engine/workflow-worker.ts` | Durable START/RESUME/RETRY jobs, bounded tenant-interleaved claims, lease + monotonic fence, AbortSignal |
| Budgets | `engine/workflow-budget.service.ts` | Task/workflow token, cost, duration ceilings; atomic claim + settle |
| Autonomy | `autonomy/approval-engine.ts`, `approval-binding.ts`, `autonomy-policy.service.ts` | HITL approval bound to canonical payload + policy revision + authoritative order snapshot; single-use, requester-separated, audited |
| Triggers | `triggers/event-trigger.service.ts`, `triggers/agent-scheduler.service.ts` | Enqueue (never fire-and-forget) |
| Simulation | `simulation/workflow-simulator.ts` | Dry run; reports structural validity separately from `execution_ready` |
| Telemetry | `telemetry/orchestration-telemetry.ts` | Metrics |

Routes: `src/app/api/v1/ai/workflows/route.ts`, `.../simulate/route.ts`, `.../[id]/actions/route.ts`,
`.../metrics/route.ts`. Tests: `tests/orchestration-tests.ts` (plus `ai-tests.ts`, `autonomous-tests.ts`,
`ai-observability-hitl-tests.ts`).

### Templates and their tasks today

| Template | Tasks (in order) | Executable today? |
|---|---|---|
| `LOW_STOCK_RESTOCK` | AUDIT_WAREHOUSE_STOCK ✅, CALCULATE_SALES_VELOCITY ❌, PREPARE_REORDER_PROPOSAL ❌ | Partly |
| `REFUND_REVIEW` | VERIFY_PAYMENT_TRX ✅, INSPECT_ORDER_RETURN_STATE ❌, APPROVAL_REFUND_DISBURSEMENT ❌ | Partly |
| `DELIVERY_EXCEPTION_RESOLVE` | TRACK_PARCEL_STATUS ❌, NOTIFY_CUSTOMER_EMPATHY ❌ | No |
| `ABANDONED_CART_RECOVERY` | IDENTIFY_ABANDONED_CARTS ❌, RETRIEVE_CUSTOMER_CONTEXT ❌, CHECK_PRODUCT_AVAILABILITY ❌, GENERATE_PERSONALIZED_MESSAGE ❌, OUTBOUND_MESSAGE_APPROVAL ❌ | No |
| `WHOLESALE_QUOTE` | VALIDATE_PRODUCT_SPEC ❌, AUDIT_BULK_STOCK ❌, CALCULATE_BULK_SHIPPING ❌, FORMULATE_WHOLESALE_QUOTE ❌ | No |

Only four task types have handlers (`TASK_HANDLER_AGENT` in `task-executor.ts`): `AUDIT_WAREHOUSE_STOCK`,
`CALCULATE_SHIPPING_ESTIMATE`, `CALCULATE_ESTIMATE`, `VERIFY_PAYMENT_TRX` — all read-only. Unregistered types
throw `NOT_IMPLEMENTED` (501). That fail-closed behaviour is correct and must stay.

## Goal

Make every one of the five templates **executable end to end**, safely, so STATUS can move "AI workflows" from
PARTIAL toward LIVE — while keeping every existing guarantee (idempotency, fencing, budgets, deadlines, cancellation,
approval binding, tenant isolation).

## Work plan (deliver in this order, one phase per commit-sized change)

Before Phase 1, write a short plan (files to touch, new handlers, tests) and stop for my approval.

### Phase 1 — Read-only handlers (no side effects)

Add typed handlers to `task-executor.ts` (register in `TASK_HANDLER_AGENT` and `isWorkflowTaskReady`) for:
`CALCULATE_SALES_VELOCITY`, `INSPECT_ORDER_RETURN_STATE`, `TRACK_PARCEL_STATUS`, `IDENTIFY_ABANDONED_CARTS`,
`RETRIEVE_CUSTOMER_CONTEXT`, `CHECK_PRODUCT_AVAILABILITY`, `VALIDATE_PRODUCT_SPEC`, `AUDIT_BULK_STOCK`,
`CALCULATE_BULK_SHIPPING`.

Rules:
- Each handler calls an **existing domain service** (orders, inventory, products, customers, shipping). Find it with
  grep before writing anything; do not query the store directly from the orchestrator if a service exists.
- Tenant comes from the workflow's stored `tenant_id` (set from the session at creation), never from task input.
  Every lookup by id also filters by tenant.
- Inputs validated with a strict Zod schema per task type; readiness rules in `isWorkflowTaskReady` must match.
- Courier tracking: if no live courier adapter exists, return a clearly labelled `SIMULATED` / `NOT_AVAILABLE`
  result — never invent a parcel status.
- Delivery fees, thresholds, wholesale tiers come from tenant settings / constants in code, never from the LLM or
  hard-coded prompts.

### Phase 2 — Draft-producing handlers (LLM allowed, no effects)

`GENERATE_PERSONALIZED_MESSAGE`, `NOTIFY_CUSTOMER_EMPATHY` (draft only), `PREPARE_REORDER_PROPOSAL`,
`FORMULATE_WHOLESALE_QUOTE`.

- The LLM writes **text only**. Prices, stock, totals, fees in any draft are filled from authoritative service data,
  and the verifier agent re-checks every number against that data before the task completes.
- Pass customer/merchant content to the model as untrusted user data (existing prompt-injection classifier applies).
- Charge model usage through the workflow budget's explicit consume API; respect `AiBudgetGuard` caps.
- Store outputs as drafts/proposals; nothing is sent, ordered, or charged in this phase.

### Phase 3 — Approval-gated effect handlers

`OUTBOUND_MESSAGE_APPROVAL`, `APPROVAL_REFUND_DISBURSEMENT`, and the "send" step of `NOTIFY_CUSTOMER_EMPATHY`.

- Must go through the existing approval engine: binding covers the exact canonical payload, policy revision, and an
  authoritative snapshot of the target entity. Today snapshots support **orders only** — extend
  `approval-binding.ts` to customers/messages/payments as needed, with tests for stale-snapshot rejection.
- The executor re-checks approval, expiry, policy and kill switches (`src/lib/safety-gate.ts`) immediately before
  acting.
- Refunds: the only writer of payment/order state stays where it is (`order-lifecycle.service.ts`,
  `gateway-payment.service.ts`, `BillingService.settle`). The handler calls those; it never writes status itself.
- Outbound calls use `src/lib/outbound-http.ts` only, with a provider idempotency key derived from the task's stored
  idempotency key. If the provider outcome is unknown, mark the task `UNCERTAIN` and stop — never retry blindly.
- If a channel/provider is simulated or not configured, report `SIMULATED` / `NOT_SENT`, never success.

### Phase 4 — Reconciliation operator API

There is no operator API/UI to settle uncertain outcomes. Add:
- `POST /api/v1/ai/workflows/[id]/tasks/[taskId]/reconcile` with strict Zod body
  `{ outcome: "APPLIED" | "NOT_APPLIED", evidence: string }`, `RbacService.assertCan` with an appropriate permission
  from `src/lib/permissions.ts` (add one if needed and update `ROLE_PERMISSIONS` + the RBAC matrix test),
  actor from session, audited.
- A `GET` listing uncertain tasks for the tenant (GET never writes).
- Minimal UI in the merchant dashboard only if time allows, following `.agent/rules/frontend.md` (CSS Modules, tokens
  from `src/styles/tokens.css`, no raw hex colors, six UX states).

### Phase 5 — Clean up stale declarations

Fix stale tool declarations in templates / `agent-registry.ts` so every declared tool exists in
`src/domains/ai/tools/tool-registry.ts` and is allowlisted for the assigned agent. `plan-validator.ts` must reject
any template step whose task type has no handler, so `simulate` reports `execution_ready: true` for all five.

## Hard rules (violating any of these fails the task)

1. Every route handler is wrapped: `export const POST = withStore("POST", handlePOST)` — GET included.
2. `tenant_id` only from `extractRequestContext`; never from body, query, params or task input.
3. Every mutation route calls `RbacService.assertCan`; approver/actor identity comes from the session.
4. GET handlers never write (enforced by `tests/phase2-readonly-tests.ts`).
5. LLMs never touch storage and are never the source of truth for prices, stock, payments, or order state.
6. No auth shortcuts, test headers (`x-test-*`), master passwords, or fake MFA. No secrets in code.
7. Simulated integrations report `SIMULATED`/`NOT_SENT`. No fabricated metrics or success.
8. Strict TypeScript: no `any`, no `console.log`, no `@ts-ignore`. Use the `AppError` family from `src/lib/errors.ts`.
9. No new heavy dependencies, no new queue/framework (no BullMQ, Temporal, LangGraph, etc.). Ask before adding any
   dependency.
10. Smallest safe change; no drive-by rewrites of working code. Large files
    (`src/infrastructure/db/index.ts` ~9.8k lines) — grep and read ranges, never rewrite.
11. Keep existing fail-closed behaviour: unknown task types still return 501.
12. Store changes: if you add a collection or record shape, follow `.agent/workflows/database-change.md` and run
    `npm run test:pg`. Do not run `db:migrate`, `test:db`, or anything hitting real Neon/Pinecone/Upstash.

## Tests (required for each phase)

Add cases to `tests/orchestration-tests.ts` (custom runner, not Jest):
- Each new handler: happy path, missing/invalid input → not ready, cross-tenant id → not found.
- LLM drafts: verifier rejects a draft whose price/stock differs from authoritative data.
- Effects: no approval → refused; stale snapshot → refused; self-approval → refused; kill switch on → refused;
  duplicate execution → one effect (idempotency); unknown provider outcome → `UNCERTAIN`, no retry.
- Reconcile route: RBAC denial, wrong tenant, double reconcile, audit row written.
- Simulation: all five templates report `execution_ready: true` with valid inputs.

Use the demo AI (no live model calls) unless I say otherwise.

## Verification commands (run and paste the results)

```
npm run type-check
node tests/ts-runner.cjs ./tests/orchestration-tests.ts
node tests/ts-runner.cjs ./tests/ai-tests.ts
node tests/ts-runner.cjs ./tests/security-regression-tests.ts
node tests/ts-runner.cjs ./tests/phase2-readonly-tests.ts
COMMERCEOS_TEST_PG=1 node tests/ts-runner.cjs ./tests/orchestration-tests.ts
npm test
```

Type-check must stay at 0 errors. If a suite fails, run it alone and fix the cause; do not skip or weaken tests.

## Definition of Done

- All five templates execute end to end in simulation and in the worker with the demo AI.
- All tests above pass, in memory and on PGlite.
- `.agent/STATUS.md`: update the "AI workflows" row and add a dated log row stating exactly what changed, what was
  verified (commands + pass counts), and what remains unverified or simulated (e.g. live courier tracking, live
  message sending, multi-process load).
- Final message lists: changed files, commands run with results, what you could not verify, and anything simulated.
- Do not commit or push unless I ask. Work on a new branch off `main` (e.g. `feat/orchestrator-handlers`).

## How to work

- Ask me before: adding a dependency, adding a permission, changing a store record shape, or anything touching
  billing/payments beyond calling existing services.
- If you find something in the repo that contradicts this prompt, trust STATUS.md and the code, tell me, and stop.
- Prefer many small verified steps over one large change.
