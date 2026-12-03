import { useState } from "react";
import { Alert, View } from "react-native";
import { router } from "expo-router";
import { api, messageOf } from "@/api/client";
import type { GeneratedReportRow, ReportSchedule } from "@/api/types";
import { Icon } from "@/components/Icon";
import { Btn, Empty, ErrorCard, Header, Loading, OfflineBanner, Pill, Screen, Switch, T, Tile, s } from "@/components/ui";
import { when } from "@/lib/format";
import { REPORTS, scheduleWhen } from "@/lib/reports";
import { useLoad } from "@/lib/useLoad";
import { color, tint } from "@/theme/tokens";

const fmtDate = (d: string) => new Date(d + "T00:00:00").toLocaleDateString("en-GB", { weekday: "short", day: "numeric", month: "short" });

export default function Reports() {
  const generated = useLoad(() => api.get<{ reports: GeneratedReportRow[] }>("/api/v1/reports/generated?limit=20").then((r) => r.reports));
  const schedules = useLoad(() => api.get<{ schedules: ReportSchedule[] }>("/api/v1/reports/schedules").then((r) => r.schedules));
  const [busy, setBusy] = useState<string | null>(null);

  const toggle = async (sc: ReportSchedule) => {
    setBusy(sc.id);
    try {
      const r = await api.patch<{ schedule: ReportSchedule }>(`/api/v1/reports/schedules/${encodeURIComponent(sc.id)}`, { enabled: !sc.enabled });
      schedules.setData((d) => (d ? d.map((x) => (x.id === sc.id ? r.schedule : x)) : d));
    } catch (err) {
      Alert.alert("Couldn't change it", messageOf(err));
    } finally {
      setBusy(null);
    }
  };

  const reports = generated.data ?? [];
  const [latest, ...older] = reports;
  const list = schedules.data ?? [];
  const next = list.filter((x) => x.enabled).sort((a, b) => a.next_run_at.localeCompare(b.next_run_at))[0];
  const offline = generated.offline || schedules.offline;

  return (
    <Screen
      dock="none"
      onRefresh={() => {
        generated.reload();
        schedules.reload();
      }}
      refreshing={generated.refreshing || schedules.refreshing}
    >
      {offline ? <OfflineBanner since={generated.at} onRetry={generated.reload} /> : null}
      <Header
        title="Reports"
        right={
          <Btn onPress={() => router.push("/reports/new")} height={44} icon="plus">
            New
          </Btn>
        }
      />
      {generated.loading ? <Loading /> : null}
      {generated.error && !generated.data && !offline ? <ErrorCard message={generated.error} onRetry={generated.reload} /> : null}

      {latest ? (
        <Tile tone={REPORTS[latest.report_type].tone} radius={28} onPress={() => router.push({ pathname: "/reports/[id]", params: { id: latest.id } })} label={`Latest report: ${latest.title ?? REPORTS[latest.report_type].name}`} style={{ gap: 6, padding: 16 }}>
          <View style={s.between}>
            <T size={13} weight="500" c={tint[REPORTS[latest.report_type].tone].fg}>
              Latest · {latest.title ?? REPORTS[latest.report_type].name}
            </T>
            <Icon name="arrowUpRight" size={18} stroke={tint[REPORTS[latest.report_type].tone].fg} width={2} />
          </View>
          <T size={22} weight="500" style={{ lineHeight: 28 }}>
            {latest.headline}
          </T>
          <Pill>{latest.period.from_date === latest.period.to_date ? fmtDate(latest.period.from_date) : `${fmtDate(latest.period.from_date)} – ${fmtDate(latest.period.to_date)}`}</Pill>
        </Tile>
      ) : generated.data ? (
        <Empty title="No reports yet" body="Schedule one below. It's built at the time you pick, in your shop's time zone." />
      ) : null}

      {older.length ? (
        <View style={s.grid2}>
          {older.slice(0, 2).map((r) => (
            <Tile key={r.id} onPress={() => router.push({ pathname: "/reports/[id]", params: { id: r.id } })} label={r.title ?? REPORTS[r.report_type].name} style={{ flex: 1, gap: 4 }}>
              <T size={12} c={color.t2} lines={1}>
                {REPORTS[r.report_type].name} · {fmtDate(r.period.to_date)}
              </T>
              <T size={14} weight="600" lines={2}>
                {r.headline}
              </T>
              <T size={11} c={color.t2}>
                {when(r.created_at)}
              </T>
            </Tile>
          ))}
        </View>
      ) : null}
      {older.slice(2).map((r) => (
        <Tile key={r.id} onPress={() => router.push({ pathname: "/reports/[id]", params: { id: r.id } })} label={r.title ?? REPORTS[r.report_type].name} style={[s.row, { gap: 10, paddingVertical: 10 }]}>
          <View style={{ flex: 1 }}>
            <T size={13} weight="500" lines={1}>
              {r.headline}
            </T>
            <T size={11} c={color.t2}>
              {REPORTS[r.report_type].name} · {fmtDate(r.period.to_date)}
            </T>
          </View>
          <Icon name="chevronRight" size={16} stroke={color.t2} width={2} />
        </Tile>
      ))}

      {next ? (
        <Tile tone="ink" style={[s.row, { gap: 10, paddingVertical: 12 }]}>
          <Icon name="clock" size={18} stroke={color.lime} width={2} />
          <T size={13} c={color.white} style={{ flex: 1 }}>
            Next: {REPORTS[next.report_type].name} · {when(next.next_run_at)}
          </T>
        </Tile>
      ) : null}

      <T size={12} weight="600" c={color.t2} style={{ marginHorizontal: 4, marginTop: 6, letterSpacing: 0.7 }}>
        SCHEDULED · {list.filter((x) => x.enabled).length} ON
      </T>
      {schedules.data && !list.length ? <Empty title="Nothing scheduled" body="Tap New to get a daily summary at 9 PM, a weekly sales report and more." /> : null}
      {list.map((sc) => {
        const r = REPORTS[sc.report_type];
        return (
          <Tile key={sc.id} style={[s.row, { gap: 12, opacity: sc.enabled ? 1 : 0.6 }]}>
            <View style={{ width: 44, height: 44, borderRadius: 14, backgroundColor: tint[r.tone].bg, alignItems: "center", justifyContent: "center" }}>
              <Icon name="chart" size={18} stroke={tint[r.tone].fg} />
            </View>
            <View style={{ flex: 1, gap: 2 }}>
              <T size={14} weight="600">
                {r.name}
              </T>
              <T size={12} c={color.t2}>
                {scheduleWhen(sc)}
              </T>
              <T size={11} c={sc.disabled_reason ? color.roseInk : color.t2}>
                {sc.disabled_reason ? "Turned off: you no longer see this data" : `In the app${sc.push ? " · Push" : ""}`}
              </T>
            </View>
            <Switch on={sc.enabled} onToggle={() => (busy ? null : toggle(sc))} label={`${r.name} is ${sc.enabled ? "on" : "off"}`} />
          </Tile>
        );
      })}
      <T size={12} c={color.t2} style={{ textAlign: "center", marginTop: 4 }}>
        Reports use your shop's time zone. Each one only shows what your role can see.
      </T>
    </Screen>
  );
}
