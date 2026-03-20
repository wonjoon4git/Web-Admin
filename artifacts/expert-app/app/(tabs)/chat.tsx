import React, { useCallback } from "react";
import {
  View, Text, StyleSheet, FlatList, Pressable,
  ActivityIndicator, RefreshControl, Platform,
} from "react-native";
import { Feather } from "@expo/vector-icons";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useQuery } from "@tanstack/react-query";
import { router } from "expo-router";

import Colors from "@/constants/colors";
import { authFetch } from "@/lib/api";

const GREEN = Colors.light.primary;

interface ChatRoom {
  id: number;
  userId: number;
  userName: string | null;
  lastMessage: string | null;
  lastMessageAt: string | null;
  expertUnreadCount: number;
  userUnreadCount: number;
}

function formatTime(str: string | null): string {
  if (!str) return "";
  const d = new Date(str);
  const now = new Date();
  const diff = now.getTime() - d.getTime();
  if (diff < 60 * 1000) return "방금";
  if (diff < 60 * 60 * 1000) return `${Math.floor(diff / 60000)}분 전`;
  if (diff < 24 * 60 * 60 * 1000) return `${d.getHours().toString().padStart(2, "0")}:${d.getMinutes().toString().padStart(2, "0")}`;
  const m = d.getMonth() + 1, day = d.getDate();
  return `${m}/${day}`;
}

function ChatRoomItem({ item }: { item: ChatRoom }) {
  const initial = (item.userName ?? "손님").charAt(0);
  return (
    <Pressable style={styles.roomItem} onPress={() => router.push(`/chat/${item.id}` as any)}>
      <View style={styles.avatar}>
        <Text style={styles.avatarText}>{initial}</Text>
      </View>
      <View style={styles.roomBody}>
        <View style={styles.roomTop}>
          <Text style={styles.roomName} numberOfLines={1}>{item.userName ?? "손님"}</Text>
          <Text style={styles.roomTime}>{formatTime(item.lastMessageAt)}</Text>
        </View>
        <View style={styles.roomBottom}>
          <Text style={styles.roomLast} numberOfLines={1}>{item.lastMessage ?? "대화를 시작해보세요"}</Text>
          {item.expertUnreadCount > 0 && (
            <View style={styles.badge}>
              <Text style={styles.badgeText}>{item.expertUnreadCount > 99 ? "99+" : item.expertUnreadCount}</Text>
            </View>
          )}
        </View>
      </View>
    </Pressable>
  );
}

export default function ChatListScreen() {
  const insets = useSafeAreaInsets();
  const webTopInset = Platform.OS === "web" ? 67 : 0;

  const { data, isLoading, refetch, isRefetching } = useQuery<{ chatRooms: ChatRoom[] }>({
    queryKey: ["expertChatRooms"],
    queryFn: () => authFetch("/api/app/expert/chat/rooms"),
  });

  const rooms = data?.chatRooms ?? [];

  return (
    <View style={[styles.container, { paddingTop: insets.top + webTopInset }]}>
      <View style={styles.header}>
        <Text style={styles.headerTitle}>채팅</Text>
      </View>

      {isLoading ? (
        <ActivityIndicator style={{ margin: 40 }} color={GREEN} />
      ) : rooms.length === 0 ? (
        <View style={styles.empty}>
          <Feather name="message-circle" size={48} color="#D1D5DB" />
          <Text style={styles.emptyText}>채팅 내역이 없습니다</Text>
          <Text style={styles.emptySubText}>고객이 문의를 보내면 여기에 표시됩니다</Text>
        </View>
      ) : (
        <FlatList
          data={rooms}
          keyExtractor={item => String(item.id)}
          refreshControl={<RefreshControl refreshing={isRefetching} onRefresh={refetch} />}
          renderItem={({ item }) => <ChatRoomItem item={item} />}
          contentContainerStyle={{ paddingBottom: 100 }}
          ItemSeparatorComponent={() => <View style={styles.separator} />}
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: "#fff" },
  header: {
    paddingHorizontal: 20, paddingVertical: 14,
    borderBottomWidth: 1, borderBottomColor: "#F3F4F6",
  },
  headerTitle: { fontSize: 20, fontFamily: "Inter_700Bold", color: Colors.light.text },
  roomItem: { flexDirection: "row", alignItems: "center", padding: 16, gap: 12 },
  avatar: {
    width: 48, height: 48, borderRadius: 24,
    backgroundColor: GREEN + "20", alignItems: "center", justifyContent: "center",
  },
  avatarText: { fontSize: 18, fontFamily: "Inter_700Bold", color: GREEN },
  roomBody: { flex: 1 },
  roomTop: { flexDirection: "row", justifyContent: "space-between", marginBottom: 4 },
  roomName: { fontSize: 15, fontFamily: "Inter_600SemiBold", color: Colors.light.text, flex: 1, marginRight: 8 },
  roomTime: { fontSize: 12, color: Colors.light.textSecondary, fontFamily: "Inter_400Regular" },
  roomBottom: { flexDirection: "row", alignItems: "center", justifyContent: "space-between" },
  roomLast: { fontSize: 13, color: Colors.light.textSecondary, fontFamily: "Inter_400Regular", flex: 1, marginRight: 8 },
  badge: { backgroundColor: GREEN, borderRadius: 10, minWidth: 20, height: 20, paddingHorizontal: 6, alignItems: "center", justifyContent: "center" },
  badgeText: { fontSize: 11, color: "#fff", fontFamily: "Inter_700Bold" },
  separator: { height: 1, backgroundColor: "#F9FAFB", marginHorizontal: 16 },
  empty: { flex: 1, alignItems: "center", justifyContent: "center", gap: 8, paddingBottom: 100 },
  emptyText: { fontSize: 16, fontFamily: "Inter_600SemiBold", color: Colors.light.text },
  emptySubText: { fontSize: 14, color: Colors.light.textSecondary, fontFamily: "Inter_400Regular", textAlign: "center" },
});
