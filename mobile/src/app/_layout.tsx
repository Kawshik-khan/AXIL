import { useEffect } from "react";
import { Stack, router, useSegments } from "expo-router";
import { StatusBar } from "expo-status-bar";
import { SessionProvider, useSession } from "@/auth/session";
import { color } from "@/theme/tokens";

/** Sends a signed-out (or locked) phone to sign in, and a signed-in one away from it. */
function Gate() {
  const { status } = useSession();
  const segments = useSegments();
  useEffect(() => {
    if (status === "loading") return;
    const onLogin = segments[0] === "login";
    if (status !== "signed_in" && !onLogin) router.replace("/login");
    if (status === "signed_in" && (onLogin || !segments[0])) router.replace("/home");
  }, [status, segments]);
  return (
    <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: color.bg }, animation: "slide_from_right" }}>
      <Stack.Screen name="index" />
      <Stack.Screen name="login" options={{ animation: "fade" }} />
      <Stack.Screen name="home" options={{ animation: "fade" }} />
      <Stack.Screen name="orders/index" options={{ animation: "fade" }} />
      <Stack.Screen name="inbox/index" options={{ animation: "fade" }} />
      <Stack.Screen name="alerts" options={{ animation: "fade" }} />
      <Stack.Screen name="assistant" options={{ animation: "slide_from_bottom" }} />
    </Stack>
  );
}

export default function RootLayout() {
  return (
    <SessionProvider>
      <StatusBar style="dark" />
      <Gate />
    </SessionProvider>
  );
}
