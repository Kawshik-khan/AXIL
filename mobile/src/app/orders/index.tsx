import { useState } from "react";
import { Pressable, TextInput, View } from "react-native";
import { router } from "expo-router";
import { api } from "@/api/client";
import type { OrderSummary } from "@/api/types";
import { Icon } from "@/components/Icon";
import { Empty, ErrorCard, Header, Loading, OfflineBanner, Pill, RoundButton, Screen, T, s } from "@/components/ui";
import { age, minutesSince, taka } from "@/lib/format";
import { useLoad } from "@/lib/useLoad";
import { channelOf, color } from "@/theme/tokens";

type Filter = "PENDING" | "SHIPPED" | "DELIVERED" | "RETURNED" | "ALL";

const FILTERS: Array<{ id: Exclude<Filter, "PENDING">; label: string; bg: string; fg: string; statuses: string[] }> = [
  { id: "SHIPPED", label: "Shipped", bg: color.sky, fg: color.skyInk, statuses: ["SHIPPED"] },
  { id: "DELIVERED", label: "Delivered", bg: color.mint, fg: color.mintInk, statuses: ["DELIVERED"] },
  { id: "RETURNED", label: "Returned", bg: color.rose, fg: color.roseInk, statuses: ["RETURN_REQUESTED", "RETURNED"] },
  { id: "ALL", label: "All", bg: color.card, fg: color.t2, statuses: [] },
];

const LATE_MIN = 120;
/** The server returns newest first, at most 100 a page; the screen says when more exist. */
const PAGE = 100;

function paid(o: OrderSummary) {
  return o.payment_status === "PAID";
}

