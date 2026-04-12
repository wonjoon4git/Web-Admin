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
import { ms, hs, vs } from "@/lib/scale";
import Swipeable from "react-native-gesture-handler/Swipeable";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { router, useFocusEffect } from "expo-router";
import { Feather, Ionicons } from "@expo/vector-icons";
import { apiFetch } from "@/lib/api";
import { useNotification } from "@/contexts/NotificationContext";
import { useResponsive, CONTENT_MAX_WIDTH } from "@/lib/responsive";
import { DesktopPageHeader } from "@/components/desktop/DesktopPageHeader";
import { DesktopShell } from "@/components/desktop/DesktopShell";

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

const TYPE_META: Record<UserNotificationType, { iconName: React.ComponentProps<typeof Ionicons>["name"]; color: string }> = {
  RESERVATION_CONFIRMED: { iconName: "checkmark-circle", color: "#2DB25E" },
  RESERVATION_CANCELED: { iconName: "close-circle", color: "#FF3B30" },
  REPAIR_STEP_CHANGED: { iconName: "construct", color: "#007AFF" },
  PAYMENT_REQUESTED: { iconName: "card", color: "#FF9500" },
  REPAIR_COMPLETED: { iconName: "ribbon", color: "#2DB25E" },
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
  onDelete,
}: {
  item: UserNotification;
  onPress: (item: UserNotification) => void;
  onDelete?: (id: number) => void;
}) {
  const meta = TYPE_META[item.type] ?? { iconName: "notifications" as React.ComponentProps<typeof Ionicons>["name"], color: PRIMARY };
  return (
    <Pressable
      style={[styles.item, !item.isRead && styles.itemUnread]}
      onPress={() => onPress(item)}
    >
      <View style={[styles.iconCircle, { backgroundColor: meta.color + "18" }]}>
        <Ionicons name={meta.iconName} size={ms(20)} color={meta.color} />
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
      {onDelete && (
        <Pressable
          style={styles.itemDeleteBtn}
          hitSlop={8}
          onPress={(e) => { e.stopPropagation?.(); onDelete(item.id); }}
        >
          <Feather name="trash-2" size={15} color="#C0C0C0" />
        </Pressable>
      )}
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
  const { isDesktop } = useResponsive();
  const [notifications, setNotifications] = useState<UserNotification[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isFocused, setIsFocused] = useState(true);
  useFocusEffect(useCallback(() => { setIsFocused(true); return () => setIsFocused(false); }, []));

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

  if (isDesktop) {
    return (
      <DesktopShell isFocused={isFocused} backgroundColor="#F0F2F5" noPad scrollable={false}>
        <View style={styles.deskContainer}>
          <DesktopPageHeader
            icon="bell"
            title="알림"
            subtitle={unreadCount > 0 ? `${unreadCount}개 읽지 않은 알림` : "모든 알림을 확인했어요"}
            right={
              unreadCount > 0 ? (
                <Pressable style={styles.deskMarkAllBtn} onPress={markAllRead} hitSlop={8}>
                  <Text style={styles.deskMarkAllTxt}>모두 읽기</Text>
                </Pressable>
              ) : undefined
            }
          />
          <View style={styles.deskCard}>
            {isLoading ? (
              <View style={styles.center}>
                <ActivityIndicator color={PRIMARY} />
              </View>
            ) : notifications.length === 0 ? (
              <View style={styles.center}>
                <View style={styles.emptyIconWrap}>
                  <Ionicons name="notifications-outline" size={ms(36)} color="#DDD" />
                </View>
                <Text style={styles.emptyText}>아직 알림이 없어요</Text>
              </View>
            ) : (
              <FlatList
                data={notifications}
                keyExtractor={(item) => String(item.id)}
                renderItem={({ item }) => (
                  <NotificationItem item={item} onPress={handlePress} onDelete={deleteNotification} />
                )}
                ItemSeparatorComponent={() => <View style={styles.separator} />}
                contentContainerStyle={{ paddingBottom: 20 }}
              />
            )}
          </View>
        </View>
      </DesktopShell>
    );
  }

  return (
    <View style={[styles.container, { paddingTop: insets.top }]}>
      <View style={{ flex: 1 }}>
        {/* Mobile Header */}
        {(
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
        )}

        {/* Content */}
        {isLoading ? (
          <View style={styles.center}>
            <ActivityIndicator color={PRIMARY} />
          </View>
        ) : notifications.length === 0 ? (
          <View style={styles.center}>
            <View style={styles.emptyIconWrap}>
              <Ionicons name="notifications-outline" size={ms(36)} color="#DDD" />
            </View>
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
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: "#FFFFFF" },
  deskBg: { backgroundColor: "#F0F2F5" },
  deskContainer: {
    maxWidth: CONTENT_MAX_WIDTH,
    alignSelf: "center" as const,
    width: "100%",
    paddingHorizontal: 48,
    paddingTop: 40,
    paddingBottom: 60,
    flex: 1,
  },
  deskCard: {
    backgroundColor: "#fff",
    borderRadius: 20,
    overflow: "hidden" as const,
    marginTop: 16,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.08,
    shadowRadius: 20,
    elevation: 5,
    borderWidth: 1,
    borderColor: "rgba(0,0,0,0.04)",
    flex: 1,
  },
  header: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: hs(16),
    height: 52,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: BORDER,
  },
  headerSide: { width: hs(56) },
  headerTitle: { fontSize: ms(16), fontWeight: "600", color: TEXT_MAIN },
  readAllBtn: { fontSize: ms(13), color: PRIMARY, fontWeight: "600", textAlign: "right" },
  item: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: hs(20),
    paddingVertical: vs(14),
    backgroundColor: "#FFFFFF",
  },
  itemUnread: { backgroundColor: "#F7FDF9" },
  iconCircle: {
    width: hs(44),
    height: hs(44),
    borderRadius: hs(22),
    alignItems: "center",
    justifyContent: "center",
    marginRight: hs(12),
  },
  emoji: { fontSize: ms(20) },
  itemContent: { flex: 1 },
  itemRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: vs(3),
  },
  itemTitle: { fontSize: ms(14), fontWeight: "700", color: TEXT_MAIN, flex: 1, marginRight: hs(8) },
  itemTime: { fontSize: ms(12), color: TEXT_SUB },
  itemBody: { fontSize: ms(13), color: "#555555", lineHeight: ms(18) },
  unreadDot: {
    width: hs(8),
    height: hs(8),
    borderRadius: hs(4),
    backgroundColor: BADGE_RED,
    marginLeft: hs(10),
    alignSelf: "flex-start",
    marginTop: vs(4),
  },
  itemDeleteBtn: {
    marginLeft: hs(8),
    padding: hs(4),
    alignSelf: "flex-start",
    marginTop: vs(2),
  },
  separator: { height: 1, backgroundColor: BORDER, marginLeft: hs(76) },
  center: { flex: 1, alignItems: "center", justifyContent: "center", gap: vs(12) },
  emptyIconWrap: {
    width: 80, height: 80, borderRadius: 40,
    backgroundColor: "#F5F6F8",
    alignItems: "center", justifyContent: "center",
  },
  emptyEmoji: { fontSize: ms(36) },
  emptyText: { fontSize: ms(15), color: TEXT_SUB },

  deskHeaderRight: { flexDirection: "row", alignItems: "center", gap: 16 },
  deskMarkAllBtn: {
    paddingHorizontal: 16, paddingVertical: 8,
    borderRadius: 10, backgroundColor: "#EAF6EE",
    borderWidth: 1, borderColor: "#C6EDD8",
  },
  deskMarkAllTxt: { fontSize: 13, color: PRIMARY, fontWeight: "600" },

  deleteAction: {
    backgroundColor: BADGE_RED,
    justifyContent: "center",
    alignItems: "center",
    width: hs(80),
  },
  deleteActionText: {
    color: "#FFFFFF",
    fontSize: ms(14),
    fontWeight: "700",
  },
});
