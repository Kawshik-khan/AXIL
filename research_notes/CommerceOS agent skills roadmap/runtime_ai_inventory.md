# CommerceOS AI runtime inventory

## Which AI runtime, tools, policy controls, and entry points exist today?

### Takeaway
CommerceOS has a substantive, safety-oriented AI foundation: four implemented conversational agents, deterministic routing for Bangla/Banglish, a guarded tool registry, RAG, evals, observability, and a durable workflow engine. The reliable near-term surface is *read, explain, draft, simulate, or prepare for approval*; it is not safe to describe the large registry of named agents as production-capable autonomous workers.

### Cited Findings
- `STATUS.md` is the project’s designated source of truth and explicitly says the product is not production-ready or fit for network exposure. [Source](file:///F:/OLama/CommerceOS/.agent/STATUS.md#L3)
- The current runtime has four concrete `BaseAgent` implementations: sales, product information, order assistant, and customer support. Their per-agent allowlists are the runtime source of exposed capabilities. [Source](file:///F:/OLama/CommerceOS/src/domains/ai/agents) [Source](file:///F:/OLama/CommerceOS/src/domains/ai/agents/base-agent.ts#L59)
- The router handles deterministic fast paths, Banglish heuristics, optional JEV classification, and then an OpenAI-compatible structured classifier; it also routes cross-workspace requests and prompt-injection phrases to safe/human paths. [Source](file:///F:/OLama/CommerceOS/src/domains/ai/router/agent-router.ts#L18) [Source](file:///F:/OLama/CommerceOS/src/domains/ai/router/agent-router.ts#L64)
- The tool registry contains narrowly typed tools for product search/detail/inventory, order and shipment status, payment status, checkout quotation/order draft, customers, knowledge retrieval, handoff, growth, operations, enterprise, and autonomous domains. [Source](file:///F:/OLama/CommerceOS/src/domains/ai/tools/tool-registry.ts#L17)
- The customer-agent implementation includes a principal/ownership layer, strict tools, a quote → customer confirmation → claimed/re-priced/idempotent COD placement flow, but the status record says it was not yet in production use at the cited Stage 1 point and F02/F04 remained open until the Stage 2 runtime. [Source](file:///F:/OLama/CommerceOS/.agent/STATUS.md#L193)
- The application exposes tenant AI status, runs, agents, policies, usage, knowledge ingestion/search/reindex, Copilot suggestion, HITL queue/resolve, workflow creation/simulation/actions/metrics, evaluations, and intelligence endpoints. [Source](file:///F:/OLama/CommerceOS/src/app/api/v1/ai) [Source](file:///F:/OLama/CommerceOS/src/app/api/v1/intelligence)
- The merchant UI has an explicit AI-mode badge that identifies demo/offline and unconfigured modes, and the inbox/insights surfaces include Copilot and AI action-plan entry points. [Source](file:///F:/OLama/CommerceOS/src/components/ai/AiModeBadge.tsx#L8) [Source](file:///F:/OLama/CommerceOS/src/components/insights/SuggestionPanel.tsx#L65)
- The RAG stack uses Qdrant plus in-process BM25, configured embeddings, tenant payload filtering, profile validation, active-version filtering, retry bounds, diagnostics, and Bengali/Banglish handling. [Source](file:///F:/OLama/CommerceOS/.agent/STATUS.md#L32)
- The provider layer supports configured OpenAI-compatible endpoints (including OpenAI, OpenRouter, Groq, DeepSeek, Ollama, and vLLM), with an explicitly requested offline demo mode; absent configuration fails with `AI_PROVIDER_NOT_CONFIGURED` rather than pretending to answer. [Source](file:///F:/OLama/CommerceOS/.agent/STATUS.md#L34) [Source](file:///F:/OLama/CommerceOS/.agent/rules/agents.md#L14)

### Inferences
- The smallest credible product skills can reuse the existing runtime rather than adding a general “agent framework”: conversational catalog/availability, grounded policy Q&A, order/shipment status explanation, delivery-fee quotation, and merchant-facing decision support each align to an existing route, agent, or deterministic domain service.
- The many declarations in `agent-registry.ts` are an inventory of intended roles, not evidence of equal runtime maturity. Treat them as a backlog taxonomy until a role has a registered task handler, tests, and a truthful user surface.

### Gaps
- I did not execute a configured live model, connect a live Qdrant instance, or exercise a production customer conversation; the status record says those kinds of live verification remain incomplete. [Source](file:///F:/OLama/CommerceOS/.agent/STATUS.md#L32) [Source](file:///F:/OLama/CommerceOS/.agent/STATUS.md#L34)

## What safety, truthfulness, and execution limits must every proposed skill obey?

### Takeaway
The system’s strongest design choice is that the LLM is a reasoning and drafting layer, never the system of record. Any new skill must use authoritative tenant-scoped domain tools, keep high-risk effects behind human approval (or staff-only routes), retain receipts/auditability, and show simulated or unknown outcomes honestly.

### Cited Findings
- The AI rules prohibit the model from being authoritative for inventory, prices, order status, ETA, or payment confirmation; if evidence is absent it must say so and offer human escalation. [Source](file:///F:/OLama/CommerceOS/.agent/rules/ai.md#L7)
- Every tool call passes the policy engine; high-risk actions such as refunds, confirmed-order changes, broadcasts, and discounts become `PENDING_HUMAN_APPROVAL`, while agents act as the requesting user or a scoped system actor rather than a synthetic owner. [Source](file:///F:/OLama/CommerceOS/.agent/rules/agents.md#L9)
- The registry refuses payment verification, price execution, campaign send/schedule, kill switch, purchase order, courier switch, autonomous-decision approval, and other effectful tools to a language model even when an agent asks for them. [Source](file:///F:/OLama/CommerceOS/src/domains/ai/tools/tool-access.ts#L11)
- Copilot is limited to a fixed read-only tool subset; a suggestion cannot create an order, lead, or handoff. [Source](file:///F:/OLama/CommerceOS/src/domains/ai/tools/tool-access.ts#L25) [Source](file:///F:/OLama/CommerceOS/src/domains/ai/copilot/copilot.service.ts#L48)
- Workflow execution has tenant-scoped idempotent commands, bounded worker claims, budget reservations, deadlines, cancellation, retry classification, uncertain-outcome stopping, and exact approval binding; the status specifically limits verified handlers to four read-only task types. [Source](file:///F:/OLama/CommerceOS/.agent/STATUS.md#L35)
- The registered executable workflow handlers are only `AUDIT_WAREHOUSE_STOCK`, two shipping-estimate aliases, and `VERIFY_PAYMENT_TRX`; readiness additionally requires concrete authoritative inputs such as a variant, city/weight, or payment ID. [Source](file:///F:/OLama/CommerceOS/src/domains/ai/orchestration/engine/task-executor.ts#L39)
- Platform kill switches stop non-GET mutations and channel/workflow/provider controls stop sends, automations, and AI calls; plan limits also meter `ai_monthly_runs`. [Source](file:///F:/OLama/CommerceOS/.agent/STATUS.md#L38)
- External integrations cannot claim an outcome they did not achieve. Telegram’s code path is stub-tested but not live-verified; other social sends are unimplemented, shipments are manual, and enterprise sync reports `NOT_VERIFIED`/424. [Source](file:///F:/OLama/CommerceOS/.agent/STATUS.md#L40)
- The system records that customer messages are untrusted input, safeguards against prompt injection, and must not reveal chain-of-thought or system prompts. [Source](file:///F:/OLama/CommerceOS/.agent/rules/ai.md#L17)

### Inferences
- A new “action agent” should first ship as a bounded analyst, simulator, draft generator, or approval-package preparer. Promoting it to an external write requires a provider adapter with idempotency/reconciliation, an executable typed task handler, an explicit approval model, and realistic failure tests.
- The hardest prerequisite for externally visible customer automation is identity/ownership proof, not prompt quality. Until that boundary is conclusively deployed and tested, order-specific replies should stay human-reviewed or restrict themselves to information that is safe without order disclosure.

### Gaps
- Approval snapshots currently support orders only, reconciliation has no operator UI, and provider-backed external effects have not exercised uncertain outcomes; the status calls out these remaining limitations. [Source](file:///F:/OLama/CommerceOS/.agent/STATUS.md#L35)
- Workspace MFA and step-up policy still have documented open issues for several operational approval paths; a new financial, purchasing, campaign, or safety-changing agent should not rely on the current guardrail as sufficient. [Source](file:///F:/OLama/CommerceOS/.agent/STATUS.md#L193)

## Which concrete skills are feasible now, which require foundations, and how should they be ranked?

### Takeaway
Prioritize skills that turn existing authoritative read models into drafts or explanations: they deliver merchant value without expanding the external-effect boundary. Avoid launching template-branded “autonomous” agents before the corresponding workflow handler, channel integration, and live-quality evidence exist.

### Cited Findings
- Analytics/intelligence services are live on the JSON store, read complete tenant data, present missing values as `null`/`NOT_MEASURED`, and use an explicit recompute endpoint rather than a writing GET. [Source](file:///F:/OLama/CommerceOS/.agent/STATUS.md#L41)
- The five planner templates are abandoned-cart recovery, low-stock restock, delivery exception resolution, refund review, and wholesale quote; the planner intentionally rejects ambiguous or unknown objectives. [Source](file:///F:/OLama/CommerceOS/src/domains/ai/orchestration/agents/supervisor.agent.ts#L25) [Source](file:///F:/OLama/CommerceOS/.agent/STATUS.md#L35)
- The status says those templates are not all executable and several declared tools are stale despite validated planning/simulation. [Source](file:///F:/OLama/CommerceOS/.agent/STATUS.md#L35)
- RAG has an offline 30-case replay and recorded seed metrics, but citation precision is 0.3433, labels lack independent review, the corpus is below the 120-case plan target, and no production-quality claim is made. [Source](file:///F:/OLama/CommerceOS/.agent/STATUS.md#L32)
- Offline agent evaluation is a 15-case deterministic gate; a live pass occurred once, but later provider failures and an embedding 429 prevented reliable repetition. [Source](file:///F:/OLama/CommerceOS/.agent/STATUS.md#L46)
- The test scripts cover AI, orchestration, intelligence, growth, operations, enterprise, autonomous, agentic RAG, and JEV suites; `test:eval`, `test:eval:live`, and both offline/live RAG replay commands are explicitly available. [Source](file:///F:/OLama/CommerceOS/package.json#L10)

### Inferences
- **Tier 1 — build next (low effect risk, current primitives):** (1) merchant **Inventory Briefing & Reorder Proposal**: explain stockout/dead-stock/velocity signals and prepare a supplier review packet, never create the PO; (2) **Sales and Product Performance Coach**: translate deterministic intelligence/recommendations into cited actions; (3) **Customer Inbox Copilot**: grounded, multilingual reply drafts with existing read-only tools and HITL; (4) **Delivery Quote and Policy Assistant**: delivery fee/coverage explanation from settings and RAG, with a handoff on ambiguity; (5) **Order/Shipment Status Explainer**: status summaries grounded only in order/shipment tools and constrained to verified customer ownership.
- **Tier 2 — develop in shadow/approval mode:** (6) **Wholesale Quote Builder**: validates variant stock, delivery quote, and customer details, then creates only a draft/approval packet; (7) **Refund and Payment Triage**: identifies missing evidence and opens human review without verifying or disbursing; (8) **Abandoned-cart Recovery Planner**: selects eligible, consented customers and drafts copy/segments, but does not send; (9) **Campaign Content & Margin Reviewer**: produces localized, catalog-grounded copy and simulation evidence for a marketer to schedule.
- **Tier 3 — explicitly blocked until foundations land:** (10) autonomous outbound recovery/campaign sending (needs connected/verified channels, consent enforcement and external-effect reconciliation); (11) courier exception resolution/tracking automation (needs live courier API); (12) MFS/bKash/Nagad verification/refunds (needs live provider plus strong step-up/dual approval); (13) autonomous purchasing, pricing, inventory transfer, or safety control (the relevant model tools are forbidden); and (14) enterprise cross-store optimization (current enterprise sync/measurements are not verified).
- For every Tier 1/2 skill, acceptance evidence should include tenant isolation/RBAC and negative tests, source/receipt presentation, explicit unknown-data behavior, demo-mode labeling, offline regression cases in Bangla/Banglish/English, and a separate cost-approved live evaluation before enabling autonomous output.

### Gaps
- The status does not provide a live customer-outcome baseline or a verified adoption metric for any skill, so business value rankings above are implementation-readiness rankings, not ROI forecasts. [Source](file:///F:/OLama/CommerceOS/.agent/STATUS.md#L46)
- Before selecting a skill to implement, the exact permissions, UI exposure, data-quality thresholds, language coverage, and operator approval point must be specified in a feature/agent spec; repository evidence establishes the platform boundary but not the merchant-priority backlog.
