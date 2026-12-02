import { useEffect, useRef, useState } from "react";
import type { ScrollViewInstance } from "react-native";
import { Alert, KeyboardAvoidingView, Platform, Pressable, ScrollView, TextInput, View } from "react-native";
import { useLocalSearchParams } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { api, messageOf } from "@/api/client";
import type { ChatMessage, InboxConversation } from "@/api/types";
import { Icon } from "@/components/Icon";
import { Orb } from "@/components/Orb";
import { Btn, ErrorCard, Loading, Pill, RoundButton, T, goBack, s } from "@/components/ui";
import { age, clock, initials } from "@/lib/format";
import { useLoad } from "@/lib/useLoad";
import { channelOf, color } from "@/theme/tokens";
import { customerName } from "@/lib/inbox";

const REASONS: Record<string, string> = {
  CUSTOMER_REQUEST: "Asked for a person.",
  LOW_CONFIDENCE: "The AI wasn't sure how to answer.",
  POLICY: "Needs a decision the AI may not make.",
  COMPLAINT: "The customer is unhappy.",
};

function Bubble({ m }: { m: ChatMessage }) {
  const out = m.direction === "OUTBOUND";
  const ai = out && m.sender_type === "BOT";
  if (m.sender_type === "SYSTEM") {
    return (
      <View style={{ alignSelf: "center", backgroundColor: color.lilacSoft, paddingHorizontal: 10, paddingVertical: 4, borderRadius: 9999 }}>
        <T size={11} weight="500" c={color.lilacInk}>
          {m.text} · {clock(m.created_at)}
        </T>
      </View>
    );
  }
  return (
    <View style={{ alignSelf: out ? "flex-end" : "flex-start", maxWidth: "82%", gap: 3 }}>
      {ai ? (
        <View style={[s.row, { gap: 5 }]}>
          <Orb size={11} ring={0} />
          <T size={11} weight="600" c={color.lilacInk}>
            Shop assistant
          </T>
        </View>
      ) : null}
      <View style={{ backgroundColor: out ? (ai ? color.lilac : color.action) : color.card, borderWidth: out ? 0 : 1, borderColor: color.line, paddingVertical: 10, paddingHorizontal: 14, borderRadius: 20, borderBottomRightRadius: out ? 6 : 20, borderBottomLeftRadius: out ? 20 : 6 }}>
        <T size={15} c={out && !ai ? color.white : color.ink} style={{ lineHeight: 22 }}>
          {m.text || "Attachment"}
        </T>
      </View>
      <T size={11} c={m.status === "FAILED" ? color.bad : color.t2} style={{ alignSelf: out ? "flex-end" : "flex-start" }}>
        {clock(m.created_at)}
        {ai ? " · sent by AI" : ""}
        {m.status === "FAILED" ? " · not delivered" : ""}
      </T>
    </View>
  );
}

