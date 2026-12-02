import { useEffect, useRef, useState } from "react";
import type { TextInputInstance } from "react-native";
import { KeyboardAvoidingView, Modal, Platform, Pressable, TextInput, View } from "react-native";
import { ApiError, api, messageOf } from "@/api/client";
import { useSession } from "@/auth/session";
import { color } from "@/theme/tokens";
import { Icon } from "./Icon";
import { Btn, T, s } from "./ui";

type View_ = "code" | "wrong" | "done" | "no_mfa";

/**
 * "Confirm it's you": a fresh authenticator code buys a one-use step-up token for one action (FX-97), then `run`
 * performs the action with it. The server decides whether a code is required; the app never skips it on its own.
 */
export function StepUpSheet({
  visible,
  action,
  title,
  summary,
  doneText,
  run,
  onClose,
}: {
  visible: boolean;
  action: string;
  title: string;
  summary: string;
  doneText: string;
  run: (stepUpToken: string | null) => Promise<void>;
  onClose: (done: boolean) => void;
}) {
  const { profile } = useSession();
  const [code, setCode] = useState("");
  const [view, setView] = useState<View_>("code");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const input = useRef<TextInputInstance>(null);

  useEffect(() => {
    if (visible) {
      setCode("");
      setView("code");
      setError(null);
    }
  }, [visible]);

  const confirm = async () => {
    setBusy(true);
    setError(null);
    try {
      const { stepUpToken } = await api.post<{ stepUpToken: string }>("/api/v1/auth/step-up", { code: code.trim(), action });
      await run(stepUpToken);
      setView("done");
    } catch (err) {
      if (err instanceof ApiError && err.code === "INVALID_MFA_CODE") setView("wrong");
      else if (err instanceof ApiError && err.code === "MFA_NOT_ENROLLED") setView("no_mfa");
      else setError(messageOf(err));
    } finally {
      setBusy(false);
    }
  };

  /** Without an authenticator: the server allows it only while step-up isn't enforced yet, and says so otherwise. */
  const withoutCode = async () => {
    setBusy(true);
    setError(null);
    try {
      await run(null);
      setView("done");
    } catch (err) {
      setError(messageOf(err));
    } finally {
      setBusy(false);
    }
  };

  const wrong = view === "wrong";
  const digits = code.replace(/\D/g, "").slice(0, 6).padEnd(6, " ").split("");

  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={() => onClose(view === "done")}>
      <KeyboardAvoidingView behavior={Platform.OS === "ios" ? "padding" : undefined} style={{ flex: 1, justifyContent: "flex-end", backgroundColor: color.scrim }}>
        <View accessibilityViewIsModal style={{ margin: 8, marginBottom: 12, backgroundColor: color.card, borderRadius: 32, padding: 18, paddingTop: 12, gap: 14 }}>
          <View style={{ alignSelf: "center", width: 40, height: 4, borderRadius: 9999, backgroundColor: color.line2 }} />
          <View style={[s.row, { gap: 12 }]}>
            <View style={{ width: 48, height: 48, borderRadius: 16, alignItems: "center", justifyContent: "center", backgroundColor: view === "done" ? color.mint : wrong ? color.rose : color.lilacSoft }}>
              <Icon name="shieldCheck" size={24} stroke={view === "done" ? color.mintInk : wrong ? color.roseInk : color.lilacInk} />
            </View>
            <View style={{ flex: 1 }}>
              <T size={21} weight="500">
                {view === "done" ? "Approved" : "Confirm it's you"}
              </T>
              <T size={12} c={color.t2}>
                {profile ? `${profile.user.name} · ${profile.role.charAt(0) + profile.role.slice(1).toLowerCase()}` : ""}
              </T>
            </View>
            <Pressable accessibilityRole="button" accessibilityLabel="Close" onPress={() => onClose(view === "done")} style={{ width: 44, height: 44, borderRadius: 9999, backgroundColor: color.soft, alignItems: "center", justifyContent: "center" }}>
              <Icon name="close" size={20} width={2} />
            </Pressable>
          </View>

          <View style={{ backgroundColor: color.lilacSoft, borderRadius: 18, padding: 12, gap: 2 }}>
            <T size={15} weight="600">
              {title}
            </T>
            <T size={12} c={color.lilacInk}>
              {summary}
            </T>
          </View>

          {view === "done" ? (
            <View accessibilityRole="alert" style={{ backgroundColor: color.mint, borderRadius: 20, padding: 14, gap: 4 }}>
              <T size={15} weight="600">
                Done
              </T>
              <T size={13} c={color.mintInk}>
                {doneText}
              </T>
            </View>
          ) : view === "no_mfa" ? (
            <View style={{ backgroundColor: color.peach, borderRadius: 20, padding: 14, gap: 4 }}>
              <T size={14} weight="600">
                No authenticator on this account
              </T>
              <T size={13} c={color.peachInk}>
                Set one up on the web (Settings → Security). Until your workspace requires it, you can still approve without a code.
              </T>
            </View>
          ) : (
            <Pressable onPress={() => input.current?.focus()} style={{ gap: 8 }}>
              <T size={13} weight="500">
                6-digit code from your authenticator app
              </T>
              <View style={[s.row, { gap: 6 }]}>
                {digits.map((ch, i) => (
                  <View key={i} style={[{ flex: 1, height: 56, borderRadius: 16, alignItems: "center", justifyContent: "center", backgroundColor: wrong ? color.rose : color.lilacSoft, borderWidth: 2, borderColor: wrong ? color.roseInk : "transparent" }, i === 3 ? { marginLeft: 8 } : null]}>
                    <T size={22} weight="500">
                      {ch.trim()}
                    </T>
                  </View>
                ))}
              </View>
              <TextInput
                ref={input}
                autoFocus
                value={code}
                onChangeText={(v) => {
                  setCode(v.replace(/\D/g, "").slice(0, 6));
                  if (wrong) setView("code");
                }}
                keyboardType="number-pad"
                textContentType="oneTimeCode"
                autoComplete="one-time-code"
                maxLength={6}
                accessibilityLabel="Authenticator code"
                style={{ position: "absolute", opacity: 0, height: 1, width: 1 }}
              />
              <T size={12} weight="500" c={wrong ? color.roseInk : color.t2}>
                {wrong ? "That code didn't match. Check the app and enter the newest code." : "Codes change every 30 seconds."}
              </T>
            </Pressable>
          )}

          {error ? (
            <T size={13} weight="500" c={color.roseInk}>
              {error}
            </T>
          ) : null}

          {view === "done" ? (
            <Btn onPress={() => onClose(true)} icon="check" height={52}>
              Back
            </Btn>
          ) : view === "no_mfa" ? (
            <Btn onPress={withoutCode} busy={busy} height={52}>
              Approve without a code
            </Btn>
          ) : (
            <Btn onPress={confirm} busy={busy} disabled={code.length < 6} icon="check" height={52}>
              Confirm and approve
            </Btn>
          )}
          <T size={12} c={color.t2} style={{ textAlign: "center" }}>
            {view === "done" ? "Saved with your name and time in the activity log." : "Each approval needs a fresh code."}
          </T>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}
