import { useState } from "react";
import { Alert, Linking, View } from "react-native";
import { router } from "expo-router";
import { API_URL, api, messageOf } from "@/api/client";
import type { NeedsYouItem } from "@/api/types";
import { Icon } from "@/components/Icon";
import { Orb } from "@/components/Orb";
import { StepUpSheet } from "@/components/StepUpSheet";
import { Btn, Empty, ErrorCard, Header, Loading, OfflineBanner, Pill, Screen, T, Tile, s } from "@/components/ui";
import { age, clock } from "@/lib/format";
import { openNeedsYou } from "@/lib/navigate";
import { useLoad } from "@/lib/useLoad";
import { color } from "@/theme/tokens";

function expiresIn(iso: string | null) {
  if (!iso) return "";
  const h = Math.round((Date.parse(iso) - Date.now()) / 3_600_000);
  return h >= 1 ? `expires in ${h} h` : "expires soon";
}

export default function NeedsYou() {
  const list = useLoad(() => api.get<{ total: number; items: NeedsYouItem[] }>("/api/v1/mobile/needs-you?limit=50"));
  const [approving, setApproving] = useState<NeedsYouItem | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const items = list.data?.items ?? [];
  const approvals = items.filter((i) => i.type === "ai_approval");
  const handoffs = items.filter((i) => i.type === "handoff");
  const payments = items.filter((i) => i.type === "payment_exception");

  const reject = (it: NeedsYouItem) => {
    const go = async (reason: string) => {
      setBusyId(it.id);
      try {
        await api.post(`/api/v1/ai/approvals/${encodeURIComponent(it.id)}`, { action: "REJECT", reason });
        setNotice("Rejected · the agent was told why");
        list.reload();
      } catch (err) {
        Alert.alert("Couldn't reject", messageOf(err));
      } finally {
        setBusyId(null);
      }
    };
    Alert.alert("Reject this action?", "Pick a reason. The agent keeps it.", [
      { text: "Back", style: "cancel" },
      { text: "Not the right time", onPress: () => go("Not the right time (owner app)") },
      { text: "I disagree", style: "destructive", onPress: () => go("Owner disagrees with the suggestion (owner app)") },
    ]);
  };

  return (
    <Screen dock="none" onRefresh={list.reload} refreshing={list.refreshing}>
      {list.offline ? <OfflineBanner since={list.at} onRetry={list.reload} /> : null}
      <Header title="Needs you" sub="Most urgent first" right={list.data ? <Pill bg={color.lime}>{`${list.data.total} open`}</Pill> : null} />
      {list.loading ? <Loading /> : null}
      {!list.data && list.error && !list.offline ? <ErrorCard message={list.error} onRetry={list.reload} /> : null}
      {list.data && !items.length ? <Empty title="All clear" body="Chats handed to a person, AI actions to approve and payment problems show up here." /> : null}

      {notice ? (
        <View accessibilityRole="alert" style={[s.row, { height: 52, borderRadius: 22, backgroundColor: color.action, paddingLeft: 16, paddingRight: 8, gap: 10 }]}>
          <T size={13} c={color.white} style={{ flex: 1 }}>
            {notice}
          </T>
          <Btn kind="lime" height={36} onPress={() => setNotice(null)}>
            OK
          </Btn>
        </View>
      ) : null}

      {approvals.map((it) => {
        const can = it.allowed_actions.includes("approve");
        return (
          <Tile key={it.id} tone="lilac" radius={28} style={{ gap: 10, padding: 16 }}>
            <View style={[s.row, { gap: 8 }]}>
              <View style={[s.row, { gap: 5, backgroundColor: color.whiteGlass, paddingHorizontal: 9, paddingVertical: 3, borderRadius: 9999 }]}>
                <Orb size={11} ring={0} />
                <T size={12} weight="600" c={color.lilacInk}>
                  AI agent
                </T>
              </View>
              <T size={12} weight="500" c={color.lilacText} style={{ marginLeft: "auto" }}>
                {expiresIn(it.due_at)}
              </T>
            </View>
            <T size={17} weight="600">
              {it.title}
            </T>
            <T size={13} c={color.lilacText}>
              {it.detail.charAt(0).toUpperCase() + it.detail.slice(1)}
            </T>
            {can ? (
              <View style={[s.row, { gap: 10 }]}>
                <Btn kind="glass" onPress={() => reject(it)} busy={busyId === it.id} style={{ flex: 1 }}>
                  Reject
                </Btn>
                <Btn onPress={() => setApproving(it)} icon="shield" style={{ flex: 1 }}>
                  Approve
                </Btn>
              </View>
            ) : (
              <T size={12} c={color.lilacText}>
                Your role can see this but not decide it.
              </T>
            )}
          </Tile>
        );
      })}

      {[...handoffs, ...payments].length ? (
        <View style={[s.grid2, { flexWrap: "wrap" }]}>
          {handoffs.map((it) => (
            <Tile key={it.id} tone="peach" style={{ flexBasis: "47%", flexGrow: 1, gap: 6 }}>
              <Pill bg={color.whiteStrong} fg={color.peachInk}>
                {it.due_at ? `Reply by ${clock(it.due_at)}` : `${age(it.created_at)} ago`}
              </Pill>
              <T size={15} weight="600">
                {it.title}
              </T>
              <T size={12} c={color.peachInk}>
                {it.detail.charAt(0).toUpperCase() + it.detail.slice(1)}
              </T>
              <Btn onPress={() => openNeedsYou(it)} height={40} style={{ marginTop: "auto" }}>
                Open chat
              </Btn>
            </Tile>
          ))}
          {payments.map((it) => (
            <Tile key={it.id} tone="rose" style={{ flexBasis: "47%", flexGrow: 1, gap: 6 }}>
              <Pill bg={color.whiteStrong} fg={color.roseInk}>
                {it.detail}
              </Pill>
              <T size={15} weight="600">
                {it.title}
              </T>
              <T size={12} c={color.roseInk}>
                Payment problems are resolved on the web.
              </T>
              <Btn kind="glass" onPress={() => router.push({ pathname: "/orders/[id]", params: { id: it.deep_link.id } })} height={36} style={{ marginTop: "auto" }}>
                See order
              </Btn>
            </Tile>
          ))}
        </View>
      ) : null}

      <Tile onPress={() => router.navigate("/orders")} label="Pending orders" style={[s.row, { gap: 12, paddingVertical: 10 }]}>
        <View style={{ width: 40, height: 40, borderRadius: 14, backgroundColor: color.warnBg, alignItems: "center", justifyContent: "center" }}>
          <Icon name="orders" size={18} stroke={color.warn} />
        </View>
        <View style={{ flex: 1 }}>
          <T size={14} weight="600">
            Pending orders
          </T>
          <T size={12} c={color.t2}>
            Confirm the oldest first
          </T>
        </View>
        <Icon name="chevronRight" size={18} stroke={color.t2} width={2} />
      </Tile>

      <Tile tone="soft" onPress={() => Linking.openURL(`${API_URL}/orders`)} label="Refunds are done on the web" style={[s.row, { gap: 12, paddingVertical: 10 }]}>
        <View style={{ width: 40, height: 40, borderRadius: 14, backgroundColor: color.card, borderWidth: 1, borderColor: color.line, alignItems: "center", justifyContent: "center" }}>
          <Icon name="monitor" size={18} stroke={color.t2} />
        </View>
        <View style={{ flex: 1 }}>
          <T size={14} weight="500">
            Refunds, prices and campaigns
          </T>
          <T size={12} c={color.t2}>
            Done on the web
          </T>
        </View>
        <Pill bg={color.card}>Web only</Pill>
      </Tile>

      <StepUpSheet
        visible={!!approving}
        action="APPROVE_AI_ACTION"
        title={approving?.title ?? ""}
        summary={approving ? approving.detail : ""}
        doneText="The action was approved and runs now."
        run={async (token) => {
          if (!approving) return;
          const r = await api.post<{ success?: boolean; reason?: string }>(`/api/v1/ai/approvals/${encodeURIComponent(approving.id)}`, { action: "APPROVE" }, token ? { "x-step-up-token": token } : {});
          if (r && r.success === false) throw new Error(r.reason || "This approval is no longer valid.");
        }}
        onClose={(done) => {
          setApproving(null);
          if (done) list.reload();
        }}
      />
    </Screen>
  );
}
