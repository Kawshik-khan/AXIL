import { useEffect } from "react";
import { Pressable, View, useWindowDimensions } from "react-native";
import { router } from "expo-router";
import { api } from "@/api/client";
import type { HomeData, Section } from "@/api/types";
import { useSession } from "@/auth/session";
import { setBadges } from "@/components/Dock";
import { Icon } from "@/components/Icon";
import { Orb } from "@/components/Orb";
import { Sparkline } from "@/components/Sparkline";
import { ErrorCard, Loading, OfflineBanner, Pill, Screen, T, Tile, s } from "@/components/ui";
import { age, greeting, initials, pct, taka } from "@/lib/format";
import { needsYouDot, openNeedsYou } from "@/lib/navigate";
import { useLoad } from "@/lib/useLoad";
import { color } from "@/theme/tokens";

const why = (sec: Section<object>) => (sec.available ? "" : sec.reason === "permission" ? "Not in your role" : "Couldn't load");

function Header({ data }: { data: HomeData | null }) {
  const { profile } = useSession();
  const unread = data?.unread_alerts ?? 0;
  return (
    <View style={[s.row, { gap: 10, paddingHorizontal: 4 }]}>
      <Pressable accessibilityRole="button" accessibilityLabel="Account and settings" onPress={() => router.push("/more")} style={{ width: 44, height: 44, borderRadius: 9999, backgroundColor: color.action, alignItems: "center", justifyContent: "center" }}>
        <T size={14} weight="600" c={color.lime}>
          {initials(profile?.user.name)}
        </T>
      </Pressable>
      <View style={{ flex: 1, minWidth: 0 }}>
        <T size={12} c={color.t2}>
          {greeting()}, {profile?.user.name.split(" ")[0] ?? ""}
        </T>
        <T size={16} weight="600" lines={1}>
          {data?.shop.name ?? profile?.tenant.name ?? ""}
        </T>
      </View>
      <Pressable accessibilityRole="button" accessibilityLabel={`Alerts, ${unread} new`} onPress={() => router.push("/alerts")} style={[s.row, { height: 44, paddingLeft: 10, paddingRight: 12, gap: 6, borderRadius: 9999, backgroundColor: color.card, borderWidth: 1, borderColor: color.line }]}>
        <Icon name="bell" size={18} />
        {unread > 0 ? (
          <View style={{ minWidth: 20, height: 20, paddingHorizontal: 5, borderRadius: 9999, backgroundColor: color.bad, alignItems: "center", justifyContent: "center" }}>
            <T size={11} weight="600" c={color.white}>
              {unread > 99 ? "99+" : String(unread)}
            </T>
          </View>
        ) : null}
      </Pressable>
    </View>
  );
}

function SalesHero({ data, width }: { data: HomeData; width: number }) {
  const sales = data.sales;
  if (!sales.available) {
    return (
      <Tile tone="lilac" radius={28} style={{ gap: 4 }}>
        <T size={13} weight="500" c={color.lilacText}>
          Today's sales
        </T>
        <T size={15} c={color.lilacText}>
          {why(sales)}
        </T>
      </Tile>
    );
  }
  const empty = sales.orders === 0 && sales.revenue_bdt === 0;
  const change = sales.revenue_change.change_pct;
  const avg = sales.orders ? sales.revenue_bdt / sales.orders : 0;
  return (
    <Tile tone="lilac" radius={28} onPress={() => router.push("/reports")} label={`Today's sales ${taka(sales.revenue_bdt)}. Open reports`} style={{ gap: 2, paddingHorizontal: 18 }}>
      <View style={s.between}>
        <T size={13} weight="500" c={color.lilacText}>
          Today's sales
        </T>
        {!empty && change !== null ? (
          <View style={[s.row, { gap: 4, backgroundColor: change >= 0 ? color.lime : color.card, paddingHorizontal: 10, paddingVertical: 4, borderRadius: 9999 }]}>
            <Icon name={change >= 0 ? "arrowUpRight" : "arrowDownRight"} size={12} width={2.6} />
            <T size={12} weight="600">
              {pct(change)} vs yesterday
            </T>
          </View>
        ) : null}
      </View>
      <T size={40} weight="500" style={{ lineHeight: 46, letterSpacing: -1 }}>
        {taka(sales.revenue_bdt)}
      </T>
      {empty ? (
        <T size={13} c={color.lilacText} style={{ marginTop: 4 }}>
          No orders yet today. They'll show here as soon as they come in from Facebook, WhatsApp or your website.
        </T>
      ) : (
        <>
          {sales.hourly_revenue_bdt ? <Sparkline values={sales.hourly_revenue_bdt} width={width - 36} /> : null}
          <View style={[s.row, { gap: 6, marginTop: 4 }]}>
            <Pill>{`${sales.orders} orders`}</Pill>
            <Pill>{`Avg ${taka(avg)}`}</Pill>
            <T size={12} c={color.lilacText} style={{ marginLeft: "auto" }}>
              {age(data.generated_at)} ago
            </T>
          </View>
        </>
      )}
    </Tile>
  );
}

