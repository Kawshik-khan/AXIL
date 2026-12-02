import { View } from "react-native";
import Svg, { Circle, Defs, RadialGradient, Stop } from "react-native-svg";
import { color } from "@/theme/tokens";

/** The "Ask your shop" orb: a lilac sphere with a lime ring. */
export function Orb({ size = 40, ring = 3 }: { size?: number; ring?: number }) {
  return (
    <View style={{ width: size + ring * 2, height: size + ring * 2, borderRadius: 9999, backgroundColor: ring ? color.orbRing : "transparent", alignItems: "center", justifyContent: "center" }}>
      <Svg width={size} height={size} viewBox="0 0 100 100">
        <Defs>
          <RadialGradient id="orb" cx="34%" cy="28%" r="80%">
            <Stop offset="0%" stopColor={color.orbHi} />
            <Stop offset="36%" stopColor={color.orbMid} />
            <Stop offset="100%" stopColor={color.orbLow} />
          </RadialGradient>
        </Defs>
        <Circle cx={50} cy={50} r={50} fill="url(#orb)" />
      </Svg>
    </View>
  );
}
