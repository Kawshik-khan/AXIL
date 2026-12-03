"use client";

import React, { useState, useEffect, useMemo } from "react";
import { useRouter } from "next/navigation";
import {
  Search,
  CheckCircle2,
  AlertCircle,
  ExternalLink,
  Copy,
  Eye,
  EyeOff,
  RefreshCw,
  X,
  BookOpen,
  ShieldCheck,
} from "lucide-react";
import {
  ConnectorProviderDefinition,
  ConnectorConfigRecord,
  TestConnectionResult,
} from "@/types/connector";
import { LoadingSkeleton, ErrorState, EmptyState } from "@/components/ui/States/States";
import { Modal } from "@/components/ui/Modal/Modal";
import { isMetaPopupMessage, pickerUrlOf, startMetaLoginPopup, type SignInProvider } from "@/components/social/meta-login-popup";
import { ConnectionDrawer } from "@/components/connectors/ConnectionDrawer";
import { ConnectorCard, connectorCardStyles as cardStyles, type CardAction, type CardSwitch } from "@/components/connectors/ConnectorCard";
import type { ConnectionView, ProviderSummary } from "@/domains/connectors/connections.service";
import type { ConnectorGoal } from "@/types/connector";
import styles from "./connector.module.css";
import ui from "./overview.module.css";
import { AttentionPanel, GoalTiles, SetupSteps, type AttentionItem, type GoalStat, type StoreGoal } from "./ConnectorsOverview";

/** The merchant view groups connectors by what they're for (ADR-119 P6). */
const GOAL_LABEL: Record<ConnectorGoal, string> = {
  SELL_CHAT: "Sell & chat",
  DELIVER: "Deliver",
  GET_PAID: "Get paid",
  ADS: "Ads & growth",
  SELL_MORE: "Sell more",
  PLATFORM: "Platform",
};
const STORE_GOALS: ConnectorGoal[] = ["SELL_CHAT", "DELIVER", "GET_PAID", "ADS"];
/** The order groups appear in on the store view: where you sell, how you get paid, how parcels go out, then ads. */
const GROUP_ORDER: StoreGoal[] = ["SELL_CHAT", "GET_PAID", "DELIVER", "ADS"];
/** Old `?category=` links (command palette, Engagement) map onto a goal; infrastructure categories show everything. */
const CATEGORY_GOAL: Record<string, StoreGoal> = {
  SOCIAL_ADS: "SELL_CHAT",
  PAYMENTS: "GET_PAID",
  LOGISTICS: "DELIVER",
  GOOGLE_ADS: "ADS",
};
type StatusFilter = "ALL" | "CONNECTED" | "AVAILABLE" | "SOON";
const STATUS_TABS: Array<{ id: StatusFilter; label: string }> = [
  { id: "ALL", label: "All" },
  { id: "CONNECTED", label: "Connected" },
  { id: "AVAILABLE", label: "Not connected" },
  { id: "SOON", label: "Coming soon" },
];

function relativeTime(iso: string): string {
  const minutes = Math.round((Date.now() - Date.parse(iso)) / 60_000);
  if (minutes < 1) return "just now";
  if (minutes < 60) return `${minutes} min ago`;
  const hours = Math.round(minutes / 60);
  if (hours < 48) return `${hours} h ago`;
  return `${Math.round(hours / 24)} days ago`;
}

/** The card's status line from the connection summary (what the health job and flows recorded), never from a save alone. */
function summaryStatus(summary: ProviderSummary | undefined): { label: string; tone: "ok" | "warn" | "none" } | null {
  if (!summary || summary.state === "NONE") return null;
  if (summary.state === "REAUTH") return { label: "Reconnect needed", tone: "warn" };
  if (summary.state === "ATTENTION") return { label: "Needs attention", tone: "warn" };
  if (summary.expires_at) {
    const days = Math.ceil((Date.parse(summary.expires_at) - Date.now()) / 86_400_000);
    if (days <= 7) return { label: `Expires in ${Math.max(days, 0)} day${days === 1 ? "" : "s"}`, tone: "warn" };
  }
  return { label: summary.last_event_at ? `Active · last message ${relativeTime(summary.last_event_at)}` : "Active", tone: "ok" };
}

/** A payment gateway's real state, from the Payments page's settings (ADR-123); credentials are never returned. */
interface GatewayStatusView {
  configured: boolean;
  enabled: boolean;
  mode: "SANDBOX" | "LIVE" | null;
}

/** Catalog ids of providers set up on the Payments page, mapped to their key in its gateway settings. */
const PAYMENT_GATEWAY_KEYS: Record<string, "BKASH" | "SSLCOMMERZ"> = { bkash: "BKASH", sslcommerz: "SSLCOMMERZ" };

function gatewayStatus(views: Record<string, GatewayStatusView> | null, key: string): { label: string; tone: "ok" | "warn" | "none" } {
  if (!views) return { label: "Status unknown", tone: "none" };
  const view = views[key];
  if (!view?.configured) return { label: "Not set up", tone: "none" };
  if (!view.enabled) return { label: "Saved · off", tone: "warn" };
  return { label: view.mode === "LIVE" ? "On · Live" : "On · Sandbox", tone: "ok" };
}

/** Providers connected by signing in (ADR-119): their card opens the provider's popup, never a credentials form. */
const SIGN_IN_CARDS: Record<string, { provider: SignInProvider; label: string }> = {
  meta_graph: { provider: "meta", label: "Connect with Facebook" },
  whatsapp_cloud: { provider: "whatsapp", label: "Connect WhatsApp" },
};

