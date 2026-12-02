import { useEffect, useState } from "react";
import { Pressable, View } from "react-native";
import { router } from "expo-router";
import { api } from "@/api/client";
import type { InboxConversation, InboxMeta, InboxQueue } from "@/api/types";
import { setBadges } from "@/components/Dock";
import { Empty, ErrorCard, Header, Loading, OfflineBanner, Pill, Screen, T, s } from "@/components/ui";
import { clock, initials, when } from "@/lib/format";
import { customerName } from "@/lib/inbox";
import { useLoad } from "@/lib/useLoad";
import { channelOf, color, tint, type Tint } from "@/theme/tokens";

const QUEUES: Array<{ id: InboxQueue; label: string; tone: Tint }> = [
  { id: "NEEDS_PERSON", label: "Waiting on you", tone: "peach" },
  { id: "AGENT", label: "✦ AI handling", tone: "lilacSoft" },
  { id: "TEAM", label: "With the team", tone: "sky" },
  { id: "DONE", label: "Done", tone: "mint" },
];

const MODE: Record<InboxMeta["agent_mode"], string> = { AUTONOMOUS: "AI replies", SHADOW: "AI drafts only", OFF: "AI off" };


function Row({ c, tone }: { c: InboxConversation; tone: Tint }) {
  const ch = channelOf(c.channel_type);
  const name = customerName(c);
  const waiting = c.queue === "NEEDS_PERSON";
  const m = c.last_message;
  const preview = m ? `${m.direction === "OUTBOUND" ? (m.is_ai ? "AI: " : "You: ") : ""}${m.text || "Attachment"}` : "";
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${name} on ${ch.label}. ${preview}`}
      onPress={() => router.push({ pathname: "/inbox/[id]", params: { id: c.id } })}
      style={({ pressed }) => [s.row, { gap: 12, padding: 10, paddingHorizontal: 12, backgroundColor: color.card, borderRadius: 20, borderWidth: waiting ? 1.5 : 1, borderColor: waiting ? color.warnLine : color.line, opacity: pressed ? 0.8 : 1 }]}
    >
      <View>
        <View style={{ width: 44, height: 44, borderRadius: 16, backgroundColor: tint[tone].bg, alignItems: "center", justifyContent: "center" }}>
          <T size={13} weight="600" c={tint[tone].fg}>
            {initials(name)}
          </T>
        </View>
        <View style={{ position: "absolute", right: -4, bottom: -4, minWidth: 20, height: 20, paddingHorizontal: 3, borderRadius: 7, backgroundColor: ch.color, borderWidth: 2, borderColor: color.card, alignItems: "center", justifyContent: "center" }}>
          <T size={8} weight="700" c={color.white}>
            {ch.mark}
          </T>
        </View>
      </View>
      <View style={{ flex: 1, minWidth: 0, gap: 2 }}>
        <View style={s.between}>
          <T size={14} weight={waiting || c.unread_count ? "600" : "500"} lines={1} style={{ flexShrink: 1 }}>
            {name}
          </T>
          <T size={11} c={color.t2}>
            {when(c.last_message_at)}
          </T>
        </View>
        <T size={13} c={color.t2} lines={1}>
          {preview}
        </T>
        {waiting && c.escalation?.sla_due_at ? (
          <Pill bg={color.peach} fg={color.peachInk} style={{ marginTop: 2 }}>
            {`Reply by ${clock(c.escalation.sla_due_at)}`}
          </Pill>
        ) : null}
      </View>
      {c.unread_count ? (
        <View style={{ minWidth: 20, height: 20, borderRadius: 9999, backgroundColor: color.action, alignItems: "center", justifyContent: "center", paddingHorizontal: 5 }}>
          <T size={11} weight="600" c={color.lime}>
            {String(c.unread_count)}
          </T>
        </View>
      ) : null}
    </Pressable>
  );
}

export default function Inbox() {
  const [queue, setQueue] = useState<InboxQueue>("NEEDS_PERSON");
  const list = useLoad(() => api.getWithMeta<InboxConversation[]>(`/api/v1/social/conversations?view=inbox&queue=${queue}&limit=50`), [queue]);
  const meta = list.data?.meta as unknown as InboxMeta | undefined;
  const rows = list.data?.data ?? [];

  useEffect(() => {
    if (meta) setBadges({ inbox: meta.queues.NEEDS_PERSON });
  }, [meta]);

  const tile = (q: (typeof QUEUES)[number], big: boolean) => {
    const on = q.id === queue;
    const n = meta?.queues[q.id] ?? 0;
    return (
      <Pressable
        key={q.id}
        accessibilityRole="tab"
        accessibilityState={{ selected: on }}
        accessibilityLabel={`${q.label}, ${n}`}
        onPress={() => setQueue(q.id)}
        style={{ flex: 1, borderRadius: big ? 22 : 18, backgroundColor: tint[q.tone].bg, padding: 12, justifyContent: big ? "space-between" : "center", borderWidth: 2, borderColor: on ? color.action : "transparent", minHeight: big ? 124 : 0 }}
      >
        <T size={12} weight="600" c={tint[q.tone].fg}>
          {q.label}
        </T>
        <T size={big ? 34 : 18} weight="500" style={{ lineHeight: big ? 38 : 22 }}>
          {String(n)}
        </T>
        {big && meta?.queues.oldest_waiting_since ? (
          <Pill bg={color.whiteStrong} fg={color.peachInk}>
            {`Oldest ${clock(meta.queues.oldest_waiting_since)}`}
          </Pill>
        ) : null}
      </Pressable>
    );
  };

  const active = QUEUES.find((q) => q.id === queue)!;

  return (
    <Screen dock="inbox" onRefresh={list.reload} refreshing={list.refreshing}>
      {list.offline ? <OfflineBanner since={list.at} onRetry={list.reload} /> : null}
      <Header title="Inbox" back={false} big right={meta ? <Pill bg={color.lilacSoft} fg={color.lilacInk}>{MODE[meta.agent_mode]}</Pill> : null} />
      <View accessibilityRole="tablist" style={[s.row, { gap: 8, alignItems: "stretch" }]}>
        <View style={{ flex: 1.25 }}>{tile(QUEUES[0], true)}</View>
        <View style={{ flex: 2, gap: 8 }}>
          <View style={[s.row, { flex: 1, gap: 8 }]}>{QUEUES.slice(1, 3).map((q) => tile(q, false))}</View>
          <View style={[s.row, { flex: 1, gap: 8 }]}>{tile(QUEUES[3], false)}</View>
        </View>
      </View>

      <View style={[s.row, { gap: 6, marginHorizontal: 4, marginTop: 4 }]}>
        <View style={{ width: 8, height: 8, borderRadius: 9999, backgroundColor: tint[active.tone].fg }} />
        <T size={12} weight="600" c={tint[active.tone].fg} style={{ letterSpacing: 0.7 }}>
          {active.label.replace("✦ ", "").toUpperCase()}
        </T>
      </View>
      {list.loading ? <Loading /> : null}
      {!list.data && list.error && !list.offline ? <ErrorCard message={list.error} onRetry={list.reload} /> : null}
      {list.data && !rows.length ? <Empty title={queue === "NEEDS_PERSON" ? "Nobody is waiting on you" : "No chats here"} body={queue === "NEEDS_PERSON" ? "Chats the AI hands to a person show up here first." : undefined} /> : null}
      {meta && meta.total > rows.length ? (
        <T size={12} c={color.t2} style={{ marginHorizontal: 4 }}>
          {`Showing ${rows.length} of ${meta.total}. The rest are in the inbox on the web.`}
        </T>
      ) : null}
      {rows.map((c) => (
        <Row key={c.id} c={c} tone={active.tone} />
      ))}
    </Screen>
  );
}
