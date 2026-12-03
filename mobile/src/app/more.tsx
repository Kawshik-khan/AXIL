import { useEffect, useState } from "react";
import { Alert, Linking, Pressable, View } from "react-native";
import { router } from "expo-router";
import * as LocalAuthentication from "expo-local-authentication";
import { API_URL, api, messageOf } from "@/api/client";
import type { MobileSessionRow, PushDevice } from "@/api/types";
import { useSession } from "@/auth/session";
import { Icon } from "@/components/Icon";
import { Btn, Header, Pill, Screen, Switch, T, Tile, s } from "@/components/ui";
import { initials, when } from "@/lib/format";
import { useLoad } from "@/lib/useLoad";
import { color } from "@/theme/tokens";

const PUSH_ALERTS: Array<{ key: string; name: string }> = [
  { key: "new_order_high_value", name: "High-value orders" },
  { key: "payment_failed", name: "Failed payments" },
  { key: "chat_escalated", name: "Customer asks for a person" },
  { key: "low_stock", name: "Low stock" },
  { key: "daily_summary", name: "Daily summary" },
  { key: "failed_deliveries", name: "Failed deliveries" },
  { key: "cod_weekly", name: "Weekly COD check" },
];

const WEB_ONLY = ["Products", "Prices", "Campaigns", "Refunds", "Team"];

