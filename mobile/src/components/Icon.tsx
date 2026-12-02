import Svg, { Circle, Path, Rect } from "react-native-svg";
import { color } from "@/theme/tokens";

/** The design's line icons (24-unit grid, round caps). */
const PATHS: Record<string, string[]> = {
  home: ["M3 10.5 12 3l9 7.5V20a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z"],
  orders: ["M6 3h12v18l-3-2-3 2-3-2-3 2z", "M9 8h6M9 12h6M9 16h3"],
  inbox: ["M4 5h16v11H9l-5 4z", "M8 9.5h8M8 12.5h5"],
  bell: ["M6 16V11a6 6 0 0 1 12 0v5l1.5 2h-15z", "M10 20a2 2 0 0 0 4 0"],
  back: ["M15 5l-7 7 7 7"],
  chevronRight: ["M9 5l7 7-7 7"],
  chevronDown: ["M6 9l6 6 6-6"],
  arrowUpRight: ["M7 17L17 7M9 7h8v8"],
  arrowDownRight: ["M7 7l10 10M17 9v8H9"],
  arrowRight: ["M5 12h14M13 6l6 6-6 6"],
  arrowUp: ["M12 19V5M5 12l7-7 7 7"],
  search: ["M20 20l-4-4"],
  sort: ["M7 4v16M3 16l4 4 4-4M17 20V4M13 8l4-4 4 4"],
  truck: ["M3 8h13v9H3z", "M16 11h3l2 3v3h-5"],
  shield: ["M12 3l8 3v6c0 5-3.5 8-8 9-4.5-1-8-4-8-9V6z"],
  shieldCheck: ["M12 3l8 3v6c0 5-3.5 8-8 9-4.5-1-8-4-8-9V6z", "M9 12l2 2 4-4"],
  check: ["M5 12l5 5 9-10"],
  close: ["M6 6l12 12M18 6 6 18"],
  edit: ["M12 20h9", "M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4z"],
  mail: ["M4 7l8 6 8-6"],
  eye: ["M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12z"],
  fingerprint: ["M12 11v3a8 8 0 0 1-2 5", "M8 8.5a5 5 0 0 1 9 3V14a12 12 0 0 1-1 4", "M5 12a7 7 0 0 1 12-5", "M19 10a7 7 0 0 1 .5 4"],
  clock: ["M12 7v5l3 2"],
  chart: ["M5 20V11M11 20V5M17 20v-6M3 20h18"],
  card: ["M3 6h18v13H3zM3 10h18"],
  box: ["M3 7l9-4 9 4-9 4zM3 7v10l9 4 9-4V7M12 11v10"],
  plus: ["M12 5v14M5 12h14"],
  monitor: ["M8 20h16M12 16v4"],
  logout: ["M15 4h4v16h-4", "M10 8l-4 4 4 4M6 12h10"],
  refresh: ["M20 11a8 8 0 1 0-2.3 5.7", "M20 5v6h-6"],
  wifiOff: ["M2 2l20 20", "M8.5 16.5a5 5 0 0 1 7 0", "M5 12.5a10 10 0 0 1 5-2.7", "M19 12.5a10 10 0 0 0-2-1.6", "M12 20h.01"],
};

export type IconName = keyof typeof PATHS | "lock";

export function Icon({ name, size = 20, stroke = color.ink, width = 1.8 }: { name: IconName; size?: number; stroke?: string; width?: number }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={stroke} strokeWidth={width} strokeLinecap="round" strokeLinejoin="round">
      {name === "search" && <Circle cx={11} cy={11} r={7} />}
      {name === "clock" && <Circle cx={12} cy={12} r={9} />}
      {name === "eye" && <Circle cx={12} cy={12} r={3} />}
      {name === "truck" && (
        <>
          <Circle cx={7} cy={18} r={1.6} />
          <Circle cx={18} cy={18} r={1.6} />
        </>
      )}
      {name === "mail" && <Rect x={3} y={5} width={18} height={14} rx={3} />}
      {name === "monitor" && <Rect x={3} y={4} width={18} height={12} rx={2} />}
      {name === "lock" && (
        <>
          <Rect x={5} y={11} width={14} height={9} rx={2} />
          <Path d="M8 11V8a4 4 0 0 1 8 0v3" />
        </>
      )}
      {(PATHS[name] ?? []).map((d) => (
        <Path key={d} d={d} />
      ))}
    </Svg>
  );
}