export default function Home() {
  const { width } = useWindowDimensions();
  const home = useLoad(() => api.get<HomeData>("/api/v1/mobile/home"));
  const d = home.data;

  useEffect(() => {
    if (!d) return;
    // The Inbox badge comes from the inbox's own NEEDS_PERSON count (inbox screen), so the two never disagree
    setBadges({ alerts: d.unread_alerts ?? 0 });
  }, [d]);

  const inner = width - 32;
  const half = (inner - 10) / 2;

  return (
    <Screen dock="home" onRefresh={home.reload} refreshing={home.refreshing}>
      {home.offline ? <OfflineBanner since={home.at} onRetry={home.reload} /> : null}
      <Header data={d} />
      {home.loading ? <Loading /> : null}
      {!d && !home.loading && home.error && !home.offline ? <ErrorCard message={home.error} onRetry={home.reload} /> : null}
      {d ? (
        <>
          <SalesHero data={d} width={inner} />

          <View style={s.grid2}>
            {/* Needs you: lime, two rows tall */}
            <Tile tone="lime" radius={28} style={{ width: half, gap: 6 }} onPress={() => router.push("/needs-you")} label="Needs you">
              <View style={[s.between, { alignItems: "flex-start" }]}>
                <View>
                  <T size={13} weight="600" c={color.limeInk}>
                    Needs you
                  </T>
                  <T size={36} weight="500" style={{ lineHeight: 40 }}>
                    {d.needs_you.available ? String(d.needs_you.total) : "–"}
                  </T>
                </View>
                <View style={{ width: 34, height: 34, borderRadius: 9999, backgroundColor: color.action, alignItems: "center", justifyContent: "center" }}>
                  <Icon name="arrowUpRight" size={16} stroke={color.lime} width={2.2} />
                </View>
              </View>
              <View style={{ gap: 5, marginTop: "auto" }}>
                {d.needs_you.available ? (
                  d.needs_you.items.length ? (
                    d.needs_you.items.map((it) => (
                      <Pressable key={it.id} accessibilityRole="button" accessibilityLabel={it.title} onPress={() => openNeedsYou(it)} style={[s.row, { gap: 7, backgroundColor: color.whiteGlass, paddingVertical: 7, paddingHorizontal: 8, borderRadius: 12 }]}>
                        <View style={{ width: 8, height: 8, borderRadius: 3, backgroundColor: needsYouDot(it.type) }} />
                        <T size={12} lines={1} style={{ flex: 1 }}>
                          {it.title}
                        </T>
                      </Pressable>
                    ))
                  ) : (
                    <T size={12} c={color.limeInk}>
                      All clear. Nothing is waiting on you.
                    </T>
                  )
                ) : (
                  <T size={12} c={color.limeInk}>
                    {why(d.needs_you)}
                  </T>
                )}
                {d.needs_you.available && d.needs_you.total > d.needs_you.items.length ? (
                  <T size={11} weight="500" c={color.limeInk} style={{ paddingLeft: 2 }}>
                    + {d.needs_you.total - d.needs_you.items.length} more
                  </T>
                ) : null}
              </View>
            </Tile>

            <View style={{ width: half, gap: 10 }}>
              <Tile onPress={() => router.push("/orders")} label="Pending orders" style={{ gap: 2, minHeight: 100, paddingVertical: 12 }}>
                <View style={s.between}>
                  <T size={12} c={color.t2}>
                    Pending orders
                  </T>
                  <Icon name="orders" size={16} stroke={color.t2} />
                </View>
                <T size={28} weight="500" style={{ lineHeight: 34 }}>
                  {d.pending_orders.available ? String(d.pending_orders.count) : "–"}
                </T>
                {!d.pending_orders.available ? (
                  <T size={11} c={color.t2}>
                    {why(d.pending_orders)}
                  </T>
                ) : d.pending_orders.count ? (
                  <Pill bg={color.warnBg} fg={color.warn}>
                    Confirm them
                  </Pill>
                ) : null}
              </Tile>
              <Tile tone="peach" onPress={() => router.push("/reports")} label="Unpaid COD" style={{ gap: 2, minHeight: 100, paddingVertical: 12 }}>
                <View style={s.between}>
                  <T size={12} weight="500" c={color.peachInk}>
                    Unpaid COD
                  </T>
                  <Icon name="truck" size={16} stroke={color.peachInk} />
                </View>
                <T size={22} weight="500" style={{ lineHeight: 34 }}>
                  {d.unpaid_cod.available ? taka(d.unpaid_cod.unreconciled_cod_bdt) : "–"}
                </T>
                <T size={12} c={color.peachInk}>
                  {d.unpaid_cod.available ? "Still with couriers" : why(d.unpaid_cod)}
                </T>
              </Tile>
            </View>
          </View>

          <View style={s.grid2}>
            <Tile tone="mint" onPress={() => router.push("/stock")} label="Low stock" style={{ width: half, minHeight: 92, gap: 4, paddingVertical: 12 }}>
              <View style={[s.between, { alignItems: "baseline" }]}>
                <T size={12} weight="500" c={color.mintInk}>
                  Low stock
                </T>
                <T size={20} weight="500">
                  {d.low_stock.available ? String(d.low_stock.items) : "–"}
                </T>
              </View>
              <T size={12} weight="500" lines={1}>
                {!d.low_stock.available
                  ? why(d.low_stock)
                  : d.low_stock.soonest
                    ? `${d.low_stock.soonest.product}${d.low_stock.soonest.days_of_stock_left !== null ? ` · ~${Math.round(d.low_stock.soonest.days_of_stock_left)} days left` : ` · ${d.low_stock.soonest.available} left`}`
                    : "Everything is stocked"}
              </T>
              {d.low_stock.available && d.low_stock.items > 0 ? (
                <View style={[s.row, { gap: 4, marginTop: "auto" }]}>
                  {Array.from({ length: Math.min(4, d.low_stock.items) }).map((_, i) => (
                    <View key={i} style={{ flex: 1, height: 6, borderRadius: 9999, backgroundColor: d.low_stock.available && i < d.low_stock.sold_out ? color.bad : color.mintTrack }} />
                  ))}
                </View>
              ) : null}
            </Tile>
            <Tile tone="lilacSoft" onPress={() => router.push("/inbox")} label="Open chats" style={{ width: half, minHeight: 92, gap: 4, paddingVertical: 12 }}>
              <View style={[s.between, { alignItems: "baseline" }]}>
                <T size={12} weight="500" c={color.lilacInk}>
                  Open chats
                </T>
                <T size={20} weight="500">
                  {d.open_chats.available ? String(d.open_chats.open) : "–"}
                </T>
              </View>
              <T size={12} c={color.lilacInk} style={{ marginTop: "auto" }}>
                {!d.open_chats.available
                  ? why(d.open_chats)
                  : d.open_chats.waiting_for_review
                    ? `${d.open_chats.waiting_for_review} waiting on you${d.open_chats.oldest_waiting_minutes ? ` · ${Math.round(d.open_chats.oldest_waiting_minutes)} min` : ""}`
                    : "Nothing waiting on you"}
              </T>
            </Tile>
          </View>

          <Tile tone="ink" onPress={() => router.push({ pathname: "/assistant", params: { q: "What sold best today?" } })} label="Ask your shop what sold best today" style={[s.row, { gap: 12, paddingVertical: 12 }]}>
            <View style={{ width: 52, height: 52, borderRadius: 16, backgroundColor: color.lilac, alignItems: "center", justifyContent: "center" }}>
              <Orb size={26} ring={0} />
            </View>
            <View style={{ flex: 1, gap: 2 }}>
              <T size={12} weight="600" c={color.lime}>
                Ask your shop
              </T>
              <T size={15} weight="600" c={color.white}>
                What sold best today?
              </T>
              <T size={12} c={color.whiteMuted} lines={1}>
                Bangla or English · read-only answers
              </T>
            </View>
            <View style={{ height: 36, paddingHorizontal: 12, borderRadius: 9999, backgroundColor: color.whiteFaint, justifyContent: "center" }}>
              <T size={12} weight="500" c={color.white}>
                Ask
              </T>
            </View>
          </Tile>
        </>
      ) : null}
    </Screen>
  );
}
