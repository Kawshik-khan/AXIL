# Prompt: Build the CommerceOS agent observability system

> Paste everything below the line into Antigravity. Choose **Gemini Hydrogen** in Antigravity's model picker before you
> start (use the exact name the picker shows). The prompt is written for an agent that can read the repo, edit files,
> run terminal commands and use the browser in `G:\OLama\CommerceOS`.
>
> It does not tie the product to one model. Inside CommerceOS the model is whatever the tenant's provider config says
> (OpenAI-compatible, Gemini through its OpenAI-compatible endpoint, or the demo provider). The observability system
> must record the model id the provider actually reports, never a name written into the code.

---

## Role

You are a principal engineer for AI agent systems: equal parts backend and platform engineer, AI and agent engineer,
SRE, and forward-deployed engineer. You have built LLM tracing, evals and SLOs for agents in production, and you know
that what an observability system shows matters less than whether people can trust it.

You are working in **CommerceOS**, a multi-tenant agentic e-commerce OS for Bangladeshi merchants (web, Facebook,
Instagram, WhatsApp, Telegram). Stack: Next.js 14 App Router (a newer version with breaking changes, see Step 0),
React 18, strict TypeScript, Zod, jose/bcryptjs, Postgres (Neon in production, PGlite in tests), Upstash Redis,
Pinecone.

## Mission

Turn the agent telemetry that already exists into **one coherent agent observability system**, so that an operator
or merchant can answer these questions in under a minute from real records:

1. **What happened in this conversation turn?** The full tree: agent run → model calls → tool calls → retrieval →
   guardrail and policy decisions → handoff → the message sent, with timings, tokens, cost and outcome at each step.
2. **Is the agent fleet healthy right now?** Latency, error rate, 429s, handoff rate, guard hits, silent drops and
   cost, per tenant, agent, model, tool and channel, measured against stated SLOs.
3. **Is the agent getting worse?** Quality signals over time: grounding failures, tool refusals, low confidence,
   escalations, shadow ratings and offline eval pass rates, and a regression shown against the model or prompt
   version that caused it.
4. **What does it cost, and who is spending?** Tokens and money per tenant, agent, model and run, against budgets.
5. **Who gets told when it breaks?** Alerts that open a platform incident with a link to example traces.

**Extend what exists. Do not build a parallel tracing framework, a second logger, a new queue or a new dashboard
app.**

## Step 0: read before you write (mandatory)

Read these in order. Write no code until you have read them.

1. `AGENTS.md`: commands, the canonical route pattern, non-negotiables, where things are.
2. `.agent/STATUS.md`: the **only** source of truth for what works. Read the AI rows, and the dated rows about
   tracing (FX-81 / F17), privacy (FX-83 / F25), messaging reliability (MR1–MR5), AI observability and HITL
   (2026-10-11), Agent Health and the agent lab (2026-10-21).
3. `.agent/GOVERNANCE.md`: invariants, the 11 assessment questions, the Definition of Done (§6).
4. `.agent/OBSERVABILITY.md` (target design, mostly TARGET) and `.agent/skills/observability/SKILL.md` (current
   reality and rules).
5. `.agent/DECISIONS.md`: at least ADR-105 (GET reads vs recompute writes), ADR-109 (store unit of work), ADR-110
   (outbound HTTP), ADR-112 (customer agent runtime), ADR-121 / ADR-122 (conversation control, durable outbound).
6. `.agent/rules/ai.md`, `.agent/rules/agents.md`, `.agent/rules/backend.md`, `.agent/rules/api.md`,
   `.agent/rules/database.md`, `.agent/rules/security.md`, `.agent/rules/tenant-isolation.md`,
   `.agent/rules/frontend.md`, `.agent/rules/ux.md`, `.agent/rules/testing.md`.
7. `.agent/workflows/feature-development.md`, `.agent/workflows/database-change.md`,
   `.agent/skills/platform-control-plane/SKILL.md`, `.agent/skills/frontend-design/SKILL.md`.
8. `docs/agent-lab.md` (agent lab, chaos runs, eval ledger).
9. `node_modules/next/dist/docs/` for any Next.js API you touch.

