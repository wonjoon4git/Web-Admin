import { isLiquidGlassAvailable } from "expo-glass-effect";
import { Tabs } from "expo-router";
import { NativeTabs } from "expo-router/unstable-native-tabs";
import { Image, Platform, StyleSheet, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useUnreadCount } from "@/contexts/UnreadCountContext";
import { DesktopNav } from "@/components/DesktopNav";
import { DESKTOP_BREAKPOINT, DESKTOP_NAV_HEIGHT } from "@/utils/responsive";
import React, { useEffect, useState } from "react";

const PRIMARY = "#2DB25E";
const INACTIVE = "#999999";

const TAB_ICONS = {
  reservations: require("../../assets/images/expert-tab-reservations.png"),
  chat: require("../../assets/images/expert-tab-chat.png"),
  my: require("../../assets/images/expert-tab-my.png"),
};

function TabIcon({ source, color }: { source: number; color: string }) {
  return (
    <Image
      source={source}
      style={[{ width: 24, height: 24 }, { tintColor: color }]}
      resizeMode="contain"
    />
  );
}

function getDesktopState(): boolean {
  if (Platform.OS !== "web" || typeof window === "undefined") return false;
  return window.innerWidth >= DESKTOP_BREAKPOINT;
}

function useIsDesktop(): boolean {
  const [isDesktop, setIsDesktop] = useState(getDesktopState);
  useEffect(() => {
    if (Platform.OS !== "web") return;
    const handler = () => setIsDesktop(window.innerWidth >= DESKTOP_BREAKPOINT);
    window.addEventListener("resize", handler);
    return () => window.removeEventListener("resize", handler);
  }, []);
  return isDesktop;
}

function NativeTabLayout() {
  const { totalUnread } = useUnreadCount();
  const chatBadge = totalUnread > 0 ? (totalUnread > 99 ? "99+" : String(totalUnread)) : undefined;

  return (
    <NativeTabs
      tintColor={PRIMARY}
      iconColor={{ default: INACTIVE, selected: PRIMARY }}
    >
      <NativeTabs.Trigger
        name="index"
        options={{
          title: "예약관리",
          icon: { sf: "calendar" },
          selectedIcon: { sf: "calendar" },
          selectedIconColor: PRIMARY,
        }}
      />
      <NativeTabs.Trigger
        key={chatBadge ?? "none"}
        name="chat"
        options={{
          title: "채팅",
          icon: { sf: "bubble.left.and.bubble.right" },
          selectedIcon: { sf: "bubble.left.and.bubble.right.fill" },
          selectedIconColor: PRIMARY,
          badgeValue: chatBadge,
        }}
      />
      <NativeTabs.Trigger
        name="my"
        options={{
          title: "MY",
          icon: { sf: "person" },
          selectedIcon: { sf: "person.fill" },
          selectedIconColor: PRIMARY,
        }}
      />
    </NativeTabs>
  );
}

function ClassicTabLayout() {
  const isWeb = Platform.OS === "web";
  const safeAreaInsets = useSafeAreaInsets();
  const { totalUnread } = useUnreadCount();
  const isDesktop = useIsDesktop();

  const chatBadge = !isDesktop && totalUnread > 0
    ? (totalUnread > 99 ? "99+" : totalUnread)
    : undefined;

  const tabBarStyle = isDesktop
    ? { display: "none" as const }
    : {
        position: "absolute" as const,
        backgroundColor: "#fff",
        borderTopWidth: isWeb ? 1 : 0,
        borderTopColor: "#E5E7EB",
        elevation: 0,
        paddingBottom: safeAreaInsets.bottom,
        ...(isWeb ? { height: 84 } : {}),
      };

  return (
    <View style={{ flex: 1 }}>
      {isDesktop && <DesktopNav />}
      <View style={{ flex: 1, marginTop: isDesktop ? DESKTOP_NAV_HEIGHT : 0 }}>
        <Tabs
          screenOptions={{
            tabBarActiveTintColor: PRIMARY,
            tabBarInactiveTintColor: INACTIVE,
            headerShown: false,
            tabBarStyle,
            sceneContainerStyle: isDesktop
              ? { flex: 1, alignSelf: "stretch" as const, width: "100%" as any }
              : undefined,
            tabBarBackground: () =>
              isDesktop ? null : isWeb ? (
                <View style={[StyleSheet.absoluteFill, { backgroundColor: "#fff" }]} />
              ) : null,
            tabBarLabelStyle: {
              fontSize: 11,
              fontWeight: "500" as const,
            },
            tabBarBadgeStyle: {
              backgroundColor: "#E53935",
              color: "#fff",
              fontSize: 10,
              fontWeight: "700" as const,
              minWidth: 18,
              height: 18,
              lineHeight: 18,
            },
          }}
        >
          <Tabs.Screen
            name="index"
            options={{
              title: "예약관리",
              tabBarIcon: ({ color }) => (
                <TabIcon source={TAB_ICONS.reservations} color={color} />
              ),
            }}
          />
          <Tabs.Screen
            name="chat"
            options={{
              title: "채팅",
              tabBarIcon: ({ color }) => (
                <TabIcon source={TAB_ICONS.chat} color={color} />
              ),
              tabBarBadge: chatBadge,
            }}
          />
          <Tabs.Screen
            name="my"
            options={{
              title: "MY",
              tabBarIcon: ({ color }) => (
                <TabIcon source={TAB_ICONS.my} color={color} />
              ),
            }}
          />
        </Tabs>
      </View>
    </View>
  );
}

export default function TabLayout() {
  if (isLiquidGlassAvailable()) {
    return <NativeTabLayout />;
  }
  return <ClassicTabLayout />;
}