export default function Chat() {
  const insets = useSafeAreaInsets();
  const { id } = useLocalSearchParams<{ id: string }>();
  const cid = encodeURIComponent(String(id));
  const convo = useLoad(() => api.get<InboxConversation[]>(`/api/v1/social/conversations?view=inbox&id=${cid}&limit=1`).then((r) => r.find((c) => c.id === id) ?? r[0] ?? null), [id]);
  const msgs = useLoad(() => api.get<ChatMessage[]>(`/api/v1/social/conversations/${cid}/messages?limit=50`), [id]);
  const [text, setText] = useState("");
  const [sending, setSending] = useState(false);
  const scroll = useRef<ScrollViewInstance>(null);
  const marked = useRef(false);
  const sent = useRef(0);

  const c = convo.data;
  const messages = [...(msgs.data ?? [])].sort((a, b) => a.created_at.localeCompare(b.created_at));
  const draft = c?.metadata?.agent_shadow_reply?.text;

  useEffect(() => {
    if (c && c.unread_count > 0 && !marked.current) {
      marked.current = true;
      api.post(`/api/v1/social/conversations/${cid}/read`).catch(() => undefined);
    }
  }, [c, cid]);

  useEffect(() => {
    setTimeout(() => scroll.current?.scrollToEnd({ animated: false }), 50);
  }, [messages.length]);

  const send = async (body: string) => {
    const t = body.trim();
    if (!t || sending) return;
    setSending(true);
    try {
      sent.current += 1;
      const client = `m_${String(id).slice(-12)}_${Date.now().toString(36)}_${sent.current}`;
      await api.post(`/api/v1/social/conversations/${cid}/messages`, { text: t, client_message_id: client, idempotency_key: client });
      setText("");
      await Promise.all([msgs.reload(), convo.reload()]);
    } catch (err) {
      Alert.alert("Not sent", messageOf(err));
    } finally {
      setSending(false);
    }
  };

  const name = c ? customerName(c) : "";
  const ch = channelOf(c?.channel_type);
  const waiting = c?.queue === "NEEDS_PERSON";

  return (
    <KeyboardAvoidingView style={{ flex: 1, backgroundColor: color.bg }} behavior={Platform.OS === "ios" ? "padding" : undefined}>
      <View style={[s.row, { gap: 10, paddingTop: insets.top + 8, paddingHorizontal: 16, paddingBottom: 10 }]}>
        <RoundButton icon="back" label="Back" onPress={goBack} />
        <View>
          <View style={{ width: 44, height: 44, borderRadius: 9999, backgroundColor: color.peach, alignItems: "center", justifyContent: "center" }}>
            <T size={14} weight="600" c={color.peachInk}>
              {initials(name)}
            </T>
          </View>
          <View style={{ position: "absolute", right: -3, bottom: -3, minWidth: 18, height: 18, paddingHorizontal: 3, borderRadius: 6, backgroundColor: ch.color, borderWidth: 2, borderColor: color.bg, alignItems: "center", justifyContent: "center" }}>
            <T size={8} weight="700" c={color.white}>
              {ch.mark}
            </T>
          </View>
        </View>
        <View style={{ flex: 1, minWidth: 0 }}>
          <T size={16} weight="600" lines={1}>
            {name}
          </T>
          <T size={12} c={color.t2}>
            {c ? (waiting ? "Waiting on a person" : c.queue === "AGENT" ? "AI is handling this" : c.queue === "DONE" ? "Done" : c.owner ? `${c.owner.name} has this` : "With the team") : ""}
          </T>
        </View>
      </View>

      <ScrollView ref={scroll} style={{ flex: 1 }} contentContainerStyle={{ paddingHorizontal: 16, paddingBottom: 12, gap: 10 }} keyboardShouldPersistTaps="handled">
        {convo.loading || msgs.loading ? <Loading /> : null}
        {(convo.error && !c) || (msgs.error && !msgs.data) ? <ErrorCard message={convo.error ?? msgs.error ?? ""} onRetry={() => (convo.reload(), msgs.reload())} /> : null}
        {c?.escalation ? (
          <View style={{ backgroundColor: color.peach, borderRadius: 24, padding: 14, gap: 6 }}>
            <View style={s.between}>
              <T size={12} weight="600" c={color.peachInk}>
                Why it came to you
              </T>
              <Pill bg={color.whiteStrong} fg={color.peachInk}>
                {`Reply by ${clock(c.escalation.sla_due_at)}`}
              </Pill>
            </View>
            <T size={14} weight="500">
              {REASONS[c.escalation.trigger_reason] ?? c.escalation.trigger_reason.replace(/_/g, " ").toLowerCase()}
            </T>
            <T size={12} c={color.peachInk}>
              {c.escalation.priority.toLowerCase()} priority · waiting {age(c.escalation.created_at)}
            </T>
          </View>
        ) : null}
        {messages.map((m) => (
          <Bubble key={m.id} m={m} />
        ))}
        {draft && c?.queue !== "DONE" ? (
          <View style={{ backgroundColor: color.lilacSoft, borderRadius: 22, padding: 14, gap: 10, borderWidth: 1, borderColor: color.lilac, borderStyle: "dashed" }}>
            <View style={[s.row, { gap: 6 }]}>
              <Orb size={12} ring={0} />
              <T size={12} weight="600" c={color.lilacInk}>
                Suggested reply · check before sending
              </T>
            </View>
            <T size={14} style={{ lineHeight: 21 }}>
              {draft}
            </T>
            <View style={[s.row, { gap: 8 }]}>
              <Btn kind="ghost" height={38} onPress={() => setText(draft)} style={{ flex: 1 }}>
                Edit in box
              </Btn>
              <Btn height={38} onPress={() => send(draft)} busy={sending} style={{ flex: 1 }}>
                Send as is
              </Btn>
            </View>
          </View>
        ) : null}
      </ScrollView>

      <View style={[s.row, { marginHorizontal: 12, marginBottom: insets.bottom + 12, paddingVertical: 6, paddingLeft: 16, paddingRight: 6, gap: 6, borderRadius: 9999, backgroundColor: color.card, borderWidth: 1, borderColor: color.line2 }]}>
        <TextInput accessibilityLabel={`Reply to ${name}`} value={text} onChangeText={setText} placeholder={`Reply to ${name.split(" ")[0] || "customer"}`} placeholderTextColor={color.t2} multiline maxLength={4096} style={{ flex: 1, minHeight: 44, maxHeight: 120, fontSize: 15, color: color.ink, paddingTop: 12 }} />
        <Pressable accessibilityRole="button" accessibilityLabel="Send" disabled={!text.trim() || sending} onPress={() => send(text)} style={{ width: 44, height: 44, borderRadius: 9999, backgroundColor: color.lime, alignItems: "center", justifyContent: "center", opacity: !text.trim() || sending ? 0.5 : 1 }}>
          <Icon name="arrowUp" size={20} width={2.2} />
        </Pressable>
      </View>
    </KeyboardAvoidingView>
  );
}
