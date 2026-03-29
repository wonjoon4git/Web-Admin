import React from "react";
import { View, Text, Pressable, StyleSheet } from "react-native";
import { router } from "expo-router";
import { PngIcon } from "@/components/PngIcon";
import { useNotification } from "@/contexts/NotificationContext";
import { useCart } from "@/contexts/CartContext";

interface TabHeaderProps {
  title: string;
}

export function TabHeader({ title }: TabHeaderProps) {
  const { unreadCount } = useNotification();
  const { itemCount } = useCart();

  return (
    <View style={styles.header}>
      <View style={styles.side} />
      <Text style={styles.title}>{title}</Text>
      <View style={[styles.side, styles.rightSide]}>
        <Pressable hitSlop={8} onPress={() => router.push("/chat/list")} style={styles.iconWrap}>
          <PngIcon name="bell" size={20} color="#1A1A1A" />
          {unreadCount > 0 && (
            <View style={styles.badge}>
              <Text style={styles.badgeTxt}>{unreadCount > 9 ? "9+" : unreadCount}</Text>
            </View>
          )}
        </Pressable>
        <Pressable hitSlop={8} onPress={() => router.push("/search")} style={styles.iconWrap}>
          <PngIcon name="search-gray" size={20} color="#1A1A1A" />
        </Pressable>
        <Pressable hitSlop={8} onPress={() => router.push("/cart")} style={styles.iconWrap}>
          <PngIcon name="cart" size={20} color="#1A1A1A" />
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
    justifyContent: "space-between",
    paddingHorizontal: 16,
    height: 52,
    backgroundColor: "#fff",
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: "#E8E8E8",
  },
  side: {
    minWidth: 40,
    justifyContent: "center",
  },
  rightSide: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "flex-end",
    minWidth: 108,
  },
  title: {
    flex: 1,
    fontSize: 16,
    fontWeight: "600",
    color: "#1A1A1A",
    textAlign: "center",
  },
  iconWrap: {
    position: "relative",
    width: 36,
    height: 36,
    alignItems: "center",
    justifyContent: "center",
  },
  badge: {
    position: "absolute",
    top: 2,
    right: 2,
    minWidth: 16,
    height: 16,
    borderRadius: 8,
    backgroundColor: "#FF3B30",
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 2,
  },
  badgeTxt: { fontSize: 9, fontWeight: "700", color: "#fff" },
});
