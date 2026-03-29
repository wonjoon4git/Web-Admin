import React, { useCallback, useRef, useState } from "react";
import {
  ActivityIndicator,
  Animated,
  FlatList,
  Pressable,
  StyleSheet,
  Text,
  View,
} from "react-native";
import Swipeable from "react-native-gesture-handler/Swipeable";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { router, useFocusEffect } from "expo-router";
import { Feather } from "@expo/vector-icons";
import { apiFetch } from "@/lib/api";
import { useNotification } from "@/contexts/NotificationContext";

const PRIMARY = "#2DB25E";
const TEXT_MAIN = "#111111";
const TEXT_SUB = "#888888";
const BORDER = "#EBEBEB";
const BADGE_RED = "#FF3B30";

export type UserNotificationType =
  | "RESERVATION_CONFIRMED"
  | "RESERVATION_CANCELED"
  | "REPAIR_STEP_CHANGED"
  | "PAYMENT_REQUESTED"
  | "REPAIR_COMPLETED";

interface UserNotification {
  id: number;
  type: UserNotificationType;
  title: string;
  body: string;
  relatedId: number | null;
  isRead: boolean;
  createdAt: string;
}

const TYPE_META: Record<UserNotificationType, { emoji: string; color: string }> = {
  RESERVATION_CONFIRMED: { emoji: "✅", color: "#2DB25E" },
  RESERVATION_CANCELED: { emoji: "❌", color: "#FF3B30" },
  REPAIR_STEP_CHANGED: { emoji: "🔧", color: "#007AFF" },
  PAYMENT_REQUESTED: { emoji: "💳", color: "#FF9500" },
  REPAIR_COMPLETED: { emoji: "🎉", color: "#2DB25E" },
};

function timeAgo(iso: string) {
  const diff = Date.now() - new Date(iso).getTime();
  const min = Math.floor(diff / 60000);
  if (min < 1) return "방금 전";
  if (min < 60) return `${min}분 전`;
  const h = Math.floor(min / 60);
  if (h < 24) return `${h}시간 전`;
  const d = Math.floor(h / 24);
  return `${d}일 전`;
}

function NotificationItem({
  item,
  onPress,
}: {
  item: UserNotification;
  onPress: (item: UserNotification) => void;
}) {
  const meta = TYPE_META[item.type] ?? { emoji: "🔔", color: PRIMARY };
  return (
    <Pressable
      style={[styles.item, !item.isRead && styles.itemUnread]}
      onPress={() => onPress(item)}
    >
      <View style={[styles.iconCircle, { backgroundColor: meta.color + "18" }]}>
        <Text style={styles.emoji}>{meta.emoji}</Text>
      </View>
      <View style={styles.itemContent}>
        <View style={styles.itemRow}>
          <Text style={styles.itemTitle} numberOfLines={1}>
            {item.title}
          </Text>
          <Text style={styles.itemTime}>{timeAgo(item.createdAt)}</Text>
        </View>
        <Text style={styles.itemBody} numberOfLines={2}>
          {item.body}
        </Text>
      </View>
      {!item.isRead && <View style={styles.unreadDot} />}
    </Pressable>
  );
}

function SwipeableItem({
  item,
  onPress,
  onDelete,
}: {
  item: UserNotification;
  onPress: (item: UserNotification) => void;
  onDelete: (id: number) => void;
}) {
  const swipeRef = useRef<Swipeable>(null);

  function renderRightActions(
    _progress: Animated.AnimatedInterpolation<number>,
    dragX: Animated.AnimatedInterpolation<number>
  ) {
    const scale = dragX.interpolate({
      inputRange: [-80, 0],
      outputRange: [1, 0.8],
      extrapolate: "clamp",
    });
    return (
      <Pressable
        style={styles.deleteAction}
        onPress={() => {
          swipeRef.current?.close();
          onDelete(item.id);
        }}
      >
        <Animated.Text style={[styles.deleteActionText, { transform: [{ scale }] }]}>
          삭제
        </Animated.Text>
      </Pressable>
    );
  }

  return (
    <Swipeable
      ref={swipeRef}
      renderRightActions={renderRightActions}
      rightThreshold={40}
      overshootRight={false}
    >
      <NotificationItem item={item} onPress={onPress} />
    </Swipeable>
  );
}

