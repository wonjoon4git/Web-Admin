import { Tabs } from "expo-router";
import { Image, Platform, StyleSheet } from "react-native";

const PRIMARY = "#2DB25E";
const INACTIVE = "#999999";

const TAB_ICONS = {
  reservations: require("../../assets/images/tab-reservations.png"),
  chat: require("../../assets/images/tab-my.png"),
  my: require("../../assets/images/tab-my.png"),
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

  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: PRIMARY,
        tabBarInactiveTintColor: INACTIVE,
        tabBarStyle: {
          backgroundColor: "#fff",
          borderTopColor: "#E5E5E5",
          borderTopWidth: StyleSheet.hairlineWidth,
          height: isWeb ? 60 : 83,
          paddingBottom: isWeb ? 8 : 28,
          paddingTop: 8,
        },
        tabBarLabelStyle: {
          fontSize: 10,
          fontWeight: "500",
          marginTop: 2,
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
