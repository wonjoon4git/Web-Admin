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
  TextInput,
  KeyboardAvoidingView,
  Platform,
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
import { D_TOKENS } from "@/lib/desktopStyles";

const C = Colors.light;
const PRIMARY = "#2DB25E";
const POLL_MS = 2000;
const EXPERT_PLACEHOLDER = require("../../assets/images/icon-profile-placeholder.png");
const ICON_APP = require("../../assets/images/icon-susunjip-logo.png");

interface ChatRoom {
  id: number;
  expertName: string;
  shopName: string;
  lastMessage: string;
  updatedAt: string;
  unreadCount: number;
}

interface ActiveRoom {
  id: number;
  expertName: string | null;
  shopName: string | null;
  expertProfileImageUrl?: string | null;
}

interface Message {
  id: number;
  senderType: string;
  content: string;
  msgType: string;
  createdAt: string;
}

function fmtTime(s: string): string {
  const d = new Date(s);
  const h = d.getHours();
  const m = String(d.getMinutes()).padStart(2, "0");
  return `${h < 12 ? "오전" : "오후"} ${h % 12 || 12}:${m}`;
}

function RoomListItem({
  room,
  active,
  onPress,
}: {
  room: ChatRoom;
  active?: boolean;
  onPress: () => void;
}) {
  return (
    <Pressable
      style={[deskStyles.roomItem, active && deskStyles.roomItemActive]}
      onPress={onPress}
    >
      <View style={deskStyles.roomAvatar}>
        <Image source={ICON_APP} style={{ width: 22, height: 22 }} resizeMode="contain" />
      </View>
      <View style={{ flex: 1, gap: 2 }}>
        <View style={{ flexDirection: "row", justifyContent: "space-between" }}>
          <Text style={deskStyles.roomName} numberOfLines={1}>{room.expertName}</Text>
          <Text style={deskStyles.roomTime}>
            {room.updatedAt ? new Date(room.updatedAt).toLocaleDateString("ko-KR") : ""}
          </Text>
        </View>
        <Text style={deskStyles.roomShop} numberOfLines={1}>{room.shopName}</Text>
        <Text style={deskStyles.roomMsg} numberOfLines={1}>
          {room.lastMessage || "대화를 시작해보세요"}
        </Text>
      </View>
      {room.unreadCount > 0 && (
        <View style={deskStyles.unreadBadge}>
          <Text style={deskStyles.unreadTxt}>{room.unreadCount}</Text>
        </View>
      )}
    </Pressable>
  );
}

