import React, { useState, useRef, useEffect } from "react";
import {
  View, Text, StyleSheet, FlatList, Pressable,
  TextInput, ActivityIndicator, KeyboardAvoidingView,
  Platform,
} from "react-native";
import { Feather } from "@expo/vector-icons";
import { useLocalSearchParams, router } from "expo-router";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import Colors from "@/constants/colors";
import { authFetch } from "@/lib/api";

const GREEN = Colors.light.primary;

interface Message {
  id: number;
  roomId: number;
  senderId: number;
  senderType: string;
  content: string;
  msgType: string;
  createdAt: string;
}

interface ChatRoomData {
  room: {
    id: number;
    userId: number;
    expertId: number;
    userName: string | null;
    lastMessage: string | null;
    expertUnreadCount: number;
  };
  messages: Message[];
}

function formatMsgTime(str: string): string {
  const d = new Date(str);
  const h = d.getHours();
  const m = d.getMinutes();
  const period = h < 12 ? "오전" : "오후";
  const displayH = h > 12 ? h - 12 : h === 0 ? 12 : h;
  return `${period} ${displayH}:${m.toString().padStart(2, "0")}`;
}

function shouldShowTime(messages: Message[], index: number): boolean {
  if (index === messages.length - 1) return true;
  const next = messages[index + 1];
  const curr = messages[index];
  if (next.senderType !== curr.senderType) return true;
  const currTime = formatMsgTime(curr.createdAt);
  const nextTime = formatMsgTime(next.createdAt);
  return currTime !== nextTime;
}

