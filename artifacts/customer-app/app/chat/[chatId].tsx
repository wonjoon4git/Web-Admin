import React, { useEffect, useState, useCallback } from "react";
import {
  View,
  Text,
  StyleSheet,
  Pressable,
  TextInput,
  ScrollView,
  KeyboardAvoidingView,
  Platform,
  ActivityIndicator,
} from "react-native";
import { router, useLocalSearchParams } from "expo-router";
import { Feather } from "@expo/vector-icons";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { apiFetch } from "@/lib/api";
import Colors from "@/constants/colors";

const C = Colors.light;

interface ChatMessage {
  id: number;
  content: string;
  senderType: "user" | "expert";
  createdAt: string;
}

interface ChatRoomDetail {
  id: number;
  expertName: string;
  shopName: string;
  messages: ChatMessage[];
}

export default function ChatScreen() {
  const insets = useSafeAreaInsets();
  const { chatId } = useLocalSearchParams<{ chatId: string }>();
  const [room, setRoom] = useState<ChatRoomDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [message, setMessage] = useState("");
  const [sending, setSending] = useState(false);

  const fetchRoom = useCallback(async () => {
    try {
      const data = await apiFetch<{ chatRoom: ChatRoomDetail }>(`/chat/rooms/${chatId}`);
      setRoom(data.chatRoom);
    } catch {
      setRoom(null);
    } finally {
      setLoading(false);
    }
  }, [chatId]);

  useEffect(() => {
    fetchRoom();
  }, [fetchRoom]);

  const handleSend = async () => {
    if (!message.trim() || sending) return;
    setSending(true);
    try {
      await apiFetch(`/chat/rooms/${chatId}/messages`, {
        method: "POST",
        body: JSON.stringify({ content: message.trim() }),
      });
      setMessage("");
      fetchRoom();
    } catch {}
    setSending(false);
  };

  if (loading) {
    return (
      <View style={[styles.container, { paddingTop: insets.top }]}>
        <ActivityIndicator color={C.primary} style={{ marginTop: 100 }} />
      </View>
    );
  }

  return (
    <KeyboardAvoidingView
      style={[styles.container, { paddingTop: insets.top }]}
      behavior={Platform.OS === "ios" ? "padding" : undefined}
      keyboardVerticalOffset={0}
    >
      <View style={styles.header}>
        <Pressable onPress={() => router.back()} style={styles.backBtn}>
          <Feather name="arrow-left" size={22} color={C.text} />
        </Pressable>
        <View style={{ flex: 1 }}>
          <Text style={styles.headerTitle} numberOfLines={1}>
            {room?.expertName || "채팅"}
          </Text>
          {room?.shopName ? (
            <Text style={styles.headerSub} numberOfLines={1}>{room.shopName}</Text>
          ) : null}
        </View>
      </View>

      <ScrollView
        style={styles.messagesContainer}
        contentContainerStyle={styles.messagesContent}
        showsVerticalScrollIndicator={false}
      >
        {(!room?.messages || room.messages.length === 0) ? (
          <View style={styles.emptyMessages}>
            <Text style={styles.emptyMessagesText}>
              전문가에게 수선에 대해 문의해보세요
            </Text>
          </View>
        ) : (
          room.messages.map((msg) => {
            const isMe = msg.senderType === "user";
            return (
              <View
                key={msg.id}
                style={[styles.msgRow, isMe ? styles.msgRowRight : styles.msgRowLeft]}
              >
                <View style={[styles.msgBubble, isMe ? styles.msgBubbleMine : styles.msgBubbleTheirs]}>
                  <Text style={[styles.msgText, isMe ? styles.msgTextMine : styles.msgTextTheirs]}>
                    {msg.content}
                  </Text>
                </View>
                <Text style={styles.msgTime}>
                  {new Date(msg.createdAt).toLocaleTimeString("ko-KR", {
                    hour: "2-digit",
                    minute: "2-digit",
                  })}
                </Text>
              </View>
            );
          })
        )}
      </ScrollView>

      <View style={[styles.inputBar, { paddingBottom: insets.bottom + 8 }]}>
        <TextInput
          style={styles.textInput}
          placeholder="메시지를 입력하세요"
          placeholderTextColor={C.textTertiary}
          value={message}
          onChangeText={setMessage}
          multiline
          maxLength={500}
        />
        <Pressable
          style={[styles.sendBtn, !message.trim() && styles.sendBtnDisabled]}
          onPress={handleSend}
          disabled={!message.trim() || sending}
        >
          <Feather name="send" size={18} color={message.trim() ? "#fff" : C.textTertiary} />
        </Pressable>
      </View>
    </KeyboardAvoidingView>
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
  headerTitle: { fontSize: 16, fontWeight: "600", color: C.text },
  headerSub: { fontSize: 12, color: C.textTertiary, marginTop: 1 },
  messagesContainer: { flex: 1 },
  messagesContent: { padding: 16, gap: 8 },
  emptyMessages: { alignItems: "center", justifyContent: "center", padding: 40 },
  emptyMessagesText: { fontSize: 14, color: C.textTertiary, textAlign: "center" },
  msgRow: { marginBottom: 4 },
  msgRowRight: { alignItems: "flex-end" },
  msgRowLeft: { alignItems: "flex-start" },
  msgBubble: { maxWidth: "75%", paddingHorizontal: 14, paddingVertical: 10, borderRadius: 16 },
  msgBubbleMine: { backgroundColor: C.primary, borderBottomRightRadius: 4 },
  msgBubbleTheirs: { backgroundColor: C.surface, borderWidth: 1, borderColor: C.border, borderBottomLeftRadius: 4 },
  msgText: { fontSize: 14, lineHeight: 20 },
  msgTextMine: { color: "#fff" },
  msgTextTheirs: { color: C.text },
  msgTime: { fontSize: 10, color: C.textTertiary, marginTop: 2, marginHorizontal: 4 },
  inputBar: {
    flexDirection: "row",
    alignItems: "flex-end",
    paddingHorizontal: 12,
    paddingTop: 8,
    backgroundColor: C.surface,
    borderTopWidth: 1,
    borderTopColor: C.border,
    gap: 8,
  },
  textInput: {
    flex: 1,
    minHeight: 40,
    maxHeight: 100,
    borderWidth: 1,
    borderColor: C.border,
    borderRadius: 20,
    paddingHorizontal: 16,
    paddingVertical: 8,
    fontSize: 14,
    color: C.text,
    backgroundColor: C.background,
  },
  sendBtn: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: C.primary,
    alignItems: "center",
    justifyContent: "center",
  },
  sendBtnDisabled: { backgroundColor: C.surfaceSecondary },
});