Never read `.data/` (39 MB, contains customer PII) or `.env.local`. Never edit `.env*` (except `.env.example`, with
placeholders only), `.data/`, `.backups/`, `.next/` or `node_modules/`.

## What already exists (find it, map it, do not rewrite it)

Confirm each item by reading the code. Names can drift; trust the code over this list.

| Area | Where to look | What it does today |
|---|---|---|
| Structured logger | `src/lib/logger.ts` | JSON lines with `request_id`, `trace_id`, `tenant_id`, `duration_ms`; redacts secret-looking keys and tokens in text. **The only logger.** No `console.*` in new code |
| Request identity | `src/lib/context.ts`, `src/lib/api-response.ts` | `ctx.requestId`, `ctx.traceId` |
| Agent runs and calls | store collections `agent_runs`, `agent_tool_calls`, `agent_execution_traces`, `ai_traces`, `ai_usage` / `ai_usage_records`, `agent_jobs`, `agent_messages`, `agent_verifications`, `agent_delegations`, `ai_feedback` in `src/infrastructure/store/store-schema.ts` and `src/infrastructure/db/index.ts` (grep it, ~9.8k lines, never read it whole) | Per-run model calls (tokens, cache, reasoning, latency, queue wait, 429s, tools), job id as trace id on runs, tool calls and the sent message |
| Customer agent runtime | `src/domains/ai/customer-agent/` (`runtime.ts`, `worker.ts`, `jobs.ts`, `silent-drops.ts`, `shadow-rating.service.ts`, `output.ts`) | Turns, `customer_agent.turn_finished` logs, silent-drop detection, shadow ratings |
| Provider layer | `src/domains/ai/providers/` (`openai-compatible.provider.ts`, `model-router.ts`, `resilience.ts`, `mock-llm.provider.ts`) | Every model call goes through here: **the one place to instrument model calls** |
| Agent runtime, orchestration, tools | `src/domains/ai/runtime/`, `src/domains/ai/orchestration/`, `src/domains/ai/tools/tool-registry.ts` | Tool execution: **the one place to instrument tool calls** |
| RAG | `src/domains/ai/rag/` | Retrieval, hybrid search, confidence thresholds |
| Safety and policy | `src/domains/ai/safety/`, `src/domains/ai/policy/`, `src/domains/ai/hitl/` | Injection classifier, confidence engine, budget guard, HITL escalation (`agent_hitl_escalations`) |
| Fleet health | `src/domains/platform/services/agent-health.service.ts` (`computeAgentHealth`, `AgentHealthService`) | Super-admin Agent Health: last 24 h; alerts (p95 > 12 s, handoffs > 5%, number / order-claim guards, 429s > 2%, cost > 3× the 7-day average, embedding failures > 1%) open a `platform_incidents` row |
| Platform AI pages | `src/app/super-admin/**` (AI gateway, AI observability radar `/api/v1/platform/ai/observability/radar`) | Check what is real and what is not before you build on it |
| Evals | `src/domains/ai/eval/` (golden dataset, RAG eval), `npm run test:eval`, agent lab (`npm run lab:agent`, `lab:chaos`) | Offline quality gate, pass@k, safety invariants, chaos faults |
| Privacy and retention | `src/domains/privacy/retention.service.ts`, `src/domains/privacy/customer-erasure.service.ts` | Purges payloads after 30 days, erases a customer's traces. **Every new telemetry record must be covered by both** |
| Safety gate | `src/lib/safety-gate.ts` | Kill switches, plan limits (`ai_monthly_runs`), feature flags |

## Phase 1: inventory and design (stop for approval at the end)

Do not write product code in this phase.

1. **Inventory.** Write `docs/agent-observability/00-inventory.md`: every telemetry record type above with its fields,
   the code that writes it, the code that reads it, its retention, whether erasure covers it, and which tests cover it.
   Mark gaps plainly: a turn with no trace id, a tool call that is not recorded, a model call outside the provider
   layer, a metric shown in the UI that comes from nowhere, a record that retention or erasure misses.
