import React, { useCallback, useState } from "react";
import {
  ActivityIndicator,
  FlatList,
  Pressable,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { Feather } from "@expo/vector-icons";
import { router, useFocusEffect } from "expo-router";
import { apiFetch } from "@/lib/api";
import { useNotification } from "@/contexts/NotificationContext";

const PRIMARY = "#2DB25E";
const BADGE_RED = "#FF3B30";
const BORDER = "#F2F3F5";
const TEXT_MAIN = "#111111";
const TEXT_SUB = "#888888";

interface UserNotification {
  id: number;
  type: string;
  title: string;
  body: string;
  isRead: boolean;
  relatedId?: number;
  createdAt: string;
}

const TYPE_META: Record<string, { emoji: string; color: string }> = {
  RESERVATION_CONFIRMED: { emoji: "✅", color: "#2DB25E" },
  RESERVATION_CANCELED: { emoji: "❌", color: "#EF4444" },
  REPAIR_STEP_CHANGED: { emoji: "🔧", color: "#F59E0B" },
  REPAIR_COMPLETED: { emoji: "🎉", color: "#2DB25E" },
  PAYMENT_REQUESTED: { emoji: "💳", color: "#8B5CF6" },
};

function timeAgo(dateStr: string): string {
  const now = Date.now();
  const then = new Date(dateStr).getTime();
  const ms = now - then;
  const h = Math.floor(ms / 3600000);
  if (h < 1) return "방금 전";
  if (h < 24) return `${h}시간 전`;
  const d = Math.floor(h / 24);
  return `${d}일 전`;
}

export function NotificationsPanel() {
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
    } catch {}
  }, [refresh]);

  const markAllRead = useCallback(async () => {
    try {
      await apiFetch("/notifications/read-all", { method: "PATCH" });
      setNotifications((prev) => prev.map((n) => ({ ...n, isRead: true })));
      refresh();
    } catch {}
  }, [refresh]);

  const deleteNotification = useCallback(async (id: number) => {
    try {
      await apiFetch(`/notifications/${id}`, { method: "DELETE" });
      setNotifications((prev) => prev.filter((n) => n.id !== id));
      refresh();
    } catch {}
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

  if (isLoading) {
    return (
      <View style={s.center}>
        <ActivityIndicator color={PRIMARY} />
      </View>
    );
  }

  if (notifications.length === 0) {
    return (
      <View style={s.center}>
        <View style={s.emptyIconWrap}>
          <Text style={s.emptyEmoji}>🔔</Text>
        </View>
        <Text style={s.emptyText}>아직 알림이 없어요</Text>
      </View>
    );
  }

  return (
    <View style={s.root}>
      {unreadCount > 0 && (
        <View style={s.topBar}>
          <Text style={s.unreadHint}>{unreadCount}개 읽지 않은 알림</Text>
          <Pressable onPress={markAllRead} hitSlop={8}>
            <Text style={s.markAllTxt}>모두 읽기</Text>
          </Pressable>
        </View>
      )}
      <FlatList
        data={notifications}
        keyExtractor={(item) => String(item.id)}
        renderItem={({ item }) => {
          const meta = TYPE_META[item.type] ?? { emoji: "🔔", color: PRIMARY };
          return (
            <Pressable
              style={[s.item, !item.isRead && s.itemUnread]}
              onPress={() => handlePress(item)}
            >
              <View style={[s.iconCircle, { backgroundColor: meta.color + "18" }]}>
                <Text style={s.emoji}>{meta.emoji}</Text>
              </View>
              <View style={s.itemContent}>
                <View style={s.itemRow}>
                  <Text style={s.itemTitle} numberOfLines={1}>{item.title}</Text>
                  <Text style={s.itemTime}>{timeAgo(item.createdAt)}</Text>
                </View>
                <Text style={s.itemBody} numberOfLines={2}>{item.body}</Text>
              </View>
              {!item.isRead && <View style={s.unreadDot} />}
              <Pressable
                style={s.deleteBtn}
                hitSlop={8}
                onPress={(e) => { e.stopPropagation?.(); deleteNotification(item.id); }}
              >
                <Feather name="trash-2" size={14} color="#CCC" />
              </Pressable>
            </Pressable>
          );
        }}
        ItemSeparatorComponent={() => <View style={s.separator} />}
        contentContainerStyle={{ paddingBottom: 24 }}
        showsVerticalScrollIndicator={false}
      />
    </View>
  );
}

const s = StyleSheet.create({
  root: { flex: 1 },
  center: { flex: 1, alignItems: "center", justifyContent: "center", gap: 12 },
  emptyIconWrap: {
    width: 72, height: 72, borderRadius: 36,
    backgroundColor: "#F5F6F8", alignItems: "center", justifyContent: "center",
  },
  emptyEmoji: { fontSize: 32 },
  emptyText: { fontSize: 15, color: TEXT_SUB },

  topBar: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    paddingHorizontal: 20,
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: BORDER,
    backgroundColor: "#FAFAFA",
  },
  unreadHint: { fontSize: 13, color: TEXT_SUB },
  markAllTxt: { fontSize: 13, color: PRIMARY, fontWeight: "600" },

  item: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 20,
    paddingVertical: 14,
    backgroundColor: "#FFFFFF",
  },
  itemUnread: { backgroundColor: "#F7FDF9" },
  iconCircle: {
    width: 40, height: 40, borderRadius: 20,
    alignItems: "center", justifyContent: "center",
    marginRight: 12, flexShrink: 0,
  },
  emoji: { fontSize: 18 },
  itemContent: { flex: 1 },
  itemRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 3,
  },
  itemTitle: { fontSize: 13, fontWeight: "700", color: TEXT_MAIN, flex: 1, marginRight: 8 },
  itemTime: { fontSize: 11, color: TEXT_SUB },
  itemBody: { fontSize: 12, color: "#555555", lineHeight: 18 },
  unreadDot: {
    width: 7, height: 7, borderRadius: 4,
    backgroundColor: BADGE_RED, marginLeft: 8,
    alignSelf: "flex-start", marginTop: 4,
  },
  deleteBtn: { marginLeft: 8, padding: 4, alignSelf: "flex-start", marginTop: 2 },
  separator: { height: 1, backgroundColor: BORDER, marginLeft: 72 },
});
