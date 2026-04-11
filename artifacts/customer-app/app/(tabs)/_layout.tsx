import { BlurView } from "expo-blur";
import { isLiquidGlassAvailable } from "expo-glass-effect";
import { Tabs } from "expo-router";
import { NativeTabs } from "expo-router/unstable-native-tabs";
import React, { useEffect, useState } from "react";
import { Image, Platform, StyleSheet, View, useColorScheme } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useNotification } from "@/contexts/NotificationContext";
import { DESKTOP_BREAKPOINT, DESKTOP_NAV_HEIGHT } from "@/lib/responsive";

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

function injectDesktopCSS() {
  if (Platform.OS !== "web" || typeof document === "undefined") return;
  const id = "sj-desktop-tabs-css";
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

const PRIMARY = "#2DB25E";
const INACTIVE = "#999999";

const TAB_ICONS = {
  home: require("../../assets/images/tab-home.png"),
  map: require("../../assets/images/tab-map.png"),
  favorites: require("../../assets/images/tab-favorites.png"),
  reservations: require("../../assets/images/tab-reservations.png"),
  my: require("../../assets/images/tab-my.png"),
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

function TabIconWithBadge({ source, color, showBadge }: { source: number; color: string; showBadge: boolean }) {
  return (
    <View>
      <Image source={source} style={[{ width: 24, height: 24 }, { tintColor: color }]} resizeMode="contain" />
      {showBadge && (
        <View style={{
          position: "absolute", top: 0, right: 0,
          width: 8, height: 8, borderRadius: 4,
          backgroundColor: "#FF3B30",
          borderWidth: 1.5, borderColor: "#fff",
        }} />
      )}
    </View>
  );
}

function NativeTabLayout() {
  const { hasAnyUnread } = useNotification();
  const hasUnread = hasAnyUnread;
  return (
    <NativeTabs
      tintColor={PRIMARY}
      iconColor={{ default: INACTIVE, selected: PRIMARY }}
    >
      <NativeTabs.Trigger
        name="index"
        options={{
          title: "홈",
          icon: { sf: "house.fill" },
          selectedIcon: { sf: "house.fill" },
          selectedIconColor: PRIMARY,
        }}
      />
      <NativeTabs.Trigger
        name="map"
        options={{
          title: "지도",
          icon: { sf: "map" },
          selectedIcon: { sf: "map.fill" },
          selectedIconColor: PRIMARY,
        }}
      />
      <NativeTabs.Trigger
        name="favorites"
        options={{
          title: "찜",
          icon: { sf: "heart" },
          selectedIcon: { sf: "heart.fill" },
          selectedIconColor: PRIMARY,
        }}
      />
      <NativeTabs.Trigger
        key={hasUnread ? "unread" : "none"}
        name="reservations"
        options={{
          title: "마이수선",
          icon: { sf: "scissors" },
          selectedIcon: { sf: "scissors" },
          selectedIconColor: PRIMARY,
          badgeValue: hasUnread ? " " : undefined,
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
  const colorScheme = useColorScheme();
  const isDark = colorScheme === "dark";
  const isIOS = Platform.OS === "ios";
  const isWeb = Platform.OS === "web";
  const safeAreaInsets = useSafeAreaInsets();
  const { hasAnyUnread } = useNotification();
  const hasUnread = hasAnyUnread;
  const isDesktop = useIsDesktop();

  useEffect(() => {
    if (isDesktop) injectDesktopCSS();
  }, [isDesktop]);

  const tabBarStyle = isDesktop
    ? { display: "none" as const }
    : {
        position: "absolute" as const,
        backgroundColor: isIOS ? "transparent" : isDark ? "#000" : "#fff",
        borderTopWidth: isWeb ? 1 : 0,
        borderTopColor: isDark ? "#333" : "#E5E7EB",
        elevation: 0,
        paddingBottom: safeAreaInsets.bottom,
        ...(isWeb ? { height: 84 } : {}),
      };

  return (
    <View style={{ flex: 1 }}>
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
              isDesktop ? null : isIOS ? (
                <BlurView
                  intensity={100}
                  tint={isDark ? "dark" : "light"}
                  style={StyleSheet.absoluteFill}
                />
              ) : isWeb ? (
                <View
                  style={[
                    StyleSheet.absoluteFill,
                    { backgroundColor: isDark ? "#000" : "#fff" },
                  ]}
                />
              ) : null,
            tabBarLabelStyle: {
              fontSize: 11,
              fontWeight: "500" as const,
            },
          }}
        >
          <Tabs.Screen
            name="index"
            options={{
              title: "홈",
              tabBarIcon: ({ color }) => <TabIcon source={TAB_ICONS.home} color={color} />,
            }}
          />
          <Tabs.Screen
            name="map"
            options={{
              title: "지도",
              tabBarIcon: ({ color }) => <TabIcon source={TAB_ICONS.map} color={color} />,
            }}
          />
          <Tabs.Screen
            name="favorites"
            options={{
              title: "찜",
              tabBarIcon: ({ color }) => <TabIcon source={TAB_ICONS.favorites} color={color} />,
            }}
          />
          <Tabs.Screen
            name="reservations"
            options={{
              title: "마이수선",
              tabBarIcon: ({ color }) => (
                <TabIconWithBadge source={TAB_ICONS.reservations} color={color} showBadge={hasUnread} />
              ),
            }}
          />
          <Tabs.Screen
            name="my"
            options={{
              title: "MY",
              tabBarIcon: ({ color }) => <TabIcon source={TAB_ICONS.my} color={color} />,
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
