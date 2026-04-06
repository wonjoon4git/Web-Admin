import React, { useEffect, useState, useCallback } from "react";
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
import { PngIcon } from "@/components/PngIcon";
import { AppHeader } from "@/components/AppHeader";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { apiFetch } from "@/lib/api";
import { useAuth } from "@/contexts/AuthContext";
import Colors from "@/constants/colors";

const C = Colors.light;

interface ChatRoom {
  id: number;
  expertName: string;
  shopName: string;
  lastMessage: string;
  updatedAt: string;
  unreadCount: number;
}

export default function ChatListScreen() {
  const insets = useSafeAreaInsets();
  const { token } = useAuth();
  const [rooms, setRooms] = useState<ChatRoom[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const fetchRooms = useCallback(async () => {
    if (!token) {
      setRooms([]);
      setLoading(false);
      return;
    }
    try {
      const data = await apiFetch<{ chatRooms: ChatRoom[] }>("/chat/rooms");
      setRooms(data.chatRooms || []);
    } catch {
      setRooms([]);
    } finally {
      setLoading(false);
    }
  }, [token]);

  useEffect(() => {
    fetchRooms();
  }, [fetchRooms]);

  const onRefresh = useCallback(async () => {
    setRefreshing(true);
    await fetchRooms();
    setRefreshing(false);
  }, [fetchRooms]);

  if (!token) {
    return (
      <View style={[styles.container, { paddingTop: insets.top }]}>
        <AppHeader title="알림" onBack={() => router.back()} />
        <View style={styles.emptyContainer}>
          <Feather name="message-circle" size={48} color={C.textTertiary} />
          <Text style={styles.emptyTitle}>로그인이 필요합니다</Text>
          <Pressable style={styles.loginBtn} onPress={() => router.push("/login")}>
            <Text style={styles.loginBtnText}>로그인</Text>
          </Pressable>
        </View>
      </View>
    );
  }

  return (
    <View style={[styles.container, { paddingTop: insets.top }]}>
      <AppHeader title="알림" onBack={() => router.back()} />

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
        ) : (
          rooms.map((room) => (
            <Pressable
              key={room.id}
              style={styles.roomCard}
              onPress={() => router.push(`/chat/${room.id}`)}
            >
              <View style={styles.roomAvatar}>
                <Image source={require("../../assets/images/icon-susunjip-logo.png")} style={{ width: 24, height: 24 }} resizeMode="contain" />
              </View>
              <View style={styles.roomContent}>
                <View style={styles.roomHeader}>
                  <Text style={styles.roomName} numberOfLines={1}>{room.expertName}</Text>
                  <Text style={styles.roomTime}>
                    {room.updatedAt ? new Date(room.updatedAt).toLocaleDateString("ko-KR") : ""}
                  </Text>
                </View>
                <Text style={styles.roomShop} numberOfLines={1}>{room.shopName}</Text>
                <Text style={styles.roomLastMsg} numberOfLines={1}>
                  {room.lastMessage || "대화를 시작해보세요"}
                </Text>
              </View>
              {room.unreadCount > 0 && (
                <View style={styles.unreadBadge}>
                  <Text style={styles.unreadText}>{room.unreadCount}</Text>
                </View>
              )}
            </Pressable>
          ))
        )}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: C.background },
  header: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: hs(16),
    paddingVertical: vs(12),
    backgroundColor: C.surface,
    borderBottomWidth: 1,
    borderBottomColor: C.border,
    gap: hs(12),
  },
  backBtn: { padding: hs(4) },
  headerTitle: { flex: 1, fontSize: ms(18), fontWeight: "700", color: C.text },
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
    width: hs(44),
    height: hs(44),
    borderRadius: hs(22),
    backgroundColor: C.primaryBg,
    alignItems: "center",
    justifyContent: "center",
  },
  roomContent: { flex: 1, gap: vs(2) },
  roomHeader: { flexDirection: "row", justifyContent: "space-between", alignItems: "center" },
  roomName: { fontSize: ms(15), fontWeight: "600", color: C.text, flex: 1, marginRight: hs(8) },
  roomTime: { fontSize: ms(11), color: C.textTertiary },
  roomShop: { fontSize: ms(12), color: C.textSecondary },
  roomLastMsg: { fontSize: ms(13), color: C.textTertiary, marginTop: vs(2) },
  unreadBadge: {
    backgroundColor: C.primary,
    borderRadius: hs(10),
    minWidth: hs(20),
    height: hs(20),
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: hs(6),
  },
  unreadText: { color: "#fff", fontSize: ms(11), fontWeight: "700" },
  emptyContainer: { flex: 1, alignItems: "center", justifyContent: "center", gap: vs(12), padding: hs(40), minHeight: vs(400) },
  emptyTitle: { fontSize: ms(16), fontWeight: "600", color: C.textSecondary },
  emptySub: { fontSize: ms(14), color: C.textTertiary, textAlign: "center" },
  loginBtn: { backgroundColor: C.primary, paddingHorizontal: hs(32), paddingVertical: vs(12), borderRadius: hs(8), marginTop: vs(8) },
  loginBtnText: { color: "#fff", fontWeight: "600", fontSize: ms(15) },
});
