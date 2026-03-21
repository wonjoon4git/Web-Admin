import React, { useCallback, useEffect, useRef, useState } from "react";
import {
  ActivityIndicator,
  Image,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { router, useLocalSearchParams } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useAuth } from "@/contexts/AuthContext";

const PRIMARY = "#2DB25E";
const BORDER = "#EBEBEB";
const BG = "#F5F6F8";
const POLL_MS = 5000;

interface ChatRoom {
  id: number;
  userId: number;
  userName: string | null;
  reservationId: number | null;
  expertUnreadCount: number;
}

interface Message {
  id: number;
  roomId: number;
  senderId: number | null;
  senderType: string;
  content: string;
  msgType: string;
  metadata: { reservationId?: number; actionLabel?: string } | null;
  createdAt: string;
}

function fmtDate(iso: string): string {
  const d = new Date(iso);
  return d.toLocaleDateString("ko-KR", { year: "numeric", month: "long", day: "numeric" });
}

function fmtTime(iso: string): string {
  const d = new Date(iso);
  const h = d.getHours();
  const m = String(d.getMinutes()).padStart(2, "0");
  return `${h < 12 ? "오전" : "오후"} ${h % 12 || 12}:${m}`;
}

function isSameDay(a: string, b: string): boolean {
  return new Date(a).toDateString() === new Date(b).toDateString();
}

