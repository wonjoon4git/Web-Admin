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
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useAuth } from "@/contexts/AuthContext";
import { Feather } from "@expo/vector-icons";

const PRIMARY = "#2DB25E";
const BORDER = "#EBEBEB";
const BG = "#F5F6F8";
const POLL_MS = 1500;

function getPhotoUrl(objectPath: string): string {
  if (objectPath.startsWith("http")) return objectPath;
  const domain = process.env.EXPO_PUBLIC_DOMAIN ?? "";
  if (domain) return `https://${domain}/api/app/storage${objectPath}`;
  return objectPath;
}

interface ChatRoom {
  id: number;
  userId: number;
  userName: string | null;
  reservationId: number | null;
  expertUnreadCount: number;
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

interface QuoteService {
  id: number;
  title: string;
  category: string;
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

  const [offerModalVisible, setOfferModalVisible] = useState(false);
  const [offerAmountStr, setOfferAmountStr] = useState("");
  const [offerDesc, setOfferDesc] = useState("");
  const [offerSubmitting, setOfferSubmitting] = useState(false);
  const [quoteServices, setQuoteServices] = useState<QuoteService[]>([]);
  const [selectedServiceId, setSelectedServiceId] = useState<number | null>(null);

  const [counterModalVisible, setCounterModalVisible] = useState(false);
  const [counterOfferId, setCounterOfferId] = useState<number | null>(null);
  const [counterAmountStr, setCounterAmountStr] = useState("");
  const [counterSubmitting, setCounterSubmitting] = useState(false);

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
    const onFocus = () => { if (document.visibilityState === "visible") fetchMessages(true); };
    document.addEventListener("visibilitychange", onFocus);
    return () => {
      if (pollRef.current) clearInterval(pollRef.current);
      document.removeEventListener("visibilitychange", onFocus);
    };
  }, [fetchMessages]);

  useEffect(() => {
    if (messages.length > 0) {
      setTimeout(() => scrollRef.current?.scrollToEnd({ animated: false }), 80);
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

  const openOfferModal = (prefillServiceId?: number) => {
    setOfferAmountStr("");
    setOfferDesc("");
    setSelectedServiceId(prefillServiceId ?? null);
    setOfferModalVisible(true);
    void (async () => {
      try {
        const res = await fetch(`${BASE_URL}/expert/services`, {
          headers: { Authorization: `Bearer ${token}` },
        });
        if (res.ok) {
          const data = await res.json() as { services: Array<{ id: number; title: string; category: string; priceType?: string; isActive: boolean }> };
          setQuoteServices(data.services.filter(s => s.priceType === "QUOTE" && s.isActive));
        }
      } catch { /* ignore */ }
    })();
  };

  const submitOffer = async () => {
    const amount = parseInt(offerAmountStr.replace(/[^0-9]/g, ""), 10);
    if (!amount || amount <= 0) return;
    setOfferSubmitting(true);
    try {
      await fetch(`${BASE_URL}/expert/chat/rooms/${roomId}/offer`, {
        method: "POST",
        headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
        body: JSON.stringify({ amount, description: offerDesc.trim() || undefined, serviceId: selectedServiceId }),
      });
      setOfferModalVisible(false);
      setOfferAmountStr("");
      setOfferDesc("");
      setSelectedServiceId(null);
      await fetchMessages(true);
      setTimeout(() => scrollRef.current?.scrollToEnd({ animated: true }), 80);
    } catch {
    } finally {
      setOfferSubmitting(false);
    }
  };

  const acceptOffer = async (offerId: number) => {
    try {
      await fetch(`${BASE_URL}/expert/chat/rooms/${roomId}/offer/${offerId}/accept`, {
        method: "PATCH",
        headers: { Authorization: `Bearer ${token}` },
      });
      await fetchMessages(true);
    } catch {}
  };

  const rejectOffer = async (offerId: number) => {
    try {
      await fetch(`${BASE_URL}/expert/chat/rooms/${roomId}/offer/${offerId}/reject`, {
        method: "PATCH",
        headers: { Authorization: `Bearer ${token}` },
      });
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
      await fetch(`${BASE_URL}/expert/chat/rooms/${roomId}/offer/${counterOfferId}/counter`, {
        method: "PATCH",
        headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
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
            source={require("../../assets/images/icon-chat-back.png")}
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
              source={require("../../assets/images/icon-chat-reservation.png")}
              style={styles.reservationBtnIcon}
              resizeMode="contain"
            />
            <Text style={styles.reservationBtnText}>예약 내역 확인</Text>
          </Pressable>
        ) : (
          <View style={styles.headerRight} />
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
            const isPriceOffer = msg.msgType === "PRICE_OFFER";
            const isQuoteRequest = msg.msgType === "QUOTE_REQUEST";
            const isMine = msg.senderType === "EXPERT";
            const isLatestOfferMsg = isPriceOffer && latestOfferMessageIds.has(msg.id);

            return (
              <View key={msg.id}>
                {showDate && (
                  <View style={styles.dateSep}>
                    <View style={styles.dateSepLine} />
                    <View style={styles.dateSepPill}>
                      <Text style={styles.dateSepText}>{fmtDate(msg.createdAt)}</Text>
                    </View>
                    <View style={styles.dateSepLine} />
                  </View>
                )}

                {isSystem ? (
                  <SystemBubble msg={msg} />
                ) : isQuoteRequest ? (
                  <QuoteRequestCard
                    msg={msg}
                    onWriteOffer={() => {
                      const m = msg.metadata as QuoteRequestMeta | null;
                      openOfferModal(m?.serviceId);
                    }}
                  />
                ) : isPriceOffer ? (
                  <PriceOfferBubble
                    msg={msg}
                    isExpert={true}
                    isLatest={isLatestOfferMsg}
                    onAccept={() => { const m = msg.metadata as OfferMeta | null; if (m?.offerId != null) acceptOffer(m.offerId); }}
                    onCounter={() => { const m = msg.metadata as OfferMeta | null; if (m?.offerId != null) openCounterModal(m.offerId); }}
                    onReject={() => { const m = msg.metadata as OfferMeta | null; if (m?.offerId != null) rejectOffer(m.offerId); }}
                  />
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
                    <View style={styles.leftBubbleCol}>
                      {msg.msgType === "IMAGE" ? (
                        <Image source={{ uri: msg.content }} style={styles.chatImage} resizeMode="cover" />
                      ) : (
                        <View style={styles.bubbleTheirs}>
                          <Text style={styles.bubbleTheirsText}>{msg.content}</Text>
                        </View>
                      )}
                      <Text style={styles.timeTextLeft}>{fmtTime(msg.createdAt)}</Text>
                    </View>
                  </View>
                )}
              </View>
            );
          })}
          <View style={{ height: 8 }} />
        </ScrollView>
      )}

      {/* INPUT BAR */}
      <View style={[styles.inputBar, { paddingBottom: Math.max(insets.bottom, 10) }]}>
        <TextInput
          style={styles.textInput}
          placeholder="내용을 입력하세요"
          placeholderTextColor="#AAAAAA"
          value={input}
          onChangeText={setInput}
          multiline
          maxLength={500}
        />
        <Pressable onPress={openImagePicker} hitSlop={8} disabled={uploading || sending} style={styles.inputIconBtn}>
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
          style={styles.inputIconBtn}
        >
          {sending ? (
            <ActivityIndicator size="small" color={PRIMARY} />
          ) : (
            <Image
              source={require("../../assets/images/icon-chat-send.png")}
              style={styles.sendIcon}
              resizeMode="contain"
            />
          )}
        </Pressable>
      </View>

      {/* OFFER MODAL */}
      <Modal visible={offerModalVisible} transparent animationType="slide" onRequestClose={() => setOfferModalVisible(false)}>
        <Pressable style={styles.modalOverlay} onPress={() => setOfferModalVisible(false)}>
          <Pressable style={styles.modalSheet} onPress={e => e.stopPropagation()}>
            <Text style={styles.modalTitle}>금액 제안</Text>

            {quoteServices.length > 0 && (
              <>
                <Text style={styles.modalLabel}>서비스 연결 (선택)</Text>
                <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginBottom: 12 }}>
                  <View style={{ flexDirection: "row", gap: 8, paddingVertical: 2 }}>
                    <Pressable
                      style={[styles.serviceChip, selectedServiceId === null && styles.serviceChipSelected]}
                      onPress={() => setSelectedServiceId(null)}
                    >
                      <Text style={[styles.serviceChipTxt, selectedServiceId === null && styles.serviceChipTxtSelected]}>없음</Text>
                    </Pressable>
                    {quoteServices.map(s => (
                      <Pressable
                        key={s.id}
                        style={[styles.serviceChip, selectedServiceId === s.id && styles.serviceChipSelected]}
                        onPress={() => setSelectedServiceId(s.id)}
                      >
                        <Text style={[styles.serviceChipTxt, selectedServiceId === s.id && styles.serviceChipTxtSelected]} numberOfLines={1}>{s.title}</Text>
                      </Pressable>
                    ))}
                  </View>
                </ScrollView>
              </>
            )}

            <Text style={styles.modalLabel}>제안 금액 (원)</Text>
            <TextInput
              style={styles.modalInput}
              placeholder="예: 15000"
              placeholderTextColor="#AAA"
              keyboardType="numeric"
              value={offerAmountStr}
              onChangeText={setOfferAmountStr}
            />
            <Text style={styles.modalLabel}>설명 (선택)</Text>
            <TextInput
              style={[styles.modalInput, { height: 72 }]}
              placeholder="수선 내용, 소재, 주의사항 등"
              placeholderTextColor="#AAA"
              multiline
              value={offerDesc}
              onChangeText={setOfferDesc}
            />
            <Pressable
              style={[styles.modalSubmitBtn, (!offerAmountStr || offerSubmitting) && styles.modalSubmitBtnDisabled]}
              onPress={submitOffer}
              disabled={!offerAmountStr || offerSubmitting}
            >
              {offerSubmitting ? <ActivityIndicator color="#fff" /> : <Text style={styles.modalSubmitTxt}>제안 보내기</Text>}
            </Pressable>
          </Pressable>
        </Pressable>
      </Modal>

      {/* COUNTER MODAL */}
      <Modal visible={counterModalVisible} transparent animationType="slide" onRequestClose={() => setCounterModalVisible(false)}>
        <Pressable style={styles.modalOverlay} onPress={() => setCounterModalVisible(false)}>
          <Pressable style={styles.modalSheet} onPress={e => e.stopPropagation()}>
            <Text style={styles.modalTitle}>역제안 금액</Text>
            <Text style={styles.modalLabel}>새로운 제안 금액 (원)</Text>
            <TextInput
              style={styles.modalInput}
              placeholder="예: 12000"
              placeholderTextColor="#AAA"
              keyboardType="numeric"
              value={counterAmountStr}
              onChangeText={setCounterAmountStr}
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

