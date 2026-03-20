import "@/polyfills";
import { Stack, SplashScreen, useRouter, useSegments } from "expo-router";
import { StatusBar } from "expo-status-bar";
import { useEffect, useState } from "react";
import { Platform, View } from "react-native";
import { AuthProvider, useAuth } from "@/contexts/AuthContext";
import { CartProvider } from "@/contexts/CartContext";
import { NotificationProvider } from "@/contexts/NotificationContext";
import { ErrorBoundary } from "@/components/ErrorBoundary";
import { AppSplash } from "@/components/AppSplash";

if (Platform.OS === "web" && typeof document !== "undefined") {
  const style = document.createElement("style");
  style.id = "mobile-viewport-constraint";
  style.innerHTML = `
    html, body {
      background-color: #000 !important;
    }
    #root {
      max-width: 393px !important;
      margin: 0 auto !important;
      background-color: #fff;
      position: relative;
    }
  `;
  if (!document.getElementById("mobile-viewport-constraint")) {
    document.head.appendChild(style);
  }
}

SplashScreen.preventAutoHideAsync();

function AppGate() {
  const { token, isLoading } = useAuth();
  const router = useRouter();
  const segments = useSegments();
  const [splashDone, setSplashDone] = useState(false);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    SplashScreen.hideAsync();
  }, []);

  useEffect(() => {
    if (isLoading) return;
    setReady(true);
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
        <Stack.Screen name="search" />
        <Stack.Screen name="cart" />
        <Stack.Screen name="booking" />
        <Stack.Screen name="booking-success" />
        <Stack.Screen name="review" />
        <Stack.Screen name="reservation/[id]" />
        <Stack.Screen name="chat/[chatId]" />
        <Stack.Screen name="chat/list" />
        <Stack.Screen name="my/profile" />
        <Stack.Screen name="my/addresses" />
        <Stack.Screen name="my/address-search" />
        <Stack.Screen name="my/address-register" />
        <Stack.Screen name="my/recent-experts" />
        <Stack.Screen name="my/inquiry" />
        <Stack.Screen name="my/notices" />
        <Stack.Screen name="my/notice-list" />
        <Stack.Screen name="my/notice-detail" />
        <Stack.Screen name="my/reviews" />
      </Stack>
      {token && !splashDone && <AppSplash onDone={() => setSplashDone(true)} />}
    </>
  );
}

export default function RootLayout() {
  return (
    <ErrorBoundary>
      <AuthProvider>
        <CartProvider>
          <NotificationProvider>
            <AppGate />
          </NotificationProvider>
        </CartProvider>
      </AuthProvider>
    </ErrorBoundary>
  );
}