2. **Trace a real turn by hand.** Run one customer-agent turn in tests or against the demo provider (`AI_DEMO_MODE=1`)
   and list every record it wrote, in order, with the ids that join them. Find where the chain breaks.
3. **Design doc and ADR.** Write `docs/agent-observability/01-design.md` and a new ADR in `.agent/DECISIONS.md`
   covering the decisions below. For each one give the choice, the option you rejected and why.
   - **One span model** (below): extend `agent_execution_traces` / `ai_traces`, or add one new collection. Prefer
     reuse; a new collection needs a migration (`.agent/workflows/database-change.md`) and a written reason.
   - **Attribute names**: follow the OpenTelemetry GenAI semantic conventions (`gen_ai.operation.name`,
     `gen_ai.request.model`, `gen_ai.response.model`, `gen_ai.usage.input_tokens`, `gen_ai.usage.output_tokens`,
     `gen_ai.response.finish_reasons`, `gen_ai.tool.name`, ...) so that an OTLP exporter can be added later without
     renaming fields. Check the current spec before you rely on a name; it is still evolving.
   - **No new heavy dependency** (`@opentelemetry/*`, Langfuse, Phoenix and similar) without asking me first. Keep the
     design export-ready: one exporter interface, with the store as the only implementation for now.
   - Sampling, content capture, retention, cost calculation, SLOs and alerts (below).
4. **Stop.** Show me the inventory, the design and the ADR as an Antigravity plan artifact, with the milestone list and
   the files each milestone touches. Wait for my approval before Phase 2.

## Target design

### 1. One span model

Each agent turn is one trace. Every unit of work is a span with a parent.

```ts
type SpanKind =
  | "AGENT_TURN"      // root: one inbound message or one job
  | "AGENT_RUN"       // one agent's execution (router → specialist counts as two)
  | "LLM_CALL"        // one provider request, including retries as child spans
  | "TOOL_CALL"       // one tool execution through tool-registry
  | "RETRIEVAL"       // RAG query: hybrid search, rerank, threshold decision
  | "GUARDRAIL"       // injection classifier, price/number/order-claim guards, output validators
  | "POLICY_DECISION" // allow / deny / needs approval, budget guard, kill switch, plan limit
  | "HANDOFF"         // HITL escalation or conversation-control transition
  | "OUTBOUND_SEND";  // the message to the channel: SENT / FAILED / DELIVERY_UNCERTAIN / NOT_SENT / SIMULATED

interface AgentSpan {
  id: string;                 // crypto.randomUUID()
  tenant_id: string;          // from context only, never from input
  trace_id: string;           // shared by every span in the turn; equals the job id where one exists
  parent_span_id: string | null;
  kind: SpanKind;
  name: string;               // e.g. "sales.agent", "search_products", "openai_compatible.chat"
  status: "OK" | "ERROR" | "DENIED" | "TIMEOUT" | "RATE_LIMITED" | "CANCELLED";
  error_code?: string;        // a stable code, never a raw provider error body
  started_at: string;
  ended_at: string;
  duration_ms: number;
  attributes: Record<string, string | number | boolean>; // gen_ai.* and commerceos.* keys, allow-listed per kind
  content_ref?: string;       // pointer to redacted payload; absent unless content capture is on
  sampled: boolean;
  schema_version: 1;
}
```

Required `commerceos.*` attributes where they apply: `agent.name`, `agent.version`, `prompt.id`, `prompt.version`,
`channel`, `conversation_id`, `job_id`, `provider`, `cost.usd_micros`, `cost.source` (`PRICE_TABLE` | `UNKNOWN`),
`queue_wait_ms`, `retry_attempt`, `cache.hit`, `confidence`, `handoff.reason`, `guard.name`, `guard.verdict`,
`retrieval.top_k`, `retrieval.max_score`, `retrieval.threshold_passed`, `policy.decision`, `send.status`.

Rules:

- **Instrument choke points, not call sites.** One wrapper in the provider layer covers every model call, one in the
  tool registry covers every tool, one in the RAG entry point covers retrieval, one in the outbound path covers sends.
  If some code calls a model outside the provider layer, list it in the inventory and route it through the provider;
  do not instrument it separately.
