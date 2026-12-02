import { useState } from "react";
import { Alert, Linking, View } from "react-native";
import { useLocalSearchParams } from "expo-router";
import { API_URL, api, messageOf } from "@/api/client";
import type { OrderDetail } from "@/api/types";
import { Btn, ErrorCard, Header, Loading, OfflineBanner, Pill, Screen, T, Tile, s } from "@/components/ui";
import { age, clock, initials, taka } from "@/lib/format";
import { useLoad } from "@/lib/useLoad";
import { channelOf, color } from "@/theme/tokens";

const STEPS = ["Placed", "Confirmed", "Shipped", "Delivered"];
const STEP_OF: Record<string, number> = { PENDING: 0, CONFIRMED: 1, PROCESSING: 1, READY_TO_SHIP: 1, SHIPPED: 2, DELIVERED: 3 };
const STATUS_TEXT: Record<string, string> = {
  PENDING: "Waiting for you to confirm",
  CONFIRMED: "Confirmed · book the courier on the web",
  PROCESSING: "Being packed",
  READY_TO_SHIP: "Ready to ship",
  SHIPPED: "With the courier",
  DELIVERED: "Delivered",
  CANCELLED: "Cancelled",
  RETURN_REQUESTED: "Return requested",
  RETURNED: "Returned",
  REFUNDED: "Refunded",
};

