import React, { useEffect, useState, useCallback } from "react";
import {
  View,
  Text,
  ScrollView,
  StyleSheet,
  Pressable,
  RefreshControl,
  ActivityIndicator,
} from "react-native";
import { router } from "expo-router";
import { Feather } from "@expo/vector-icons";
import { PngIcon } from "@/components/PngIcon";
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
        <View style={styles.header}>
          <Pressable onPress={() => router.back()} style={styles.backBtn}>
            <PngIcon name="arrow-left" size={22} color={C.text} />
          </Pressable>
          <Text style={styles.headerTitle}>채팅</Text>
        </View>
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
      <View style={styles.header}>
        <Pressable onPress={() => router.back()} style={styles.backBtn}>
          <PngIcon name="arrow-left" size={22} color={C.text} />
        </Pressable>
        <Text style={styles.headerTitle}>채팅</Text>
      </View>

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
                <Feather name="user" size={20} color={C.primary} />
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
    paddingHorizontal: 16,
    paddingVertical: 12,
    backgroundColor: C.surface,
    borderBottomWidth: 1,
    borderBottomColor: C.border,
    gap: 12,
  },
  backBtn: { padding: 4 },
  headerTitle: { flex: 1, fontSize: 18, fontWeight: "700", color: C.text },
  listContent: { padding: 16 },
  roomCard: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: C.surface,
    borderRadius: 12,
    padding: 14,
    marginBottom: 10,
    borderWidth: 1,
    borderColor: C.border,
    gap: 12,
  },
  roomAvatar: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: C.primaryBg,
    alignItems: "center",
    justifyContent: "center",
  },
  roomContent: { flex: 1, gap: 2 },
  roomHeader: { flexDirection: "row", justifyContent: "space-between", alignItems: "center" },
  roomName: { fontSize: 15, fontWeight: "600", color: C.text, flex: 1, marginRight: 8 },
  roomTime: { fontSize: 11, color: C.textTertiary },
  roomShop: { fontSize: 12, color: C.textSecondary },
  roomLastMsg: { fontSize: 13, color: C.textTertiary, marginTop: 2 },
  unreadBadge: {
    backgroundColor: C.primary,
    borderRadius: 10,
    minWidth: 20,
    height: 20,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 6,
  },
  unreadText: { color: "#fff", fontSize: 11, fontWeight: "700" },
  emptyContainer: { flex: 1, alignItems: "center", justifyContent: "center", gap: 12, padding: 40, minHeight: 400 },
  emptyTitle: { fontSize: 16, fontWeight: "600", color: C.textSecondary },
  emptySub: { fontSize: 14, color: C.textTertiary, textAlign: "center" },
  loginBtn: { backgroundColor: C.primary, paddingHorizontal: 32, paddingVertical: 12, borderRadius: 8, marginTop: 8 },
  loginBtnText: { color: "#fff", fontWeight: "600", fontSize: 15 },
});
