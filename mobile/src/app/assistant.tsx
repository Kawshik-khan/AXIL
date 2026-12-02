import { useEffect, useRef, useState } from "react";
import type { ScrollViewInstance } from "react-native";
import { ActivityIndicator, Alert, KeyboardAvoidingView, Platform, Pressable, ScrollView, TextInput, View } from "react-native";
import { useLocalSearchParams } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { api, messageOf } from "@/api/client";
import type { AssistantTurn } from "@/api/types";
import { Icon } from "@/components/Icon";
import { Orb } from "@/components/Orb";
import { ErrorCard, Loading, RoundButton, T, goBack, s } from "@/components/ui";
import { clock } from "@/lib/format";
import { useLoad } from "@/lib/useLoad";
import { color, tint } from "@/theme/tokens";

const SUGGESTIONS: Array<{ tag: string; label: string; q: string; tone: keyof typeof tint }> = [
  { tag: "COD", label: "Unpaid COD", q: "How much COD is still unpaid?", tone: "peach" },
  { tag: "Sales", label: "This week vs last", q: "How are sales this week compared with last week?", tone: "lilacSoft" },
  { tag: "Stock", label: "What's running low", q: "Which products are running low?", tone: "mint" },
];

const toolName = (t: string) => t.replace(/^get_/, "").replace(/_/g, " ");

function Answer({ turn }: { turn: AssistantTurn }) {
  const ok = turn.status === "ANSWERED" && turn.answer;
  return (
    <View style={{ backgroundColor: ok ? color.lilac : color.rose, borderRadius: 24, padding: 14, paddingHorizontal: 16, gap: 10 }}>
      <T size={14} style={{ lineHeight: 21 }}>
        {turn.answer ?? "I couldn't answer that. Try asking in a different way."}
      </T>
      {ok ? (
        <View style={[s.row, { gap: 6, flexWrap: "wrap" }]}>
          {turn.tools_used.length ? (
            <View style={{ backgroundColor: color.lime, paddingHorizontal: 8, paddingVertical: 3, borderRadius: 9999 }}>
              <T size={11} weight="600">
                ✓ From your store's data
              </T>
            </View>
          ) : null}
          {turn.tools_used.slice(0, 3).map((t) => (
            <View key={t} style={{ backgroundColor: color.whiteGlass, paddingHorizontal: 8, paddingVertical: 3, borderRadius: 9999 }}>
              <T size={11} weight="500" c={color.lilacInk}>
                Tool · {toolName(t)}
              </T>
            </View>
          ))}
          {turn.mode === "BASIC" ? (
            <View style={{ backgroundColor: color.peach, paddingHorizontal: 8, paddingVertical: 3, borderRadius: 9999 }}>
              <T size={11} weight="600" c={color.peachInk}>
                Basic answer · straight from your data
              </T>
            </View>
          ) : null}
        </View>
      ) : null}
    </View>
  );
}

