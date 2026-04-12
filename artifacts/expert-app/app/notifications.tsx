import React, { useCallback, useRef } from "react";
import {
  FlatList,
  Image,
  Pressable,
  StyleSheet,
  Text,
  View,
  ActivityIndicator,
  Animated,
} from "react-native";
import Swipeable from "react-native-gesture-handler/Swipeable";

import { useSafeAreaInsets } from "react-native-safe-area-context";
import { router, useFocusEffect } from "expo-router";
import { useNotifications, ExpertNotification } from "@/contexts/NotificationContext";
import { hs, vs, ms, useResponsive } from "@/utils/responsive";
import { DesktopShell } from "@/components/DesktopShell";
import { Ionicons } from "@expo/vector-icons";

const ICON_BACK = require("../assets/images/expert-icon-chevron-left.png");

const PRIMARY = "#2DB25E";
const TEXT_MAIN = "#111111";
const TEXT_SUB = "#888888";
const BORDER = "#EBEBEB";
const BADGE_RED = "#FF3B30";

const TYPE_META: Record<
  ExpertNotification["type"],
  { iconName: React.ComponentProps<typeof Ionicons>["name"]; color: string }
> = {
  NEW_RESERVATION: { iconName: "calendar-outline", color: "#2DB25E" },
  RESERVATION_CANCELED: { iconName: "close-circle", color: "#FF3B30" },
  NEW_MESSAGE: { iconName: "chatbubble-outline", color: "#007AFF" },
  NEW_REVIEW: { iconName: "star-outline", color: "#FF9500" },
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
  item: ExpertNotification;
  onPress: (item: ExpertNotification) => void;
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
    </Pressable>
  );
}

