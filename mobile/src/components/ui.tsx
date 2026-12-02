import type { ReactNode } from "react";
import { ActivityIndicator, Pressable, RefreshControl, ScrollView, StyleSheet, Text, View, type StyleProp, type TextStyle, type ViewStyle } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { router } from "expo-router";
import { color, tint as tints, type Tint } from "@/theme/tokens";
import { Icon, type IconName } from "./Icon";
import { Dock, DOCK_SPACE, type DockTab } from "./Dock";

export function T({ children, size = 14, weight = "400", c = color.ink, style, lines }: { children: ReactNode; size?: number; weight?: TextStyle["fontWeight"]; c?: string; style?: StyleProp<TextStyle>; lines?: number }) {
  return (
    <Text numberOfLines={lines} style={[{ fontSize: size, lineHeight: Math.round(size * 1.3), fontWeight: weight, color: c }, style]}>
      {children}
    </Text>
  );
}

/** A screen: safe area, pull to refresh, room for the floating dock. */
export function Screen({
  children,
  dock,
  onRefresh,
  refreshing = false,
  scroll = true,
  footer,
}: {
  children: ReactNode;
  dock?: DockTab | "none" | false;
  onRefresh?: () => void;
  refreshing?: boolean;
  scroll?: boolean;
  footer?: ReactNode;
}) {
  const insets = useSafeAreaInsets();
  const bottom = dock === false ? insets.bottom + 16 : DOCK_SPACE + insets.bottom;
  return (
    <View style={{ flex: 1, backgroundColor: color.bg }}>
      {scroll ? (
        <ScrollView
          contentContainerStyle={{ paddingTop: insets.top + 8, paddingHorizontal: 16, paddingBottom: bottom, gap: 10 }}
          refreshControl={onRefresh ? <RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={color.lilacInk} /> : undefined}
          keyboardShouldPersistTaps="handled"
        >
          {children}
        </ScrollView>
      ) : (
        <View style={{ flex: 1, paddingTop: insets.top + 8 }}>{children}</View>
      )}
      {footer}
      {dock !== false && dock !== undefined ? <Dock active={dock} /> : null}
    </View>
  );
}

export function RoundButton({ icon, onPress, label, size = 44, bg = color.card, fg = color.ink, border = true }: { icon: IconName; onPress: () => void; label: string; size?: number; bg?: string; fg?: string; border?: boolean }) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      onPress={onPress}
      style={({ pressed }) => [{ width: size, height: size, borderRadius: 9999, backgroundColor: bg, alignItems: "center", justifyContent: "center", borderWidth: border ? 1 : 0, borderColor: color.line, opacity: pressed ? 0.7 : 1 }]}
    >
      <Icon name={icon} size={20} stroke={fg} width={2} />
    </Pressable>
  );
}

export function goBack() {
  if (router.canGoBack()) router.back();
  else router.replace("/home");
}

export function Header({ title, sub, back = true, right, big = false }: { title: string; sub?: string; back?: boolean; right?: ReactNode; big?: boolean }) {
  return (
    <View style={{ flexDirection: "row", alignItems: "center", gap: 12, paddingHorizontal: 4 }}>
      {back ? <RoundButton icon="back" label="Back" onPress={goBack} /> : null}
      <View style={{ flex: 1 }}>
        <T size={big ? 30 : 26} weight="500" style={{ letterSpacing: -0.5, lineHeight: big ? 38 : 32 }}>
          {title}
        </T>
        {sub ? (
          <T size={13} c={color.t2}>
            {sub}
          </T>
        ) : null}
      </View>
      {right}
    </View>
  );
}

export function Pill({ children, bg = color.whiteGlass, fg = color.ink, style }: { children: ReactNode; bg?: string; fg?: string; style?: StyleProp<ViewStyle> }) {
  return (
    <View style={[{ alignSelf: "flex-start", backgroundColor: bg, paddingHorizontal: 9, paddingVertical: 3, borderRadius: 9999 }, style]}>
      <T size={11} weight="600" c={fg}>
        {children}
      </T>
    </View>
  );
}

/** A bento tile. With onPress it is a button. */
export function Tile({
  children,
  tone = "card",
  onPress,
  style,
  label,
  radius = 24,
}: {
  children: ReactNode;
  tone?: Tint | "ink" | "soft";
  onPress?: () => void;
  style?: StyleProp<ViewStyle>;
  label?: string;
  radius?: number;
}) {
  const bg = tone === "ink" ? color.action : tone === "soft" ? color.soft : tints[tone].bg;
  const base: ViewStyle = {
    backgroundColor: bg,
    borderRadius: radius,
    padding: 14,
    borderWidth: tone === "card" ? 1 : tone === "soft" ? 1 : 0,
    borderColor: color.line,
    borderStyle: tone === "soft" ? "dashed" : "solid",
  };
  if (!onPress) return <View style={[base, style]}>{children}</View>;
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={label} onPress={onPress} style={({ pressed }) => [base, style, { opacity: pressed ? 0.85 : 1, transform: [{ scale: pressed ? 0.985 : 1 }] }]}>
      {children}
    </Pressable>
  );
}

