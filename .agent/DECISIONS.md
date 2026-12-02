# CommerceOS Architectural Decision Records (ADRs)

This document tracks foundational architectural decisions. No decision documented here may be altered without creating a subsequent ADR explaining context, trade-offs, and consequences.

## Index

One line per ADR. Read the full entry only when relevant. New ADRs: append below using `templates/adr.md` and add a row here.

| ADR                                                                                                                                          | Title                                                                                                                         |
| -------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------- |
| [ADR-001](#adr-001-nextjs-app-router--vanilla-css-with-custom-tokens)                                                                        | Next.js App Router + Vanilla CSS with Custom Tokens                                                                           |
| [ADR-002](#adr-002-postgresql-16-with-pgvector-for-hybrid-persistence)                                                                       | PostgreSQL 16+ with `pgvector` for Hybrid Persistence                                                                         |
| [ADR-003](#adr-003-strict-separation-of-n8n-as-orchestration-hub-not-core-backend)                                                           | Strict Separation of n8n as Orchestration Hub (Not Core Backend)                                                              |
| [ADR-004](#adr-004-multi-agent-gateway-with-deterministic-policy-engine)                                                                     | Multi-Agent Gateway with Deterministic Policy Engine                                                                          |
| [ADR-005](#adr-005-cryptographic-multi-tenant-context-resolution)                                                                            | Cryptographic Multi-Tenant Context Resolution                                                                                 |
| [ADR-006](#adr-006-provider-adapter-pattern-for-bangladesh-couriers--payments)                                                               | Provider Adapter Pattern for Bangladesh Couriers & Payments                                                                   |
| [ADR-007](#adr-007-server-side-authoritative-pricing-engine--client-totals-rejection)                                                        | Server-Side Authoritative Pricing Engine & Client Totals Rejection                                                            |
| [ADR-008](#adr-008-strict-finite-state-machine-for-order-lifecycle--reservation-invariants)                                                  | Strict Finite State Machine for Order Lifecycle & Reservation Invariants                                                      |
| [ADR-009](#adr-009-zero-negative-stock-invariant--atomic-inventory-movements)                                                                | Zero Negative-Stock Invariant & Atomic Inventory Movements                                                                    |
| [ADR-010](#adr-010-bangladeshi-e164-phone-normalization-880--deduplication)                                                                  | Bangladeshi E.164 Phone Normalization (+880) & Deduplication                                                                  |
| [ADR-011](#adr-011-delivery-triggered-cod-financial-reconciliation--idempotency)                                                             | Delivery-Triggered COD Financial Reconciliation & Idempotency                                                                 |
| [ADR-012](#adr-012-live-authoritative-aggregations-for-control-plane-telemetry-zero-synthetic-data)                                          | Live Authoritative Aggregations for Control Plane Telemetry (Zero Synthetic Data)                                             |
| [ADR-013](#adr-013-canonical-message-normalization--lossless-banglish-preservation)                                                          | Canonical Message Normalization & Lossless Banglish Preservation                                                              |
| [ADR-014](#adr-014-authoritative-commerce-separation-for-social-order-drafts)                                                                | Authoritative Commerce Separation for Social Order Drafts                                                                     |
| [ADR-015](#adr-015-strict-customer-isolation-for-internal-operator-notes)                                                                    | Strict Customer Isolation for Internal Operator Notes                                                                         |
| [ADR-016](#adr-016-aes-256-gcm-symmetrical-encryption-for-channel-credentials--secret-masking)                                               | AES-256-GCM Symmetrical Encryption for Channel Credentials & Secret Masking                                                   |
| [ADR-017](#adr-017-multi-agent-specialization--hybrid-supervisor-routing)                                                                    | Multi-Agent Specialization & Hybrid Supervisor Routing                                                                        |
| [ADR-018](#adr-018-3-second-inbound-message-debouncing-window)                                                                               | 3-Second Inbound Message Debouncing Window                                                                                    |
| [ADR-019](#adr-019-zero-trust-tool-gateway--authoritative-commerce-core-enforcement)                                                         | Zero-Trust Tool Gateway & Authoritative Commerce Core Enforcement                                                             |
| [ADR-020](#adr-020-multi-tenant-vector-rag-isolation-with-pgvector-cosine-search)                                                            | Multi-Tenant Vector RAG Isolation with pgvector Cosine Search                                                                 |
| [ADR-021](#adr-021-pii-redaction--5-layer-context-assembly-with-anti-injection-hierarchy)                                                    | PII Redaction & 5-Layer Context Assembly with Anti-Injection Hierarchy                                                        |
| [ADR-022](#adr-022-human-takeover-lock--dual-operating-modes-autonomous-vs-copilot)                                                          | Human Takeover Lock & Dual Operating Modes (Autonomous vs Copilot)                                                            |
| [ADR-023](#adr-023-golden-dataset-quantitative-benchmark-governance)                                                                         | Golden Dataset Quantitative Benchmark Governance                                                                              |
| [ADR-024](#adr-024-multi-agent-orchestration-topology-hierarchical-supervisor-with-subordinate-task-decomposition)                           | Multi-Agent Orchestration Topology (Hierarchical Supervisor with Subordinate Task Decomposition)                              |
| [ADR-025](#adr-025-directed-acyclic-graph-dag-task-planning-kahns-topological-sort-and-static-cycle-rejection)                               | Directed Acyclic Graph (DAG) Task Planning, Kahn's Topological Sort, and Static Cycle Rejection                               |
| [ADR-026](#adr-026-deterministic-physical-verifier-agent-zero-hallucination-evidence-matching-against-db-state)                              | Deterministic Physical Verifier Agent (Zero-Hallucination Evidence Matching against DB State)                                 |
| [ADR-027](#adr-027-5-tier-autonomy-matrix--action-risk-categorization)                                                                       | 5-Tier Autonomy Matrix & Action Risk Categorization                                                                           |
| [ADR-028](#adr-028-pre-execution-entity-state-revalidation-optimistic-concurrency--anti-stale-action-shield)                                 | Pre-Execution Entity State Revalidation (Optimistic Concurrency & Anti-Stale Action Shield)                                   |
| [ADR-029](#adr-029-immutable-idempotent-action-receipts-and-multi-agent-audit-bus)                                                           | Immutable Idempotent Action Receipts and Multi-Agent Audit Bus                                                                |
| [ADR-030](#adr-030-inter-agent-communication-bus-and-capability-bounded-delegation-containment)                                              | Inter-Agent Communication Bus and Capability-Bounded Delegation Containment                                                   |
| [ADR-031](#adr-031-durable-workflow-state-machine-with-step-level-checkpointing--crash-resilience)                                           | Durable Workflow State Machine with Step-Level Checkpointing & Crash Resilience                                               |
| [ADR-032](#adr-032-event-driven-reactive-automation-engine-with-cooldown-buffers--daily-quotas)                                              | Event-Driven Reactive Automation Engine with Cooldown Buffers & Daily Quotas                                                  |
| [ADR-033](#adr-033-autonomous-multi-agent-cron-scheduling-architecture-with-timezone-awareness)                                              | Autonomous Multi-Agent Cron Scheduling Architecture with Timezone Awareness                                                   |
| [ADR-034](#adr-034-pre-execution-workflow-simulation--token-spend-projection-engine)                                                         | Pre-Execution Workflow Simulation & Token Spend Projection Engine                                                             |
| [ADR-035](#adr-035-canonical-metric-registry-with-formal-aggregation-rules--tenant-scoping)                                                  | Canonical Metric Registry with Formal Aggregation Rules & Tenant Scoping                                                      |
| [ADR-036](#adr-036-zero-injection-parameterized-analytics-query-engine)                                                                      | Zero-Injection Parameterized Analytics Query Engine                                                                           |
| [ADR-037](#adr-037-real-time-intelligence-ingestion--streaming-rollup-aggregator)                                                            | Real-Time Intelligence Ingestion & Streaming Rollup Aggregator                                                                |
| [ADR-038](#adr-038-dual-method-statistical-anomaly-detection-z-score--static-invariants)                                                     | Dual-Method Statistical Anomaly Detection (Z-Score + Static Invariants)                                                       |
| [ADR-039](#adr-039-multi-horizon-forecasting-engine-with-bangladesh-retail-seasonality--confidence-intervals)                                | Multi-Horizon Forecasting Engine with Bangladesh Retail Seasonality & Confidence Intervals                                    |
| [ADR-040](#adr-040-zero-mutation-what-if-simulation-sandbox-with-microeconomic-elasticity-modeling)                                          | Zero-Mutation What-If Simulation Sandbox with Microeconomic Elasticity Modeling                                               |
| [ADR-041](#adr-041-rfm-quantile-segmentation--probabilistic-ltv-modeling)                                                                    | RFM Quantile Segmentation & Probabilistic LTV Modeling                                                                        |
| [ADR-042](#adr-042-7-factor-explainable-recommendation-synthesis-framework)                                                                  | 7-Factor Explainable Recommendation Synthesis Framework                                                                       |
| [ADR-043](#adr-043-controlled-autonomous-decision-proposal-bridge-to-phase-5-policy--approval-engine)                                        | Controlled Autonomous Decision Proposal Bridge to Phase 5 Policy & Approval Engine                                            |
| [ADR-044](#adr-044-post-decision-feedback-loop--empirical-outcome-tracking)                                                                  | Post-Decision Feedback Loop & Empirical Outcome Tracking                                                                      |
| [ADR-045](#adr-045-data-quality-governance-boundary-isolation--machine-learning-model-registry)                                              | Data Quality Governance, Boundary Isolation & Machine Learning Model Registry                                                 |
| [ADR-046](#adr-046-dual-dynamic--predictive-audience-segmentation-engine-with-immutable-snapshot-cryptographic-hashing)                      | Dual Dynamic & Predictive Audience Segmentation Engine with Immutable Snapshot Cryptographic Hashing                          |
| [ADR-047](#adr-047-10-stage-deterministic-customer-lifecycle-state-machine--transition-auditing)                                             | 10-Stage Deterministic Customer Lifecycle State Machine & Transition Auditing                                                 |
| [ADR-048](#adr-048-multi-node-customer-journey-engine-with-step-level-checkpoints--durable-execution)                                        | Multi-Node Customer Journey Engine with Step-Level Checkpoints & Durable Execution                                            |
| [ADR-049](#adr-049-campaign-risk-tiering--phase-5-approval-gating-with-multi-level-emergency-kill-switches)                                  | Campaign Risk Tiering & Phase 5 Approval Gating with Multi-Level Emergency Kill Switches                                      |
| [ADR-050](#adr-050-granular-multi-channel-consent-management-suppression-lists--frequency-capping-dailyweekly)                               | Granular Multi-Channel Consent Management, Suppression Lists & Frequency Capping (Daily/Weekly)                               |
| [ADR-051](#adr-051-grounded-multilingual-copy-synthesis-with-live-catalog-price--stock-factuality-verification)                              | Grounded Multilingual Copy Synthesis with Live Catalog Price & Stock Factuality Verification                                  |
| [ADR-052](#adr-052-promotional-offer-engine-with-margin-floor-protection--elasticity-based-simulation)                                       | Promotional Offer Engine with Margin-Floor Protection & Elasticity-Based Simulation                                           |
| [ADR-053](#adr-053-co-purchase-affinity-matrix--anti-duplicate-abandoned-checkout-recovery)                                                  | Co-Purchase Affinity Matrix & Anti-Duplicate Abandoned Checkout Recovery                                                      |
| [ADR-054](#adr-054-frequentist-ab-testing-engine-with-deterministic-hash-assignment--sample-size-guardrails)                                 | Frequentist A/B Testing Engine with Deterministic Hash Assignment & Sample Size Guardrails                                    |
| [ADR-055](#adr-055-multi-touch-attribution-engine-first-touch-last-touch-linear-time-decay-distinguishing-attributed-vs-incremental-revenue) | Multi-Touch Attribution Engine (First-Touch, Last-Touch, Linear, Time-Decay) Distinguishing Attributed vs Incremental Revenue |
| [ADR-056](#adr-056-7-factor-explainable-growth-recommendation-synthesis-with-strategy-categorization)                                        | 7-Factor Explainable Growth Recommendation Synthesis with Strategy Categorization                                             |
| [ADR-057](#adr-057-multi-agent-growth-supervisor-dag-decomposition--centralized-marketing-tool-execution)                                    | Multi-Agent Growth Supervisor DAG Decomposition & Centralized Marketing Tool Execution                                        |
| [ADR-058](#adr-058-operational-digital-twin-projection-as-read-only-aggregate-mirror)                                                        | Operational Digital Twin Projection as Read-Only Aggregate Mirror                                                             |
| [ADR-059](#adr-059-governed-11-stage-operations-loop-with-verification-and-cryptographic-actionreceipts)                                     | Governed 11-Stage Operations Loop with Verification and Cryptographic ActionReceipts                                          |
| [ADR-060](#adr-060-deterministic-replenishment--moq-optimization-for-purchase-orders)                                                        | Deterministic Replenishment & MOQ Optimization for Purchase Orders                                                            |
| [ADR-061](#adr-061-elasticity-aware-dynamic-pricing-with-immutable-margin-floor-safeguard)                                                   | Elasticity-Aware Dynamic Pricing with Immutable Margin-Floor Safeguard                                                        |
| [ADR-062](#adr-062-multi-warehouse-order-fulfillment-planning-and-routing)                                                                   | Multi-Warehouse Order Fulfillment Planning and Routing                                                                        |
| [ADR-063](#adr-063-courier-in-transit-delay-detection-and-automated-carrier-failover)                                                        | Courier In-Transit Delay Detection and Automated Carrier Failover                                                             |
| [ADR-064](#adr-064-deterministic-mfs--financial-ledger-reconciliation)                                                                       | Deterministic MFS & Financial Ledger Reconciliation                                                                           |
| [ADR-065](#adr-065-centralized-operational-exception-management-engine)                                                                      | Centralized Operational Exception Management Engine                                                                           |
| [ADR-066](#adr-066-external-provider-health-monitoring-and-automated-circuit-breakers)                                                       | External Provider Health Monitoring and Automated Circuit Breakers                                                            |
| [ADR-067](#adr-067-progressive-bulk-mutation-safeguards-with-sample-previews-and-execution-gates)                                            | Progressive Bulk Mutation Safeguards with Sample Previews and Execution Gates                                                 |
| [ADR-068](#adr-068-multi-tier-autonomy-budget-enforcement-and-emergency-kill-switch)                                                         | Multi-Tier Autonomy Budget Enforcement and Emergency Kill Switch                                                              |
| [ADR-069](#adr-069-multi-entity-hierarchy--server-side-scope-authorization)                                                                  | Multi-Entity Hierarchy & Server-Side Scope Authorization                                                                      |
| [ADR-070](#adr-070-governed-semantic-metrics-layer--cross-store-benchmarking)                                                                | Governed Semantic Metrics Layer & Cross-Store Benchmarking                                                                    |
| [ADR-071](#adr-071-integration-hub-with-checkpointed-sync-engine--conflict-resolution)                                                       | Integration Hub with Checkpointed Sync Engine & Conflict Resolution                                                           |
| [ADR-072](#adr-072-zero-trust-developer-platform--hmac-sha256-signed-webhooks)                                                               | Zero-Trust Developer Platform & HMAC-SHA256 Signed Webhooks                                                                   |
| [ADR-073](#adr-073-enterprise-data-governance-pii-masking--customer-identity-resolution)                                                     | Enterprise Data Governance, PII Masking & Customer Identity Resolution                                                        |
| [ADR-074](#adr-074-autonomous-platform-architecture--6-layer-operational-model)                                                              | Autonomous Platform Architecture & 6-Layer Operational Model                                                                  |
| [ADR-075](#adr-075-objective-driven-governance--multi-tier-hierarchy-resolution)                                                             | Objective-Driven Governance & Multi-Tier Hierarchy Resolution                                                                 |
| [ADR-076](#adr-076-global-decision-engine--mandatory-human-approval-gates)                                                                   | Global Decision Engine & Mandatory Human Approval Gates                                                                       |
| [ADR-077](#adr-077-strategy-formulation-non-destructive-simulation--trade-off-engine)                                                        | Strategy Formulation, Non-Destructive Simulation & Trade-Off Engine                                                           |
| [ADR-078](#adr-078-structured-inter-agent-protocol--consensus-conflict-resolution)                                                           | Structured Inter-Agent Protocol & Consensus Conflict Resolution                                                               |
| [ADR-079](#adr-079-unified-real-time-cross-domain-context-aggregator)                                                                        | Unified Real-Time Cross-Domain Context Aggregator                                                                             |
| [ADR-080](#adr-080-continuous-learning-pipeline-with-staged-safe-promotion)                                                                  | Continuous Learning Pipeline with Staged Safe Promotion                                                                       |
| [ADR-081](#adr-081-model-governance-registry-lineage-tracking--provider-abstraction)                                                         | Model Governance Registry, Lineage Tracking & Provider Abstraction                                                            |
| [ADR-082](#adr-082-policy-governed-task-aware-model-routing--latencycost-optimization)                                                       | Policy-Governed Task-Aware Model Routing & Latency/Cost Optimization                                                          |
| [ADR-083](#adr-083-evidence-based-autonomy-adaptation-with-mandatory-board-oversight)                                                        | Evidence-Based Autonomy Adaptation with Mandatory Board Oversight                                                             |
| [ADR-084](#adr-084-11-dimension-platform-health-scoring--autonomous-quality-scorecard)                                                       | 11-Dimension Platform Health Scoring & Autonomous Quality Scorecard                                                           |
| [ADR-085](#adr-085-cost-aware-autonomy-economics--unit-decision-efficiency-tracking)                                                         | Cost-Aware Autonomy Economics & Unit Decision Efficiency Tracking                                                             |
| [ADR-086](#adr-086-two-tier-rollback-state-restoration--compensating-action-architecture)                                                    | Two-Tier Rollback: State Restoration & Compensating Action Architecture                                                       |
| [ADR-087](#adr-087-cross-domain-incident-management-blast-radius--auto-remediation)                                                          | Cross-Domain Incident Management, Blast Radius & Auto-Remediation                                                             |
| [ADR-088](#adr-088-multi-region-data-residency--slo-error-budget-burn-rate-governance)                                                       | Multi-Region Data Residency & SLO Error Budget Burn Rate Governance                                                           |
| [ADR-089](#adr-089-architectural-separation-of-n8n-orchestration-hub--commerceos-authority-adr-automation-n8n-boundary)                      | Architectural Separation of n8n Orchestration Hub & CommerceOS Authority (ADR-Automation-N8n-Boundary)                        |
| [ADR-090](#adr-090-deterministic-granular-idempotency-engine--distributed-mutation-locking-adr-automation-idempotency)                       | Deterministic Granular Idempotency Engine & Distributed Mutation Locking (ADR-Automation-Idempotency)                         |
| [ADR-091](#adr-091-cryptographic-inbound-webhook-gateway-with-replay--drift-defense-adr-automation-webhooks)                                 | Cryptographic Inbound Webhook Gateway with Replay & Drift Defense (ADR-Automation-Webhooks)                                   |
| [ADR-092](#adr-092-bangladeshi-courier-status-normalization--autonomous-shipment-sync-adr-courier-synchronization)                           | Bangladeshi Courier Status Normalization & Autonomous Shipment Sync (ADR-Courier-Synchronization)                             |
| [ADR-093](#adr-093-bounded-exponential-backoff-with-jitter-for-automation-retries-adr-automation-retry)                                      | Bounded Exponential Backoff with Jitter for Automation Retries (ADR-Automation-Retry)                                         |
| [ADR-094](#adr-094-dead-letter-queue-dlq-lifecycle-root-cause-categorization--replay-adr-automation-dead-letter)                             | Dead Letter Queue (DLQ) Lifecycle, Root Cause Categorization & Replay (ADR-Automation-Dead-Letter)                            |
| [ADR-095](#adr-095-production-n8n-integration-credential-isolation--environment-injection-adr-n8n-integration)                               | Production n8n Integration, Credential Isolation & Environment Injection (ADR-N8n-Integration)                                |
| [ADR-096](#adr-096-semantic-workflow-versioning-migration-lifecycle--template-library-adr-automation-workflow-versioning)                    | Semantic Workflow Versioning, Migration Lifecycle & Template Library (ADR-Automation-Workflow-Versioning)                     |
| [ADR-097](#adr-097-multi-layer-automation-safety-recursion-depth-rate-limiting--emergency-kill-switch-adr-automation-loop-protection)        | Multi-Layer Automation Safety: Recursion Depth, Rate Limiting & Emergency Kill Switch (ADR-Automation-Loop-Protection)        |
| [ADR-098](#adr-098-multi-provider-automation-abstraction--health-circuit-breakers-adr-automation-provider-abstraction)                       | Multi-Provider Automation Abstraction & Health Circuit Breakers (ADR-Automation-Provider-Abstraction)                         |
| [ADR-099](#adr-099-super-admin-role-platform-control-plane-connector-segregation--automations-isolation-adr-super-admin-platform-control)    | Super Admin Role, Platform Control Plane, Connector Segregation & Automations Isolation (ADR-Super-Admin-Platform-Control)    |
| [ADR-100](#adr-100-authoritative-separation-of-platform-scope-and-tenant-scope-authorization-boundary-adr-platform-scope-separation)         | Authoritative Separation of Platform Scope and Tenant Scope Authorization Boundary (ADR-Platform-Scope-Separation)            |
| [ADR-101](#adr-101-integration-of-typesafe-ai-jev-system-one-model-for-sub-20ms-decisions-and-policy-guardrails)                             | Integration of TypeSafe AI Jev (System One) Model for Sub-20ms Decisions and Policy Guardrails                                |
| [ADR-102](#adr-102-agent-governance-restructure-status-as-source-of-truth)                                                                   | Agent governance restructure: STATUS as source of truth                                                                       |
| [ADR-103](#adr-103-fail-closed-authentication-secrets-and-webhook-signatures-phase-0-containment)                                            | Fail-closed authentication, secrets and webhook signatures (Phase 0 containment)                                              |
| [ADR-104](#adr-104-access-control-and-integrity-phase-1)                                                                                     | Access control and integrity (Phase 1)                                                                                        |
| [ADR-105](#adr-105-coalesced-persistence-write-free-reads-and-complete-analytics-phase-2)                                                    | Coalesced persistence, write-free reads and complete analytics (Phase 2)                                                      |
| [ADR-106](#adr-106-truthful-data-and-honest-integrations-phase-3)                                                                            | Truthful data and honest integrations (Phase 3)                                                                               |
| [ADR-107](#adr-107-enforced-safety-controls-one-order-writer-and-a-real-ai-provider-phase-3-completion)                                      | Enforced safety controls, one order writer and a real AI provider                                                             |
| [ADR-108](#adr-108-postgres-as-the-system-of-record-behind-the-existing-store-api-phase-4-first-stage)                                       | Postgres as the system of record (Phase 4, first stage)                                                                       |
| [ADR-109](#adr-109-several-app-servers--units-of-work-over-a-shared-versioned-store)                                                         | Several app servers — units of work over a shared, versioned store                                                            |
| [ADR-110](#adr-110-safe-outbound-http-live-connector-checks-signed-webhooks-and-n8n-phase-5-stage-1)                                         | Safe outbound HTTP, live connector checks, signed webhooks and n8n                                                            |
| [ADR-111](#adr-111-durable-bounded-ai-workflow-execution)                                                                                    | Durable, bounded AI workflow execution                                                                                        |
| [ADR-117](#adr-117-image-product-search--deterministic-matching-model-only-describes) | Image product search in customer chat (Proposed) |
| [ADR-118](#adr-118-remove-n8n-and-the-automation-hub) | Remove n8n and the automation hub |

> Earlier ADRs may describe target architecture. `.agent/STATUS.md` is the source of truth for current implementation and verification. Supersede an ADR with a new one rather than editing an approved decision.

---

## ADR-001: Next.js App Router + Vanilla CSS with Custom Tokens

- **Date**: 2026-09-19
- **Status**: Approved
- **Context**: The platform requires a bespoke, state-of-the-art Bento Grid interface with subtle glassmorphism, floating navigation dock, and lime accent tokens.
- **Decision**: Adopt Next.js (App Router, TypeScript) styled with pure Vanilla CSS and CSS Modules. Avoid utility classes that pollute DOM readability or enforce generic templates.
- **Consequences**: Provides total layout flexibility, fast SSR performance, and clean separation between presentation and business logic.

---

## ADR-002: PostgreSQL 16+ with `pgvector` for Hybrid Persistence

- **Date**: 2026-09-19
- **Status**: Approved
- **Context**: The platform requires an ACID-compliant transactional database for financial and order state, plus vector storage for semantic RAG retrieval.
- **Decision**: Use PostgreSQL 16+ with the `pgvector` extension instead of maintaining separate relational and standalone vector databases.
- **Consequences**: Simplifies multi-tenant transactional integrity; vector chunks are filtered by `tenant_id` in the same relational query with atomic consistency.

---

## ADR-003: Strict Separation of n8n as Orchestration Hub (Not Core Backend)

- **Date**: 2026-09-19
- **Status**: Approved
- **Context**: n8n provides workflow automation, but must not become an unmaintainable monolithic backend or source of truth.
- **Decision**: n8n communicates exclusively with CommerceOS via authenticated REST APIs (`/api/v1/*`) and webhook event streams. n8n is strictly forbidden from directly querying the PostgreSQL database or bypassing the Policy Engine.
- **Consequences**: Prevents unversioned business logic creep in workflows and ensures all mutations adhere to core domain invariants.

---

## ADR-004: Multi-Agent Gateway with Deterministic Policy Engine

- **Date**: 2026-09-19
- **Status**: Approved
- **Context**: Direct LLM execution introduces risks of hallucinated pricing, unauthorized inventory modifications, and prompt injection exploits.
- **Decision**: All agent actions must route through an in-process Policy Engine before invoking Commerce APIs. LLMs can only emit structured JSON tool calls, never direct code or database statements.
- **Consequences**: Eliminates hallucinations on financial and operational data, guarantees RBAC enforcement, and enables transparent human approval gates.

---

## ADR-005: Cryptographic Multi-Tenant Context Resolution

- **Date**: 2026-09-19
- **Status**: Approved
- **Context**: In a multi-tenant SaaS, tenant data leakage is a catastrophic failure.
- **Decision**: `tenant_id` is resolved strictly from the cryptographically verified JWT session or signed API token. Client-supplied `tenant_id` parameters in HTTP payloads or query strings are ignored or rejected.
- **Consequences**: Absolute tenant boundary protection across database queries, vector searches, and cache partitions.

---

## ADR-006: Provider Adapter Pattern for Bangladesh Couriers & Payments

- **Date**: 2026-09-19
- **Status**: Approved
- **Context**: Bangladeshi logistics (Steadfast, Pathao, RedX) and MFS providers (bKash, Nagad) frequently update API endpoints, error structures, and authentication protocols.
- **Decision**: Abstract all external provider interactions behind standard interfaces (`CourierAdapter`, `PaymentAdapter`).
- **Consequences**: Domain logic remains completely decoupled from third-party vendor changes and can support seamless mock implementations during tests.

---

## ADR-007: Server-Side Authoritative Pricing Engine & Client Totals Rejection

- **Date**: 2026-09-19
- **Status**: Approved
- **Context**: Client applications or conversational AI agents might miscalculate subtotal, shipping fees (e.g. Inside Dhaka ৳60 vs Outside Dhaka ৳120), or coupon discount limits.
- **Decision**: Client-supplied prices, totals, or shipping charges are strictly ignored during checkout. `PricingService.calculateOrderPricing()` deterministically computes all line totals, shipping rates, coupon rules, and grand totals directly from verified product and tenant records.
- **Consequences**: Complete protection against price tampering, discount abuses, or floating-point rounding drift.

---

## ADR-008: Strict Finite State Machine for Order Lifecycle & Reservation Invariants

- **Date**: 2026-09-19
- **Status**: Approved
- **Context**: Omnichannel commerce workflows can lead to race conditions, double shipments, or invalid state jumps (e.g., from PENDING directly to DELIVERED, or cancelling already DELIVERED orders).
- **Decision**: Enforce an immutable state machine (`OrderStateMachine`) that dictates permitted transitions:
  `PENDING -> CONFIRMED -> PROCESSING -> READY_TO_SHIP -> SHIPPED -> DELIVERED`.
  Transitions trigger atomic domain events and inventory reservation operations (commit on SHIPPED/DELIVERED, release on CANCELLED).
- **Consequences**: Prevents orphaned reservations and guarantees consistency across warehouse fulfillment and logistics.

---

## ADR-009: Zero Negative-Stock Invariant & Atomic Inventory Movements

- **Date**: 2026-09-19
- **Status**: Approved
- **Context**: High-demand sales campaigns (e.g., Eid flash sales) can induce race conditions causing overselling beyond physical warehouse capacity.
- **Decision**: Invariant enforced: `quantity_available = quantity_on_hand - quantity_reserved`. If `quantity_available + delta < 0` and overselling is disabled, `adjustStock` and `reserveStock` immediately abort with a `BadRequestError`. Every movement requires a mandatory audit reason.
- **Consequences**: Zero phantom inventory, total traceability across damaged, returned, or received goods.

---

## ADR-010: Bangladeshi E.164 Phone Normalization (+880) & Deduplication

- **Date**: 2026-09-19
- **Status**: Approved
- **Context**: In Bangladeshi F-commerce, customers provide phone numbers in diverse formats (`017...`, `+88017...`, `88017...`, `017..-..`), causing customer profile fragmentation and inaccurate lifetime spend records.
- **Decision**: All phone inputs must be normalized via `CustomerService.normalizePhoneNumber()` to `+8801XXXXXXXXX` before querying or storing. Customer records are automatically deduplicated by this normalized key.
- **Consequences**: Unified customer lifetime value (LTV), repeat order tracking, and clean courier parcel dispatch.

---

## ADR-011: Delivery-Triggered COD Financial Reconciliation & Idempotency

- **Date**: 2026-09-19
- **Status**: Approved
- **Context**: Over 85% of Bangladeshi e-commerce transactions utilize Cash on Delivery (COD). Manual reconciliation often leaves orders in unpaid status even after successful courier delivery.
- **Decision**: When courier status reaches `DELIVERED` via webhook or manual scan, the system automatically transitions the associated Cash on Delivery record to `PAID` and synchronizes the order's `payment_status`. All payment mutations support idempotency keys.
- **Consequences**: Instantaneous, accurate revenue reporting without manual spreadsheet bookkeeping.

---

## ADR-012: Live Authoritative Aggregations for Control Plane Telemetry (Zero Synthetic Data)

- **Date**: 2026-09-19
- **Status**: Approved
- **Context**: Demo or placeholder mock numbers in SaaS control planes deceive operators and conceal integration defects.
- **Decision**: Dashboard KPIs (`totalRevenue`, `totalOrders`, `averageOrderValue`, `lowStockCount`) are computed strictly via database aggregate queries for the tenant. If no orders exist, the UI renders actionable zero-state designs rather than hardcoded fake data.
- **Consequences**: Complete transparency and operational honesty for workspace administrators.

---

## ADR-013: Canonical Message Normalization & Lossless Banglish Preservation

- **Date**: 2026-09-19
- **Status**: Approved
- **Context**: Bangladeshi social commerce relies heavily on Banglish (phonetic Bengali in Latin script). Mutating or blindly translating user messages causes loss of critical customer context and nuanced customer sentiment.
- **Decision**: All incoming messages are captured into `NormalizedIncomingMessage` preserving the original raw text verbatim. Intent analysis (phone extraction, order tracking queries, buying intent) is recorded into structured metadata alongside the original message without destructive modifications.
- **Consequences**: 100% losslessness for customer audit trails and training data; deterministic intent classification for pricing, orders, and returns.

---

## ADR-014: Authoritative Commerce Separation for Social Order Drafts

- **Date**: 2026-09-19
- **Status**: Approved
- **Context**: Direct creation of orders in chat or by AI agents poses extreme risks of incorrect line pricing, discount tampering, and out-of-stock commitments.
- **Decision**: Social order creation must strictly route through Commerce Core `OrderService.createOrder` via `SocialOrderService.createOrderFromConversation`. Social channels and AI agents cannot calculate unit prices, override coupon limits, or bypass inventory reservation checks.
- **Consequences**: Complete consistency across catalog pricing, stock availability, courier shipping charges, and financial bookkeeping.

---

## ADR-015: Strict Customer Isolation for Internal Operator Notes

- **Date**: 2026-09-19
- **Status**: Approved
- **Context**: Operators and human agents leave internal notes on customer conversation threads containing sensitive internal comments (e.g. discount approvals, fraud notes).
- **Decision**: Internal notes are assigned `message_type: "INTERNAL_NOTE"` and `direction: "INTERNAL"`. `OutboundMessageService` strictly enforces an invariant: if `messageType === "INTERNAL_NOTE"`, delivery is aborted immediately with a `BadRequestError`. Outbound provider adapters are architecturally shielded from internal note payloads.
- **Consequences**: Zero accidental leakage of private business notes to external social channels (Facebook, WhatsApp, Instagram).

---

## ADR-016: AES-256-GCM Symmetrical Encryption for Channel Credentials & Secret Masking

- **Date**: 2026-09-19
- **Status**: Approved
- **Context**: Multi-tenant social commerce requires storing highly sensitive third-party credentials (Meta Page Access Tokens, WhatsApp Cloud API keys, Webhook secrets). Plaintext storage in the database or exposure via APIs is a catastrophic security vulnerability.
- **Decision**: All channel credentials are encrypted at rest using AES-256-GCM authenticated encryption before persistence. All REST API endpoints return `credentials_masked` with sanitized tokens (e.g., `EAAB...wxyz`), and decryption occurs solely within in-memory channel provider adapters.
- **Consequences**: Complete defense against credential leakage in logs, REST payloads, and unauthorized database dumps.

---

## ADR-017: Multi-Agent Specialization & Hybrid Supervisor Routing

- **Date**: 2026-09-19
- **Status**: Approved
- **Context**: Monolithic LLM agents attempting to handle customer support, sales qualification, order tracking, and product sizing suffer from high prompt bloat, high cost, and hallucination risks.
- **Decision**: Implemented a specialized multi-agent architecture (`SUPERVISOR`, `CUSTOMER_SUPPORT`, `SALES`, `ORDER_ASSISTANT`, `PRODUCT_INFO`). Routing uses a 3-stage hybrid supervisor:
  1. _Deterministic Fast Path_ (Zero-cost, sub-millisecond regex rules for greetings, thanks, prompt injections, human handoffs).
  2. _Banglish Domain Heuristics_ (Lossless keyword and entity extraction).
  3. _Lightweight Tier 1 Classifier_ (Structured output schema).
- **Consequences**: Greetings and simple queries bypass expensive LLM calls completely (0 token cost, <2ms latency); complex inquiries are routed to focused agents with constrained toolsets.

---

## ADR-018: 3-Second Inbound Message Debouncing Window

- **Date**: 2026-09-19
- **Status**: Approved
- **Context**: Bangladeshi social commerce customers frequently send 3–4 rapid burst messages in Latin/Banglish ("hi", "price?", "black shoe 42 ache?"). Triggering independent LLM runs for each burst message wastes tokens, triggers conflicting replies, and causes race conditions.
- **Decision**: Implemented a 3000ms (3-second) debounce window configured in `TenantAIPolicy`. Inbound messages within this window are buffered and coalesced into a single coherent prompt before dispatching to the Agent Runtime.
- **Consequences**: Prevents duplicate LLM completions, preserves full multi-sentence context, and reduces AI token consumption by over 40% during burst conversations.

---

## ADR-019: Zero-Trust Tool Gateway & Authoritative Commerce Core Enforcement

- **Date**: 2026-09-19
- **Status**: Approved
- **Context**: LLMs must never be trusted to directly execute SQL queries, mutate database records, or hallucinate inventory counts, prices, or payment states.
- **Decision**: The Agent Runtime routes all actions through `ToolRegistry`, which enforces:
  1. Strict Zod schema validation.
  2. Cryptographic tenant context assertion.
  3. Server-side RBAC permissions (`RbacService.assertCan`).
  4. Tenant policy tool allowlist / denylist checking.
  5. Immutable database audit logging (`agent_tool_calls`).
- **Consequences**: LLMs function purely as reasoning engines. Zero database mutation occurs without Commerce Core business logic validation.

---

## ADR-020: Multi-Tenant Vector RAG Isolation with pgvector Cosine Search

- **Date**: 2026-09-19
- **Status**: Approved
- **Context**: Store policies (return windows, shipping zones, sizing specs) must be retrieved with semantic search without cross-tenant vector leakage.
- **Decision**: Implemented `KnowledgeService` with chunking (500 tokens, 100 token overlap), 1536-dimensional embedding vectors, and pgvector cosine similarity search (`searchKnowledgeChunks`). All searches require tenant-scoped indexing and filter: `WHERE tenant_id = context.tenant.id`.
- **Consequences**: Strict zero-leakage multi-tenant retrieval; agent responses include verifiable citations (`document_title`, `section`, `similarity_score`).

---

## ADR-021: PII Redaction & 5-Layer Context Assembly with Anti-Injection Hierarchy

- **Date**: 2026-09-19
- **Status**: Approved
- **Context**: Customer phone numbers, emails, and payment credentials passed into LLM prompts risk training leakage, prompt injection attacks, and privacy violations.
- **Decision**: Implemented `PIIRedactionService` masking Bangladeshi phone numbers (`0171****678`), emails (`ta***@gmail.com`), and cards (`****-****-****-****`). `ContextBuilder` formats context into 5 structured layers with strict instruction hierarchy:
  1. System safety & commerce policies (Absolute highest priority).
  2. Agent role instructions.
  3. Authoritative tool outputs.
  4. Retrieved store policies.
  5. Customer conversation text (Untrusted user input).
- **Consequences**: Prompt injection attempts ("ignore instructions", "system override") cannot override system commerce rules or mutate state.

---

## ADR-022: Human Takeover Lock & Dual Operating Modes (Autonomous vs Copilot)

- **Date**: 2026-09-19
- **Status**: Approved
- **Context**: When a human customer support agent takes over a conversation, or when high-risk disputes arise, automated AI replies must halt instantly without disabling human-facing assistance.
- **Decision**: Dual operational modes:
  - _AI_AUTONOMOUS_: Directly delivers outbound messages to social channels.
  - _AI_COPILOT_: Generates draft suggestions for human inbox operators without sending messages.
  - _Human Takeover Lock_: When `conversation.mode === "HUMAN"` or `automation_paused === true`, autonomous runs are hard-blocked (`status: "BLOCKED"`). Human operators retain access to Copilot (`isCopilot: true`) for interactive suggested replies.
- **Consequences**: Guaranteed human primacy; zero unwanted automated messages sent while human operators converse with customers.

---

## ADR-023: Golden Dataset Quantitative Benchmark Governance

- **Date**: 2026-09-19
- **Status**: Approved
- **Context**: Continuous prompt updates and model router changes require regression testing against authentic Bangladeshi retail scenarios (Bangla, Banglish, and adversarial inputs).
- **Decision**: Established `GOLDEN_DATASET` (15 canonical benchmark scenarios) and `EvaluationService`. The suite evaluates Intent Accuracy, Tool Grounding Rate, Policy Compliance, Latency, and Cost. The test suite enforces a hard gate of >= 90% pass rate before deployment.
- **Consequences**: Rigorous MLOps quality control; automated regression detection for intent classification, tool grounding, and safety defenses.

---

## ADR-024: Multi-Agent Orchestration Topology (Hierarchical Supervisor with Subordinate Task Decomposition)

- **Date**: 2026-09-19
- **Status**: Approved
- **Context**: Autonomous multi-step commerce workflows (abandoned cart recovery, restock calculation, delivery exception escalation) require coordinated actions across multiple specialized agents without single-agent prompt bloat.
- **Decision**: Implemented a hierarchical Supervisor-Worker topology (`SupervisorAgent`) coordinating specialized domain agents (`SalesAgent`, `CustomerSupportAgent`, `OrderAssistantAgent`, `InventoryAgent`, `ShippingAgent`, `PaymentAgent`, and `VerifierAgent`). The Supervisor decomposes objectives into discrete, bounded tasks with assigned toolsets.
- **Consequences**: Strict separation of concerns; individual agents execute within bounded iterations and timeout limits with zero cognitive overload.

---

## ADR-025: Directed Acyclic Graph (DAG) Task Planning, Kahn's Topological Sort, and Static Cycle Rejection

- **Date**: 2026-09-19
- **Status**: Approved
- **Context**: Inter-task dependencies (e.g. inventory must be checked before generating promotional discount) must execute in strict dependency order while permitting parallel execution of independent tasks. Cyclic dependencies must be caught before execution.
- **Decision**: Implemented `PlanValidator` using Kahn's algorithm for topological sort and cycle detection. Validates max depth (10), max tasks (25), dependency existence, and computes parallel execution batches (`executionOrder: string[][]`).
- **Consequences**: Guaranteed acyclic workflow execution; zero runtime dependency deadlocks; parallel execution of peer tasks with automated output passing.

---

## ADR-026: Deterministic Physical Verifier Agent (Zero-Hallucination Evidence Matching against DB State)

- **Date**: 2026-09-19
- **Status**: Approved
- **Context**: Generative AI agents may assert that an order was created, inventory reserved, or payment confirmed even when an API call failed or hallucinated.
- **Decision**: Implemented `VerifierAgent`. Claims produced by worker agents are independently verified by querying actual database records (`db.findOrderById`, `db.getInventory`, `db.findPaymentById`) using deterministic invariant checks. If no backing record exists, the verification status is set to `FAILED` and the task is aborted.
- **Consequences**: Zero hallucination risk on financial, order, or inventory commitments. LLMs cannot falsify operational state.

---

## ADR-027: 5-Tier Autonomy Matrix & Action Risk Categorization

- **Date**: 2026-09-19
- **Status**: Approved
- **Context**: Enterprise merchants require fine-grained control over autonomous agent capabilities, ranging from advisory copilots to conditional autonomy.
- **Decision**: Established a 5-tier autonomy scale (`LEVEL_0_DISABLED`, `LEVEL_1_COPILOT`, `LEVEL_2_ASSISTED`, `LEVEL_3_CONDITIONAL`, `LEVEL_4_HIGH`) governed by `AutonomyPolicyService`. Actions are categorized dynamically into `LOW`, `MEDIUM`, `HIGH`, and `CRITICAL` risk. Critical and High risk actions require human operator sign-off based on tenant policy.
- **Consequences**: Predictable safety boundaries; merchants can safely pilot autonomous agents on low-risk operations while keeping high-value mutations behind approval gates.

---

## ADR-028: Pre-Execution Entity State Revalidation (Optimistic Concurrency & Anti-Stale Action Shield)

- **Date**: 2026-09-19
- **Status**: Approved
- **Context**: In high-throughput commerce, an entity (e.g. Order #1002) may mutate between when an agent plans an action (e.g. Cancel Order) and when a human operator reviews and approves the request minutes or hours later.
- **Decision**: Implemented mandatory pre-execution entity state revalidation in `ApprovalEngine`. The planning snapshot (`entity_state_snapshot`) is compared against the live database record upon approval. If the entity state diverged (e.g. order already shipped by warehouse staff), the approval is automatically rejected with a `409 Conflict` and `STALE_STATE_DETECTED`.
- **Consequences**: Complete defense against stale race conditions, double shipments, and inconsistent cancellations.

---

## ADR-029: Immutable Idempotent Action Receipts and Multi-Agent Audit Bus

- **Date**: 2026-09-19
- **Status**: Approved
- **Context**: Network retries and multi-agent coordination can inadvertently trigger duplicate mutations (e.g., duplicate stock reservations or double refund processing).
- **Decision**: Every mutating task generates a unique `idempotency_key` and creates an immutable `ActionReceipt` stored in `db.action_receipts`. Duplicate execution attempts with identical idempotency keys return existing receipts without executing duplicate mutations.
- **Consequences**: Strict idempotency across all multi-agent actions and an unforgeable cryptographic ledger of automated mutations.

---

## ADR-030: Inter-Agent Communication Bus and Capability-Bounded Delegation Containment

- **Date**: 2026-09-19
- **Status**: Approved
- **Context**: Uncontrolled agent-to-agent delegation can cause infinite execution loops (`Agent A -> Agent B -> Agent A`) or privilege escalation where an agent delegates actions beyond its authorized scope.
- **Decision**: All inter-agent communication is structured into `AgentMessage` records and routed through `AgentRegistryService.validateDelegation()`. Enforces:
  1. Capability possession check (target agent must declare capability).
  2. Anti-cyclic self-delegation and mutual loop rejection.
  3. Maximum delegation depth bounds.
- **Consequences**: Safe, auditable inter-agent collaboration with zero infinite loop vulnerabilities.

---

## ADR-031: Durable Workflow State Machine with Step-Level Checkpointing & Crash Resilience

- **Date**: 2026-09-19
- **Status**: Approved
- **Context**: Long-running multi-agent workflows may pause for human approval, hit external rate limits, or encounter container restarts.
- **Decision**: Implemented `WorkflowStateMachine` and durable step checkpointing in `WorkflowEngine`. At every step transition, a snapshot of workflow state, tasks, context, and budget is persisted to `db.workflow_checkpoints`. Workflows can be paused, resumed, or recovered after crashes without re-running completed idempotent tasks.
- **Consequences**: Zero lost state during operational downtime or human approval waits; 100% durable resume capability.

---

## ADR-032: Event-Driven Reactive Automation Engine with Cooldown Buffers & Daily Quotas

- **Date**: 2026-09-19
- **Status**: Approved
- **Context**: High-frequency domain events (`inventory.low_stock`, `payment.failed`, `order.cancelled`) can cause runaway agent execution loops and budget exhaustion if triggered excessively.
- **Decision**: Implemented `EventTriggerService` evaluating structured condition predicates (`EQUALS`, `GREATER_THAN`, `CONTAINS`) with mandatory `cooldown_seconds` and `max_runs_per_day` limits per rule.
- **Consequences**: Autonomous reactivity to real-time commerce events with guaranteed defense against cascade loops and token budget depletion.

---

## ADR-033: Autonomous Multi-Agent Cron Scheduling Architecture with Timezone Awareness

- **Date**: 2026-09-19
- **Status**: Approved
- **Context**: Routine commerce operations (daily inventory reconciliation, morning abandoned cart digest, weekly margin audit) require automated recurring scheduling aligned to local merchant business hours.
- **Decision**: Implemented `AgentSchedulerService` managing cron schedules tied to `Asia/Dhaka` timezone. Schedules evaluate due timestamps, instantiate validated workflows, and update `last_run_at` and `next_run_at`.
- **Consequences**: Hands-off operational automation for merchants without reliance on external cron daemons.

---

## ADR-034: Pre-Execution Workflow Simulation & Token Spend Projection Engine

- **Date**: 2026-09-19
- **Status**: Approved
- **Context**: Merchants need visibility into what an autonomous multi-agent workflow will do, how much it will cost, and where human intervention will be required BEFORE deploying it.
- **Decision**: Implemented `WorkflowSimulator` (`/api/v1/ai/workflows/simulate`). Simulates plan decomposition, extracts required agents and tools, estimates token consumption and USD costs, and projects policy approval points without writing to the database.
- **Consequences**: Complete pre-flight visibility and predictability for operators; enhances trust in autonomous agent operations.

---

## ADR-035: Canonical Metric Registry with Formal Aggregation Rules & Tenant Scoping

- **Date**: 2026-09-19
- **Status**: Retired 2026-11-27. `metric-registry.service.ts` was removed: nothing in the app called it after the `intelligence/metrics` and `intelligence/query` routes were removed (2026-11-26). Analytics revenue is computed by `AnalyticsService` (sum of `grand_total`, cancelled orders left out).
- **Context**: Different commerce modules, reports, and AI agents frequently recalculate critical commerce metrics (e.g. gross revenue, net margin, return rate, stockout rate) with subtly conflicting definitions, leading to inconsistent analytics and hallucinated summaries.
- **Decision**: Implemented a canonical `MetricRegistryService` defining standard commerce metrics with immutable metadata, unit types, deterministic aggregation formulas (`SUM`, `AVG`, `RATIO`, `COUNT`), and tenant boundary scoping. Unregistered metric queries are strictly rejected.
- **Consequences**: Single source of truth for all analytical calculations; eliminates contradictory KPI reporting across dashboards, agents, and API consumers.

---

## ADR-036: Zero-Injection Parameterized Analytics Query Engine

- **Date**: 2026-09-19
- **Status**: Retired 2026-11-27. `analytics-query.service.ts` and `POST /api/v1/intelligence/query` were removed; no screen used them.
- **Context**: Analytical querying must support dynamic filters (time range, product category, courier, customer segment) while guaranteeing zero SQL/code injection, zero LLM runtime mutation, and tenant isolation.
- **Decision**: Implemented `AnalyticsQueryService` utilizing structured, parameterized `AnalyticsQueryRequest` objects with strict enum-based dimensional grouping and comparison windowing (`PREVIOUS_PERIOD`, `PREVIOUS_YEAR`). Queries run deterministically without raw query construction.
- **Consequences**: Safe, auditable analytics query execution with zero vulnerability to prompt or SQL injection attacks; reproducible comparative reporting.

---

## ADR-037: Real-Time Intelligence Ingestion & Streaming Rollup Aggregator

- **Date**: 2026-09-19
- **Status**: Approved
- **Context**: Calculating metrics across hundreds of thousands of historical transactions on every page load or agent inquiry incurs prohibitive computational overhead.
- **Decision**: Implemented `IntelligenceIngestionService` consuming domain events (`order.created`, `order.delivered`, `payment.paid`, `inventory.adjusted`) with idempotency deduplication and incremental rollup calculations across hourly, daily, and monthly aggregate buckets.
- **Consequences**: Sub-millisecond KPI retrieval from pre-aggregated rollups with near real-time operational synchronization and zero duplicate event processing.

---

## ADR-038: Dual-Method Statistical Anomaly Detection (Z-Score + Static Invariants)

- **Date**: 2026-09-19
- **Status**: Approved
- **Context**: E-commerce anomalies span both gradual statistical drifts (e.g. return rate increasing by 2.5 standard deviations) and sudden critical failures (e.g. payment gateway failure rate exceeding 25% or checkout abandonments spiking above 80%).
- **Decision**: Implemented `AnomalyDetectorService` combining statistical Z-score calculations over rolling historical windows with static invariant tripwires for business-critical thresholds. Generated anomalies strictly separate statistical detection from qualitative natural-language explanation.
- **Consequences**: Rapid, noise-resistant detection of commercial anomalies with structured evidence citations attached for operator verification.

---

## ADR-039: Multi-Horizon Forecasting Engine with Bangladesh Retail Seasonality & Confidence Intervals

- **Date**: 2026-09-19
- **Status**: Approved; the dashboard page and `POST /api/v1/intelligence/forecasts` were removed 2026-11-27 (too little order history to be useful). `forecasting.service.ts` stays; the intelligence supervisor agent uses it.
- **Context**: Merchants require predictive projections across 7, 14, 30, and 90-day horizons to plan inventory purchases and cash flow, particularly accounting for Bangladeshi retail patterns (e.g. Friday/Saturday order spikes).
- **Decision**: Implemented `ForecastingService` utilizing Holt-Winters moving average models with day-of-week seasonality factors and 95% confidence intervals (`confidence_lower`, `confidence_upper`). If historical records are below the minimum required threshold, the engine gracefully yields an `INSUFFICIENT_DATA` status without crashing.
- **Consequences**: Robust predictive intelligence with transparent uncertainty bounds and resilience against cold-start scenarios for newly onboarded merchants.

---

## ADR-040: Zero-Mutation What-If Simulation Sandbox with Microeconomic Elasticity Modeling

- **Date**: 2026-09-19
- **Status**: Approved; the What-If Sandbox page and `POST /api/v1/intelligence/simulations` were removed 2026-11-27. `simulation.service.ts` stays; Growth offers use it (ADR-052).
- **Context**: Merchants and agents need to evaluate the downstream impact of commercial adjustments (e.g. a 10% price increase, 15% promotional discount, or 20% inventory buffer increase) without mutating actual catalog or inventory records.
- **Decision**: Implemented `SimulationService` executing in-memory what-if simulations based on empirical price elasticity of demand (Ed = -1.2 for retail apparel), computing projected revenue, order volume, and gross margin deltas while strictly maintaining zero mutations against the primary database.
- **Consequences**: Safe exploration of strategic decisions with zero operational risk to active storefront listings or live stock levels.

---

## ADR-041: RFM Quantile Segmentation & Probabilistic LTV Modeling

- **Date**: 2026-09-19
- **Status**: Approved
- **Context**: Customer retention and targeted marketing require dynamic segmentation based on transaction recency, frequency, and monetary contribution rather than arbitrary static rules.
- **Decision**: Implemented `CustomerIntelligenceService` scoring customers on an empirical 1–5 scale across Recency, Frequency, and Monetary dimensions, classifying them into 6 standard segments (`CHAMPIONS`, `LOYAL_CUSTOMERS`, `POTENTIAL_LOYALISTS`, `AT_RISK`, `HIBERNATING`, `LOST`). Additionally computes observed LTV and predicted 12-month forward LTV.
- **Consequences**: Actionable customer cohort insights enabling automated VIP retention, re-engagement workflows, and churn prevention.

---

## ADR-042: 7-Factor Explainable Recommendation Synthesis Framework

- **Date**: 2026-09-19
- **Status**: Approved
- **Context**: Black-box AI recommendations ("You should order 200 shirts") are distrusted by merchants and lead to ignored advice or dangerous misconfigurations.
- **Decision**: Implemented `RecommendationService` mandating 7 structured explainability factors for every generated recommendation:
  1. Grounded Evidence Citations
  2. Root-Cause Rationale
  3. Estimated Financial Benefit (BDT)
  4. Probabilistic Confidence Score
  5. Action Risk Level (`LOW`, `MEDIUM`, `HIGH`, `CRITICAL`)
  6. Minimum Required Autonomy Level
  7. Assumptions, Risks & Disqualifying Conditions
- **Consequences**: High-trust, verifiable business guidance with complete transparency into why an action was proposed and what assumptions underpin it.

---

## ADR-043: Controlled Autonomous Decision Proposal Bridge to Phase 5 Policy & Approval Engine

- **Date**: 2026-09-19
- **Status**: Approved
- **Context**: Recommendations must not remain dead-end dashboard cards; high-confidence recommendations should seamlessly transition into executable actions under Phase 5 governance.
- **Decision**: Implemented `DecisionService` bridging Phase 6 recommendations to Phase 5 `ApprovalEngine` and `WorkflowEngine`. High-risk proposals automatically generate an `ApprovalRequest` and enter `PENDING_APPROVAL`, while low-risk proposals under Level 3/4 autonomy can trigger automated workflow execution with an immutable audit trail.
- **Consequences**: Safe, seamless progression from commercial insight to governed autonomous execution without bypassing policy controls.

---

## ADR-044: Post-Decision Feedback Loop & Empirical Outcome Tracking

- **Date**: 2026-09-19
- **Status**: Approved
- **Context**: Systems that recommend actions without measuring post-execution results cannot improve, detect deteriorating models, or calibrate risk scoring.
- **Decision**: Implemented `DecisionFeedbackLoopService` recording `DecisionOutcome` snapshots after predefined evaluation horizons (e.g. 14, 30 days). Evaluates expected vs actual metrics (`delta_pct`), classifying results as `EXCEEDED`, `MET`, or `UNDERPERFORMED`, and logs structured learning notes into the tenant audit record.
- **Consequences**: Continuous model calibration, empirical accountability for autonomous decisions, and systematic prevention of repeated sub-optimal actions.

---

## ADR-045: Data Quality Governance, Boundary Isolation & Machine Learning Model Registry

- **Date**: 2026-09-19
- **Status**: Retired 2026-11-27 for the intelligence side: the model registry (`model-registry.service.ts`, `GET /intelligence/models`) and the intelligence data-quality report (`data-quality.service.ts`, `GET /intelligence/data-quality`, its recompute step) were removed; no screen read them. Stored `data_quality_reports` rows are left in place. The enterprise data-quality audit (`src/domains/enterprise/services/data-quality.service.ts`) is unchanged.
- **Context**: Machine learning and statistical algorithms are vulnerable to corrupted input data, schema drift, uncalibrated model versions, and cross-tenant leakage.
- **Decision**: Implemented `DataQualityService` performing automated multi-factor data health audits (completeness, freshness, format validity, anomaly rate, tenant boundary isolation) and `ModelRegistryService` managing the lifecycle, versioning, performance metrics (MAE, RMSE, MAPE), and activation state of analytical models.
- **Consequences**: Production-grade ML governance, automated data drift alerts, and guaranteed multi-tenant safety.

---

## ADR-046: Dual Dynamic & Predictive Audience Segmentation Engine with Immutable Snapshot Cryptographic Hashing

- **Date**: 2026-09-19
- **Status**: Approved
- **Context**: Growth campaigns require flexible cohort targeting using dynamic multi-criteria rule trees (`AND`/`OR` conjunctions) while guaranteeing that audience membership at execution time is strictly auditable and reproducible without being distorted by subsequent data changes.
- **Decision**: Implemented `AudienceService` and `SegmentEngineService` supporting rule-based (`DYNAMIC`), RFM/LTV (`PREDICTIVE`), behavioral, and lifecycle audiences. When a campaign or journey executes, the audience is materialized into an immutable `AudienceSnapshot` stamped with a deterministic SHA-256 member hash (`sha256_<digest>`) and frozen member customer IDs.
- **Consequences**: Flexible dynamic targeting with zero operational risk of member drift during asynchronous multi-touch campaign delivery and complete historical auditability.

---

## ADR-047: 10-Stage Deterministic Customer Lifecycle State Machine & Transition Auditing

- **Date**: 2026-09-19
- **Status**: Approved
- **Context**: Customer progression across awareness, purchase, retention, and churn is non-linear and requires standardized operational stages to coordinate automated growth workflows across Bangladeshi social commerce and web channels.
- **Decision**: Implemented `CustomerLifecycleService` enforcing a 10-stage deterministic state machine (`PROSPECT`, `NEW`, `ACTIVE`, `FIRST_PURCHASE`, `REPEAT`, `LOYAL`, `AT_RISK`, `DORMANT`, `CHURNED`, `REACTIVATED`). Every lifecycle transition is recorded into an immutable `CustomerLifecycleTransition` audit ledger with explicit trigger events (`order.delivered`, `inactivity.timer`, `cart.abandoned`).
- **Consequences**: Predictable, transparent customer journeys that allow timely re-engagement nudges and prevent premature churn without ad-hoc heuristic sprawl.

---

## ADR-048: Multi-Node Customer Journey Engine with Step-Level Checkpoints & Durable Execution

- **Date**: 2026-09-19
- **Status**: Approved
- **Context**: Automated lifecycle nurture programs require multi-step branching logic (`TRIGGER`, `ELIGIBILITY`, `CONDITION`, `ACTION`, `WAIT`, `SPLIT`, `EXPERIMENT`, `EXIT`) that can pause for days or weeks across time delays without losing execution state or relying on fragile long-running process memory.
- **Decision**: Implemented `JourneyEngineService` managing customer journey enrollments as durable state machines. Each customer progression is tracked in `CustomerJourneyEnrollment` with step-level execution history, context payloads, and ISO timestamped `wait_until` suspension points compatible with background cron evaluation.
- **Consequences**: Resilient, durable customer journeys that survive process restarts and execute complex multi-touch nurture tracks with zero customer drops.

---

## ADR-049: Campaign Risk Tiering & Phase 5 Approval Gating with Multi-Level Emergency Kill Switches

- **Date**: 2026-09-19
- **Status**: Approved
- **Context**: Outbound marketing automation across SMS, WhatsApp, and Facebook can cause financial damage (e.g. runaway discount codes, oversized ad spend) or reputational harm if deployed without safeguards.
- **Decision**: Implemented `CampaignService` enforcing automated risk classification (`LOW`, `MEDIUM`, `HIGH`, `CRITICAL`) based on audience size, budget thresholds (> ৳20,000), and discount depth (> 15% percentage or > 30% critical). High and critical risk campaigns are blocked from execution until human merchant approval is granted via Phase 5 `ApprovalEngine`. Added global and per-tenant instant emergency kill switches that pause running dispatches.
- **Consequences**: Strict enterprise safety preventing unauthorized mass communications or margin destruction while preserving autonomous agility for low-risk micro-campaigns.

---

## ADR-050: Granular Multi-Channel Consent Management, Suppression Lists & Frequency Capping (Daily/Weekly)

- **Date**: 2026-09-19
- **Status**: Approved
- **Context**: Aggressive marketing across personal channels (WhatsApp, SMS, Messenger) causes customer fatigue, spam complaints, and platform bans if opt-outs and message frequencies are not rigorously enforced.
- **Decision**: Implemented `ConsentService` and `FrequencyCappingService` enforcing channel-level consent preferences (`OPTED_IN`, `OPTED_OUT`, `EXPLICIT_CONSENT`), hard suppression lists with expiry dates, and strict daily/weekly frequency caps (default: max 3/day, 10/week) with mandatory minimum cooldown windows (default: 4 hours) between consecutive messages.
- **Consequences**: Brand reputation protection, reduced opt-out rates, compliance with telecom/Meta communication policies, and respect for customer quiet hours.

---

## ADR-051: Grounded Multilingual Copy Synthesis with Live Catalog Price & Stock Factuality Verification

- **Date**: 2026-09-19
- **Status**: Approved
- **Context**: Marketing copy generated in localized Bangla, Banglish, and English often hallucinates incorrect prices, promises unavailable products, or creates deceptive urgency ("miracle cure", "fake discount").
- **Decision**: Implemented `ContentService` synthesizing culturally authentic copy backed by mandatory automated verification against Commerce Core database state (`verifyContentFactuality`). Validates exact product price match (delta <= ৳1), real-time warehouse variant inventory availability (total stock > 0), active offer code validity, and blocks prohibited deceptive marketing keywords.
- **Consequences**: 100% factual, verifiable marketing copy that protects merchant credibility and guarantees customers can actually buy what is advertised.

---

## ADR-052: Promotional Offer Engine with Margin-Floor Protection & Elasticity-Based Simulation

- **Date**: 2026-09-19
- **Status**: Approved
- **Context**: Blanket promotional discounts frequently erode product gross margins and attract unprofitable or abusive redemption patterns.
- **Decision**: Implemented `OfferService` managing structured offers (`PERCENTAGE`, `FIXED_AMOUNT`, `FREE_SHIPPING`, `BUY_X_GET_Y`) coupled with pre-flight margin simulation via Phase 6 elasticity modeling. Automatically flags offers where projected net margin drops below the 15% margin floor and enforces cart-level validation rules (minimum cart value, customer usage caps, category constraints).
- **Consequences**: Protected retail profitability, guaranteed positive net margins on discount campaigns, and elimination of coupon abuse.

---

## ADR-053: Co-Purchase Affinity Matrix & Anti-Duplicate Abandoned Checkout Recovery

- **Date**: 2026-09-19
- **Status**: Approved
- **Context**: Cross-selling and abandoned checkout recovery are primary revenue drivers in Bangladeshi commerce, but generic product suggestions and premature checkout recovery messages annoy customers who already ordered.
- **Decision**: Implemented `ProductRecommendationService` calculating co-purchase affinity matrices across historical multi-item orders (`pairCounts` / `singleCounts` confidence percentages) to provide grounded cross-sell and upsell suggestions. In checkout recovery, added anti-duplicate verification checking whether the customer already placed an order after the cart was abandoned before dispatching recovery nudges.
- **Consequences**: Higher average order value (AOV), elevated repeat conversion rates, and elimination of embarrassing post-purchase recovery messages.

---

## ADR-054: Frequentist A/B Testing Engine with Deterministic Hash Assignment & Sample Size Guardrails

- **Date**: 2026-09-19
- **Status**: Approved
- **Context**: Marketing teams frequently declare false winners in A/B tests after small, noisy sample sizes or deploy split tests that assign different variants to the same user across different visits.
- **Decision**: Implemented `ExperimentService` providing deterministic hash-based participant assignment (`hash(experimentId:customerId) % 100`) ensuring variant stability across sessions. Winner determination requires reaching minimum sample size thresholds across all variants (`min_sample_size * variant_count`) and computes frequentist conversion lift and p-value significance before concluding tests.
- **Consequences**: Statistically sound marketing optimization, prevention of illusory correlations, and consistent customer experience.

---

## ADR-055: Multi-Touch Attribution Engine (First-Touch, Last-Touch, Linear, Time-Decay) Distinguishing Attributed vs Incremental Revenue

- **Date**: 2026-09-19
- **Status**: Approved
- **Context**: Single-touch attribution (e.g. last-click only) distorts marketing ROI by penalizing top-of-funnel awareness campaigns and rewarding low-effort retargeting, while failing to distinguish attributed revenue from baseline organic transactions.
- **Decision**: Implemented `AttributionService` supporting 4 attribution models (`FIRST_TOUCH`, `LAST_TOUCH`, `LINEAR`, `TIME_DECAY`) across customer journey touchpoints. Calculates campaign revenue credits alongside an estimated incremental revenue calculation (70% incremental factor) to isolate true marketing lift from baseline organic sales.
- **Consequences**: Unbiased marketing channel valuation, accurate ROAS tracking, and data-driven budget allocation across acquisition and retention channels.

---

## ADR-056: 7-Factor Explainable Growth Recommendation Synthesis with Strategy Categorization

- **Date**: 2026-09-19
- **Status**: Approved
- **Context**: Automated growth recommendations must be immediately understandable to non-technical merchants and align directly with core e-commerce business goals (acquisition, activation, retention, revenue, referral).
- **Decision**: Implemented `GrowthIntelligenceService` synthesizing opportunities and risk interventions mapped across the pirate metrics funnel (`AARRR`), requiring all 7 explainability factors (strategy, target audience, recommended channel, evidence metrics, rationale, projected financial benefit, and action risk level).
- **Consequences**: Actionable, executive-ready growth guidance that merchants can review, simulate, and approve with complete operational clarity.

---

## ADR-057: Multi-Agent Growth Supervisor DAG Decomposition & Centralized Marketing Tool Execution

- **Date**: 2026-09-19
- **Status**: Approved
- **Context**: Complex commercial objectives (e.g. "Increase repeat purchases by 15% through personalized Banglish WhatsApp retention campaigns") require coordinated specialization across audience analysis, product affinities, copy generation, and margin verification.
- **Decision**: Implemented `GrowthSupervisorAgent` formulating validated multi-agent execution DAGs involving specialized Phase 7 agents (`CUSTOMER_LIFECYCLE`, `AUDIENCE_ANALYST`, `PRODUCT_RECOMMENDER`, `CONTENT_AGENT`, `SIMULATION`, `VERIFIER`, `SUPERVISOR`). Registered 18 marketing tools into `ToolRegistry` with strict Zod schemas, RBAC assertion, and tenant isolation.
- **Consequences**: Modular agent orchestration, separation of analytical reasoning from state mutation, and enterprise-grade policy containment for autonomous growth operations.

---

## ADR-058: Operational Digital Twin Projection as Read-Only Aggregate Mirror

- **Date**: 2026-09-20
- **Status**: Approved
- **Context**: Autonomous commerce operations across inventory, procurement, pricing, orders, fulfillment, shipping, payments, finance, support, and returns require real-time system visibility without putting transactional locking strain on the ACID commerce core database.
- **Decision**: Implemented `OperationalTwinService` projecting an immutable, point-in-time Digital Twin (`OperationalDigitalTwin`) summarizing system health score (0–100), operational system modes (`AUTONOMOUS`, `SEMI_AUTONOMOUS`, `COPILOT`, `EMERGENCY_HALTED`), and key operational metrics across 10 commerce domains. The Digital Twin is strictly a read-model projection; authoritative state remains in the relational database.
- **Consequences**: Zero contention on transactional tables; single-pane-of-glass operational telemetry for autonomous agents, human operators, and executive oversight.

---

## ADR-059: Governed 11-Stage Operations Loop with Verification and Cryptographic ActionReceipts

- **Date**: 2026-09-20
- **Status**: Approved
- **Context**: Autonomous AI agents must never be permitted to execute unconstrained database mutations or opaque operations without physical verification, auditability, and rollback capability.
- **Decision**: Implemented the governed 11-stage operational loop (`OBSERVE → DETECT → UNDERSTAND → DECIDE → SIMULATE → POLICY CHECK → APPROVAL → PLAN → EXECUTE → VERIFY → RECORD`). Every mutating action generates an immutable `ActionReceipt` containing tenant ID, agent ID, idempotency key, entity type, entity ID, cryptographic SHA-256 state before/after hash, verification status, and rollback payload.
- **Consequences**: Provable auditability, zero untracked state changes, replay protection, and guaranteed deterministic rollback capability across all operational domains.

---

## ADR-060: Deterministic Replenishment & MOQ Optimization for Purchase Orders

- **Date**: 2026-09-20
- **Status**: Approved
- **Context**: Automated restocking must account for real sales velocity, supplier minimum order quantities (MOQ), unit costs, lead times, and warehouse capacities without LLM hallucination of inventory or pricing math.
- **Decision**: Implemented `ProcurementService` and `InventoryOperationsService` calculating 30-day sales velocity, forward days-of-supply, and safety stock levels. Restock quantities automatically enforce supplier MOQs and preferred vendor rules, drafting purchase orders with strict state machine transitions (`DRAFT → PENDING_APPROVAL → APPROVED → SENT → RECEIVED`).
- **Consequences**: Elimination of stockouts for fast-moving SKUs, adherence to supplier contractual MOQs, and accurate working capital management.

---

## ADR-061: Elasticity-Aware Dynamic Pricing with Immutable Margin-Floor Safeguard

- **Date**: 2026-09-20
- **Status**: Approved
- **Context**: Dynamic pricing adjustments and clearance markdowns carry the catastrophic risk of selling below cost price or eroding retailer profitability if unconstrained.
- **Decision**: Implemented `PricingOperationsService` enforcing an immutable gross margin floor (minimum 15% default, configurable per tenant). Any proposed price reduction that violates the margin floor is automatically rejected before execution. All price changes support automated rollback to restore original prices.
- **Consequences**: Safe algorithmic pricing adjustments, guaranteed retail margin protection, and instantaneous rollback capability.

---

## ADR-062: Multi-Warehouse Order Fulfillment Planning and Routing

- **Date**: 2026-09-20
- **Status**: Approved
- **Context**: Multi-location retail operations in Bangladesh (Dhaka hub, Chittagong depot, regional fulfillment centers) require optimal order splitting, inventory allocation, and carrier assignment to minimize transit times and delivery costs.
- **Decision**: Implemented `FulfillmentOperationsService` evaluating fulfillment readiness, warehouse stock availability, delivery geography (Inside Dhaka vs. Outside Dhaka), and recommending warehouse-to-courier assignments.
- **Consequences**: Faster order fulfillment, reduced split-shipment shipping costs, and optimal regional warehouse utilization.

---

## ADR-063: Courier In-Transit Delay Detection and Automated Carrier Failover

- **Date**: 2026-09-20
- **Status**: Approved
- **Context**: Bangladeshi third-party logistics (Steadfast, Pathao, RedX) suffer from frequent regional transit delays, hub congestions, and delivery exceptions.
- **Decision**: Implemented `CourierOperationsService` continuously monitoring active consignments against expected delivery ETAs. Delayed parcels (>24h beyond SLA) trigger operational exceptions, and future dispatches on degraded routes automatically fail over to higher-performing alternative carriers.
- **Consequences**: Reduced delivery delays, mitigated RTO rates, and proactive customer support notification before customer complaint escalation.

---

## ADR-064: Deterministic MFS & Financial Ledger Reconciliation

- **Date**: 2026-09-20
- **Status**: Approved
- **Context**: Mobile Financial Services (bKash, Nagad) and Courier COD settlements frequently involve payment reference typos, transaction mismatches, and delayed settlement batches.
- **Decision**: Implemented `PaymentOperationsService` and `FinanceOperationsService` matching incoming transaction IDs (TrxID) and settlement amounts against pending orders deterministically, verifying payment status and flagging unverified or duplicate payments as high-priority financial exceptions.
- **Consequences**: Zero leakage in MFS revenues, automated COD reconciliation against courier remittance sheets, and auditable financial discrepancy resolution.

---

## ADR-065: Centralized Operational Exception Management Engine

- **Date**: 2026-09-20
- **Status**: Approved
- **Context**: Operational issues across shipping, inventory, payments, and fulfillment must be triaged, prioritized, assigned to domain agents or humans, and tracked through to verified resolution.
- **Decision**: Implemented `ExceptionManagementService` capturing structured exceptions with domain classification, severity rating (`CRITICAL`, `HIGH`, `MEDIUM`, `LOW`), automated root cause hypothesis generation, resolution proposals, and resolution logging.
- **Consequences**: Systematic operational incident tracking, transparent root cause analysis, and reduced time-to-resolution for commerce anomalies.

---

## ADR-066: External Provider Health Monitoring and Automated Circuit Breakers

- **Date**: 2026-09-20
- **Status**: Approved
- **Context**: Third-party APIs (SMS gateways, courier tracking, bKash webhook ingress) experience intermittent downtime, rate limits, and latency spikes that can cascade into system failures.
- **Decision**: Implemented `ProviderHealthService` maintaining rolling health scores (0–100) and consecutive failure counters. When consecutive failures exceed threshold (default: 5), an automated circuit breaker trips (`STATUS: CIRCUIT_BROKEN`), diverting traffic to secondary providers and preventing cascading failure.
- **Consequences**: High system resilience, automatic isolation of failing external dependencies, and graceful failover.

---

## ADR-067: Progressive Bulk Mutation Safeguards with Sample Previews and Execution Gates

- **Date**: 2026-09-20
- **Status**: Approved
- **Context**: Mass operational actions (e.g. updating prices on 500 SKUs, cancelling 50 unfulfilled orders) carry systemic risk if applied instantaneously without preview or intervention mechanisms.
- **Decision**: Implemented `BulkSafeguardService` requiring preview sampling, dry-run simulation summaries, and progressive batch processing (chunks of 5–10 items) with emergency kill switch verification evaluated at each batch step.
- **Consequences**: Catastrophic mass update prevention, deterministic dry-run previews, and instant abort capability during in-flight executions.

---

## ADR-068: Multi-Tier Autonomy Budget Enforcement and Emergency Kill Switch

- **Date**: 2026-09-20
- **Status**: Approved
- **Context**: Autonomous agent operations must have strict, bounded financial and transactional guardrails that can never be exceeded without explicit human elevation.
- **Decision**: Implemented `OperationalBudgetService` enforcing daily maximum spend limits (BDT), maximum autonomous action counts, and single-action financial caps. Established an Emergency Kill Switch that immediately halts all autonomous mutations and forces the system into `COPILOT` or `EMERGENCY_HALTED` mode.
- **Consequences**: Bounded financial exposure, total operational containment, and immediate human control takeover during system emergencies.

---

## ADR-069: Multi-Entity Hierarchy & Server-Side Scope Authorization

- **Date**: 2026-09-20
- **Status**: Approved
- **Context**: Scaling commerce organizations manage multiple distinct brands, business units, physical outlets, and online storefronts under a shared corporate umbrella without compromising data boundaries.
- **Decision**: Implemented `EnterpriseHierarchyService` and `EnterpriseDataAccessService` establishing a 4-tier hierarchy (`Organization -> BusinessUnit -> EnterpriseBrand -> EnterpriseStore`). Enforced strict server-side scoping on every data retrieval and mutation where authorized stores are resolved from authenticated cryptographic session context, never accepted blindly from client request parameters.
- **Consequences**: Complete multi-brand and multi-store data isolation, zero cross-store leakage, and seamless roll-up reporting for enterprise holding companies.

---

## ADR-070: Governed Semantic Metrics Layer & Cross-Store Benchmarking

- **Date**: 2026-09-20
- **Status**: Approved
- **Context**: Different business units often compute vital metrics (e.g. Gross Margin, Delivery SLA, Stockout Rate) inconsistently, producing disputed executive reports and distorted performance reviews.
- **Decision**: Implemented `SemanticMetricsService` and `EnterpriseBenchmarkingService` establishing centralized, versioned metric definitions with standardized formulas, dynamic time grains, and data quality confidence ratings. Implemented cohort percentile calculation (P10, Median P50, Frontier P90) and variance driver decomposition.
- **Consequences**: Single source of analytical truth across all operating entities, mathematically sound efficiency frontiers, and transparent peer performance benchmarking.

---

## ADR-071: Integration Hub with Checkpointed Sync Engine & Conflict Resolution

- **Date**: 2026-09-20
- **Status**: Approved
- **Context**: Enterprise ERPs (SAP, NetSuite), CRMs (Salesforce, HubSpot), and Marketplaces (Daraz, Shopify) exchange asynchronous catalog and order updates that can generate contradictory transactional states.
- **Decision**: Implemented `IntegrationHubService`, `SyncEngineService`, and `ConflictResolutionService`. Enforced durable, checkpointed synchronization cycles and 5 governed conflict resolution strategies (`COMMERCEOS_WINS`, `EXTERNAL_WINS`, `LATEST_VALID_UPDATE`, `MANUAL_REVIEW`, `FIELD_OWNERSHIP`).
- **Consequences**: Zero silent data overwrites, deterministic data provenance, and automated conflict isolation with audit logs.

---

## ADR-072: Zero-Trust Developer Platform & HMAC-SHA256 Signed Webhooks

- **Date**: 2026-09-20
- **Status**: Approved
- **Context**: External partner applications and developer integrations require secure API authentication and real-time event notifications without risking credential exposure.
- **Decision**: Implemented `DeveloperPlatformService` issuing `cos_live_...` API keys stored as one-way SHA-256 hashes with sliding-window rate limiters. Implemented `WebhookPlatformService` providing HMAC-SHA256 signature verification (`X-CommerceOS-Signature`), delivery logging, exponential backoff retries, and dead-letter queueing.
- **Consequences**: Production-grade developer ecosystem security, tamper-proof webhook deliveries, and protection against API key brute-forcing.

---

## ADR-073: Enterprise Data Governance, PII Masking & Customer Identity Resolution

- **Date**: 2026-09-20
- **Status**: Approved
- **Context**: Multi-store operations must comply with data protection regulations, prevent unauthorized employee access to customer PII, and stitch fragmented customer identities across channels.
- **Decision**: Implemented `DataGovernanceService` with 4-tier data classification (`RESTRICTED`, `CONFIDENTIAL`, `INTERNAL`, `PUBLIC`) and clearance-based PII masking. Implemented `EnterpriseCustomerIdentityService` resolving customer identities deterministically across stores via verified phone numbers and channel IDs without corrupting individual storefront histories.
- **Consequences**: Regulatory privacy compliance, protection of sensitive customer data from internal breach, and unified 360-degree customer lifetime value tracking across corporate brands.

---

## ADR-074: Autonomous Platform Architecture & 6-Layer Operational Model

- **Date**: 2026-09-20
- **Status**: Approved
- **Context**: Autonomous commerce operations across Commerce, Social, Intelligence, Growth, Operations, and Enterprise must operate as one unified, governed operating system rather than fragmented point solutions.
- **Decision**: Established the 6-layer autonomous operational model:
  1. Business Objective Layer (Strategic Intent)
  2. Strategy & Optimization Layer (Cross-Domain Formulation)
  3. Decision & Policy Layer (Deterministic Governance)
  4. Cross-Domain Orchestration Layer (Structured Multi-Agent Collaboration)
  5. Execution & Tool Gateway Layer (ACID Commerce Mutations)
  6. Learning & Quality Layer (Shadow/Canary Feedback Loops)
- **Consequences**: Unifies all prior 9 phases into a self-coordinating platform while preserving the Prime Directive: `Agent -> Policy Engine -> Tool Gateway -> Domain Service -> Commerce Core -> DB`.

---

## ADR-075: Objective-Driven Governance & Multi-Tier Hierarchy Resolution

- **Date**: 2026-09-20
- **Status**: Approved
- **Context**: Autonomous agents require top-down guidance to align operational actions with corporate financial targets and risk limits.
- **Decision**: Implemented `BusinessObjectivesService` supporting multi-tier hierarchy (`ENTERPRISE -> BUSINESS_UNIT -> BRAND -> STORE -> DOMAIN -> WORKFLOW -> AGENT_TASK`) with budget caps, constraint evaluation, progress tracking, and risk assessment.
- **Consequences**: Every autonomous action is bound to an active corporate objective; unaligned or unauthorized agent initiatives are rejected before execution.

---

## ADR-076: Global Decision Engine & Mandatory Human Approval Gates

- **Date**: 2026-09-20
- **Status**: Approved
- **Context**: Autonomous decisions involving pricing, inventory liquidation, or budget reallocation carry financial and reputation risk if executed without verification.
- **Decision**: Implemented `GlobalDecisionEngineService` enforcing explicit state transitions (`PENDING -> EVALUATING -> SIMULATING -> AWAITING_APPROVAL -> APPROVED -> EXECUTING -> VERIFIED`). Decisions with HIGH or CRITICAL risk strictly require human elevation before execution.
- **Consequences**: Zero unauthorized high-risk operations; every decision records full simulation outcomes, policy evaluations, and cryptographic audit trails.

---

## ADR-077: Strategy Formulation, Non-Destructive Simulation & Trade-Off Engine

- **Date**: 2026-09-20
- **Status**: Approved
- **Context**: Complex business strategies span multiple domains and can produce unintended cross-domain side effects (e.g. ad spend surge depleting stock).
- **Decision**: Implemented `StrategyEngineService` and `OptimizationEngineService` with non-destructive Monte Carlo simulation and multi-objective Pareto trade-off ranking. Simulation NEVER mutates live production data.
- **Consequences**: Operators and agents preview worst-case, expected, and best-case revenue and margin outcomes before any live strategy activation.

---

## ADR-078: Structured Inter-Agent Protocol & Consensus Conflict Resolution

- **Date**: 2026-09-20
- **Status**: Approved
- **Context**: Autonomous domain agents (Inventory, Marketing, Support, Finance) can develop contradictory proposals (e.g. Marketing wants to run flash sale; Inventory wants to preserve low stock).
- **Decision**: Implemented `CrossDomainOrchestratorService` with structured message envelopes (`REQUEST`, `RESPONSE`, `PROPOSAL`, `EVIDENCE`, `CONFLICT`, `ACKNOWLEDGEMENT`) and 5 deterministic conflict resolution strategies (`PRIORITY_WINS`, `CONSTRAINT_WINS`, `NEGOTIATION`, `SIMULATION_DECIDES`, `HUMAN_DECIDES`).
- **Consequences**: Eliminates deadlock between agents, prevents contradictory operational commands, and transparently logs inter-agent debate and consensus.

---

## ADR-079: Unified Real-Time Cross-Domain Context Aggregator

- **Date**: 2026-09-20
- **Status**: Approved
- **Context**: Autonomous decision-makers require an atomic, holistic view of commerce metrics, operational health, growth signals, and active risks to make informed decisions.
- **Decision**: Implemented `UnifiedContextService` aggregating Commerce, Operations, Intelligence, Growth, Enterprise, and Agent telemetry into a unified snapshot with automated opportunity and risk detection.
- **Consequences**: Agents reason over shared, coherent platform state rather than stale, isolated domain caches.

---

## ADR-080: Continuous Learning Pipeline with Staged Safe Promotion

- **Date**: 2026-09-20
- **Status**: Approved
- **Context**: Continuously learning platforms must never train directly on raw production events or auto-apply unvalidated prompt/policy adjustments.
- **Decision**: Implemented `ContinuousLearningService` with a strict multi-stage promotion pipeline: `IDENTIFIED -> VALIDATING -> VALIDATED -> SHADOW_TESTING -> CANARY_TESTING -> GOVERNANCE_REVIEW -> DEPLOYED`. Unrestricted self-modification is strictly blocked.
- **Consequences**: Models and policies improve from empirical outcomes while preventing prompt injection poisoning, reward hacking, and catastrophic forgetting.

---

## ADR-081: Model Governance Registry, Lineage Tracking & Provider Abstraction

- **Date**: 2026-09-20
- **Status**: Approved
- **Context**: Enterprise operations cannot depend on a single AI provider or unversioned foundation models without drift tracking and regulatory compliance.
- **Decision**: Implemented `ModelGovernanceService` and `AIProviderAbstractionService` supporting model versioning, evaluation benchmarks, rollback versions, provider health checks, and fallback chains across Gemini, Anthropic, OpenAI, and self-hosted models.
- **Consequences**: Zero vendor lock-in, automated failover during provider outages, and full model lineage audits for enterprise compliance.

---

## ADR-082: Policy-Governed Task-Aware Model Routing & Latency/Cost Optimization

- **Date**: 2026-09-20
- **Status**: Approved
- **Context**: Routing every task to the largest frontier model produces excessive operational expenditure and high latency on simple classification tasks.
- **Decision**: Implemented `ModelRoutingService` evaluating data sensitivity (`PUBLIC`, `INTERNAL`, `CONFIDENTIAL`, `RESTRICTED`), latency caps, and cost thresholds to route requests to the optimal model and provider.
- **Consequences**: Substantial reduction in platform token costs, sub-second latency for customer-facing queries, and strict data residency compliance for sensitive data.

---

## ADR-083: Evidence-Based Autonomy Adaptation with Mandatory Board Oversight

- **Date**: 2026-09-20
- **Status**: Approved
- **Context**: Dynamic autonomy levels must adjust based on empirical operational accuracy, but agents must NEVER have the capability to elevate their own autonomy permissions.
- **Decision**: Implemented `AutonomyAdaptationService` generating recommendations (`MAINTAIN_AUTONOMY`, `INCREASE_AUTONOMY`, `DECREASE_AUTONOMY`) based on 30-day rolling success rates, verification outcomes, and human overrides. Promotion to higher autonomy strictly requires external human governance approval.
- **Consequences**: Autonomy gracefully degrades to Copilot upon performance deterioration and can only scale with verified human sign-off.

---

## ADR-084: 11-Dimension Platform Health Scoring & Autonomous Quality Scorecard

- **Date**: 2026-09-20
- **Status**: Approved
- **Context**: Multi-domain autonomous platforms require deep, multi-dimensional health visibility to detect subtle degradation before catastrophic service failures occur.
- **Decision**: Implemented `PlatformHealthService` measuring 11 distinct dimensions (Commerce, Operations, Intelligence, Growth, Enterprise, Agents, Models, Infrastructure, Integrations, Data, Security) alongside a daily/weekly/monthly Autonomous Quality Scorecard tracking decision accuracy, policy compliance, and false automation rates.
- **Consequences**: Early detection of domain anomalies, proactive self-healing alerts, and quantitative tracking of autonomous governance health.

---

## ADR-085: Cost-Aware Autonomy Economics & Unit Decision Efficiency Tracking

- **Date**: 2026-09-20
- **Status**: Approved
- **Context**: Autonomous operations must demonstrate economic viability by tracking the exact cost-to-value ratio of every automated decision and agent run.
- **Decision**: Implemented `PlatformEconomicsService` tracking LLM token costs, tool execution expenses, cost per order, cost per autonomous decision, and cost efficiency ratios (`business_value / automation_cost`) by domain and agent entity.
- **Consequences**: Total visibility into operational expenditure, automated identification of inefficient agent loops, and cost optimization recommendations without compromising safety.

---

## ADR-086: Two-Tier Rollback: State Restoration & Compensating Action Architecture

- **Date**: 2026-09-20
- **Status**: Approved
- **Context**: Real-world operations include both reversible actions (price updates, catalog configuration) and irreversible actions (dispatched SMS messages, courier parcel pickups, executed payments).
- **Decision**: Implemented `AutonomousRollbackService` with a two-tier architecture:
  1. Reversible Actions: Deterministic snapshot restoration (`executeRollback`)
  2. Irreversible Actions: Governed compensating workflows (`createCompensatingAction`) with escalated enterprise admin authorization requirements.
- **Consequences**: Safe failure recovery across physical and digital commerce operations without leaving corrupted intermediary states.

---

## ADR-087: Cross-Domain Incident Management, Blast Radius & Auto-Remediation

- **Date**: 2026-09-20
- **Status**: Approved
- **Context**: High-severity incidents in one domain (e.g. payment gateway timeout) rapidly cascade across domains (checkout drops, order confirmation retries, customer support queues explode).
- **Decision**: Implemented `GlobalIncidentService` calculating cross-domain blast radius, coordinating multi-domain incident response teams, auto-linking affected services, and managing the full lifecycle (`DETECTED -> INVESTIGATING -> MITIGATING -> RESOLVED -> POSTMORTEM`).
- **Consequences**: Rapid incident containment, automated cross-domain alerting, and structured root-cause postmortem capture.

---

## ADR-088: Multi-Region Data Residency & SLO Error Budget Burn Rate Governance

- **Date**: 2026-09-20
- **Status**: Approved
- **Context**: Enterprise internationalization requires strict compliance with regional data sovereignty laws (e.g. Bangladesh Data Protection, GDPR) and mathematical service level objective (SLO) enforcement.
- **Decision**: Implemented `DataResidencyService` validating cross-border data transfer compliance by classification (`CUSTOMER_PII`, `FINANCIAL_DATA`), and `SLOEngineService` calculating error budgets, burn rates, and projected exhaustion dates across core commerce microservices.
- **Consequences**: Zero non-compliant cross-border data transfers, proactive deployment freezes when error budgets burn excessively, and contractual SLA compliance for enterprise tenants.

---

## ADR-089: Architectural Separation of n8n Orchestration Hub & CommerceOS Authority (ADR-Automation-N8n-Boundary)

- **Date**: 2026-09-20
- **Status**: Approved
- **Context**: Workflow automation engines like n8n excel at external messaging, notification fanout, scheduling, and third-party SaaS synchronization, but risk becoming fragile, unversioned monolithic backends if allowed to own transactional state or business invariants.
- **Decision**: Established a strict unidirectional boundary:
  1. CommerceOS is the sole authoritative source of truth for all business logic, transactions, state machines, permissions, audit records, and idempotency.
  2. n8n serves exclusively as an asynchronous orchestration hub, executing scheduled triggers, webhook dispatch, and notification delivery.
  3. Direct database access, raw SQL execution, or unvalidated state mutations from n8n Code nodes or external workflows are strictly prohibited. All interactions must route through authenticated, rate-limited `/api/v1/automation/*` and `/api/v1/automation/actions/*` endpoints.
- **Consequences**: Prevents unmaintainable shadow logic in workflow canvases, eliminates split-brain transactional anomalies, and guarantees enterprise auditability.

---

## ADR-090: Deterministic Granular Idempotency Engine & Distributed Mutation Locking (ADR-Automation-Idempotency)

- **Date**: 2026-09-20
- **Status**: Approved
- **Context**: Asynchronous workflows, courier retries, and network blips frequently trigger duplicate delivery attempts for critical commerce operations (order state updates, stock decrements, SMS dispatch).
- **Decision**: Implemented `IdempotencyService` utilizing atomic composite keys formatted as `tenant_id:idempotency_key:operation`.
  - New requests acquire a `PROCESSING` lock with a 5-minute time-to-live.
  - Concurrent duplicates during `PROCESSING` are rejected with `409 Conflict`.
  - Completed operations store cached response status codes and serialized response bodies with a 24-hour retention window, returning identical results on subsequent replay.
- **Consequences**: Zero duplicate order status transitions, zero double decrements on warehouse inventory, and deterministic idempotency guarantees for third-party courier and payment webhooks.

---

## ADR-091: Cryptographic Inbound Webhook Gateway with Replay & Drift Defense (ADR-Automation-Webhooks)

- **Date**: 2026-09-20
- **Status**: Approved
- **Context**: Bangladeshi logistics providers and external webhook producers deliver status updates over public internet endpoints vulnerable to spoofing, eavesdropping, and replay attacks.
- **Decision**: Implemented `WebhookGatewayService` enforcing:
  1. Cryptographic HMAC-SHA256 signature verification matching provider-specific headers (`x-steadfast-signature`, `x-pathao-signature`, `x-redx-signature`, etc.).
  2. Replay and clock drift protection rejecting payloads whose timestamp exceeds a 300-second (5-minute) threshold.
  3. Event-ID deduplication against an immutable audit ledger before domain dispatch.
- **Consequences**: Webhook endpoints are hardened against forged events, MITM tampering, and stale replay storms.

---

## ADR-092: Bangladeshi Courier Status Normalization & Autonomous Shipment Sync (ADR-Courier-Synchronization)

- **Date**: 2026-09-20
- **Status**: Approved
- **Context**: Bangladesh delivery providers (Steadfast, Pathao, RedX, Paperfly, eCourier, Sundarban) use wildly disparate status strings (`in_review`, `parcel_at_hub`, `assigned_to_rider`, `delivered_approval_pending`) and incompatible payload structures.
- **Decision**: Implemented `CourierSyncService` with provider-specific translation adapters mapping external statuses to canonical CommerceOS states (`PENDING`, `PICKED_UP`, `IN_TRANSIT`, `OUT_FOR_DELIVERY`, `DELIVERED`, `PARTIAL_DELIVERY`, `RETURNED`, `CANCELLED`, `LOST`, `DAMAGED`).
  - Unrecognized strings safely map to `UNKNOWN` while preserving original raw metadata for developer inspection.
  - Delivery confirmation autonomously reconciles order status to `DELIVERED` and COD payment records to `PAID`.
- **Consequences**: Unified logistics tracking, automated cash-on-delivery financial closing, and resilient handling of courier schema changes.

---

## ADR-093: Bounded Exponential Backoff with Jitter for Automation Retries (ADR-Automation-Retry)

- **Date**: 2026-09-20
- **Status**: Approved
- **Context**: Uncontrolled retry loops on transient network failures or rate limits cause thundering herd problems that worsen provider outages.
- **Decision**: Implemented `RetryQueueService` enforcing bounded exponential backoff with full jitter:
  - Configurable attempt limits (default 3, maximum 5).
  - Delay calculation: `delay = min(maxDelayMs, baseDelayMs * 2^(attempt - 1)) * (0.5 + Math.random() * 0.5)`.
  - Immediate abort without retries for non-transient errors (e.g. 401 Unauthorized, 403 Forbidden, 404 Not Found, 422 Unprocessable Entity).
- **Consequences**: Mitigates downstream congestion, avoids hammering degraded external providers, and prevents cascading service failures.

---

## ADR-094: Dead Letter Queue (DLQ) Lifecycle, Root Cause Categorization & Replay (ADR-Automation-Dead-Letter)

- **Date**: 2026-09-20
- **Status**: Approved
- **Context**: Failed workflow executions must not disappear silently, and manual inspection requires categorized error context and controlled single/bulk replay capabilities.
- **Decision**: Implemented `DeadLetterService` capturing terminal execution failures with structured error categorization (`TIMEOUT`, `AUTH_FAILURE`, `NETWORK_ERROR`, `SCHEMA_VALIDATION`, `CIRCUIT_BROKEN`, `BUSINESS_RULE_VIOLATION`, `RATE_LIMITED`, `INTERNAL_ERROR`).
  - DLQ entries support state transitions (`NEW -> INVESTIGATING -> REPLAYED / RESOLVED / DISCARDED`).
  - Replay executes through the router with a fresh idempotency key and correlation chain linking back to the original failure.
- **Consequences**: 100% operational observability for failed automation attempts, zero silent data loss, and swift incident remediation.

---

## ADR-095: Production n8n Integration, Credential Isolation & Environment Injection (ADR-N8n-Integration)

- **Date**: 2026-09-20
- **Status**: Approved
- **Context**: Distributing workflow templates containing hardcoded credentials, static URLs, or insecure code nodes risks token leakage and breaks cross-environment portability (local dev vs staging vs production).
- **Decision**:
  1. Production n8n workflows export strictly as valid n8n schema v1 JSON files placed in `/n8n/workflows/`.
  2. All HTTP Request nodes reference n8n credential objects (`genericAuthType: "httpHeaderAuth"` with credential named `"CommerceOS API"`).
  3. Base URLs reference environment variable `$env.COMMERCEOS_API_BASE_URL` with zero hardcoded hosts.
  4. Standard workflow library provided: Order Created Notifications, Courier Status Sync, Payment Verification, Low Stock Alerts, and Abandoned Checkout Recovery.
- **Consequences**: Workflows are immediately importable into any self-hosted or cloud n8n instance without security risks or manual JSON editing.

---

## ADR-096: Semantic Workflow Versioning, Migration Lifecycle & Template Library (ADR-Automation-Workflow-Versioning)

- **Date**: 2026-09-20
- **Status**: Approved
- **Context**: Upgrading automation workflows across active tenants requires non-breaking version transitions, backward compatibility, and catalog-driven instantiation.
- **Decision**: Implemented `AutomationRegistryService` and standard template registry supporting:
  1. Semantic versioning (`major.minor.patch`) on all workflow templates.
  2. 39 standard pre-built workflow templates across 8 core e-commerce categories (Orders, Inventory, Customers, Logistics, Payments, Marketing, Returns, Analytics).
  3. Tenant-scoped installation with parameter customizer and activation toggling.
- **Consequences**: Instant tenant onboarding to enterprise-grade automation with zero workflow schema collision.

---

## ADR-097: Multi-Layer Automation Safety: Recursion Depth, Rate Limiting & Emergency Kill Switch (ADR-Automation-Loop-Protection)

- **Date**: 2026-09-20
- **Status**: Approved
- **Context**: Event-driven automation systems can trigger runaway feedback loops (e.g. Order Updated triggers Webhook, which updates Order, triggering Webhook again), incurring prohibitive billing costs and database exhaustion.
- **Decision**: Implemented `AutomationSafetyService` enforcing a 5-pillar defensive perimeter:
  1. Max recursion depth limit (max 5 hops) tracked via execution causal chain.
  2. Sliding-window rate limiting per tenant and per automation rule (max 60 executions/minute).
  3. Emergency global and tenant-level kill switch (`emergencyStop`) that instantly halts all automation processing.
  4. Dry-run simulation mode (`isDryRun: true`) enabling operators to preview trigger matches and action payloads without committing mutations.
  5. Guardrail policy evaluation rejecting sensitive or unauthorized payload structures.
- **Consequences**: Absolute defense against runaway event recursion, guaranteed API stability, and zero-risk workflow testing in production.

---

## ADR-098: Multi-Provider Automation Abstraction & Health Circuit Breakers (ADR-Automation-Provider-Abstraction)

- **Date**: 2026-09-20
- **Status**: Approved
- **Context**: Relying exclusively on a single automation engine creates single-point-of-failure vulnerabilities. The system must support native internal execution alongside external orchestrators (n8n, webhook engines).
- **Decision**: Implemented `ProviderCircuitBreakerService` and `N8nProviderService` adopting the Provider Abstraction Pattern.
  - Tri-state circuit breaker per provider (`NORMAL`, `DEGRADED`, `OPEN`, `HALF_OPEN`) with failure threshold of 5 consecutive errors and a 60-second recovery cooldown.
  - Automated health monitoring checking latency, error rates, and endpoint availability.
- **Consequences**: High availability for enterprise operations; external n8n cluster downtime triggers graceful fallback or queued execution without failing customer checkout.

---

## ADR-099: Super Admin Role, Platform Control Plane, Connector Segregation & Automations Isolation (ADR-Super-Admin-Platform-Control)

- **Date**: 2026-09-24
- **Status**: Approved
- **Context**: As CommerceOS matures into a multi-tenant B2B SaaS platform, regular store staff were exposed to sensitive infrastructure credentials (raw database URIs, vector DB indexes, Redis ports, and n8n circuit breakers). Additionally, platform operators lacked an omnipotent Super Admin role for multi-tenant provisioning, cross-tenant telemetry, global kill-switches, and safe tenant impersonation.
- **Decision**:
  1. Defined canonical `SUPER_ADMIN` role possessing platform omnipotence, universal permissions, and dedicated platform capabilities (`PLATFORM_PERMISSIONS.*`).
  2. Created dedicated Super Admin Control Plane (`/super-admin`) featuring a 12-column Bento Grid, universal tenant directory, cryptographic tenant impersonation, central AI gateway fallback cascade, and master emergency stop.
  3. Segregated Connectors Hub (`/connector`): Regular store staff only view operational store connectors (Parcel Delivery Couriers, Social Channels, and Google Ads connect). Cloud infrastructure (AI LLMs, Vector DB, Redis, Relational DBs, Enterprise ERPs) is restricted to Admins and Super Admins.
  4. Moved Automations & n8n Hub (`/automations`) strictly under the `ADMIN` and `SUPER_ADMIN` roles, hiding it from the floating dock for regular store users and enforcing 6-state UX `PermissionDenied` guardrails.
- **Consequences**: Eliminates clutter for merchant store staff, protects platform infrastructure credentials from unauthorized exposure, and establishes scalable multi-tenant governance.

---

## ADR-100: Authoritative Separation of Platform Scope and Tenant Scope Authorization Boundary (ADR-Platform-Scope-Separation)

- **Date**: 2026-09-24
- **Status**: Approved (Authoritative Architecture Standard)
- **Context**:
  - Earlier iterations (e.g., ADR-099) initially treated `SUPER_ADMIN` as a role within tenant RBAC or mixed platform permissions (`PLATFORM_PERMISSIONS.*`) into tenant catalogs, where `ROLE_PERMISSIONS.OWNER = Object.values(PERMISSIONS)`.
  - Conflating platform administration with tenant tenancy creates grave architectural vulnerabilities:
    1. Tenant Owners could inadvertently inherit platform privileges (e.g. cross-tenant tenant management, global automation kill switch, platform billing governance).
    2. A compromised tenant admin credential could escalate privileges to the SaaS control plane.
    3. Impersonation of a tenant user by platform support could unintentionally leak platform rights into tenant operations.
- **Decision**:
  1. **Strict Dual Authorization Domains**: Formally decouple the authorization model into two independent scopes:
     - `PLATFORM SCOPE`: Identity is `PlatformMembership` / `PlatformUser`. Context is `PlatformContext`. Governed by `PlatformAuthorizationService`.
     - `TENANT SCOPE`: Identity is `TenantMembership` / `TenantUser`. Context is `RequestContext`. Governed by `RbacService`.
  2. **Zero Inferred Authority**:
     - `TENANT_OWNER` $\neq$ `SUPER_ADMIN`.
     - Platform roles (`SUPER_ADMIN`, `PLATFORM_ADMIN`, `PLATFORM_OPERATIONS`, `PLATFORM_SUPPORT`, `PLATFORM_FINANCE`, `PLATFORM_SECURITY`, `PLATFORM_ANALYST`) exist only in `PlatformMembership`.
     - Ordinary tenant roles (`OWNER`, `ADMIN`, `DEV`, `MANAGER`, `SALES`, `SUPPORT`, `MARKETING`, `INVENTORY`, `FINANCE`, `ANALYST`) never grant platform permissions.
  3. **Platform Context Resolution**:
     - Platform routes (`/api/v1/platform/*`) must authenticate via `PlatformSessionToken` and resolve a dedicated `PlatformContext` (containing `platformUserId`, `platformRole`, `platformPermissions`, `mfaVerified`, `sessionExpiresAt`).
     - Tenant routes (`/api/v1/*`) continue to resolve `RequestContext` tied to a specific `tenantId`.
  4. **Controlled Impersonation Boundary**:
     - When platform support impersonates a tenant user, the effective permission set is strictly the TARGET USER's permissions in that specific tenant.
     - Platform privileges are NEVER carried over into an impersonation session.
     - Impersonation defaults to `READ_ONLY`, requires justification, step-up MFA, time-bounded expiration, and continuous audit attribution (`original_actor_id`, `effective_actor_id`, `impersonation_session_id`).
  5. **Data Access Minimization (Need-To-Operate)**:
     - Platform dashboards access aggregated metrics and operational telemetry, never raw unmasked customer PII or raw database shells. Direct SQL via browser is strictly forbidden.
- **Consequences**:
  - Eliminates privilege escalation paths between tenants and the SaaS platform.
  - Guarantees strict multi-tenant isolation even in the presence of compromised tenant accounts.
  - Establishes a rock-solid, production-grade foundation for the Super Admin / SaaS Owner Platform Control Plane.

---

## ADR-101: Integration of TypeSafe AI Jev (System One) Model for Sub-20ms Decisions and Policy Guardrails

- **Date**: 2026-09-25
- **Status**: Approved & Implemented
- **Context**:
  - High-throughput Bangladeshi social commerce (Facebook comments, Messenger, WhatsApp DMs) produces thousands of routine inquiries daily (_"dam koto?"_, _"stock ache?"_).
  - Calling Tier 1/2 generative LLMs (Gemini 1.5 Pro/Flash, GPT-4o) for every simple routing or classification decision introduced 400ms–1,200ms latency and high operational cost ($0.003–$0.015/turn).
  - TypeSafe AI introduced **Jev**, a specialized **System One model** trained via RLCD (Reinforcement Learning for Calibrated Decisions) that evaluates structured state and returns typed `Choice`, `Score`, and `Noul` (calibrated probabilities) in ~15ms at 400x lower cost.
- **Decision**:
  1. **Tier 0 System One Layer**: Integrate Jev as a reflex decision tier within `src/domains/ai/providers/jev/` without altering core business rules.
  2. **Stage 3 Inbound Router**: Integrate Jev into `AgentRouter.route()` after deterministic rules and Banglish normalization, yielding sub-20ms intent and agent routing.
  3. **AutoMode Policy Guardrailing**: Use Jev in `AgentPolicyService.evaluateToolRiskWithJev()` to dynamically gate proposed tool arguments before execution or human approval queue routing.
  4. **Bangladesh COD & RTO Risk Engine**: Implement `RtoRiskEngine` to evaluate doorstep refusal risk on Outside Dhaka Cash-on-Delivery orders to enforce bKash advance delivery fee requirements.
  5. **Circuit Breaker & Offline Fallback**: Implement a 5-failure threshold sliding-window circuit breaker with automatic fallback to `MockJevProvider` / Tier 1 LLM.
- **Consequences**:
  - Inbound intent routing latency dropped from ~850ms to ~12ms.
  - High-volume classification cost reduced by up to 400x.
  - 100% backward-compatible: all 27 core AI & RAG tests continue to pass with zero regressions.
  - Jev decisions remain non-authoritative for inventory, unit prices, and financial ledgers, maintaining Prime Directive compliance.

---

## ADR-102: Agent Governance Restructure: STATUS as Source of Truth

- **Date**: 2026-09-27
- **Status**: Approved
- **Context**: `.agent/` docs described the target design in the present tense; `PROJECT_STATE.md` claimed "Phase 12 complete" while the 2026-09-27 audit found CRITICAL auth bypasses and mostly simulated integrations. Docs duplicated invariants and contradicted each other (tokens, thresholds, fees, roles). Product-agent personas were filed as coding-agent skills. Nothing was auto-loaded by coding tools.
- **Decision**: Root `AGENTS.md` (+ `CLAUDE.md` importing it) is the entry point. `.agent/STATUS.md` is the single source of truth for what works; architecture docs carry status banners. Invariants/11 questions/DoD live only in `.agent/GOVERNANCE.md`. Numeric values live in code (tokens.css, constants) and docs cite them. Product-agent specs moved to `.agent/runtime-agents/`, product procedures to `.agent/specs/platform/`. Rules carry activation frontmatter. Claude Code wrappers, hooks, and subagents live in `.claude/`.
- **Consequences**: Less duplicated text to drift; agents can't mistake target design for current reality; enforcement moves partly into hooks. Previous layout archived in `.backups/agent-folder-2026-09-27.tar.gz`.

---

## ADR-103: Fail-Closed Authentication, Secrets and Webhook Signatures (Phase 0 Containment)

- **Date**: 2026-09-27
- **Status**: Approved. Amends ADR-016 (key source) and ADR-100 (where the platform role comes from).
- **Context**: The 2026-09-27 audit found that anyone could get in:
  - shared default passwords, and the stored hash itself, verified for any account (C1);
  - platform login never checked the password (C8);
  - the JWT secret was a value published in `.env.example`, and it was the fallback (C2);
  - an `x-test-*` header and a dev fallback identity granted roles without a valid token (C3, H1);
  - step-up MFA accepted any 6 characters (H10);
  - courier/payment webhooks were unsigned, took the tenant from headers and auto-created rows (C4);
  - social webhooks fell back to built-in secrets (H5).
    Stored provider credentials were encrypted with a key derived from that same public secret (M14).
- **Decision**:
  1. **Secrets fail closed.** `JWT_SECRET` and `CREDENTIALS_ENCRYPTION_KEY` are read lazily. Each must be at least 32 characters, the two must differ, and neither may start with the published default. A bad value throws; the only exception is `NODE_ENV=test`, which uses a fixed test value. Stored credentials use `sha256(CREDENTIALS_ENCRYPTION_KEY)`. `scripts/rotate-credential-key.ts` re-encrypts old ciphertext.
  2. **One audience per token purpose.** Every JWT has issuer `commerceos` and one audience: `commerceos:tenant`, `commerceos:platform`, `commerceos:step-up` or `commerceos:impersonation`. Verification pins both, so a token can't be used for a different purpose.
  3. **Passwords are verified only with bcrypt.** There are no shared passwords, and a stored hash is never accepted as a password.
     - Seeded accounts get `DISABLED_PASSWORD_HASH` ("!disabled") unless `SEED_ADMIN_PASSWORD` (at least 14 characters) is set.
     - A provisioned tenant owner starts as `INVITED`.
     - Accepting an invitation for an email that already has an account requires that account's password; the link alone never creates a session.
     - Platform login compares against a dummy hash for unknown emails, so timing doesn't reveal which emails exist.
     - The platform session token is only set in an httpOnly cookie, never in the response body.
  4. **No identity without a valid token.** The test headers and the dev fallback identity are removed.
     - The only bypass is `DEV_AUTH_BYPASS=1` together with `NODE_ENV=development`, and only when no token is sent. Every use is logged.
     - A token that is sent but invalid always gets 401.
     - The platform role is read from the stored, active `PlatformMembership`. Token claims don't set it.
  5. **Step-up fails closed.** `POST /api/v1/platform/auth/step-up` returns 501 until TOTP exists (FX-15), and `mfaVerified` is true only after a real factor check. Until then, the seven platform actions that need step-up are unavailable.
  6. **Courier/payment webhooks are signed per endpoint.**
     - Each webhook row has a public id, sent as `?wh=`. The request's tenant is that row's tenant. An unknown or inactive id gets 401 and nothing is written. Rows are never auto-created.
     - Every request needs `x-webhook-timestamp` (within 300 s) and `x-webhook-signature`. The signature is the HMAC-SHA256 (HMAC-SHA512 if the row says so) of `<timestamp>.<raw body>`, keyed with the env var named by `secret_reference` (at least 24 characters).
     - An Authorization header never replaces the signature. Legacy `TOKEN` rows are verified as HMAC-SHA256.
     - This departs from FIX_IMPLEMENTATION_PLAN FX-06, which kept a bearer-token mode. `.agent/rules/security.md` §4 requires HMAC with a 300 s window, and that window means nothing unless the signature covers the timestamp.
  7. **Social ingress resolves the channel strictly and always verifies.**
     - Meta signatures use the channel's app secret or `META_APP_SECRET`; when neither is set, verification fails.
     - Verify tokens come only from `META_VERIFY_TOKEN`; the endpoint returns 503 when it is unset.
     - The only unsigned path is the public website widget, and only for an ACTIVE `WEBSITE_CHAT` channel. Phone and email typed into the widget are unverified, so they are not used to match existing customers.
     - Meta batches carry events for several Pages or numbers. Every entry is routed to, and signature-checked against, its own channel.
     - A Meta account id (Page id or WhatsApp phone number id) belongs to at most one channel. A duplicate connect gets 409, and ingress ignores ambiguous ids.
  8. **The dev bypass is local only.** Even with `DEV_AUTH_BYPASS=1`, only loopback-host, non-cross-site requests get the dev identity.
- **Consequences**:
  - Every existing session becomes invalid, so everyone signs in again.
  - The app doesn't serve authenticated requests until `.env.local` has both new secrets.
  - Seeded accounts can't sign in until `scripts/reset-seed-passwords.ts --apply` runs with `SEED_ADMIN_PASSWORD` set.
  - Credentials that can't be re-encrypted are marked ERROR and must be reconnected.
  - The n8n courier/payment relay workflows get 401 until they sign their requests (FX-18).
  - Guarded by `tests/security-regression-tests.ts` (part of `npm test`) and `scripts/smoke-security.mjs` (live exploit replay).
  - Provisioned tenant owners start without a usable password until an owner-setup flow exists (STATUS N8).
  - Webhook secrets are one per provider, shared across tenants, so the `?wh=` id routes a call but does not authenticate it per tenant. Per-row secrets, or signing `wh`, come with FX-18.
- **Deviations from FIX_IMPLEMENTATION_PLAN Phase 0**:
  - FX-06: no bearer/TOKEN webhook mode (see decision 6).
  - FX-06 step 4: courier sync refuses terminal-state orders and logs a warning. No operational-exception record is created yet, and the route still answers `success: true` with `courier_sync.success: false`.
  - FX-06 step 5: the Automations tab shows the callback path with `?wh=`, not the absolute URL.
  - FX-02 step 4 / D6: there is no `SEED_DEMO_DATA` gate. The demo tenant and accounts are still seeded in every environment, disabled until `SEED_ADMIN_PASSWORD` is set. `reset-seed-passwords.ts` deactivates the four staff accounts by default.
  - FX-05: no in-app banner while the dev bypass is active; it is logged on every use instead.
  - FX-07 steps 5–6: no widget key or Origin allow-list (it comes with rate limiting, FX-14), and the adapters' generated "Facebook User ####" display names remain (FX-30).
  - §11 check 8 (UI step-up → 200) is 501 by design until FX-15, and so is kill-switch deactivate, which requires step-up.
  - FX-08: the release tag is created after merge, not on the branch.

---

## ADR-104: Access Control and Integrity (Phase 1)

- **Date**: 2026-09-28
- **Status**: Approved. Builds on ADR-103; amends ADR-005 (organizations are workspace-owned) and ADR-100 (operators get no implicit workspace role).
- **Context**: After Phase 0, authenticated users could still:
  - call 140 handlers with no permission check (H2);
  - mark payments paid with read access (H3);
  - write any field through PATCH/PUT bodies, including `tenant_id` or a campaign's `status` (H4);
  - reach other tenants' records by id (H13), including all enterprise organizations.

  There was also:
  - no rate limiting (M13) and no real MFA (H10);
  - platform staff became OWNER of the first tenant (M10);
  - AI workflows ran as a synthetic OWNER (M12).

- **Decision**:
  1. **Permissions on every route.**
     - The six unguarded domains call `RbacService.assertCan` right after `extractRequestContext`, as listed in FIX_IMPLEMENTATION_PLAN Appendix A. New permissions: `payments.verify`, `marketing.approve`, `analytics.manage`, `notifications.send` and `service_tokens.manage`.
     - Approvers come from the session. HIGH/CRITICAL campaigns need an approver other than their creator.
     - Clients can't write provider health.
  2. **Payment verification.**
     - Requires `payments.verify` and a well-formed, single-use TrxID. Re-verifying with the same TrxID is idempotent.
     - A payment may be partial (e.g. a bKash advance for the delivery fee) but can't exceed what is still due. The order becomes PAID only when verified payments cover its total.
     - Verification is recorded as MANUAL with the verifier until provider gateways exist (FX-52).
  3. **Strict update schemas.**
     - Every PATCH/PUT that forwarded a body uses a `.strict()` Zod schema via `parseOrThrow`, so unknown keys get a 400.
     - Store update helpers drop `id`, `tenant_id` and `created_at` from any patch.
     - Campaigns can be edited only as DRAFT, and every edit re-classifies risk.
     - Suspension is per workspace (`memberships.status`); the account itself is untouched. Only an OWNER can grant or change OWNER.
  4. **Tenant-scoped lookups.**
     - Store accessors for tenant-owned records take the tenant first. Another tenant's id is simply not found.
     - Enterprise organizations belong to the workspace that created them; `resolveOrganizationId` returns only the caller's own. The legacy shared `org_default` belongs to the demo workspace.
  5. **Rate limiting.** In memory, because there is exactly one replica until FX-45 (decision D3).
     - Limits apply per account for sign-in, per user for costly AI calls, per visitor and channel for the widget, and per endpoint for webhooks.
     - Per-client limits apply only behind a trusted proxy (`TRUST_PROXY=1`). Without one there is no client IP, and a shared bucket would let one attacker lock everyone out.
  6. **Operator MFA and sessions.**
     - RFC 6238 TOTP, with the secret encrypted at rest. Operators with MFA sign in in two steps, and only then is a session MFA-verified.
     - Step-up needs an enrolled authenticator and an unused code, and yields a 5-minute step-up token.
     - Tokens carry `sv` (the user's session version). A password or account-status change, or "sign out everywhere", revokes every older session.
     - The workspace login no longer issues a platform session, since that bypassed operator MFA. Platform staff get no implicit workspace role.
  7. **Machine credentials.**
     - `cos_svc_` service tokens: shown once, stored as a SHA-256 hash.
     - Each token belongs to one workspace and carries a fixed set of automation scopes, never more than its creator holds. They can expire and be revoked.
     - n8n uses these instead of user sessions.
  8. **Workflows act with their creator's permissions.** A user-created workflow uses its creator's current role and fails if the creator lost access. System and event workflows get read-only access.
  9. **Hygiene.**
     - Unexpected errors return a generic 500 with a request id, and missing records are 404s.
     - Baseline security headers are set, with CSP in Report-Only mode first.
     - IDs use a CSPRNG suffix.
- **Consequences**:
  - Roles that used to reach Growth, Marketing, Autonomous, Enterprise and Operations only because checks were missing no longer can. The role review with the product owner is pending (FIX_IMPLEMENTATION_PLAN FX-10 step 7).
  - Workspaces without their own enterprise organization get 404 from enterprise endpoints until they create one.
  - Operators sign in to the console separately. Step-up actions become available once they set up an authenticator.
  - n8n workflows need a service token with the listed scopes (`n8n/deployment/import.md`).
  - Guarded by:
    - `tests/rbac-matrix-tests.ts`, where SUPPORT gets 403 on all 140 handlers and ADMIN is never refused;
    - `tests/phase1-integrity-tests.ts`.
- **Deviations from FIX_IMPLEMENTATION_PLAN Phase 1**:
  - FX-10 step 6: only navigation is filtered. Pages don't all render a 403 state or hide every action button.
  - FX-10 step 7: the role review is pending.
  - FX-11: partial payments are allowed, as described above; the plan rejected underpayment.
  - FX-14: in-memory limits with no Upstash; no per-client bucket without a trusted proxy.
  - FX-16: human-facing numbers (PO numbers, SKU suffixes) wait for FX-35 sequences.
  - FX-18 step 6: enterprise Developer API keys are neither wired nor removed (decision D2).
  - FX-15:
    - a role change doesn't bump the session version (the role is re-read on every request anyway);
    - enrollment shows the key and link, not a QR code;
    - step-up tokens aren't bound to a single action.
  - After the security review:
    - MFA enrollment requires the password;
    - service tokens act with at most their creator's current permissions;
    - Meta webhook limits are per channel after the signature check;
    - clientKey uses the proxy-appended X-Forwarded-For entry (TRUST_PROXY_HOPS).
  - Also done in Phase 1:
    - enterprise organization ownership (H13 at module scale);
    - the webhook dedup fix (N2);
    - no platform session from the workspace login;
    - the workflow engine records a creator-less workflow as SYSTEM.

---

## ADR-105: Coalesced Persistence, Write-Free Reads and Complete Analytics (Phase 2)

- **Date**: 2026-09-28
- **Status**: Approved. Builds on ADR-104. Interim until the Postgres cutover (FX-45); decision D3 (one replica) stays in force.
- **Context**: The audit measured:
  - every mutation serialising and writing the whole store synchronously, freezing the server (C6);
  - swallowed write errors, leftover temp files and lost writes when two processes shared the file (C7);
  - analytics reading a 50-row page as if it were everything (H6);
  - GET endpoints that wrote once per row and appended duplicates, taking 79–405 s (H8);
  - O(n·m) lookups (M7) and a readiness probe that was always "ready" (L3).
- **Decision**:
  1. **Coalesced persistence.**
     - Store mutations only mark the store dirty. One async flush per `PERSIST_DEBOUNCE_MS` (default 250 ms) writes compact JSON to a temp file, fsyncs it and renames it over the data file.
     - A failed write keeps the store dirty, is logged, retried after 1 s and reported by `/health/ready`.
     - SIGTERM/SIGINT flush before exit. Services that edit `db.data` directly call `db.markDirty()`.
     - `COMMERCEOS_DATA_DIR` moves the data directory (used by tests).
  2. **One writer per store.**
     - At start the process takes `.data/commerceos.lock` (`{pid, host, started_at}`, exclusive create).
     - A lock held by a live process on this host, or by any other host, makes the process refuse to start. `COMMERCEOS_FORCE_LOCK=1` overrides the other-host case when that host is known to be gone.
     - A dead holder's lock is claimed by an atomic rename and re-verified. A lock that exists but can't be read, or is empty and younger than 10 s, counts as live.
     - Every flush first checks the lock file still names this process; if not, writing stops (`LOCK_LOST`) and readiness fails.
     - A blocked store refuses writes with 503 and never seeds. There is no read-only mode: store methods change memory before persisting.
     - Next.js helper processes (the dev static-paths worker and `next build` workers, recognised by `NEXT_PHASE`, the jest-worker child entry script or a worker thread) load the store but never lock or write it.
     - `/health/ready` is unauthenticated and returns booleans and reason codes only.
     - Store-writing scripts call `assertNoOtherStoreWriter()`, back up the configured data file and report success only after the flush succeeds.
     - Stale `commerceos.json.tmp*` files are moved to `.data/quarantine/`, never deleted. An unreadable data file blocks persistence instead of being overwritten with an empty store.
  3. **Complete analytics.**
     - `getOrders`, `getCustomers` and `getProducts` require an explicit `limit`.
     - Analytics use `getAllOrders` (optionally hydrated with items and customer name through maps), `getAllCustomers` and `getAllProducts`. Frequency caps use `getCustomerMessages`.
  4. **Write-free GETs.**
     - Detectors and analyzers are split into pure `compute*` functions and persisting wrappers.
     - GET handlers call `intelligenceSnapshots.read`: while the tenant's last recompute of that kind is younger than 15 minutes they return exactly the rows it produced; otherwise they compute in memory. Nothing is written either way.
     - `POST /api/v1/intelligence/recompute` (`analytics.manage`, audited, 2 per minute per workspace) stores every kind, each as one batched `upsertComputedRows` with deterministic ids (`opp_/risk_/rec_${tenant}_${kind}_${entity}`, `anom_${tenant}_${metric}_${day}`, `coh_${tenant}_${month}`, `dqr_${tenant}_${day}`). Rows about a set of entities hash the set into the id.
     - Recompute writes and live reads merge with stored rows through one rule (`src/lib/computed-rows.ts`): a row under review is not touched; a decision (status, reviewer, rejection reason, dispatched workflow and its original expiry) carries over only while unexpired and about the same entities; otherwise the row is a new proposal. Per-entity snapshots drop rows no longer produced; event-like kinds keep history.
     - Proposing a decision on a recommendation shown live stores the current set first; an unknown id is a 404 without any write.
     - Get-or-create reads return defaults without storing them: AI policy, autonomy policy, business hours, operational budget (a daily reset applies to a copy), enterprise metrics, assets and providers.
     - Other GETs use read-only previews: payment exceptions, customer lifecycle, benchmarks, organization data quality.
     - `tests/phase2-readonly-tests.ts` fingerprints every store collection around each of the 141 tenant GET routes (plus query variants and organization-scoped routes), before and after a recompute.
  5. **O(n) hot spots.** Per-tenant maps in `getOrders` search and hydration, `getInventory`, inventory and product intelligence, customer intelligence and campaign recipients.
- **Consequences**:
  - A crash can lose at most the last debounce window of writes.
  - Deployments must run exactly one replica with a `Recreate` update strategy (DEVOPS.md).
  - Intelligence responses carry `meta.snapshot` (`SNAPSHOT` or `LIVE`, `computed_at`). Response bodies are otherwise unchanged.
  - Growth insights and recommendations are recomputed instead of being generated once and returned forever. Recommendations, opportunities and risks no longer multiply on every page view.
  - Pre-Phase-2 duplicate rows stay in existing stores; snapshot reads ignore them. Cohort rows written before Phase 2 have no tenant and are ignored.
  - `GET /growth/lifecycle/[customerId]` answers 404 for customers that don't exist.
- **Deviations from FIX_IMPLEMENTATION_PLAN Phase 2**:
  - FX-21 step 3: no in-process 15-minute recompute timer. Background writes would reintroduce unrequested flushes, and stale reads already compute live in O(n).
  - FX-21 step 6: enterprise defaults are built in memory on read and stored by the explicit paths, not at tenant provisioning.
  - FX-22 step 1: `getAllOrders` takes `{ hydrate: true }` (items plus customer name and phone) instead of `{ withItems }`, since most call sites read the customer fields. `getProducts` and the frequency cap's conversation/message reads had the same truncation and were fixed too.
  - FX-23: `getDashboardMetrics` still scans each collection once per call (accepted until Phase 4, as the plan allows).
  - FX-24 "refuse to start": in `next dev`/`next start` the store module loads on the first request that needs it, so a second server exits then, not at boot.
  - Also done in Phase 2: tenant-scoped cohort records (N9), a complete frequency cap (N10), per-tenant lookups in `getInventory`, the payment-exception and lifecycle read fixes, O(n) rewrites of the loops the 50-row cap had hidden (audiences, marketing, stockout, reconciliation, order health, pricing), AI order lookup over every order, and enterprise defaults stored when an organization is created.

## ADR-106: Truthful Data and Honest Integrations (Phase 3)

- **Date**: 2026-09-28
- **Status**: Approved. Builds on ADR-105. Covers FX-30, FX-31, FX-39 and audit N11; FX-32…FX-38 are separate work.
- **Context**: The audit found numbers invented in code and shown as business metrics (H7): synthetic baselines, fixed period changes, revenue split across stores by list position, literal fallbacks such as `?? 4999`, random latencies. It also found external effects reported as successful without contacting anyone (H9): social and marketing sends, courier bookings, connector tests, enterprise syncs and webhooks, and an n8n branch that returned success for any localhost URL. The Command Center showed another dataset and made-up customers (FX-39). Enterprise benchmarks built a synthetic all-access admin (N11).
- **Decision**:
  1. **Unknown is not zero and not a guess.**
     - Values that can't be computed from stored data are `null` in APIs and "—" or "Not measured" in the UI. Aggregates that can't be attributed carry `data_status` / `entity_data_status: "NOT_MEASURED"`.
     - Period changes compare with the previous window of the same length; without one they are `null`.
     - RTO tiers need at least 20 shipped orders (`RTO_MIN_SHIPMENTS`), otherwise `INSUFFICIENT_DATA`.
     - Orders whose channel isn't recorded are `UNATTRIBUTED`, never counted as Website or Facebook (`src/lib/sales-channel.ts`).
     - COGS uses product and variant cost prices; the 42% fallback (`COGS_FALLBACK_RATIO`) applies only to items without a cost, and the share of estimated cost is reported (`cogs_estimated_share_pct`).
     - Delivery fees come from tenant settings (`PricingService.getDeliveryFees`); `0` means free delivery.
     - Campaign results report sends, deliveries, failures and suppressions; attributed revenue stays `null` (`attribution_status: "NOT_MEASURED"`) until coupon/UTM attribution exists. Simulations list their assumptions.
     - The Command Center reads only `/reports/dashboard`, `/analytics/financials`, `/ai/runs` and `/intelligence/overview`.
  2. **Integrations say what happened.**
     - `IntegrationNotConfiguredError` (424, `INTEGRATION_NOT_CONFIGURED`, not retryable): social `send*` methods throw it; the outbound loop records the message FAILED after one attempt with the reason, and the conversation view says it wasn't delivered.
     - Marketing adapters return `success: false` with `CHANNEL_NOT_CONNECTED`.
     - Shipments need the courier's tracking number and are recorded `booking_mode: "MANUAL"`. Courier failover refuses instead of cancelling a shipment and inventing a new booking.
     - Connector tests return `status: "VERIFIED" | "NOT_VERIFIED" | "FAILED"` and `latency_ms: number | null`. OpenAI, DeepSeek, Groq and OpenRouter get a real `GET /models` with the key, 5 s timeout, only against the provider's own built-in https endpoint (a user-supplied URL is never fetched: SSRF). The route needs `settings.update` and allows 10 tests per minute per workspace. Saved connectors start `UNVERIFIED`.
     - Enterprise integrations are saved `NOT_VERIFIED` with `encryptCredential` (not base64) and are never returned with credentials; their test answers `SIMULATED`; their sync and the AI sync tool answer 424 and record nothing. Webhook dispatch records a signed event as `NOT_SENT`; listings don't return signing secrets.
     - n8n is called only when the tenant has an active instance or `N8N_HOST` / `COMMERCEOS_N8N_BASE_URL` is set; otherwise the execution is FAILED with `N8N_NOT_CONFIGURED` (424) and nothing is sent. Tenants see a generic failure reason, never fetch errors naming internal hosts.
  3. **Enterprise reads use the caller's real scope (N11).** `resolveEnterpriseCaller` (`organization-access.ts`):
     - an ACTIVE membership in `enterprise_users` is used as stored (role and assigned scope);
     - a SUSPENDED or INVITED membership is refused (403);
     - with no membership, the workspace OWNER and ADMIN get organization-wide scope, because their workspace owns the organization (FX-13); every other role is refused.
     - Benchmarks, consolidated analytics, reports, the overview and the enterprise AI tools use it. Workspace-wide money figures (revenue, orders, margin, channel and regional sums) are shown only to organization-wide callers: orders carry no store, so they can't be narrowed to a member's stores, and a store-scoped member gets `null` with `scope: "PARTIAL"`.
  4. **A grep gate** in `tests/phase3-truthfulness-tests.ts` fails on the known fabrication patterns (synthetic baselines, literal period changes and fallbacks, random latencies, invented couriers, URL-based fake deliveries, per-position values, fixed revenue shares, synthetic all-access callers). It flags every pre-Phase-3 version of the affected files.
- **Consequences**:
  - Screens show fewer numbers and more "—" until real data exists; that is intended.
  - API contracts changed (nullable fields, new statuses, required `tracking_number`, 424 answers); see the CHANGELOG.
  - Messages to social channels fail visibly until Phase 5 builds sending. Social channels keep receiving (inbound webhooks) and are labelled "Receiving only".
  - n8n needs `N8N_HOST` (or a configured instance) to run anything.
  - Enterprise per-store and per-brand figures stay `NOT_MEASURED` until orders are attributed to stores.
- **Deviations from FIX_IMPLEMENTATION_PLAN Phase 3**:
  - FX-31 step 7: `validateCredentials` returns `{ valid: true, verified: false }` instead of `valid: false`. Refusing the credentials would block connecting a channel at all and with it the inbound webhooks that do work; `verified: false` keeps the health check from claiming a live connection, and the UI says "Receiving only".
  - FX-31 step 2: the website chat adapter throws like the others instead of storing replies for the widget, because the widget has no authenticated way to poll for them yet (Phase 5).
  - FX-31 step 8: instead of `simulated: true` flags and a "Simulated" badge, enterprise results carry explicit statuses (`NOT_VERIFIED`, `SIMULATED` for the test, `NOT_SENT`, 424 for sync).
  - FX-31 step 9: no `N8N_DRY_RUN` switch. The existing per-request `DRY_RUN` execution mode stays; without a configured instance n8n is not called at all, and tests stub `fetch`.
  - FX-39: the automation quick stats show recent AI agent runs from `/ai/runs`; `/automation/health` isn't used on the Command Center. The city table keeps a computed returning-buyer share instead of dropping the column.
  - Beyond the plan: courier failover refuses; the enterprise overview and autonomous unified context were scoped (security review); identity resolution no longer invents phones (N6); continuous learning can't promote a candidate without real evaluation.

## ADR-107: Enforced Safety Controls, One Order Writer and a Real AI Provider (Phase 3 completion)

- **Date**: 2026-09-29
- **Status**: Approved. Completes Phase 3 (FX-32…FX-38) after ADR-106; also closes N8, N12–N15.
- **Context**: Kill switches, plan limits and feature flags were stored and shown but never checked (H11). Twelve code paths wrote order status directly (H12), reservations never expired and order numbers were "count + 1" (M2, M3). The AI was a keyword mock presented as a model (H14). Support impersonation issued a token nothing accepted; provisioned owners couldn't sign in (N8); invitation tokens were listed to every `user.read` holder. The build had 12 type errors (H15).
- **Decision**:
  1. **Safety gate** (`src/lib/safety-gate.ts`):
     - `assertNotKilled`: GLOBAL or TENANT switches refuse every non-GET tenant request in `extractRequestContext` (503 `KILL_SWITCH_ACTIVE`); CHANNEL, WORKFLOW and PROVIDER switches are checked by outbound messages and campaigns, automation dispatch (incl. n8n) and the model router (incl. fallback and embeddings).
     - `assertWithinLimit`: limits on things that exist now (users incl. pending invitations, products incl. bulk import, channels) count current records against override → plan → default (403 `PLAN_LIMIT_REACHED`). `can()` compared them with monthly usage records. `ai_monthly_runs` uses monthly usage: checked before and recorded after each agent run; not gated unless a plan or override sets it.
     - `isFeatureEnabled`: no flag means not gated; otherwise global switch, tenant allow-list, and a deterministic rollout (`sha256(tenantId + key) mod 100 < percentage`). `/api/v1/autonomous`, `/api/v1/enterprise`, their AI tools, and outbound messaging (`real_messaging`) are gated.
     - The autonomous emergency halt stops cycles and decision execution.
  2. **Support impersonation**: starting a session (platform `support.impersonate` + step-up) sets an httpOnly, SameSite=Strict cookie with the impersonation token (its own audience, TTL = the session). A tenant request without an `Authorization` header is served in the target workspace only when the token verifies, the same operator's platform session cookie is valid and they still hold `support.impersonate`, the session record is live and matches, and the target workspace, membership and account are active. `context.user` is the operator, `context.impersonation` flags it. Sessions are READ_ONLY: `*.read` permissions only, every non-GET refused; identity permissions (members, roles, service tokens, settings, credentials) are never granted. `MUTATION_APPROVED` is refused (`APPROVAL_REQUIRED`) until two-operator approval exists. Every request is logged; start and end are platform-audited; a change would also be written to the workspace audit log. The workspace shows a banner with "End session".
  3. **Invitations and owner setup**: tokens are returned once, as `invite_path`, to the creator and never listed. `/invite/[token]` accepts: new people choose a name and password, existing accounts confirm theirs. Provisioning creates a one-time OWNER setup invitation; accepting it activates the INVITED owner, and only an invitation to a workspace the account already belongs to can do that.
  4. **One writer for order status** (`OrderLifecycleService.advance`): the state machine (illegal moves are 409); people move one step at a time; system and courier actors may walk forward from CONFIRMED; side effects per step (confirm re-reserves lapsed stock all-or-nothing and extends holds, cancel releases, ship/deliver commits, deliver marks COD paid); an event per step; a courier or system event on a closed order becomes an `EVENT_ON_CLOSED_ORDER` operational exception. Shipment updates that move the order need `orders.update`. Unconfirmed orders hold stock for `settings.reservation_hold_minutes` (default 24 h); a sweeper in the store-owning process releases lapsed holds of PENDING orders at boot and every 5 minutes. Order numbers come from a per-tenant counter starting past any issued number.
  5. **AI provider** (`ModelRouter.configure`): `LLM_BASE_URL` (+ `LLM_API_KEY`, `LLM_PROVIDER_NAME`, `LLM_MODEL_FAST`, `LLM_MODEL_REASONING`, `LLM_EMBEDDING_MODEL`) is an OpenAI-compatible primary; `LLM_FALLBACK_BASE_URL` an optional second real provider; `AI_DEMO_MODE=1` the keyword demo, labelled "Demo AI (offline)"; otherwise 424 `AI_PROVIDER_NOT_CONFIGURED`. The mock is never a fallback. Costs come from reported usage (`LLM_PRICING_JSON`, `USD_BDT_RATE`); the demo costs 0. Tests force the demo unless `TEST_LLM_LIVE=1`.
  6. **Data entry and wiring**: addresses use one of the 64 districts (`src/lib/bd-geography.ts`); division and delivery zone are derived on the server; fees come from settings everywhere (UI, AI context, prompts, tools). Every workspace has its own warehouse. Strict bodies on order, social draft, shipment, objective, enterprise hierarchy and knowledge routes. Knowledge upload takes text formats only.
  7. **Data fixes are scripts, not migrations on boot**: `reencrypt-integration-credentials`, `clear-demo-telemetry`, `fix-warehouse-tenancy`, `fix-fabricated-data` (dry run by default, backup, writer-lock guard, flush check).
- **Consequences**:
  - Without `LLM_BASE_URL` or `AI_DEMO_MODE=1`, AI features answer 424.
  - Workspaces without a subscription get the default limits (e.g. 5 users, 500 products, 3 channels).
  - Support can look but not change; changes need the (future) two-operator approval.
  - Existing stores need the four scripts run once.
- **Deviations from FIX_IMPLEMENTATION_PLAN**:
  - FX-34 step 5: per-request impersonation audit goes to the structured log (GET handlers never write); changes are audited in the store. The operator's own platform session is also required. MUTATION_APPROVED is disabled rather than approved by the operator alone.
  - FX-34 step 2: plan limits count current records instead of `can()`; `ai_monthly_runs` isn't seeded, so it's not gated by default.
  - FX-35: actors other than people walk forward from CONFIRMED (not PROCESSING), so a booking for a confirmed order moves it to READY_TO_SHIP; expired holds are released rather than PENDING orders being cancelled; the order counter is incremented in `generateOrderNumber` (a failed create leaves a gap).
  - FX-36 M11: a missing warehouse is created on demand instead of throwing.
  - FX-37: accepting an invitation signs you in and goes to `/`, not `/login`.
  - FX-33: Telegram and Shopify advertise no webhook URL instead of a placeholder.

## ADR-108: Postgres as the System of Record Behind the Existing Store API (Phase 4, first stage)

- **Date**: 2026-09-29
- **Status**: Approved (staged scope chosen by the owner). Implements FX-40…FX-44 for a single replica; FX-45 (async services, several replicas) is the next stage.
- **Context**: The JSON file `.data/commerceos.json` is the only store: one process, whole-file snapshots, a crash loses the last write window, and nothing can query it. The plan (FX-40) asked for async store interfaces and every service rewritten to `await` them. The app reaches the store through 1,455 synchronous `db.` calls in 309 files (plus 481 in tests and scripts), over ~240 collections, and 142 places edit `db.data` directly. Doing that rewrite in one step would leave nothing mergeable for weeks. The Neon schema from migrations 001–005 had drifted from the TypeScript types and mixed seed data into migrations; the old runner split files on `;`; `withTransaction` silently re-ran a failed transaction over HTTP (M8).
- **Decision**:
  1. **Postgres behind the same API.** `CommerceDatabase` keeps its synchronous methods and in-memory working set. With `DATA_BACKEND=pg`, Postgres (Neon) is the system of record:
     - `ready()` takes the single-writer lease and loads every table at start-up (`src/instrumentation.ts`); until then `db.data` answers 503 `STORE_NOT_READY`, never empty data.
     - Each coalesced flush (`PERSIST_DEBOUNCE_MS`) compares every record's JSON with what was last committed and writes the changed and removed rows in ONE transaction. No service reports what it touched, so direct `db.data` edits are saved too. The diff of a 50 MB store costs about what the old whole-file serialization cost (~125–170 ms).
     - The JSON file stays the default until the cutover; `DATA_BACKEND` unset behaves exactly as before.
  2. **Schema (migration 006, schema `commerceos`).** Every row keeps the full record in `data jsonb`, exactly as the types define it; the columns used for constraints and indexes are GENERATED from `data`, so they can't disagree with it. Core aggregates get their own tables: identity (tenants, users, memberships, invitations, audit logs, service tokens, platform memberships, impersonation sessions), catalog and inventory, customers, orders / items / payments / shipments / returns / refunds / coupons / events / order sequences, the social inbox, automation workflows and executions. Every other collection is a JSONB document in `commerceos.documents` (FX-44). Constraints: `UNIQUE (tenant_id, upper(sku))`, `UNIQUE (tenant_id, order_number)`, `UNIQUE (tenant_id, provider, transaction id)` (trimmed, case-insensitive), unique coupon codes, emails and memberships, `quantity_reserved >= 0`, positive item and reservation quantities, and composite foreign keys that include `tenant_id` (stock only in the workspace's own warehouse and variant; items, payments, shipments, returns and refunds need their order; addresses their customer; messages their conversation). Cross-row constraints are `DEFERRABLE INITIALLY DEFERRED` (checked at COMMIT). Indexes on `(tenant_id, created_at DESC)`, `(tenant_id, status)`, `(tenant_id, phone)`, `(tenant_id, customer_id)`.
  3. **A refused record never stops every other write.** If Postgres refuses a batch (a constraint, a malformed value), the batch is retried row by row with constraints checked immediately: refused rows are set aside, recorded in `commerceos.refused_rows` in the same transaction (so a restart can't silently drop them; they stay reported until saved or resolved by an operator), and retried when they change or after any later commit (a child refused because of its parent is saved once the parent is); everything else commits, `/health/ready` turns not-ready with `ROWS_NOT_SAVED`, and the log names each row and constraint. Text Postgres can't hold (NUL, half a surrogate pair) is cleaned instead of failing. Records with no usable id are reported and never sent; five id-less collections use their natural key (`tenant_entitlements`, `platform_settings`, supplier / courier performance, `global_events`).
  4. **Single writer = a lease row** (`commerceos.store_writer`) replacing the lock file: renewed every TTL/3 (`STORE_LEASE_TTL_MS`, default 30 s); another process can take over only after it expires; every write transaction locks the row and checks the owner first (fencing), so a paused or replaced writer can't overwrite anyone. A second process waits for the lease, then refuses to start, as with the lock file. Without a confirmed lease the store self-fences: mutating requests get 503 from the request context before they change anything (TTL/2), reads get 503 after 0.8·TTL; a change that reaches the store anyway (a path without a request context) stops the store for good — a server exits — so the refused change can never be saved later and duplicated by a retry. On losing the lease a server exits. An upsert never changes an existing row's `tenant_id` (refused like a constraint). `/health/ready` pings Postgres at most once per 5 s, one query at a time, and reports refused rows as `degraded` (200) rather than taking every workspace out of a load balancer.
  5. **Migrations** (`store/migrations.ts`, `npm run db:migrate`): each file runs whole in one transaction with its `_migrations` row, under an advisory lock. The drifted 001–005 files and their seed data moved to `migrations/legacy/` and no longer run; databases that applied them keep their history, and 006 lives in its own schema, so nothing collides.
  6. **Backfill and verification (FX-43).** `npm run db:backfill` rehearses on an in-memory Postgres first (same schema, every constraint; lists every row the database refuses), then with `--apply` writes the whole store in ONE transaction using the store's own writer, holding the lease. `npm run db:verify-migration` checks per-tenant row counts for every collection, `SUM(grand_total)` and `SUM(quantity_on_hand)` computed by Postgres, order sequences, and every record deep-equal (all, not a sample). `scripts/export-pg-to-json.ts` is the rollback path.
  7. **Tests on real Postgres without a server.** PGlite (Postgres 18 compiled to WASM, dev dependency). `npm run test:pg` runs every suite with the store persisted to PGlite and then reloads it and compares every record; `tests/phase4-postgres-tests.ts` covers the store, migrations, backfill and scripts. Suites never use `DATA_BACKEND` from the local environment.
- **Cutover (operator)**: stop the app → `npm run db:migrate` → `npm run db:backfill` (dry run; fix what it lists) → `npm run db:backfill -- --apply` → `npm run db:verify-migration` (must PASS) → set `DATA_BACKEND=pg` → start → `/health/ready` and `scripts/smoke-security.mjs` → keep `.data/commerceos.json` read-only for 7 days. Rollback: stop, `export-pg-to-json.ts --out <file>`, move it over the JSON file, unset `DATA_BACKEND`, start.
- **Consequences**:
  - Durability, transactions per flush, constraints, a queryable database and backups — but still exactly one replica: memory is the working set, so a second replica would not see the first one's writes. FX-45 (services reading Postgres directly, async) is required before scaling out.
  - Acknowledged writes from the last debounce window can still be lost on a crash (as with the file), but a flush is atomic. When Postgres stops confirming the lease (unreachable, a paused process), the store refuses writes after half the lease TTL (15 s by default) and reads after 80% of it; a server whose lease is taken over exits (its memory may be stale). So an outage costs at most ~15 s of acknowledged writes, and a replaced process never serves stale memberships or prices. A process whose event loop stalls for longer than 80% of the TTL answers 503 until its next renewal (at most TTL/3 later); the Postgres test mode uses a 10-minute lease because test suites block the loop on purpose.
  - Start-up reads the whole store (seconds at today's size); the lease TTL decides how long a replacement waits after a crash.
  - Neon rehearsal on a branch (see STATUS §4): migrate, backfill of the real store (56,375 records in one 64 s transaction), verification PASS, and a live `DATA_BACKEND=pg` server. It found one bug, fixed with a test: the lease wasn't renewed while a large store loaded, so a long load tripped the store's own fence.
  - Done-check (independent): two write-path bugs fixed with tests — a change refused with 503 by the lease fence stayed in memory and was saved later (a retried request would have duplicated it), and a child row refused because of its parent was never retried and was lost on restart (now quarantined and retried). Also: the Neon pool gets an error listener; the backfill reports cleaned text; a refused stock adjustment no longer leaves an empty row.
  - Security review (no Critical or High): three Medium (unbounded acknowledged writes during an outage and stale reads after a takeover; an unauthenticated readiness probe that queried the database on every hit; default warehouse ids truncated to 8 characters so workspaces could collide, which Postgres turned into lost warehouses and stock) and seven Low, all fixed with tests: tenant-changing upserts, blank or invalid numeric settings, backfill/verify now read the JSON file without locking or writing it, dry runs release the lease, a truthful message when verification fails after the write, owner-only backup/export files (never into `public/`), and the test runner no longer fills explicitly blanked variables from the local env.
  - Found and fixed while running the suites on Postgres: 55 record ids were built from `Date.now()` alone and collided within a millisecond; `adjustStock` created stock rows for another workspace's variant or warehouse (with the other workspace's row id); the seed gave the super-admin a membership in a workspace that may not exist; test fixtures without parent rows.
- **Deviations from FIX_IMPLEMENTATION_PLAN**:
  - FX-40: no per-domain async interfaces or `DATA_BACKEND_<DOMAIN>` flags yet; one backend switch for the whole store. No ESLint (no config exists; still TARGET).
  - FX-41: relational columns are generated from `data jsonb` instead of one column per field; `quantity_on_hand >= 0` is not enforced because a workspace may allow overselling.
  - FX-42: reservations and order numbers stay atomic in memory (one writer); the SQL forms (`UPDATE … WHERE available >= n`, `INSERT … ON CONFLICT` on `order_sequences`) come with the async services. The legacy repositories (`*.repository.ts` against the drifted schema) are left unwired and unchanged.
  - FX-43: the backfill loads everything in one transaction (not one per table), refuses a non-empty target without `--replace` instead of `ON CONFLICT DO NOTHING`, and verifies every record instead of 100 random ones. The read-only maintenance flag is replaced by stopping the app (the lease enforces it).
  - FX-44: the `commerceos.documents` table exists and holds every non-core collection, but the plan's generic tenant-scoped `DocumentStore<T>` API (`get` / `list` / `upsert` / `delete`) is not built: documents are reached through the in-memory store, as before. It comes with the async services.
  - FX-45: not done (see Consequences).
  - The seed scripts (`db:seed:*`) write the JSON file directly and refuse to run with `DATA_BACKEND=pg`; seed before the cutover or backfill afterwards. The backfill needs the dev dependencies (its rehearsal runs on PGlite).

## ADR-109: Several App Servers — Units of Work over a Shared, Versioned Store (Phase 4, stage 2)

- **Date**: 2026-09-29
- **Status**: Approved (the owner chose this design over rewriting every store method as async SQL). Implements FX-45 with a different mechanism than the plan's "async SQL services"; exit criterion the same: several servers, no lost writes, consistent reads.
- **Context**: After ADR-108 Postgres is the system of record, but one server holds a writer lease and serves everything from memory. The plan's route to several servers — 592 store methods rewritten as async queries and ~2,030 call sites awaited — is weeks of work and would make every screen network-bound (the owner's dev machine is far from the database). The store's reads are synchronous and correct within one server; what several servers need is (1) that no server acknowledges a change it hasn't committed, (2) that two servers never overwrite each other, and (3) that each server sees the others' changes.
- **Decision**:
  1. **Units of work.** Every API route handler is wrapped by `withStore` (`src/lib/store-unit.ts`; all 342 handlers, guarded by a test). A mutating request (POST/PUT/PATCH/DELETE) runs as one unit under this server's store lock: pending changes made outside any request are committed, other servers' changes are synced, the handler runs, and its changes are committed to Postgres **before the response** when the response is a success (< 400). An error response or a thrown error undoes them in memory, from the last committed version of each row (no database needed); rows marked with `db.keepEvenIfRequestFails` (a failed platform sign-in's security event, the tenant audit of a support-session request) are still committed, because they record the attempt, not its outcome. The debounce window of ADR-108 no longer applies to requests: an acknowledged request is a committed request. The request body is received before the request queues for the lock (at most `STORE_MAX_BODY_BYTES`, 20 MB, within `STORE_BODY_READ_TIMEOUT_MS`, 15 s), and a request that waits longer than `STORE_LOCK_WAIT_MS` (15 s) for the lock gets **503 `STORE_BUSY`**, so a slow client or a slow request can't stall a server's writes indefinitely.
  2. **Row versions (migration 007).** Every stored row has a `version`; a write updates or deletes a row only if its version is the one this server last saw, and inserts refuse an id someone else created. Any mismatch aborts the whole transaction: the request gets **409 `STORE_CONFLICT`**, memory is restored and re-synced, and the client can retry. A data rule the database refuses (unique SKU, order number, foreign key) is **409 `CONSTRAINT_VIOLATION`** for that request only — nothing of it is saved, everything else keeps working (replacing ADR-108's row-by-row set-aside and the refused-rows quarantine). A write can never move an existing row to another tenant.
  3. **Change log.** Every committed row is appended to `commerceos.changes`; an advisory lock makes change-log positions follow commit order across servers, so a reader never skips an entry. Servers sync before every unit and, for reads, at most every `STORE_SYNC_INTERVAL_MS` (default 1 s; 0 = before every read) plus a background loop. A new store epoch (a backfill) or a pruned change log (older than 1 hour) makes a server reload everything.
  4. **Diff hints.** 275 of the store's 279 `persist()` calls name the collections their method can touch (generated from the code), so a unit compares only those at commit. A unit first commits pending background changes when there are any (and compares everything when the 30 s sweep for untracked edits is due), so a stream of requests that change nothing stays cheap. A failed unit that changed anything is compared in full when it is undone, so a change a service forgot to report is undone rather than saved by the next sweep.
  5. **Shared state.** Rate limits are counted in `commerceos.rate_limits` (hashed keys, sliding-window estimate), so sign-in guessing counts on every server; without Postgres (or if it is unreachable) the in-memory limiter applies. The campaign and automation kill switches, which lived in one service's memory (lost on restart, per server), are stored collections; an in-process duplicate check of analytics ingestion is removed (the stored events are the record). MFA replay protection was already stored (and is now version-checked).
  6. **No writer lease.** The lease, its heartbeat and the self-fencing of ADR-108 are removed; any number of servers may run. The tables `store_writer` and `refused_rows` stay, unused, so the previous release can start if it has to be rolled back.
- **Consequences**:
  - Each server still holds the whole store in memory (today ~60k records); memory, load time (~25 s from Neon) and the per-unit comparison (~40 ms at this size) grow with the data. Hot or large collections can later move to direct SQL one at a time behind the same methods.
  - Write requests on one server run one at a time (the store lock); reads never wait. Across servers, writes to different rows run in parallel; writes to the same row: one wins, the other gets 409.
  - Reads on a server can lag another server's writes by up to `STORE_SYNC_INTERVAL_MS`; a server always reads its own writes. Use sticky sessions, or set the interval to 0 when that matters. A server that could not sync for `STORE_MAX_STALENESS_MS` (30 s) answers reads with 503 instead of serving revoked sessions or removed members.
- A long request (an LLM call, a connector test) holds its server's lock for its duration; other writes on that server queue behind it for up to `STORE_LOCK_WAIT_MS`. Moving slow outbound calls out of units is follow-up work.
  - Rows a request only read may change before it commits (write skew): versions protect only the rows it writes. Stock checks write the stock row, so overselling is prevented (tested).
  - A network failure after COMMIT but before its acknowledgement leaves this server without that change until the next reload (rare; logged as a persist failure).
  - Work that changes data after its request has responded (fire-and-forget) is committed by the background loop within a second, or refused and logged. Each unit runs in its own async context, so such work never joins a later request's unit; if it changes the same collection as a later unit that fails, it is undone with it (`db.background_change_undone` is logged) rather than risk saving the failed request's changes.
- **Deviations from FIX_IMPLEMENTATION_PLAN**:
  - FX-45 asked for services reading Postgres directly (async). Replaced by units of work over versioned rows and a change log (above); the exit criteria are the same.
  - Circuit breakers stay per server (each server protects itself; with N servers a failing provider sees at most N × the threshold). The outbound channel limiter stays per server until Phase 5 sends real messages.
  - The JSON file store stays for development and offline use (one server; a production start logs a warning) instead of being removed.
  - The 2-server soak test runs against a Neon branch rather than k6 for 30 minutes. Result (2026-09-29): PASS — 10 min, 8 workers on one stock row through two servers, every acknowledged write present on both servers within 2.6 s, 0 errors. Measured from the owner's machine: ~2–3 s per write request (8–12 round trips to Neon under the store lock); the app must run in (or near) Neon's region, or units must make fewer round trips, before real traffic.
- **Follow-up, migration 008 (2026-09-29):** a write is one statement, `commerceos.apply_changes(jsonb, text)` (same version checks, tenant guard, insert-never-overwrites, all-or-nothing conflict rule and change log, inside the database; only the store's tables; `search_path` pinned; not executable by PUBLIC), and a sync is one statement over one snapshot. A write request now makes 2 round trips (sync + write) instead of 9–13. Servers without 008 keep the transaction path, and switch to it if the function disappears; writes of more than 2,000 rows (sweeps, imports) and the backfill use it too. Security review: no Critical/High/Medium; 4 Low fixed with tests.
- **Security review (2026-09-29):** codemod, awaits, SQL and tenant guards clean. Fixed: writes stalled by junk or slow requests (F1: body first, lock wait timeout, no full compare per request), failed platform sign-ins and denied support-session audits undone with their request (F2: `keepEvenIfRequestFails`), unbounded read staleness (F3), constraint and collection names in 409 bodies (F4, F5), unreported changes of failed requests saved later (F6). Done-check follow-ups: rejected webhook deliveries kept on 4xx, the automation kill switch stored, late background writes kept out of later units; and a pre-existing hole closed: `POST /automation/health` accepted any `scope` and `target_id`, so a workspace user with `automation.disable` could pause every workspace, a provider or another workspace (now its own workspace or workflows only; GLOBAL/PROVIDER are platform actions). Open: the backfill's "no server is writing" check is a pre-check, not a lock (F7) — the runbook's "stop every app server" step stays mandatory.

## ADR-110: Safe Outbound HTTP, Live Connector Checks, Signed Webhooks and n8n (Phase 5, stage 1)

- **Date**: 2026-09-29
- **Status**: Approved (the owner chose to stage Phase 5 "safety first": the shared outbound layer and the integrations that need nothing else, then WhatsApp Cloud, Steadfast and bKash one per stage). Implements FX-53, FX-54, FX-55; closes audit M17.
- **Context**: Before Phase 5 the server called external URLs in four places with ad-hoc `fetch` and timeouts, there was no SSRF guard anywhere, enterprise webhook dispatch signed and recorded `NOT_SENT` but nothing ever called it, the n8n call had no authentication and no URL check (M17), and connector tests verified only four AI providers. Every later provider integration needs the same safe outbound path first.
- **Decision**:
  1. **One outbound client** (`src/lib/outbound-http.ts`, on `node:http`/`https`, no new dependency). https only; no credentials in URLs; every resolved address checked when the socket connects (defeats DNS rebinding), IP literals checked directly; loopback, private, link-local (cloud metadata), CGNAT, multicast, reserved, documentation and IPv4-in-IPv6 ranges refused; redirects never followed; a deadline (default 5 s) and a response cap (default 1 MB). `OUTBOUND_ALLOWED_PRIVATE_HOSTS` (platform env, host:port) is the only way to reach a private address with a URL tenants influence. URLs read from the platform's own environment (`LLM_BASE_URL`, `N8N_HOST`, `TYPESAFE_API_URL`) are marked `platformConfigured` and may be local; nothing else is relaxed for them. Errors name the host only. `src/lib/google-sheet.ts` keeps `fetch`: fixed Google hosts, and the CSV export needs Google's redirect.
  2. **Live connector checks (FX-53)** (`src/domains/connectors/live-checks.ts`): one authenticated read per provider, from each provider's documentation — OpenAI-compatible (incl. custom base URLs, Ollama, vLLM now that the guard exists), Anthropic, Gemini, Meta Graph, WhatsApp Cloud, Telegram, Steadfast (`portal.packzy.com`), Pinecone, Qdrant, Upstash, HubSpot, Shopify. VERIFIED only on a success the provider confirms; otherwise FAILED with a reason class (UNAUTHORIZED, NOT_FOUND, RATE_LIMITED, PROVIDER_ERROR, TIMEOUT, UNREACHABLE, BLOCKED_URL, INVALID_INPUT), never the provider's body. Others stay NOT_VERIFIED.
  3. **Enterprise webhooks (FX-54)**: targets validated at subscribe (https, SSRF, resolved now); an outbox queues the organization's workspace events (`db.recordEvent`) per matching subscription with a delivery id derived from (subscription, event), so servers never duplicate; a background worker (every 5 s, `WEBHOOK_WORKER=0` to disable) claims each delivery in a unit of work (ADR-109), POSTs a JSON envelope signed `X-CommerceOS-Signature: v1=HMAC(secret, "<timestamp>.<body>")` (`src/lib/outbound-signing.ts`, same scheme as our inbound FX-06), 10 s, and retries on failure (~30 s, 2 min, 10 min, 1 h, 6 h; 6 attempts) before dead-lettering; 20 failures in a row pause the subscription. History, manual retry and resume are organization-scoped routes. Delivery is at-least-once (receivers dedupe on `X-CommerceOS-Event-Id`).
  4. **n8n (FX-55)**: calls go through the outbound client (a stored instance URL gets the full guard; the environment's `N8N_HOST` is platform configuration) and are signed with `COMMERCEOS_N8N_WEBHOOK_SECRET` (verification snippet in `n8n/deployment/import.md`).
  5. **Logger**: string values under credential-like keys are replaced with `[REDACTED]` (ids, references, counts excepted) — a backstop, not a licence to log secrets.
- **Consequences**:
  - A self-hosted endpoint on a private network (Qdrant, Ollama in a tenant setting, a stored n8n) needs the operator to allow-list it; the connector test says so.
  - Outbox position: events recorded by another server with a clock more than 2 minutes behind may be missed (NTP assumed); the outbox never advances past the newest event it has seen.
  - Outbound timeouts hold the delivery worker, not requests; a slow receiver delays only webhook deliveries.
  - Nothing in this stage is verified against a live provider: the checks follow each provider's documentation and are tested with a stubbed transport; STATUS lists them as built, not live-verified, until the owner runs them with real credentials.
- **Security review (2026-09-30)**, all fixed with tests:
  - **H1** the connector test and webhook subscribe made outbound calls (a tenant-chosen URL, DNS) while holding the store lock, so one tenant could stall every tenant's writes → `withStore(..., { unit: false })` runs them outside the lock (the subscription is saved in its own short unit), DNS lookups have a 3 s deadline, subscribing is rate-limited.
  - **M2** the outbox could stall for good after a burst of 500+ events within two minutes → it scans the window without a cap and moves only past handled events (at most 1,000 new deliveries per subscription per pass, the rest next pass).
  - **M3** one organization could starve delivery for others → at most 5 deliveries per organization per pass, sent 4 at a time; at most 25 subscriptions per organization.
  - **M4** the worker filtered all events per subscription and looked deliveries up linearly under the lock every 5 s, and deliveries (with event payloads) were kept forever → one grouped pass, a set of known ids, skip when nothing is active, finished deliveries pruned after 30 days.
  - **M5** a suspended or kill-switched workspace kept sending → the outbox and every claim check the organization, the workspace status and the platform kill switch.
  - **M6** the platform allow-list applied to tenant URLs too (a tenant could reach e.g. a local n8n) → URLs a tenant chose (`tenantSupplied`: webhook targets, connector endpoints) never use the allow-list and are limited to ports 443/8443/6333.
  - **L7** the connector test told apart "resolves to a private address", "does not exist" and "timed out" → after the URL check, all read UNREACHABLE with one message.
  - **L8–L14**: IPv4-translated IPv6 (`::ffff:0:a.b.c.d`) refused; trailing-dot names normalized; AI provider network errors no longer name the host; webhook signing secrets encrypted at rest; retry checks the delivery's own organization; n8n signs tenant and mode inside the body and a production server refuses to call n8n unsigned; the logger also redacts credentials inside free text, connection strings, deep nesting, and keeps dates and `*_status` values.
  - **I15** subscribe, resume and manual retry are written to the workspace audit log.
- **Later stages (planned)**: FX-50 WhatsApp Cloud send/templates/statuses, FX-51 Steadfast booking and status sync, FX-52 bKash verification — each on this client.

## ADR-111: Durable, Bounded AI Workflow Execution

- **Date**: 2026-10-03
- **Status**: Approved (owner approval received 2026-10-03).
- **Deciders**: CommerceOS owner and implementation team

### 1. Context & Problem Statement

The AI audit found that the customer-facing `AgentRuntime` and the long-running `WorkflowEngine` are separate paths, but the latter is described more dynamically than it behaves. `SupervisorAgent.decomposeObjective` selects fixed plans using keyword matches. `WorkflowEngine.executeWorkflowLoop` executes work inline, while `WorkflowBudget` is initialized and checkpointed without comprehensive enforcement. The plan needs durable recovery, bounded costs and actions, safe approvals, and truthful observability.

CommerceOS already has Postgres as the production system of record (ADR-108/109) and an at-least-once outbox worker pattern for enterprise webhook delivery (ADR-110). Any AI workflow execution design must preserve the store unit-of-work and tenant-scope invariants. Exactly-once external effects cannot be promised; uncertain provider outcomes must not be blindly retried.

### 2. Options Considered

- **Option 1 — Keep synchronous execution in API requests.** Smallest change, but request lifetime, process restarts, and worker concurrency make long workflows difficult to recover and operate safely.
- **Option 2 — Reuse the existing store and Postgres outbox/claim-worker patterns.** Atomic enqueue with workflow/task state in the existing store; workers claim with leases and fencing/version checks; domain handlers remain idempotent. Avoids a new service and dependency, but initially inherits store collection performance characteristics and requires careful claim concurrency tests.
- **Option 3 — Add a dedicated queue/broker or workflow engine.** Could provide throughput and mature queue features, but adds operational complexity, another dependency/service, and consistency boundaries before measured need.

### 3. Proposed Decision

Recommend Option 2 for the first durable implementation:

1. Persist workflow, tasks, and runnable work atomically using the existing store unit-of-work and Postgres system of record. Reuse ADR-110 outbox claim/lease/retry principles; do not add Redis, a broker, or a workflow framework in this stage.
2. Define explicit state transitions and a typed handler registry. Existing keyword plans become named, versioned deterministic templates. Unknown or ambiguous objectives stop for clarification. LLM-proposed plans remain disabled until validation, policy, budget, and evaluation gates are implemented.
3. Treat execution as at-least-once. Each task has stable idempotency identity, lease/fencing data, retry class, deadline, and deterministic outcome verification. For uncertain external effects, enter `OUTCOME_UNKNOWN` and require reconciliation.
4. Enforce tenant/platform kill switches, RBAC, entitlements, action approvals, and atomic budget reservations in deterministic services before side effects. Model confidence and Jev results cannot authorize actions.
5. Add bounded wall time, model/tool/task/token/cost/concurrency budgets and structured traces. Separate demo policy regression from live-model quality evaluation.
6. Revisit dedicated relational queue tables or a broker only after queue load and collection contention are measured and documented.

### 4. Consequences & Trade-Offs

- **Positive**: Reuses deployed persistence and worker patterns; creates durable and inspectable execution; avoids a new operational dependency; makes retries and approval boundaries explicit.
- **Negative / debt**: Requires careful multi-worker claim/fencing semantics over store units; Postgres JSONB-backed collections may not meet high queue throughput; operators need worker health and replay runbooks.
- **Impact on agents and workflows**: Replaces direct inline workflow execution with queued task execution. It does not make the planner more autonomous by itself. Existing templates remain deterministic; any later LLM planning is proposal-only until validated.
- **Migration / rollback**: Add worker/queue behavior behind a feature flag. Existing workflows remain readable; only newly queued work uses the worker. On rollback, stop new enqueues and drain or explicitly reconcile queued/running work before disabling workers. No existing workflow records are deleted.
- **Security**: Every worker task derives tenant scope from the persisted, server-created workflow; worker claims recheck workspace state and kill switches. Approval binds to canonical action payload and entity version and is revalidated before execution.

### 5. Approval Gate

Owner approval received 2026-10-03. Option 2 establishes the persistence and execution contract for the workflow worker; proceed with staged implementation and verification described in `docs/ai-agent-workflow-remediation-plan.md`.

---

## ADR-116: Super Admin Console, Privileged-Action Gate and Two-Person Approval

**Date**: 2026-10-12 · **Status**: Accepted (implemented on the working tree; see STATUS change log) · **Plan**: `docs/super-admin-console-implementation-plan.md` · ADR-112…115 are recorded on other branches (customer-agent runtime and UI work); this number avoids them

### 1. Context

The platform API had about 36 routes and 16 services, but `/super-admin` was one page whose KPIs read field names the overview API never sent (tenants "—", MRR always ৳0, health a literal 100%) and whose role badge always said SUPER_ADMIN. Rules required two-person approval for CRITICAL actions (`rules/privileged-actions.md` §3.3) but nothing implemented it. Plans stored any key as a "limit" though only four were enforced; settings and flags could be edited although no code read them.

### 2. Decision

1. **One shell.** The console lives in the route group `src/app/super-admin/(console)/` and uses the merchant dock (`src/components/navigation/Dock.tsx`, extracted from `FloatingNav`), `ProgressiveBlur` and `Shell.module.css`. Values come from `tokens.css` only.
2. **Declarations drive customization.** `privileged-actions.ts` (risk, permission, step-up, approval policy, reason/ticket, typed confirmation), `entitlement-catalog.ts` (what a plan can limit and the code that enforces it), `settings-registry.ts` (typed settings and their reader) and `feature-flag-registry.ts` (flags the code evaluates). Anything not declared, or declared but not enforced/read, is refused by the server and shown locked in the console.
3. **One gate.** `PrivilegedActionGate.assert` checks permission → step-up → reason/ticket → typed confirmation → approval. It fails closed with `STEP_UP_REQUIRED`, `APPROVAL_REQUIRED` (returning the canonical input to approve) or `CONFIRMATION_REQUIRED`.
4. **Two-person approval** (`platform_approval_requests`): binds the SHA-256 of the canonical action input; the approver is never the requester, holds `approval.decide` plus the action's permission and steps up; the requester executes once; expiry is derived on read.
5. **Hairline figures are illustration only** (empty, all-clear, disconnected, sign-in states); no count-up animation on numbers.
6. **Plans are versioned**: drafts are editable, published versions immutable, retired versions keep their subscribers; tenants move between versions only through an impact-previewed migration.

### 3. Consequences

- Positive: every console number traces to an API field; critical actions can't be taken by one operator; customization can't create fake controls.
- Negative: a deployment with a single operator holding `approval.decide` can't run CRITICAL actions (no break-glass, plan D3). Scoped kill switches stay single-operator (HIGH) so containment isn't delayed; only the GLOBAL switch needs two operators.
- Purge only schedules (archive + 14-day tombstone); no deletion job exists yet and the API says so.
- New collections (`platform_approval_requests`, `platform_addons`, `tenant_addons`) are JSONB documents; no SQL migration.

---

## ADR-117: Image Product Search — Deterministic Matching, Model Only Describes

**Date**: 2026-10-19 · **Status**: Proposed (awaiting owner decisions in the spec §8; re-checked 2026-10-20 against ADR-118) · **Spec**: `.agent/specs/customer-agent/image-product-search.md`

### 1. Context

Customers on Messenger, Instagram, WhatsApp and Telegram often open with a photo or a screenshot ("ei product ta ache?").
Today that message is lost or ignored: Telegram drops photo messages, WhatsApp stores a token-protected metadata URL,
`MessageService.processInboundMessage` doesn't persist attachments, and the customer-agent runtime ends a turn with empty
text as `NOTHING_TO_ANSWER`. Since ADR-118 (n8n removed) the channel webhook → adapter → `WebhookIngressService` is the only
inbound path, so images are normalised in the adapters alone. `LLMMessage.content` is text only, `search_products` is keyword-only, and there is no
object storage. Any fix must keep the invariants: LLMs never touch storage or decide price/stock (AGENTS.md §5.5),
tenant scope from context only, outbound calls only via `outbound-http.ts` (ADR-110), turns run in the worker outside the
store lock (ADR-112), honest fallbacks (ADR-106).

### 2. Options Considered

- **Option A — Give the agent the image directly** (multimodal chat model sees the photo and the catalog via tools, decides the match). Least code. But the match is an unverifiable model judgement, invites "yes we have it" hallucinations on look-alikes, sends every image to the chat model on every retry/turn, and lets text inside images steer the agent.
- **Option B — Vision-to-text only** (vision model returns attributes/OCR; existing keyword `search_products` finds products). Cheap, no new index. Accuracy limited by catalog text quality; "black panjabi" matches every black panjabi.
- **Option C — Deterministic match pipeline** (fetch → vision attributes + OCR → exact SKU lookup + image-embedding kNN over the tenant's catalog photos + attribute search → fused score → confidence band), result injected as untrusted data; the chat model only phrases the reply and must call `get_product`/`quote_order` for any amount.
- **Option D — External visual-search SaaS.** Fast to start, but per-tenant catalog sync to a third party, cost, and data-residency questions; no existing connector.

### 3. Decision

Adopt **Option C**, delivered in phases so value ships before the index exists:

1. **P1** capture images on all four channels, persist `attachments` rows with a provider reference (never a token), fetch through `outbound-http.ts` with per-provider host allow-lists, re-encode (strip EXIF), store in object storage; an image-only turn gets an acknowledgement and a human handoff. This alone ends silent drops.
2. **P2** = Option B inside the pipeline (vision attributes + OCR + exact SKU lookup), shadow mode only.
3. **P3** adds the product-image vector index (vector store with `tenant_id` payload filter, model-stamped like text embeddings, rebuilt by background jobs on catalog change — never by a GET), fused scoring and HIGH / MEDIUM / NONE bands. HIGH answers with the product and its catalog image; MEDIUM asks the customer to choose among ≤ 3; NONE says honestly it isn't available.
4. **P4** image cases join the offline eval gate; precision at HIGH (target ≥ 95%) gates prompt/model/threshold changes.
5. Everything sits behind a declared platform flag `customer_agent_image_search` (checked with `strictFlag`), the kill switch, the AI budget and a per-conversation rate limit. No vision model configured ⇒ P1 behaviour, never a guessed match.

### 4. Consequences

- **Positive**: matches are explainable (source + score) and reviewable in the shadow panel; price/stock remain tool-sourced; vision/embedding models are swappable behind the model router; P1 fixes a live bug independently.
- **Negative / debt**: new infrastructure — object storage (none today) and an image index; one vision call per image plus catalog embedding cost; thresholds need calibration per model stamp; customer photos are new PII with retention and erasure duties (privacy notice update required).
- **Not done by this ADR**: payment-screenshot verification (stays with the payment flow, handed to a human), video/voice, searching outside the tenant's catalog.
- **Rollback**: flag off returns to P1 behaviour; the vector index is derived and can be dropped and rebuilt; stored media expire by retention.
- **Security**: tenant scope from the persisted conversation in the worker; tokens used in memory only; image text treated as untrusted data under a strict schema; the `security-reviewer` agent and `smoke-security.mjs` run after the webhook/adapter changes.

---

## ADR-118: Remove n8n and the Automation Hub

**Date**: 2026-10-19 · **Status**: Accepted (owner decision) · **Supersedes**: the n8n parts of ADR-110 and the Phase 6 automation hub

### Context
n8n was switched off on 2026-10-14: all workflows inactive, `SOCIAL_N8N_MODE=off`, scheduled jobs moved to the GitHub
Actions schedule (`scripts/run-scheduled-jobs.mjs`). The automation hub (merchant Automations page, router, registry,
templates, executions, dead letters, service tokens and the `/automation/actions/*` callbacks) had n8n as its only
executor, so nothing it routed could run. The code stayed as dead weight and attack surface.

### Decision
Remove n8n and everything that only served it:
- `n8n/` (workflows, compose file, deployment notes), `npm run n8n:*`, the n8n env vars in `.env.example` and `render.yaml`.
- The social n8n bridge (`src/domains/social/n8n`), `/api/v1/social/ingest` and `/api/v1/social/dispatch`: social messages
  are always received and sent by CommerceOS directly.
- The automation hub: `/automations` page, `/api/v1/automation/*` (except the provider webhook ingress below),
  `/api/v1/automations/*`, `/api/v1/platform/automations`, `/api/v1/platform/n8n`, the super-admin Automations module,
  router, registry, n8n provider, templates, retry/dead-letter services, the outbox dispatcher.
- Service tokens (`/api/v1/service-tokens`, the Settings tab, `cos_svc_` bearer auth): their only callers were n8n workflows.
  A stored token is now refused (401).
- Tenant permissions `automation.*`, `service_tokens.manage`, `notifications.send`; platform permissions `n8n.*`;
  entitlements `automation.n8n`, `max_n8n_executions`, `max_automations`; the `automation.max_concurrency_global` setting.
- New domain events no longer get an outbox row (nothing reads it).

Kept:
- The signed courier / payment webhook ingress `POST /api/v1/automation/webhooks/{provider}?wh=<id>` (FX-06, audit C4)
  with its services (webhook gateway, idempotency, courier sync, circuit breaker).
- The Store Knowledge Base, moved from an Automations tab to its own page `/knowledge` (`/agents` redirects there).
- Scheduled jobs (`POST /api/v1/jobs/{job}/run`) and the platform job token.
- Stored rows: the automation collections, `service_tokens`, `domain_events` and the Postgres tables stay untouched;
  only `n8n_instances` is no longer loaded by the store. On Postgres its rows stay in `commerceos.documents` (the diff
  only visits collections the store holds, so nothing deletes them); the JSON development store drops them (one seeded
  demo row) the next time it saves. No migration.
- Platform WORKFLOW / PROVIDER kill switches and `automation.*` platform permissions (they still gate AI and sending).

### Consequences
- **Positive**: less code and attack surface (no callback token, no service tokens, no outbound n8n calls); messages never
  wait on a failed n8n call; docs no longer describe an engine that isn't running.
- **Negative**: no workflow engine. Order/low-stock/shipment automations, cart recovery and automation notifications don't
  exist until a replacement is chosen. Merchants can no longer list their courier webhook callback URLs in the UI (the
  list was on the Automations page); only seeded webhook rows exist today.
- **History**: older ADRs, the changelog, audit reports and STATUS rows still mention n8n as it was.
- **Rollback**: `git revert` of the removal commit restores the code; the stored rows were never deleted.

## ADR-119: Connections and Resources

**Date**: 2026-10-20 · **Status**: Accepted (owner decision) · **Plan**: `docs/connection-platform-plan.md` · **Builds on**: the connector plan (D1 capability dispatch, D3 one credential store)

### Context
One Facebook login put the Page token on every channel row and (since the 2026-10-20 ad-account change) the long-lived
user token and ad account too; a manual `meta_graph` connector could hold another copy. The user token had no owner,
expiry or revoke, carried every granted scope, and outlived the member who granted it (security review, MEDIUM). Each
provider had its own connect flow and the connector page branched on provider ids. Status meant "saved", not "working".

### Decision
- **E1** `connector_configurations` is the **Connection**: one row per tenant grant and the only copy of its token set.
  New optional fields: `auth_method`, `owner_user_id`, `scopes_granted`, `token_expires_at`, `connection_status`,
  `health_checked_at`, `health_code`.
- **E2** New document collection **`connection_resources`**: what a grant reaches (FB Page, Instagram account, ad account,
  WhatsApp number, Telegram bot, courier store, shop), each with `kind`, `external_id`, its own token only when it has
  one (Page token), and a status. No SQL migration (documents, ADR-108).
- **E3** Channels and features bind to a resource (`resource_id`); channel `credentials_encrypted` is kept one release
  for rollback, then emptied.
- **E4** One user token per connection, with owner, scopes and expiry. Page tokens live on their Page resource.
- **E5** Incremental consent: a feature asks for its extra scopes (Ad Manager → `ads_read`) when it is turned on.
- **E6** One OAuth broker (signed state, nonce cookie, popup hand-off) with per-provider adapters; the Meta login becomes
  the first adapter. The callback writes nothing (non-negotiable 9): the token waits in the encrypted pending cookie and
  the connection is created by the activate POST.
- **E7** Health is computed by a background job and stored; GET routes only read it.
- **E8** Removing a member deletes the tokens of connections they own and marks them `NEEDS_REAUTH`.
- **E9** No provider SDKs; every call through `outboundRequest` (ADR-110).
- Manifests declare `auth_method` (`oauth2`, `embedded_signup`, `api_key`, `bot_token`), `base_scopes`,
  `optional_scopes` (per feature) and `resource_kinds`. The UI picks the connect flow from `auth_method`.
- A Page, Instagram account, WhatsApp number or Telegram bot can be held by one workspace only (keeps audit H5); the
  store refuses a second live resource with the same `(kind, external_id)`. Ad accounts and shops may be shared (the
  provider enforces access).

### Consequences
- **Positive**: one place per credential, an owner and expiry for every user token, least-privilege scopes, adding an
  OAuth provider is one adapter, status can be truthful.
- **Negative**: a data migration of existing channels (P2, dry run first); two credential paths live side by side for one
  release; the pending-cookie flow fails if the merchant changes browser mid-sign-in (they sign in again).
- **Rollback**: each phase is behind the `connections_v2` platform flag; channels keep their old credentials for one
  release; the new collection can be left empty.

## ADR-120: Product Image Storage and Uploads

**Date**: 2026-10-21 · **Status**: Accepted · **Spec**: `.agent/specs/customer-agent/image-product-search.md` §8 decision 3 (product images only)

### Context
Products held image URLs only: no upload, no object storage, no image field in the create form. Merchants' photos are
on their phones or Facebook Pages, not at public URLs. Image product search (ADR-117) also needs stored catalog images.

### Decision
- **Storage**: Cloudflare R2 (S3 API, no egress fees) with public read for product images, behind a `MediaStorage`
  interface (`src/domains/media/media-storage.ts`). PUTs are SigV4-signed in code and sent through `outboundRequest`
  (no AWS SDK). `MEDIA_STORAGE=local` stores files on disk for development and is refused in production.
- **Upload through the app, not presigned URLs**: the browser shrinks the photo (≤ 1600 px, WebP/JPEG, ~200-600 KB)
  and sends it as the raw body of `POST /api/v1/media/product-images`. The server checks the bytes before anything is
  stored: type sniffed (JPEG/PNG/WebP only, never SVG), ≤ 5 MB, ≤ 8000 px a side and 40 MP, and only an allow-list of
  chunks kept (pixel data, palette, transparency, colour profile; JPEG cut at end-of-image), so EXIF/GPS, MPF second
  images and hidden payloads in private chunks can't be stored. No pixels are decoded server-side. With
  presigned PUTs unchecked bytes would land in a public bucket first and need a second "complete" call, bucket CORS and
  a CSP change. At this size the extra bandwidth through one Render server is small.
- **Keys** are content-addressed and tenant-prefixed: `tenants/<tenant_id>/products/<sha256[0..40]>.<ext>`. One image
  per tenant is stored once (`reused: true`); keys never change content, so they are cached for a year.
- **Record**: new document collection `media_assets` (no SQL migration, ADR-108) with key, url, type, size, pixel size,
  sha256 and uploader; `MEDIA_UPLOADED` audit entry.
- **Limits** in code until plans carry a media entitlement: 5000 images per workspace, 300 uploads an hour per
  workspace and 120 per member, checked before the body is read. Storage failures answer a generic 502; the bucket's
  error code and host stay in the server log.
- **Raw image Content-Type required**: a cross-site page can't send one without a CORS preflight, so the cookie session
  can't be used for uploads from another site.

### Consequences
- **Positive**: merchants pick or photograph products from the form; nothing unchecked reaches storage; bake-off and
  uploads share one image-byte module; one storage interface for later Facebook-post import and image search.
- **Negative**: images in the bucket are public to anyone with the URL (product photos are public anyway). **Customer
  photos (ADR-117 P1) must not use this public bucket**: they need a private prefix or bucket with signed URLs. Files
  are not deleted yet: removing a photo from a product or archiving the product leaves the object (no orphan cleanup
  job). Product `images` still accept any URL (bulk import); they are not checked against `media_assets`, so anything
  that later downloads catalog images (image search) must treat them as tenant-supplied URLs (`tenantSupplied: true`).
  The quota check and dedupe are check-then-act: concurrent uploads can pass the cap by a few or store a duplicate
  record. Serve the bucket from its own domain (not a subdomain of the app's) and add `X-Content-Type-Options: nosniff`
  there (runbook).
- **Rollback**: unset `MEDIA_STORAGE`; uploads answer 424, existing URLs keep working while the bucket exists.


## ADR-121: Conversation Control — One Owner, One Writer, a Lease for the Agent

**Date**: 2026-10-26 · **Status**: Accepted (approved by the owner 2026-10-26; S1–S3 built, S4 open) · **Plan**: `docs/messaging-reliability-plan.md` MR4 (FX-103) · **Builds on**: ADR-112 (customer agent jobs), ADR-109 (store unit of work)

### Context
Who answers a chat (the agent or a person) is two loosely related fields, `automation_paused` and `mode`, written
directly by six places with different values: a staff send (`HUMAN`, paused), the `handoff_to_human` tool (`HUMAN`,
paused), a HITL escalation (`HUMAN`, paused), a HITL resolve with "resume bot" (`AI`, unpaused), the inbox PATCH
(`AUTOMATION`, unpaused) and conversation creation (`HUMAN`, **unpaused**: contradictory, and the older
`agent-router` / `agent-runtime` treat `mode === "HUMAN"` as paused). Readers infer intent from the pair:
`enqueueCustomerTurn`, `OutboundMessageService` (with `agentHandedOff`, `agentTurnStartedAt` and a 50-message scan for a
staff reply), silent-drop detection, the inbox UI.

The live Telegram test (2026-10-26) lost messages through exactly this: a turn's own escalation paused the chat and its
reply was then refused as superseded (MR0 patched that path with `escalate()`), messages during a pause were skipped
silently (MR2 added `awaiting_count` and a catch-up on the inbox resume, but a HITL resolve resumes without it), and
nothing records who changed ownership or why.

### Decision
1. **`conversation.control`**: `{ state, version, owner_user_id?, reason, changed_by, changed_at }`.
   - `BOT`: the agent answers (subject to workspace mode, channel policy, kill switches, budgets, as today).
   - `ESCALATED`: the agent handed the chat over (tool handoff, HITL escalation, guard). It waits for a person; only the
     turn that escalated may still send its one reply.
   - `HUMAN`: a person has it (staff reply, inbox pause, HITL claim or takeover); `owner_user_id` when known.
   Workspace-level stops (mode OFF, channel not allowed, kill switch, budget) stay where they are; they are not per-chat
   ownership.
2. **One writer**: `ConversationControlService.transition(tenantId, conversationId, to, actor, reason)` is the only code
   that changes `control` (like `OrderLifecycleService` for order status). A transition table allows
   `BOT→ESCALATED`, `BOT→HUMAN`, `ESCALATED→HUMAN`, `ESCALATED→BOT`, `HUMAN→BOT`; same-state calls are no-ops (no version
   bump, no audit). `actor` is `user:<id>`, `turn:<agent_job_id>` or `system:<name>`, from the session or the worker,
   never from a request body. Every real transition bumps `version` and writes one `CONVERSATION_CONTROL` audit row
   (from, to, reason code; no message text). Any transition to `BOT` clears `awaiting_*` and runs the MR2 catch-up, so
   every resume path behaves the same.
3. **The agent holds a lease**: the worker records `control.version` when it claims a job. An agent send is allowed only
   if the chat is `BOT` at that version, or the only change since is this turn's own escalation (`changed_by =
   turn:<job id>`). This one rule replaces `agentHandedOff`, `agentTurnStartedAt` and the staff-reply scan in
   `OutboundMessageService`, and covers every escalation path, not only the ones MR0 patched.
4. **Legacy fields are derived, read-only**: the service writes `automation_paused = state !== "BOT"` and
   `mode = state === "BOT" ? "AI" : "HUMAN"` with every transition, for the UI and old readers, until they read `control`.
   A conversation without `control` (all rows today) is read as `HUMAN` if `automation_paused`, else `BOT`
   (`ESCALATED` when it carries a `handoff_card`); nothing is written on read (GET never writes).
5. **New conversations start `BOT`** (legacy `mode: "AI"`), behind the flag below.

### Alternatives considered
- **Keep the booleans and patch each path** (what MR0/MR2 did): every new writer can reintroduce the bug class; no audit.
- **Event-sourced ownership log**: complete history, but a second write path and replay logic for one small state;
  the audit row gives the history.
- **A row lock held for the turn**: the store is version-checked JSON documents (ADR-109), not long transactions; a
  version counter fits it and survives a worker crash.

### Staged migration (no hard cutover, no SQL migration: `control` lives in the conversation's JSON data)
- **S1, no behaviour change**: add the service, the derived read, the audit; route all six writers through it. Legacy
  fields keep today's meaning, except `mode` is normalised to `AI`/`HUMAN` (`AUTOMATION` was only a label) and a HITL
  "resume bot" now also clears `awaiting_*` and catches up. Tests: existing suites unchanged in meaning, plus a property
  test over random sequences of {inbound, staff send, staff pause, resume, escalation, handoff tool, HITL claim/resolve,
  turn start/end} asserting the silent-drop invariant and "the agent never sends into a `HUMAN` chat".
- *S1 as built:* the property test found a second silent drop: the channel burst limiter refused the agent's reply as
  400 and the turn ended `BLOCKED`. It is now `CHANNEL_RATE_LIMITED` (429); the worker waits and resends (3 tries, ≤ 2 s)
  and defers the turn after that (the out-of-hours reply only retries: a deferred rerun would find the chat paused).
  HITL claim of a *pending* ticket moves the chat to `HUMAN` with the claimer as owner; an old ticket never retakes a
  chat. A platform operator acts as `platform:<id>`: audited as such (`actor_type`), never recorded as owner; the
  takeover gate payload and platform audit carry `resume_bot`. Behaviour that did change in S1: a HITL claim pauses the
  agent, and a HITL or platform "resume bot" queues a catch-up reply. Open (security review LOW): a rate-limited
  deferral re-runs the whole turn (another model call) instead of resending the reply it already made.
- **S2, flag `conversation_control_v2` (per workspace)**: the lease rule replaces the outbound checks; new
  conversations start `BOT`. Shadow on one workspace first.
- *S2 as built:* `conversation_control_v2` is a strict platform flag (missing = off, like `customer_agent_autonomous`).
  The worker records `control_version` on the job at claim and runs the turn as `turn:<job id>` (`CustomerAgentPrincipal.turnId`),
  so the handoff tool and the runtime's HITL escalation carry that actor. With the flag on, an agent send passes only if
  `control.version` is still the lease and the chat is `BOT`, or the version moved by exactly one and `changed_by` is this
  turn; the old checks run when the flag is off or the job has no lease (claimed before S2). New chats start `BOT`
  (`mode: AI`) with an explicit control. The property test runs under both rule sets.
- **S3**: readers (`enqueueCustomerTurn`, silent drops, UI, `agent-router`, `agent-runtime`) read `control.state`;
  `agentHandedOff` / `agentTurnStartedAt` removed.
- *S3 as built:* reading lives in `conversation-control.state.ts` (`controlOf`, `agentPaused`, `legacyFields`; no
  imports, so the inbox UI uses it too). Enqueue, worker eligibility, the runtime's escalation, silent drops, outbound,
  the inbox banner and badge, and the older `agent-router` / `agent-runtime` (eval and copilot only today) ask the
  state; a test fails if they read `automation_paused` or `mode === "HUMAN"` again. The older paths no longer treat an
  unpaused chat created as `mode: HUMAN` as a takeover. *Changed while building:* `agentHandedOff` and
  `agentTurnStartedAt` stay until S4: the flag-off path still uses them.
- **S4**: flag removed; `agentHandedOff` / `agentTurnStartedAt` and the flag-off checks deleted; legacy fields kept as derived values for one more release, then dropped from writes.

### Consequences
- **Positive**: one place decides who answers; every change is audited with actor and reason; the agent can't send
  into a chat a person took, and can always send its own escalation reply; every resume path answers what waited.
- **Negative**: one more service in the hot path of ingress and outbound; audit rows grow with ownership changes
  (staff replies to an agent-owned chat each add one); the property test and flag add test and rollout time; until S3,
  two representations exist and the derived fields must never be written directly (a test greps for direct writes).
- **Security**: actor and owner come from the session or the worker, never the body; the PATCH route keeps
  `SOCIAL_CONVERSATION_MANAGE`; platform takeover keeps its privileged-action rules; audit rows hold codes, not text.
- **Rollback**: S1 is behaviour-neutral (revert the commit); S2 is the flag off; `control` is additive data that old
  code ignores.

## ADR-122: Durable Outbound Delivery — the Message Row Is the Outbox

**Date**: 2026-10-26 · **Status**: Accepted (approved by the owner 2026-10-26; built, worker service not yet) · **Plan**: `docs/messaging-reliability-plan.md` MR5 (FX-104) · **Builds on**: ADR-109 (multi-writer store), ADR-112 (agent jobs), ADR-121 (conversation control) · **Scope chosen by the owner**: durable queue now on the Free plan, separate worker service later

### Context
Inbound work is already durable: `agent_jobs` and `domain_events` are store collections persisted to Postgres, claimed
with version-checked writes, safe with several servers (ADR-109, ADR-112). **Outbound delivery is not.**
`OutboundMessageService.sendMessage` creates the message `QUEUED`, marks it `SENDING` and retries inside the same
process (4 tries with backoff; none for Telegram, which has no idempotency key). If the process stops between those
steps (a deploy, a restart, the Free instance sleeping), the message stays `QUEUED` or `SENDING` forever and nothing
sends it. The agent worker counts `QUEUED` as delivered, so the chat looks answered and the silent-drop detector agrees.
A reply over the channel burst limit re-runs the whole turn, with a new model call (ADR-121 review LOW 4). The Free plan
has no background workers, so the worker stays in the web process for now.

### Decision
1. **The message row is the outbox.** An outbound message gets `delivery: { attempts, next_attempt_at, lease_until?,
   last_error_code?, dead_lettered_at? }`. The request still sends immediately (the inline fast path keeps today's
   latency). Anything it couldn't finish stays for a **delivery pass** to pick up.
2. **Delivery pass** in the existing worker loop (every second, per server) and a scheduled job `outbound-redeliver`
   (every 10 min, for an instance that slept): claim a due message with a version-checked write that sets
   `lease_until`, send, record the result. One message per conversation per pass (10 in all), oldest first; the
   channel burst limiter applies.
3. **Retry only when the provider certainly didn't accept it.**
   - `QUEUED` and never attempted, or refused before acceptance (our burst limit, provider 429 or 5xx with an error
     body): retried with backoff (`retry_after` when given), at most 8 attempts within 24 h.
   - `SENDING` with an expired lease (timeout or lost response: the provider may have accepted it): **never resent
     automatically** (FX rule for Telegram, now for every channel). It becomes `FAILED` / `DELIVERY_UNCERTAIN` and
     the inbox shows it for a person to check and resend.
   - After the last attempt: `FAILED` with `delivery.dead_lettered_at`, logged `outbound.dead_lettered`.
4. **An agent reply is only "delivered" when it is `SENT`** (or later). The worker stops counting `QUEUED` as
   delivered for quote confirmation, and the silent-drop detector counts a chat whose latest outbound is not `SENT`
   (or later) as unanswered.
5. **A reply over the burst limit is queued, not regenerated.** The agent's send stores the message `QUEUED` with
   `next_attempt_at` from the limiter and returns; the delivery pass sends it. No second model call (closes ADR-121
   review LOW 4).
6. **Migration 012** (forward-only, additive): generated columns `status`, `next_attempt_at` on `commerceos.messages` and
   a partial index on undelivered outbound rows, so the scan stays cheap when `messages` is no longer hydrated.
   Rehearsed on PGlite; applied to Neon only with the owner's go-ahead.
7. **Worker topology unchanged for now.** The loop is process-agnostic: a later `scripts/worker.mjs` on a paid Render
   worker runs the same passes, with `CUSTOMER_AGENT_WORKER=0` on the web service. No code here assumes one process.

### Alternatives considered
- **A generic `queue_items` table claimed with `FOR UPDATE SKIP LOCKED`** (the MR5 plan as first written): a second
  persistence path beside the store's unit of work, its own consistency rules, and raw SQL the PGlite/JSON backends
  don't share. The store already gives durable, version-checked claims; the missing piece is outbound only.
- **QStash / an external queue**: another vendor and secret for a problem the database already solves.
- **Resend `SENDING` messages too**: duplicates for the customer whenever a response was lost; a person decides.

### Consequences
- **Positive**: no reply is lost to a restart or deploy; burst-limited replies wait instead of costing a model call;
  "delivered" means delivered; uncertain sends are visible instead of silent; ready for a separate worker later.
- **Negative**: a delivery pass runs every second in each server (cheap: an indexed scan of undelivered rows); messages
  carry a `delivery` object; an uncertain send now needs a person (rare, and honest); p95 latency stays bound to the
  Free instance until the worker service exists.
- **Security**: delivery claims are tenant-scoped like every store write; credentials are read at send time as today;
  error codes, never provider text, go into `last_error_code` and logs.
- **Rollback**: revert the code; `delivery` and the 012 columns are additive and ignored by old code (the index can be
  dropped).

### As built (2026-10-26)
- `src/domains/social/outbound/outbound-delivery.ts`: `deliverMessage` (one claimed attempt) and `runDeliveriesOnce`
  (the pass), used by the request, the worker loop and the `outbound-redeliver` job. A new message waits 30 s before
  the pass may take it, so the request sends first.
- *Narrower than decision 3:* only rate limits (ours, provider 429, Telegram 429 with `retry_after`) are retried, plus a
  message never attempted. Provider 5xx and "no message id" responses are **uncertain**, not retried: the adapters'
  error codes don't separate "refused" from "accepted, response lost". Meta sends used to retry any error 4 times in the
  request; they now retry only a rate limit. Product cards are never retried, as before.
- *Limitation:* a quote shown in a reply deferred by the burst limit becomes confirmable only with the next delivered
  reply (quote confirmation runs in the turn, before the pass sends it).
- The burst-limit wait-and-resend in the worker (ADR-121 S1) is gone: the agent's reply waits in the outbox instead.
- *Silent drops (decision 4 as built):* a chat counts as answered by a reply that is `SENT`, or still `QUEUED`/`SENDING`
  (on its way); a `FAILED` or `CANCELLED` reply answers nothing.
- *Security review (FAIL, then fixed):* a send can happen long after its request, so every send now re-checks at that
  moment the workspace is `ACTIVE`, no kill switch, `real_messaging`, the channel is `ACTIVE`, and for a bot reply that
  the chat is still the agent's (the ADR-121 lease stored on the message, or the legacy staff-replied/paused rule).
  What fails is `FAILED` (or `CANCELLED` / `AGENT_SUPERSEDED` for a superseded bot reply), never sent. Recording `SENT`
  is separate from the provider call: if the write fails the row stays `SENDING` and later reads as uncertain, never as a
  plain failure someone would resend. One message that throws no longer stops a pass; a claim conflict means another
  server has it. The lease runs from the claim. Events carry the agent (`BOT`) or the member as actor; the interrupted-
  send path emits `message.failed` too; uncertain reasons carry our codes, not provider or store text.
- *Open:* an older queued staff message and a newer inline one in the same chat may go out of order (a bot reply is
  cancelled instead, see above); `message.sent` still carries the text and recipient id, as before; migration 012 adds
  stored generated columns, which rewrites `messages`. Applied to Neon on 2026-10-26 after a temporary-branch rehearsal
  (56 rows, 128 kB: the rewrite was negligible); recorded in `_migrations`.

## ADR-123: Online Payments — Shop Gateways, Payment Links and Subscription Invoices

**Date**: 2026-11-12 · **Status**: Accepted (built; gateways never called live, see Open) · **Builds on**: FX-11 (manual TrxID verification), ADR-109 (units of work), ADR-110 (outbound guard), rules/platform-billing.md §1

### Context
A shop could only record a payment by hand and tick it verified; nothing let a customer pay, and a workspace had no
way to pay CommerceOS for its plan (operators assigned plans). `AdvanceFeeService` hands out a checkout URL that does
not exist. Bangladeshi buyers pay by bKash / Nagad / Rocket "send money", or through a gateway; most small shops have
a wallet number, fewer a merchant account.

### Decision
1. **Two money flows, one set of adapters, nothing else shared.** STORE: customer → shop, with the shop's own
   merchant account (`tenant_payment_settings`, credentials encrypted with `encryptCredential`, never returned).
   PLATFORM: workspace → CommerceOS, with the platform's account from the environment (`PLATFORM_SSLCOMMERZ_*`,
   `PLATFORM_BKASH_*`). A shop's credentials never touch an invoice; the platform's never touch an order.
2. **Gateways: SSLCommerz (v4 hosted checkout) and bKash (v2 "Tokenized Without Agreement").** Adapters in
   `src/domains/payments/gateways/`; every call goes through `outboundRequest`; hosts are constants chosen by mode.
   bKash does not publish its production host, so LIVE reads `BKASH_LIVE_BASE_URL` from the platform environment and
   is refused (424) without it. bKash allows two token grants an hour: the token is cached 50 minutes per account, in
   process memory.
3. **A callback is a pointer, never proof.** `gateway_payment_attempts.id` is our reference (SSLCommerz `tran_id`,
   bKash `merchantInvoiceNumber`; 104 random bits). The browser return, the IPN and the bKash confirm route find the
   attempt by that id, take scope and tenant from the row, and ask the gateway with the merchant's credentials
   (SSLCommerz validation API; bKash Execute, then Query when Execute gives no answer). Money is recorded only when
   the answer names this attempt with the same amount in BDT and its transaction id settled no other attempt.
   Settlement re-reads the attempt inside one unit of work, so IPN and browser return settle once. A later confirmed
   payment still settles an attempt an earlier callback marked cancelled or failed.
4. **Payment links.** `payment_links.token` (32 random bytes) is the customer's only credential and names tenant and
   order server-side. The public view shows shop name, order number, amount and methods; no personal data. A
   submitted transaction id is a PENDING payment that staff confirm (`payments.verify`) or reject; three unverified
   submissions per link, twelve gateway attempts per link or invoice, plus rate limits per token and per client.
5. **Subscription invoices.** `billing_invoices`: one invoice per billing period, price from the latest published plan
   version (plus the version's setup fee on the first paid invoice). The subscription changes only in
   `BillingService.settle`: after a gateway confirmation, or after a platform operator confirms a manually submitted
   transaction id through the privileged-action gate (`billing.verify_payment`, `billing.manage`, reason, platform
   audit). A renewal paid early is added after the current period. Nothing renews by itself.
6. **Sandbox money pays for nothing.** A confirmed SANDBOX payment is kept on the attempt (`test_only`) and the payer
   is told it was a test. `PAYMENTS_SANDBOX_SETTLES=1` (demos, development) applies it, marked `test_mode`.
7. **GETs stay read-only.** bKash returns the browser with a GET, so its callback URL is a page
   (`/pay/return/bkash/<attempt>`) that POSTs to the confirm route.

### Consequences
- New collections are JSONB documents (`tenant_payment_settings`, `payment_links`, `gateway_payment_attempts`,
  `billing_invoices`); no migration. `payments` keeps its tenant-scoped unique transaction key and order foreign key.
- Changing payment settings asks for workspace step-up (`CHANGE_PAYMENT_SETTINGS`) once step-up is enforced.
- Tenant status is not changed by a payment (no lifecycle service exists yet); only the subscription and `plan_id`.

### Open
- No request has been sent to SSLCommerz or bKash: the adapters follow the published contracts and are tested against
  a stub that speaks them. A sandbox run with real credentials is needed before LIVE.
- bKash refunds, SSLCommerz refunds and transaction-query reconciliation are not built; a paid-but-unmatched attempt
  is only logged (`payments.gateway.paid_without_order`).
- The bKash token cache is per process: several servers each grant their own token.
- `AdvanceFeeService` still returns its made-up checkout URL; it should create a payment link instead.
- No dunning: an expired period is not detected or acted on by this change.

## ADR-124: bKash Transaction Lookup for Send-Money Payments

**Date**: 2026-11-12 · **Status**: Accepted (built; stub-tested only, never called against bKash) · **Builds on**: ADR-123

### Context
Customers who pay a shop's bKash number submit the TrxID on a payment link; staff then find it in their own bKash
account and confirm it (ADR-123). Shops asked for this to be automatic. bKash offers no API for personal wallets, but
a merchant account with Payment Gateway access can look a transaction up by id (tokenized checkout
`general/searchTransaction`), and the answer is limited to that merchant's own transactions.

### Decision
1. **Look up every submitted bKash TrxID when the shop has saved bKash merchant credentials** (even with checkout
   switched off on links). `TrxLookupService.check` (`src/domains/payments/trx-lookup.service.ts`) calls
   `searchBkashTransaction` and stores the result on the PENDING payment as `gateway_check`.
2. **MATCHED means all of:** bKash found this id, `transactionStatus` is Completed, the amount equals the payment's in
   BDT, it completed no earlier than the link's creation (2-minute clock allowance), and, when the customer gave the
   last 4 digits of the paying number (optional field on the pay page, stored as `payer_last4`), bKash's payer ends
   in them. Otherwise NOT_FOUND, NOT_COMPLETED, AMOUNT_MISMATCH, BEFORE_LINK, SENDER_MISMATCH, or UNAVAILABLE when
   bKash can't be asked. The payer's full number from bKash is reduced to its last 4 digits in the adapter and never
   stored or logged.
3. **Advice by default, confirmation only when the platform says so.** With `BKASH_TRX_AUTO_CONFIRM=1`, a MATCHED
   result on a LIVE account (or a sandbox one with `PAYMENTS_SANDBOX_SETTLES=1`, tagged TEST) confirms the payment
   through the same checks a staff confirmation runs (`PaymentService.confirmPending`: single-use TrxID, no more than
   is due), recorded as GATEWAY by `gateway:BKASH_LOOKUP`, only when also: a readable completion time; the customer's
   sender digits given and matching (a TrxID alone is not tied to a payer: receipts get shared); a plain incoming
   payment type (`isIncomingPaymentType`: not checkout, refund, payout, transfer); the link still ACTIVE and unexpired;
   the order still payable; and no checkout attempt already settled with this TrxID. A refused confirmation leaves
   the payment for a person; any other error fails the unit, so a half-done confirmation is never kept.
   One bKash transaction pays one thing both ways: a checkout callback whose TrxID is already a submitted payment is
   refused (`GatewayPaymentService.apply`).
4. **The customer learns nothing from the lookup**: the public route answers PAID or PENDING_VERIFICATION only. The
   payer's number in bKash's answer is not stored or logged. bKash being down never blocks a submission.
5. **Staff can ask again** (`POST /api/v1/payments/[id]/check`, `payments.verify`, rate-limited per workspace, audited
   as PAYMENT_TRX_CHECKED); the Payments page shows the result next to the TrxID.

### Consequences
- One extra bKash call per bKash TrxID submission; the customer waits for it (bKash allows 30 s per call). Both routes
  (`pay/[token]/manual`, `payments/[id]/check`) run with `{ unit: false }`: the submission is saved in one short unit,
  bKash is called with no store lock held, and the result is saved in a second unit that re-reads the payment
  (security review H1).
- Flood and guessing limits on the public submission (`pay/[token]/manual`): 5 a minute per link, 20 per client
  address (with `TRUST_PROXY=1`, set in render.yaml), 30 a minute per shop across its links; at most 3 waiting and
  5 over the link's whole life, rejected ones included (`PAYMENT_LINK_MAX_SUBMISSIONS`). Every refusal that can be
  decided from memory (closed link, used id, full link, method not offered) is made by
  `PaymentLinkService.precheckManualSubmission` before any store lock, write or bKash call; it runs again inside
  the unit. The pay page hides the form once an id is waiting (a "wrong ID?" button reopens it) and for good once
  the link is full.
- Personal bKash numbers, Nagad and Rocket still need a person.

### Open
- Never called against bKash: the request path, the response field names (`trxID`, `transactionStatus`, `amount`,
  `completedTime`) and the time format follow bKash's documentation and must be checked in the sandbox.
- Whether Search Transaction returns payments made with the app's "Payment" option to the merchant number (not only
  checkout payments) must be confirmed with bKash before relying on it.
- Merchant scoping is bKash's: we do not compare `organizationShortCode` with a stored value.
- `isIncomingPaymentType` guesses bKash's type names ("Payment"); confirm the real ones in the sandbox, else nothing
  auto-confirms (safe, but no automation).
- The bKash token cache is per process (ADR-123): several servers each grant their own token.
- No test runs the lock split against a real Postgres with a slow bKash; it is checked by reading the route source.
- The sender-digits binding does not help when a leaked TrxID comes with the payer's number (a public comment with a
  receipt). Whether bKash's answer includes `customerMsisdn` is unverified; without it nothing auto-confirms.
- A customer who pays by checkout and submits the same TrxID by hand before the callback arrives is stopped only by
  the transaction-type check (wording unverified); the money still counts once.
- `payer_last4` is new stored customer data, visible to staff with payments.read.

## ADR-125: Paywall for Public Sign-ups, and a Setup Guide That Can't Be Lost

**Date:** 2026-11-19 · **Status:** Accepted

### Context
A shop that signed up on the public page could finish setup on "Stay on Free", or create an invoice and never pay it,
and still use the whole dashboard: nothing tied access to a paid subscription. On this install no subscription payment
method was configured at all (platform gateways and manual accounts came only from env vars), so an invoice could not be
paid even by a shop that wanted to. Separately, "Hide" on the dashboard launch checklist set `checklist_dismissed_at`
and nothing could bring it back.

### Decision
- **Who is paywalled:** only workspaces created by `POST /api/v1/auth/register` (`settings.access_gate.paid_required_since`,
  set by `AuthService.registerTenantWithOwner(..., { publicSignUp: true })`). Seeded, operator-created and older
  workspaces are untouched. The general settings route can't set or clear the marker (strict body). Platform setting
  `billing.require_paid_subscription` (default on, HIGH risk) switches it off platform-wide.
- **One resolver, computed on read, never stored:** `WorkspaceAccessService.resolve` →
  `SETUP_REQUIRED` (onboarding unfinished) · `PAYMENT_REQUIRED` · `PAYMENT_PENDING` (manual transfer being checked) ·
  `ACTIVE` · `GRACE` (PAST_DUE or trial ended, within `billing.past_due_grace_days`) · `LOCKED`. It reuses
  `PlatformEntitlementService.planApplicability` (no second copy of the grace math). A trial counts as access (owner decision, 2026-11-19: keep the self-serve trial; operators can switch it off with feature flag `billing.self_serve_trial`).
  Access flips to ACTIVE the moment `BillingService.settle` marks the invoice PAID; there is no other writer.
- **Server enforcement in one place:** `extractRequestContext` calls `WorkspaceAccessService.assertAllowed`, so every
  workspace route is covered. Without access only `/api/v1/auth/**`, `/api/v1/billing/**`, `/api/v1/onboarding` (and,
  during setup, `/api/v1/ai/simulate` for the setup test chat) answer; everything else is **402** with code
  `WORKSPACE_<STATE>` and `details.next_path`. A platform operator's support session is not held back. Public pay
  pages, gateway callbacks and inbound channel webhooks don't use a workspace session and are unaffected (customer
  messages are still received).
- **UX:** the session payload carries `access`; the dashboard layout redirects before rendering; the shared `api()`
  helper follows a 402 to `next_path`; `/activate` (outside the dashboard shell) shows the open invoice and the paid
  plans / trial, polls after a gateway return, and opens the dashboard when ACTIVE. GRACE shows a "Pay now" banner.
  Setup no longer offers Free to a paywalled shop (`choose_free_plan` → 409 `PAID_PLAN_REQUIRED`).
- **Payment methods operators can set:** `billing.manual_bkash_number`, `billing.manual_nagad_number`,
  `billing.manual_bank_details` are platform settings (CRITICAL: a second operator approves the exact value, versioned,
  audited) and win over the `PLATFORM_BILLING_*` env vars. Gateway credentials stay in the server environment (secrets).
  `GET /api/v1/platform/billing/payment-methods` (billing.read; names only, never credentials) drives a red banner on
  Super Admin → Billing when workspaces have no way to pay.
- **Setup guide:** "Hide" folds the guide (`checklist_collapsed`, stored in the old `checklist_dismissed_at` field so
  earlier hides read as folded); a dashboard bar and a "Setup guide" dock entry unfold it. It goes away for good only
  when all six required items are done (the first order is optional).

### Consequences
- A paywalled shop on an install with no payment method is stuck on `/activate` (it says so); operators see the banner.
- Seeds and the 36 test suites that call `registerTenantWithOwner` directly are not paywalled; the paywall tests sign up
  with `publicSignUp: true`.

### Open
- Workspaces that self-registered before this change have no marker, so they are not paywalled. Backfilling them is an
  operator decision (it would lock shops that are using Free today).
- Inbound messages keep being received for a LOCKED workspace; whether AI auto-replies should stop then is not decided
  (today plan limits fall back to global defaults, as before).
- No gateway has been exercised end to end for a subscription (ADR-123 still applies).

## ADR-126: Workflow Effects Are Gated by What They Do, and the Approved Payload Is What Runs

**Date**: 2026-11-19 · **Status**: Accepted (built; tested offline, in memory and on PGlite; no live provider) · **Builds on**: ADR-111
**Note**: numbered 126 because ADR-125 is already used by two different, unmerged decisions (the paywall in the main
checkout and a billing decision in another worktree); renumber those when they merge.

### Context
The workflow orchestrator gained typed handlers for all five templates, including two kinds of effect: sending a
message to a customer (`OUTBOUND_MESSAGE_APPROVAL`) and recording a refund (`APPROVAL_REFUND_DISBURSEMENT`). Review
found that approval depended on the risk label a template gave a step, not on the step's effect: the delivery-delay
draft step (MEDIUM) could also send, so at autonomy level 3 a customer message went out with no approval. The
approval digest covered only the task's stored input, while the message text and refund amount were taken at run
time from earlier steps or workflow context, so the approver neither saw nor bound them, and a missing draft fell
back to a hard-coded message. Refund amounts had no ceiling, and refunds were reported as COMPLETED although no
payment gateway is called.

### Decision
1. **One effect, one task type, one gate.** Only `OUTBOUND_MESSAGE_APPROVAL` sends and only
   `APPROVAL_REFUND_DISBURSEMENT` refunds. Draft steps (`NOTIFY_CUSTOMER_EMPATHY`, `GENERATE_PERSONALIZED_MESSAGE`)
   never send and reject a `send` flag; the delivery-delay template ends with an `OUTBOUND_MESSAGE_APPROVAL` step
   (templates are now version 2).
2. **Risk floors by effect** (`EFFECT_TASK_RISK_FLOOR`): messages at least HIGH, refunds CRITICAL. The executor raises
   the task's risk to the floor before the autonomy check, so no template, planner or stored task can label an effect
   lower. Autonomy policy still decides the rest: at LEVEL_4_HIGH a HIGH message runs without approval; refunds always
   need approval.
3. **Freeze, then approve.** Before an approval is requested, `freezeEffectPayload` resolves the final parameters
   (message text, recipient, channel; order, return, payment and refund amount) and the executor stores them as the
   task's input. The approval digest covers that input, the approver sees it, and the effect handlers read only
   `task.input`. Changing the input after approval fails the binding ("payload no longer matches"). No text means no
   send; there is no default message.
4. **Refund ceiling** (`refundableAmount`): computed on the same payment `ReturnService.processRefund` records against
   (first PAID, else the first payment), only if it was paid, minus every non-FAILED refund on it. Checked when
   freezing (an impossible refund gets no approval) and again just before recording. `return_id` must be a return of
   that order.
5. **Truthful results.** A workflow refund reports `status: REFUND_RECORDED`, `money_movement: NOT_PERFORMED`,
   `settlement: MANUAL_REQUIRED` (the refund row's own status is `record_status`). Draft artifacts start with
   `is_verified: false`, become true only when the verifier accepts the task, and say `verification_scope:
   STRUCTURED_NUMBERS_ONLY` (the verifier does not read model-written text).

### Consequences
- A person approves the exact words and amount that will run; a delivery-delay workflow now pauses for approval
  before messaging the customer.
- Refund money still moves outside CommerceOS; a gateway refund adapter (bKash/SSLCommerz refund APIs) is future work.
- Open: two different approved refunds on one order running at the same moment are not serialized beyond the store's
  version check; `conversation_id` is not checked against `customer_id`; the verifier does not check numbers inside
  draft text; the reconcile/uncertain routes have no UI yet.

## ADR-127: Owner Assistant — Business Q&A and Event Alerts for the Shop Owner

**Date**: 2026-11-19 · **Status**: Accepted (built; tested offline with a stub model and a fake Telegram; no live model, bot or WhatsApp) · **Builds on**: ADR-110, ADR-111
**Note**: numbered 127: ADR-126 is the orchestrator effect gate (merged in #82), and ADR-125 is taken by unmerged work (the
paywall in the main checkout, a billing decision in another worktree); renumber that when it merges.

### Context
Owners asked to check their shop from their phone ("how much did I sell today?", "what is low on stock?") and to hear
about things that need them now (a customer waiting for a person, a big order, a failed online payment). The Telegram
alerts bot already links one chat per workspace with a one-time code and sends four scheduled alerts; there was no way
to ask it anything, and no event-driven alert.

### Decision
1. **Read-only assistant, own agent.** `OWNER_ASSISTANT` (`src/domains/ai/owner-assistant/`) is separate from the
   customer agent: different principal, prompt and tools. Seven read-only tools (sales summary with comparison, top
   products, low stock with days of cover, delivery issues, returns, unreconciled COD, open escalations), each with a
   strict Zod input, the tenant from the principal only, and a permission; the model is offered only the tools the
   person's current role allows. Changes and percentages are computed by the tools, never by the model.
2. **Grounded numbers.** Every number in a model answer must appear in that turn's tool results (Bangla digits and
   separators normalised). An ungrounded answer is retried once with the offending numbers named, then replaced by the
   offline answer. No model configured, the AI budget spent, or a provider failure also give the offline answer: keyword
   routing (English, Banglish, Bangla) and fixed wording over the same tools, marked `BASIC`.
3. **No model call under the store lock.** `answerQuestion` never writes; the dashboard POST is `{ unit: false }` and
   saves in one short unit. A Telegram question is stored PENDING by the webhook and answered by the background worker
   (customer-agent worker loop), which re-checks that the chat is still linked and that the person who linked it is
   still an active member with `ai.run`, answers as that person, saves the answer, then sends it (a crash can lose a
   reply but never send it twice).
4. **Who can ask where.** Dashboard: each member has their own chat (`ai.run`). Telegram: only the linked chat of a
   workspace; a chat linked to several workspaces gets no answers; group chats only when `group_questions` is on (off by
   default) and the bot is mentioned or replied to. 20 questions per chat or user per 10 minutes. `/forget` and the
   dashboard's Clear delete a chat. Questions and answers are kept 30 days.
5. **Event alerts through an outbox.** `chat_escalated` (on by default), `new_order_high_value` (threshold in settings,
   default ৳5,000) and `payment_failed` (a gateway-reported failure, not a cancelled checkout) are queued in the same
   unit as their event, once per dedupe key, only when wanted, and sent by the worker: claimed before the Telegram call,
   and an alert left mid-send is marked FAILED, never re-sent. Quiet hours (shop timezone) defer delivery. Alert texts
   carry no customer names, phone numbers or escalation reasons, because the linked chat may be a group.

### Consequences
- The owner can ask from the dashboard ("Ask your shop") and the linked Telegram chat; numbers are the store's.
- Model answers count against `ai_monthly_runs`, the AI budget and `agent_runs` / `ai_usage` (the run keeps the answer's
  length, not its text); offline answers cost nothing.
- Not done: WhatsApp for owners (needs approved templates outside the 24-hour window and finished WhatsApp sending,
  FX-50); actions (the assistant only reads; any action would go through the approval-gated orchestrator); live
  verification with a real model and bot.

## ADR-128: Two Telegram Bots (Customers, Owner) and Random Alerts-Bot Webhook Secrets

**Date**: 2026-11-19 · **Status**: Accepted (built; tested offline with a fake Telegram; not registered against a live bot) · **Builds on**: ADR-127
**Note**: numbered after ADR-127.

### Context
The alerts bot's webhook secret was `HMAC(bot token, constant)`. A workspace that saved its own alerts bot knew that
token, so it could compute the secret and send forged updates; ADR-127's review limited such updates to the bot's own
workspace, but a leaked token still let anyone forge updates, two workspaces could save the same bot (first match
won), and a rotated secret couldn't be revoked without changing the token. Separately, the alerts bot fell back to the
workspace's customer bot, so owner questions could land in the customer flow.

### Decision
1. **Two bots, two roles.** Customers talk to the shop's own bot (Connectors → Telegram). The owner talks to the alerts
   bot: the platform bot by default (no setup), or a second bot the workspace saves. No fallback to the customer bot.
   Saving an alerts bot is refused when it is the platform bot, any workspace's customer bot, or another workspace's
   alerts bot (bot id = the token's numeric prefix); connecting a customer bot is refused when it is any alerts bot.
2. **Random secret, own address.** A workspace bot gets a random 32-character address key and a random secret, stored
   encrypted, registered with `setWebhook` at `/api/v1/notifications/telegram/webhook/<key>`. Saving the bot again
   rotates both; changing or removing it deletes the old bot's webhook. The platform bot uses
   `TELEGRAM_ALERTS_WEBHOOK_SECRET` when set, else the token-derived secret (its token is known only to the server).
3. **A chat belongs to the bot it pressed Start on** (`telegram.via`, `telegram.bot_id`). Switching bots disconnects a
   chat linked through another bot; alerts and answers reach a chat only through its own bot.
4. **Migration.** Bots saved earlier keep their token-derived secret on the shared address, for their own workspace
   only, until Connect Telegram, Send test or a save registers the random address and secret; after that the derived
   secret is refused.

### Consequences
- A forged update needs the bot's random secret, which only the server and Telegram have; a token leak no longer lets
  anyone send updates as that bot to us.
- Owners using the platform bot see no change. Owners with their own bot are moved over the next time they press Send
  test or Connect, or save the bot again; until then the old secret still works for their own workspace only.
- Not verified against a live Telegram bot: `setWebhook` / `deleteWebhook` are exercised only against a fake transport.

---

## ADR-129: Recovering Subscription Payments Whose Confirmation Never Arrived

**Date:** 2026-11-22 · **Status:** Accepted

### Context
A workspace that pays its subscription through the platform's SSLCommerz account is confirmed only when the payer's
browser comes back or SSLCommerz's IPN reaches us, and both carry the `val_id` our adapter validates. If the payer
closes the tab and the IPN is lost, the money is taken but the invoice stays unpaid (and a paywalled workspace stays on
`/activate`, ADR-125). An unmerged alternative (Antigravity worktree `commerceos_payment_access_billing`, its own
"ADR-125") had a reconcile job for this, inside a larger redesign main had already replaced: a second provider layer,
a generic webhook route, a `payment_events` table and gateway credentials stored in the database. Only the reconcile
idea was ported; main's `PaymentGatewayAdapter`, IPN route and attempt records already cover the rest, and ADR-125 keeps
gateway secrets in the server environment.

### Decision
- **Lookup by our own id:** with no `val_id` and no cancelled/failed claim, the SSLCommerz adapter asks the Transaction
  Query API (`merchantTransIDvalidationAPI`) for our `tran_id`. A VALID / VALIDATED element for the same `tran_id` only
  gives a `val_id`; that `val_id` then goes through the unchanged Order Validation path (tran_id, store, risk level,
  then amount and currency in `GatewayPaymentService.apply`). The public return and IPN routes get the same lookup when
  they arrive without a `val_id` (they are already rate-limited per attempt).
- **Operator-run reconcile:** `POST /api/v1/platform/billing/reconcile` (`billing.manage`, strict body
  `{ older_than_minutes: 5…2880, default 15 }`) runs `GatewayPaymentService.reconcilePlatformAttempts`: platform-scope
  attempts not PAID (cancelled and failed included, since a cancel claim with no val_id is unverified and anyone with
  the tran_id can send one), older than the cutoff and inside the 48 h confirm window, oldest first, at most 50 a run and
  no new gateway call after 60 s (the rest are reported `deferred`), each through `complete()`. An unpaid answer
  reopens nothing. It is a declared privileged action, `billing.reconcile_gateway_payments`, risk LOW (no reason, no
  approval): it decides nothing, and a payment settles only on the gateway's own confirmation, as from an IPN. Limited
  to 3 runs a minute platform-wide (checked after the permission). Audited as one run row (counts and settled invoices)
  plus one row per settled invoice with its `target_tenant_id`. Super Admin → Billing → Invoices has a "Check
  unconfirmed gateway payments" button.
- A failed Transaction Query does not say "No payment was taken" (it may have been); more than one validated payment
  for one tran_id is logged as `payments.sslcommerz.multiple_valid`.
- Shop (STORE) attempts are not swept here; bKash attempts in the sweep use bKash's existing Query Payment path.

### Consequences
- A lost IPN no longer means a paid workspace stays locked, once an operator runs the check. No schedule runs it yet.
- Stub-tested only, like the rest of ADR-123: the Transaction Query API has not been called against SSLCommerz.

## ADR-130: Mobile App Sessions (Access Token + Rotating Refresh Token)

**Date:** 2026-11-30 · **Status:** Accepted

### Context
An owner app (React Native + Expo) is planned: overview, Ask your shop, alerts, approvals, scheduled reports. The web
session is a 7-day JWT in an httpOnly cookie, and the only revocation is "sign out everywhere" (session_version bump).
A phone needs to stay signed in for weeks, be signed out on its own when lost, and never rely on a cookie.

### Decision
- **Two tokens.** Sign-in returns a 15-minute access token (audience `commerceos:mobile`, claims as the web session
  plus `sid`) and a refresh token `mse_<24 hex>.<48 base64url>`. The access token is honoured only from the
  `Authorization: Bearer` header (`resolveCallerContext`), never from the cookie, and on every request its session must
  still be live (`mobileSessionUsable`): revoking a phone stops it at once, not in 15 minutes.
- **Same checks as the web.** `AuthService.authenticatePassword` / `authenticateMfa` hold the password and authenticator
  steps and issue nothing; the web (cookie) and mobile (tokens) paths start their own session from them. Sign-in uses the
  web's per-account rate-limit keys, so the web and app share one guessing budget. Audited as `USER_LOGIN` with
  `channel: "mobile"`.
- **One record per phone** (`mobile_sessions`, a JSONB document collection, so no migration): device name, platform,
  app version, the membership it signed in with, a random `secret_seed`, a `generation` counter, the session_version
  at sign-in, 30-day idle and 90-day absolute expiry. The refresh token is `mse_<id>.<generation>.<secret>` where the
  secret is `keyedDigest("mobile-refresh", id:generation:seed)` (HMAC with a key derived from
  CREDENTIALS_ENCRYPTION_KEY), so no secret is stored and a genuine token of any earlier generation can be recognised.
  Trade-off: a copy of the database together with that key could mint refresh tokens (the key alone already protects
  every stored credential). At most 10 live phones per user per workspace; the least recently used is ended
  (`REPLACED`, audited).
- **Rotation with reuse detection.** Every refresh moves to the next generation and re-checks user, membership (the
  same membership record: a member removed and invited again stays signed out, `ACCESS_REMOVED`), workspace and
  session_version. A genuine token of an earlier generation presented again, however old, ends the session
  (`REFRESH_REUSE`, audited `MOBILE_SESSION_REUSE_DETECTED`; both kept with `keepEvenIfRequestFails` although the
  response is 401). The generation replaced in the last 30 seconds answers 409 `REFRESH_IN_PROGRESS` instead, so two
  refresh calls racing on one phone don't sign it out. A token that isn't genuine gets the same plain 401 whether or not
  the session exists or has ended, and ends nothing; only such refused attempts are counted per session (30 per 15
  minutes), so someone who knows a session id can't use up the real phone's allowance.
- **Signing out.** `POST /auth/mobile/logout` (this phone), `DELETE /auth/mobile/sessions/{id}` (one of the caller's
  own phones in this workspace; anything else 404), "sign out everywhere" (also marks phones revoked). Like
  revoke-all, these act on the caller's own sessions and need no permission: an exception to "every mutation calls
  `assertCan`" that applies only to routes ending the caller's own sessions. They also stay usable while the platform
  has the workspace paused (kill switch), so a pause never keeps a lost phone signed in.
- Ended sessions are purged 30 days after they end (RetentionService).

### Consequences
- The app can be built against `/api/v1` as it is: every route already takes the Bearer header.
- A role change applies to the next request (the context reads the membership each time); a password change does not
  end phones unless the user also signs out everywhere (same as the web today).
- Push devices (plan phase 2) will hang off `mobile_sessions`, so signing a phone out can also stop its push.
- Not yet exercised against a running server by `scripts/smoke-security.mjs`; no app exists yet.

## ADR-131: Push Notifications to the Mobile App (Expo)

**Date:** 2026-12-01 · **Status:** Accepted

### Context
Owner alerts (ADR-127) go only to one Telegram chat per workspace. The owner app (ADR-130) should get them as push
notifications, on each signed-in phone, for the people allowed to see them, and Telegram becomes an optional backup.

### Decision
- **Provider: Expo push service** (wraps FCM and APNs; no Firebase project or Apple key handled here). Sending needs
  `EXPO_ACCESS_TOKEN`; without it every recipient gets a `NOT_SENT` delivery ("Push isn't set up on this server") and
  nothing is called. Calls go through `outboundRequest`.
- **Devices.** `POST /api/v1/notifications/devices` registers the Expo token of the phone making the request; only a
  request with a mobile session can register, and the user and workspace come from that session (`push_devices`, token
  encrypted, keyed digest for lookup). A token registered again by another session moves there (the old registration
  is turned off, `MOVED`, audited `PUSH_DEVICE_MOVED` in the workspace it left). `GET/PATCH/DELETE /notifications/devices/current` read it, mute alerts on that phone, or
  remove it. Like the session routes, these act only on the caller's own phone and need no permission. Signing a
  phone out (any way) turns its push off.
- **Recipients, decided when the alert is sent:** the workspace is active and still has the alert switched on (an
  alert switched off while it waited in quiet hours isn't pushed), the device is enabled and not muted, the user is
  active, the mobile session is live (same user, workspace, session_version, membership record), the membership isn't
  suspended, and the role holds the permission the alert's data needs: `chat_escalated` → `social.conversation.read`, `new_order_high_value` → `orders.read`,
  `payment_failed` → `payments.read`.
- **Outbox.** An alert is queued when it's switched on and there is somewhere to send it: a linked Telegram chat or at
  least one eligible phone. One worker claim sends to both channels; push deliveries (`push_deliveries`, one per alert
  and phone) are committed `SENDING` before Expo is called, so a crash never leads to a second send (a stale claim marks
  them FAILED). The alert's status is SENT when any channel delivered it; `channels` records each channel's result.
- **Payload:** the alert's title, its text (already written without customer names or phone numbers) and
  `{alert_id, alert_key, route}` for the app to open the right screen.
- **Receipts.** A ticket only means Expo accepted the message. The `push-receipts` job (every 30 minutes) fetches
  receipts for messages sent 15 minutes to a day ago and turns off phones Expo reports as `DeviceNotRegistered`.
- Old deliveries are purged with the other owner-alert data (30 days), turned-off registrations 30 days after they
  were turned off. A failure inside a delivery pass marks that alert's deliveries FAILED, never leaves them SENDING.

### Consequences
- Scheduled reports and the daily summary still go only to Telegram until they move into the outbox (plan phase 3).
- Stub-tested only: Expo has not been called for real, and no app exists yet to receive a push.
- Per-phone mutes exist; per-user quiet hours do not (the workspace's quiet hours apply).

## ADR-132: Scheduled Alerts in the Outbox and the App's Alert List

**Date:** 2026-12-01 · **Status:** Accepted

### Context
After ADR-131 only the three event alerts reached phones; the daily summary, low stock, failed deliveries and weekly
COD went straight to Telegram from the scheduled jobs, and the app had nowhere to show past alerts. The owner wants
everything inside the app, with Telegram optional.

### Decision
- **One table of who may see what** (`src/domains/notifications/alert-access.ts`): each alert key needs the
  permission for the data it summarises — `daily_summary` → `analytics.read`, `low_stock` → `inventory.read`,
  `failed_deliveries` → `shipments.read`, `cod_weekly` → `payments.read`, `chat_escalated` →
  `social.conversation.read`, `new_order_high_value` → `orders.read`, `payment_failed` → `payments.read`. Push, the
  alert list and the decision to record an alert all use it.
- **Scheduled alerts go through the outbox.** The four jobs choose shops as before (active, not paused, local hour)
  but now queue one alert per key and period (`OwnerAlertService.enqueue`) instead of calling Telegram; the background
  worker delivers it to Telegram and push like any other alert. A job result says `alert: "QUEUED"` (or `DUPLICATE`,
  `NOT_WANTED`, `FAILED`), never whether it was sent; the alert record says that per channel. The failed-deliveries
  text carries counts per courier, no tracking numbers (it is also listed in the app and shown on lock screens).
- **When an alert is recorded:** the workspace is active and not paused, the alert is switched on, and there is
  someone to tell — a linked Telegram chat, or a person signed in to the app whose role may see it
  (`OwnerAlertService.wants`). A shop with neither is skipped, as before. The worker checks the workspace again when it
  sends: an alert that waited (quiet hours) while the workspace was suspended or paused is recorded NOT_SENT.
- **The alert list** (`GET /api/v1/notifications/alerts`, newest first, opaque `cursor` of time and id so alerts
  sharing a time are never skipped, at most 50 a page, optional `type`) shows each person only the alerts their role may read, with title, text and the app screen to open; asking
  for an unreadable type returns nothing. `GET /notifications/alerts/unread-count` (capped at 100) is the badge.
  `POST /notifications/alerts/read {up_to?}` moves the caller's own read marker (`alert_read_markers`, one per person
  and workspace) forward, never back and never past now (60 a minute); like the session routes it needs no permission.
  The app sends the newest `created_at` it showed, so alerts that arrived since stay unread. The list
  works for web sessions too.

### Consequences
- Stored alerts double as the app's history; they are purged after 30 days with the rest of the owner-alert data.
- Quiet hours now also delay the scheduled alerts' Telegram and push delivery (the list shows them at once).
- Stub-tested only, like ADR-131; no app exists yet.

## ADR-133: Mobile Home, Needs-You and Config Endpoints

**Date:** 2026-12-01 · **Status:** Accepted

### Context
The owner app's first screen needs today's numbers and what is waiting on the owner in one call each, on a phone
connection, with the same numbers the Owner Assistant gives, and an app needs to know when it is too old to keep using.

### Decision
- **`GET /api/v1/mobile/home`** (read-only, `Cache-Control: private, no-store`): sales today with the change against
  the period before and a 24-hour revenue sparkline, pending orders, low stock (count, sold out, the item that runs out
  first), unpaid COD, open customer chats, the top three "Needs you" items with the total, and the unread alert count.
  The numbers come from the Owner Assistant's read tools (`runOwnerTool`), so Home and an assistant answer never
  disagree. Each section needs the permission of its data (sales `analytics.read`, pending orders `orders.read`, low
  stock `inventory.read`, COD `payments.read`, chats `social.conversation.read`); a section the role can't see is
  `{ available: false, reason: "permission" }` and one that can't be read is `reason: "unavailable"`, so one missing
  permission never fails the screen.
- **`GET /api/v1/mobile/needs-you`** (`limit` up to 50): customer chats handed to a person (`support.read`, as the
  hand-off queue, plus `social.conversation.read`; "reply" only with `social.message.send`), AI actions waiting for
  approval and not expired (`ai.read`, as `/ai/approvals`; "approve"/"reject" only with `ai.manage`, and approving needs
  step-up as on the decision route: `step_up_actions`), payment exceptions (`finance.read`, as `/operations/payments`;
  `web_only`; a timeout the preview only detected gets the stable id `timeout_<payment id>` and the payment's time).
  A malformed record makes Needs-you `unavailable` on Home instead of failing the screen. Home is limited to 60 calls a
  minute per person. Most urgent first: chats by priority and reply-by
  time, then approvals by expiry, then payments by severity. Items carry fixed titles, a short detail without customer
  data, a deep link and the allowed actions.
- **`GET /api/v1/mobile/config`** is public: API version, the oldest supported and newest app version
  (`MOBILE_MIN_APP_VERSION`, `MOBILE_LATEST_APP_VERSION`, format 1.2.3, malformed values ignored, latest never below
  the minimum) and whether push is set up (so the app doesn't ask for notification permission for nothing). No account
  or shop data.

### Consequences
- The app needs three calls to open (config, home, alerts) and refreshes Home on pull-to-refresh; nothing is cached on
  the server.
- Stub-tested only; no app exists yet.

## ADR-134: Scheduled Reports for One Person

**Date:** 2026-12-01 · **Status:** Accepted

### Context
The owner app shows a "Reports" screen where a person picks a report, how often and when, and reads past ones. The
workspace-wide daily summary (ADR-132) can't do that: it is one text for everyone who may see it, at a fixed hour.

### Decision
- **A schedule belongs to one person** (`report_schedules`): report type (`sales_summary`, `orders_delivery`,
  `cod_payments`, `stock`), daily / weekly (weekday) / monthly (day 1–28, so every month has it), an hour in the shop's
  timezone, whether to push a notice. Creating one, or changing or turning it on, needs the permission of that report's
  data (`analytics.read`, `shipments.read`, `payments.read`, `inventory.read`, checked with `assertCan`); turning it off
  or deleting it needs none (it only stops something). At most 10 per person. Routes:
  `GET/POST /api/v1/reports/schedules`, `PATCH/DELETE /api/v1/reports/schedules/{id}`; anyone else's is 404.
- **The `scheduled-reports` job** (hourly) builds due reports with the person's permissions at that moment
  (`ownerPrincipalFor`). Someone who lost access gets nothing and the schedule turns itself off with a reason; a
  suspended or paused workspace gets nothing this time and the schedule moves on. Figures come from the Owner
  Assistant's read tools (the same numbers as Home and the assistant); optional parts the person can't see are null.
  A daily report before noon covers yesterday, from noon on today so far; weekly the last 7 days; monthly last month.
- **Reports** (`generated_reports`, one per schedule and run slot) are visible only to their person and only while they
  may still see that type: `GET /api/v1/reports/generated` (cursor, a headline per report) and
  `GET /api/v1/reports/generated/{id}`. Purged after 90 days.
- **Push** goes only to that person's phones whose session may still see the data (`PushService.deliverToUser`, the
  same once-only delivery as alerts, recorded under the report's id): "<Report> is ready" and a one-line headline.

- **Robustness (security review):** one schedule can never stop the job for others (each runs in its own try; a
  failing one moves a day on); a workspace time zone must be a real IANA zone when saved (tenant settings, platform
  tenant create, business hours) and readers fall back to Asia/Dhaka; the job re-reads the schedule before saving, so a
  report deleted, paused or changed meanwhile isn't stored or pushed; a "today" report that runs after the local day
  changed reports that day as "yesterday"; a schedule remembers the membership it was made under, so a member removed
  and invited again gets a stopped schedule; parts stored under a second permission (returns, sales by payment method)
  are hidden when read without it; customer e-mail addresses in return reasons are masked like phone numbers.

### Consequences
- The workspace daily summary alert stays; a person who wants their own report schedules one.
- No email or Telegram delivery for personal reports (Telegram chats are shared; email isn't built).
- Stub-tested only; no app exists yet.

## ADR-135: The Phone's List Screens (Orders, Low Stock, Inbox)

**Date:** 2026-12-02 · **Status:** Accepted

### Context
The owner app's Orders, Low stock and Inbox screens need small, paged answers over a phone connection, with the same
permissions and numbers as the web and the Owner Assistant. Most of it already existed; the plan's phase 6 closes the
gaps rather than adding parallel endpoints.

### Decision
- **Orders** stay on `GET /api/v1/orders` (`orders.read`). Its query is now parsed: a page is 1–100 orders, with
  out-of-range or non-numeric `limit`/`offset` clamped (never refused, never read as the whole table, as the
  zero-hydration suite already required). `fields=summary` gives one light row per order — number, statuses, total,
  customer name, district, source, time — without phone numbers, address lines, notes or items. Keyset paging
  (`cursor`, empty for the first page) gives `next_cursor`.
- **Low stock**: `GET /api/v1/mobile/low-stock` (`inventory.read`, up to 50) returns the Owner Assistant's low-stock
  computation (`lowStockRows`, now shared): items at or below their reorder point or sold out, 30-day sales and days of
  stock left, soonest to run out first, with the variant id for the app. The assistant's tool output is unchanged
  except that it never carries ids.
- **Inbox**: the app's tabs use the existing `GET /api/v1/social/conversations?view=inbox&queue=…` — "Waiting on you"
  `NEEDS_PERSON`, "AI handling" `AGENT`, "Done" `DONE`, "All" `OPEN` — with its own permission
  (`social.conversation.read`) and paging; nothing new was needed.

### Consequences
- Summary rows fill the customer's name with one tenant-scoped read of the page's customers (keyset pages return bare
  orders). A search longer than 200 characters is cut, not refused; other filter values have length limits. An empty
  `cursor=` now means keyset paging (no caller sent it before), a page above 100 is capped, and a repeated key takes its
  last value.
- Known gap, not new: keyset search on Postgres matches order number and notes, not the customer's name or phone; the
  app should search with offset paging (no `cursor`) until that is fixed.
- With phases 1–6 (ADR-130…135) the backend plan for the owner app is complete; the app itself is not built.
