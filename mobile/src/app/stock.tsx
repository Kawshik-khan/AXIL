import { View } from "react-native";
import { router } from "expo-router";
import { api } from "@/api/client";
import type { LowStockData, LowStockItem } from "@/api/types";
import { Orb } from "@/components/Orb";
import { Bar, Empty, ErrorCard, Header, Loading, OfflineBanner, Pill, Screen, T, Tile, s } from "@/components/ui";
import { useLoad } from "@/lib/useLoad";
import { color } from "@/theme/tokens";

const days = (it: LowStockItem) => it.days_of_stock_left;
const urgent = (it: LowStockItem) => it.sold_out || (days(it) !== null && days(it)! <= 3);
const cover = (it: LowStockItem) => (it.sold_out ? "sold out" : days(it) === null ? "no recent sales" : `~${Math.max(1, Math.round(days(it)!))} days`);
/** How much of a two-week cover is left. */
const coverPct = (it: LowStockItem) => (it.sold_out ? 0 : days(it) === null ? 100 : (days(it)! / 14) * 100);

function ItemTile({ it, wide }: { it: LowStockItem; wide: boolean }) {
  const red = urgent(it);
  const fg = red ? color.roseInk : color.peachInk;
  return (
    <Tile tone={red ? "rose" : "peach"} style={{ width: wide ? "100%" : undefined, flex: wide ? undefined : 1, minHeight: wide ? 112 : 146, gap: 4 }}>
      <Pill bg={color.whiteStrong} fg={fg}>
        {red ? "This week" : "Within 2 weeks"}
      </Pill>
      <T size={14} weight="600" lines={2} style={{ marginTop: 2 }}>
        {it.product}
      </T>
      <T size={11} c={fg} lines={1}>
        {it.sku} · {it.average_daily_sales} a day
      </T>
      <View style={[s.row, { gap: 6, marginTop: "auto", alignItems: "baseline" }]}>
        <T size={26} weight="500" style={{ lineHeight: 30 }}>
          {String(Math.max(0, it.available))}
        </T>
        <T size={12} weight="600" c={fg}>
          left · {cover(it)}
        </T>
      </View>
      <Bar pct={coverPct(it)} fg={fg} />
    </Tile>
  );
}

export default function Stock() {
  const stock = useLoad(() => api.get<LowStockData>("/api/v1/mobile/low-stock?limit=30"));
  const d = stock.data;
  const items = d?.items ?? [];
  const [first, ...rest] = items;
  const urgentCount = items.filter(urgent).length;
  const pairs: LowStockItem[][] = [];
  for (let i = 0; i < rest.length; i += 2) pairs.push(rest.slice(i, i + 2));

  return (
    <Screen dock="none" onRefresh={stock.reload} refreshing={stock.refreshing}>
      {stock.offline ? <OfflineBanner since={stock.at} onRetry={stock.reload} /> : null}
      <Header title="Low stock" sub={d ? `${d.low_stock_items} items at or under their reorder point` : undefined} />
      {stock.loading ? <Loading /> : null}
      {!d && stock.error && !stock.offline ? <ErrorCard message={stock.error} onRetry={stock.reload} /> : null}
      {d && !items.length ? <Empty title="Nothing is running low" body="Items show here when they reach their reorder point." /> : null}
      {d && items.length ? (
        <View style={[s.row, { gap: 6, paddingHorizontal: 4 }]}>
          {urgentCount ? <Pill bg={color.rose} fg={color.roseInk}>{`${urgentCount} out within 3 days`}</Pill> : null}
          {items.length - urgentCount ? <Pill bg={color.peach} fg={color.peachInk}>{`${items.length - urgentCount} later`}</Pill> : null}
        </View>
      ) : null}

      {first ? (
        <Tile tone={urgent(first) ? "rose" : "peach"} radius={28} style={{ gap: 10, padding: 16 }}>
          <View style={[s.between, { alignItems: "flex-start" }]}>
            <View style={{ flex: 1, gap: 2 }}>
              <T size={12} weight="600" c={color.roseInk}>
                Runs out first
              </T>
              <T size={18} weight="600">
                {first.product}
              </T>
              <T size={12} c={color.roseInk}>
                {first.sku} · sells {first.average_daily_sales} a day
              </T>
            </View>
            <View style={{ alignItems: "flex-end" }}>
              <T size={44} weight="500" style={{ lineHeight: 46 }}>
                {String(Math.max(0, first.available))}
              </T>
              <T size={12} weight="600" c={color.roseInk}>
                left
              </T>
            </View>
          </View>
          <Bar pct={coverPct(first)} fg={color.roseInk} h={10} />
          <View style={s.between}>
            <T size={11} weight="500" c={color.roseInk}>
              {cover(first)} left
            </T>
            <T size={11} weight="500" c={color.roseInk}>
              2-week line
            </T>
          </View>
        </Tile>
      ) : null}

      {pairs.map((p, i) => (
        <View key={i} style={s.grid2}>
          {p.map((it) => (
            <ItemTile key={it.variant_id} it={it} wide={p.length === 1} />
          ))}
        </View>
      ))}

      {first ? (
        <Tile tone="ink" radius={22} onPress={() => router.push({ pathname: "/assistant", params: { q: `How much ${first.product} should I reorder?` } })} label="Ask how much to reorder" style={[s.row, { gap: 12, paddingVertical: 10 }]}>
          <Orb size={28} ring={3} />
          <View style={{ flex: 1 }}>
            <T size={14} weight="600" c={color.white}>
              How much should I reorder?
            </T>
            <T size={12} c={color.whiteMuted}>
              Ask your shop · uses your sales pace
            </T>
          </View>
          <View style={{ height: 34, paddingHorizontal: 12, borderRadius: 9999, backgroundColor: color.lime, justifyContent: "center" }}>
            <T size={12} weight="600">
              Ask
            </T>
          </View>
        </Tile>
      ) : null}
      {d && d.low_stock_items > items.length ? (
        <T size={12} c={color.t2} style={{ textAlign: "center" }}>
          {`Showing the ${items.length} running out soonest of ${d.low_stock_items}.`}
        </T>
      ) : null}
      <T size={12} c={color.t2} style={{ textAlign: "center" }}>
        Stock counts and restocks are changed on the web.
      </T>
    </Screen>
  );
}