export default function OrderDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const detail = useLoad(() => api.get<OrderDetail>(`/api/v1/orders/${encodeURIComponent(String(id))}`), [id]);
  const [busy, setBusy] = useState<"confirm" | "cancel" | null>(null);

  const transition = async (status: "CONFIRMED" | "CANCELLED", reason: string) => {
    setBusy(status === "CONFIRMED" ? "confirm" : "cancel");
    try {
      await api.post(`/api/v1/orders/${encodeURIComponent(String(id))}/transition`, { status, reason });
      await detail.reload();
    } catch (err) {
      Alert.alert(status === "CONFIRMED" ? "Couldn't confirm" : "Couldn't cancel", messageOf(err));
    } finally {
      setBusy(null);
    }
  };

  const askCancel = () =>
    Alert.alert("Cancel this order?", "Reserved stock goes back on sale. The customer isn't messaged automatically.", [
      { text: "Keep order", style: "cancel" },
      { text: "Customer cancelled", onPress: () => transition("CANCELLED", "Customer cancelled (owner app)") },
      { text: "Can't fulfil", style: "destructive", onPress: () => transition("CANCELLED", "Shop can't fulfil (owner app)") },
    ]);

  const d = detail.data;
  const o = d?.order;
  const ch = channelOf(o?.source);
  const step = o ? STEP_OF[o.status] ?? -1 : -1;
  const closed = o ? !(o.status in STEP_OF) : false;
  const paid = o?.payment_status === "PAID";
  const addr = o?.shipping_address_snapshot;
  const pending = o?.status === "PENDING";

  return (
    <Screen
      dock={false}
      onRefresh={detail.reload}
      refreshing={detail.refreshing}
      footer={
        pending ? (
          <View style={[s.row, { gap: 10, paddingHorizontal: 16, paddingTop: 10, paddingBottom: 28, backgroundColor: color.bg, borderTopWidth: 1, borderTopColor: color.line }]}>
            <Btn kind="ghost" onPress={askCancel} busy={busy === "cancel"} disabled={!!busy} style={{ flex: 1 }} height={52}>
              Cancel order
            </Btn>
            <Btn onPress={() => transition("CONFIRMED", "Confirmed in the owner app")} busy={busy === "confirm"} disabled={!!busy} icon="check" style={{ flex: 1.4 }} height={52}>
              Confirm order
            </Btn>
          </View>
        ) : null
      }
    >
      {detail.offline ? <OfflineBanner since={detail.at} onRetry={detail.reload} /> : null}
      <Header title={o?.order_number ?? "Order"} sub={o ? `Placed ${clock(o.created_at)} via ${ch.label}` : undefined} />
      {detail.loading ? <Loading /> : null}
      {!d && detail.error && !detail.offline ? <ErrorCard message={detail.error} onRetry={detail.reload} /> : null}
      {o ? (
        <>
          <Tile tone={closed ? "rose" : pending ? "lime" : "mint"} radius={28} style={{ gap: 12 }}>
            <View style={s.between}>
              <T size={16} weight="600">
                {STATUS_TEXT[o.status] ?? o.status}
              </T>
              <Pill>{age(o.created_at)}</Pill>
            </View>
            {!closed ? (
              <View style={[s.row, { gap: 6 }]}>
                {STEPS.map((label, i) => (
                  <View key={label} style={{ flex: 1, gap: 4 }}>
                    <View style={{ height: 6, borderRadius: 9999, backgroundColor: i <= step ? color.action : color.whiteGlass }} />
                    <T size={11} weight={i === step + 1 ? "600" : "500"} c={i <= step ? color.ink : color.t2}>
                      {i === 1 && step < 1 ? "Confirm" : label}
                    </T>
                  </View>
                ))}
              </View>
            ) : null}
          </Tile>

          <Tile style={[s.row, { gap: 12 }]}>
            <View style={{ width: 44, height: 44, borderRadius: 9999, backgroundColor: color.peach, alignItems: "center", justifyContent: "center" }}>
              <T size={14} weight="600" c={color.peachInk}>
                {initials(o.customer_name)}
              </T>
            </View>
            <View style={{ flex: 1, gap: 2 }}>
              <T size={15} weight="600">
                {o.customer_name || "Customer"}
              </T>
              <T size={12} c={color.t2}>
                {[addr?.address_line_1, addr?.area, addr?.district].filter(Boolean).join(", ") || "No address on file"}
              </T>
            </View>
            <View style={{ width: 36, height: 36, borderRadius: 12, backgroundColor: ch.color, alignItems: "center", justifyContent: "center" }}>
              <T size={12} weight="600" c={color.white}>
                {ch.mark}
              </T>
            </View>
          </Tile>

          <View style={s.grid2}>
            <Tile tone={paid ? "mint" : "peach"} style={{ flex: 1, gap: 2 }}>
              <T size={12} weight="500" c={paid ? color.mintInk : color.peachInk}>
                {paid ? "Paid" : o.payment_method === "COD" ? "Collect on delivery" : "Payment"}
              </T>
              <T size={20} weight="600">
                {taka(o.grand_total)}
              </T>
              <T size={12} c={paid ? color.mintInk : color.peachInk}>
                {o.payment_method} · {o.payment_status.toLowerCase()}
              </T>
            </Tile>
            <Tile tone="sky" style={{ flex: 1, gap: 2 }}>
              <T size={12} weight="500" c={color.skyInk}>
                Delivery
              </T>
              <T size={20} weight="600">
                {taka(o.shipping_total)}
              </T>
              <T size={12} c={color.skyInk} lines={1}>
                {d.shipments[0]?.courier ? `${d.shipments[0].courier} · ${d.shipments[0].status.toLowerCase()}` : addr?.district ?? "Not booked yet"}
              </T>
            </Tile>
          </View>

          <Tile style={{ gap: 10 }}>
            {(o.items ?? []).map((it) => (
              <View key={it.id} style={[s.row, { gap: 12 }]}>
                <View style={{ width: 40, height: 40, borderRadius: 12, backgroundColor: color.lilacSoft, alignItems: "center", justifyContent: "center" }}>
                  <T size={12} weight="600" c={color.lilacInk}>
                    {initials(it.product_name_snapshot)}
                  </T>
                </View>
                <View style={{ flex: 1 }}>
                  <T size={14} weight="500" lines={1}>
                    {it.product_name_snapshot}
                  </T>
                  <T size={12} c={color.t2}>
                    {taka(it.unit_price)} each × {it.quantity}
                  </T>
                </View>
                <T size={14} weight="600">
                  {taka(it.line_total)}
                </T>
              </View>
            ))}
            <View style={{ height: 1, backgroundColor: color.line }} />
            <View style={s.between}>
              <T size={13} c={color.t2}>
                Items {taka(o.subtotal)}
                {o.discount_total ? ` − ${taka(o.discount_total)}` : ""} + delivery {taka(o.shipping_total)}
              </T>
              <T size={16} weight="600">
                {taka(o.grand_total)}
              </T>
            </View>
          </Tile>

          {o.status === "CONFIRMED" || o.status === "READY_TO_SHIP" ? (
            <Tile tone="soft" onPress={() => Linking.openURL(`${API_URL}/orders`)} label="Book the courier on the web" style={[s.row, { gap: 10 }]}>
              <T size={13} c={color.t2} style={{ flex: 1 }}>
                Courier booking is done on the web for now.
              </T>
              <Pill bg={color.card} fg={color.ink}>
                Web only
              </Pill>
            </Tile>
          ) : null}
        </>
      ) : null}
    </Screen>
  );
}
