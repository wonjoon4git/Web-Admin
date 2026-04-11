import React, { useEffect, useState, useCallback, useRef } from "react";
import {
  View,
  Text,
  ScrollView,
  StyleSheet,
  Pressable,
  RefreshControl,
  ActivityIndicator,
  Image,
} from "react-native";
import { ms, hs, vs } from "@/lib/scale";
import { router } from "expo-router";
import { Feather } from "@expo/vector-icons";
import { AppHeader } from "@/components/AppHeader";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { apiFetch } from "@/lib/api";
import { useAuth } from "@/contexts/AuthContext";
import Colors from "@/constants/colors";
import { useResponsive } from "@/lib/responsive";
import { DesktopShell } from "@/components/desktop/DesktopShell";

const C = Colors.light;
const PRIMARY = "#2DB25E";
const BORDER = "#EBEBEB";
const SIDEBAR_POLL_MS = 3000;
const PLACEHOLDER = require("../../assets/images/icon-profile-placeholder.png");

interface ChatRoom {
  id: number;
  expertName: string;
  shopName: string;
  lastMessage: string;
  updatedAt: string;
  unreadCount: number;
}

function fmtTime(s: string): string {
  const d = new Date(s);
  const h = d.getHours();
  const m = String(d.getMinutes()).padStart(2, "0");
  return `${h < 12 ? "오전" : "오후"} ${h % 12 || 12}:${m}`;
}

export default function ChatListScreen() {
  const insets = useSafeAreaInsets();
  const { isDesktop } = useResponsive();
  const { token } = useAuth();
  const [rooms, setRooms] = useState<ChatRoom[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const pollRef = useRef<ReturnType<typeof setInterval> | null>(null);

  const fetchRooms = useCallback(async (silent = false) => {
    if (!token) {
      setRooms([]);
      if (!silent) setLoading(false);
      return;
    }
    try {
      const data = await apiFetch<{ chatRooms: ChatRoom[] }>("/chat/rooms");
      setRooms(data.chatRooms ?? []);
    } catch {
      if (!silent) setRooms([]);
    } finally {
      if (!silent) setLoading(false);
    }
  }, [token]);

  useEffect(() => {
    fetchRooms();
  }, [fetchRooms]);

  useEffect(() => {
    if (!isDesktop) return;
    pollRef.current = setInterval(() => fetchRooms(true), SIDEBAR_POLL_MS);
    return () => { if (pollRef.current) clearInterval(pollRef.current); };
  }, [isDesktop, fetchRooms]);

  const onRefresh = useCallback(async () => {
    setRefreshing(true);
    await fetchRooms();
    setRefreshing(false);
  }, [fetchRooms]);

  /* ── NOT LOGGED IN ── */
  if (!token) {
    return (
      <View style={[styles.container, { paddingTop: insets.top }]}>
        <AppHeader title="채팅" onBack={() => router.back()} />
        <View style={styles.emptyContainer}>
          <Feather name="message-circle" size={48} color={C.textTertiary} />
          <Text style={styles.emptyTitle}>로그인이 필요합니다</Text>
          <Pressable style={styles.loginBtn} onPress={() => router.push("/login" as never)}>
            <Text style={styles.loginBtnText}>로그인</Text>
          </Pressable>
        </View>
      </View>
    );
  }

  /* ── DESKTOP ── */
  if (isDesktop) {
    return (
      <DesktopShell noPad scrollable={false} flexRow>
        {/* LEFT SIDEBAR */}
        <View style={dStyles.sidebar}>
          <View style={dStyles.sidebarHeader}>
            <Text style={dStyles.sidebarTitle}>채팅</Text>
          </View>
          <ScrollView
            showsVerticalScrollIndicator={false}
            refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={PRIMARY} />}
          >
            {loading ? (
              <ActivityIndicator color={PRIMARY} style={{ marginTop: 32 }} />
            ) : rooms.length === 0 ? (
              <View style={dStyles.emptyPanel}>
                <Feather name="message-circle" size={40} color="#DDD" />
                <Text style={dStyles.emptyPanelTxt}>채팅 내역이 없습니다</Text>
              </View>
            ) : rooms.map((room) => (
              <Pressable
                key={room.id}
                style={dStyles.sidebarRow}
                onPress={() => router.push(`/chat/${room.id}` as never)}
              >
                <View style={dStyles.sidebarAvatar}>
                  <Image source={PLACEHOLDER} style={{ width: 32, height: 32, borderRadius: 16 }} resizeMode="cover" />
                </View>
                <View style={{ flex: 1, gap: 2 }}>
                  <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center" }}>
                    <Text style={dStyles.sidebarName} numberOfLines={1}>{room.expertName || "전문가"}</Text>
                    <Text style={dStyles.sidebarTime}>{room.updatedAt ? fmtTime(room.updatedAt) : ""}</Text>
                  </View>
                  {room.shopName ? <Text style={dStyles.sidebarShop} numberOfLines={1}>{room.shopName}</Text> : null}
                  <Text style={dStyles.sidebarMsg} numberOfLines={1}>{room.lastMessage || "대화를 시작해보세요"}</Text>
                </View>
                {room.unreadCount > 0 && (
                  <View style={dStyles.sidebarBadge}>
                    <Text style={dStyles.sidebarBadgeTxt}>{room.unreadCount > 9 ? "9+" : room.unreadCount}</Text>
                  </View>
                )}
              </Pressable>
            ))}
          </ScrollView>
        </View>

        {/* RIGHT PLACEHOLDER */}
        <View style={dStyles.main}>
          <View style={dStyles.placeholder}>
            <Feather name="message-circle" size={56} color="#D0D2D6" />
            <Text style={dStyles.placeholderTitle}>채팅방을 선택하세요</Text>
            <Text style={dStyles.placeholderSub}>왼쪽 목록에서 대화할 채팅방을 선택하세요</Text>
          </View>
        </View>
      </DesktopShell>
    );
  }

  /* ── MOBILE ── */
  return (
    <View style={[styles.container, { paddingTop: insets.top }]}>
      <AppHeader title="채팅" onBack={() => router.back()} />
      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={styles.listContent}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={C.primary} />}
      >
        {loading ? (
          <ActivityIndicator color={C.primary} style={{ marginTop: 40 }} />
        ) : rooms.length === 0 ? (
          <View style={styles.emptyContainer}>
            <Feather name="message-circle" size={48} color={C.textTertiary} />
            <Text style={styles.emptyTitle}>채팅 내역이 없습니다</Text>
            <Text style={styles.emptySub}>수선 전문가에게 문의하면 여기에 표시됩니다</Text>
          </View>
        ) : rooms.map((room) => (
          <Pressable
            key={room.id}
            style={({ pressed }) => [styles.roomCard, pressed && { opacity: 0.85 }]}
            onPress={() => router.push(`/chat/${room.id}` as never)}
          >
            <View style={styles.roomAvatar}>
              <Image source={PLACEHOLDER} style={{ width: 28, height: 28, borderRadius: 14 }} resizeMode="cover" />
            </View>
            <View style={styles.roomContent}>
              <View style={styles.roomHeader}>
                <Text style={styles.roomName} numberOfLines={1}>{room.expertName || "전문가"}</Text>
                <Text style={styles.roomTime}>
                  {room.updatedAt ? new Date(room.updatedAt).toLocaleDateString("ko-KR") : ""}
                </Text>
              </View>
              {room.shopName ? <Text style={styles.roomShop} numberOfLines={1}>{room.shopName}</Text> : null}
              <Text style={styles.roomLastMsg} numberOfLines={1}>
                {room.lastMessage || "대화를 시작해보세요"}
              </Text>
            </View>
            {room.unreadCount > 0 && (
              <View style={styles.unreadBadge}>
                <Text style={styles.unreadText}>{room.unreadCount > 9 ? "9+" : room.unreadCount}</Text>
              </View>
            )}
          </Pressable>
        ))}
      </ScrollView>
    </View>
  );
}

