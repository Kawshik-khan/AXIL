import { useSyncExternalStore } from "react";
import { Pressable, View } from "react-native";
import { router } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { color } from "@/theme/tokens";
import { Icon, type IconName } from "./Icon";
import { Orb } from "./Orb";
import { T } from "./ui";

export type DockTab = "home" | "orders" | "inbox" | "alerts";
export const DOCK_SPACE = 104;

/** Badge counts the screens learn as they load (Home, Inbox, Alerts). */
let badges = { inbox: 0, alerts: 0 };
const listeners = new Set<() => void>();
export function setBadges(next: Partial<typeof badges>) {
  badges = { ...badges, ...next };
  listeners.forEach((l) => l());
}
function useBadges() {
  return useSyncExternalStore(
    (l) => {
      listeners.add(l);
      return () => listeners.delete(l);
    },
    () => badges
  );
}

const TABS: Array<{ id: DockTab; icon: IconName; label: string; href: "/home" | "/orders" | "/inbox" | "/alerts" }> = [
  { id: "home", icon: "home", label: "Home", href: "/home" },
  { id: "orders", icon: "orders", label: "Orders", href: "/orders" },
  { id: "inbox", icon: "inbox", label: "Inbox", href: "/inbox" },
  { id: "alerts", icon: "bell", label: "Alerts", href: "/alerts" },
];

/** The floating dock: Home, Orders, the Ask-your-shop orb, Inbox, Alerts. */
export function Dock({ active }: { active: DockTab | "none" }) {
  const insets = useSafeAreaInsets();
  const b = useBadges();
  const tab = (t: (typeof TABS)[number]) => {
    const on = t.id === active;
    const count = t.id === "inbox" ? b.inbox : t.id === "alerts" ? b.alerts : 0;
    return (
      <Pressable
        key={t.id}
        accessibilityRole="tab"
        accessibilityState={{ selected: on }}
        accessibilityLabel={count ? `${t.label}, ${count} new` : t.label}
        onPress={() => (on ? null : router.navigate(t.href))}
        style={{ width: 48, height: 48, borderRadius: 9999, alignItems: "center", justifyContent: "center", backgroundColor: on ? color.action : "transparent" }}
      >
        <Icon name={t.icon} size={22} stroke={on ? color.white : color.ink} />
        {count > 0 ? (
          <View
            style={{
              position: "absolute",
              top: 2,
              right: 2,
              minWidth: 20,
              height: 20,
              paddingHorizontal: 4,
              borderRadius: 9999,
              borderWidth: 2,
              borderColor: color.white,
              backgroundColor: t.id === "alerts" ? color.bad : color.amber,
              alignItems: "center",
              justifyContent: "center",
            }}
          >
            <T size={10} weight="700" c={t.id === "alerts" ? color.white : color.ink}>
              {count > 99 ? "99+" : String(count)}
            </T>
          </View>
        ) : null}
      </Pressable>
    );
  };
  return (
    <View
      accessibilityRole="tablist"
      style={{
        position: "absolute",
        left: 20,
        right: 20,
        bottom: Math.max(insets.bottom, 12) + 10,
        height: 68,
        borderRadius: 34,
        backgroundColor: color.dock,
        borderWidth: 1,
        borderColor: color.line,
        flexDirection: "row",
        alignItems: "center",
        justifyContent: "space-around",
        paddingHorizontal: 8,
        shadowColor: color.shadow,
        shadowOpacity: 0.12,
        shadowRadius: 20,
        shadowOffset: { width: 0, height: 14 },
        elevation: 10,
      }}
    >
      {tab(TABS[0])}
      {tab(TABS[1])}
      <Pressable accessibilityRole="button" accessibilityLabel="Ask your shop" onPress={() => router.navigate("/assistant")}>
        <Orb size={52} ring={4} />
      </Pressable>
      {tab(TABS[2])}
      {tab(TABS[3])}
    </View>
  );
}
