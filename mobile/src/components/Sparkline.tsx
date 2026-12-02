import Svg, { Circle, Path, Polyline } from "react-native-svg";
import { color } from "@/theme/tokens";

/** Cumulative sales through the day: the line only rises, ending at the latest hour with sales. */
export function Sparkline({ values, width, height = 34 }: { values: number[]; width: number; height?: number }) {
  const lastHour = Math.max(0, values.reduce((last, v, i) => (v > 0 ? i : last), -1), Math.min(new Date().getHours(), values.length - 1));
  const series: number[] = [];
  let sum = 0;
  for (let i = 0; i <= lastHour; i++) series.push((sum += values[i] ?? 0));
  if (series.length < 2) series.unshift(0);
  const max = Math.max(...series, 1);
  const w = width - 8;
  const pts = series.map((v, i) => [(i / (series.length - 1)) * w, height - 4 - (v / max) * (height - 8)] as const);
  const line = pts.map(([x, y]) => `${x.toFixed(1)},${y.toFixed(1)}`).join(" ");
  const area = `M0 ${height} L${pts.map(([x, y]) => `${x.toFixed(1)} ${y.toFixed(1)}`).join(" L")} L${w} ${height} Z`;
  const [lx, ly] = pts[pts.length - 1];
  return (
    <Svg width={width} height={height}>
      <Path d={area} fill={color.lilacFill} />
      <Polyline points={line} stroke={color.lilacInk} strokeWidth={2.4} strokeLinecap="round" strokeLinejoin="round" fill="none" />
      <Circle cx={lx} cy={ly} r={4} fill={color.lilacInk} />
    </Svg>
  );
}