export default function ExpertChatRoomScreen() {
  const insets = useSafeAreaInsets();
  const { roomId } = useLocalSearchParams<{ roomId: string }>();
  const { token } = useAuth();
  const BASE_URL = `https://${process.env.EXPO_PUBLIC_DOMAIN}/api/app`;

  const [room, setRoom] = useState<ChatRoom | null>(null);
  const [messages, setMessages] = useState<Message[]>([]);
  const [loading, setLoading] = useState(true);
  const [input, setInput] = useState("");
  const [sending, setSending] = useState(false);
  const [uploading, setUploading] = useState(false);

  const scrollRef = useRef<ScrollView>(null);
  const pollRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const fetchMessages = useCallback(async (silent = false) => {
    if (!token) return;
    try {
      const res = await fetch(`${BASE_URL}/expert/chat/rooms/${roomId}/messages`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (!res.ok) return;
      const data = await res.json();
      setRoom(data.room);
      setMessages(data.messages ?? []);
      if (!silent) setLoading(false);
    } catch {
      if (!silent) setLoading(false);
    }
  }, [roomId, token, BASE_URL]);

  useEffect(() => {
    fetchMessages();
    pollRef.current = setInterval(() => fetchMessages(true), POLL_MS);
    return () => { if (pollRef.current) clearInterval(pollRef.current); };
  }, [fetchMessages]);

  useEffect(() => {
    if (messages.length > 0) {
      setTimeout(() => scrollRef.current?.scrollToEnd({ animated: false }), 80);
    }
  }, [messages.length]);

  const sendMessage = async () => {
    const text = input.trim();
    if (!text || sending) return;
    setSending(true);
    setInput("");
    try {
      await fetch(`${BASE_URL}/expert/chat/rooms/${roomId}/messages`, {
        method: "POST",
        headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
        body: JSON.stringify({ content: text, msgType: "TEXT" }),
      });
      await fetchMessages(true);
      setTimeout(() => scrollRef.current?.scrollToEnd({ animated: true }), 80);
    } catch {
      setInput(text);
    } finally {
      setSending(false);
    }
  };

  const openImagePicker = () => {
    if (Platform.OS !== "web") return;
    if (!fileInputRef.current) {
      const el = document.createElement("input");
      el.type = "file";
      el.accept = "image/*";
      fileInputRef.current = el;
    }
    fileInputRef.current.value = "";
    fileInputRef.current.onchange = async (e) => {
      const file = (e.target as HTMLInputElement).files?.[0];
      if (!file) return;
      setUploading(true);
      try {
        const reader = new FileReader();
        reader.onload = async (ev) => {
          const base64 = (ev.target?.result as string).split(",")[1];
          const uploadRes = await fetch(`${BASE_URL}/expert/upload`, {
            method: "POST",
            headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
            body: JSON.stringify({ data: base64, mimeType: file.type }),
          });
          if (!uploadRes.ok) return;
          const { url } = await uploadRes.json();
          await fetch(`${BASE_URL}/expert/chat/rooms/${roomId}/messages`, {
            method: "POST",
            headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
            body: JSON.stringify({ content: url, msgType: "IMAGE" }),
          });
          await fetchMessages(true);
          setTimeout(() => scrollRef.current?.scrollToEnd({ animated: true }), 80);
        };
        reader.readAsDataURL(file);
      } finally {
        setUploading(false);
      }
    };
    fileInputRef.current.click();
  };

  const headerName = room?.userName ? `${room.userName} 님` : "이용자";

  return (
    <KeyboardAvoidingView
      style={[styles.root, { paddingTop: insets.top }]}
      behavior={Platform.OS === "ios" ? "padding" : "height"}
      keyboardVerticalOffset={0}
    >
      {/* HEADER */}
      <View style={styles.header}>
        <Pressable
          onPress={() => router.canGoBack() ? router.back() : router.replace("/(tabs)/chat")}
          hitSlop={12}
          style={styles.backBtn}
        >
          <Image
            source={require("../../assets/images/expert-icon-chevron-left.png")}
            style={styles.backIcon}
            resizeMode="contain"
          />
        </Pressable>

        <Text style={styles.headerTitle} numberOfLines={1}>{headerName}</Text>

        {room?.reservationId ? (
          <Pressable
            style={styles.reservationBtn}
            onPress={() => router.push(`/reservation/${room.reservationId}`)}
          >
            <Image
              source={require("../../assets/images/icon-inquiry.png")}
              style={styles.reservationBtnIcon}
              resizeMode="contain"
            />
            <Text style={styles.reservationBtnText}>예약 내역 확인</Text>
          </Pressable>
        ) : (
          <View style={styles.backBtn} />
        )}
      </View>

      {/* MESSAGES */}
      {loading ? (
        <View style={styles.center}>
          <ActivityIndicator color={PRIMARY} />
        </View>
      ) : (
        <ScrollView
          ref={scrollRef}
          style={styles.msgScroll}
          contentContainerStyle={styles.msgContent}
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
        >
          {messages.map((msg, idx) => {
            const prev = messages[idx - 1];
            const showDate = !prev || !isSameDay(prev.createdAt, msg.createdAt);
            const isSystem = msg.senderType === "SYSTEM" || msg.msgType === "SYSTEM" || msg.msgType === "NOTIFICATION";
            const isMine = msg.senderType === "EXPERT";

            return (
              <View key={msg.id}>
                {showDate && (
                  <View style={styles.dateSep}>
                    <Text style={styles.dateSepText}>{fmtDate(msg.createdAt)}</Text>
                  </View>
                )}

                {isSystem ? (
                  <SystemBubble msg={msg} />
                ) : isMine ? (
                  <View style={styles.rowRight}>
                    <Text style={styles.timeText}>{fmtTime(msg.createdAt)}</Text>
                    {msg.msgType === "IMAGE" ? (
                      <Image source={{ uri: msg.content }} style={styles.chatImage} resizeMode="cover" />
                    ) : (
                      <View style={styles.bubbleMine}>
                        <Text style={styles.bubbleMineText}>{msg.content}</Text>
                      </View>
                    )}
                  </View>
                ) : (
                  <View style={styles.rowLeft}>
                    <View style={styles.msgAvatar}>
                      <Image
                        source={require("../../assets/images/icon-profile-placeholder.png")}
                        style={styles.msgAvatarImg}
                        resizeMode="cover"
                      />
                    </View>
                    {msg.msgType === "IMAGE" ? (
                      <Image source={{ uri: msg.content }} style={styles.chatImage} resizeMode="cover" />
                    ) : (
                      <View style={styles.bubbleTheirs}>
                        <Text style={styles.bubbleTheirsText}>{msg.content}</Text>
                      </View>
                    )}
                    <Text style={styles.timeText}>{fmtTime(msg.createdAt)}</Text>
                  </View>
                )}
              </View>
            );
          })}
          <View style={{ height: 8 }} />
        </ScrollView>
      )}

      {/* INPUT BAR */}
      <View style={[styles.inputBar, { paddingBottom: Math.max(insets.bottom, 8) }]}>
        <TextInput
          style={styles.textInput}
          placeholder="내용을 입력하세요"
          placeholderTextColor="#AAAAAA"
          value={input}
          onChangeText={setInput}
          multiline
          maxLength={500}
        />
        <Pressable onPress={openImagePicker} hitSlop={8} disabled={uploading || sending}>
          {uploading ? (
            <ActivityIndicator size="small" color={PRIMARY} />
          ) : (
            <Image
              source={require("../../assets/images/icon-chat-image.png")}
              style={styles.inputIcon}
              resizeMode="contain"
            />
          )}
        </Pressable>
        <Pressable
          onPress={sendMessage}
          hitSlop={8}
          disabled={!input.trim() || sending || uploading}
          style={[styles.sendBtn, (!input.trim() || sending) && styles.sendBtnDisabled]}
        >
          {sending ? (
            <ActivityIndicator size="small" color="#fff" />
          ) : (
            <Image
              source={require("../../assets/images/icon-chat-send.png")}
              style={styles.sendIcon}
              resizeMode="contain"
            />
          )}
        </Pressable>
      </View>
    </KeyboardAvoidingView>
  );
}

function SystemBubble({ msg }: { msg: Message }) {
  const reservationId = msg.metadata?.reservationId;
  const label = msg.metadata?.actionLabel ?? "예약 상세보기";
  return (
    <View style={styles.systemRow}>
      <View style={styles.systemIcon}>
        <Image
          source={require("../../assets/images/expert-icon-bell.png")}
          style={styles.systemIconImg}
          resizeMode="contain"
        />
      </View>
      <View style={styles.systemBody}>
        <Text style={styles.systemText}>{msg.content}</Text>
        {reservationId && (
          <Pressable
            style={styles.systemBtn}
            onPress={() => router.push(`/reservation/${reservationId}`)}
          >
            <Text style={styles.systemBtnText}>{label}</Text>
          </Pressable>
        )}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: BG },
  center: { flex: 1, alignItems: "center", justifyContent: "center" },

  header: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 16,
    paddingVertical: 12,
    backgroundColor: "#fff",
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: BORDER,
  },
  backBtn: { width: 32, alignItems: "flex-start" },
  backIcon: { width: 10, height: 18 },
  headerTitle: { flex: 1, fontSize: 16, fontWeight: "700", color: "#111", textAlign: "center" },

  reservationBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
    borderWidth: 1,
    borderColor: PRIMARY,
    borderRadius: 20,
    paddingHorizontal: 10,
    paddingVertical: 6,
  },
  reservationBtnIcon: { width: 16, height: 16 },
  reservationBtnText: { fontSize: 12, fontWeight: "600", color: PRIMARY },

  msgScroll: { flex: 1 },
  msgContent: { paddingHorizontal: 16, paddingVertical: 12, gap: 4 },

  dateSep: { alignItems: "center", marginVertical: 12 },
  dateSepText: {
    fontSize: 12,
    color: "#999",
    backgroundColor: "#E4E6EA",
    paddingHorizontal: 12,
    paddingVertical: 4,
    borderRadius: 12,
    overflow: "hidden",
  },

  systemRow: { flexDirection: "row", gap: 8, marginVertical: 6, maxWidth: "88%" },
  systemIcon: {
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: PRIMARY,
    alignItems: "center",
    justifyContent: "center",
    flexShrink: 0,
    marginTop: 2,
  },
  systemIconImg: { width: 18, height: 18 },
  systemBody: {
    flex: 1,
    backgroundColor: "#fff",
    borderRadius: 14,
    borderBottomLeftRadius: 4,
    padding: 12,
    gap: 10,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.06,
    shadowRadius: 4,
    elevation: 1,
  },
  systemText: { fontSize: 14, color: "#111", lineHeight: 20 },
  systemBtn: {
    borderWidth: 1.5,
    borderColor: PRIMARY,
    borderRadius: 8,
    paddingVertical: 8,
    alignItems: "center",
  },
  systemBtnText: { fontSize: 13, fontWeight: "600", color: PRIMARY },

  rowRight: {
    flexDirection: "row",
    alignItems: "flex-end",
    justifyContent: "flex-end",
    gap: 6,
    marginVertical: 2,
  },
  rowLeft: {
    flexDirection: "row",
    alignItems: "flex-end",
    gap: 6,
    marginVertical: 2,
  },

  bubbleMine: {
    backgroundColor: PRIMARY,
    borderRadius: 18,
    borderBottomRightRadius: 4,
    paddingHorizontal: 14,
    paddingVertical: 10,
    maxWidth: "70%",
  },
  bubbleMineText: { fontSize: 14, color: "#fff", lineHeight: 20 },
  bubbleTheirs: {
    backgroundColor: "#fff",
    borderRadius: 18,
    borderBottomLeftRadius: 4,
    paddingHorizontal: 14,
    paddingVertical: 10,
    maxWidth: "70%",
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.06,
    shadowRadius: 3,
    elevation: 1,
  },
  bubbleTheirsText: { fontSize: 14, color: "#111", lineHeight: 20 },

  timeText: { fontSize: 10, color: "#AAAAAA", marginBottom: 4, flexShrink: 0 },
  msgAvatar: { width: 34, height: 34, flexShrink: 0 },
  msgAvatarImg: { width: 34, height: 34, borderRadius: 17 },
  chatImage: { width: 180, height: 180, borderRadius: 12, backgroundColor: "#E4E6EA" },

  inputBar: {
    flexDirection: "row",
    alignItems: "flex-end",
    paddingHorizontal: 14,
    paddingTop: 10,
    backgroundColor: "#fff",
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: BORDER,
    gap: 10,
  },
  textInput: {
    flex: 1,
    minHeight: 40,
    maxHeight: 100,
    borderRadius: 20,
    backgroundColor: "#F5F6F8",
    paddingHorizontal: 16,
    paddingVertical: 10,
    fontSize: 14,
    color: "#111",
    outlineStyle: "none" as any,
  },
  inputIcon: { width: 26, height: 26, marginBottom: 8 },
  sendBtn: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: PRIMARY,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 2,
  },
  sendBtnDisabled: { backgroundColor: "#D0D0D0" },
  sendIcon: { width: 18, height: 18 },
});
