import React, { useCallback, useEffect, useRef, useState } from "react";
import {
  ActivityIndicator,
  Image,
  Platform,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { router, useFocusEffect } from "expo-router";
import { SafeAreaView } from "react-native-safe-area-context";
import { useAuth } from "@/contexts/AuthContext";
import { useNotifications } from "@/contexts/NotificationContext";
import { hs, vs, ms, useResponsive, DESKTOP_NAV_HEIGHT, CONTENT_MAX_WIDTH } from "@/utils/responsive";
import { getApiBaseUrl } from "@/utils/api";

const PRIMARY = "#2DB25E";
const BORDER = "#EBEBEB";
const TEXT_MAIN = "#111111";
const TEXT_SUB = "#888888";

interface ChatRoom {
  id: number;
  userId: number;
  userName: string | null;
  lastMessage: string | null;
  lastMessageAt: string | null;
  expertUnreadCount: number;
}

function fmtTime(iso: string | null): string {
  if (!iso) return "";
  const d = new Date(iso);
  const now = new Date();
  const isToday = d.toDateString() === now.toDateString();
  if (isToday) {
    const h = d.getHours();
    const m = String(d.getMinutes()).padStart(2, "0");
    const ampm = h < 12 ? "오전" : "오후";
    return `${ampm} ${h % 12 || 12}:${m}`;
  }
  return `${d.getMonth() + 1}/${d.getDate()}`;
}

function RoomRow({ room, isDesktop, idx, total }: { room: ChatRoom; isDesktop: boolean; idx: number; total: number }) {
  const isLast = idx === total - 1;
  return (
    <Pressable
      style={[
        isDesktop ? dStyles.row : styles.row,
        !isLast && (isDesktop ? dStyles.rowBorder : styles.rowBorder),
      ]}
      onPress={() => router.push(`/chat/${room.id}`)}
      android_ripple={{ color: "#F0F0F0" }}
    >
      <View style={isDesktop ? dStyles.avatar : styles.avatar}>
        <Image
          source={require("../../assets/images/icon-profile-placeholder.png")}
          style={isDesktop ? dStyles.avatarImg : styles.avatarImg}
          resizeMode="cover"
        />
      </View>
      <View style={styles.content}>
        <View style={styles.topRow}>
          <Text style={isDesktop ? dStyles.name : styles.name} numberOfLines={1}>
            {room.userName ? `${room.userName} 님` : "이용자"}
          </Text>
          <Text style={isDesktop ? dStyles.time : styles.time}>{fmtTime(room.lastMessageAt)}</Text>
        </View>
        <View style={styles.bottomRow}>
          <Text style={isDesktop ? dStyles.lastMsg : styles.lastMsg} numberOfLines={1}>
            {room.lastMessage ?? "대화를 시작해보세요"}
          </Text>
          {room.expertUnreadCount > 0 && (
            <View style={styles.unreadBadge}>
              <Text style={styles.unreadBadgeText}>
                {room.expertUnreadCount > 9 ? "9+" : room.expertUnreadCount}
              </Text>
            </View>
          )}
        </View>
      </View>
    </Pressable>
  );
}

export default function ChatListScreen() {
  const { token } = useAuth();
  const { unreadCount } = useNotifications();
  const { isDesktop } = useResponsive();
  const BASE_URL = getApiBaseUrl();

  const [rooms, setRooms] = useState<ChatRoom[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const pollRef = useRef<ReturnType<typeof setInterval> | null>(null);

  const [isFocused, setIsFocused] = useState(true);
  useFocusEffect(
    useCallback(() => {
      setIsFocused(true);
      return () => setIsFocused(false);
    }, [])
  );

  const fetchRooms = useCallback(async (silent = false) => {
    if (!token) { if (!silent) setLoading(false); return; }
    try {
      const res = await fetch(`${BASE_URL}/expert/chat/rooms`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (res.ok) {
        const data = await res.json();
        setRooms(data.chatRooms ?? []);
      }
    } catch {
      // ignore
    } finally {
      if (!silent) setLoading(false);
    }
  }, [token, BASE_URL]);

  useEffect(() => {
    fetchRooms();
    pollRef.current = setInterval(() => fetchRooms(true), 2000);
    const onFocus = () => { if (document.visibilityState === "visible") fetchRooms(true); };
    document.addEventListener("visibilitychange", onFocus);
    return () => {
      if (pollRef.current) clearInterval(pollRef.current);
      document.removeEventListener("visibilitychange", onFocus);
    };
  }, [fetchRooms]);

  const onRefresh = useCallback(async () => {
    setRefreshing(true);
    await fetchRooms();
    setRefreshing(false);
  }, [fetchRooms]);

  /* ── Desktop layout ── */
  if (isDesktop) {
    return (
      <View
        style={{
          position: "fixed" as any,
          top: DESKTOP_NAV_HEIGHT,
          left: 0, right: 0, bottom: 0,
          zIndex: 5,
          display: isFocused ? "flex" : ("none" as any),
          flexDirection: "row",
        }}
      >
        {/* LEFT SIDEBAR — room list */}
        <View style={dStyles.sidebar}>
          <View style={dStyles.sidebarHeader}>
            <Text style={dStyles.sidebarTitle}>채팅</Text>
            {unreadCount > 0 && (
              <View style={dStyles.unreadPill}>
                <Text style={dStyles.unreadPillTxt}>{unreadCount > 99 ? "99+" : unreadCount}</Text>
              </View>
            )}
          </View>
          <ScrollView showsVerticalScrollIndicator={false} style={{ flex: 1 }}>
            {loading ? (
              <View style={dStyles.center}>
                <ActivityIndicator color={PRIMARY} />
              </View>
            ) : rooms.length === 0 ? (
              <View style={dStyles.emptyWrap}>
                <Image
                  source={require("../../assets/images/expert-tab-chat.png")}
                  style={dStyles.emptyIcon}
                  resizeMode="contain"
                />
                <Text style={dStyles.emptyText}>채팅이 없습니다</Text>
              </View>
            ) : rooms.map((r) => (
              <Pressable
                key={r.id}
                style={dStyles.sidebarRow}
                onPress={() => router.push(`/chat/${r.id}` as never)}
              >
                <View style={dStyles.sidebarAvatar}>
                  <Image
                    source={require("../../assets/images/icon-profile-placeholder.png")}
                    style={{ width: 32, height: 32, borderRadius: 16 }}
                    resizeMode="cover"
                  />
                </View>
                <View style={{ flex: 1, gap: 2 }}>
                  <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center" }}>
                    <Text style={dStyles.sidebarName} numberOfLines={1}>
                      {r.userName ? `${r.userName} 님` : "이용자"}
                    </Text>
                    <Text style={dStyles.sidebarTime}>{fmtTime(r.lastMessageAt)}</Text>
                  </View>
                  <Text style={dStyles.sidebarMsg} numberOfLines={1}>
                    {r.lastMessage ?? "대화를 시작해보세요"}
                  </Text>
                </View>
                {r.expertUnreadCount > 0 && (
                  <View style={dStyles.sidebarBadge}>
                    <Text style={dStyles.sidebarBadgeTxt}>
                      {r.expertUnreadCount > 9 ? "9+" : r.expertUnreadCount}
                    </Text>
                  </View>
                )}
              </Pressable>
            ))}
          </ScrollView>
        </View>

        {/* RIGHT — empty state */}
        <View style={dStyles.emptyPane}>
          <Image
            source={require("../../assets/images/expert-tab-chat.png")}
            style={{ width: 56, height: 56, opacity: 0.2, marginBottom: 16 }}
            resizeMode="contain"
          />
          <Text style={dStyles.emptyPaneText}>채팅방을 선택해주세요</Text>
        </View>
      </View>
    );
  }

  /* ── Mobile layout ── */
  return (
    <SafeAreaView style={styles.container} edges={["top"]}>
      <View style={styles.header}>
        <Image
          source={require("../../assets/images/expert-logo.png")}
          style={styles.logo}
          resizeMode="contain"
        />
        <Pressable hitSlop={8} onPress={() => router.push("/notifications" as never)}>
          <View>
            <Image
              source={require("../../assets/images/expert-icon-bell.png")}
              style={styles.bellIcon}
              resizeMode="contain"
            />
            {unreadCount > 0 && (
              <View style={styles.badge}>
                <Text style={styles.badgeText}>{unreadCount > 99 ? "99+" : String(unreadCount)}</Text>
              </View>
            )}
          </View>
        </Pressable>
      </View>

      {loading ? (
        <View style={styles.center}>
          <ActivityIndicator color={PRIMARY} />
        </View>
      ) : (
        <ScrollView
          showsVerticalScrollIndicator={false}
          refreshControl={
            <RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={PRIMARY} />
          }
        >
          {rooms.length === 0 ? (
            <View style={styles.emptyWrap}>
              <Image
                source={require("../../assets/images/expert-tab-chat.png")}
                style={styles.emptyIcon}
                resizeMode="contain"
              />
              <Text style={styles.emptyText}>채팅 내역이 없습니다</Text>
              <Text style={styles.emptySubText}>이용자가 문의하면 여기에 표시됩니다</Text>
            </View>
          ) : (
            rooms.map((room, idx) => (
              <RoomRow key={room.id} room={room} isDesktop={false} idx={idx} total={rooms.length} />
            ))
          )}
        </ScrollView>
      )}
    </SafeAreaView>
  );
}

/* ── Mobile styles ── */
const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: "#fff" },
  header: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: hs(20),
    paddingVertical: vs(14),
    backgroundColor: "#fff",
  },
  logo: { width: hs(72), height: vs(28) },
  bellIcon: { width: hs(22), height: vs(22) },
  badge: {
    position: "absolute",
    top: -5, right: -6,
    minWidth: hs(16), height: vs(16),
    borderRadius: hs(8),
    backgroundColor: "#FF3B30",
    alignItems: "center", justifyContent: "center",
    paddingHorizontal: hs(3),
  },
  badgeText: { fontSize: ms(10), color: "#fff", fontWeight: "700" },
  center: { flex: 1, alignItems: "center", justifyContent: "center", paddingTop: vs(80) },
  emptyWrap: { alignItems: "center", paddingTop: vs(80), gap: vs(10) },
  emptyIcon: { width: hs(48), height: vs(48), opacity: 0.3, marginBottom: vs(4) },
  emptyText: { fontSize: ms(16), fontWeight: "600", color: TEXT_SUB },
  emptySubText: { fontSize: ms(14), color: "#BBBBBB", textAlign: "center" },
  row: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: hs(20),
    paddingVertical: vs(16),
    gap: hs(14),
    backgroundColor: "#fff",
  },
  rowBorder: { borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: BORDER },
  avatar: {
    width: hs(48), height: hs(48),
    borderRadius: hs(24),
    overflow: "hidden",
    backgroundColor: "#F0F0F0",
    flexShrink: 0,
  },
  avatarImg: { width: hs(48), height: hs(48) },
  content: { flex: 1, gap: vs(4) },
  topRow: { flexDirection: "row", alignItems: "center", justifyContent: "space-between" },
  name: { fontSize: ms(15), fontWeight: "700", color: TEXT_MAIN, flex: 1, marginRight: hs(8) },
  time: { fontSize: ms(12), color: TEXT_SUB, flexShrink: 0 },
  bottomRow: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: hs(8) },
  lastMsg: { fontSize: ms(13), color: TEXT_SUB, flex: 1 },
  unreadBadge: {
    minWidth: hs(22), height: vs(22),
    borderRadius: hs(11),
    backgroundColor: PRIMARY,
    alignItems: "center", justifyContent: "center",
    paddingHorizontal: hs(6), flexShrink: 0,
  },
  unreadBadgeText: { fontSize: ms(11), fontWeight: "700", color: "#fff" },
});

