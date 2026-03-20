import React, { useState, useRef, useEffect, useCallback } from "react";
import {
  View,
  Text,
  StyleSheet,
  FlatList,
  Pressable,
  TextInput,
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
} from "react-native";
import { Feather } from "@expo/vector-icons";
import { useLocalSearchParams, router } from "expo-router";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import Colors from "@/constants/colors";
import { authFetch } from "@/lib/api";
import { useAuth } from "@/contexts/AuthContext";
import { Header } from "@/components/Header";

const C = Colors.light;

interface Message {
  id: number;
  content: string;
  senderType: "CUSTOMER" | "EXPERT";
  createdAt: string;
  isRead: boolean;
}

interface ChatRoom {
  id: number;
  reservationId: number;
  customer: { id: number; name: string } | null;
  service: { title: string } | null;
}

function formatTime(dateStr: string): string {
  const d = new Date(dateStr);
  const h = d.getHours();
  const m = d.getMinutes();
  const ampm = h < 12 ? "오전" : "오후";
  const dh = h > 12 ? h - 12 : h === 0 ? 12 : h;
  return `${ampm} ${dh}:${String(m).padStart(2, "0")}`;
}

export default function ChatRoomScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const insets = useSafeAreaInsets();
  const qc = useQueryClient();
  const flatRef = useRef<FlatList>(null);
  const [text, setText] = useState("");

  const { data: room } = useQuery({
    queryKey: ["chatRoom", id],
    queryFn: () => authFetch<ChatRoom>(`/api/app/expert/chat/rooms`).then((rooms: any) =>
      (rooms as ChatRoom[]).find((r) => r.id === Number(id)) ?? null
    ),
    staleTime: 30000,
  });

  const { data: messages, isLoading } = useQuery({
    queryKey: ["chatMessages", id],
    queryFn: () =>
      authFetch<Message[]>(`/api/app/expert/chat/rooms/${id}/messages`),
    refetchInterval: 5000,
  });

  useEffect(() => {
    if (id) {
      authFetch(`/api/app/expert/chat/rooms/${id}/read`, { method: "PATCH" }).catch(
        () => {}
      );
    }
  }, [id]);

  useEffect(() => {
    if (messages && messages.length > 0) {
      setTimeout(() => flatRef.current?.scrollToEnd({ animated: false }), 100);
    }
  }, [messages?.length]);

  const sendMutation = useMutation({
    mutationFn: (content: string) =>
      authFetch(`/api/app/expert/chat/rooms/${id}/messages`, {
        method: "POST",
        body: JSON.stringify({ content }),
      }),
    onSuccess: () => {
      setText("");
      qc.invalidateQueries({ queryKey: ["chatMessages", id] });
      qc.invalidateQueries({ queryKey: ["expertChatRooms"] });
      setTimeout(() => flatRef.current?.scrollToEnd({ animated: true }), 200);
    },
  });

  const handleSend = useCallback(() => {
    const trimmed = text.trim();
    if (!trimmed || sendMutation.isPending) return;
    sendMutation.mutate(trimmed);
  }, [text, sendMutation]);

  const customerName = room?.customer?.name ?? "고객";

  return (
    <KeyboardAvoidingView
      style={styles.container}
      behavior={Platform.OS === "ios" ? "padding" : undefined}
      keyboardVerticalOffset={insets.bottom}
    >
      <Header title={customerName} onBack={() => router.back()} />

      {isLoading ? (
        <ActivityIndicator style={{ flex: 1 }} color={C.primary} />
      ) : (
        <FlatList
          ref={flatRef}
          data={messages}
          keyExtractor={(item) => String(item.id)}
          contentContainerStyle={{
            padding: 16,
            gap: 8,
            paddingBottom: insets.bottom + 80,
          }}
          renderItem={({ item, index }) => {
            const isExpert = item.senderType === "EXPERT";
            const prev = messages?.[index - 1];
            const showTime =
              !prev ||
              item.senderType !== prev.senderType ||
              Math.abs(
                new Date(item.createdAt).getTime() -
                  new Date(prev.createdAt).getTime()
              ) > 60000;

            return (
              <View
                style={[
                  styles.msgRow,
                  isExpert && styles.msgRowRight,
                ]}
              >
                {!isExpert && (
                  <View style={styles.msgAvatar}>
                    <Text style={styles.msgAvatarText}>
                      {customerName.charAt(0)}
                    </Text>
                  </View>
                )}
                <View style={styles.msgGroup}>
                  <View
                    style={[
                      styles.bubble,
                      isExpert ? styles.bubbleExpert : styles.bubbleCustomer,
                    ]}
                  >
                    <Text
                      style={[
                        styles.bubbleText,
                        isExpert && styles.bubbleTextExpert,
                      ]}
                    >
                      {item.content}
                    </Text>
                  </View>
                  {showTime && (
                    <Text
                      style={[
                        styles.msgTime,
                        isExpert && { textAlign: "right" },
                      ]}
                    >
                      {formatTime(item.createdAt)}
                    </Text>
                  )}
                </View>
              </View>
            );
          }}
        />
      )}

      {/* 입력창 */}
      <View
        style={[
          styles.inputBar,
          { paddingBottom: insets.bottom > 0 ? insets.bottom : 8 },
        ]}
      >
        <TextInput
          style={styles.input}
          value={text}
          onChangeText={setText}
          placeholder="메시지를 입력하세요"
          placeholderTextColor={C.textTertiary}
          multiline
          maxLength={500}
          returnKeyType="send"
          onSubmitEditing={handleSend}
        />
        <Pressable
          style={[
            styles.sendBtn,
            text.trim().length > 0 && styles.sendBtnActive,
          ]}
          onPress={handleSend}
          disabled={!text.trim() || sendMutation.isPending}
        >
          <Feather
            name="send"
            size={18}
            color={text.trim().length > 0 ? "#fff" : C.textTertiary}
          />
        </Pressable>
      </View>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: C.background },
  msgRow: {
    flexDirection: "row",
    alignItems: "flex-end",
    gap: 8,
  },
  msgRowRight: {
    flexDirection: "row-reverse",
  },
  msgAvatar: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: C.primaryBg,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 14,
  },
  msgAvatarText: {
    fontSize: 13,
    fontFamily: "Inter_700Bold",
    color: C.primary,
  },
  msgGroup: { maxWidth: "72%", gap: 3 },
  bubble: {
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderRadius: 18,
  },
  bubbleCustomer: {
    backgroundColor: "#fff",
    borderWidth: 1,
    borderColor: C.border,
    borderTopLeftRadius: 4,
  },
  bubbleExpert: {
    backgroundColor: C.primary,
    borderTopRightRadius: 4,
  },
  bubbleText: {
    fontSize: 15,
    fontFamily: "Inter_400Regular",
    color: C.text,
    lineHeight: 22,
  },
  bubbleTextExpert: { color: "#fff" },
  msgTime: {
    fontSize: 11,
    fontFamily: "Inter_400Regular",
    color: C.textTertiary,
  },
  inputBar: {
    flexDirection: "row",
    alignItems: "flex-end",
    gap: 8,
    paddingHorizontal: 12,
    paddingTop: 8,
    backgroundColor: "#fff",
    borderTopWidth: 1,
    borderTopColor: C.border,
  },
  input: {
    flex: 1,
    minHeight: 42,
    maxHeight: 100,
    backgroundColor: C.background,
    borderRadius: 21,
    paddingHorizontal: 16,
    paddingVertical: 10,
    fontSize: 15,
    fontFamily: "Inter_400Regular",
    color: C.text,
  },
  sendBtn: {
    width: 42,
    height: 42,
    borderRadius: 21,
    backgroundColor: C.border,
    alignItems: "center",
    justifyContent: "center",
  },
  sendBtnActive: { backgroundColor: C.primary },
});