export default function Assistant() {
  const insets = useSafeAreaInsets();
  const params = useLocalSearchParams<{ q?: string }>();
  const chat = useLoad(() => api.get<{ turns: AssistantTurn[] }>("/api/v1/ai/owner-assistant/messages").then((r) => r.turns));
  const [text, setText] = useState(params.q ? String(params.q) : "");
  const [asking, setAsking] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [note, setNote] = useState<string | null>(null);
  const scroll = useRef<ScrollViewInstance>(null);

  useEffect(() => {
    if (params.q) setText(String(params.q));
  }, [params.q]);

  const turns = chat.data ?? [];
  useEffect(() => {
    setTimeout(() => scroll.current?.scrollToEnd({ animated: true }), 50);
  }, [turns.length, asking]);

  const ask = async (q: string) => {
    const question = q.trim();
    if (!question || asking) return;
    setText("");
    setError(null);
    setAsking(question);
    try {
      const r = await api.post<{ turn: AssistantTurn; note: string | null }>("/api/v1/ai/owner-assistant/messages", { question });
      chat.setData((d) => [...(d ?? []), r.turn]);
      setNote(r.note);
    } catch (err) {
      setError(messageOf(err));
      setText(question);
    } finally {
      setAsking(null);
    }
  };

  const startOver = () =>
    Alert.alert("Start a new chat?", "This clears your questions and answers on every device.", [
      { text: "Keep", style: "cancel" },
      {
        text: "Clear",
        style: "destructive",
        onPress: async () => {
          try {
            await api.del("/api/v1/ai/owner-assistant/messages");
            chat.setData(() => []);
          } catch (err) {
            Alert.alert("Couldn't clear", messageOf(err));
          }
        },
      },
    ]);

  return (
    <KeyboardAvoidingView style={{ flex: 1, backgroundColor: color.bg }} behavior={Platform.OS === "ios" ? "padding" : undefined}>
      <View style={[s.row, { gap: 10, paddingTop: insets.top + 8, paddingHorizontal: 16, paddingBottom: 10 }]}>
        <RoundButton icon="back" label="Back" onPress={goBack} />
        <Orb size={40} ring={3} />
        <View style={{ flex: 1, minWidth: 0 }}>
          <T size={16} weight="600">
            Ask your shop
          </T>
          <View style={[s.row, { gap: 4 }]}>
            <Icon name="lock" size={12} stroke={color.t2} width={2.2} />
            <T size={12} c={color.t2}>
              Read-only · can't change anything
            </T>
          </View>
        </View>
        <RoundButton icon="edit" label="Start a new chat" onPress={startOver} />
      </View>

      <ScrollView ref={scroll} style={{ flex: 1 }} contentContainerStyle={{ paddingHorizontal: 16, paddingBottom: 12, gap: 10 }} keyboardShouldPersistTaps="handled">
        {chat.loading ? <Loading /> : null}
        {chat.error && !chat.data ? <ErrorCard message={chat.error} onRetry={chat.reload} /> : null}
        {chat.data && !turns.length && !asking ? (
          <View style={{ backgroundColor: color.lilac, borderRadius: 24, padding: 16, gap: 6 }}>
            <T size={16} weight="600">
              আপনার দোকান সম্পর্কে জিজ্ঞেস করুন
            </T>
            <T size={14} c={color.lilacText} style={{ lineHeight: 20 }}>
              Sales, orders, COD, stock and chats — in Bangla or English. Answers come from your store's live numbers, only what your role can see.
            </T>
          </View>
        ) : null}
        {turns.map((t) => (
          <View key={t.id} style={{ gap: 10 }}>
            <T size={11} weight="500" c={color.t2} style={{ alignSelf: "center" }}>
              {clock(t.created_at)}
            </T>
            <View style={{ alignSelf: "flex-end", maxWidth: "82%", backgroundColor: color.action, paddingVertical: 10, paddingHorizontal: 14, borderRadius: 20, borderBottomRightRadius: 6 }}>
              <T size={15} c={color.white} style={{ lineHeight: 22 }}>
                {t.question}
              </T>
            </View>
            <Answer turn={t} />
          </View>
        ))}
        {asking ? (
          <View style={{ gap: 10 }}>
            <View style={{ alignSelf: "flex-end", maxWidth: "82%", backgroundColor: color.action, paddingVertical: 10, paddingHorizontal: 14, borderRadius: 20, borderBottomRightRadius: 6 }}>
              <T size={15} c={color.white} style={{ lineHeight: 22 }}>
                {asking}
              </T>
            </View>
            <View style={[s.row, { gap: 8, backgroundColor: color.lilacSoft, alignSelf: "flex-start", borderRadius: 20, paddingVertical: 10, paddingHorizontal: 14 }]}>
              <ActivityIndicator color={color.lilacInk} size="small" />
              <T size={13} c={color.lilacInk}>
                Checking your store…
              </T>
            </View>
          </View>
        ) : null}
        {note && !asking ? (
          <T size={12} c={color.t2}>
            {note}
          </T>
        ) : null}
        {error ? (
          <T size={13} weight="500" c={color.roseInk}>
            {error}
          </T>
        ) : null}
      </ScrollView>

      <View style={[s.row, { gap: 8, paddingHorizontal: 16, paddingBottom: 10 }]}>
        {SUGGESTIONS.map((sg) => (
          <Pressable key={sg.tag} accessibilityRole="button" accessibilityLabel={sg.q} onPress={() => ask(sg.q)} style={{ flex: 1, height: 58, borderRadius: 18, backgroundColor: tint[sg.tone].bg, paddingHorizontal: 12, justifyContent: "center", gap: 2 }}>
            <T size={10} weight="500" c={tint[sg.tone].fg}>
              {sg.tag}
            </T>
            <T size={12} weight="600" c={tint[sg.tone].fg} lines={1}>
              {sg.label}
            </T>
          </Pressable>
        ))}
      </View>

      <View style={[s.row, { marginHorizontal: 12, marginBottom: insets.bottom + 12, paddingVertical: 6, paddingLeft: 16, paddingRight: 6, gap: 6, borderRadius: 9999, backgroundColor: color.card, borderWidth: 1, borderColor: color.line2 }]}>
        <TextInput
          accessibilityLabel="Ask a question"
          value={text}
          onChangeText={setText}
          onSubmitEditing={() => ask(text)}
          returnKeyType="send"
          placeholder="বাংলা বা English এ জিজ্ঞেস করুন…"
          placeholderTextColor={color.t2}
          maxLength={500}
          style={{ flex: 1, height: 44, fontSize: 15, color: color.ink }}
        />
        <Pressable accessibilityRole="button" accessibilityLabel="Send" disabled={!text.trim() || !!asking} onPress={() => ask(text)} style={{ width: 44, height: 44, borderRadius: 9999, backgroundColor: color.lime, alignItems: "center", justifyContent: "center", opacity: !text.trim() || asking ? 0.5 : 1 }}>
          <Icon name="arrowUp" size={20} width={2.2} />
        </Pressable>
      </View>
    </KeyboardAvoidingView>
  );
}
