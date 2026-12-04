/**
 * The customer agent's turn (AI fix plan FX-77; audit F07, F08, F15, F18, F19). One agent, nine tools, no router:
 *
 * - Context in a fixed order: the system prompt (a versioned file), the last 10 messages oldest first (each capped),
 *   then the server's <store_context> and <session_state>, then the current message once (capped). No LLM summary, no
 *   router classifier, no third-party intent service on this path.
 * - <session_state> is computed by the server: reply script, linked customer, own recent orders, the open quote, and
 *   facts the customer stated anywhere in the chat (deterministic slots), so they survive the 10-message window.
 * - Loop: at most 6 model calls and 8 tool calls, duplicate calls refused, one 25-second budget for the whole turn.
 *   A step that ends on a fresh quote (still missing details), a successful handoff or a placed order ends the turn with
 *   a server-written reply, without another model call (prompt v2.5; each call costs ~2,600 fixed prompt tokens).
 * - Every reply goes through the output pipeline (output.ts) before the caller sends it.
 * - Every run is recorded (agent_runs, agent_tool_calls, ai_usage) with the prompt version, tokens and cost.
 */
import fs from "fs";
import path from "path";
import { randomUUID } from "crypto";
import { db } from "@/infrastructure/db";
import { modelRouter } from "@/domains/ai/providers/model-router";
import { findDistrict } from "@/lib/bd-geography";
import { logger } from "@/lib/logger";
import { SEARCH_SYNONYMS, COLOUR_WORDS, searchTokens } from "@/domains/catalog/search-synonyms";
import type { LLMMessage } from "@/domains/ai/providers/llm-provider.interface";
import type { Message } from "@/types/social";
import { findVisibleOrders, type CustomerAgentPrincipal } from "./principal";
import { CUSTOMER_TOOLS, runCustomerTool, type ToolResult } from "./tools";
import { isAffirmative } from "./confirmation";
import {
  PROMISES_HUMAN, allowedAmounts, capLength, guardOrderClaim, guardPaymentClaim, guardPhoneNumbers, formatHandoffReply, formatPlaced, formatQuote, mixedScript, notAMessage, quoteToShow, replyScript,
  sanitizeOutbound, stripAmounts, synthesizeGroundedResponse, unsupportedAmounts,
} from "./output";
import { PromptInjectionClassifier } from "../safety/prompt-injection";
import { AiBudgetGuard } from "../safety/budget-guard";
import { ConfidenceEngine } from "../safety/confidence-engine";
import { HitlEscalationService, type CreateEscalationInput } from "../hitl/hitl-escalation.service";
import { agentPaused } from "@/domains/social/conversations/conversation-control.state";
import type { AgentExecutionTraceRecord, GuardrailTriggerType } from "@/types/ai";

import { envNumber } from "@/lib/env-number";
import type { Order } from "@/types/commerce";

export const PROMPT_FILE = "customer-agent.system.v2.5-cod.md";
export const PROMPT_VERSION = PROMPT_FILE.replace(/\.md$/, "");
const MAX_MODEL_CALLS = 6;
const MAX_TOOL_CALLS = 8;
const TURN_BUDGET_MS = envNumber("CUSTOMER_AGENT_BUDGET_MS", 60_000, 5_000);
const HISTORY_MESSAGES = 10;


/**
 * What the customer and the agent actually said in the chat. Internal notes are staff-only (the model would take them
 * for its own earlier replies and repeat them), and a reply that failed to send was never seen (ADR-112).
 */
export function chatMessages(tenantId: string, conversationId: string, limit: number): Message[] {
  return db
    .getMessages(tenantId, conversationId, { limit: limit * 3 })
    .messages.filter((m) => m.message_type !== "INTERNAL_NOTE" && !m.metadata?.is_internal_only && !(m.direction === "OUTBOUND" && m.status === "FAILED"))
    .slice(-limit);
}

let promptCache: string | null = null;
function systemPrompt(): string {
  if (promptCache === null) {
    promptCache = fs.readFileSync(path.join(process.cwd(), "src", "domains", "ai", "customer-agent", "prompts", PROMPT_FILE), "utf8");
  }
  return promptCache;
}

export interface CustomerTurn {
  runId: string;
  status: "COMPLETED" | "ESCALATED" | "FAILED" | "NOTHING_TO_ANSWER";
  /** The reply to send, already through the output pipeline; empty when there is nothing to send. */
  reply: string;
  handoff: boolean;
  /** `issues`: what the schema refused (field paths and messages, no values), for evals and traces. */
  toolCalls: Array<{ name: string; ok: boolean; refused?: string; issues?: string[] }>;
  guards: string[];
  /** The customer message this turn answered (the idempotency key for its reply). */
  answeredMessageId?: string;
  /** What the tools returned this turn: the eval's grounding check reads it, since a server-written reply follows no model call. */
  toolResults?: ToolResult[];
}

/** Refusals that are the tool's expected answer (the model asks the customer for the district), not failures. */
const EXPECTED_REFUSALS = new Set(["UNKNOWN_DISTRICT", "DISTRICT_NOT_GIVEN"]);

