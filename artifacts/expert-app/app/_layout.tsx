import "@/polyfills";
import { Stack, SplashScreen, useRouter, useSegments } from "expo-router";
import { StatusBar } from "expo-status-bar";
import { useEffect } from "react";
import { View } from "react-native";
import { AuthProvider, useAuth } from "@/contexts/AuthContext";
import { UnreadCountProvider } from "@/contexts/UnreadCountContext";

SplashScreen.preventAutoHideAsync();

function AppGate() {
  const { token, isLoading } = useAuth();
  const router = useRouter();
  const segments = useSegments();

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
      <StatusBar style="dark" />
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
      </Stack>
    </>
  );
}

export default function RootLayout() {
  return (
    <AuthProvider>
      <UnreadCountProvider>
        <AppGate />
      </UnreadCountProvider>
    </AuthProvider>
  );
}
