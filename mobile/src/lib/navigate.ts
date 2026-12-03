import { router } from "expo-router";
import type { NeedsYouItem } from "@/api/types";
import { color } from "@/theme/tokens";

export function openNeedsYou(item: NeedsYouItem) {
  if (item.deep_link.screen === "chat") router.push({ pathname: "/inbox/[id]", params: { id: item.deep_link.id } });
  else if (item.deep_link.screen === "orders") router.push({ pathname: "/orders/[id]", params: { id: item.deep_link.id } });
  else router.push("/needs-you");
}

export function needsYouDot(type: NeedsYouItem["type"]): string {
  return type === "handoff" ? color.peachInk : type === "ai_approval" ? color.lilacInk : color.bad;
}

/** An alert's `route` (from the server) to a screen. */
export function openAlertRoute(route: string) {
  const map: Record<string, "/reports" | "/stock" | "/orders" | "/inbox" | "/needs-you"> = {
    reports: "/reports",
    stock: "/stock",
    orders: "/orders",
    inbox: "/inbox",
    alerts: "/needs-you",
  };
  router.push(map[route] ?? "/home");
}
