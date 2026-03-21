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
import { Feather } from "@expo/vector-icons";
import { PngIcon } from "@/components/PngIcon";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { apiFetch } from "@/lib/api";
import { useAuth } from "@/contexts/AuthContext";
import { useNotification } from "@/contexts/NotificationContext";

const PRIMARY = "#2DB25E";
const POLL_INTERVAL = 1500;
const EXPERT_PLACEHOLDER = require("../../assets/images/icon-profile-placeholder.png");

function getPhotoUrl(objectPath: string): string {
  if (objectPath.startsWith("http")) return objectPath;
  const domain = process.env.EXPO_PUBLIC_REPLIT_DEV_DOMAIN ?? "";
  if (domain) return `https://${domain}/api/app/storage${objectPath}`;
  return `/api/app/storage${objectPath}`;
}

async function uploadPhoto(file: File): Promise<string> {
  const { uploadURL, objectPath } = await apiFetch<{ uploadURL: string; objectPath: string }>(
    "/storage/uploads/request-url",
    {
      method: "POST",
      body: JSON.stringify({ name: file.name, size: file.size, contentType: file.type }),
    },
  );
  await fetch(uploadURL, { method: "PUT", headers: { "Content-Type": file.type }, body: file });
  return objectPath;
}

interface ChatRoom {
  id: number;
  expertId: number;
  expertName: string | null;
  shopId: number | null;
  shopName: string | null;
  expertProfileImageUrl?: string | null;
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

function fmtDate(s: string): string {
  const d = new Date(s);
  const now = new Date();
  const sameYear = d.getFullYear() === now.getFullYear();
  const options: Intl.DateTimeFormatOptions = { month: "long", day: "numeric" };
  if (!sameYear) options.year = "numeric";
  return d.toLocaleDateString("ko-KR", options);
}

function fmtTime(s: string): string {
  const d = new Date(s);
  const hours = d.getHours();
  const mins = String(d.getMinutes()).padStart(2, "0");
  const ampm = hours < 12 ? "오전" : "오후";
  return `${ampm} ${hours % 12 || 12}:${mins}`;
}

function isSameDay(a: string, b: string): boolean {
  return new Date(a).toDateString() === new Date(b).toDateString();
}

export default function ChatRoomScreen() {
  const insets = useSafeAreaInsets();
  const { chatId } = useLocalSearchParams<{ chatId: string }>();
  const { token, user } = useAuth();
  const { refresh: refreshNotif } = useNotification();

  const [room, setRoom] = useState<ChatRoom | null>(null);
  const [messages, setMessages] = useState<Message[]>([]);
  const [pendingReview, setPendingReview] = useState<{ reservationId: number } | null>(null);
  const [loading, setLoading] = useState(true);
  const [input, setInput] = useState("");
  const [sending, setSending] = useState(false);
  const [uploading, setUploading] = useState(false);
  const scrollRef = useRef<ScrollView>(null);
  const pollRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const imageInputRef = useRef<HTMLInputElement | null>(null);

  const fetchMessages = useCallback(async (silent = false) => {
    if (!token) return;
    try {
      const data = await apiFetch<{ room: ChatRoom; messages: Message[]; pendingReview: { reservationId: number } | null }>(
        `/chat/rooms/${chatId}/messages`,
      );
      setRoom(data.room);
      setMessages(data.messages || []);
      setPendingReview(data.pendingReview ?? null);
      if (!silent) setLoading(false);
    } catch {
      if (!silent) setLoading(false);
    }
  }, [chatId, token]);

  useEffect(() => {
    fetchMessages();
    pollRef.current = setInterval(() => fetchMessages(true), POLL_INTERVAL);
    const onFocus = () => { if (document.visibilityState === "visible") fetchMessages(true); };
    document.addEventListener("visibilitychange", onFocus);
    return () => {
      if (pollRef.current) clearInterval(pollRef.current);
      document.removeEventListener("visibilitychange", onFocus);
    };
  }, [fetchMessages]);

  useEffect(() => {
    if (!token || !chatId) return;
    apiFetch(`/chat/rooms/${chatId}/read`, { method: "PATCH" })
      .then(() => refreshNotif())
      .catch(() => {});
  }, [chatId, token]);

  useEffect(() => {
    if (messages.length > 0) {
      setTimeout(() => scrollRef.current?.scrollToEnd({ animated: false }), 100);
    }
  }, [messages.length]);

  const sendMessage = async () => {
    const text = input.trim();
    if (!text || sending) return;
    setSending(true);
    setInput("");
    try {
      await apiFetch(`/chat/rooms/${chatId}/messages`, {
        method: "POST",
        body: JSON.stringify({ content: text, msgType: "TEXT" }),
      });
      await fetchMessages(true);
      setTimeout(() => scrollRef.current?.scrollToEnd({ animated: true }), 100);
    } catch {
      setInput(text);
    } finally {
      setSending(false);
    }
  };

  const handleImageFile = async (file: File) => {
    if (uploading || sending) return;
    setUploading(true);
    try {
      const objectPath = await uploadPhoto(file);
      await apiFetch(`/chat/rooms/${chatId}/messages`, {
        method: "POST",
        body: JSON.stringify({ content: objectPath, msgType: "IMAGE" }),
      });
      await fetchMessages(true);
      setTimeout(() => scrollRef.current?.scrollToEnd({ animated: true }), 100);
    } catch (e) {
      console.error("이미지 전송 실패", e);
    } finally {
      setUploading(false);
      if (imageInputRef.current) imageInputRef.current.value = "";
    }
  };

  const openImagePicker = () => {
    if (Platform.OS === "web") {
      imageInputRef.current?.click();
    }
  };

  if (!token) {
    return (
      <View style={[styles.root, { paddingTop: insets.top }]}>
        <View style={styles.header}>
          <Pressable onPress={() => router.back()} hitSlop={8}>
            <PngIcon name="chevron-left" size={22} color="#1A1A1A" />
          </Pressable>
          <Text style={styles.headerTitle}>채팅</Text>
          <View style={{ width: 28 }} />
        </View>
        <View style={styles.center}>
          <Text style={styles.centerTxt}>로그인이 필요합니다</Text>
        </View>
      </View>
    );
  }

  return (
    <KeyboardAvoidingView
      style={[styles.root, { paddingTop: insets.top }]}
      behavior={Platform.OS === "ios" ? "padding" : "height"}
      keyboardVerticalOffset={0}
    >
      {/* HEADER */}
      <View style={styles.header}>
        <Pressable onPress={() => router.back()} hitSlop={8}>
          <PngIcon name="chevron-left" size={22} color="#1A1A1A" />
        </Pressable>
        <Text style={styles.headerTitle} numberOfLines={1}>
          {room?.expertName ?? "전문가"}
        </Text>
        {room?.shopName ? (
          <Pressable
            style={styles.shopPill}
            onPress={() => room.shopId && router.push(`/shop/${room.shopId}`)}
          >
            <Feather name="home" size={12} color="#555" />
            <Text style={styles.shopPillTxt}>{room.shopName}</Text>
          </Pressable>
        ) : (
          <View style={{ width: 28 }} />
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
          showsVerticalScrollIndicator={false}
          contentContainerStyle={styles.msgContent}
          keyboardShouldPersistTaps="handled"
        >
          {messages.map((msg, idx) => {
            const prev = messages[idx - 1];
            const showDate = !prev || !isSameDay(prev.createdAt, msg.createdAt);
            const isSystem = msg.senderType === "SYSTEM" || msg.msgType === "SYSTEM" || msg.msgType === "NOTIFICATION";
            const isMine = msg.senderType === "USER";

            return (
              <View key={msg.id}>
                {showDate && (
                  <View style={styles.dateSep}>
                    <Text style={styles.dateSepTxt}>{fmtDate(msg.createdAt)}</Text>
                  </View>
                )}

                {isSystem ? (
                  <SystemMessage msg={msg} />
                ) : isMine ? (
                  <View style={styles.rowRight}>
                    <Text style={styles.msgTime}>{fmtTime(msg.createdAt)}</Text>
                    {msg.msgType === "IMAGE" ? (
                      <Image
                        source={{ uri: getPhotoUrl(msg.content) }}
                        style={styles.chatImage}
                        resizeMode="cover"
                      />
                    ) : (
                      <View style={styles.bubbleMine}>
                        <Text style={styles.bubbleMineTxt}>{msg.content}</Text>
                      </View>
                    )}
                  </View>
                ) : (
                  <View style={styles.rowLeft}>
                    <View style={styles.msgAvatar}>
                      <Image
                        source={room?.expertProfileImageUrl ? { uri: room.expertProfileImageUrl } : EXPERT_PLACEHOLDER}
                        style={styles.msgAvatarImg}
                        resizeMode="cover"
                      />
                    </View>
                    {msg.msgType === "IMAGE" ? (
                      <Image
                        source={{ uri: getPhotoUrl(msg.content) }}
                        style={styles.chatImage}
                        resizeMode="cover"
                      />
                    ) : (
                      <View style={styles.bubbleTheirs}>
                        <Text style={styles.bubbleTheirsTxt}>{msg.content}</Text>
                      </View>
                    )}
                    <Text style={styles.msgTime}>{fmtTime(msg.createdAt)}</Text>
                  </View>
                )}
              </View>
            );
          })}
          <View style={{ height: 8 }} />
        </ScrollView>
      )}

      {/* REVIEW PROMPT BAR — COMPLETED 예약 후 미리뷰 상태일 때만 표시 */}
      {pendingReview && (
        <View style={styles.reviewBar}>
          <Text style={styles.reviewBarTxt}>
            이용하신 서비스는 어떠셨나요?{"\n"}이용 후기를 남겨주세요
          </Text>
          <Pressable
            style={styles.reviewBarBtn}
            onPress={() =>
              router.push({
                pathname: "/review",
                params: {
                  reservationId: String(pendingReview.reservationId),
                  expertName: room?.expertName ?? "",
                  shopName: room?.shopName ?? "",
                },
              })
            }
          >
            <Text style={styles.reviewBarBtnTxt}>리뷰 작성하기</Text>
          </Pressable>
        </View>
      )}

      {/* INPUT BAR */}
      {Platform.OS === "web" && (
        <input
          ref={imageInputRef}
          type="file"
          accept="image/*"
          style={{ display: "none" }}
          onChange={(e) => {
            const file = e.target.files?.[0];
            if (file) handleImageFile(file);
          }}
        />
      )}
      <View style={[styles.inputBar, { paddingBottom: insets.bottom + 8 }]}>
        <TextInput
          style={styles.textInput}
          placeholder="내용을 입력하세요"
          placeholderTextColor="#AAA"
          value={input}
          onChangeText={setInput}
          multiline
          maxLength={500}
          onSubmitEditing={sendMessage}
        />
        <Pressable style={styles.imageBtn} hitSlop={8} onPress={openImagePicker} disabled={uploading || sending}>
          {uploading ? (
            <ActivityIndicator size="small" color={PRIMARY} />
          ) : (
            <Feather name="image" size={20} color="#2DB25E" />
          )}
        </Pressable>
        <Pressable
          style={[styles.sendBtn, (!input.trim() || sending || uploading) && styles.sendBtnDisabled]}
          onPress={sendMessage}
          disabled={!input.trim() || sending || uploading}
        >
          <Feather name="send" size={18} color={input.trim() && !sending && !uploading ? "#fff" : "#AAA"} />
        </Pressable>
      </View>
    </KeyboardAvoidingView>
  );
}

function SystemMessage({ msg }: { msg: Message }) {
  const reservationId = msg.metadata?.reservationId;
  const actionLabel = msg.metadata?.actionLabel ?? "예약 상세보기";

  return (
    <View style={styles.systemMsg}>
      <View style={styles.systemIcon}>
        <Feather name="volume-2" size={16} color="#fff" />
      </View>
      <View style={styles.systemBody}>
        <Text style={styles.systemTxt}>{msg.content}</Text>
        {reservationId && (
          <Pressable
            style={styles.systemBtn}
            onPress={() => router.push(`/reservation/${reservationId}`)}
          >
            <Text style={styles.systemBtnTxt}>{actionLabel}</Text>
          </Pressable>
        )}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: "#F5F6F8" },
  center: { flex: 1, alignItems: "center", justifyContent: "center" },
  centerTxt: { fontSize: 15, color: "#AAA" },

  header: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 16,
    paddingVertical: 12,
    backgroundColor: "#fff",
    borderBottomWidth: 1,
    borderBottomColor: "#F0F1F3",
    gap: 10,
  },
  headerTitle: { flex: 1, fontSize: 16, fontWeight: "700", color: "#1A1A1A" },
  shopPill: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    backgroundColor: "#F0F1F3",
    borderRadius: 14,
    paddingHorizontal: 10,
    paddingVertical: 5,
  },
  shopPillTxt: { fontSize: 12, fontWeight: "500", color: "#555" },

  msgContent: { padding: 16, gap: 4 },

  dateSep: { alignItems: "center", marginVertical: 14 },
  dateSepTxt: {
    fontSize: 12,
    color: "#AAA",
    backgroundColor: "#F5F6F8",
    paddingHorizontal: 12,
    paddingVertical: 3,
    borderRadius: 12,
  },

  systemMsg: {
    flexDirection: "row",
    gap: 10,
    marginVertical: 6,
    maxWidth: "88%",
  },
  systemIcon: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: PRIMARY,
    alignItems: "center",
    justifyContent: "center",
    flexShrink: 0,
    marginTop: 2,
  },
  systemBody: {
    flex: 1,
    backgroundColor: "#fff",
    borderRadius: 12,
    padding: 12,
    gap: 10,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.05,
    shadowRadius: 3,
    elevation: 1,
  },
  systemTxt: { fontSize: 14, color: "#1A1A1A", lineHeight: 20 },
  systemBtn: {
    borderWidth: 1.5,
    borderColor: PRIMARY,
    borderRadius: 8,
    paddingVertical: 8,
    alignItems: "center",
  },
  systemBtnTxt: { fontSize: 13, fontWeight: "600", color: PRIMARY },

  rowRight: {
    flexDirection: "row",
    alignItems: "flex-end",
    justifyContent: "flex-end",
    gap: 6,
    marginVertical: 3,
  },
  rowLeft: {
    flexDirection: "row",
    alignItems: "flex-end",
    gap: 6,
    marginVertical: 3,
  },
  bubbleMine: {
    backgroundColor: PRIMARY,
    borderRadius: 16,
    borderBottomRightRadius: 4,
    paddingHorizontal: 14,
    paddingVertical: 10,
    maxWidth: "72%",
  },
  bubbleMineTxt: { fontSize: 14, color: "#fff", lineHeight: 20 },
  bubbleTheirs: {
    backgroundColor: "#fff",
    borderRadius: 16,
    borderBottomLeftRadius: 4,
    paddingHorizontal: 14,
    paddingVertical: 10,
    maxWidth: "72%",
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.06,
    shadowRadius: 3,
    elevation: 1,
  },
  bubbleTheirsTxt: { fontSize: 14, color: "#1A1A1A", lineHeight: 20 },
  msgTime: { fontSize: 10, color: "#AAA", marginBottom: 4 },
  msgAvatar: {},
  msgAvatarImg: { width: 32, height: 32, borderRadius: 16 },
  msgAvatarPlaceholder: {
    backgroundColor: "#E4E6EA",
    alignItems: "center",
    justifyContent: "center",
  },
  chatImage: {
    width: 200,
    height: 200,
    borderRadius: 12,
    backgroundColor: "#E4E6EA",
  },

  reviewBar: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 16,
    paddingVertical: 12,
    backgroundColor: "#1A1A1A",
    gap: 12,
  },
  reviewBarTxt: { fontSize: 13, color: "#fff", lineHeight: 18, flex: 1 },
  reviewBarBtn: {
    backgroundColor: "#fff",
    borderRadius: 8,
    paddingHorizontal: 14,
    paddingVertical: 8,
  },
  reviewBarBtnTxt: { fontSize: 13, fontWeight: "700", color: "#1A1A1A" },

  inputBar: {
    flexDirection: "row",
    alignItems: "flex-end",
    paddingHorizontal: 12,
    paddingTop: 10,
    backgroundColor: "#fff",
    borderTopWidth: 1,
    borderTopColor: "#EBEBEB",
    gap: 8,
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
    color: "#1A1A1A",
    outlineStyle: "none" as any,
  },
  imageBtn: { width: 36, height: 36, alignItems: "center", justifyContent: "center" },
  sendBtn: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: PRIMARY,
    alignItems: "center",
    justifyContent: "center",
  },
  sendBtnDisabled: { backgroundColor: "#E4E6EA" },
});