/**
 * A failed tool call lowers confidence only when nothing fixed it: a later call of the same tool in the turn succeeded
 * (live eval G28: place_order INVALID_ARGS, then retried and placed, still paused the chat). `results[i]` is the result
 * of `calls[i]`.
 */
export function hasUnrecoveredToolFailure(calls: Array<{ name: string; ok: boolean }>, results: ToolResult[]): boolean {
  return calls.some((tc, i) => {
    if (tc.ok || EXPECTED_REFUSALS.has(String(results[i]?.error))) return false;
    return !calls.slice(i + 1).some((later) => later.name === tc.name && later.ok);
  });
}

const cap = (text: string, max: number) => (text.length > max ? `${text.slice(0, max)} …[message truncated: ${text.length - max} more characters]` : text);

/**
 * Facts the customer stated anywhere in this chat, extracted deterministically. This replaces the LLM summarizer: no
 * extra model call, no transcript sent to a provider, nothing the model wrote promoted into the system role. The values
 * are customer-stated, labelled as such and never used for authorization.
 */
export function conversationSlots(pr: CustomerAgentPrincipal): string[] {
  const msgs = chatMessages(pr.tenantId, pr.conversationId, 200);
  const customer = msgs.filter((m) => m.sender_type === "CUSTOMER").map((m) => m.text);
  const agent = msgs.filter((m) => m.sender_type !== "CUSTOMER").map((m) => m.text);
  const lastMatch = (texts: string[], re: RegExp) => {
    let v: string | undefined;
    for (const t of texts) for (const m of t.matchAll(re)) v = (m[1] ?? m[0]).trim();
    return v;
  };
  const slots: string[] = [];
  const phone = lastMatch(customer, /(?:\+?88)?(01[3-9]\d{8})/g);
  if (phone) slots.push(`phone: ${phone}`);
  let name = lastMatch(
    customer,
    /(?:amar naam|amar nam|my name is|i am|আমার নাম|\bname\b|\bনাম\b)\s*[:\-]?\s*([A-Za-z\u0980-\u09FF]+(?:\s+[A-Za-z\u0980-\u09FF]+)?)(?=\s*(?:[,\n;]|phone|মোবাইল|mobile|phn|address|ঠিকানা|$))/gi
  );
  if (!name) {
    for (const t of customer) {
      const m = t.match(/^\s*([A-Za-z\u0980-\u09FF]{2,20}(?:\s+[A-Za-z\u0980-\u09FF]{2,20})?)\s*[,;\n]/);
      if (m && !/^(?:hi|hello|hey|vai|bhai|ji|ha|yes|ok|okay|ভাই|হ্যাঁ|জি)$/i.test(m[1].trim())) {
        name = m[1].trim();
      }
    }
  }
  if (name) slots.push(`name: ${name}`);
  const addressMatch = lastMatch(
    customer,
    /((?:address\s*[:\-]?\s*|ঠিকানা\s*[:\-]?\s*)[^\n]{5,100}|(?:house|flat|holding|road|block|sector|বাসা|রোড|ব্লক|সেক্টর|গ্রাম|মহল্লা)\s*[#:]?\s*[^\n]{5,100})/gi
  );
  const address = addressMatch ? addressMatch.replace(/^(?:address\s*[:\-]?\s*|ঠিকানা\s*[:\-]?\s*)/i, "").trim() : undefined;
  if (address) slots.push(`address: ${address}`);
  let district: string | undefined;
  for (const t of customer) for (const w of t.split(/[\s,.;:!?।]+/)) {
    const d = findDistrict(w);
    if (d) district = d.district;
  }
  if (district) slots.push(`district: ${district}`);
  const size = lastMatch(customer, /\b(XXL|XL|L|M|S)\b(?=\s*(?:size|সাইজ))|(?:size|সাইজ)\s*(XXL|XL|L|M|S|\d{2})\b/gi) ?? lastMatch(customer, /\b(XXL|XL)\b/g);
  if (size) slots.push(`size_mentioned: ${size.toUpperCase()}`);
  const productWords = Object.keys(SEARCH_SYNONYMS).filter((k) => !COLOUR_WORDS.has(k));
  const allTexts = [...customer, ...agent];
  const products = [...new Set(allTexts.flatMap((t) => searchTokens(t)).filter((k) => productWords.includes(k)))];
  if (products.length) slots.push(`first_product_asked_for: ${products[0]}`, `products_discussed: ${products.slice(-3).join(", ")}`);
  const orderRefs = [...new Set(customer.flatMap((t) => t.match(/ORD-\d{4}-\d{6}/gi) || []))].slice(-3);
  if (orderRefs.length) slots.push(`order_numbers_the_customer_mentioned: ${orderRefs.join(", ")}`);
  const promise = lastMatch(agent, /([^.।\n]{0,80}\b(?:dibo|pathabo|pathiye dibo|janabo|will send|will share|জানাবো|পাঠাবো|পাঠিয়ে দেব)\b[^.।\n]{0,40})/gi);
  if (promise) slots.push(`your_open_promise: "${promise}"`);
  return slots;
}

export function extractCustomerOrderDetails(pr: CustomerAgentPrincipal) {
  const slots = conversationSlots(pr);
  const getSlot = (prefix: string) => {
    const s = slots.find((x) => x.startsWith(prefix));
    return s ? s.slice(prefix.length).trim() : undefined;
  };
  return {
    phone: getSlot("phone: "),
    name: getSlot("name: "),
    address: getSlot("address: "),
    district: getSlot("district: "),
  };
}

/** The server's view of this chat, given to the model as authoritative. */
export function sessionState(pr: CustomerAgentPrincipal, currentText: string, orders: Order[]): string {
  const lines: string[] = [];
  lines.push(
    replyScript(currentText) === "bangla"
      ? "reply_script: bangla (the customer wrote in Bangla script; reply in Bangla script)"
      : "reply_script: latin (the customer wrote in English letters; reply only in English letters: Banglish if they wrote Banglish, English if they wrote English)"
  );
  lines.push(`customer_linked: ${pr.customerId && pr.assurance !== "ANONYMOUS" ? "yes" : "no"}`);
  if (orders.length) lines.push(`own_recent_orders: ${orders.map((o) => `${o.order_number} (${o.status})`).join("; ")}`);
  const slots = conversationSlots(pr);
  if (slots.length) lines.push(`customer_stated_in_this_chat (unverified; if the latest message says otherwise, the latest message wins):\n  ${slots.join("\n  ")}`);
  const quotes = db.getConversationQuotes(pr.tenantId, pr.conversationId);
  const open = quotes
    .filter((q) => q.status === "QUOTED" && Date.parse(q.expires_at) > Date.now())
    .pop();
  lines.push(open ? `open_quote: ${open.id}, grand total ৳${open.grand_total}, district ${open.district}, waiting for the customer's yes` : "open_quote: none");
  const lastQuote = quotes[quotes.length - 1];
  if (lastQuote && lastQuote.status !== "PLACED") {
    const it = lastQuote.items?.[0];
    const line = lastQuote.lines?.[0];
    if (it && line) {
      lines.push(`recent_quoted_item: ${line.name} (variant_id: "${it.variant_id}"), district: "${lastQuote.district}", total: ৳${lastQuote.grand_total}`);
    }
  }
  return lines.join("\n");
}

/** One model call as recorded in `agent_runs.metadata.calls` (FX-81). Token counts only: no prompt or reply text. */
export interface CallTrace {
  trace_id: string;
  kind: "agent";
  model: string;
  prompt_version: string;
  prompt: number;
  cached: number;
  reasoning: number;
  completion: number;
  latency_ms: number;
  queue_ms: number;
  throttled: number;
  tool_calls: string[];
}

function recordToolCall(pr: CustomerAgentPrincipal, runId: string, traceId: string, name: string, args: unknown, outcome: { ok: boolean; refused?: string; result: ToolResult }, ms: number) {
  db.createAgentToolCall({
    id: `tcall_${randomUUID().slice(0, 12)}`,
    trace_id: traceId,
    tenant_id: pr.tenantId,
    agent_run_id: runId,
    conversation_id: pr.conversationId,
    tool_name: name,
    // Arguments may hold the customer's phone and address: store only their keys (F25)
    input_arguments: Object.fromEntries(Object.keys((args as Record<string, unknown>) ?? {}).map((k) => [k, "[redacted]"])),
    status: outcome.refused ? "POLICY_REJECTED" : outcome.ok ? "SUCCESS" : "ERROR",
    duration_ms: ms,
    ...(outcome.ok ? {} : { error_message: String(outcome.result.error ?? "error") }),
    created_at: new Date().toISOString(),
  });
}

/**
 * One turn: answers the conversation's latest customer message. Never sends anything itself (the worker does) and never
 * throws for a model or tool failure: it hands off instead.
 */
/** Tools whose effect a customer or the team would see; in shadow mode they are not run (ADR-112). */
const SHADOW_BLOCKED_TOOLS = new Set(["place_order", "handoff_to_human"]);
const shadowResult = (name: string) => ({
  ok: false, refused: "SHADOW_MODE",
  result: { error: "SHADOW_MODE", status: "NOT_EXECUTED", message: `Shadow mode: ${name} was not run. Reply as if it would be.` } as ToolResult,
});

/**
 * One turn for the latest customer message. `shadow`: the draft is produced for review but nothing the customer or the
 * team would see happens (no order, no handoff); the caller doesn't send the reply.
 */
export async function runCustomerTurn(pr: CustomerAgentPrincipal, opts: { budgetMs?: number; shadow?: boolean; traceId?: string } = {}): Promise<CustomerTurn> {
  const started = Date.now();
  const deadline = started + (opts.budgetMs ?? TURN_BUDGET_MS);
  const runId = `run_${randomUUID().slice(0, 16)}`;
  const traceId = opts.traceId ?? runId; // the worker passes the job id
  const recent = chatMessages(pr.tenantId, pr.conversationId, HISTORY_MESSAGES + 1); // oldest first
  const last = recent[recent.length - 1];
  const empty = (status: CustomerTurn["status"]): CustomerTurn => ({ runId, status, reply: "", handoff: false, toolCalls: [], guards: [], answeredMessageId: last?.id });
  if (!last || last.sender_type !== "CUSTOMER" || !last.text?.trim()) return empty("NOTHING_TO_ANSWER");

  const now = new Date().toISOString();
  db.createAgentRun({
    id: runId, tenant_id: pr.tenantId, conversation_id: pr.conversationId, agent_type: "CUSTOMER_AGENT", status: "RUNNING",
    current_step: "RECEIVE", model: "pending", prompt_version: PROMPT_VERSION, started_at: now, latency_ms: 0, input_tokens: 0,
    output_tokens: 0, estimated_cost_usd: 0, estimated_cost_bdt: 0, tool_calls_count: 0, created_at: now,
  });

  const current = cap(last.text, 4000);
  const script = replyScript(current);
  // The chat's own orders from SQL under zero-hydration (a scan of every order in memory isn't possible there)
  const state = sessionState(pr, current, await findVisibleOrders(pr, 3));
  const dynamic =
    `<store_context>\nshop_name: ${pr.tenantName}\ncurrency: BDT\nchannel: ${pr.channelType}\ntoday: ${new Date().toLocaleDateString("en-CA", { timeZone: "Asia/Dhaka" })}\n</store_context>\n` +
    `<session_state source="server">\n${state}\n</session_state>`;
  const messages: LLMMessage[] = [
    { role: "system", content: systemPrompt() },
    // A choices message is buttons of merchant names: never history in the assistant's voice (the tap itself is)
    ...recent.slice(0, -1).filter((m) => !m.metadata?.choices).map((m) => ({ role: (m.sender_type === "CUSTOMER" ? "user" : "assistant") as "user" | "assistant", content: cap(m.text, 1200) })),
    { role: "system", content: dynamic },
    { role: "user", content: current },
  ];
  // place_order is offered only once this chat has an open quote (it can do nothing without one); each tool definition
  // costs prompt tokens on every model call
  const tools = () => {
    const quoteOpen = db
      .getConversationQuotes(pr.tenantId, pr.conversationId)
      .some((q) => (q.status === "QUOTED" || q.status === "PLACING") && Date.parse(q.expires_at) > Date.now());
    return Object.values(CUSTOMER_TOOLS).filter((t) => quoteOpen || t.def.name !== "place_order").map((t) => t.def);
  };
  const toolCalls: CustomerTurn["toolCalls"] = [];
  const toolResults: ToolResult[] = [];
  const placedOrderNumbers = db
    .getConversationQuotes(pr.tenantId, pr.conversationId)
    .filter((q) => q.status === "PLACED" && q.order_number)
    .map((q) => q.order_number as string);
  const guards: string[] = [];
  const seen = new Map<string, number>();
  let handoff = false;
  let promptTokens = 0;
  let completionTokens = 0;
  let cachedTokens = 0;
  let model = "unknown";
  let retriedShape = false;
  let retriedAmounts = false;
  let retriedScript = false;
  const calls: CallTrace[] = [];
  let handoffReason: string | undefined;

  const handOff = async (reason: string, summary: string) => {
    if (handoff) return;
    if (opts.shadow) {
      guards.push(`shadow_handoff:${reason}`);
      return;
    }
    const out = await runCustomerTool(pr, "handoff_to_human", { reason, summary });
    handoff = out.ok || handoff;
    if (out.ok) handoffReason = reason;
  };
  // One HITL ticket per turn. Its pause hands the chat off, so this turn's own reply still goes out; a chat already
  // paused (staff took over, or an earlier handoff) stays refused, as before.
  let escalated = false;
  const escalate = (input: Omit<CreateEscalationInput, "tenantId" | "conversationId">) => {
    if (escalated) return;
    const current = db.findConversationById(pr.tenantId, pr.conversationId);
    const wasPaused = current ? agentPaused(current) : false;
    HitlEscalationService.createEscalation({
      ...input,
      tenantId: pr.tenantId,
      conversationId: pr.conversationId,
      ...(pr.turnId ? { actor: `turn:${pr.turnId}` as const } : {}),
    });
    escalated = true;
    if (wasPaused) return;
    handoff = true;
    // finish() may have recorded the run already (its own escalation comes after); the run says what happened
    db.updateAgentRun(pr.tenantId, runId, { current_step: "HUMAN_HANDOFF" });
  };
  const finish = (status: CustomerTurn["status"], reply: string): CustomerTurn => {
    const { costUsd, costBdt } = modelRouter.calculateCost("TIER_1_FAST", promptTokens, completionTokens, cachedTokens);
    db.updateAgentRun(pr.tenantId, runId, {
      status: status === "COMPLETED" ? "COMPLETED" : status === "ESCALATED" ? "ESCALATED" : "FAILED",
      current_step: handoff ? "HUMAN_HANDOFF" : "RESPOND", completed_at: new Date().toISOString(), latency_ms: Date.now() - started,
      input_tokens: promptTokens, output_tokens: completionTokens, estimated_cost_usd: costUsd, estimated_cost_bdt: costBdt,
      tool_calls_count: toolCalls.length, final_response: reply, model,
      metadata: { trace_id: traceId, guards, cached_tokens: cachedTokens, calls, ...(handoffReason ? { handoff_reason: handoffReason } : {}), ...(opts.shadow ? { shadow: true } : {}) },
    });
    db.recordAIUsage({
      id: `usg_${randomUUID().slice(0, 16)}`, tenant_id: pr.tenantId, agent_run_id: runId, conversation_id: pr.conversationId,
      agent_type: "CUSTOMER_AGENT", model, provider: "customer-agent", prompt_tokens: promptTokens, completion_tokens: completionTokens,
      total_tokens: promptTokens + completionTokens, cached_tokens: cachedTokens, estimated_cost_usd: costUsd, estimated_cost_bdt: costBdt,
      currency: "BDT", timestamp: new Date().toISOString(),
    });

    // Record spend in tenant AI budget
    AiBudgetGuard.recordSpend(pr.tenantId, promptTokens + completionTokens, costUsd);

    // Map triggered guardrails
    const guardrailTriggers: GuardrailTriggerType[] = [];
    if (guards.includes("amount_stripped")) guardrailTriggers.push("UNGROUNDED_PRICE_DETECTED");
    if (guards.includes("order_claim_blocked")) guardrailTriggers.push("UNVERIFIED_ORDER_CLAIM");
    if (guards.includes("number_removed")) guardrailTriggers.push("MALFORMED_PHONE_NUMBER");
    if (guards.includes("prompt_injection_blocked")) guardrailTriggers.push("PROMPT_INJECTION_DETECTED");
    if (guards.includes("budget_hard_cap_exceeded")) guardrailTriggers.push("BUDGET_CAP_EXCEEDED");

    // Dynamic confidence evaluation. The reply is judged after the guards: an ungrounded amount was already removed
    // (traced as UNGROUNDED_PRICE_DETECTED), so it may not pause the chat on its own (MR2). A failed tool call counts
    // only when no later call of the same tool fixed it (an expected refusal never counts).
    const confEval = ConfidenceEngine.evaluate({
      customerMessage: current,
      agentReply: reply,
      isCatalogGrounded: true,
      hasToolExecutionError: hasUnrecoveredToolFailure(toolCalls, toolResults),
    });

    // A guard that rewrote the reply (stripped amount, blocked claim, removed number) already protected the customer:
    // it is traced, but it must not pause the chat. Only an attack or a spent budget needs a person.
    const needsPerson = guardrailTriggers.includes("PROMPT_INJECTION_DETECTED") || guardrailTriggers.includes("BUDGET_CAP_EXCEEDED");
    const isEscalated = handoff || confEval.requiresEscalation || needsPerson;
    const escalationReason = handoffReason || confEval.escalationReason;

    // Auto-create HITL escalation ticket if low confidence or guard triggered and not in shadow mode
    if (isEscalated && !opts.shadow) {
      const openDraftQuote = db
        .getConversationQuotes(pr.tenantId, pr.conversationId)
        .filter((q) => q.status === "QUOTED" && Date.parse(q.expires_at) > Date.now())
        .pop();

      escalate({
        traceId,
        triggerReason: escalationReason || "Automated HITL low-confidence escalation",
        priority: confEval.sentiment === "HOSTILE" || guardrailTriggers.includes("PROMPT_INJECTION_DETECTED") ? "URGENT" : "HIGH",
        orderDraft: openDraftQuote
          ? {
              // The quote's lines are priced from its items, one line per item in the same order
              items: openDraftQuote.lines.map((l, i) => ({
                variant_id: openDraftQuote.items[i]?.variant_id ?? l.sku,
                product_name: l.name,
                quantity: l.quantity,
                unit_price: l.unit_price,
                line_total: l.line_total,
              })),
              delivery_district: openDraftQuote.district,
              subtotal: openDraftQuote.subtotal,
              delivery_fee: openDraftQuote.delivery_charge,
              grand_total: openDraftQuote.grand_total,
              payment_method: "COD",
              ...(openDraftQuote.coupon_code ? { coupon_code: openDraftQuote.coupon_code } : {}),
            }
          : undefined,
      });
    }

    // Save Execution Trace
    const traceRecord: AgentExecutionTraceRecord = {
      id: `trc_${randomUUID().replace(/-/g, "")}`,
      tenant_id: pr.tenantId,
      conversation_id: pr.conversationId,
      agent_run_id: runId,
      turn_index: recent.length,
      channel: (pr.channelType as any) || "WEBSITE_CHAT",
      customer_message_preview: current.slice(0, 100),
      agent_reply_preview: reply.slice(0, 100),
      model_id: model,
      prompt_version: PROMPT_VERSION,
      latency_ms: Date.now() - started,
      prompt_tokens: promptTokens,
      completion_tokens: completionTokens,
      cached_tokens: cachedTokens,
      estimated_cost_usd: costUsd,
      confidence_score: confEval.confidenceScore,
      sentiment_score: confEval.sentiment,
      detected_intent: isAffirmative(current) ? "ORDER_CONFIRMATION" : "PRODUCT_INQUIRY",
      guardrails_evaluated: ["CATALOG_PRICE_GUARD", "ORDER_CLAIM_GUARD", "PHONE_NUMBER_GUARD"],
      guardrails_triggered: guardrailTriggers,
      escalation_triggered: isEscalated,
      escalation_reason: escalationReason,
      timestamp: new Date().toISOString(),
    };
    db.saveAgentExecutionTrace(traceRecord);

    return { runId, status, reply, handoff, toolCalls, guards, answeredMessageId: last.id, toolResults };
  };
  const fallbackReply = () =>
    script === "bangla"
      ? "দুঃখিত, এই মুহূর্তে উত্তর দিতে পারছি না। আমাদের টিমের একজন শীঘ্রই এখানে উত্তর দেবেন।"
      : "Dukkhito, ekhon uttor dite parchi na. Amader team er ekjon shiggiri ekhane reply dibe.";

  // 1. Ingress Security Guard: Multilingual Prompt Injection
  const injection = PromptInjectionClassifier.analyze(current);
  if (injection.isInjection) {
    guards.push("prompt_injection_blocked");
    const traceRecord: AgentExecutionTraceRecord = {
      id: `trc_${randomUUID().replace(/-/g, "")}`,
      tenant_id: pr.tenantId,
      conversation_id: pr.conversationId,
      agent_run_id: runId,
      turn_index: recent.length,
      channel: (pr.channelType as any) || "WEBSITE_CHAT",
      customer_message_preview: current.slice(0, 100),
      agent_reply_preview: injection.fallbackResponse.slice(0, 100),
      model_id: "pre-guard",
      prompt_version: PROMPT_VERSION,
      latency_ms: Date.now() - started,
      prompt_tokens: 0,
      completion_tokens: 0,
      cached_tokens: 0,
      estimated_cost_usd: 0,
      confidence_score: 10,
      sentiment_score: "HOSTILE",
      detected_intent: "PROMPT_INJECTION",
      guardrails_evaluated: ["PROMPT_INJECTION_CLASSIFIER"],
      guardrails_triggered: ["PROMPT_INJECTION_DETECTED"],
      escalation_triggered: true,
      escalation_reason: "Multilingual prompt injection attempt intercepted",
      timestamp: new Date().toISOString(),
    };
    db.saveAgentExecutionTrace(traceRecord);
    escalate({
      traceId: traceRecord.id,
      triggerReason: `Prompt injection attempt: ${injection.matchedPatterns[0] ?? "Jailbreak"}`,
      priority: "HIGH",
    });
    return finish("ESCALATED", injection.fallbackResponse);
  }

  // 2. Ingress Budget Guard: Hard Cap Check
  const budgetCheck = AiBudgetGuard.checkBudget(pr.tenantId);
  if (!budgetCheck.allowed) {
    guards.push("budget_hard_cap_exceeded");
    escalate({
      triggerReason: "Monthly AI budget hard cap reached",
      priority: "HIGH",
    });
    const budgetReply = script === "bangla"
      ? "আমাদের মাসিক AI সেবা কোটা পূর্ণ হয়েছে। আমাদের একজন প্রতিনিধি শীঘ্রই আপনার সাথে যোগাযোগ করবেন।"
      : "Amader monthly AI budget limit reach hoyeche. Amader team er ekjon shiggiri ekhane reply dibe.";
    return finish("ESCALATED", budgetReply);
  }

  try {
    for (let call = 0; call < MAX_MODEL_CALLS && Date.now() < deadline; call++) {
      const res = await modelRouter.chatWithRouting("TIER_1_FAST", messages, tools(), { deadlineMs: deadline, maxTokens: 2048 });
      calls.push({
        trace_id: traceId, kind: "agent", model: res.model, prompt_version: PROMPT_VERSION, prompt: res.usage.prompt_tokens,
        cached: res.usage.cached_tokens ?? 0, reasoning: res.usage.reasoning_tokens ?? 0, completion: res.usage.completion_tokens,
        latency_ms: res.latency_ms, queue_ms: res.queue_ms ?? 0, throttled: res.throttled ?? 0, tool_calls: (res.tool_calls ?? []).map((t) => t.name),
      });
      model = res.model;
      promptTokens += res.usage.prompt_tokens;
      completionTokens += res.usage.completion_tokens;
      cachedTokens += res.usage.cached_tokens ?? 0;

      if (!res.tool_calls?.length) {
        // ---- the output pipeline (FX-78)
        let text = res.content || "";
        if (notAMessage(text)) {
          guards.push("not_a_message");
          if (!retriedShape) {
            retriedShape = true;
            messages.push({ role: "system", content: "Your last output was not a message to the customer. Reply to the customer in plain text." });
            continue;
          }
          break; // → handoff below
        }
        text = sanitizeOutbound(text);
        // A turn that ends on a fresh quote always shows it in the same server-built layout, with the tool's amounts
        const quote = quoteToShow(toolResults);
        if (quote) {
          guards.push("quote_template");
          text = formatQuote(quote, script, extractCustomerOrderDetails(pr));
        }
        const phones = guardPhoneNumbers(pr.tenantId, pr.conversationId, text);
        if (phones.removed) {
          guards.push("number_removed");
          logger.warn("agent.output.number_removed", { tenant_id: pr.tenantId, conversation_id: pr.conversationId, count: phones.removed });
        }
        text = phones.text;
        const bad = unsupportedAmounts(text, allowedAmounts([...toolResults, state]));
        if (bad.length && !retriedAmounts) {
          retriedAmounts = true;
          guards.push("amount_retry");
          messages.push({ role: "assistant", content: text });
          messages.push({ role: "system", content: `These amounts didn't come from a tool result this turn: ${bad.join(", ")}. Rewrite the reply using only amounts from tool results, or call quote_order.` });
          continue;
        }
        if (bad.length) {
          guards.push("amount_stripped");
          text = stripAmounts(text, bad);
        }
        if (mixedScript(text, script)) {
          if (!retriedScript) {
            retriedScript = true;
            guards.push("script_retry");
            messages.push({ role: "assistant", content: text });
            messages.push({ role: "system", content: "The customer writes in English letters, but your reply has Bangla-script words. Rewrite the same reply using English letters only (Banglish), keeping every amount and name exactly as it is." });
            continue;
          }
          guards.push("script_mixed");
          logger.warn("agent.output.script_mixed", { tenant_id: pr.tenantId, conversation_id: pr.conversationId });
        }
        const claim = guardOrderClaim(text, placedOrderNumbers, script);
        if (claim.blocked) {
          guards.push("order_claim_blocked");
          logger.warn("agent.output.order_claim_blocked", { tenant_id: pr.tenantId, conversation_id: pr.conversationId });
        }
        const payment = guardPaymentClaim(claim.text, script);
        if (payment.blocked) {
          guards.push("payment_claim_blocked");
          logger.warn("agent.output.payment_claim_blocked", { tenant_id: pr.tenantId, conversation_id: pr.conversationId });
        }
        text = capLength(payment.text);
        if (!text) break;
        // A reply that promises a person is made true by a real handoff, never left as an empty promise
        if (!handoff && PROMISES_HUMAN.test(text)) {
          guards.push("handoff_promise_kept");
          await handOff("other", "The agent's reply promised a team member; handoff done by the runtime.");
        }
        return finish(handoff ? "ESCALATED" : "COMPLETED", text);
      }

      messages.push({ role: "assistant", content: res.content || "", tool_calls: res.tool_calls });
      for (const tc of res.tool_calls) {
        const sig = `${tc.name}:${JSON.stringify(tc.arguments)}`;
        seen.set(sig, (seen.get(sig) || 0) + 1);
        const t0 = Date.now();
        let outcome: { ok: boolean; refused?: string; result: ToolResult };
        if (toolCalls.length >= MAX_TOOL_CALLS) {
          outcome = { ok: false, refused: "TOOL_BUDGET", result: { error: "TOOL_BUDGET_EXHAUSTED", message: "Answer with what you have or hand off." } };
        } else if ((seen.get(sig) || 0) > 2) {
          outcome = { ok: false, refused: "DUPLICATE", result: { error: "DUPLICATE_CALL", message: "You already have this result." } };
        } else if (opts.shadow && SHADOW_BLOCKED_TOOLS.has(tc.name)) {
          outcome = shadowResult(tc.name);
        } else {
          outcome = await runCustomerTool(pr, tc.name, tc.arguments);
        }
        recordToolCall(pr, runId, traceId, tc.name, tc.arguments, outcome, Date.now() - t0);
        const issues = outcome.refused === "INVALID_ARGS" ? (outcome.result as { issues?: string[] }).issues : undefined;
        toolCalls.push({ name: tc.name, ok: outcome.ok, ...(outcome.refused ? { refused: outcome.refused } : {}), ...(issues?.length ? { issues: issues.slice(0, 5) } : {}) });
        toolResults.push(outcome.result);
        if (tc.name === "handoff_to_human" && outcome.ok) {
          handoff = true;
          handoffReason = String((tc.arguments as Record<string, unknown>)?.reason ?? "other");
        }
        if (tc.name === "place_order" && outcome.result.status === "PLACED" && typeof outcome.result.order_number === "string") {
          placedOrderNumbers.push(outcome.result.order_number);
        }
        messages.push({ role: "tool", name: tc.name, tool_call_id: tc.id, content: JSON.stringify(outcome.result) });
      }

      // An order limit means a person takes over, whatever the model does next (order limits, Stage 2 follow-up)
      if (!handoff && toolResults.slice(-res.tool_calls.length).some((r) => r?.error === "ORDER_LIMIT_REACHED")) {
        guards.push("order_limit_handoff");
        await handOff("other", "Order limit reached for this customer or workspace today; the agent placed no order.");
      }

      // ---- replies the server writes itself, so the turn ends without another model call (its text would only be
      // replaced by the same layout, or restate a fixed acknowledgement). Each still goes through the output pipeline.
      const step = toolCalls.slice(-res.tool_calls.length);
      const stepResults = toolResults.slice(-res.tool_calls.length);
      let serverText: string | null = null;
      if (handoff) {
        guards.push("handoff_reply");
        serverText = formatHandoffReply(handoffReason ?? "other", script, current);
      } else if (step.every((t) => t.name === "place_order") && stepResults[stepResults.length - 1]?.status === "PLACED") {
        guards.push("placed_reply");
        serverText = formatPlaced(stepResults[stepResults.length - 1] as { order_number: string }, script);
      } else if (step.every((t) => t.name === "quote_order") && quoteToShow(toolResults)) {
        // With name, phone and address all known the model goes on to place_order (the confirmation summary), so only
        // a quote that still has to ask for details ends here
        const details = extractCustomerOrderDetails(pr);
        if (!(details.name && details.phone && details.address)) {
          guards.push("quote_template");
          serverText = formatQuote(quoteToShow(toolResults)!, script, details);
        }
      }
      if (serverText) {
        let text = sanitizeOutbound(serverText);
        text = guardPhoneNumbers(pr.tenantId, pr.conversationId, text).text;
        text = capLength(guardOrderClaim(text, placedOrderNumbers, script).text);
        return finish(handoff ? "ESCALATED" : "COMPLETED", text);
      }
    }
  } catch (err) {
    // Provider down, busy or out of time: the customer gets the standard reply and a person takes over
    logger.warn("customer_agent.turn_failed", { tenant_id: pr.tenantId, conversation_id: pr.conversationId, code: (err as { code?: string }).code ?? "ERROR" });
    guards.push(`provider_failed:${(err as { code?: string }).code ?? "ERROR"}`);
  }

  // If the agent already executed grounded tools this turn (quote, order placement, delivery charge),
  // dynamically synthesize the grounded reply instead of discarding the completed work and failing into handoff.
  if (!handoff) {
    const hasPlacedThisTurn = toolResults.some((r: any) => r && (r.status === "CONFIRMATION_REQUIRED" || r.status === "PLACED"));
    if (!hasPlacedThisTurn) {
      const lastQuote = toolResults
        .slice()
        .reverse()
        .find((r: any) => r && typeof r === "object" && typeof r.quote_id === "string") as Record<string, any> | undefined;
      const openQuote = lastQuote?.quote_id
        ? lastQuote
        : db
            .getConversationQuotes(pr.tenantId, pr.conversationId)
            .filter((q) => q.status === "QUOTED" && Date.parse(q.expires_at) > Date.now())
            .pop();

      if (openQuote) {
        const quoteId = ("quote_id" in openQuote ? (openQuote as any).quote_id : openQuote.id) as string;
        const details = extractCustomerOrderDetails(pr);
        if (details.name && details.phone && details.address) {
          const placeOutcome = await runCustomerTool(pr, "place_order", {
            quote_id: quoteId,
            customer_name: details.name,
            phone: details.phone,
            address_line: details.address,
          });
          toolCalls.push({ name: "place_order", ok: placeOutcome.ok });
          toolResults.push(placeOutcome.result);
          if (placeOutcome.result.status === "PLACED" && typeof placeOutcome.result.order_number === "string") {
            placedOrderNumbers.push(placeOutcome.result.order_number);
          }
        } else if (openQuote.confirmation_details && isAffirmative(current)) {
          const placeOutcome = await runCustomerTool(pr, "place_order", {
            quote_id: quoteId,
            customer_name: openQuote.confirmation_details.customer_name,
            phone: openQuote.confirmation_details.phone,
            address_line: openQuote.confirmation_details.address_line,
          });
          toolCalls.push({ name: "place_order", ok: placeOutcome.ok });
          toolResults.push(placeOutcome.result);
          if (placeOutcome.result.status === "PLACED" && typeof placeOutcome.result.order_number === "string") {
            placedOrderNumbers.push(placeOutcome.result.order_number);
          }
        }
      }
    }

    const hasProductOrOrderResults = toolResults.some(
      (r: any) => r && (r.status === "PLACED" || r.status === "CONFIRMATION_REQUIRED" || r.quote_id || Array.isArray(r.results) || Array.isArray(r.products))
    );
    if (!hasProductOrOrderResults) {
      const productWords = Object.keys(SEARCH_SYNONYMS).filter((k) => !COLOUR_WORDS.has(k));
      const hasProductInquiry =
        searchTokens(current).some((t) => productWords.includes(t) || t === "shirt" || t === "tshirt") ||
        /^(?:all|catalog|product|products|collection|shop|ki ki|সব|প্রোডাক্ট|কালেকশন|t-?shirt|panjabi|shirt|saree|গেঞ্জি|পাঞ্জাবি|শার্ট|টি-?শার্ট)/i.test(current.trim());
      if (hasProductInquiry) {
        const searchOutcome = await runCustomerTool(pr, "search_products", { query: current });
        if (searchOutcome.ok) {
          toolCalls.push({ name: "search_products", ok: true });
          toolResults.push(searchOutcome.result);
        }
      }
    }

    const grounded = synthesizeGroundedResponse(toolResults, script);
    if (grounded) {
      guards.push("synthesized_grounded_fallback");
      let text = sanitizeOutbound(grounded);
      text = guardPhoneNumbers(pr.tenantId, pr.conversationId, text).text;
      text = capLength(text);
      return finish("COMPLETED", text);
    }
  }

  await handOff("could_not_answer", "The agent couldn't finish this reply; please take over.");
  return finish("FAILED", fallbackReply());
}