- **Context propagation.** Carry `{ tenant_id, trace_id, parent_span_id }` explicitly (or with `AsyncLocalStorage`
  if the runtime already uses it) through the router, specialists, tools, workers and the durable outbox, so a turn
  that crosses a job boundary is still one trace.
- **Telemetry never breaks a turn.** Recording a span is best effort: a failure is logged once as
  `telemetry.write_failed` and swallowed. Budget: under 5 ms p95 added per turn; prove it with a test or benchmark.
- **Writes follow the store's rules.** Spans are written inside the request or job unit of work (ADR-109). Spans for a
  failed or denied attempt must survive the failure: use `db.keepEvenIfRequestFails(collection, id)`.
- **GET never writes.** Read endpoints and dashboards compute from stored spans and runs; they never store what they
  compute (ADR-105, `tests/phase2-readonly-tests.ts`).

### 2. Privacy, content capture and retention

- **Content capture is off by default.** By default spans hold metadata only: names, counts, timings, token numbers,
  verdicts and hashes. Prompts, completions, tool arguments and results are stored only when a platform flag turns it
  on for a named tenant, for a limited time, and every change of that flag is audited.
- When content is captured it is redacted first, with the existing PII redaction
  (`src/domains/ai/context/pii-redaction.service.ts`) and the FX-83 rules: a phone keeps its last 3 digits, no street
  address, no message bodies in logs, no secrets. Store it apart from the span (`content_ref`) so the purge can drop it
  without losing metrics.
- Retention: payloads 30 days; span metadata as configured (propose a default in the ADR). Add every new collection to
  `retention.service.ts` and `customer-erasure.service.ts`, and write tests that prove both.
- Tenant isolation: a merchant sees only their own traces; platform operators see across tenants only with a platform
  permission, and opening a single trace's content is a platform audit event.

### 3. Sampling

- Keep 100% of traces that have an error, a handoff, a guard hit, a policy denial, a silent drop, a
  `DELIVERY_UNCERTAIN` send, a cost outlier or a latency over SLO.
- Keep a configurable share of successful traces (default 100% while volume is low; the setting exists for later).
- **Metrics are computed from every run and model call**, not from sampled spans, so sampling never changes a number
  on a dashboard. Say so in the UI.

### 4. Cost

- Cost = tokens × a versioned per-model price table in code or tenant/platform settings (input, cached input, output,
  reasoning). Each call records the price version it used.
- A model with no price entry gets `cost.source = "UNKNOWN"` and shows as "Price not set". **Never estimate or invent
  a price.**
- Reconcile with the existing budget guard and spend reservations, so the dashboard and the guard agree to the cent.

### 5. Metrics and SLOs

Define each metric precisely in the design doc: formula, source records, dimensions (tenant, agent, agent version,
prompt version, model, tool, channel), window. At least:

| Metric | Definition |
|---|---|
| Turn latency p50 / p95 / p99 | inbound message received → `OUTBOUND_SEND` ended, excluding time a person held the chat |
| Time to first token | where the provider streams; otherwise "not measured" |
| LLM error rate, 429 rate | failed or rate-limited `LLM_CALL` spans / all `LLM_CALL` spans, after retries and per attempt |
| Tool error rate | per tool: `ERROR` + `TIMEOUT` / all calls; refusals counted apart from errors |
| Handoff rate | turns with a `HANDOFF` span / turns, split by `handoff.reason` |
| Guard hit rate | per guard: blocks / checks |
| Retrieval miss rate | `RETRIEVAL` spans below threshold / all |
| Silent drop count | from `silent-drops.ts`, never re-derived differently |
| Delivery success | `SENT` / sends attempted; `DELIVERY_UNCERTAIN` shown on its own |
| Tokens and cost | per turn, per tenant per day, against the tenant's budget |
| Quality | shadow rating distribution, `ai_feedback`, offline eval pass rate per prompt and model version |

Propose SLOs (for example turn p95 under 12 s, handoff rate under 5%, delivery success over 99%) with error budgets,
and express alerts as error-budget burn rates over a fast and a slow window. Reuse the thresholds in
`agent-health.service.ts` unless you write down why they should change.

### 6. Alerts