/* ── Desktop styles ── */
const dStyles = StyleSheet.create({
  sidebar: {
    width: 280,
    backgroundColor: "#fff",
    borderRightWidth: 1,
    borderRightColor: "#EBEBEB",
    flexDirection: "column",
  },
  sidebarHeader: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    paddingHorizontal: 20,
    paddingVertical: 16,
    borderBottomWidth: 1,
    borderBottomColor: "#F0F0F0",
  },
  sidebarTitle: { fontSize: 18, fontWeight: "800", color: "#111" },
  unreadPill: {
    backgroundColor: PRIMARY,
    borderRadius: 10,
    minWidth: 20,
    height: 20,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 5,
  },
  unreadPillTxt: { fontSize: 11, fontWeight: "700", color: "#fff" },
  sidebarRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    paddingHorizontal: 16,
    paddingVertical: 14,
    borderBottomWidth: 1,
    borderBottomColor: "#F5F5F5",
  },
  sidebarAvatar: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: "#EEE",
    overflow: "hidden",
    alignItems: "center",
    justifyContent: "center",
    flexShrink: 0,
  },
  sidebarName: { fontSize: 14, fontWeight: "700", color: "#111", flex: 1 },
  sidebarTime: { fontSize: 11, color: "#BBB", flexShrink: 0 },
  sidebarMsg: { fontSize: 12, color: "#888" },
  sidebarBadge: {
    backgroundColor: PRIMARY,
    borderRadius: 10,
    minWidth: 18,
    height: 18,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 4,
    flexShrink: 0,
  },
  sidebarBadgeTxt: { fontSize: 10, fontWeight: "700", color: "#fff" },
  center: { alignItems: "center", justifyContent: "center", paddingVertical: 60 },
  emptyWrap: { alignItems: "center", paddingVertical: 60, gap: 10 },
  emptyIcon: { width: 48, height: 48, opacity: 0.2, marginBottom: 4 },
  emptyText: { fontSize: 13, color: "#BBB" },
  emptyPane: {
    flex: 1,
    backgroundColor: "#F5F6F8",
    alignItems: "center",
    justifyContent: "center",
  },
  emptyPaneText: { fontSize: 15, color: "#BBB", fontWeight: "500" },
  /* Mobile rows (still used in mobile layout via RoomRow) */
  row: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 28,
    paddingVertical: 20,
    gap: 18,
    backgroundColor: "#fff",
  },
  rowBorder: { borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: BORDER },
  avatar: {
    width: 56, height: 56,
    borderRadius: 28,
    overflow: "hidden",
    backgroundColor: "#F0F0F0",
    flexShrink: 0,
  },
  avatarImg: { width: 56, height: 56 },
  name: { fontSize: 16, fontWeight: "700", color: TEXT_MAIN, flex: 1, marginRight: 8 },
  time: { fontSize: 13, color: TEXT_SUB, flexShrink: 0 },
  lastMsg: { fontSize: 14, color: TEXT_SUB, flex: 1 },
});
