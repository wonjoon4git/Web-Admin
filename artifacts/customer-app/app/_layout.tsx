import "@/polyfills";
import { Stack, SplashScreen, useRouter, useSegments } from "expo-router";
import { StatusBar } from "expo-status-bar";
import { useEffect, useState } from "react";
import { View, Platform } from "react-native";
import { GestureHandlerRootView } from "react-native-gesture-handler";
import { useFonts } from "expo-font";
import { Feather, Ionicons } from "@expo/vector-icons";
import { AuthProvider, useAuth } from "@/contexts/AuthContext";
import { CartProvider } from "@/contexts/CartContext";
import { NotificationProvider } from "@/contexts/NotificationContext";
import { LoginModalProvider, useLoginModal } from "@/contexts/LoginModalContext";
import { ErrorBoundary } from "@/components/ErrorBoundary";
import { AppSplash } from "@/components/AppSplash";
import { DesktopNav } from "@/components/DesktopNav";
import { DesktopLoginModal } from "@/components/DesktopLoginModal";
import { NotificationBanner } from "@/components/NotificationBanner";
import { DESKTOP_BREAKPOINT, DESKTOP_NAV_HEIGHT } from "@/lib/responsive";

SplashScreen.preventAutoHideAsync();

function AppGate() {
  const { token, isLoading } = useAuth();
  const router = useRouter();
  const segments = useSegments();
  const { isOpen: loginModalOpen } = useLoginModal();
  const [splashDone, setSplashDone] = useState(false);
  const [ready, setReady] = useState(false);
  const [isDesktopState, setIsDesktopState] = useState(
    Platform.OS === "web" && typeof window !== "undefined" && window.innerWidth >= DESKTOP_BREAKPOINT
  );

  useEffect(() => {
    if (Platform.OS !== "web") return;
    const handler = () => setIsDesktopState(window.innerWidth >= DESKTOP_BREAKPOINT);
    window.addEventListener("resize", handler);
    return () => window.removeEventListener("resize", handler);
  }, []);

  useEffect(() => {
    SplashScreen.hideAsync();
  }, []);

  useEffect(() => {
    if (isLoading) return;
    setReady(true);
    const seg0 = segments[0] as string | undefined;
    const seg1 = segments[1] as string | undefined;
    const inAuthGroup = seg0 === "login" || seg0 === "register";
    const PROTECTED_TOP = ["cart", "booking", "booking-success", "review", "reservation", "chat", "notifications"];
    const MY_PROTECTED_SUBS = ["profile", "addresses", "address-search", "address-register", "recent-experts", "inquiry", "reviews"];
    const isProtected =
      (seg0 && PROTECTED_TOP.includes(seg0)) ||
      (seg0 === "my" && seg1 && MY_PROTECTED_SUBS.includes(seg1));
    if (!token && isProtected) {
      router.replace("/login");
    } else if (token && inAuthGroup) {
      router.replace("/(tabs)" as any);
    }
  }, [token, isLoading, segments]);

  if (isLoading) {
    return <View style={{ flex: 1, backgroundColor: "#2DB25E" }} />;
  }

  const isDesktop = isDesktopState;
  const isTabScreen = segments[0] === "(tabs)";
  const isAuthScreen = segments[0] === "login" || segments[0] === "register" || segments[0] === "auth";

  return (
    <>
      <StatusBar style={token && !splashDone ? "light" : "dark"} />
      {isDesktop && !isAuthScreen && <DesktopNav />}
      {isDesktop && loginModalOpen && <DesktopLoginModal />}
      <View style={{ flex: 1, marginTop: isDesktop && !isAuthScreen && !isTabScreen ? DESKTOP_NAV_HEIGHT : 0, position: "relative" as any }}>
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
        <Stack.Screen name="notifications" />
        <Stack.Screen name="auth/kakao/callback" />
        <Stack.Screen name="auth/privacy-consent" />
      </Stack>
      </View>
      {token && !splashDone && <AppSplash onDone={() => setSplashDone(true)} />}
      {token && <NotificationBanner />}
    </>
  );
}

function injectGlobalDesktopCSS() {
  if (Platform.OS !== "web" || typeof document === "undefined") return;
  const id = "sj-global-desktop-css";
  if (document.getElementById(id)) return;
  const style = document.createElement("style");
  style.id = id;
  style.textContent = `
    #root, #root > div, #root > div > div {
      width: 100% !important;
      max-width: 100% !important;
      overflow: visible !important;
    }
    div[tabindex="-1"], div[role="tabpanel"] {
      width: 100% !important;
      max-width: 100% !important;
      overflow: visible !important;
    }
  `;
  document.head.appendChild(style);
}

export default function RootLayout() {
  const [fontsLoaded] = useFonts({
    feather: require("../node_modules/@expo/vector-icons/build/vendor/react-native-vector-icons/Fonts/Feather.ttf"),
    ionicons: require("../node_modules/@expo/vector-icons/build/vendor/react-native-vector-icons/Fonts/Ionicons.ttf"),
    "YeongdoOTF-Heavy": require("../assets/fonts/YeongdoOTF-Heavy.otf"),
  });

  useEffect(() => {
    injectGlobalDesktopCSS();
  }, []);

  if (!fontsLoaded) return null;
  return (
    <GestureHandlerRootView style={{ flex: 1 }}>
      <ErrorBoundary>
        <AuthProvider>
          <CartProvider>
            <NotificationProvider>
              <LoginModalProvider>
                <AppGate />
              </LoginModalProvider>
            </NotificationProvider>
          </CartProvider>
        </AuthProvider>
      </ErrorBoundary>
    </GestureHandlerRootView>
  );
}
