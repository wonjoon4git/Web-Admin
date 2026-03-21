import { BlurView } from "expo-blur";
import { Tabs, Redirect } from "expo-router";
import React from "react";
import {
  Platform,
  StyleSheet,
  View,
  Image,
  useColorScheme,
  ActivityIndicator,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import Colors from "@/constants/colors";
import { useAuth } from "@/contexts/AuthContext";
import { ApprovalGate } from "@/components/ApprovalGate";

const TAB_RESERVATIONS = require("@/assets/images/tab-reservations.png");
const TAB_CHAT = require("@/assets/images/tab-chat.png");
const TAB_MY = require("@/assets/images/tab-my.png");

export default function TabLayout() {
  const { token, isLoading, isApproved } = useAuth();
  const colorScheme = useColorScheme();
  const isDark = colorScheme === "dark";
  const isIOS = Platform.OS === "ios";
  const isWeb = Platform.OS === "web";
  const safeAreaInsets = useSafeAreaInsets();

  if (isLoading) {
    return (
      <View
        style={{
          flex: 1,
          justifyContent: "center",
          alignItems: "center",
          backgroundColor: Colors.light.background,
        }}
      >
        <ActivityIndicator size="large" color={Colors.light.primary} />
      </View>
    );
  }

  if (!token) {
    return <Redirect href="/login" />;
  }

  if (!isApproved) {
    return <ApprovalGate><View /></ApprovalGate>;
  }

  return (
    <Tabs
      screenOptions={{
        tabBarActiveTintColor: Colors.light.primary,
        tabBarInactiveTintColor: Colors.light.tabIconDefault,
        headerShown: false,
        tabBarStyle: {
          position: "absolute" as const,
          backgroundColor: isIOS ? "transparent" : isDark ? "#000" : "#fff",
          borderTopWidth: isWeb ? 1 : StyleSheet.hairlineWidth,
          borderTopColor: isDark ? "#333" : "#E5E7EB",
          elevation: 0,
          paddingBottom: safeAreaInsets.bottom,
          ...(isWeb ? { height: 60 + safeAreaInsets.bottom } : {}),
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
          fontFamily: "Inter_500Medium",
          fontSize: 11,
        },
      }}
    >
      <Tabs.Screen
        name="index"
        options={{
          title: "예약관리",
          tabBarIcon: ({ color }) => (
            <Image
              source={TAB_RESERVATIONS}
              style={{ width: 24, height: 24 }}
              resizeMode="contain"
              tintColor={color}
            />
          ),
        }}
      />
      <Tabs.Screen
        name="reservations"
        options={{ href: null }}
      />
      <Tabs.Screen
        name="chat"
        options={{
          title: "채팅",
          tabBarIcon: ({ color }) => (
            <Image
              source={TAB_CHAT}
              style={{ width: 24, height: 24 }}
              resizeMode="contain"
              tintColor={color}
            />
          ),
        }}
      />
      <Tabs.Screen
        name="services"
        options={{ href: null }}
      />
      <Tabs.Screen
        name="my"
        options={{
          title: "MY",
          tabBarIcon: ({ color }) => (
            <Image
              source={TAB_MY}
              style={{ width: 24, height: 24 }}
              resizeMode="contain"
              tintColor={color}
            />
          ),
        }}
      />
    </Tabs>
  );
}