function DesktopChatPane({ roomId, token }: { roomId: number; token: string }) {
  const [room, setRoom] = useState<ActiveRoom | null>(null);
  const [messages, setMessages] = useState<Message[]>([]);
  const [loading, setLoading] = useState(true);
  const [input, setInput] = useState("");
  const [sending, setSending] = useState(false);
  const scrollRef = useRef<ScrollView>(null);
  const pollRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const imageInputRef = useRef<HTMLInputElement | null>(null);
  const [uploading, setUploading] = useState(false);

  const fetchMessages = useCallback(async (silent = false) => {
    try {
      const data = await apiFetch<{
        room: ActiveRoom;
        messages: Message[];
      }>(`/chat/rooms/${roomId}/messages`);
      setRoom(data.room);
      setMessages(data.messages || []);
      if (!silent) setLoading(false);
    } catch {
      if (!silent) setLoading(false);
    }
  }, [roomId]);

  useEffect(() => {
    setLoading(true);
    setMessages([]);
    fetchMessages();
    pollRef.current = setInterval(() => fetchMessages(true), POLL_MS);
    apiFetch(`/chat/rooms/${roomId}/read`, { method: "PATCH" }).catch(() => {});
    return () => { if (pollRef.current) clearInterval(pollRef.current); };
  }, [roomId, fetchMessages]);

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
      await apiFetch(`/chat/rooms/${roomId}/messages`, {
        method: "POST",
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

  const handleImageFile = async (file: File) => {
    if (uploading || sending) return;
    setUploading(true);
    try {
      const { uploadURL, objectPath } = await apiFetch<{ uploadURL: string; objectPath: string }>(
        "/storage/uploads/request-url",
        { method: "POST", body: JSON.stringify({ name: file.name, size: file.size, contentType: file.type }) },
      );
      await fetch(uploadURL, { method: "PUT", headers: { "Content-Type": file.type }, body: file });
      await apiFetch(`/chat/rooms/${roomId}/messages`, {
        method: "POST",
        body: JSON.stringify({ content: objectPath, msgType: "IMAGE" }),
      });
      await fetchMessages(true);
      setTimeout(() => scrollRef.current?.scrollToEnd({ animated: true }), 80);
    } catch {}
    finally {
      setUploading(false);
      if (imageInputRef.current) imageInputRef.current.value = "";
    }
  };

  const openImagePicker = () => {
    if (Platform.OS === "web") imageInputRef.current?.click();
  };

  return (
    <KeyboardAvoidingView style={{ flex: 1, backgroundColor: "#fff" }} behavior={Platform.OS === "ios" ? "padding" : "height"}>
      {/* Header */}
      <View style={deskStyles.chatHeader}>
        <Image
          source={room?.expertProfileImageUrl ? { uri: room.expertProfileImageUrl } : EXPERT_PLACEHOLDER}
          style={deskStyles.chatHeaderAvatar}
          resizeMode="cover"
        />
        <View>
          <Text style={deskStyles.chatHeaderName}>{room?.expertName ?? "전문가"}</Text>
          {room?.shopName ? (
            <Pressable onPress={() => router.push(`/chat/${roomId}`)}>
              <Text style={deskStyles.chatHeaderShop}>{room.shopName}</Text>
            </Pressable>
          ) : null}
        </View>
        <Pressable
          style={deskStyles.chatHeaderLink}
          onPress={() => router.push(`/chat/${roomId}`)}
        >
          <Text style={deskStyles.chatHeaderLinkTxt}>전체 보기</Text>
          <Feather name="external-link" size={14} color={PRIMARY} />
        </Pressable>
      </View>

      {/* Messages */}
      {loading ? (
        <View style={{ flex: 1, alignItems: "center", justifyContent: "center" }}>
          <ActivityIndicator color={PRIMARY} />
        </View>
      ) : (
        <ScrollView
          ref={scrollRef}
          showsVerticalScrollIndicator={false}
          contentContainerStyle={{ padding: 16, gap: 4 }}
          keyboardShouldPersistTaps="handled"
        >
          {messages.map((msg) => {
            if (msg.msgType === "PRICE_OFFER") return null;
            const isMine = msg.senderType === "USER";
            const isSystem = msg.senderType === "SYSTEM" || msg.msgType === "SYSTEM" || msg.msgType === "NOTIFICATION";

            if (isSystem) {
              return (
                <View key={msg.id} style={deskStyles.systemMsg}>
                  <Text style={deskStyles.systemTxt}>{msg.content.replace("[알림] ", "")}</Text>
                </View>
              );
            }

            return (
              <View key={msg.id} style={isMine ? deskStyles.rowRight : deskStyles.rowLeft}>
                {!isMine && (
                  <Image
                    source={room?.expertProfileImageUrl ? { uri: room.expertProfileImageUrl } : EXPERT_PLACEHOLDER}
                    style={deskStyles.msgAvatar}
                    resizeMode="cover"
                  />
                )}
                {msg.msgType === "IMAGE" ? (
                  <Image
                    source={{ uri: msg.content.startsWith("http") ? msg.content : `/api/app/storage${msg.content}` }}
                    style={deskStyles.chatImage}
                    resizeMode="cover"
                  />
                ) : (
                  <View style={isMine ? deskStyles.bubbleMine : deskStyles.bubbleTheirs}>
                    <Text style={isMine ? deskStyles.bubbleMineText : deskStyles.bubbleTheirsText}>{msg.content}</Text>
                  </View>
                )}
                <Text style={deskStyles.msgTime}>{fmtTime(msg.createdAt)}</Text>
              </View>
            );
          })}
          <View style={{ height: 8 }} />
        </ScrollView>
      )}

      {/* Input */}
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
      <View style={deskStyles.inputBar}>
        <TextInput
          style={deskStyles.textInput}
          placeholder="내용을 입력하세요"
          placeholderTextColor="#AAA"
          value={input}
          onChangeText={setInput}
          multiline
          maxLength={500}
          onSubmitEditing={sendMessage}
        />
        <Pressable style={deskStyles.imageBtn} onPress={openImagePicker} disabled={uploading || sending}>
          {uploading
            ? <ActivityIndicator size="small" color={PRIMARY} />
            : <Feather name="image" size={20} color={PRIMARY} />
          }
        </Pressable>
        <Pressable
          style={[deskStyles.sendBtn, (!input.trim() || sending) && deskStyles.sendBtnOff]}
          onPress={sendMessage}
          disabled={!input.trim() || sending}
        >
          <Feather name="send" size={18} color={input.trim() && !sending ? "#fff" : "#AAA"} />
        </Pressable>
      </View>
    </KeyboardAvoidingView>
  );
}

export default function ChatListScreen() {
  const insets = useSafeAreaInsets();
  const { isDesktop } = useResponsive();
  const { token } = useAuth();
  const [rooms, setRooms] = useState<ChatRoom[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [selectedRoomId, setSelectedRoomId] = useState<number | null>(null);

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
        <AppHeader title="채팅" onBack={() => router.back()} />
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

  if (isDesktop) {
    return (
      <DesktopShell noPad scrollable={false} flexRow>
        {/* LEFT SIDEBAR */}
        <View style={deskStyles.sidebar}>
          <View style={deskStyles.sidebarHeader}>
            <Text style={deskStyles.sidebarTitle}>채팅</Text>
          </View>
          <ScrollView
            showsVerticalScrollIndicator={false}
            contentContainerStyle={deskStyles.sidebarContent}
            refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={PRIMARY} />}
          >
            {loading ? (
              <ActivityIndicator color={PRIMARY} style={{ marginTop: 32 }} />
            ) : rooms.length === 0 ? (
              <View style={deskStyles.sidebarEmpty}>
                <Feather name="message-circle" size={32} color="#DDD" />
                <Text style={deskStyles.sidebarEmptyTxt}>채팅 내역이 없습니다</Text>
              </View>
            ) : (
              rooms.map((room) => (
                <RoomListItem
                  key={room.id}
                  room={room}
                  active={selectedRoomId === room.id}
                  onPress={() => setSelectedRoomId(room.id)}
                />
              ))
            )}
          </ScrollView>
        </View>

        {/* RIGHT PANE */}
        <View style={deskStyles.main}>
          {selectedRoomId != null && token ? (
            <DesktopChatPane roomId={selectedRoomId} token={token} />
          ) : (
            <View style={deskStyles.emptyPanel}>
              <Feather name="message-circle" size={52} color="#D0D2D6" />
              <Text style={deskStyles.emptyTitle}>채팅방을 선택하세요</Text>
              <Text style={deskStyles.emptySubtitle}>왼쪽 목록에서 대화할 채팅방을 선택하세요</Text>
            </View>
          )}
        </View>
      </DesktopShell>
    );
  }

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
        ) : (
          rooms.map((room) => (
            <Pressable
              key={room.id}
              style={({ pressed }) => [styles.roomCard, pressed && { opacity: 0.85 }]}
              onPress={() => router.push(`/chat/${room.id}` as never)}
            >
              <View style={styles.roomAvatar}>
                <Image source={ICON_APP} style={{ width: 24, height: 24 }} resizeMode="contain" />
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

const deskStyles = StyleSheet.create({
  sidebar: {
    width: 320,
    backgroundColor: D_TOKENS.sidebarBg,
    borderRightWidth: 1,
    borderRightColor: D_TOKENS.sidebarBorder,
    flexShrink: 0,
  },
  sidebarHeader: {
    paddingHorizontal: 20,
    paddingTop: 20,
    paddingBottom: 16,
    borderBottomWidth: 1,
    borderBottomColor: D_TOKENS.divider,
  },
  sidebarTitle: { fontSize: 20, fontWeight: "800", color: D_TOKENS.headline, letterSpacing: -0.3 },
  sidebarContent: { paddingVertical: 8 },
  sidebarEmpty: { alignItems: "center", paddingVertical: 60, gap: 12 },
  sidebarEmptyTxt: { fontSize: 14, color: D_TOKENS.tertiary },

  main: { flex: 1, backgroundColor: D_TOKENS.bg },
  emptyPanel: { flex: 1, alignItems: "center", justifyContent: "center", gap: 12 },
  emptyTitle: { fontSize: 18, fontWeight: "600", color: D_TOKENS.tertiary },
  emptySubtitle: { fontSize: 14, color: "#C0C2C6", textAlign: "center" },

  roomItem: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 16,
    paddingVertical: 14,
    gap: 12,
    borderBottomWidth: 1,
    borderBottomColor: "#F5F6F8",
  },
  roomItemActive: { backgroundColor: D_TOKENS.activeRowBg },
  roomAvatar: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: "#EAF6EE",
    alignItems: "center",
    justifyContent: "center",
    flexShrink: 0,
  },
  roomName: { fontSize: 14, fontWeight: "600", color: "#111827", flex: 1, marginRight: 4 },
  roomTime: { fontSize: 11, color: "#9CA3AF" },
  roomShop: { fontSize: 12, color: "#6B7280" },
  roomMsg: { fontSize: 12, color: "#9CA3AF", marginTop: 1 },
  unreadBadge: {
    backgroundColor: PRIMARY,
    borderRadius: 10,
    minWidth: 20,
    height: 20,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 6,
  },
  unreadTxt: { color: "#fff", fontSize: 10, fontWeight: "700" },

  chatHeader: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 20,
    paddingVertical: 14,
    borderBottomWidth: 1,
    borderBottomColor: "#F0F2F5",
    backgroundColor: "#fff",
    gap: 12,
  },
  chatHeaderAvatar: { width: 40, height: 40, borderRadius: 20 },
  chatHeaderName: { fontSize: 15, fontWeight: "700", color: "#111827" },
  chatHeaderShop: { fontSize: 12, color: PRIMARY },
  chatHeaderLink: { marginLeft: "auto" as never, flexDirection: "row", alignItems: "center", gap: 5 },
  chatHeaderLinkTxt: { fontSize: 13, color: PRIMARY, fontWeight: "600" },

  rowRight: { flexDirection: "row", justifyContent: "flex-end", alignItems: "flex-end", gap: 4, marginBottom: 6 },
  rowLeft: { flexDirection: "row", alignItems: "flex-end", gap: 6, marginBottom: 6 },
  msgAvatar: { width: 32, height: 32, borderRadius: 16, flexShrink: 0 },
  bubbleMine: {
    backgroundColor: PRIMARY,
    borderRadius: 14,
    borderBottomRightRadius: 4,
    paddingHorizontal: 14,
    paddingVertical: 9,
    maxWidth: "65%",
  },
  bubbleMineText: { color: "#fff", fontSize: 14, lineHeight: 21 },
  bubbleTheirs: {
    backgroundColor: "#F3F4F6",
    borderRadius: 14,
    borderBottomLeftRadius: 4,
    paddingHorizontal: 14,
    paddingVertical: 9,
    maxWidth: "65%",
  },
  bubbleTheirsText: { color: "#111827", fontSize: 14, lineHeight: 21 },
  msgTime: { fontSize: 10, color: "#9CA3AF" },
  chatImage: { width: 180, height: 180, borderRadius: 10 },
  systemMsg: {
    alignItems: "center",
    marginVertical: 8,
  },
  systemTxt: { fontSize: 12, color: "#9CA3AF", textAlign: "center" },

  inputBar: {
    flexDirection: "row",
    alignItems: "flex-end",
    paddingHorizontal: 16,
    paddingTop: 12,
    paddingBottom: 14,
    borderTopWidth: 1,
    borderTopColor: "#F0F2F5",
    backgroundColor: "#fff",
    gap: 10,
  },
  textInput: {
    flex: 1,
    fontSize: 14,
    color: "#111827",
    minHeight: 44,
    maxHeight: 120,
    paddingHorizontal: 16,
    paddingVertical: 11,
    borderRadius: 12,
    backgroundColor: "#F5F6F8",
    borderWidth: 1,
    borderColor: "#E5E7EB",
    outlineStyle: "none",
  } as never,
  imageBtn: {
    width: 40,
    height: 40,
    borderRadius: 10,
    backgroundColor: "#F3F4F6",
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 1,
    borderColor: "#E5E7EB",
  },
  sendBtn: {
    width: 42,
    height: 42,
    borderRadius: 12,
    backgroundColor: PRIMARY,
    alignItems: "center",
    justifyContent: "center",
    shadowColor: PRIMARY,
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.25,
    shadowRadius: 6,
  },
  sendBtnOff: {
    backgroundColor: "#E5E7EB",
    shadowOpacity: 0,
  },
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