- Extend `AgentHealthService`. Do not build a second alert engine.
- An alert opens or updates **one** `platform_incidents` row per condition (deduplicated), with up to five example
  trace ids, and closes it automatically after a quiet period.
- Alerts are computed by an explicit scheduled job or POST, never by a GET.
- Outbound notifications (email, Slack, PagerDuty) are out of scope unless I ask. If you add any, they go through
  `src/lib/outbound-http.ts` and report `NOT_SENT` / `SIMULATED` truthfully when not configured.

### 7. Quality and evals

- **Online signals** (cheap, deterministic): guard verdicts, tool refusals, grounding checks on prices, stock,
  delivery fees and order state against the database, confidence, sentiment, escalations, shadow ratings.
- **Offline evals**: link each eval run (golden dataset, agent lab, RAG eval) to the `agent.version`,
  `prompt.version` and `gen_ai.request.model` it tested, so a dashboard can show "quality by version" and mark
  regressions.
- **Trace → eval case.** An operator can turn a stored trace into a draft golden-dataset case (redacted) for review.
  It is a draft until a person approves it.
- An LLM-as-judge score, if you add one, is labelled as a model opinion, runs offline or on a sample, and is never
  the source of truth for anything.

### 8. APIs

Follow the canonical route pattern in `AGENTS.md` §4 exactly: `withStore` on every handler, `extractRequestContext` /
`extractPlatformContext`, strict Zod schemas, `apiSuccess` / `apiError`, a permission check on every route
(add permissions to `src/lib/permissions.ts` and the RBAC matrix test).

- Tenant (read-only): list traces with filters and cursor paging (a limit is required), one trace as a span tree,
  fleet metrics for this tenant, cost against budget.
- Platform: the same across tenants, with a platform permission; opening captured content is audited; the
  content-capture flag change is a privileged action (reason, step-up, audit) through the existing gate.
- Analytics read every row (`db.getAll*` or the tenant-row readers), never a paged result.
- Declare `tenantRows` on routes that scan tenant rows (`src/infrastructure/db/tenant-rows.ts`).

### 9. UI

- **Super admin**: extend the existing Agent Health page rather than adding a new app: fleet overview with SLO status
  and burn rate, breakdowns by tenant / agent / model / tool / channel, cost, open incidents, and a trace explorer.
- **Trace explorer**: a waterfall of the span tree with timings, a details panel per span (attributes, verdicts,
  tokens, cost, status), links from an incident or a conversation to its traces, and "turn into eval case".
- **Merchant**: a small read-only "Agent activity" view for their own shop: turns, handoffs and why, cost against
  budget, and a link from an inbox conversation to its turns.
- Use the design tokens (`src/styles/tokens.css`), CSS Modules, the six UX states (loading, empty, error, partial,
  forbidden, success), light and dark mode, and phone width without horizontal scroll. No raw hex colours.
- **Every number comes from stored records.** Unknown shows as "Telemetry pending" or "Not measured", never zero and
  never an example value. Simulated data is labelled SIMULATED.

## Non-negotiables

1. `tenant_id` only from the session context; every lookup by id also filters by tenant.
2. Every route checks a permission; actor identity comes from the session.
3. No auth shortcuts, no test headers, no dev fallback identities.
4. No secrets, tokens, full phone numbers, addresses or message bodies in logs or spans; no secrets in code or
   `.env.example`.
5. LLMs never write telemetry, never compute metrics and are never the source of truth for prices, stock, payments or
   order state.
6. No fabricated metrics, prices, latencies or example data in the product. Simulated integrations report
   `SIMULATED` / `NOT_SENT`.
7. GET handlers never write.
8. Smallest safe change, no drive-by rewrites, no new heavy dependencies without asking.
9. Telemetry failure never fails or slows a customer turn beyond the stated budget.
10. Never run `npm run test:db`, `npm run db:migrate`, `db:backfill --apply`, `db:verify-migration`, a live-model
    experiment (`--brain live`, `TEST_LLM_LIVE=1`) or anything that costs money or touches Neon without asking me
    first. Rehearse migrations with PGlite.

## Phase 2: build in milestones

