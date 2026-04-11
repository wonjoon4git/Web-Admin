import "@/polyfills";
import { Stack, SplashScreen, useRouter, useSegments } from "expo-router";
import { StatusBar } from "expo-status-bar";
import { useEffect, useState } from "react";
import { StyleSheet, View } from "react-native";
import { GestureHandlerRootView } from "react-native-gesture-handler";
import { useFonts } from "expo-font";
import * as Font from "expo-font";
import { Feather } from "@expo/vector-icons";
import { AuthProvider, useAuth } from "@/contexts/AuthContext";
import { UnreadCountProvider } from "@/contexts/UnreadCountContext";
import { NotificationProvider } from "@/contexts/NotificationContext";
import { AppSplash } from "@/components/AppSplash";
import { usePushNotifications, useRequestPushPermissionOnLaunch } from "@/hooks/usePushNotifications";

SplashScreen.preventAutoHideAsync();

function AppGate() {
  const { token, isLoading } = useAuth();
  const router = useRouter();
  const segments = useSegments();
  const [splashDone, setSplashDone] = useState(false);
  usePushNotifications();

  useEffect(() => {
    SplashScreen.hideAsync();
  }, []);

  useEffect(() => {
    if (isLoading) return;
    const inAuthGroup = segments[0] === "login" || segments[0] === "register";
    if (!token && !inAuthGroup) {
      router.replace("/login");
    } else if (token && inAuthGroup) {
      router.replace("/(tabs)");
    }
  }, [token, isLoading, segments]);

  if (isLoading) {
    return <View style={{ flex: 1, backgroundColor: "#2DB25E" }} />;
  }

  return (
    <>
      <StatusBar style={token && !splashDone ? "light" : "dark"} />
      <Stack screenOptions={{ headerShown: false }}>
        <Stack.Screen name="(tabs)" />
        <Stack.Screen name="login" />
        <Stack.Screen name="register" />
        <Stack.Screen name="pending-reservations" />
        <Stack.Screen name="in-progress" />
        <Stack.Screen name="completed-repairs" />
        <Stack.Screen name="reservation/[id]" />
        <Stack.Screen name="repair-result/[id]" />
        <Stack.Screen name="repair-content/[id]" />
        <Stack.Screen name="chat/[roomId]" />
        <Stack.Screen name="notifications" />
      </Stack>
      {token && !splashDone && <AppSplash onDone={() => setSplashDone(true)} />}
    </>
  );
}

function PushPermissionGate() {
  useRequestPushPermissionOnLaunch();
  return null;
}

export default function RootLayout() {
  const [featherReady, setFeatherReady] = useState(false);
  const [customFontsLoaded, customFontError] = useFonts({
    "YeongdoOTF-Heavy": require("../assets/fonts/YeongdoOTF-Heavy.otf"),
    "YeongdoOTF-Bold": require("../assets/fonts/YeongdoOTF-Bold.otf"),
  });

  useEffect(() => {
    Font.loadAsync({ ...Feather.font })
      .then(() => setFeatherReady(true))
      .catch(() => {
        // Expo Go pre-bundles Feather so loadAsync fails with "already registered"
        // (CTFontManagerError code 104). The font IS available — manually mark it
        // so @expo/vector-icons' Font.isLoaded() check passes and icons render.
        try {
          // eslint-disable-next-line @typescript-eslint/no-var-requires
          const { markLoaded } = require("expo-font/build/memory");
          Object.keys(Feather.font).forEach(markLoaded);
        } catch (_) {}
        setFeatherReady(true);
      });
  }, []);

  if (!featherReady || (!customFontsLoaded && !customFontError)) return null;

  return (
    <GestureHandlerRootView style={styles.root}>
      <PushPermissionGate />
      <AuthProvider>
        <NotificationProvider>
          <UnreadCountProvider>
            <AppGate />
          </UnreadCountProvider>
        </NotificationProvider>
      </AuthProvider>
    </GestureHandlerRootView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
});