export default function More() {
  const { profile, biometricUnlock, setBiometricUnlock, signOut } = useSession();
  const sessions = useLoad(() => api.get<{ sessions: MobileSessionRow[] }>("/api/v1/auth/mobile/sessions").then((r) => r.sessions));
  const device = useLoad(() => api.get<{ device: PushDevice | null }>("/api/v1/notifications/devices/current").then((r) => r.device));
  const [bioReady, setBioReady] = useState(false);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    (async () => setBioReady((await LocalAuthentication.hasHardwareAsync()) && (await LocalAuthentication.isEnrolledAsync())))();
  }, []);

  const toggleBio = async () => {
    if (!biometricUnlock) {
      const r = await LocalAuthentication.authenticateAsync({ promptMessage: "Turn on fingerprint unlock" });
      if (!r.success) return;
    }
    await setBiometricUnlock(!biometricUnlock);
  };

  const toggleAlert = async (key: string) => {
    const d = device.data;
    if (!d) return;
    const muted = d.muted_alerts.includes(key) ? d.muted_alerts.filter((k) => k !== key) : [...d.muted_alerts, key];
    setSaving(true);
    try {
      const r = await api.patch<{ device: PushDevice }>("/api/v1/notifications/devices/current", { muted_alerts: muted });
      device.setData(() => r.device);
    } catch (err) {
      Alert.alert("Couldn't change it", messageOf(err));
    } finally {
      setSaving(false);
    }
  };

  const confirmSignOut = () =>
    Alert.alert("Sign out of this phone?", "You'll need your password to sign in again.", [
      { text: "Stay signed in", style: "cancel" },
      { text: "Sign out", style: "destructive", onPress: () => signOut() },
    ]);

  const list = sessions.data ?? [];
  const role = profile ? profile.role.charAt(0) + profile.role.slice(1).toLowerCase() : "";
  const d = device.data;

  return (
    <Screen dock="none" onRefresh={() => (sessions.reload(), device.reload())} refreshing={sessions.refreshing}>
      <Header title="Account" />

      <Tile tone="lime" radius={28} style={[s.row, { gap: 14, padding: 16 }]}>
        <View style={{ width: 56, height: 56, borderRadius: 9999, backgroundColor: color.action, alignItems: "center", justifyContent: "center" }}>
          <T size={18} weight="600" c={color.lime}>
            {initials(profile?.user.name)}
          </T>
        </View>
        <View style={{ flex: 1, gap: 2 }}>
          <T size={18} weight="600">
            {profile?.user.name ?? ""}
          </T>
          <T size={13} c={color.limeInk}>
            {role} · {profile?.tenant.name ?? ""}
          </T>
          <T size={12} c={color.limeInk} lines={1}>
            {profile?.user.email ?? ""}
          </T>
        </View>
      </Tile>

      <View style={s.grid2}>
        <Tile tone={biometricUnlock ? "mint" : "card"} style={{ flex: 1, gap: 8 }}>
          <View style={s.between}>
            <Icon name="fingerprint" size={20} stroke={biometricUnlock ? color.mintInk : color.t2} />
            <Switch on={biometricUnlock} onToggle={toggleBio} label="Fingerprint unlock" trackOn={color.mintInk} />
          </View>
          <T size={14} weight="600">
            Fingerprint unlock
          </T>
          <T size={12} c={color.t2}>
            {bioReady ? (biometricUnlock ? "On" : "Off") : "Not set up on this phone"}
          </T>
        </Tile>
        <Tile tone="lilacSoft" style={{ flex: 1, gap: 8 }}>
          <Icon name="monitor" size={20} stroke={color.lilacInk} />
          <T size={14} weight="600">
            Signed-in phones
          </T>
          <T size={12} c={color.lilacInk}>
            {sessions.data ? `${list.length} · this one${list.length > 1 ? ` + ${list.length - 1}` : ""}` : "…"}
          </T>
        </Tile>
      </View>

      {list.length > 1 ? (
        <Tile style={{ gap: 8 }}>
          {list.map((m) => (
            <View key={m.id} style={[s.row, { gap: 8 }]}>
              <T size={13} weight={m.current ? "600" : "400"} style={{ flex: 1 }} lines={1}>
                {m.device_name}
                {m.current ? " · this phone" : ""}
              </T>
              <T size={12} c={color.t2}>
                {when(m.last_used_at)}
              </T>
            </View>
          ))}
          <T size={11} c={color.t2}>
            Sign other phones out from the web (Settings → Security).
          </T>
        </Tile>
      ) : null}

      <T size={12} weight="600" c={color.t2} style={{ marginHorizontal: 4, marginTop: 6, letterSpacing: 0.7 }}>
        PUSH ALERTS ON THIS PHONE
      </T>
      {d ? (
        PUSH_ALERTS.map((a) => {
          const on = !d.muted_alerts.includes(a.key);
          return (
            <Tile key={a.key} tone={on ? "lime" : "card"} style={[s.row, { gap: 12, paddingVertical: 10 }]}>
              <T size={14} weight="500" style={{ flex: 1 }}>
                {a.name}
              </T>
              <Switch on={on} onToggle={() => (saving ? null : toggleAlert(a.key))} label={a.name} />
            </Tile>
          );
        })
      ) : (
        <Tile tone="soft">
          <T size={13} c={color.t2}>
            {device.loading ? "…" : "Push isn't set up on this phone yet. Alerts still show in the Alerts tab."}
          </T>
        </Tile>
      )}

      <Tile onPress={() => router.push("/reports")} label="Scheduled reports" style={[s.row, { gap: 12, paddingVertical: 12 }]}>
        <Icon name="chart" size={18} stroke={color.lilacInk} />
        <T size={14} weight="500" style={{ flex: 1 }}>
          Scheduled reports
        </T>
        <Icon name="chevronRight" size={16} stroke={color.t2} width={2} />
      </Tile>

      <Tile tone="soft" style={{ gap: 10 }}>
        <T size={13} weight="600">
          Managed on the web
        </T>
        <View style={[s.row, { gap: 6, flexWrap: "wrap" }]}>
          {WEB_ONLY.map((w) => (
            <Pill key={w} bg={color.card}>
              {w}
            </Pill>
          ))}
        </View>
        <Pressable accessibilityRole="link" onPress={() => Linking.openURL(API_URL)}>
          <T size={12} c={color.lilacInk} weight="500">
            Open CommerceOS on the web →
          </T>
        </Pressable>
      </Tile>

      <Btn kind="rose" onPress={confirmSignOut} icon="logout" height={52}>
        Sign out of this phone
      </Btn>
    </Screen>
  );
}