export function Btn({
  children,
  onPress,
  kind = "ink",
  disabled,
  busy,
  icon,
  style,
  height = 46,
}: {
  children: ReactNode;
  onPress: () => void;
  kind?: "ink" | "lime" | "ghost" | "glass" | "rose";
  disabled?: boolean;
  busy?: boolean;
  icon?: IconName;
  style?: StyleProp<ViewStyle>;
  height?: number;
}) {
  const bg = { ink: color.action, lime: color.lime, ghost: color.card, glass: color.whiteStrong, rose: color.rose }[kind];
  const fg = { ink: color.white, lime: color.ink, ghost: color.ink, glass: color.ink, rose: color.roseInk }[kind];
  return (
    <Pressable
      accessibilityRole="button"
      disabled={disabled || busy}
      onPress={onPress}
      style={({ pressed }) => [
        { height, borderRadius: 9999, backgroundColor: bg, flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 8, paddingHorizontal: 16, borderWidth: kind === "ghost" ? 1 : 0, borderColor: color.line2, opacity: disabled ? 0.45 : pressed ? 0.8 : 1 },
        style,
      ]}
    >
      {busy ? <ActivityIndicator color={fg} /> : <T size={14} weight="600" c={fg}>{children}</T>}
      {icon && !busy ? <Icon name={icon} size={16} stroke={kind === "ink" ? color.signal : fg} width={2.2} /> : null}
    </Pressable>
  );
}

export function Loading() {
  return (
    <View style={{ paddingVertical: 80, alignItems: "center" }}>
      <ActivityIndicator color={color.lilacInk} />
    </View>
  );
}

export function ErrorCard({ message, onRetry }: { message: string; onRetry?: () => void }) {
  return (
    <Tile tone="rose" style={{ gap: 10 }}>
      <T size={14} weight="600" c={color.roseInk}>
        {message}
      </T>
      {onRetry ? (
        <Btn kind="glass" onPress={onRetry} height={40} style={{ alignSelf: "flex-start" }}>
          Try again
        </Btn>
      ) : null}
    </Tile>
  );
}

export function Empty({ title, body }: { title: string; body?: string }) {
  return (
    <Tile tone="soft" style={{ alignItems: "center", paddingVertical: 28, gap: 6 }}>
      <T size={15} weight="600">
        {title}
      </T>
      {body ? (
        <T size={13} c={color.t2} style={{ textAlign: "center" }}>
          {body}
        </T>
      ) : null}
    </Tile>
  );
}

export function OfflineBanner({ since, onRetry }: { since: number | null; onRetry: () => void }) {
  const t = since ? new Date(since) : null;
  return (
    <View style={{ flexDirection: "row", alignItems: "center", gap: 10, backgroundColor: color.action, borderRadius: 22, paddingVertical: 8, paddingLeft: 14, paddingRight: 8 }}>
      <Icon name="wifiOff" size={18} stroke={color.signal} />
      <View style={{ flex: 1 }}>
        <T size={13} weight="600" c={color.white}>
          You're offline
        </T>
        <T size={12} c={color.whiteMuted}>
          {t ? `Showing figures from ${t.getHours() % 12 || 12}:${String(t.getMinutes()).padStart(2, "0")} ${t.getHours() < 12 ? "AM" : "PM"}` : "Nothing loaded yet"}
        </T>
      </View>
      <Btn kind="lime" onPress={onRetry} height={34}>
        Retry
      </Btn>
    </View>
  );
}

/** A segmented choice in a white track (Daily / Weekly / Monthly). */
export function Segmented<K extends string>({ options, value, onChange }: { options: Array<{ id: K; label: string }>; value: K; onChange: (k: K) => void }) {
  return (
    <View style={{ flexDirection: "row", backgroundColor: color.card, borderRadius: 9999, padding: 4, borderWidth: 1, borderColor: color.line }}>
      {options.map((o) => {
        const on = o.id === value;
        return (
          <Pressable key={o.id} accessibilityRole="button" accessibilityState={{ selected: on }} onPress={() => onChange(o.id)} style={{ flex: 1, height: 40, borderRadius: 9999, alignItems: "center", justifyContent: "center", backgroundColor: on ? color.action : "transparent" }}>
            <T size={13} weight="600" c={on ? color.white : color.ink}>
              {o.label}
            </T>
          </Pressable>
        );
      })}
    </View>
  );
}

export function Switch({ on, onToggle, label, trackOn = color.action }: { on: boolean; onToggle: () => void; label: string; trackOn?: string }) {
  return (
    <Pressable accessibilityRole="switch" accessibilityLabel={label} accessibilityState={{ checked: on }} onPress={onToggle} hitSlop={8}>
      <View style={{ width: 46, height: 28, borderRadius: 9999, backgroundColor: on ? trackOn : color.switchOff, padding: 3, alignItems: on ? "flex-end" : "flex-start" }}>
        <View style={{ width: 22, height: 22, borderRadius: 9999, backgroundColor: color.white }} />
      </View>
    </Pressable>
  );
}

/** A thin progress bar on a tinted tile. */
export function Bar({ pct, fg, h = 6, track = color.whiteGlass }: { pct: number; fg: string; h?: number; track?: string }) {
  return (
    <View style={{ height: h, borderRadius: 9999, backgroundColor: track, overflow: "hidden" }}>
      <View style={{ height: h, width: `${Math.max(3, Math.min(100, pct))}%`, borderRadius: 9999, backgroundColor: fg }} />
    </View>
  );
}

export const s = StyleSheet.create({
  row: { flexDirection: "row", alignItems: "center" },
  between: { flexDirection: "row", alignItems: "center", justifyContent: "space-between" },
  grid2: { flexDirection: "row", gap: 10 },
});