export default function ChatRoomScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const insets = useSafeAreaInsets();
  const webTopInset = Platform.OS === "web" ? 0 : 0;
  const qc = useQueryClient();
  const [text, setText] = useState("");
  const listRef = useRef<FlatList>(null);

  const { data, isLoading, refetch } = useQuery<ChatRoomData>({
    queryKey: ["expertChatRoom", id],
    queryFn: () => authFetch(`/api/app/expert/chat/rooms/${id}/messages`),
    refetchInterval: 5000,
  });

  const readMutation = useMutation({
    mutationFn: () => authFetch(`/api/app/expert/chat/rooms/${id}/read`, { method: "PATCH" }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["expertChatRooms"] }),
  });

  const sendMutation = useMutation({
    mutationFn: (content: string) =>
      authFetch(`/api/app/expert/chat/rooms/${id}/messages`, {
        method: "POST",
        body: JSON.stringify({ content }),
      }),
    onSuccess: () => {
      setText("");
      qc.invalidateQueries({ queryKey: ["expertChatRoom", id] });
      qc.invalidateQueries({ queryKey: ["expertChatRooms"] });
    },
  });

  useEffect(() => {
    readMutation.mutate();
  }, [id]);

  useEffect(() => {
    if (data?.messages && data.messages.length > 0) {
      setTimeout(() => listRef.current?.scrollToEnd({ animated: false }), 100);
    }
  }, [data?.messages?.length]);

  const handleSend = () => {
    const trimmed = text.trim();
    if (!trimmed) return;
    sendMutation.mutate(trimmed);
  };

  const messages = data?.messages ?? [];
  const roomName = data?.room.userName ?? "손님";

  return (
    <KeyboardAvoidingView
      style={{ flex: 1, backgroundColor: "#F9FAFB" }}
      behavior={Platform.OS === "ios" ? "padding" : "height"}
      keyboardVerticalOffset={Platform.OS === "ios" ? 0 : 0}
    >
      <View style={[styles.topBar, { paddingTop: insets.top + webTopInset }]}>
        <Pressable style={styles.backBtn} onPress={() => router.back()}>
          <Feather name="arrow-left" size={22} color={Colors.light.text} />
        </Pressable>
        <Text style={styles.topTitle}>{roomName}</Text>
        <View style={{ width: 32 }} />
      </View>

      {isLoading ? (
        <View style={{ flex: 1, alignItems: "center", justifyContent: "center" }}>
          <ActivityIndicator color={GREEN} />
        </View>
      ) : (
        <FlatList
          ref={listRef}
          data={messages}
          keyExtractor={item => String(item.id)}
          contentContainerStyle={{ padding: 16, paddingBottom: 20 }}
          renderItem={({ item, index }) => {
            const isExpert = item.senderType === "EXPERT";
            const showTime = shouldShowTime(messages, index);
            return (
              <View style={[styles.msgRow, isExpert ? styles.msgRowRight : styles.msgRowLeft]}>
                {!isExpert && (
                  <View style={styles.msgAvatar}>
                    <Text style={styles.msgAvatarText}>{roomName.charAt(0)}</Text>
                  </View>
                )}
                <View style={styles.msgBubbleWrap}>
                  <View style={[styles.msgBubble, isExpert ? styles.msgBubbleExpert : styles.msgBubbleUser]}>
                    <Text style={[styles.msgText, isExpert && styles.msgTextExpert]}>{item.content}</Text>
                  </View>
                  {showTime && <Text style={[styles.msgTime, isExpert ? styles.msgTimeRight : styles.msgTimeLeft]}>{formatMsgTime(item.createdAt)}</Text>}
                </View>
              </View>
            );
          }}
          onContentSizeChange={() => listRef.current?.scrollToEnd({ animated: false })}
        />
      )}

      <View style={[styles.inputBar, { paddingBottom: insets.bottom || 16 }]}>
        <TextInput
          style={styles.input}
          value={text}
          onChangeText={setText}
          placeholder="메시지 입력..."
          placeholderTextColor={Colors.light.textSecondary}
          multiline
          maxLength={500}
          onSubmitEditing={handleSend}
        />
        <Pressable
          style={[styles.sendBtn, (!text.trim() || sendMutation.isPending) && styles.sendBtnDisabled]}
          onPress={handleSend}
          disabled={!text.trim() || sendMutation.isPending}
        >
          {sendMutation.isPending ? (
            <ActivityIndicator size="small" color="#fff" />
          ) : (
            <Feather name="send" size={18} color="#fff" />
          )}
        </Pressable>
      </View>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  topBar: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", paddingHorizontal: 16, paddingVertical: 12, backgroundColor: "#fff", borderBottomWidth: 1, borderBottomColor: "#F3F4F6" },
  backBtn: { width: 32, height: 32, alignItems: "center", justifyContent: "center" },
  topTitle: { fontSize: 17, fontFamily: "Inter_700Bold", color: Colors.light.text },
  msgRow: { flexDirection: "row", alignItems: "flex-end", marginBottom: 12, gap: 8 },
  msgRowLeft: { justifyContent: "flex-start" },
  msgRowRight: { justifyContent: "flex-end" },
  msgAvatar: { width: 32, height: 32, borderRadius: 16, backgroundColor: GREEN + "20", alignItems: "center", justifyContent: "center", flexShrink: 0 },
  msgAvatarText: { fontSize: 13, fontFamily: "Inter_700Bold", color: GREEN },
  msgBubbleWrap: { maxWidth: "70%", gap: 4 },
  msgBubble: { paddingHorizontal: 14, paddingVertical: 10, borderRadius: 18 },
  msgBubbleUser: { backgroundColor: "#fff", borderWidth: 1, borderColor: "#E5E7EB", borderBottomLeftRadius: 4 },
  msgBubbleExpert: { backgroundColor: GREEN, borderBottomRightRadius: 4 },
  msgText: { fontSize: 15, fontFamily: "Inter_400Regular", color: Colors.light.text, lineHeight: 20 },
  msgTextExpert: { color: "#fff" },
  msgTime: { fontSize: 11, color: Colors.light.textSecondary, fontFamily: "Inter_400Regular" },
  msgTimeLeft: { textAlign: "left", marginLeft: 4 },
  msgTimeRight: { textAlign: "right", marginRight: 4 },
  inputBar: { flexDirection: "row", alignItems: "flex-end", gap: 10, paddingHorizontal: 16, paddingTop: 12, backgroundColor: "#fff", borderTopWidth: 1, borderTopColor: "#F3F4F6" },
  input: { flex: 1, borderWidth: 1, borderColor: "#E5E7EB", borderRadius: 22, paddingHorizontal: 16, paddingVertical: 10, fontSize: 15, fontFamily: "Inter_400Regular", color: Colors.light.text, maxHeight: 120, backgroundColor: "#F9FAFB" },
  sendBtn: { width: 44, height: 44, borderRadius: 22, backgroundColor: GREEN, alignItems: "center", justifyContent: "center" },
  sendBtnDisabled: { backgroundColor: "#D1D5DB" },
});
