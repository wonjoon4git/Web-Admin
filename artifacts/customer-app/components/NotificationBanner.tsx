import React, { useEffect, useRef } from "react";
import {
  View,
  Text,
  StyleSheet,
  Pressable,
  Animated,
  Platform,
} from "react-native";
import { Feather } from "@expo/vector-icons";
import { router } from "expo-router";
import { useNotification, PushNotification } from "@/contexts/NotificationContext";

const ICON_MAP: Record<string, keyof typeof Feather.glyphMap> = {
  PAYMENT_REQUESTED: "credit-card",
  RESERVATION_CONFIRMED: "calendar",
  RESERVATION_CANCELED: "x-circle",
  REPAIR_STEP_CHANGED: "tool",
  REPAIR_COMPLETED: "check-circle",
};

const COLOR_MAP: Record<string, string> = {
  PAYMENT_REQUESTED: "#F59E0B",
  RESERVATION_CONFIRMED: "#2DB25E",
  RESERVATION_CANCELED: "#EF4444",
  REPAIR_STEP_CHANGED: "#3B82F6",
  REPAIR_COMPLETED: "#2DB25E",
};

function getActionPath(notif: PushNotification): string | null {
  if (notif.type === "PAYMENT_REQUESTED" && notif.relatedId) {
    return `/(tabs)/reservations`;
  }
  if (notif.type === "RESERVATION_CONFIRMED" && notif.relatedId) {
    return `/(tabs)/reservations`;
  }
  if (notif.type === "REPAIR_STEP_CHANGED" || notif.type === "REPAIR_COMPLETED") {
    return `/(tabs)/reservations`;
  }
  return null;
}

export function NotificationBanner() {
  const { lastPush, clearLastPush } = useNotification();
  const opacity = useRef(new Animated.Value(0)).current;
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    if (!lastPush) {
      Animated.timing(opacity, { toValue: 0, duration: 200, useNativeDriver: true }).start();
      return;
    }
    Animated.timing(opacity, { toValue: 1, duration: 300, useNativeDriver: true }).start();
    if (timerRef.current) clearTimeout(timerRef.current);
    timerRef.current = setTimeout(() => {
      clearLastPush();
    }, 5000);
    return () => {
      if (timerRef.current) clearTimeout(timerRef.current);
    };
  }, [lastPush]);

  if (!lastPush) return null;

  const accentColor = COLOR_MAP[lastPush.type] ?? "#2DB25E";
  const icon = ICON_MAP[lastPush.type] ?? "bell";
  const actionPath = getActionPath(lastPush);

  const handlePress = () => {
    clearLastPush();
    if (actionPath) router.push(actionPath as any);
  };

  return (
    <Animated.View style={[styles.container, { opacity }]} pointerEvents="box-none">
      <Pressable style={[styles.banner, { borderLeftColor: accentColor }]} onPress={handlePress}>
        <View style={[styles.iconWrap, { backgroundColor: accentColor + "22" }]}>
          <Feather name={icon} size={18} color={accentColor} />
        </View>
        <View style={styles.textWrap}>
          <Text style={styles.title} numberOfLines={1}>{lastPush.title}</Text>
          <Text style={styles.body} numberOfLines={2}>{lastPush.body}</Text>
          {actionPath && (
            <Text style={[styles.cta, { color: accentColor }]}>확인하기 →</Text>
          )}
        </View>
        <Pressable style={styles.closeBtn} onPress={clearLastPush} hitSlop={8}>
          <Feather name="x" size={16} color="#888" />
        </Pressable>
      </Pressable>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  container: {
    position: "absolute",
    top: Platform.OS === "web" ? 20 : 60,
    left: 0,
    right: 0,
    zIndex: 9999,
    alignItems: "center",
    pointerEvents: "box-none" as any,
    paddingHorizontal: 16,
  },
  banner: {
    backgroundColor: "#fff",
    borderRadius: 16,
    borderLeftWidth: 4,
    flexDirection: "row",
    alignItems: "flex-start",
    padding: 14,
    gap: 12,
    maxWidth: 480,
    width: "100%",
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.12,
    shadowRadius: 16,
    elevation: 8,
  },
  iconWrap: {
    width: 36,
    height: 36,
    borderRadius: 18,
    alignItems: "center",
    justifyContent: "center",
    flexShrink: 0,
  },
  textWrap: { flex: 1 },
  title: { fontSize: 14, fontWeight: "700", color: "#111", marginBottom: 3 },
  body: { fontSize: 13, color: "#555", lineHeight: 19 },
  cta: { fontSize: 13, fontWeight: "600", marginTop: 4 },
  closeBtn: { padding: 2, flexShrink: 0 },
});
