import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  ActivityIndicator,
  Image,
  KeyboardAvoidingView,
  Modal,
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
import { useCart } from "@/contexts/CartContext";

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

interface OfferMeta {
  offerId: number;
  expertAmount: number;
  userAmount: number | null;
  description: string | null;
  status: string;
  currentRound: number;
  maxRounds: number;
  proposedBy: string;
  serviceId?: number | null;
}

interface Message {
  id: number;
  roomId: number;
  senderId: number | null;
  senderType: string;
  content: string;
  msgType: string;
  metadata: (OfferMeta & { reservationId?: number; actionLabel?: string }) | null;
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
  const { updateItemQuote } = useCart();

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

  const [counterModalVisible, setCounterModalVisible] = useState(false);
  const [counterOfferId, setCounterOfferId] = useState<number | null>(null);
  const [counterAmountStr, setCounterAmountStr] = useState("");
  const [counterSubmitting, setCounterSubmitting] = useState(false);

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

  const latestOfferMessageIds = useMemo(() => {
    const latest: Record<number, number> = {};
    for (const msg of messages) {
      if (msg.msgType === "PRICE_OFFER" && msg.metadata?.offerId != null) {
        const oid = msg.metadata.offerId;
        if (latest[oid] == null || msg.id > latest[oid]) {
          latest[oid] = msg.id;
        }
      }
    }
    return new Set(Object.values(latest));
  }, [messages]);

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

  const acceptOffer = async (offerId: number) => {
    try {
      const res = await apiFetch<{ offer?: { metadata?: OfferMeta } }>(
        `/chat/rooms/${chatId}/offer/${offerId}/accept`,
        { method: "PATCH" },
      );
      await fetchMessages(true);
      const meta = res?.offer?.metadata;
      if (meta?.serviceId != null) {
        const finalAmount = meta.expertAmount;
        updateItemQuote(meta.serviceId, "ACCEPTED", finalAmount, Number(chatId), offerId);
      }
    } catch {}
  };

  const rejectOffer = async (offerId: number) => {
    try {
      await apiFetch(`/chat/rooms/${chatId}/offer/${offerId}/reject`, { method: "PATCH" });
      await fetchMessages(true);
    } catch {}
  };

  const openCounterModal = (offerId: number) => {
    setCounterOfferId(offerId);
    setCounterAmountStr("");
    setCounterModalVisible(true);
  };