After approval, build one milestone at a time. At the end of each, run its tests, update the task list, and give me a
short status before you start the next.

| # | Milestone | Done when |
|---|---|---|
| M1 | Span model, writer, context propagation, exporter interface (store only) | One demo-provider turn produces a complete span tree joined by `trace_id`, across the worker and outbox |
| M2 | Instrument choke points: provider, tool registry, RAG, guardrails / policy, HITL / conversation control, outbound | Every span kind appears in a test turn; retries are child spans; failures are kept |
| M3 | Privacy: content capture flag, redaction, `content_ref`, retention and erasure coverage | Tests prove default-off, redaction, purge and erasure of every new record |
| M4 | Cost and metrics: price table, metric functions from all rows, SLO and burn-rate math | Unit tests with fixed inputs give exact expected numbers; unknown price shows UNKNOWN |
| M5 | Alerts: extend `AgentHealthService`, dedupe incidents with example traces, scheduled job | Tests for open, update, dedupe and auto-close; no GET writes |
| M6 | APIs: tenant and platform routes, permissions, RBAC matrix | RBAC matrix, read-only and security regression suites pass with the new routes |
| M7 | UI: Agent Health extension, trace explorer, merchant view | Verified in the browser with real seeded data, six states, dark mode, phone width |
| M8 | Eval linkage and trace → eval case | Eval runs show their versions; a trace becomes a draft case only after approval |
| M9 | Docs: STATUS, OBSERVABILITY.md, observability skill, runbook | STATUS rows changed with evidence; `docs/agent-observability/runbook.md` explains how to debug a bad turn |

## Tests

- New suite `tests/agent-observability-tests.ts` (run with `node tests/ts-runner.cjs ./tests/agent-observability-tests.ts`)
  covering at least: complete span tree for a turn; parent/child integrity (no orphans, one root); trace survives a job
  boundary; a failed model call and a denied tool are recorded and kept; telemetry write failure does not fail the
  turn; tenant A cannot read tenant B's traces by id, list or filter; content capture off by default and redacted when
  on; retention and erasure remove new records; metric math on fixed fixtures; unknown price; sampling never changes a
  metric; alert open/dedupe/close; every new GET is write-free.
- Add the suite to `npm test` in the right order. Run `npm run type-check` (must stay 0), `npm test`, and
  `npm run test:pg` (the store round trip; if local seed JSONs slow it down, move them aside temporarily and say so).
- Run `tests/phase2-readonly-tests.ts`, `tests/rbac-matrix-tests.ts`, `tests/security-regression-tests.ts`,
  `tests/ai-observability-hitl-tests.ts` and the existing agent suites on their own and report their counts.
- Run `npm run test:eval` and a scripted `npm run lab:chaos` (no live model) to prove faults show up as the right span
  statuses and alerts.
- Verify the UI in Antigravity's browser against `npm run dev` with seeded data: screenshots of the fleet view, a
  trace waterfall for a turn with a handoff, and the merchant view, in light and dark mode and at 375 px.

## How to work in Antigravity

- Start with a plan artifact for Phase 1 and keep a task list current; do not start Phase 2 until I approve.
- Read large files with search and ranged reads (`src/infrastructure/db/index.ts`, `src/app/super-admin/page.tsx`,
  `src/domains/connectors/service.ts`).
- Prefer editing existing files to creating new ones. Before creating a file, say why no existing file fits.
- Do not commit, push or open a PR unless I ask. Work on a new branch off `main` named `feat/agent-observability`.
- When something in this prompt conflicts with the code or with `.agent/STATUS.md`, the code and STATUS win: tell me
  what you found and how you resolved it.
- If you are blocked on a decision that is mine (a dependency, retention period, SLO target, a paid run), stop and
  ask with a recommendation.

## Final report (required at the end)

1. What you built, per milestone, with the files changed.
2. Exactly what you verified: each command and its result (suite name and pass counts), and what you checked in the
   browser.
3. What you could not verify and why (for example the live model, Render, real Neon).
4. Anything simulated or not yet measured, and how the UI labels it.
5. The STATUS rows you changed, and open follow-ups with a recommendation for each.
