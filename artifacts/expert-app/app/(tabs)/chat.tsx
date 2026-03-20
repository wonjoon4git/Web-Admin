import React, { useCallback } from "react";
import {
  View,
  Text,
  StyleSheet,
  FlatList,
  Pressable,
  ActivityIndicator,
  RefreshControl,
} from "react-native";
import { Feather } from "@expo/vector-icons";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useQuery } from "@tanstack/react-query";
import { router } from "expo-router";

import Colors from "@/constants/colors";
import { authFetch } from "@/lib/api";

const C = Colors.light;

interface ChatRoom {
  id: number;
  reservationId: number;
  expertUnreadCount: number;
  lastMessage: string | null;
  lastMessageAt: string | null;
  customer: { id: number; name: string } | null;
  service: { title: string } | null;
}

function timeAgo(dateStr: string): string {
  const now = new Date();
  const d = new Date(dateStr);
  const diff = Math.floor((now.getTime() - d.getTime()) / 1000);
  if (diff < 60) return "방금";
  if (diff < 3600) return `${Math.floor(diff / 60)}분 전`;
  if (diff < 86400) return `${Math.floor(diff / 3600)}시간 전`;
  return `${Math.floor(diff / 86400)}일 전`;
}

function getInitial(name: string): string {
  return name ? name.charAt(0) : "?";
}

function ChatRoomItem({ item }: { item: ChatRoom }) {
  const hasUnread = item.expertUnreadCount > 0;

  return (
    <Pressable
      style={styles.roomItem}
      onPress={() => router.push(`/chat/${item.id}` as any)}
    >
      <View style={styles.roomAvatar}>
        <Text style={styles.roomAvatarText}>
          {getInitial(item.customer?.name ?? "?")}
        </Text>
      </View>
      <View style={styles.roomBody}>
        <View style={styles.roomTop}>
          <Text style={styles.roomName}>{item.customer?.name ?? "고객"}</Text>
          {item.lastMessageAt && (
            <Text style={styles.roomTime}>{timeAgo(item.lastMessageAt)}</Text>
          )}
        </View>
        <View style={styles.roomBottom}>
          <Text style={styles.roomLastMsg} numberOfLines={1}>
            {item.lastMessage ?? item.service?.title ?? "채팅을 시작해보세요"}
          </Text>
          {hasUnread && (
            <View style={styles.unreadBadge}>
              <Text style={styles.unreadText}>{item.expertUnreadCount}</Text>
            </View>
          )}
        </View>
      </View>
    </Pressable>
  );
}

export default function ChatScreen() {
  const insets = useSafeAreaInsets();

  const { data, isLoading, refetch, isRefetching } = useQuery({
    queryKey: ["expertChatRooms"],
    queryFn: () => authFetch<ChatRoom[]>("/api/app/expert/chat/rooms"),
    refetchInterval: 10000,
  });

  return (
    <View style={[styles.container, { paddingTop: insets.top }]}>
      <View style={styles.header}>
        <Text style={styles.headerTitle}>채팅</Text>
      </View>

      {isLoading ? (
        <ActivityIndicator style={{ marginTop: 40 }} color={C.primary} />
      ) : (
        <FlatList
          data={data}
          keyExtractor={(item) => String(item.id)}
          refreshControl={
            <RefreshControl refreshing={isRefetching} onRefresh={refetch} />
          }
          ListEmptyComponent={
            <View style={styles.emptyBox}>
              <Feather name="message-circle" size={44} color={C.textTertiary} />
              <Text style={styles.emptyText}>아직 채팅이 없어요</Text>
              <Text style={styles.emptySubText}>
                예약이 확정되면 채팅이 시작됩니다
              </Text>
            </View>
          }
          renderItem={({ item }) => <ChatRoomItem item={item} />}
          ItemSeparatorComponent={() => <View style={styles.separator} />}
          contentContainerStyle={{ paddingBottom: 100 }}
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: C.background },
  header: {
    backgroundColor: "#fff",
    paddingHorizontal: 20,
    paddingVertical: 14,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: C.border,
  },
  headerTitle: {
    fontSize: 20,
    fontFamily: "Inter_700Bold",
    color: C.text,
  },
  roomItem: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 16,
    paddingVertical: 14,
    backgroundColor: "#fff",
    gap: 12,
  },
  roomAvatar: {
    width: 50,
    height: 50,
    borderRadius: 25,
    backgroundColor: C.primaryBg,
    alignItems: "center",
    justifyContent: "center",
  },
  roomAvatarText: {
    fontSize: 20,
    fontFamily: "Inter_700Bold",
    color: C.primary,
  },
  roomBody: { flex: 1 },
  roomTop: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: 4,
  },
  roomName: {
    fontSize: 15,
    fontFamily: "Inter_600SemiBold",
    color: C.text,
  },
  roomTime: {
    fontSize: 12,
    fontFamily: "Inter_400Regular",
    color: C.textTertiary,
  },
  roomBottom: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  roomLastMsg: {
    flex: 1,
    fontSize: 13,
    fontFamily: "Inter_400Regular",
    color: C.textSecondary,
    marginRight: 8,
  },
  unreadBadge: {
    backgroundColor: C.primary,
    borderRadius: 10,
    minWidth: 20,
    height: 20,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 6,
  },
  unreadText: {
    color: "#fff",
    fontSize: 11,
    fontFamily: "Inter_700Bold",
  },
  separator: {
    height: 1,
    backgroundColor: C.borderLight,
    marginLeft: 78,
  },
  emptyBox: {
    alignItems: "center",
    justifyContent: "center",
    paddingTop: 100,
    gap: 8,
  },
  emptyText: {
    fontSize: 16,
    fontFamily: "Inter_600SemiBold",
    color: C.text,
    marginTop: 8,
  },
  emptySubText: {
    fontSize: 14,
    fontFamily: "Inter_400Regular",
    color: C.textSecondary,
    textAlign: "center",
  },
});