  const submitCounter = async () => {
    if (!counterOfferId) return;
    const amount = parseInt(counterAmountStr.replace(/[^0-9]/g, ""), 10);
    if (!amount || amount <= 0) return;
    setCounterSubmitting(true);
    try {
      await apiFetch(`/chat/rooms/${chatId}/offer/${counterOfferId}/counter`, {
        method: "PATCH",
        body: JSON.stringify({ amount }),
      });
      setCounterModalVisible(false);
      setCounterOfferId(null);
      await fetchMessages(true);
    } catch {
    } finally {
      setCounterSubmitting(false);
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
            const isPriceOffer = msg.msgType === "PRICE_OFFER";
            const isMine = msg.senderType === "USER";
            const isLatestOfferMsg = isPriceOffer && latestOfferMessageIds.has(msg.id);

            return (
              <View key={msg.id}>
                {showDate && (
                  <View style={styles.dateSep}>
                    <Text style={styles.dateSepTxt}>{fmtDate(msg.createdAt)}</Text>
                  </View>
                )}

                {isSystem ? (
                  <SystemMessage msg={msg} />
                ) : isPriceOffer ? (
                  <PriceOfferBubble
                    msg={msg}
                    isExpert={false}
                    isLatest={isLatestOfferMsg}
                    room={room}
                    onAccept={() => msg.metadata?.offerId != null && acceptOffer(msg.metadata.offerId)}
                    onCounter={() => msg.metadata?.offerId != null && openCounterModal(msg.metadata.offerId)}
                    onReject={() => msg.metadata?.offerId != null && rejectOffer(msg.metadata.offerId)}
                  />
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

      {/* REVIEW PROMPT BAR */}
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

      {/* COUNTER MODAL */}
      <Modal visible={counterModalVisible} transparent animationType="slide" onRequestClose={() => setCounterModalVisible(false)}>
        <Pressable style={styles.modalOverlay} onPress={() => setCounterModalVisible(false)}>
          <Pressable style={styles.modalSheet} onPress={e => e.stopPropagation()}>
            <Text style={styles.modalTitle}>역제안 금액</Text>
            <Text style={styles.modalLabel}>원하시는 금액을 입력해주세요 (원)</Text>
            <TextInput
              style={styles.modalInput}
              placeholder="예: 12000"
              placeholderTextColor="#AAA"
              keyboardType="numeric"
              value={counterAmountStr}
              onChangeText={setCounterAmountStr}
              autoFocus
            />
            <Pressable
              style={[styles.modalSubmitBtn, (!counterAmountStr || counterSubmitting) && styles.modalSubmitBtnDisabled]}
              onPress={submitCounter}
              disabled={!counterAmountStr || counterSubmitting}
            >
              {counterSubmitting ? <ActivityIndicator color="#fff" /> : <Text style={styles.modalSubmitTxt}>역제안 보내기</Text>}
            </Pressable>
          </Pressable>
        </Pressable>
      </Modal>
    </KeyboardAvoidingView>
  );
}

function PriceOfferBubble({
  msg,
  isExpert,
  isLatest,
  room,
  onAccept,
  onCounter,
  onReject,
}: {
  msg: Message;
  isExpert: boolean;
  isLatest: boolean;
  room: ChatRoom | null;
  onAccept: () => void;
  onCounter: () => void;
  onReject: () => void;
}) {
  const meta = msg.metadata as OfferMeta | null;
  if (!meta) return null;

  const { expertAmount, userAmount, description, status, currentRound, maxRounds, proposedBy } = meta;

  const isAccepted = status === "ACCEPTED";
  const isExpired = status === "EXPIRED";
  const isPending = status === "PENDING";

  const canTakeAction = isLatest && !isExpert && isPending && proposedBy === "EXPERT";
  const canCounter = canTakeAction && currentRound < maxRounds;

  const displayAmount = proposedBy === "USER" && userAmount != null ? userAmount : expertAmount;
  const expertName = room?.expertName ?? "전문가";

  let headerLabel = "";
  if (isAccepted) headerLabel = "협상 완료";
  else if (isExpired) headerLabel = "협상 종료";
  else if (proposedBy === "EXPERT") headerLabel = `${expertName}의 제안 (${currentRound}/${maxRounds} 라운드)`;
  else headerLabel = `내 역제안 (검토 중)`;

  return (
    <View style={offerStyles.wrap}>
      <View style={[offerStyles.icon, isAccepted && offerStyles.iconAccepted, isExpired && offerStyles.iconExpired]}>
        <Text style={offerStyles.iconTxt}>₩</Text>
      </View>
      <View style={[offerStyles.body, isAccepted && offerStyles.bodyAccepted, isExpired && offerStyles.bodyExpired]}>
        <View style={offerStyles.headerRow}>
          <Text style={offerStyles.label}>{headerLabel}</Text>
          {isAccepted && (
            <View style={offerStyles.acceptedBadge}>
              <Text style={offerStyles.acceptedBadgeTxt}>수락됨</Text>
            </View>
          )}
          {isExpired && (
            <View style={offerStyles.expiredBadge}>
              <Text style={offerStyles.expiredBadgeTxt}>협상 종료</Text>
            </View>
          )}
        </View>

        <Text style={[offerStyles.amount, isExpired && offerStyles.amountExpired]}>
          {displayAmount.toLocaleString("ko-KR")}원
        </Text>

        {description ? <Text style={offerStyles.desc}>{description}</Text> : null}

        {isPending && proposedBy === "USER" && userAmount != null && (
          <Text style={offerStyles.subAmount}>내 역제안: {userAmount.toLocaleString("ko-KR")}원</Text>
        )}

        {canTakeAction && (
          <View style={offerStyles.actionRow}>
            <Pressable style={offerStyles.rejectBtn} onPress={onReject}>
              <Text style={offerStyles.rejectBtnTxt}>거절</Text>
            </Pressable>
            {canCounter ? (
              <Pressable style={offerStyles.counterBtn} onPress={onCounter}>
                <Text style={offerStyles.counterBtnTxt}>역제안</Text>
              </Pressable>
            ) : (
              <View style={offerStyles.maxRoundsNote}>
                <Text style={offerStyles.maxRoundsNoteTxt}>협상 횟수 초과</Text>
              </View>
            )}
            <Pressable style={offerStyles.acceptBtn} onPress={onAccept}>
              <Text style={offerStyles.acceptBtnTxt}>수락</Text>
            </Pressable>
          </View>
        )}

        <Text style={offerStyles.time}>{fmtTime(msg.createdAt)}</Text>
      </View>
    </View>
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

const offerStyles = StyleSheet.create({
  wrap: {
    flexDirection: "row",
    gap: 10,
    marginVertical: 6,
    maxWidth: "90%",
    alignItems: "flex-start",
  },
  icon: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: "#FF8C00",
    alignItems: "center",
    justifyContent: "center",
    flexShrink: 0,
    marginTop: 2,
  },
  iconAccepted: { backgroundColor: PRIMARY },
  iconExpired: { backgroundColor: "#AAA" },
  iconTxt: { fontSize: 16, fontWeight: "700", color: "#fff" },
  body: {
    flex: 1,
    backgroundColor: "#fff",
    borderRadius: 14,
    padding: 14,
    gap: 8,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.07,
    shadowRadius: 4,
    elevation: 2,
    borderWidth: 1,
    borderColor: "#FFE5B4",
  },
  bodyAccepted: { borderColor: "#B7EDD0" },
  bodyExpired: { borderColor: "#E4E6EA", backgroundColor: "#F8F9FA" },
  headerRow: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", flexWrap: "wrap", gap: 6 },
  label: { fontSize: 12, fontWeight: "600", color: "#888" },
  acceptedBadge: { backgroundColor: "#E8F9EE", borderRadius: 10, paddingHorizontal: 8, paddingVertical: 2 },
  acceptedBadgeTxt: { fontSize: 11, fontWeight: "700", color: PRIMARY },
  expiredBadge: { backgroundColor: "#F0F0F0", borderRadius: 10, paddingHorizontal: 8, paddingVertical: 2 },
  expiredBadgeTxt: { fontSize: 11, fontWeight: "700", color: "#888" },
  amount: { fontSize: 22, fontWeight: "800", color: "#1A1A1A" },
  amountExpired: { color: "#AAA", textDecorationLine: "line-through" },
  desc: { fontSize: 13, color: "#555", lineHeight: 19 },
  subAmount: { fontSize: 13, color: "#888", fontStyle: "italic" },
  actionRow: { flexDirection: "row", gap: 6, marginTop: 4 },
  rejectBtn: {
    flex: 1,
    borderWidth: 1.5,
    borderColor: "#FF4444",
    borderRadius: 8,
    paddingVertical: 9,
    alignItems: "center",
  },
  rejectBtnTxt: { fontSize: 13, fontWeight: "600", color: "#FF4444" },
  counterBtn: {
    flex: 1,
    borderWidth: 1.5,
    borderColor: PRIMARY,
    borderRadius: 8,
    paddingVertical: 9,
    alignItems: "center",
  },
  counterBtnTxt: { fontSize: 13, fontWeight: "600", color: PRIMARY },
  acceptBtn: {
    flex: 1,
    backgroundColor: PRIMARY,
    borderRadius: 8,
    paddingVertical: 9,
    alignItems: "center",
  },
  acceptBtnTxt: { fontSize: 13, fontWeight: "600", color: "#fff" },
  maxRoundsNote: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    paddingVertical: 9,
  },
  maxRoundsNoteTxt: { fontSize: 11, color: "#AAA", textAlign: "center" },
  time: { fontSize: 10, color: "#AAA", alignSelf: "flex-end" },
});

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

  modalOverlay: {
    flex: 1,
    backgroundColor: "rgba(0,0,0,0.4)",
    justifyContent: "flex-end",
  },
  modalSheet: {
    backgroundColor: "#fff",
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    padding: 24,
    gap: 12,
  },
  modalTitle: { fontSize: 18, fontWeight: "700", color: "#1A1A1A", marginBottom: 4 },
  modalLabel: { fontSize: 13, fontWeight: "600", color: "#555" },
  modalInput: {
    borderWidth: 1,
    borderColor: "#E4E6EA",
    borderRadius: 10,
    paddingHorizontal: 14,
    paddingVertical: 12,
    fontSize: 15,
    color: "#1A1A1A",
  },
  modalSubmitBtn: {
    backgroundColor: PRIMARY,
    borderRadius: 12,
    paddingVertical: 14,
    alignItems: "center",
    marginTop: 4,
  },
  modalSubmitBtnDisabled: { backgroundColor: "#C8EDD8" },
  modalSubmitTxt: { fontSize: 16, fontWeight: "700", color: "#fff" },
});
