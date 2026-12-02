import { View } from "react-native";
import { Loading } from "@/components/ui";
import { color } from "@/theme/tokens";

/** Shown for a moment while the stored session is read; the root layout then routes to sign-in or Home. */
export default function Start() {
  return (
    <View style={{ flex: 1, backgroundColor: color.bg, justifyContent: "center" }}>
      <Loading />
    </View>
  );
}
