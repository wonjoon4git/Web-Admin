import { Tabs } from "expo-router";
import { Image, Platform, StyleSheet, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useUnreadCount } from "@/contexts/UnreadCountContext";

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
      tintColor={color}
      style={{ width: 24, height: 24 }}
      resizeMode="contain"
    />
  );
}

export default function TabLayout() {
  const isWeb = Platform.OS === "web";
  const safeAreaInsets = useSafeAreaInsets();
  const { totalUnread } = useUnreadCount();

  const chatBadge = totalUnread > 0 ? (totalUnread > 99 ? "99+" : totalUnread) : undefined;

  return (
    <Tabs
      screenOptions={{
        tabBarActiveTintColor: PRIMARY,
        tabBarInactiveTintColor: INACTIVE,
        headerShown: false,
        tabBarStyle: {
          position: "absolute",
          backgroundColor: "#fff",
          borderTopWidth: isWeb ? 1 : 0,
          borderTopColor: "#E5E7EB",
          elevation: 0,
          paddingBottom: safeAreaInsets.bottom,
          ...(isWeb ? { height: 84 } : {}),
        },
        tabBarBackground: () =>
          isWeb ? (
            <View style={[StyleSheet.absoluteFill, { backgroundColor: "#fff" }]} />
          ) : null,
        tabBarLabelStyle: {
          fontSize: 11,
          fontWeight: "500",
        },
        tabBarBadgeStyle: {
          backgroundColor: "#E53935",
          color: "#fff",
          fontSize: 10,
          fontWeight: "700",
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
  );
}
