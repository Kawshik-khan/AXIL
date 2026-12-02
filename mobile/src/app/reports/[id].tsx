import { View } from "react-native";
import { router, useLocalSearchParams } from "expo-router";
import { api } from "@/api/client";
import type { GeneratedReport } from "@/api/types";
import { Orb } from "@/components/Orb";
import { Bar, ErrorCard, Header, Loading, OfflineBanner, Pill, Screen, T, Tile, s } from "@/components/ui";
import { clock, pct, taka } from "@/lib/format";
import { REPORTS } from "@/lib/reports";
import { useLoad } from "@/lib/useLoad";
import { color, tint, type Tint } from "@/theme/tokens";

type Obj = Record<string, unknown>;
const isObj = (v: unknown): v is Obj => typeof v === "object" && v !== null && !Array.isArray(v);
const SKIP = /(_date|_at|^period$|^currency$|^note$|^compared_with$|^tenant|_id$)/;
const SECTION_TONE: Tint[] = ["lilac", "mint", "peach", "sky", "lilacSoft", "rose"];

const label = (k: string) => {
  const t = k.replace(/_bdt$/, "").replace(/_/g, " ");
  return t.charAt(0).toUpperCase() + t.slice(1);
};
const value = (k: string, v: unknown) => (typeof v === "number" ? (/_bdt$/.test(k) ? taka(v) : /_pct$/.test(k) ? `${Math.round(v)}%` : v.toLocaleString("en-US", { maximumFractionDigits: 1 })) : String(v));

/** One list row: its first text field and its first money (or other number) field. */
function rowOf(item: Obj) {
  const name = Object.entries(item).find(([k, v]) => typeof v === "string" && !SKIP.test(k) && k !== "sku")?.[1] as string | undefined;
  const money = Object.entries(item).find(([k, v]) => typeof v === "number" && /_bdt$/.test(k));
  const num = money ?? Object.entries(item).find(([k, v]) => typeof v === "number" && !SKIP.test(k));
  return { name: name ?? "—", key: num?.[0] ?? "", n: (num?.[1] as number | undefined) ?? null };
}

function Section({ title, data, tone }: { title: string; data: Obj; tone: Tint }) {
  const t = tint[tone];
  const scalars = Object.entries(data).filter(([k, v]) => (typeof v === "number" || typeof v === "string") && !SKIP.test(k));
  const changes = Object.entries(data).filter(([k, v]) => isObj(v) && "change_pct" in v && /_change$/.test(k)) as Array<[string, Obj]>;
  const lists = Object.entries(data).filter(([, v]) => Array.isArray(v) && v.length && isObj(v[0])) as Array<[string, Obj[]]>;
  const [hero, ...rest] = scalars;
  return (
    <Tile tone={tone} radius={26} style={{ gap: 10, padding: 16 }}>
      <T size={13} weight="600" c={t.fg}>
        {title}
      </T>
      {hero ? (
        <View style={[s.row, { gap: 8, alignItems: "baseline", flexWrap: "wrap" }]}>
          <T size={30} weight="500" style={{ lineHeight: 36 }}>
            {value(hero[0], hero[1])}
          </T>
          <T size={12} c={t.fg}>
            {label(hero[0]).toLowerCase()}
          </T>
          {changes[0] ? <Pill bg={color.lime}>{`${pct(changes[0][1].change_pct as number | null)} vs before`}</Pill> : null}
        </View>
      ) : null}
      {rest.length ? (
        <View style={[s.row, { flexWrap: "wrap", gap: 8 }]}>
          {rest.slice(0, 6).map(([k, v]) => (
            <View key={k} style={{ backgroundColor: color.whiteGlass, borderRadius: 14, paddingVertical: 8, paddingHorizontal: 10, flexBasis: "47%", flexGrow: 1 }}>
              <T size={11} c={t.fg}>
                {label(k)}
              </T>
              <T size={16} weight="600">
                {value(k, v)}
              </T>
            </View>
          ))}
        </View>
      ) : null}
      {lists.map(([k, items]) => {
        const rows = items.slice(0, 5).map(rowOf);
        const max = Math.max(...rows.map((r) => r.n ?? 0), 1);
        return (
          <View key={k} style={{ gap: 8 }}>
            <T size={12} weight="600" c={t.fg}>
              {label(k)}
            </T>
            {rows.map((r, i) => (
              <View key={i} style={{ gap: 4 }}>
                <View style={s.row}>
                  <T size={13} style={{ flex: 1 }} lines={1}>
                    {r.name}
                  </T>
                  <T size={13} weight="600">
                    {r.n === null ? "" : value(r.key, r.n)}
                  </T>
                </View>
                <Bar pct={((r.n ?? 0) / max) * 100} fg={t.fg} />
              </View>
            ))}
          </View>
        );
      })}
    </Tile>
  );
}

export default function ReportDetail() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const rep = useLoad(() => api.get<{ report: GeneratedReport }>(`/api/v1/reports/generated/${encodeURIComponent(String(id))}`).then((r) => r.report), [id]);
  const r = rep.data;
  const sections = r ? (Object.entries(r.data).filter(([, v]) => isObj(v)) as Array<[string, Obj]>) : [];

  return (
    <Screen dock="none" onRefresh={rep.reload} refreshing={rep.refreshing}>
      {rep.offline ? <OfflineBanner since={rep.at} onRetry={rep.reload} /> : null}
      <Header title={r?.title ?? "Report"} sub={r ? `Sent ${clock(r.created_at)} · ${r.period.from_date === r.period.to_date ? r.period.from_date : `${r.period.from_date} – ${r.period.to_date}`}` : undefined} />
      {rep.loading ? <Loading /> : null}
      {!r && rep.error && !rep.offline ? <ErrorCard message={rep.error} onRetry={rep.reload} /> : null}
      {sections.map(([k, v], i) => (
        <Section key={k} title={label(k)} data={v} tone={i === 0 && r ? REPORTS[r.report_type].tone : SECTION_TONE[i % SECTION_TONE.length]} />
      ))}
      {r ? (
        <Tile tone="ink" radius={22} onPress={() => router.push({ pathname: "/assistant", params: { q: `Explain my ${REPORTS[r.report_type].name.toLowerCase()} for ${r.period.from_date}` } })} label="Ask your shop about this report" style={[s.row, { gap: 12, paddingVertical: 10 }]}>
          <Orb size={28} ring={3} />
          <T size={14} weight="600" c={color.white} style={{ flex: 1 }}>
            Ask why
          </T>
          <View style={{ height: 34, paddingHorizontal: 12, borderRadius: 9999, backgroundColor: color.lime, justifyContent: "center" }}>
            <T size={12} weight="600">
              Ask
            </T>
          </View>
        </Tile>
      ) : null}
    </Screen>
  );
}