export default function ConnectorPage() {
  const [providers, setProviders] = useState<ConnectorProviderDefinition[]>([]);
  const [configurations, setConfigurations] = useState<Array<Omit<ConnectorConfigRecord, "credentials_encrypted">>>([]);
  const [session, setSession] = useState<any>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  // Filters: goal (from the tiles), status (tabs) and search
  const [goalFilter, setGoalFilter] = useState<StoreGoal | null>(null);
  const [statusFilter, setStatusFilter] = useState<StatusFilter>("ALL");
  const [searchQuery, setSearchQuery] = useState("");

  const router = useRouter();
  /** The sign-in card whose popup is opening, if any. */
  const [metaBusy, setMetaBusy] = useState<string | null>(null);
  const [toggleBusy, setToggleBusy] = useState<string | null>(null);
  const [metaError, setMetaError] = useState<string | null>(null);

  // A sign-in popup reports back here; then the merchant picks what to connect on that provider's page
  useEffect(() => {
    const onMessage = (event: MessageEvent) => {
      if (!isMetaPopupMessage(event)) return;
      setMetaBusy(null);
      router.push(pickerUrlOf(event.data));
    };
    window.addEventListener("message", onMessage);
    return () => window.removeEventListener("message", onMessage);
  }, [router]);

  const connectBySignIn = async (providerId: string) => {
    const card = SIGN_IN_CARDS[providerId];
    if (!card) return;
    setMetaBusy(providerId);
    setMetaError(null);
    try {
      await startMetaLoginPopup([], card.provider);
    } catch (err) {
      setMetaError(err instanceof Error ? err.message : "Could not start the sign-in.");
    } finally {
      setMetaBusy(null);
    }
  };

  // Modal Configuration State
  const [selectedProvider, setSelectedProvider] = useState<ConnectorProviderDefinition | null>(null);
  const [modalFormData, setModalFormData] = useState<Record<string, any>>({});
  const [modalEndpoint, setModalEndpoint] = useState("");
  const [modalDefaultModel, setModalDefaultModel] = useState("");
  const [showSecrets, setShowSecrets] = useState<Record<string, boolean>>({});
  const [keptSecrets, setKeptSecrets] = useState<Record<string, boolean>>({});
  const [isSaving, setIsSaving] = useState(false);
  const [isTesting, setIsTesting] = useState(false);
  const [testResult, setTestResult] = useState<TestConnectionResult | null>(null);
  const [testError, setTestError] = useState<string | null>(null);
  const [telegramActionBusy, setTelegramActionBusy] = useState(false);
  const [telegramWebhookResult, setTelegramWebhookResult] = useState<{ success: boolean; message: string } | null>(null);

  // Connections (ADR-119): real status per provider and the detail drawer
  const [connectionsData, setConnectionsData] = useState<{ connections: ConnectionView[]; summaries: ProviderSummary[] }>({
    connections: [],
    summaries: [],
  });
  const [manageProvider, setManageProvider] = useState<ConnectorProviderDefinition | null>(null);
  const [drawerBusy, setDrawerBusy] = useState(false);

  // Payment gateways (ADR-123) are set up on the Payments page; their card shows that page's real status
  const [gatewayViews, setGatewayViews] = useState<Record<string, GatewayStatusView> | null>(null);

  // Guidance Drawer State
  const [drawerProvider, setDrawerProvider] = useState<ConnectorProviderDefinition | null>(null);

  // Copy feedback state
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  const loadConnectors = async () => {
    setIsLoading(true);
    setErrorMessage(null);
    try {
      const [res, sessRes, connRes, payRes] = await Promise.all([
        fetch("/api/v1/connectors"),
        fetch("/api/v1/auth/session"),
        fetch("/api/v1/connections").catch(() => null),
        fetch("/api/v1/payments/settings").catch(() => null),
      ]);
      const pJson = payRes?.ok ? await payRes.json().catch(() => null) : null;
      setGatewayViews(pJson?.data?.settings?.gateways ?? null);
      if (connRes?.ok) {
        const cJson = await connRes.json().catch(() => null);
        if (cJson?.data) setConnectionsData({ connections: cJson.data.connections ?? [], summaries: cJson.data.summaries ?? [] });
      }

      if (sessRes.ok) {
        const sJson = await sessRes.json();
        setSession(sJson.data);
      }

      if (!res.ok) {
        const err = await res.json();
        throw new Error(err.error?.message || "Failed to load connectors.");
      }
      const json = await res.json();
      setProviders(json.data.providers || []);
      setConfigurations(json.data.configurations || []);
    } catch (err) {
      setErrorMessage(err instanceof Error ? err.message : "Error fetching connector catalog.");
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    loadConnectors();
  }, []);

  // Parse URL query params (e.g. from Enterprise Integrations Hub links)
  useEffect(() => {
    if (typeof window !== "undefined") {
      const params = new URLSearchParams(window.location.search);
      const cat = params.get("category");
      const prov = params.get("provider");
      if (cat && CATEGORY_GOAL[cat]) setGoalFilter(CATEGORY_GOAL[cat]);
      if (prov && providers.length > 0) {
        const found = providers.find((p) => p.id === prov);
        if (found) {
          handleOpenConfigure(found);
        }
      }
    }
  }, [providers]);

  // Filtered providers
  const filteredProviders = useMemo(() => {
    return providers.filter((p) => {
      // The page shows what a shop connects; infrastructure (LLMs, vector DBs, ERPs) isn't listed here
      if (!STORE_GOALS.includes(p.goal)) return false;

      // The goal tiles filter by goal; the status tabs are applied below, once each card's status is known
      const matchCategory = goalFilter === null || p.goal === goalFilter;

      const matchQuery =
        searchQuery.trim() === "" ||
        p.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
        p.description.toLowerCase().includes(searchQuery.toLowerCase()) ||
        p.id.toLowerCase().includes(searchQuery.toLowerCase()) ||
        (p.suggested_models && p.suggested_models.some((m) => m.toLowerCase().includes(searchQuery.toLowerCase())));
      return matchCategory && matchQuery;
    });
  }, [providers, goalFilter, searchQuery]);

  // Map of active configs by provider ID
  const configMap = useMemo(() => {
    const map = new Map<string, Omit<ConnectorConfigRecord, "credentials_encrypted">>();
    for (const c of configurations) {
      map.set(c.provider_id, c);
    }
    return map;
  }, [configurations]);

  const summaryMap = useMemo(() => new Map(connectionsData.summaries.map((sm) => [sm.provider_id, sm])), [connectionsData]);

  /** A provider with connections opens its detail drawer; otherwise the card connects. */
  const hasConnections = (providerId: string) => (summaryMap.get(providerId)?.connections ?? 0) > 0;

  const disconnectConnection = async (connectionId: string) => {
    setDrawerBusy(true);
    try {
      const res = await fetch(`/api/v1/connectors/${encodeURIComponent(connectionId)}`, { method: "DELETE" });
      if (!res.ok) {
        const json = await res.json().catch(() => ({}));
        throw new Error(json?.error?.message ?? "Could not disconnect.");
      }
      await loadConnectors();
    } finally {
      setDrawerBusy(false);
    }
  };

  // Open Configure Modal
  const handleOpenConfigure = (provider: ConnectorProviderDefinition) => {
    // Set up on its own page (e.g. bKash on Payments), which owns the credentials
    if (provider.managed_at) {
      router.push(provider.managed_at);
      return;
    }
    if (SIGN_IN_CARDS[provider.id]) {
      void connectBySignIn(provider.id);
      return;
    }
    setSelectedProvider(provider);
    setTestResult(null);
    setTestError(null);
    setTelegramWebhookResult(null);

    const existing = configMap.get(provider.id);
    const initialForm: Record<string, any> = {};

    const kept: Record<string, boolean> = {};
    for (const field of provider.fields) {
      const storedMasked = existing?.credentials_masked?.[field.name];
      if (field.type === "password" && storedMasked) {
        // Never put the masked token in the input — Test/Save would send it and fail format checks.
        kept[field.name] = true;
        initialForm[field.name] = "";
      } else if (storedMasked) {
        initialForm[field.name] = storedMasked;
      } else if (field.defaultValue !== undefined) {
        initialForm[field.name] = field.defaultValue;
      } else {
        initialForm[field.name] = "";
      }
    }

    setKeptSecrets(kept);
    setShowSecrets({});
    setModalFormData(initialForm);
    setModalEndpoint(existing?.endpoint_url || provider.default_endpoint || "");
    setModalDefaultModel(existing?.default_model || provider.suggested_models?.[0] || "");
  };

  const credentialsForRequest = () => {
    if (!selectedProvider) return modalFormData;
    const credentials: Record<string, unknown> = { ...modalFormData };
    for (const field of selectedProvider.fields) {
      if (field.type !== "password") continue;
      const value = String(credentials[field.name] ?? "").trim();
      if (!value || value.includes("•")) {
        delete credentials[field.name];
      }
    }
    return credentials;
  };

  // Handle Smart Database URI Parsing
  const handleUriChange = (rawUri: string) => {
    setModalFormData((prev) => ({ ...prev, connection_uri: rawUri }));
    if (!rawUri.trim()) return;

    try {
      const url = new URL(rawUri);
      const protocol = url.protocol.replace(":", "").toLowerCase();
      let port = url.port ? parseInt(url.port, 10) : 5432;
      if (protocol.includes("mysql")) port = 3306;
      if (protocol.includes("redis")) port = 6379;

      const host = url.hostname;
      const database = url.pathname ? url.pathname.replace(/^\//, "") : "";
      const username = decodeURIComponent(url.username || "");
      const password = decodeURIComponent(url.password || "");

      const sslParam = url.searchParams.get("sslmode") || url.searchParams.get("ssl");
      let ssl_mode = "require";
      if (sslParam === "disable" || sslParam === "false") ssl_mode = "disable";

      setModalFormData((prev) => ({
        ...prev,
        connection_uri: rawUri,
        host: host || prev.host,
        port: port || prev.port,
        database: database || prev.database,
        username: username || prev.username,
        password: password || prev.password,
        ssl_mode: ssl_mode || prev.ssl_mode,
      }));
    } catch {
      // Ignore invalid URL while typing
    }
  };

  // Test Connection
  const handleTestConnection = async () => {
    if (!selectedProvider) return;
    setIsTesting(true);
    setTestResult(null);
    setTestError(null);

    try {
      const res = await fetch("/api/v1/connectors/test", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          provider_id: selectedProvider.id,
          endpoint_url: modalEndpoint,
          default_model: modalDefaultModel,
          credentials: credentialsForRequest(),
        }),
      });

      const json = await res.json();
      if (!res.ok) {
        throw new Error(json.error?.message || "Connection test failed.");
      }

      setTestResult(json.data);
      await loadConnectors();
    } catch (err) {
      setTestError(err instanceof Error ? err.message : "Connection failed.");
    } finally {
      setIsTesting(false);
    }
  };

  const handleTelegramWebhookAction = async (action: "set-webhook" | "webhook-info") => {
    if (!selectedProvider || selectedProvider.id !== "telegram") return;
    const connector = configMap.get(selectedProvider.id);
    if (!connector) {
      setTestError("Save the Telegram connector before setting up its webhook.");
      return;
    }

    setTelegramActionBusy(true);
    setTelegramWebhookResult(null);
    setTestError(null);
    try {
      const res = await fetch(`/api/v1/connectors/${encodeURIComponent(connector.id)}/actions/${action}`, {
        method: "POST",
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error?.message || "Telegram webhook action failed.");

      const data = json.data || {};
      if (action === "set-webhook") {
        setTelegramWebhookResult({ success: true, message: "Webhook registered with Telegram." });
      } else {
        setTelegramWebhookResult({
          success: Boolean(data.webhook_matches_this_app),
          message: data.webhook_matches_this_app
            ? `Webhook is active. Pending updates: ${Number(data.pending_update_count) || 0}.`
            : data.webhook_set
              ? "Telegram has a webhook, but it does not point to this CommerceOS app. Register this app's webhook."
              : "Telegram has no webhook registered yet.",
        });
      }
      await loadConnectors();
    } catch (err) {
      setTestError(err instanceof Error ? err.message : "Telegram webhook action failed.");
    } finally {
      setTelegramActionBusy(false);
    }
  };

  // Save Connector Configuration
  const handleSaveConnector = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedProvider) return;
    setIsSaving(true);
    setTestError(null);

    try {
      const res = await fetch("/api/v1/connectors", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          provider_id: selectedProvider.id,
          name: selectedProvider.name,
          endpoint_url: modalEndpoint,
          default_model: modalDefaultModel,
          credentials: credentialsForRequest(),
        }),
      });

      const json = await res.json();
      if (!res.ok) {
        throw new Error(json.error?.message || "Failed to save connector.");
      }

      setSelectedProvider(null);
      await loadConnectors();
    } catch (err) {
      setTestError(err instanceof Error ? err.message : "Error saving connector.");
    } finally {
      setIsSaving(false);
    }
  };

  // Disconnect / Delete Connector
  const handleDisconnectConnector = async (connectorId: string) => {
    if (!confirm("Are you sure you want to disconnect this server/service?")) return;
    try {
      const res = await fetch(`/api/v1/connectors/${connectorId}`, {
        method: "DELETE",
      });
      if (!res.ok) throw new Error("Failed to disconnect.");
      setSelectedProvider(null);
      await loadConnectors();
    } catch (err) {
      alert(err instanceof Error ? err.message : "Failed to disconnect.");
    }
  };

  // Copy to clipboard helper
  const handleCopy = (text: string, key: string) => {
    navigator.clipboard.writeText(text);
    setCopiedKey(key);
    setTimeout(() => setCopiedKey(null), 2500);
  };

  // Render provider category icon
  /** The card's status: connection health or Payments settings first, then a saved hub config, never a guess. */
  const cardStatus = (provider: ConnectorProviderDefinition): { label: string; tone: "ok" | "warn" | "none" } => {
    const gatewayKey = PAYMENT_GATEWAY_KEYS[provider.id];
    const live = gatewayKey ? gatewayStatus(gatewayViews, gatewayKey) : summaryStatus(summaryMap.get(provider.id));
    if (live) return live;
    if (provider.status === "COMING_SOON") return { label: "Coming soon", tone: "none" };
    const config = configMap.get(provider.id);
    if (config?.status === "ACTIVE") {
      return config.health_status === "UNVERIFIED" ? { label: "Saved · not verified", tone: "warn" } : { label: "Connected", tone: "ok" };
    }
    return { label: "Not connected", tone: "none" };
  };

  /** Within a goal: connected first, then ready to connect, then coming soon. */
  const cardRank = (p: ConnectorProviderDefinition) => {
    if (p.status === "COMING_SOON") return 2;
    return cardStatus(p).tone === "none" ? 1 : 0;
  };

  /** The tiles, tabs and panels count every store connector, whatever filter or search is active. */
  const storeProviders = providers.filter((p) => STORE_GOALS.includes(p.goal));
  const isLinked = (p: ConnectorProviderDefinition) => p.status !== "COMING_SOON" && cardStatus(p).tone !== "none";
  const linkedTotal = storeProviders.filter(isLinked).length;
  const needsAttention = storeProviders.filter((p) => cardStatus(p).tone === "warn").length;

  const matchesStatus = (p: ConnectorProviderDefinition, filter: StatusFilter) => {
    if (filter === "CONNECTED") return isLinked(p);
    if (filter === "AVAILABLE") return p.status !== "COMING_SOON" && !isLinked(p);
    if (filter === "SOON") return p.status === "COMING_SOON";
    return true;
  };
  const statusCount = (filter: StatusFilter) => filteredProviders.filter((p) => matchesStatus(p, filter)).length;

  const visibleProviders = filteredProviders.filter((p) => matchesStatus(p, statusFilter));
  const groups = GROUP_ORDER.map((goal) => ({
    goal,
    items: visibleProviders.filter((p) => p.goal === goal).sort((a, b) => cardRank(a) - cardRank(b)),
  })).filter((g) => g.items.length > 0);

  const goalStats: GoalStat[] = GROUP_ORDER.map((goal) => {
    const items = storeProviders.filter((p) => p.goal === goal);
    const linked = items.filter(isLinked);
    return {
      goal,
      label: GOAL_LABEL[goal],
      total: items.length,
      linked: linked.length,
      linkedNames: linked.map((p) => p.name),
      availableNames: items.filter((p) => p.status !== "COMING_SOON").map((p) => p.name),
    };
  }).filter((stat) => stat.total > 0);

  /** Every connector whose real status needs the merchant, with the action its card would offer. */
  const attentionItems: AttentionItem[] = storeProviders
    .filter((p) => cardStatus(p).tone === "warn")
    .map((p) => {
      const status = cardStatus(p);
      if (p.managed_at) {
        return { providerId: p.id, name: p.name, status: status.label, actionLabel: "Open Payments", onAction: () => handleOpenConfigure(p) };
      }
      if (hasConnections(p.id)) {
        return { providerId: p.id, name: p.name, status: status.label, actionLabel: "Reconnect", onAction: () => setManageProvider(p) };
      }
      return { providerId: p.id, name: p.name, status: status.label, actionLabel: "Fix", onAction: () => handleOpenConfigure(p) };
    });

  const pickGoal = (goal: StoreGoal | null) => {
    setGoalFilter(goal);
    setStatusFilter("ALL");
  };

  const clearFilters = () => {
    setGoalFilter(null);
    setStatusFilter("ALL");
    setSearchQuery("");
  };

  /** Pauses or resumes every connection of a provider (POST /api/v1/connectors/{id}/disable|enable), then reloads. */
  const setPaused = async (provider: ConnectorProviderDefinition, connectionIds: string[], pause: boolean) => {
    setMetaError(null);
    setToggleBusy(provider.id);
    try {
      for (const id of connectionIds) {
        const res = await fetch(`/api/v1/connectors/${encodeURIComponent(id)}/${pause ? "disable" : "enable"}`, { method: "POST" });
        if (!res.ok) {
          const json = await res.json().catch(() => ({}));
          throw new Error(json?.error?.message ?? `Could not ${pause ? "pause" : "resume"} ${provider.name}.`);
        }
      }
      await loadConnectors();
    } catch (err) {
      setMetaError(err instanceof Error ? err.message : `Could not ${pause ? "pause" : "resume"} ${provider.name}.`);
    } finally {
      setToggleBusy(null);
    }
  };

  const renderCard = (provider: ConnectorProviderDefinition) => {
    const status = cardStatus(provider);
    const gatewayKey = PAYMENT_GATEWAY_KEYS[provider.id];
    const linked = connectionsData.connections.filter((c) => c.provider_id === provider.id && c.connection_status !== "DISCONNECTED");
    const running = linked.filter((c) => c.enabled);
    const paused = linked.length > 0 && running.length === 0;
    // What is connected (a Page, a number, an account); left out when it only repeats the provider's name
    const firstName = linked[0]?.name;
    const detail =
      linked.length > 1
        ? `${firstName} +${linked.length - 1}`
        : firstName && firstName.trim().toLowerCase() !== provider.name.trim().toLowerCase()
          ? firstName
          : undefined;
    const signIn = SIGN_IN_CARDS[provider.id];
    const busy = toggleBusy === provider.id || metaBusy === provider.id;

    // The real state line; nothing for a connector that isn't set up (the Connect button says it)
    const stateText = paused
      ? `Paused${detail ? ` · ${detail}` : ""}`
      : status.tone !== "none"
        ? `${status.label}${detail ? ` · ${detail}` : ""}`
        : undefined;

    let action: CardAction | null;
    if (provider.status === "COMING_SOON") {
      action = null;
    } else if (provider.managed_at) {
      const configured = Boolean(gatewayKey && gatewayViews?.[gatewayKey]?.configured);
      action = configured
        ? { kind: "text", label: "Manage in Payments", onClick: () => handleOpenConfigure(provider) }
        : { kind: "pill", label: "Set up in Payments", onClick: () => handleOpenConfigure(provider) };
    } else if (hasConnections(provider.id)) {
      // Manage opens the drawer: details, edit, reconnect and disconnect (which confirms first)
      action =
        status.tone === "warn"
          ? { kind: "text", label: "Reconnect", warn: true, onClick: () => setManageProvider(provider) }
          : { kind: "text", label: "Manage", onClick: () => setManageProvider(provider) };
    } else if (status.tone !== "none") {
      action = { kind: "text", label: "Manage", onClick: () => handleOpenConfigure(provider) };
    } else {
      action = { kind: "pill", label: metaBusy === provider.id ? "Opening…" : "Connect", onClick: () => handleOpenConfigure(provider), disabled: busy };
    }

    let toggle: CardSwitch;
    if (provider.status === "COMING_SOON") {
      toggle = { on: false, onToggle: () => undefined, disabled: true, label: `${provider.name} isn't available yet` };
    } else if (provider.managed_at) {
      const on = Boolean(gatewayKey && gatewayViews?.[gatewayKey]?.enabled);
      toggle = { on, onToggle: () => handleOpenConfigure(provider), label: `Turn ${provider.name} ${on ? "off" : "on"} in Payments` };
    } else if (linked.length > 0) {
      const on = running.length > 0;
      toggle = {
        on,
        onToggle: () => void setPaused(provider, linked.map((c) => c.id), on),
        disabled: busy,
        label: on ? `Pause ${provider.name}` : `Resume ${provider.name}`,
      };
    } else {
      toggle = {
        on: false,
        onToggle: () => handleOpenConfigure(provider),
        disabled: busy,
        label: signIn ? signIn.label : `Connect ${provider.name}`,
      };
    }

    return (
      <ConnectorCard
        key={provider.id}
        providerId={provider.id}
        name={provider.name}
        description={provider.description}
        tone={status.tone}
        paused={paused}
        stateText={stateText}
        action={action}
        toggle={toggle}
        onGuide={() => setDrawerProvider(provider)}
      />
    );
  };

  if (isLoading && providers.length === 0) {
    return (
      <div className={ui.page} aria-busy="true">
        <LoadingSkeleton lines={2} height="48px" />
        <div className={ui.skeletonTiles}>
          {GROUP_ORDER.concat("SELL_CHAT").map((goal, i) => (
            <LoadingSkeleton key={`${goal}-${i}`} lines={3} height="124px" />
          ))}
        </div>
        <div className={cardStyles.grid}>
          <LoadingSkeleton lines={4} height="160px" />
          <LoadingSkeleton lines={4} height="160px" />
          <LoadingSkeleton lines={4} height="160px" />
        </div>
      </div>
    );
  }

  if (errorMessage && providers.length === 0) {
    return (
      <div className={ui.page}>
        <ErrorState title="Couldn't load connectors" message={errorMessage} onRetry={loadConnectors} />
      </div>
    );
  }

  const filtersActive = goalFilter !== null || statusFilter !== "ALL" || searchQuery.trim() !== "";

  return (
    <div className={ui.page}>
      <header className={ui.header}>
        <div>
          <h1 className={ui.title}>Connectors</h1>
          <p className={ui.subtitle}>
            Where you sell, how you get paid and who delivers. Every status comes from the live connection, never from a saved form alone.
          </p>
        </div>
        <div className={ui.actions}>
          <button type="button" onClick={loadConnectors} className={ui.ghostButton} disabled={isLoading} title="Check every connector again">
            <RefreshCw size={14} className={isLoading ? ui.spin : undefined} aria-hidden="true" />
            {isLoading ? "Refreshing…" : "Refresh"}
          </button>
        </div>
      </header>

      {metaError && (
        <p role="alert" className={ui.alert}>
          {metaError}
        </p>
      )}

      <GoalTiles
        stats={goalStats}
        linkedTotal={linkedTotal}
        total={storeProviders.length}
        attention={needsAttention}
        active={goalFilter}
        onPick={pickGoal}
      />

      {(attentionItems.length > 0 || goalStats.some((g) => g.goal !== "ADS" && g.linked === 0)) && (
        <div className={ui.panels}>
          <AttentionPanel items={attentionItems} />
          <SetupSteps stats={goalStats} onPick={pickGoal} />
        </div>
      )}

      <div className={ui.toolbar}>
        <div className={ui.tabs} role="tablist" aria-label="Filter by status">
          {STATUS_TABS.map((tab) => (
            <button
              key={tab.id}
              type="button"
              role="tab"
              aria-selected={statusFilter === tab.id}
              className={ui.tab}
              onClick={() => setStatusFilter(tab.id)}
            >
              {tab.label}
              <span className={ui.tabCount}>{statusCount(tab.id)}</span>
            </button>
          ))}
        </div>

        <div className={ui.toolsRight}>
          {goalFilter && (
            <button type="button" className={ui.filterChip} onClick={() => setGoalFilter(null)} aria-label={`Show every goal, not only ${GOAL_LABEL[goalFilter]}`}>
              {GOAL_LABEL[goalFilter]} <X size={13} aria-hidden="true" />
            </button>
          )}
          <label className={ui.search}>
            <Search size={15} aria-hidden="true" />
            <input
              type="search"
              className={ui.searchInput}
              placeholder="Search channel, courier or gateway"
              aria-label="Search connectors"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
            />
            {searchQuery && (
              <button type="button" className={ui.clear} onClick={() => setSearchQuery("")} aria-label="Clear search">
                <X size={14} />
              </button>
            )}
          </label>
        </div>
      </div>

      {groups.length === 0 ? (
        <div className={ui.empty}>
          <EmptyState
            title="No connectors match"
            description={
              searchQuery.trim() ? `Nothing matched "${searchQuery.trim()}" with these filters.` : "Nothing is in this view yet."
            }
            actionText={filtersActive ? "Clear filters" : undefined}
            onAction={filtersActive ? clearFilters : undefined}
          />
        </div>
      ) : (
        <div className={ui.groups}>
          {groups.map((group) => (
            <section key={group.goal} className={cardStyles.group} aria-labelledby={`goal-${group.goal}`}>
              <div className={ui.groupHead}>
                <h2 id={`goal-${group.goal}`} className={ui.groupTitle}>
                  {GOAL_LABEL[group.goal]}
                </h2>
                <span className={ui.groupCount}>
                  {group.items.filter(isLinked).length} of {group.items.length} connected
                </span>
              </div>
              <div className={cardStyles.grid}>{group.items.map(renderCard)}</div>
            </section>
          ))}
        </div>
      )}

      {/* Connection detail drawer (ADR-119 P6) */}
      {manageProvider && (
        <ConnectionDrawer
          provider={manageProvider}
          connections={connectionsData.connections.filter((c) => c.provider_id === manageProvider.id)}
          onClose={() => setManageProvider(null)}
          busy={drawerBusy || metaBusy === manageProvider.id}
          signIn={Boolean(SIGN_IN_CARDS[manageProvider.id])}
          onReconnect={
            SIGN_IN_CARDS[manageProvider.id]
              ? (features) => {
                  const card = SIGN_IN_CARDS[manageProvider.id];
                  setMetaError(null);
                  void startMetaLoginPopup(features ?? [], card.provider).catch((err: unknown) =>
                    setMetaError(err instanceof Error ? err.message : "Could not start the sign-in.")
                  );
                }
              : () => {
                  // Hub connectors are edited in their credentials form
                  const p = manageProvider;
                  setManageProvider(null);
                  handleOpenConfigure(p);
                }
          }
          onDisconnect={disconnectConnection}
        />
      )}

      {/* Interactive Configuration Modal */}
      {selectedProvider && (
        <Modal
          isOpen={true}
          onClose={() => setSelectedProvider(null)}
          title={`Configure ${selectedProvider.name}`}
        >
          <form onSubmit={handleSaveConnector} className={styles.modalForm}>
            {/* Smart Database URI Parser for Database Category */}
            {selectedProvider.category === "DATABASE" && (
              <div className={styles.smartUriBox}>
                <div className={styles.smartUriHeader}>
                  <span>⚡ Smart Connection String Parser</span>
                  <span>Auto-detects host, port, DB & SSL</span>
                </div>
                <input
                  type="password"
                  className={styles.textInput}
                  placeholder="Paste postgresql://user:pass@host:port/dbname?sslmode=require"
                  value={modalFormData.connection_uri || ""}
                  onChange={(e) => handleUriChange(e.target.value)}
                />
                <span className={styles.smartUriHint}>
                  Paste your raw Supabase or Neon URI above to auto-populate the breakdown fields below.
                </span>
              </div>
            )}

            {/* Custom Endpoint URL */}
            {(selectedProvider.default_endpoint || selectedProvider.category === "AI_LLM") && (
              <div className={styles.formFieldGroup}>
                <div className={styles.fieldLabelRow}>
                  <label className={styles.fieldLabel}>API Endpoint / Base URL</label>
                  <span className={styles.fieldDescription}>Default: {selectedProvider.default_endpoint || "Standard"}</span>
                </div>
                <input
                  type="url"
                  className={styles.textInput}
                  placeholder={selectedProvider.default_endpoint || "https://..."}
                  value={modalEndpoint}
                  onChange={(e) => setModalEndpoint(e.target.value)}
                />
              </div>
            )}

            {/* Suggested Models Selection (for AI Category) */}
            {selectedProvider.category === "AI_LLM" && selectedProvider.suggested_models && (
              <div className={styles.modelSuggestionsArea}>
                <label className={styles.fieldLabel}>Suggested Latest Models</label>
                <div className={styles.suggestedChipsRow}>
                  {selectedProvider.suggested_models.map((m) => (
                    <button
                      type="button"
                      key={m}
                      className={`${styles.modelChip} ${modalDefaultModel === m ? styles.activeModelChip : ""}`}
                      onClick={() => setModalDefaultModel(m)}
                    >
                      {m}
                    </button>
                  ))}
                </div>
                <div className={styles.inputWrapper}>
                  <input
                    type="text"
                    className={styles.textInput}
                    placeholder="Or type custom model name (e.g. meta-llama/Llama-3.3-70B)"
                    value={modalDefaultModel}
                    onChange={(e) => setModalDefaultModel(e.target.value)}
                  />
                </div>
              </div>
            )}

            {/* Provider Dynamic Fields */}
            {selectedProvider.fields
              .filter((f) => f.name !== "connection_uri")
              .map((field) => {
                const isSecret = field.type === "password";
                const isVisible = showSecrets[field.name];

                return (
                  <div key={field.name} className={styles.formFieldGroup}>
                    <div className={styles.fieldLabelRow}>
                      <label className={styles.fieldLabel}>
                        {field.label}
                        {field.required && <span className={styles.requiredStar}>*</span>}
                      </label>
                      {field.description && (
                        <span className={styles.fieldDescription}>{field.description}</span>
                      )}
                    </div>

                    {field.type === "select" && field.options ? (
                      <select
                        className={styles.selectInput}
                        value={modalFormData[field.name] ?? field.defaultValue ?? ""}
                        onChange={(e) =>
                          setModalFormData((prev) => ({ ...prev, [field.name]: e.target.value }))
                        }
                      >
                        {field.options.map((opt) => (
                          <option key={opt.value} value={opt.value}>
                            {opt.label}
                          </option>
                        ))}
                      </select>
                    ) : field.type === "boolean" ? (
                      <label style={{ display: "flex", alignItems: "center", gap: "8px", fontSize: "13px" }}>
                        <input
                          type="checkbox"
                          checked={Boolean(modalFormData[field.name] ?? field.defaultValue)}
                          onChange={(e) =>
                            setModalFormData((prev) => ({ ...prev, [field.name]: e.target.checked }))
                          }
                        />
                        Enable {field.label}
                      </label>
                    ) : (
                      <div className={styles.inputWrapper}>
                        <input
                          type={isSecret && !isVisible ? "password" : field.type === "number" ? "number" : "text"}
                          className={styles.textInput}
                          placeholder={
                            isSecret && keptSecrets[field.name]
                              ? "Saved — leave blank to keep the current token"
                              : field.placeholder || ""
                          }
                          value={modalFormData[field.name] ?? ""}
                          onChange={(e) =>
                            setModalFormData((prev) => ({
                              ...prev,
                              [field.name]: field.type === "number" ? Number(e.target.value) : e.target.value,
                            }))
                          }
                          required={Boolean(field.required) && !(isSecret && keptSecrets[field.name])}
                        />
                        {isSecret && (
                          <button
                            type="button"
                            className={styles.passwordToggle}
                            onClick={() =>
                              setShowSecrets((prev) => ({ ...prev, [field.name]: !prev[field.name] }))
                            }
                          >
                            {isVisible ? <EyeOff size={15} /> : <Eye size={15} />}
                          </button>
                        )}
                      </div>
                    )}
                  </div>
                );
              })}

            {/* Test Banner Feedback */}
            {selectedProvider.id === "telegram" && configMap.has(selectedProvider.id) && (
              <div className={styles.testBanner}>
                <div>
                  <strong>Telegram webhook</strong>
                  <p style={{ margin: "6px 0 0", color: "var(--color-text-secondary)" }}>
                    Requires a public HTTPS APP_URL. The bot can receive private messages after the customer presses Start.
                    Group and channel chats are not supported yet.
                  </p>
                  {telegramWebhookResult && (
                    <p style={{ margin: "8px 0 0", color: telegramWebhookResult.success ? "var(--color-success)" : "var(--color-text-secondary)" }}>
                      {telegramWebhookResult.message}
                    </p>
                  )}
                </div>
                <div style={{ display: "flex", gap: "8px", flexWrap: "wrap" }}>
                  <button
                    type="button"
                    className={styles.guideButton}
                    onClick={() => handleTelegramWebhookAction("webhook-info")}
                    disabled={telegramActionBusy || isSaving || isTesting}
                  >
                    Check webhook
                  </button>
                  <button
                    type="button"
                    className={styles.guideButton}
                    onClick={() => handleTelegramWebhookAction("set-webhook")}
                    disabled={telegramActionBusy || isSaving || isTesting}
                  >
                    {telegramActionBusy ? "Working..." : "Register webhook"}
                  </button>
                </div>
              </div>
            )}

            {testResult && (
              // Success styling only for a real, verified connection (FX-31)
              <div className={`${styles.testBanner} ${testResult.success ? styles.testBannerSuccess : styles.testBannerError}`}>
                <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
                  {testResult.success ? <CheckCircle2 size={16} /> : <AlertCircle size={16} />}
                  <span>{testResult.message}</span>
                </div>
                {typeof testResult.latency_ms === "number" && <span style={{ fontWeight: 700 }}>{testResult.latency_ms} ms</span>}
              </div>
            )}

            {testError && (
              <div className={`${styles.testBanner} ${styles.testBannerError}`}>
                <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
                  <AlertCircle size={16} />
                  <span>{testError}</span>
                </div>
              </div>
            )}

            {isTesting && (
              <div className={`${styles.testBanner} ${styles.testBannerTesting}`}>
                <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
                  <RefreshCw size={14} className="animate-spin" />
                  <span>Verifying connection handshake with {selectedProvider.name}...</span>
                </div>
              </div>
            )}

            {/* Modal Footer */}
            <div className={styles.modalFooter}>
              <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
                <button
                  type="button"
                  className={styles.guideButton}
                  onClick={handleTestConnection}
                  disabled={isTesting || isSaving}
                >
                  <RefreshCw size={13} /> Test Connection
                </button>

                {configMap.has(selectedProvider.id) && (
                  <button
                    type="button"
                    style={{
                      background: "transparent",
                      border: "none",
                      color: "var(--color-danger-ink)",
                      fontSize: "12px",
                      cursor: "pointer",
                      padding: "6px 8px",
                    }}
                    onClick={() => {
                      const id = configMap.get(selectedProvider.id)?.id;
                      if (id) handleDisconnectConnector(id);
                    }}
                  >
                    Disconnect
                  </button>
                )}
              </div>

              <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
                <button
                  type="button"
                  className={styles.guideButton}
                  onClick={() => setSelectedProvider(null)}
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className={`${styles.connectButton} ${styles.connectButtonActive}`}
                  disabled={isSaving}
                >
                  {isSaving ? "Encrypting & Saving..." : "Save & Activate"}
                </button>
              </div>
            </div>
          </form>
        </Modal>
      )}

      {/* Slide-Over Guidance Drawer */}
      {drawerProvider && (
        <div className={styles.drawerBackdrop} onClick={() => setDrawerProvider(null)}>
          <div className={styles.drawerPanel} onClick={(e) => e.stopPropagation()}>
            <div className={styles.drawerHeader}>
              <div className={styles.drawerTitleRow}>
                <BookOpen size={18} style={{ color: "var(--color-lime-primary, #C7F900)" }} />
                <h3 className={styles.drawerTitle}>How to Connect {drawerProvider.name}</h3>
              </div>
              <button
                type="button"
                className={styles.closeDrawerButton}
                onClick={() => setDrawerProvider(null)}
              >
                <X size={18} />
              </button>
            </div>

            <div className={styles.drawerBody}>
              {/* Direct Portal Banner */}
              <div className={styles.portalBanner}>
                <div className={styles.portalBannerLeft}>
                  <span className={styles.portalBannerTitle}>Official Developer Console</span>
                  <span className={styles.portalBannerSubtitle}>Generate API tokens and credentials</span>
                </div>
                <a
                  href={drawerProvider.guidelines.portal_url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className={styles.portalLinkButton}
                >
                  Open Portal <ExternalLink size={13} />
                </a>
              </div>

              {/* Prerequisites */}
              <div className={styles.guidelineSection}>
                <h4 className={styles.guidelineSectionTitle}>Prerequisites</h4>
                <ul className={styles.prereqList}>
                  {drawerProvider.guidelines.prerequisites.map((prereq, idx) => (
                    <li key={idx}>{prereq}</li>
                  ))}
                </ul>
              </div>

              {/* Step-by-Step Instructions */}
              <div className={styles.guidelineSection}>
                <h4 className={styles.guidelineSectionTitle}>Step-by-Step Setup Walkthrough</h4>
                <ol className={styles.stepsList}>
                  {drawerProvider.guidelines.steps.map((step, idx) => (
                    <li key={idx}>{step}</li>
                  ))}
                </ol>
              </div>

              {/* Webhook Callback Endpoint if applicable */}
              {drawerProvider.guidelines.webhook_info && (
                <div className={styles.guidelineSection}>
                  <h4 className={styles.guidelineSectionTitle}>Webhook Callback URL</h4>
                  <div className={styles.codeSnippetBox}>
                    <code>{typeof window !== "undefined" ? window.location.origin : ""}{drawerProvider.guidelines.webhook_info}</code>
                    <button
                      type="button"
                      className={styles.copyCodeButton}
                      onClick={() =>
                        handleCopy(
                          `${typeof window !== "undefined" ? window.location.origin : ""}${drawerProvider.guidelines.webhook_info}`,
                          "webhook"
                        )
                      }
                    >
                      {copiedKey === "webhook" ? "Copied!" : <Copy size={12} />}
                    </button>
                  </div>
                  <span style={{ fontSize: "11px", color: "var(--color-text-muted)" }}>
                    Paste this into your {drawerProvider.name} developer portal webhook settings.
                  </span>
                </div>
              )}

              {/* Terminal commands for self-hosted */}
              {drawerProvider.guidelines.terminal_commands && (
                <div className={styles.guidelineSection}>
                  <h4 className={styles.guidelineSectionTitle}>Terminal Commands</h4>
                  {drawerProvider.guidelines.terminal_commands.map((cmd, idx) => (
                    <div key={idx} className={styles.codeSnippetBox}>
                      <code>{cmd}</code>
                      <button
                        type="button"
                        className={styles.copyCodeButton}
                        onClick={() => handleCopy(cmd, `cmd-${idx}`)}
                      >
                        {copiedKey === `cmd-${idx}` ? "Copied!" : <Copy size={12} />}
                      </button>
                    </div>
                  ))}
                </div>
              )}

              {/* Best Practice Tips */}
              {drawerProvider.guidelines.tips && drawerProvider.guidelines.tips.length > 0 && (
                <div className={styles.tipsBox}>
                  <strong style={{ display: "flex", alignItems: "center", gap: "6px" }}>
                    <ShieldCheck size={15} /> Security & Architecture Tips
                  </strong>
                  {drawerProvider.guidelines.tips.map((tip, idx) => (
                    <span key={idx}>• {tip}</span>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
