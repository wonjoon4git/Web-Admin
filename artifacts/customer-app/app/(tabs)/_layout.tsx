import { BlurView } from "expo-blur";
import { isLiquidGlassAvailable } from "expo-glass-effect";
import { Tabs } from "expo-router";
import { Label, NativeTabs } from "expo-router/unstable-native-tabs";
import React from "react";
import { Image, Platform, StyleSheet, View, useColorScheme } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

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
      style={{ width: 24, height: 24, tintColor: color }}
      resizeMode="contain"
    />
  );
}

function NativeTabLayout() {
  return (
    <NativeTabs>
      <NativeTabs.Trigger name="index">
        <Image source={TAB_ICONS.home} style={{ width: 24, height: 24 }} resizeMode="contain" />
        <Label>홈</Label>
      </NativeTabs.Trigger>
      <NativeTabs.Trigger name="map">
        <Image source={TAB_ICONS.map} style={{ width: 24, height: 24 }} resizeMode="contain" />
        <Label>지도</Label>
      </NativeTabs.Trigger>
      <NativeTabs.Trigger name="favorites">
        <Image source={TAB_ICONS.favorites} style={{ width: 24, height: 24 }} resizeMode="contain" />
        <Label>찜</Label>
      </NativeTabs.Trigger>
      <NativeTabs.Trigger name="reservations">
        <Image source={TAB_ICONS.reservations} style={{ width: 24, height: 24 }} resizeMode="contain" />
        <Label>마이수선</Label>
      </NativeTabs.Trigger>
      <NativeTabs.Trigger name="my">
        <Image source={TAB_ICONS.my} style={{ width: 24, height: 24 }} resizeMode="contain" />
        <Label>MY</Label>
      </NativeTabs.Trigger>
    </NativeTabs>
  );
}

function ClassicTabLayout() {
  const colorScheme = useColorScheme();
  const isDark = colorScheme === "dark";
  const isIOS = Platform.OS === "ios";
  const isWeb = Platform.OS === "web";
  const safeAreaInsets = useSafeAreaInsets();

  return (
    <Tabs
      screenOptions={{
        tabBarActiveTintColor: PRIMARY,
        tabBarInactiveTintColor: INACTIVE,
        headerShown: false,
        tabBarStyle: {
          position: "absolute" as const,
          backgroundColor: isIOS ? "transparent" : isDark ? "#000" : "#fff",
          borderTopWidth: isWeb ? 1 : 0,
          borderTopColor: isDark ? "#333" : "#E5E7EB",
          elevation: 0,
          paddingBottom: safeAreaInsets.bottom,
          ...(isWeb ? { height: 84 } : {}),
        },
        tabBarBackground: () =>
          isIOS ? (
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
          tabBarIcon: ({ color }) => <TabIcon source={TAB_ICONS.reservations} color={color} />,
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
  );
}

export default function TabLayout() {
  if (isLiquidGlassAvailable()) {
    return <NativeTabLayout />;
  }
  return <ClassicTabLayout />;
}
