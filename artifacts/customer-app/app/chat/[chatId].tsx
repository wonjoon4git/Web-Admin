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
import { AppHeader } from "@/components/AppHeader";
import { apiFetch } from "@/lib/api";
import { useAuth } from "@/contexts/AuthContext";
import { useNotification } from "@/contexts/NotificationContext";
import { useCart } from "@/contexts/CartContext";

const PRIMARY = "#2DB25E";
const POLL_INTERVAL = 1500;
const EXPERT_PLACEHOLDER = require("../../assets/images/icon-profile-placeholder.png");
const ICON_BACK = require("../../assets/images/icon-chevron-left.png");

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

interface QuoteRequestMeta {
  serviceId: number;
  serviceTitle: string;
  category: string;
  priceType: string;
  priceMin: number;
  priceMax: number;
  serviceImageUrl: string | null;
  photoCount: number;
  photoUrls?: string[];
}

interface Message {
  id: number;
  roomId: number;
  senderId: number | null;
  senderType: string;
  content: string;
  msgType: string;
  metadata: (OfferMeta & { reservationId?: number; actionLabel?: string }) | QuoteRequestMeta | null;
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
        <AppHeader title="채팅" onBack={() => router.back()} />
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
      {/* CUSTOM CHAT HEADER */}
      <View style={styles.chatHeader}>
        <Pressable onPress={() => router.back()} hitSlop={12} style={styles.chatHeaderBack}>
          <Image source={ICON_BACK} style={{ width: 10, height: 18 }} tintColor="#1A1A1A" resizeMode="contain" />
        </Pressable>
        <Image
          source={room?.expertProfileImageUrl ? { uri: room.expertProfileImageUrl } : EXPERT_PLACEHOLDER}
          style={styles.chatHeaderAvatar}
          resizeMode="cover"
        />
        <View style={styles.chatHeaderText}>
          <Text style={styles.chatHeaderName} numberOfLines={1}>{room?.expertName ?? "전문가"}</Text>
          {room?.shopName ? (
            <Pressable onPress={() => room.shopId && router.push(`/shop/${room.shopId}`)}>
              <Text style={styles.chatHeaderShop} numberOfLines={1}>{room.shopName}</Text>
            </Pressable>
          ) : (
            <Text style={styles.chatHeaderSub}>전문가</Text>
          )}
        </View>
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
            const isQuoteRequest = msg.msgType === "QUOTE_REQUEST";
            const isMine = msg.senderType === "USER";
            const isExpertMsg = !isMine && !isSystem && !isPriceOffer && !isQuoteRequest;
            const prevIsExpert = prev && prev.senderType !== "USER" && prev.senderType !== "SYSTEM" && prev.msgType !== "PRICE_OFFER" && prev.msgType !== "SYSTEM" && prev.msgType !== "QUOTE_REQUEST";
            const showExpertName = isExpertMsg && !prevIsExpert;
            const isLatestOfferMsg = isPriceOffer && latestOfferMessageIds.has(msg.id);