function OrderRow({ o, late }: { o: OrderSummary; late: boolean }) {
  const ch = channelOf(o.source);
  const p = paid(o);
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${o.customer_name ?? "Customer"}, ${o.order_number}, ${taka(o.grand_total)}`}
      onPress={() => router.push({ pathname: "/orders/[id]", params: { id: o.id } })}
      style={({ pressed }) => [s.row, { gap: 12, padding: 10, paddingHorizontal: 12, backgroundColor: color.card, borderRadius: 20, borderWidth: 1, borderColor: late ? color.warnLine : color.line, opacity: pressed ? 0.8 : 1 }]}
    >
      <View accessibilityLabel={ch.label} style={{ width: 40, height: 40, borderRadius: 14, backgroundColor: ch.color, alignItems: "center", justifyContent: "center" }}>
        <T size={13} weight="600" c={color.white}>
          {ch.mark}
        </T>
      </View>
      <View style={{ flex: 1, minWidth: 0, gap: 2 }}>
        <View style={[s.row, { gap: 6 }]}>
          <T size={14} weight="600" lines={1} style={{ flexShrink: 1 }}>
            {o.customer_name ?? "Customer"}
          </T>
          <Pill bg={late ? color.warnBg : color.bg} fg={late ? color.warn : color.t2}>
            {age(o.created_at)}
          </Pill>
        </View>
        <T size={12} c={color.t2} lines={1}>
          {o.order_number}
          {o.district ? ` · ${o.district}` : ""}
        </T>
      </View>
      <View style={{ alignItems: "flex-end", gap: 4 }}>
        <T size={14} weight="600">
          {taka(o.grand_total)}
        </T>
        <Pill bg={p ? color.mint : color.peach} fg={p ? color.mintInk : color.peachInk}>
          {p ? `${o.payment_method === "COD" ? "" : o.payment_method.charAt(0) + o.payment_method.slice(1).toLowerCase() + " "}paid` : o.payment_method === "COD" ? "COD" : o.payment_method}
        </Pill>
      </View>
    </Pressable>
  );
}

export default function Orders() {
  const [filter, setFilter] = useState<Filter>("PENDING");
  const [searching, setSearching] = useState(false);
  const [query, setQuery] = useState("");
  const [submitted, setSubmitted] = useState("");

  const counts = useLoad(() => api.get<{ counts: Record<string, number>; total: number }>("/api/v1/orders/summary"));
  const list = useLoad(async () => {
    const statuses = filter === "PENDING" ? ["PENDING"] : FILTERS.find((f) => f.id === filter)!.statuses;
    const qs = (status?: string) => `/api/v1/orders?fields=summary&limit=${PAGE}${status ? `&status=${status}` : ""}${submitted ? `&search=${encodeURIComponent(submitted)}` : ""}`;
    const pages = await Promise.all((statuses.length ? statuses : [undefined]).map((st) => api.getWithMeta<OrderSummary[]>(qs(st))));
    const total = pages.reduce((n, p) => n + Number(p.meta?.total ?? p.data.length), 0);
    const rows = pages.flatMap((p) => p.data).sort((a, b) => (filter === "PENDING" ? a.created_at.localeCompare(b.created_at) : b.created_at.localeCompare(a.created_at)));
    return { rows, total };
  }, [filter, submitted]);

  const c = counts.data?.counts ?? {};
  const count = (f: (typeof FILTERS)[number]) => (f.id === "ALL" ? counts.data?.total ?? 0 : f.statuses.reduce((n, st) => n + (c[st] ?? 0), 0));
  const orders = list.data?.rows ?? [];
  const more = list.data ? list.data.total - orders.length : 0;
  const late = filter === "PENDING" ? orders.filter((o) => minutesSince(o.created_at) >= LATE_MIN) : [];
  const fresh = filter === "PENDING" ? orders.filter((o) => minutesSince(o.created_at) < LATE_MIN) : orders;
  const pendingOn = filter === "PENDING";

  return (
    <Screen
      dock="orders"
      onRefresh={() => {
        counts.reload();
        list.reload();
      }}
      refreshing={list.refreshing}
    >
      {list.offline ? <OfflineBanner since={list.at} onRetry={list.reload} /> : null}
      <Header
        title="Orders"
        back={false}
        big
        right={<RoundButton icon={searching ? "close" : "search"} label={searching ? "Close search" : "Search orders by number, name or phone"} onPress={() => (searching ? (setSearching(false), setQuery(""), setSubmitted("")) : setSearching(true))} />}
      />
      {searching ? (
        <View style={[s.row, { height: 48, gap: 8, paddingHorizontal: 14, borderRadius: 9999, backgroundColor: color.card, borderWidth: 1, borderColor: color.line2 }]}>
          <Icon name="search" size={18} stroke={color.t2} />
          <TextInput autoFocus accessibilityLabel="Search orders" value={query} onChangeText={setQuery} onSubmitEditing={() => setSubmitted(query.trim())} returnKeyType="search" placeholder="Order number, name or phone" placeholderTextColor={color.t2} style={{ flex: 1, fontSize: 15, color: color.ink }} />
        </View>
      ) : null}

      <View accessibilityRole="tablist" style={[s.row, { gap: 8, alignItems: "stretch" }]}>
        <Pressable
          accessibilityRole="tab"
          accessibilityState={{ selected: pendingOn }}
          onPress={() => setFilter("PENDING")}
          style={{ flex: 1.25, borderRadius: 22, backgroundColor: color.lime, padding: 12, justifyContent: "space-between", borderWidth: 2, borderColor: pendingOn ? color.action : "transparent", minHeight: 124 }}
        >
          <View style={s.between}>
            <T size={12} weight="600" c={color.limeInk}>
              Pending
            </T>
            <Icon name="clock" size={16} width={2} />
          </View>
          <T size={38} weight="500" style={{ lineHeight: 42 }}>
            {String(c.PENDING ?? 0)}
          </T>
          <Pill>{pendingOn && late.length ? `${late.length} older than 2 h` : "Confirm first"}</Pill>
        </Pressable>
        <View style={{ flex: 2, gap: 8 }}>
          {[FILTERS.slice(0, 2), FILTERS.slice(2)].map((row, i) => (
            <View key={i} style={[s.row, { gap: 8, flex: 1 }]}>
              {row.map((f) => {
                const on = filter === f.id;
                return (
                  <Pressable
                    key={f.id}
                    accessibilityRole="tab"
                    accessibilityState={{ selected: on }}
                    onPress={() => setFilter(f.id)}
                    style={{ flex: 1, borderRadius: 18, backgroundColor: f.bg, paddingHorizontal: 12, justifyContent: "center", borderWidth: on ? 2 : f.id === "ALL" ? 1 : 0, borderColor: on ? color.action : color.line2 }}
                  >
                    <T size={12} weight="500" c={f.fg}>
                      {f.label}
                    </T>
                    <T size={18} weight="500">
                      {String(count(f))}
                    </T>
                  </Pressable>
                );
              })}
            </View>
          ))}
        </View>
      </View>

      {list.loading ? <Loading /> : null}
      {list.error && !list.offline && !list.data ? <ErrorCard message={list.error} onRetry={list.reload} /> : null}
      {more > 0 ? (
        <View style={{ backgroundColor: color.warnBg, borderRadius: 16, padding: 10 }}>
          <T size={12} weight="500" c={color.warn}>
            {`Showing the newest ${orders.length} of ${list.data?.total}. ${pendingOn ? "Older pending orders are on the web, or search by number." : "Search to find older orders."}`}
          </T>
        </View>
      ) : null}
      {list.data && !orders.length ? <Empty title={submitted ? "No orders match" : "No orders here"} body={pendingOn ? "New orders from every channel show up here first." : undefined} /> : null}

      {late.length ? (
        <View style={{ gap: 6, marginTop: 4 }}>
          <View style={[s.row, { gap: 6, marginHorizontal: 4 }]}>
            <View style={{ width: 8, height: 8, borderRadius: 9999, backgroundColor: color.warn }} />
            <T size={12} weight="600" c={color.warn} style={{ letterSpacing: 0.7 }}>
              WAITING OVER 2 H · CONFIRM FIRST
            </T>
          </View>
          {late.map((o) => (
            <OrderRow key={o.id} o={o} late />
          ))}
        </View>
      ) : null}
      {fresh.length ? (
        <View style={{ gap: 6, marginTop: 4 }}>
          {pendingOn ? (
            <View style={[s.row, { gap: 6, marginHorizontal: 4 }]}>
              <View style={{ width: 8, height: 8, borderRadius: 9999, backgroundColor: color.t2 }} />
              <T size={12} weight="600" c={color.t2} style={{ letterSpacing: 0.7 }}>
                NEW
              </T>
            </View>
          ) : null}
          {fresh.map((o) => (
            <OrderRow key={o.id} o={o} late={false} />
          ))}
        </View>
      ) : null}
    </Screen>
  );
}