function SwipeableNotificationItem({
  item,
  onPress,
  onDelete,
}: {
  item: ExpertNotification;
  onPress: (item: ExpertNotification) => void;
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
  const { isDesktop } = useResponsive();
  const { notifications, isLoading, fetchNotifications, markRead, markAllRead, unreadCount, deleteNotification } =
    useNotifications();

  useFocusEffect(
    useCallback(() => {
      fetchNotifications();
    }, [fetchNotifications])
  );

  const goBack = () => { if (router.canGoBack()) router.back(); else router.replace("/(tabs)/my"); };

  function handlePress(item: ExpertNotification) {
    markRead(item.id);
    switch (item.type) {
      case "NEW_RESERVATION":
      case "RESERVATION_CANCELED":
        if (item.relatedId) router.push(`/reservation/${item.relatedId}` as any);
        break;
      case "NEW_MESSAGE":
        if (item.relatedId) router.push(`/chat/${item.relatedId}` as any);
        break;
      case "NEW_REVIEW":
        router.push("/(tabs)/in-progress" as any);
        break;
    }
  }

  if (isDesktop) {
    return (
      <DesktopShell maxWidth={760}>
        <View style={dStyles.pageHeader}>
          <Pressable onPress={goBack} hitSlop={12} style={dStyles.backBtn}>
            <Image source={ICON_BACK} style={[dStyles.backIcon, { tintColor: "#222" }]} resizeMode="contain" />
          </Pressable>
          <Text style={dStyles.pageTitle}>알림</Text>
          {unreadCount > 0 && (
            <Pressable onPress={markAllRead} hitSlop={8} style={dStyles.readAllBtn}>
              <Text style={dStyles.readAllTxt}>모두 읽기</Text>
            </Pressable>
          )}
        </View>
        {isLoading && notifications.length === 0 ? (
          <View style={styles.center}><ActivityIndicator color={PRIMARY} size="large" /></View>
        ) : notifications.length === 0 ? (
          <View style={styles.center}>
            <Ionicons name="notifications-outline" size={ms(36)} color="#DDD" />
            <Text style={styles.emptyText}>아직 알림이 없어요</Text>
          </View>
        ) : (
          <View style={dStyles.card}>
            {notifications.map((item, idx) => (
              <View key={item.id}>
                <Pressable
                  style={[styles.item, !item.isRead && styles.itemUnread, dStyles.itemWrap]}
                  onPress={() => handlePress(item)}
                >
                  <View style={[styles.iconCircle, { backgroundColor: (TYPE_META[item.type] ?? { iconName: "notifications", color: PRIMARY }).color + "18" }]}>
                    <Ionicons name={(TYPE_META[item.type] ?? { iconName: "notifications" as React.ComponentProps<typeof Ionicons>["name"] }).iconName} size={ms(20)} color={(TYPE_META[item.type] ?? { color: PRIMARY }).color} />
                  </View>
                  <View style={styles.itemContent}>
                    <View style={styles.itemRow}>
                      <Text style={styles.itemTitle} numberOfLines={1}>{item.title}</Text>
                      <Text style={styles.itemTime}>{timeAgo(item.createdAt)}</Text>
                    </View>
                    <Text style={styles.itemBody} numberOfLines={2}>{item.body}</Text>
                  </View>
                  {!item.isRead && <View style={styles.unreadDot} />}
                  <Pressable onPress={() => deleteNotification(item.id)} hitSlop={8} style={dStyles.delBtn}>
                    <Text style={dStyles.delTxt}>×</Text>
                  </Pressable>
                </Pressable>
                {idx < notifications.length - 1 && <View style={styles.separator} />}
              </View>
            ))}
          </View>
        )}
      </DesktopShell>
    );
  }

  return (
    <View style={[styles.container, { paddingTop: insets.top }]}>
      <View style={styles.header}>
        <Pressable style={styles.headerSide} hitSlop={12} onPress={goBack}>
          <Image source={ICON_BACK} style={[styles.backIcon, { tintColor: "#222" }]} resizeMode="contain" />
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

      {isLoading && notifications.length === 0 ? (
        <View style={styles.center}>
          <ActivityIndicator color={PRIMARY} />
        </View>
      ) : notifications.length === 0 ? (
        <View style={styles.center}>
          <Ionicons name="notifications-outline" size={ms(48)} color="#DDD" />
          <Text style={styles.emptyText}>아직 알림이 없어요</Text>
        </View>
      ) : (
        <FlatList
          data={notifications}
          keyExtractor={(item) => String(item.id)}
          renderItem={({ item }) => (
            <SwipeableNotificationItem item={item} onPress={handlePress} onDelete={deleteNotification} />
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
    paddingHorizontal: hs(16),
    paddingVertical: vs(14),
  },
  headerSide: { width: hs(56) },
  backIcon: { width: hs(10), height: vs(18) },
  headerTitle: { fontSize: ms(16), fontWeight: "600", color: TEXT_MAIN },
  readAllBtn: { fontSize: ms(13), color: PRIMARY, fontWeight: "600" },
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
  separator: { height: 1, backgroundColor: BORDER, marginLeft: hs(76) },
  center: { flex: 1, alignItems: "center", justifyContent: "center", gap: hs(12) },
  emptyEmoji: { fontSize: ms(48) },
  emptyText: { fontSize: ms(15), color: TEXT_SUB },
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

const dStyles = StyleSheet.create({
  pageHeader: { flexDirection: "row", alignItems: "center", gap: 12, marginBottom: 28 },
  backBtn: { padding: 8 },
  backIcon: { width: 10, height: 18 },
  pageTitle: { fontSize: 26, fontWeight: "800", color: TEXT_MAIN },
  readAllBtn: {
    marginLeft: "auto" as any,
    paddingHorizontal: 14, paddingVertical: 7,
    borderRadius: 20, borderWidth: 1, borderColor: PRIMARY,
  },
  readAllTxt: { fontSize: 13, fontWeight: "600", color: PRIMARY },
  card: {
    backgroundColor: "#fff",
    borderRadius: 20,
    borderWidth: 1,
    borderColor: BORDER,
    overflow: "hidden",
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.05,
    shadowRadius: 8,
  },
  itemWrap: { paddingHorizontal: 24, paddingVertical: 16 },
  delBtn: {
    width: 32, height: 32, borderRadius: 16,
    backgroundColor: "#F5F5F5",
    alignItems: "center", justifyContent: "center",
    marginLeft: 8, flexShrink: 0,
  },
  delTxt: { fontSize: 18, color: "#999", lineHeight: 20, fontWeight: "400" },
});
