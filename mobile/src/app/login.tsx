import { useEffect, useState } from "react";
import { KeyboardAvoidingView, Linking, Platform, Pressable, ScrollView, TextInput, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import * as LocalAuthentication from "expo-local-authentication";
import Svg, { Circle, Defs, LinearGradient, Path, RadialGradient, Rect, Stop } from "react-native-svg";
import { API_URL, messageOf, signIn, verifyMfa } from "@/api/client";
import { useSession } from "@/auth/session";
import { Btn, T } from "@/components/ui";
import { Icon } from "@/components/Icon";
import { color } from "@/theme/tokens";

function Backdrop() {
  return (
    <Svg style={{ position: "absolute", top: 0, left: 0, right: 0, bottom: 0 }} width="100%" height="100%" preserveAspectRatio="xMidYMid slice" viewBox="0 0 390 844">
      <Defs>
        <LinearGradient id="sky" x1="0" y1="0" x2="0" y2="1">
          <Stop offset="0" stopColor={color.lilacSoft} />
          <Stop offset="1" stopColor={color.bg} />
        </LinearGradient>
        <RadialGradient id="blobA" cx="80%" cy="20%" r="60%">
          <Stop offset="0" stopColor={color.lilac} stopOpacity={0.95} />
          <Stop offset="1" stopColor={color.lilac} stopOpacity={0} />
        </RadialGradient>
        <RadialGradient id="blobB" cx="10%" cy="62%" r="55%">
          <Stop offset="0" stopColor={color.lime} stopOpacity={0.55} />
          <Stop offset="1" stopColor={color.lime} stopOpacity={0} />
        </RadialGradient>
      </Defs>
      <Rect width={390} height={844} fill="url(#sky)" />
      <Rect width={390} height={844} fill="url(#blobA)" />
      <Rect width={390} height={844} fill="url(#blobB)" />
    </Svg>
  );
}

function Mark() {
  return (
    <View style={{ width: 44, height: 44, borderRadius: 14, backgroundColor: color.action, alignItems: "center", justifyContent: "center" }}>
      <Svg width={24} height={24} viewBox="0 0 34 34">
        <Path d="M26 9.5A11 11 0 1 0 26 24.5" fill="none" stroke={color.bg} strokeWidth={5} strokeLinecap="round" />
        <Circle cx={17} cy={17} r={4} fill={color.lime} />
      </Svg>
    </View>
  );
}

function Field({ label, icon, children }: { label: string; icon: "mail" | "lock" | "shield"; children: React.ReactNode }) {
  return (
    <View style={{ gap: 6 }}>
      <T size={13} weight="500" c={color.t2}>
        {label}
      </T>
      <View style={{ height: 52, borderRadius: 16, backgroundColor: color.whiteGlass, borderWidth: 1, borderColor: color.whiteStrong, flexDirection: "row", alignItems: "center", gap: 10, paddingLeft: 14, paddingRight: 6 }}>
        <Icon name={icon} size={18} />
        {children}
      </View>
    </View>
  );
}

const input = { flex: 1, height: 48, fontSize: 15, color: color.ink } as const;

export default function Login() {
  const insets = useSafeAreaInsets();
  const { status, profile, signedIn, unlock, signOut } = useSession();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [show, setShow] = useState(false);
  const [mfaToken, setMfaToken] = useState<string | null>(null);
  const [code, setCode] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [bioReady, setBioReady] = useState(false);
  const locked = status === "locked";

  useEffect(() => {
    (async () => setBioReady((await LocalAuthentication.hasHardwareAsync()) && (await LocalAuthentication.isEnrolledAsync())))();
  }, []);

  const fingerprint = async () => {
    setError(null);
    const r = await LocalAuthentication.authenticateAsync({ promptMessage: "Unlock CommerceOS", cancelLabel: "Use password" });
    if (!r.success) return;
    setBusy(true);
    const ok = await unlock();
    setBusy(false);
    if (!ok) setError("This phone was signed out. Sign in with your password.");
  };

  useEffect(() => {
    if (locked && bioReady) fingerprint();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [locked, bioReady]);

  const submit = async () => {
    setError(null);
    setBusy(true);
    try {
      if (mfaToken) {
        signedIn(await verifyMfa(mfaToken, code.trim()));
      } else {
        const r = await signIn(email.trim(), password);
        if (r.kind === "mfa") setMfaToken(r.mfaToken);
        else signedIn(r.profile);
      }
    } catch (err) {
      setError(messageOf(err));
      if (mfaToken && /expired/i.test(messageOf(err))) setMfaToken(null);
    } finally {
      setBusy(false);
    }
  };

  return (
    <KeyboardAvoidingView style={{ flex: 1, backgroundColor: color.bg }} behavior={Platform.OS === "ios" ? "padding" : undefined}>
      <Backdrop />
      <ScrollView contentContainerStyle={{ flexGrow: 1, paddingTop: insets.top + 24, paddingHorizontal: 20, paddingBottom: insets.bottom + 24 }} keyboardShouldPersistTaps="handled">
        <View style={{ flexDirection: "row", alignItems: "center", gap: 10 }}>
          <Mark />
          <T size={16} weight="600">
            CommerceOS
          </T>
        </View>
        <T size={36} weight="500" style={{ marginTop: 36, lineHeight: 42, letterSpacing: -1, maxWidth: 240 }}>
          Your shop, in your pocket
        </T>

        <View style={{ flex: 1, minHeight: 40 }} />

        <View style={{ borderRadius: 30, padding: 20, gap: 14, backgroundColor: color.whiteGlass, borderWidth: 1, borderColor: color.whiteStrong, shadowColor: color.shadow, shadowOpacity: 0.12, shadowRadius: 30, shadowOffset: { width: 0, height: 20 }, elevation: 4 }}>
          <View style={{ gap: 4 }}>
            <T size={20} weight="600">
              {locked ? `Welcome back${profile ? `, ${profile.user.name.split(" ")[0]}` : ""}` : mfaToken ? "Enter your code" : "Welcome back"}
            </T>
            <T size={14} c={color.t2}>
              {locked ? `${profile?.tenant.name ?? "Your shop"} · unlock to continue` : mfaToken ? "6-digit code from your authenticator app." : "Same shop, same team roles as the web."}
            </T>
          </View>

          {locked ? (
            <View style={{ gap: 10 }}>
              <Btn onPress={fingerprint} icon="fingerprint" busy={busy} height={54}>
                Unlock with fingerprint
              </Btn>
              <Btn kind="glass" onPress={signOut} height={46}>
                Sign in with password instead
              </Btn>
            </View>
          ) : mfaToken ? (
            <Field label="Authenticator code" icon="shield">
              <TextInput accessibilityLabel="Authenticator code" value={code} onChangeText={setCode} keyboardType="number-pad" autoComplete="one-time-code" textContentType="oneTimeCode" maxLength={11} style={[input, { letterSpacing: 6, fontSize: 20 }]} autoFocus />
            </Field>
          ) : (
            <>
              <Field label="Email" icon="mail">
                <TextInput accessibilityLabel="Email" value={email} onChangeText={setEmail} autoCapitalize="none" autoComplete="email" keyboardType="email-address" textContentType="username" placeholder="you@shop.com.bd" placeholderTextColor={color.t2} style={input} />
              </Field>
              <Field label="Password" icon="lock">
                <TextInput accessibilityLabel="Password" value={password} onChangeText={setPassword} secureTextEntry={!show} autoComplete="current-password" textContentType="password" style={input} onSubmitEditing={submit} />
                <Pressable accessibilityRole="button" accessibilityLabel={show ? "Hide password" : "Show password"} onPress={() => setShow(!show)} style={{ width: 40, height: 40, alignItems: "center", justifyContent: "center" }}>
                  <Icon name="eye" size={18} />
                </Pressable>
              </Field>
            </>
          )}

          {error ? (
            <T size={13} weight="500" c={color.roseInk}>
              {error}
            </T>
          ) : null}

          {!locked ? (
            <View style={{ flexDirection: "row", gap: 10 }}>
              <Btn onPress={submit} busy={busy} disabled={mfaToken ? code.trim().length < 6 : !email.trim() || !password} icon="arrowRight" height={54} style={{ flex: 1 }}>
                {mfaToken ? "Verify" : "Sign in"}
              </Btn>
              {mfaToken ? (
                <Btn kind="glass" onPress={() => (setMfaToken(null), setCode(""))} height={54}>
                  Back
                </Btn>
              ) : null}
            </View>
          ) : null}
        </View>

        <Pressable accessibilityRole="link" onPress={() => Linking.openURL(`${API_URL}/register`)} style={{ marginTop: 16, alignSelf: "center" }}>
          <T size={12} c={color.t2}>
            New to CommerceOS? Create your shop on the web.
          </T>
        </Pressable>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}