export default function NotificationsScreen() {
  const insets = useSafeAreaInsets();
  const { refresh } = useNotification();
  const [notifications, setNotifications] = useState<UserNotification[]>([]);
  const [isLoading, setIsLoading] = useState(true);

  const fetchNotifications = useCallback(async () => {
    try {
      const data = await apiFetch<{ notifications: UserNotification[] }>("/notifications/list");
      setNotifications(data.notifications ?? []);
    } catch {
      setNotifications([]);
    } finally {
      setIsLoading(false);
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      fetchNotifications();
    }, [fetchNotifications])
  );

  const unreadCount = notifications.filter((n) => !n.isRead).length;

  const markRead = useCallback(async (id: number) => {
    try {
      await apiFetch(`/notifications/${id}/read`, { method: "PATCH" });
      setNotifications((prev) => prev.map((n) => n.id === id ? { ...n, isRead: true } : n));
      refresh();
    } catch {
      // silent
    }
  }, [refresh]);

  const markAllRead = useCallback(async () => {
    try {
      await apiFetch("/notifications/read-all", { method: "PATCH" });
      setNotifications((prev) => prev.map((n) => ({ ...n, isRead: true })));
      refresh();
    } catch {
      // silent
    }
  }, [refresh]);

  const deleteNotification = useCallback(async (id: number) => {
    try {
      await apiFetch(`/notifications/${id}`, { method: "DELETE" });
      setNotifications((prev) => prev.filter((n) => n.id !== id));
      refresh();
    } catch {
      // silent
    }
  }, [refresh]);

  function handlePress(item: UserNotification) {
    markRead(item.id);
    switch (item.type) {
      case "RESERVATION_CONFIRMED":
      case "RESERVATION_CANCELED":
      case "REPAIR_STEP_CHANGED":
      case "REPAIR_COMPLETED":
      case "PAYMENT_REQUESTED":
        if (item.relatedId) {
          router.push({ pathname: "/reservation/[id]", params: { id: String(item.relatedId) } });
        }
        break;
    }
  }

  return (
    <View style={[styles.container, { paddingTop: insets.top }]}>
      <View style={styles.header}>
        <Pressable
          style={styles.headerSide}
          hitSlop={12}
          onPress={() => {
            if (router.canGoBack()) router.back();
            else router.replace("/(tabs)");
          }}
        >
          <Feather name="chevron-left" size={22} color="#222" />
        </Pressable>
        <Text style={styles.headerTitle}>알림</Text>
        {unreadCount > 0 ? (
          <Pressable style={styles.headerSide} onPress={markAllRead} hitSlop={8}>
            <Text style={styles.readAllBtn}>모두 읽기</Text>
          </Pressable>
        ) : (
          <View style={styles.headerSide} />
        )}
      </View>

      {isLoading ? (
        <View style={styles.center}>
          <ActivityIndicator color={PRIMARY} />
        </View>
      ) : notifications.length === 0 ? (
        <View style={styles.center}>
          <Text style={styles.emptyEmoji}>🔔</Text>
          <Text style={styles.emptyText}>아직 알림이 없어요</Text>
        </View>
      ) : (
        <FlatList
          data={notifications}
          keyExtractor={(item) => String(item.id)}
          renderItem={({ item }) => (
            <SwipeableItem
              item={item}
              onPress={handlePress}
              onDelete={deleteNotification}
            />
          )}
          ItemSeparatorComponent={() => <View style={styles.separator} />}
          contentContainerStyle={{ paddingBottom: insets.bottom + 20 }}
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: "#FFFFFF" },
  header: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 16,
    paddingVertical: 14,
    borderBottomWidth: 1,
    borderBottomColor: BORDER,
  },
  headerSide: { width: 56 },
  headerTitle: { fontSize: 16, fontWeight: "600", color: TEXT_MAIN },
  readAllBtn: { fontSize: 13, color: PRIMARY, fontWeight: "600", textAlign: "right" },
  item: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 20,
    paddingVertical: 14,
    backgroundColor: "#FFFFFF",
  },
  itemUnread: { backgroundColor: "#F7FDF9" },
  iconCircle: {
    width: 44,
    height: 44,
    borderRadius: 22,
    alignItems: "center",
    justifyContent: "center",
    marginRight: 12,
  },
  emoji: { fontSize: 20 },
  itemContent: { flex: 1 },
  itemRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 3,
  },
  itemTitle: { fontSize: 14, fontWeight: "700", color: TEXT_MAIN, flex: 1, marginRight: 8 },
  itemTime: { fontSize: 12, color: TEXT_SUB },
  itemBody: { fontSize: 13, color: "#555555", lineHeight: 18 },
  unreadDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: BADGE_RED,
    marginLeft: 10,
    alignSelf: "flex-start",
    marginTop: 4,
  },
  separator: { height: 1, backgroundColor: BORDER, marginLeft: 76 },
  center: { flex: 1, alignItems: "center", justifyContent: "center", gap: 12 },
  emptyEmoji: { fontSize: 48 },
  emptyText: { fontSize: 15, color: TEXT_SUB },
  deleteAction: {
    backgroundColor: BADGE_RED,
    justifyContent: "center",
    alignItems: "center",
    width: 80,
  },
  deleteActionText: {
    color: "#FFFFFF",
    fontSize: 14,
    fontWeight: "700",
  },
});
