import { useEffect, useState } from "react";
import { Alert, Pressable, View } from "react-native";
import { api, messageOf } from "@/api/client";
import type { AlertItem } from "@/api/types";
import { setBadges } from "@/components/Dock";
import { Icon, type IconName } from "@/components/Icon";
import { Btn, Empty, ErrorCard, Header, Loading, OfflineBanner, Screen, T, s } from "@/components/ui";
import { when } from "@/lib/format";
import { openAlertRoute } from "@/lib/navigate";
import { useLoad } from "@/lib/useLoad";
import { color, tint, type Tint } from "@/theme/tokens";

type Cat = "orders" | "payments" | "chats" | "stock" | "reports";
const CAT_OF: Record<string, Cat> = {
  new_order_high_value: "orders",
  failed_deliveries: "orders",
  payment_failed: "payments",
  cod_weekly: "payments",
  chat_escalated: "chats",
  low_stock: "stock",
  daily_summary: "reports",
};
const CATS: Record<Cat, { label: string; tone: Tint; icon: IconName }> = {
  orders: { label: "Orders", tone: "sky", icon: "orders" },
  payments: { label: "Payments", tone: "rose", icon: "card" },
  chats: { label: "Chats", tone: "peach", icon: "inbox" },
  stock: { label: "Stock", tone: "mint", icon: "box" },
  reports: { label: "Reports", tone: "lilacSoft", icon: "chart" },
};
const catOf = (a: AlertItem): Cat => CAT_OF[a.alert_key] ?? "reports";

function isToday(iso: string) {
  const d = new Date(iso);
  const n = new Date();
  return d.toDateString() === n.toDateString();
}

export default function Alerts() {
  const [filter, setFilter] = useState<"all" | Cat>("all");
  const [marking, setMarking] = useState(false);
  const list = useLoad(() => api.get<{ alerts: AlertItem[]; unread_count: number; next_cursor: string | null }>("/api/v1/notifications/alerts?limit=50"));
  const alerts = list.data?.alerts ?? [];
  const unread = list.data?.unread_count ?? 0;

  useEffect(() => {
    if (list.data) setBadges({ alerts: unread });
  }, [list.data, unread]);

  const markAll = async () => {
    if (!alerts.length) return;
    setMarking(true);
    try {
      const r = await api.post<{ unread_count: number }>("/api/v1/notifications/alerts/read", { up_to: alerts[0].created_at });
      list.setData((d) => (d ? { ...d, unread_count: r.unread_count, alerts: d.alerts.map((a) => (a.created_at <= alerts[0].created_at ? { ...a, read: true } : a)) } : d));
    } catch (err) {
      Alert.alert("Couldn't mark them read", messageOf(err));
    } finally {
      setMarking(false);
    }
  };

  const shown = alerts.filter((a) => filter === "all" || catOf(a) === filter);
  const groups = [
    { title: "Today", rows: shown.filter((a) => isToday(a.created_at)) },
    { title: "Earlier", rows: shown.filter((a) => !isToday(a.created_at)) },
  ].filter((g) => g.rows.length);
  const countOf = (c: Cat) => alerts.filter((a) => catOf(a) === c && isToday(a.created_at)).length;

  const smallTile = (c: Cat) => {
    const on = filter === c;
    const t = tint[CATS[c].tone];
    return (
      <Pressable key={c} accessibilityRole="tab" accessibilityState={{ selected: on }} onPress={() => setFilter(on ? "all" : c)} style={{ flex: 1, borderRadius: 18, backgroundColor: t.bg, paddingHorizontal: 12, justifyContent: "center", borderWidth: 2, borderColor: on ? color.action : "transparent" }}>
        <T size={12} weight="500" c={t.fg}>
          {CATS[c].label}
        </T>
        <T size={18} weight="500">
          {String(countOf(c))}
        </T>
      </Pressable>
    );
  };

  return (
    <Screen dock="alerts" onRefresh={list.reload} refreshing={list.refreshing}>
      {list.offline ? <OfflineBanner since={list.at} onRetry={list.reload} /> : null}
      <Header
        title="Alerts"
        back={false}
        big
        right={
          unread ? (
            <Btn kind="ghost" height={40} onPress={markAll} busy={marking}>
              Mark all read
            </Btn>
          ) : null
        }
      />
      <View accessibilityRole="tablist" style={[s.row, { gap: 8, alignItems: "stretch" }]}>
        <Pressable accessibilityRole="tab" accessibilityState={{ selected: filter === "all" }} onPress={() => setFilter("all")} style={{ flex: 1.1, minHeight: 124, borderRadius: 22, backgroundColor: color.lime, padding: 12, justifyContent: "space-between", borderWidth: 2, borderColor: filter === "all" ? color.action : "transparent" }}>
          <T size={12} weight="600" c={color.limeInk}>
            All
          </T>
          <T size={34} weight="500" style={{ lineHeight: 38 }}>
            {String(unread)}
          </T>
          <T size={11} weight="600" c={color.limeInk}>
            {unread ? "new" : "all caught up"}
          </T>
        </Pressable>
        <View style={{ flex: 2, gap: 8 }}>
          <View style={[s.row, { flex: 1, gap: 8, minHeight: 58 }]}>{(["orders", "payments"] as Cat[]).map(smallTile)}</View>
          <View style={[s.row, { flex: 1, gap: 8, minHeight: 58 }]}>{(["chats", "stock"] as Cat[]).map(smallTile)}</View>
        </View>
      </View>

      {list.loading ? <Loading /> : null}
      {!list.data && list.error && !list.offline ? <ErrorCard message={list.error} onRetry={list.reload} /> : null}
      {list.data && !shown.length ? <Empty title="No alerts" body="High-value orders, failed payments, chats handed to you and low stock show up here." /> : null}

      {groups.map((g) => (
        <View key={g.title} style={{ gap: 6, marginTop: 4 }}>
          <T size={12} weight="600" c={color.t2} style={{ marginHorizontal: 4, letterSpacing: 0.7 }}>
            {g.title.toUpperCase()}
          </T>
          {g.rows.map((a) => {
            const cat = CATS[catOf(a)];
            const t = tint[cat.tone];
            return (
              <Pressable
                key={a.id}
                accessibilityRole="button"
                accessibilityLabel={`${a.read ? "" : "New. "}${a.title}. ${a.text}`}
                onPress={() => openAlertRoute(a.route)}
                style={({ pressed }) => [s.row, { gap: 12, padding: 10, paddingHorizontal: 12, borderRadius: 20, backgroundColor: color.card, borderWidth: 1, borderColor: a.read ? color.line : t.fg, opacity: pressed ? 0.8 : 1 }]}
              >
                <View style={{ width: 40, height: 40, borderRadius: 14, backgroundColor: t.bg, alignItems: "center", justifyContent: "center" }}>
                  <Icon name={cat.icon} size={18} stroke={t.fg} />
                </View>
                <View style={{ flex: 1, minWidth: 0, gap: 2 }}>
                  <T size={14} weight={a.read ? "500" : "600"} lines={1}>
                    {a.title}
                  </T>
                  <T size={12} c={color.t2} lines={2}>
                    {a.text}
                  </T>
                </View>
                <View style={{ alignItems: "flex-end", gap: 6 }}>
                  <T size={11} c={color.t2}>
                    {when(a.created_at)}
                  </T>
                  {!a.read ? <View style={{ width: 8, height: 8, borderRadius: 9999, backgroundColor: color.bad }} /> : null}
                </View>
              </Pressable>
            );
          })}
        </View>
      ))}
    </Screen>
  );
}
