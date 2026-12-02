import { useState } from "react";
import { Alert, Pressable, ScrollView, View } from "react-native";
import { router } from "expo-router";
import { api, messageOf } from "@/api/client";
import type { ReportCadence, ReportType } from "@/api/types";
import { Icon } from "@/components/Icon";
import { Btn, Header, Screen, Segmented, Switch, T, Tile, s } from "@/components/ui";
import { WEEKDAYS, hourLabel, ordinal } from "@/lib/format";
import { REPORTS, scheduleWhen } from "@/lib/reports";
import { color, tint } from "@/theme/tokens";

function Stepper({ label, value, onMinus, onPlus }: { label: string; value: string; onMinus: () => void; onPlus: () => void }) {
  return (
    <View style={[s.row, { flex: 1, backgroundColor: color.card, borderRadius: 20, borderWidth: 1, borderColor: color.line, padding: 6, paddingLeft: 14, gap: 6 }]}>
      <View style={{ flex: 1 }}>
        <T size={11} c={color.t2}>
          {label}
        </T>
        <T size={15} weight="600">
          {value}
        </T>
      </View>
      <Pressable accessibilityRole="button" accessibilityLabel={`Earlier ${label}`} onPress={onMinus} style={{ width: 36, height: 36, borderRadius: 9999, backgroundColor: color.bg, alignItems: "center", justifyContent: "center" }}>
        <Icon name="back" size={16} width={2.2} />
      </Pressable>
      <Pressable accessibilityRole="button" accessibilityLabel={`Later ${label}`} onPress={onPlus} style={{ width: 36, height: 36, borderRadius: 9999, backgroundColor: color.bg, alignItems: "center", justifyContent: "center" }}>
        <Icon name="chevronRight" size={16} width={2.2} />
      </Pressable>
    </View>
  );
}

export default function NewSchedule() {
  const [type, setType] = useState<ReportType>("sales_summary");
  const [cadence, setCadence] = useState<ReportCadence>("daily");
  const [weekday, setWeekday] = useState(0);
  const [dom, setDom] = useState(1);
  const [hour, setHour] = useState(21);
  const [push, setPush] = useState(true);
  const [busy, setBusy] = useState(false);

  const save = async () => {
    setBusy(true);
    try {
      await api.post("/api/v1/reports/schedules", {
        report_type: type,
        cadence,
        weekday: cadence === "weekly" ? weekday : null,
        day_of_month: cadence === "monthly" ? dom : null,
        local_hour: hour,
        push,
      });
      router.back();
    } catch (err) {
      Alert.alert("Couldn't save", messageOf(err));
    } finally {
      setBusy(false);
    }
  };

  const section = (n: string) => (
    <T size={12} weight="600" c={color.t2} style={{ marginHorizontal: 4, marginTop: 6, letterSpacing: 0.7 }}>
      {n}
    </T>
  );

  return (
    <Screen
      dock={false}
      footer={
        <View style={{ paddingHorizontal: 16, paddingTop: 10, paddingBottom: 28, gap: 8, backgroundColor: color.bg, borderTopWidth: 1, borderTopColor: color.line }}>
          <T size={12} c={color.t2} style={{ textAlign: "center" }}>
            {REPORTS[type].name} · {scheduleWhen({ cadence, weekday, day_of_month: dom, local_hour: hour })}
            {push ? " · Push" : ""}
          </T>
          <Btn onPress={save} busy={busy} icon="check" height={52}>
            Save schedule
          </Btn>
        </View>
      }
    >
      <Header title="New schedule" />
      {section("1 · WHICH REPORT")}
      <View style={[s.grid2, { flexWrap: "wrap" }]}>
        {(Object.keys(REPORTS) as ReportType[]).map((k) => {
          const r = REPORTS[k];
          const on = k === type;
          return (
            <Tile key={k} tone={r.tone} onPress={() => setType(k)} label={r.name} style={{ flexBasis: "47%", flexGrow: 1, minHeight: 92, gap: 4, borderWidth: 2, borderColor: on ? color.action : "transparent" }}>
              <View style={s.between}>
                <T size={14} weight="600">
                  {r.name}
                </T>
                <View style={{ width: 20, height: 20, borderRadius: 9999, backgroundColor: on ? color.action : "transparent", borderWidth: on ? 0 : 2, borderColor: tint[r.tone].fg, alignItems: "center", justifyContent: "center" }}>
                  {on ? <Icon name="check" size={12} stroke={color.lime} width={3} /> : null}
                </View>
              </View>
              <T size={12} c={tint[r.tone].fg}>
                {r.hint}
              </T>
            </Tile>
          );
        })}
      </View>

      {section("2 · WHEN")}
      <Segmented
        value={cadence}
        onChange={setCadence}
        options={[
          { id: "daily", label: "Daily" },
          { id: "weekly", label: "Weekly" },
          { id: "monthly", label: "Monthly" },
        ]}
      />
      {cadence === "weekly" ? (
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 6 }}>
          {WEEKDAYS.map((d, i) => (
            <Pressable key={d} accessibilityRole="button" accessibilityState={{ selected: i === weekday }} onPress={() => setWeekday(i)} style={{ height: 40, paddingHorizontal: 14, borderRadius: 9999, justifyContent: "center", backgroundColor: i === weekday ? color.action : color.card, borderWidth: 1, borderColor: color.line }}>
              <T size={13} weight="600" c={i === weekday ? color.white : color.ink}>
                {d.slice(0, 3)}
              </T>
            </Pressable>
          ))}
        </ScrollView>
      ) : null}
      <View style={s.grid2}>
        {cadence === "monthly" ? <Stepper label="Day" value={ordinal(dom)} onMinus={() => setDom(dom <= 1 ? 28 : dom - 1)} onPlus={() => setDom(dom >= 28 ? 1 : dom + 1)} /> : null}
        <Stepper label="Time" value={hourLabel(hour)} onMinus={() => setHour((hour + 23) % 24)} onPlus={() => setHour((hour + 1) % 24)} />
      </View>

      {section("3 · SEND TO")}
      <Tile style={[s.row, { gap: 12 }]}>
        <View style={{ flex: 1 }}>
          <T size={14} weight="600">
            In the app
          </T>
          <T size={12} c={color.t2}>
            Always · Reports screen
          </T>
        </View>
        <Icon name="check" size={18} stroke={color.mintInk} width={2.4} />
      </Tile>
      <Tile tone={push ? "lime" : "card"} style={[s.row, { gap: 12 }]}>
        <View style={{ flex: 1 }}>
          <T size={14} weight="600">
            Push notification
          </T>
          <T size={12} c={push ? color.limeInk : color.t2}>
            To your signed-in phones
          </T>
        </View>
        <Switch on={push} onToggle={() => setPush(!push)} label="Push notification" />
      </Tile>
    </Screen>
  );
}