function QuoteRequestCard({ msg, onWriteOffer }: { msg: Message; onWriteOffer: () => void }) {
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
                {meta.priceType === "QUOTE"
                  ? "전문가 견적 후 확정"
                  : meta.priceMin === meta.priceMax
                    ? `${meta.priceMin.toLocaleString("ko-KR")}원`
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

        <Pressable style={qrStyles.writeOfferBtn} onPress={onWriteOffer}>
          <Feather name="tag" size={14} color="#fff" />
          <Text style={qrStyles.writeOfferBtnTxt}>견적 작성하기</Text>
        </Pressable>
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
  writeOfferBtn: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
    backgroundColor: "#7C3AED",
    borderRadius: 10,
    paddingVertical: 11,
    marginTop: 4,
  },
  writeOfferBtnTxt: { fontSize: 14, fontWeight: "700", color: "#fff" },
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
  onAccept,
  onCounter,
  onReject,
}: {
  msg: Message;
  isExpert: boolean;
  isLatest: boolean;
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

  const canTakeAction = isLatest && isExpert && isPending && proposedBy === "USER";
  const canCounter = canTakeAction && currentRound < maxRounds;

  const displayAmount = proposedBy === "USER" && userAmount != null ? userAmount : expertAmount;

  let headerLabel = "";
  if (isAccepted) headerLabel = "협상 완료";
  else if (isExpired) headerLabel = "협상 종료";
  else if (proposedBy === "EXPERT") headerLabel = `전문가 제안 (${currentRound}/${maxRounds} 라운드)`;
  else headerLabel = `이용자 역제안 (${currentRound}/${maxRounds} 라운드)`;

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

        {isExpert && userAmount != null && proposedBy === "USER" && (
          <Text style={offerStyles.subAmount}>이용자 역제안: {userAmount.toLocaleString("ko-KR")}원</Text>
        )}

        {canTakeAction && (
          <View style={offerStyles.actionRow}>
            <Pressable style={offerStyles.rejectBtn} onPress={onReject}>
              <Text style={offerStyles.rejectBtnTxt}>거절</Text>
            </Pressable>
            {canCounter && (
              <Pressable style={offerStyles.counterBtn} onPress={onCounter}>
                <Text style={offerStyles.counterBtnTxt}>역제안</Text>
              </Pressable>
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

function SystemBubble({ msg }: { msg: Message }) {
  const reservationId = msg.metadata?.reservationId;
  const label = msg.metadata?.actionLabel ?? "예약 상세보기";
  return (
    <View style={styles.systemRow}>
      <View style={styles.systemIcon}>
        <Image
          source={require("../../assets/images/icon-chat-system.png")}
          style={styles.systemIconImg}
          resizeMode="contain"
        />
      </View>
      <View style={styles.systemBodyWrap}>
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
        <Text style={styles.timeTextSystem}>{fmtTime(msg.createdAt)}</Text>
      </View>
    </View>
  );
}

const offerStyles = StyleSheet.create({
  wrap: {
    flexDirection: "row",
    gap: 8,
    marginVertical: 6,
    alignItems: "flex-start",
    maxWidth: "88%",
  },
  icon: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: "#FF8C00",
    alignItems: "center",
    justifyContent: "center",
    flexShrink: 0,
    marginTop: 2,
  },
  iconAccepted: { backgroundColor: PRIMARY },
  iconExpired: { backgroundColor: "#AAA" },
  iconTxt: { fontSize: 18, fontWeight: "700", color: "#fff" },
  body: {
    flex: 1,
    backgroundColor: "#fff",
    borderRadius: 14,
    borderTopLeftRadius: 4,
    padding: 14,
    gap: 8,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.08,
    shadowRadius: 4,
    elevation: 2,
    borderWidth: 1,
    borderColor: "#FFE5B4",
  },
  bodyAccepted: { borderColor: "#B7EDD0" },
  bodyExpired: { borderColor: "#E4E6EA", backgroundColor: "#F8F9FA" },
  headerRow: { flexDirection: "row", alignItems: "center", justifyContent: "space-between" },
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
  time: { fontSize: 11, color: "#AAAAAA", alignSelf: "flex-end" },
});

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: BG },
  center: { flex: 1, alignItems: "center", justifyContent: "center" },

  header: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 16,
    paddingVertical: 14,
    backgroundColor: "#fff",
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: BORDER,
  },
  backBtn: { width: 36, alignItems: "flex-start", justifyContent: "center" },
  backIcon: { width: 9, height: 16 },
  headerTitle: { flex: 1, fontSize: 17, fontWeight: "700", color: "#111", textAlign: "center" },
  headerRight: { width: 36 },

  reservationBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
    borderWidth: 1.5,
    borderColor: PRIMARY,
    borderRadius: 20,
    paddingHorizontal: 10,
    paddingVertical: 6,
  },
  reservationBtnIcon: { width: 18, height: 18 },
  reservationBtnText: { fontSize: 12, fontWeight: "600", color: PRIMARY },

  msgScroll: { flex: 1 },
  msgContent: { paddingHorizontal: 16, paddingVertical: 16, gap: 4 },

  dateSep: {
    flexDirection: "row",
    alignItems: "center",
    marginVertical: 14,
    gap: 8,
  },
  dateSepLine: { flex: 1, height: 1, backgroundColor: "#E4E6EA" },
  dateSepPill: {
    backgroundColor: "#EFEFEF",
    borderRadius: 20,
    paddingHorizontal: 12,
    paddingVertical: 4,
  },
  dateSepText: { fontSize: 11, fontWeight: "600", color: "#888" },

  systemRow: { flexDirection: "row", gap: 8, marginVertical: 6, alignItems: "flex-start" },
  systemIcon: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: PRIMARY,
    alignItems: "center",
    justifyContent: "center",
    flexShrink: 0,
    marginTop: 2,
  },
  systemIconImg: { width: 20, height: 20 },
  systemBodyWrap: { flex: 1, gap: 4, maxWidth: "80%" },
  systemBody: {
    backgroundColor: "#fff",
    borderRadius: 14,
    borderTopLeftRadius: 4,
    padding: 14,
    gap: 12,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.06,
    shadowRadius: 4,
    elevation: 1,
  },
  systemText: { fontSize: 14, color: "#111", lineHeight: 22 },
  systemBtn: {
    borderWidth: 1.5,
    borderColor: PRIMARY,
    borderRadius: 8,
    paddingVertical: 9,
    alignItems: "center",
  },
  systemBtnText: { fontSize: 14, fontWeight: "600", color: PRIMARY },
  timeTextSystem: { fontSize: 11, color: "#AAAAAA", alignSelf: "flex-end" },

  rowRight: {
    flexDirection: "row",
    alignItems: "flex-end",
    justifyContent: "flex-end",
    gap: 6,
    marginVertical: 2,
  },
  rowLeft: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 8,
    marginVertical: 2,
  },
  leftBubbleCol: { gap: 4 },

  bubbleMine: {
    backgroundColor: PRIMARY,
    borderRadius: 18,
    borderBottomRightRadius: 4,
    paddingHorizontal: 14,
    paddingVertical: 11,
    maxWidth: 240,
  },
  bubbleMineText: { fontSize: 14, color: "#fff", lineHeight: 21 },
  bubbleTheirs: {
    backgroundColor: "#fff",
    borderRadius: 18,
    borderTopLeftRadius: 4,
    paddingHorizontal: 14,
    paddingVertical: 11,
    maxWidth: 240,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.06,
    shadowRadius: 3,
    elevation: 1,
  },
  bubbleTheirsText: { fontSize: 14, color: "#111", lineHeight: 21 },

  timeText: { fontSize: 11, color: "#AAAAAA", marginBottom: 4, flexShrink: 0 },
  timeTextLeft: { fontSize: 11, color: "#AAAAAA" },
  msgAvatar: { width: 36, height: 36, flexShrink: 0, marginTop: 2 },
  msgAvatarImg: { width: 36, height: 36, borderRadius: 18 },
  chatImage: { width: 180, height: 180, borderRadius: 12, backgroundColor: "#E4E6EA" },

  inputBar: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 12,
    paddingTop: 10,
    backgroundColor: "#fff",
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: BORDER,
    gap: 8,
  },
  textInput: {
    flex: 1,
    minHeight: 44,
    maxHeight: 120,
    borderRadius: 22,
    backgroundColor: "#F5F6F8",
    paddingHorizontal: 18,
    paddingVertical: 12,
    fontSize: 14,
    color: "#111",
  },
  inputIconBtn: { alignItems: "center", justifyContent: "center" },
  inputIcon: { width: 26, height: 26 },
  sendIcon: { width: 24, height: 24 },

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
  serviceChip: {
    borderWidth: 1,
    borderColor: "#DDD",
    borderRadius: 16,
    paddingHorizontal: 12,
    paddingVertical: 6,
    backgroundColor: "#fff",
  },
  serviceChipSelected: { borderColor: PRIMARY, backgroundColor: "#E8F7EE" },
  serviceChipTxt: { fontSize: 13, color: "#666" },
  serviceChipTxtSelected: { color: PRIMARY, fontWeight: "600" },
});
