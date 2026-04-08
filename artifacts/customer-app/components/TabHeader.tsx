import React from "react";
import { View, Text, Pressable, StyleSheet } from "react-native";
import { router } from "expo-router";
import { Feather } from "@expo/vector-icons";
import { useNotification } from "@/contexts/NotificationContext";
import { useCart } from "@/contexts/CartContext";
import { ms, hs, vs } from "@/lib/scale";

interface TabHeaderProps {
  title: string;
}

export function TabHeader({ title }: TabHeaderProps) {
  const { unreadCount } = useNotification();
  const { itemCount } = useCart();

  return (
    <View style={styles.header}>
      <Text style={styles.title}>{title}</Text>
      <View style={styles.rightSide}>
        <Pressable hitSlop={8} onPress={() => router.push("/notifications")} style={styles.iconWrap}>
          <Feather name="bell" size={ms(22)} color="#1A1A1A" />
          {unreadCount > 0 && (
            <View style={styles.badge}>
              <Text style={styles.badgeTxt}>{unreadCount > 9 ? "9+" : unreadCount}</Text>
            </View>
          )}
        </Pressable>
        <Pressable hitSlop={8} onPress={() => router.push("/search")} style={styles.iconWrap}>
          <Feather name="search" size={ms(22)} color="#1A1A1A" />
        </Pressable>
        <Pressable hitSlop={8} onPress={() => router.push("/cart")} style={styles.iconWrap}>
          <Feather name="shopping-bag" size={ms(22)} color="#1A1A1A" />
          {itemCount > 0 && (
            <View style={styles.badge}>
              <Text style={styles.badgeTxt}>{itemCount > 9 ? "9+" : itemCount}</Text>
            </View>
          )}
        </Pressable>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  header: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: hs(16),
    height: vs(52),
    backgroundColor: "#fff",
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: "#E8E8E8",
  },
  title: {
    position: "absolute",
    left: 0,
    right: 0,
    textAlign: "center",
    fontSize: ms(16),
    fontWeight: "600",
    color: "#1A1A1A",
    pointerEvents: "none",
  },
  rightSide: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "flex-end",
    marginLeft: "auto",
    gap: hs(4),
  },
  iconWrap: {
    position: "relative",
    width: hs(36),
    height: hs(36),
    alignItems: "center",
    justifyContent: "center",
  },
  badge: {
    position: "absolute",
    top: 2,
    right: 2,
    minWidth: hs(16),
    height: vs(16),
    borderRadius: hs(8),
    backgroundColor: "#FF3B30",
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: hs(2),
  },
  badgeTxt: { fontSize: ms(9), fontWeight: "700", color: "#fff" },
});