const dStyles = StyleSheet.create({
  sidebar: {
    width: 300,
    backgroundColor: "#fff",
    borderRightWidth: 1,
    borderRightColor: BORDER,
    flexDirection: "column",
    flexShrink: 0,
  },
  sidebarHeader: {
    paddingHorizontal: 20,
    paddingVertical: 18,
    borderBottomWidth: 1,
    borderBottomColor: "#F0F0F0",
  },
  sidebarTitle: { fontSize: 18, fontWeight: "800", color: "#111" },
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
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: "#EEE",
    overflow: "hidden",
    alignItems: "center",
    justifyContent: "center",
    flexShrink: 0,
  },
  sidebarName: { fontSize: 14, fontWeight: "700", color: "#111", flex: 1 },
  sidebarShop: { fontSize: 12, color: PRIMARY },
  sidebarTime: { fontSize: 11, color: "#BBB" },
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
  emptyPanel: { alignItems: "center", paddingVertical: 60, gap: 12 },
  emptyPanelTxt: { fontSize: 14, color: "#BBB" },
  main: {
    flex: 1,
    backgroundColor: "#F5F6F8",
    alignItems: "center",
    justifyContent: "center",
  },
  placeholder: { alignItems: "center", gap: 12 },
  placeholderTitle: { fontSize: 18, fontWeight: "600", color: "#C0C2C6" },
  placeholderSub: { fontSize: 14, color: "#D0D2D6", textAlign: "center" },
});

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: C.background },
  listContent: { padding: hs(16) },
  roomCard: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: C.surface,
    borderRadius: hs(12),
    padding: hs(14),
    marginBottom: vs(10),
    borderWidth: 1,
    borderColor: C.border,
    gap: hs(12),
  },
  roomAvatar: {
    width: hs(48),
    height: hs(48),
    borderRadius: hs(24),
    backgroundColor: C.primaryBg,
    alignItems: "center",
    justifyContent: "center",
    flexShrink: 0,
    overflow: "hidden",
  },
  roomContent: { flex: 1, gap: vs(2) },
  roomHeader: { flexDirection: "row", justifyContent: "space-between", alignItems: "center" },
  roomName: { fontSize: ms(15), fontWeight: "600", color: C.text, flex: 1, marginRight: hs(8) },
  roomTime: { fontSize: ms(11), color: C.textTertiary, flexShrink: 0 },
  roomShop: { fontSize: ms(12), color: PRIMARY },
  roomLastMsg: { fontSize: ms(13), color: C.textTertiary, marginTop: vs(2) },
  unreadBadge: {
    backgroundColor: C.primary,
    borderRadius: hs(10),
    minWidth: hs(20),
    height: hs(20),
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: hs(6),
    flexShrink: 0,
  },
  unreadText: { color: "#fff", fontSize: ms(11), fontWeight: "700" },
  emptyContainer: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    gap: vs(12),
    padding: hs(40),
    minHeight: vs(400),
  },
  emptyTitle: { fontSize: ms(16), fontWeight: "600", color: C.textSecondary },
  emptySub: { fontSize: ms(14), color: C.textTertiary, textAlign: "center" },
  loginBtn: {
    backgroundColor: C.primary,
    paddingHorizontal: hs(32),
    paddingVertical: vs(12),
    borderRadius: hs(8),
    marginTop: vs(8),
  },
  loginBtnText: { color: "#fff", fontWeight: "600", fontSize: ms(15) },
});