            return (
              <View key={msg.id}>
                {showDate && (
                  <View style={styles.dateSep}>
                    <View style={styles.dateSepLine} />
                    <View style={styles.dateSepPill}>
                      <Text style={styles.dateSepTxt}>{fmtDate(msg.createdAt)}</Text>
                    </View>
                    <View style={styles.dateSepLine} />
                  </View>
                )}

                {isSystem ? (
                  <SystemMessage msg={msg} />
                ) : isQuoteRequest ? (
                  <QuoteRequestCard msg={msg} />
                ) : isPriceOffer ? (
                  <PriceOfferBubble
                    msg={msg}
                    isExpert={false}
                    isLatest={isLatestOfferMsg}
                    room={room}
                    onAccept={() => { const m = msg.metadata as OfferMeta | null; if (m?.offerId != null) acceptOffer(m.offerId); }}
                    onCounter={() => { const m = msg.metadata as OfferMeta | null; if (m?.offerId != null) openCounterModal(m.offerId); }}
                    onReject={() => { const m = msg.metadata as OfferMeta | null; if (m?.offerId != null) rejectOffer(m.offerId); }}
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
                  <View style={styles.expertMsgGroup}>
                    {showExpertName && (
                      <Text style={styles.expertNameLabel}>{room?.expertName ?? "전문가"}</Text>
                    )}
                    <View style={styles.rowLeft}>
                      <Image
                        source={room?.expertProfileImageUrl ? { uri: room.expertProfileImageUrl } : EXPERT_PLACEHOLDER}
                        style={styles.msgAvatarImg}
                        resizeMode="cover"
                      />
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

function QuoteRequestCard({ msg }: { msg: Message }) {
  const meta = msg.metadata as QuoteRequestMeta | null;
  const [lightboxUrl, setLightboxUrl] = React.useState<string | null>(null);
  const CATEGORY_LABELS: Record<string, string> = {
    clothing: "의류", shoes: "신발", bag: "가방", accessory: "악세서리", etc: "기타",
  };
  const categoryLabel = meta?.category ? (CATEGORY_LABELS[meta.category] ?? meta.category) : null;
  const hasPhotos = meta?.photoUrls && meta.photoUrls.length > 0;

  return (
    <View style={qrStyles.card}>
      <View style={qrStyles.cardHeader}>
        <View style={qrStyles.cardHeaderLeft}>
          <Feather name="clipboard" size={13} color="#7C3AED" />
          <Text style={qrStyles.cardHeaderLabel}>견적 요청</Text>
        </View>
        {categoryLabel && (
          <View style={qrStyles.categoryPill}>
            <Text style={qrStyles.categoryPillTxt}>{categoryLabel}</Text>
          </View>
        )}
      </View>

      <View style={qrStyles.cardBody}>
        {meta?.serviceImageUrl ? (
          <View style={qrStyles.serviceRow}>
            <Image source={{ uri: meta.serviceImageUrl }} style={qrStyles.serviceThumb} resizeMode="cover" />
            <View style={qrStyles.serviceInfo}>
              <Text style={qrStyles.serviceTitle} numberOfLines={2}>{meta.serviceTitle}</Text>
              <Text style={qrStyles.servicePrice}>
                {meta.priceType === "QUOTE" ? "전문가 견적 후 확정"
                  : meta.priceMin === meta.priceMax ? `${meta.priceMin.toLocaleString("ko-KR")}원`
                  : `${meta.priceMin.toLocaleString("ko-KR")}원~`}
              </Text>
            </View>
          </View>
        ) : (
          <View style={{ gap: 4 }}>
            <Text style={qrStyles.serviceTitle}>{meta?.serviceTitle ?? "서비스"}</Text>
            <Text style={qrStyles.servicePrice}>
              {meta?.priceType === "QUOTE" ? "전문가 견적 후 확정"
                : meta && meta.priceMin === meta.priceMax ? `${meta.priceMin.toLocaleString("ko-KR")}원`
                : meta ? `${meta.priceMin.toLocaleString("ko-KR")}원~` : ""}
            </Text>
          </View>
        )}

        <View style={qrStyles.divider} />

        <View style={qrStyles.descBox}>
          <Feather name="message-square" size={13} color="#7C3AED" style={{ marginTop: 1 }} />
          <Text style={qrStyles.descTxt}>{msg.content}</Text>
        </View>

        {hasPhotos ? (
          <ScrollView horizontal showsHorizontalScrollIndicator={false} style={qrStyles.photoScroll}>
            <View style={qrStyles.photoThumbRow}>
              {(meta!.photoUrls ?? []).map((url, i) => (
                <Pressable key={i} onPress={() => setLightboxUrl(getPhotoUrl(url))}>
                  <Image source={{ uri: getPhotoUrl(url) }} style={qrStyles.photoThumb} resizeMode="cover" />
                </Pressable>
              ))}
            </View>
          </ScrollView>
        ) : meta && meta.photoCount > 0 ? (
          <View style={qrStyles.photoCountRow}>
            <Feather name="camera" size={13} color="#888" />
            <Text style={qrStyles.photoTxt}>사진 {meta.photoCount}장 첨부됨</Text>
          </View>
        ) : null}
      </View>

      <View style={qrStyles.cardFooter}>
        <Text style={qrStyles.time}>{fmtTime(msg.createdAt)}</Text>
      </View>

      {lightboxUrl && (
        <Modal visible transparent onRequestClose={() => setLightboxUrl(null)}>
          <Pressable style={qrStyles.lightboxOverlay} onPress={() => setLightboxUrl(null)}>
            <Image source={{ uri: lightboxUrl }} style={qrStyles.lightboxImage} resizeMode="contain" />
          </Pressable>
        </Modal>
      )}
    </View>
  );
}

const qrStyles = StyleSheet.create({
  card: {
    marginVertical: 8,
    marginHorizontal: 4,
    backgroundColor: "#fff",
    borderRadius: 16,
    overflow: "hidden",
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.09,
    shadowRadius: 8,
    elevation: 3,
  },
  cardHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    backgroundColor: "#F5F0FF",
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderBottomWidth: 1,
    borderBottomColor: "#E4D9FF",
  },
  cardHeaderLeft: { flexDirection: "row", alignItems: "center", gap: 6 },
  cardHeaderLabel: { fontSize: 12, fontWeight: "700", color: "#7C3AED" },
  categoryPill: {
    backgroundColor: "#EDE9FE",
    borderRadius: 10,
    paddingHorizontal: 8,
    paddingVertical: 3,
  },
  categoryPillTxt: { fontSize: 11, fontWeight: "700", color: "#7C3AED" },
  cardBody: { padding: 16, gap: 12 },
  serviceRow: { flexDirection: "row", gap: 12, alignItems: "flex-start" },
  serviceThumb: {
    width: 56,
    height: 56,
    borderRadius: 10,
    backgroundColor: "#E4E6EA",
    flexShrink: 0,
  },
  serviceInfo: { flex: 1, gap: 4 },
  serviceTitle: { fontSize: 15, fontWeight: "700", color: "#1A1A1A", lineHeight: 20 },
  servicePrice: { fontSize: 12, color: "#7C3AED", fontWeight: "600" },
  divider: { height: 1, backgroundColor: "#F0F1F3" },
  descBox: { flexDirection: "row", alignItems: "flex-start", gap: 8 },
  descTxt: { flex: 1, fontSize: 14, color: "#333", lineHeight: 20 },
  photoCountRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    backgroundColor: "#F8F9FA",
    borderRadius: 8,
    paddingHorizontal: 10,
    paddingVertical: 7,
  },
  photoTxt: { fontSize: 12, color: "#888" },
  photoScroll: { marginHorizontal: -4 },
  photoThumbRow: { flexDirection: "row", gap: 8, paddingHorizontal: 4, paddingVertical: 2 },
  photoThumb: {
    width: 80,
    height: 80,
    borderRadius: 10,
    backgroundColor: "#E4E6EA",
  },
  lightboxOverlay: {
    flex: 1,
    backgroundColor: "rgba(0,0,0,0.92)",
    alignItems: "center",
    justifyContent: "center",
  },
  lightboxImage: {
    width: "100%",
    height: "80%",
  },
  cardFooter: {
    paddingHorizontal: 16,
    paddingBottom: 10,
    alignItems: "flex-end",
  },
  time: { fontSize: 10, color: "#BBB" },
});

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
  const isByExpert = proposedBy === "EXPERT";

  return (
    <View style={offerStyles.card}>
      <View style={[
        offerStyles.cardHeader,
        isAccepted && offerStyles.cardHeaderAccepted,
        isExpired && offerStyles.cardHeaderExpired,
      ]}>
        <View style={offerStyles.cardHeaderLeft}>
          <Feather
            name="tag"
            size={13}
            color={isAccepted ? "#fff" : isExpired ? "#999" : "#FF8C00"}
          />
          <Text style={[
            offerStyles.cardHeaderLabel,
            isAccepted && offerStyles.cardHeaderLabelAccepted,
            isExpired && offerStyles.cardHeaderLabelExpired,
          ]}>
            {isByExpert ? `${expertName} 전문가의 견적` : "내 역제안 (검토 중)"}
          </Text>
        </View>
        <View style={[
          offerStyles.roundPill,
          isAccepted && offerStyles.roundPillAccepted,
          isExpired && offerStyles.roundPillExpired,
        ]}>
          {isAccepted ? (
            <Text style={[offerStyles.roundPillTxt, { color: PRIMARY }]}>✓ 수락 완료</Text>
          ) : isExpired ? (
            <Text style={[offerStyles.roundPillTxt, { color: "#999" }]}>협상 종료</Text>
          ) : (
            <Text style={[offerStyles.roundPillTxt, { color: "#FF8C00" }]}>{currentRound}/{maxRounds}라운드</Text>
          )}
        </View>
      </View>

      <View style={offerStyles.cardBody}>
        <View style={offerStyles.expertRow}>
          <Image
            source={room?.expertProfileImageUrl ? { uri: room.expertProfileImageUrl } : EXPERT_PLACEHOLDER}
            style={offerStyles.expertAvatar}
            resizeMode="cover"
          />
          <View>
            <Text style={offerStyles.expertNameTxt}>{expertName}</Text>
            <Text style={offerStyles.expertSubTxt}>전문가</Text>
          </View>
        </View>

        <View style={offerStyles.amountRow}>
          <Text style={[offerStyles.amountLabel, isExpired && offerStyles.amountLabelExpired]}>
            {isAccepted ? "최종 금액" : "제안 금액"}
          </Text>
          <Text style={[offerStyles.amount, isExpired && offerStyles.amountExpired]}>
            {displayAmount.toLocaleString("ko-KR")}원
          </Text>
        </View>

        {description ? (
          <View style={offerStyles.descBox}>
            <Text style={offerStyles.desc}>{description}</Text>
          </View>
        ) : null}

        {isPending && proposedBy === "USER" && userAmount != null && (
          <View style={offerStyles.counterNote}>
            <Text style={offerStyles.counterNoteTxt}>전문가 원금: {expertAmount.toLocaleString("ko-KR")}원</Text>
          </View>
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
              <Feather name="check" size={13} color="#fff" />
              <Text style={offerStyles.acceptBtnTxt}>수락</Text>
            </Pressable>
          </View>
        )}
      </View>

      <View style={offerStyles.cardFooter}>
        <Text style={offerStyles.time}>{fmtTime(msg.createdAt)}</Text>
      </View>
    </View>
  );
}

function SystemMessage({ msg }: { msg: Message }) {
  const reservationId = msg.metadata?.reservationId;
  const actionLabel = msg.metadata?.actionLabel ?? "예약 상세보기";

  return (
    <View style={styles.sysWrap}>
      <View style={styles.sysInner}>
        <Feather name="info" size={13} color={PRIMARY} />
        <Text style={styles.sysTxt}>{msg.content}</Text>
      </View>
      {reservationId && (
        <Pressable
          style={styles.sysBtn}
          onPress={() => router.push(`/reservation/${reservationId}`)}
        >
          <Text style={styles.sysBtnTxt}>{actionLabel} →</Text>
        </Pressable>
      )}
    </View>
  );
}

const offerStyles = StyleSheet.create({
  card: {
    marginVertical: 8,
    marginHorizontal: 4,
    backgroundColor: "#fff",
    borderRadius: 16,
    overflow: "hidden",
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.10,
    shadowRadius: 8,
    elevation: 3,
  },
  cardHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    backgroundColor: "#FFF7ED",
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderBottomWidth: 1,
    borderBottomColor: "#FFE5B4",
  },
  cardHeaderAccepted: { backgroundColor: "#EDFAF3", borderBottomColor: "#B7EDD0" },
  cardHeaderExpired: { backgroundColor: "#F4F5F7", borderBottomColor: "#E4E6EA" },
  cardHeaderLeft: { flexDirection: "row", alignItems: "center", gap: 6 },
  cardHeaderLabel: { fontSize: 12, fontWeight: "700", color: "#FF8C00" },
  cardHeaderLabelAccepted: { color: PRIMARY },
  cardHeaderLabelExpired: { color: "#999" },
  roundPill: {
    backgroundColor: "#FFECD1",
    borderRadius: 10,
    paddingHorizontal: 8,
    paddingVertical: 3,
  },
  roundPillAccepted: { backgroundColor: "#E8F9EE" },
  roundPillExpired: { backgroundColor: "#EBEBEB" },
  roundPillTxt: { fontSize: 11, fontWeight: "700" },
  cardBody: {
    padding: 16,
    gap: 12,
  },
  expertRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
  },
  expertAvatar: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: "#E4E6EA",
  },
  expertNameTxt: { fontSize: 13, fontWeight: "700", color: "#1A1A1A" },
  expertSubTxt: { fontSize: 11, color: "#999", marginTop: 1 },
  amountRow: {
    gap: 2,
    paddingVertical: 4,
    borderTopWidth: 1,
    borderTopColor: "#F0F1F3",
    borderBottomWidth: 1,
    borderBottomColor: "#F0F1F3",
    paddingHorizontal: 2,
  },
  amountLabel: { fontSize: 11, fontWeight: "600", color: "#FF8C00", letterSpacing: 0.3 },
  amountLabelExpired: { color: "#AAA" },
  amount: { fontSize: 26, fontWeight: "800", color: "#1A1A1A", letterSpacing: -0.5 },
  amountExpired: { color: "#BBB", textDecorationLine: "line-through" },
  descBox: {
    backgroundColor: "#F8F9FA",
    borderRadius: 10,
    padding: 10,
  },
  desc: { fontSize: 13, color: "#555", lineHeight: 19 },
  counterNote: {
    backgroundColor: "#F8F9FA",
    borderRadius: 8,
    padding: 8,
  },
  counterNoteTxt: { fontSize: 12, color: "#888" },
  actionRow: { flexDirection: "row", gap: 8, marginTop: 2 },
  rejectBtn: {
    flex: 1,
    borderWidth: 1.5,
    borderColor: "#FF4444",
    borderRadius: 10,
    paddingVertical: 10,
    alignItems: "center",
  },
  rejectBtnTxt: { fontSize: 13, fontWeight: "700", color: "#FF4444" },
  counterBtn: {
    flex: 1,
    borderWidth: 1.5,
    borderColor: PRIMARY,
    borderRadius: 10,
    paddingVertical: 10,
    alignItems: "center",
  },
  counterBtnTxt: { fontSize: 13, fontWeight: "700", color: PRIMARY },
  acceptBtn: {
    flex: 1,
    backgroundColor: PRIMARY,
    borderRadius: 10,
    paddingVertical: 10,
    alignItems: "center",
    flexDirection: "row",
    justifyContent: "center",
    gap: 4,
  },
  acceptBtnTxt: { fontSize: 13, fontWeight: "700", color: "#fff" },
  maxRoundsNote: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    paddingVertical: 10,
  },
  maxRoundsNoteTxt: { fontSize: 11, color: "#AAA", textAlign: "center" },
  cardFooter: {
    paddingHorizontal: 16,
    paddingBottom: 10,
    alignItems: "flex-end",
  },
  time: { fontSize: 10, color: "#BBB" },
});

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: "#F5F6F8" },
  center: { flex: 1, alignItems: "center", justifyContent: "center" },
  centerTxt: { fontSize: 15, color: "#AAA" },

  chatHeader: {
    height: 56,
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#fff",
    paddingHorizontal: 16,
    gap: 10,
    borderBottomWidth: 1,
    borderBottomColor: "#F0F1F3",
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.06,
    shadowRadius: 4,
    elevation: 2,
  },
  chatHeaderBack: {
    width: 36,
    height: 36,
    alignItems: "center",
    justifyContent: "center",
    marginRight: 2,
  },
  chatHeaderAvatar: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: "#E4E6EA",
  },
  chatHeaderText: { flex: 1, gap: 1 },
  chatHeaderName: { fontSize: 15, fontWeight: "700", color: "#1A1A1A" },
  chatHeaderShop: { fontSize: 12, color: PRIMARY, fontWeight: "500" },
  chatHeaderSub: { fontSize: 12, color: "#AAA" },

  msgContent: { padding: 16, paddingTop: 12, gap: 2 },

  dateSep: {
    flexDirection: "row",
    alignItems: "center",
    marginVertical: 16,
    gap: 10,
  },
  dateSepLine: { flex: 1, height: 1, backgroundColor: "#E4E6EA" },
  dateSepPill: {
    backgroundColor: "#E8EAED",
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 4,
  },
  dateSepTxt: { fontSize: 11, fontWeight: "600", color: "#888" },

  sysWrap: {
    alignSelf: "center",
    backgroundColor: "#fff",
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: 10,
    marginVertical: 8,
    maxWidth: "88%",
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.06,
    shadowRadius: 3,
    elevation: 1,
    gap: 6,
    alignItems: "center",
  },
  sysInner: { flexDirection: "row", alignItems: "flex-start", gap: 6 },
  sysTxt: { fontSize: 13, color: "#444", lineHeight: 18, flex: 1 },
  sysBtn: { alignSelf: "stretch" },
  sysBtnTxt: { fontSize: 13, fontWeight: "700", color: PRIMARY, textAlign: "center" },

  expertMsgGroup: { marginVertical: 3 },
  expertNameLabel: {
    fontSize: 11,
    fontWeight: "600",
    color: "#888",
    marginLeft: 46,
    marginBottom: 3,
  },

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
    gap: 8,
    marginVertical: 2,
  },
  bubbleMine: {
    backgroundColor: PRIMARY,
    borderRadius: 18,
    borderBottomRightRadius: 4,
    paddingHorizontal: 14,
    paddingVertical: 10,
    maxWidth: "72%",
  },
  bubbleMineTxt: { fontSize: 14, color: "#fff", lineHeight: 21 },
  bubbleTheirs: {
    backgroundColor: "#fff",
    borderRadius: 18,
    borderBottomLeftRadius: 4,
    paddingHorizontal: 14,
    paddingVertical: 10,
    maxWidth: "72%",
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.07,
    shadowRadius: 3,
    elevation: 1,
  },
  bubbleTheirsTxt: { fontSize: 14, color: "#1A1A1A", lineHeight: 21 },
  msgTime: { fontSize: 10, color: "#BBB", marginBottom: 4 },
  msgAvatarImg: { width: 34, height: 34, borderRadius: 17, flexShrink: 0 },
  chatImage: {
    width: 200,
    height: 200,
    borderRadius: 14,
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
