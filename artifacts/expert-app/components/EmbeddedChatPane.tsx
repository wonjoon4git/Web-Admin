import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  ActivityIndicator,
  Alert,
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
import { router } from "expo-router";
import { Feather } from "@expo/vector-icons";
import { hs, vs, ms } from "@/utils/responsive";

const PRIMARY = "#2DB25E";
const POLL_MS = 1500;

function getPhotoUrl(objectPath: string): string {
  if (objectPath.startsWith("http")) return objectPath;
  const domain = process.env.EXPO_PUBLIC_DOMAIN ?? "";
  if (domain) return `https://${domain}/api/app/storage${objectPath}`;
  return objectPath;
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

interface ChatRoom {
  id: number;
  userId: number;
  userName: string | null;
  reservationId: number | null;
  reservationCount: number;
  expertUnreadCount: number;
  lastMessageAt: string | null;
  lastMessage: string | null;
}

interface ReservationSummary {
  id: number;
  serviceTitle: string;
  totalPrice: number | null;
  scheduledAt: string | null;
  status: string;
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
  cancelled?: boolean;
}

interface Message {
  id: number;
  roomId: number;
  senderId: number | null;
  senderType: string;
  content: string;
  msgType: string;
  metadata: (OfferMeta & { reservationId?: number; actionLabel?: string; repairStep?: string }) | QuoteRequestMeta | null;
  isRead: boolean;
  createdAt: string;
}

/* ── Sub-components ── */

function SystemBubble({ msg }: { msg: Message }) {
  const meta = msg.metadata as { reservationId?: number; actionLabel?: string } | null;
  const reservationId = meta?.reservationId;
  const label = meta?.actionLabel ?? "예약 상세보기";
  return (
    <View style={eStyles.systemRow}>
      <View style={eStyles.systemIcon}>
        <Image
          source={require("../assets/images/icon-chat-system.png")}
          style={eStyles.systemIconImg}
          resizeMode="contain"
        />
      </View>
      <View style={eStyles.systemBodyWrap}>
        <View style={eStyles.systemBody}>
          <Text style={eStyles.systemText}>{msg.content}</Text>
          {reservationId && (
            <Pressable
              style={eStyles.systemBtn}
              onPress={() => router.push(`/reservation/${reservationId}` as never)}
            >
              <Text style={eStyles.systemBtnText}>{label}</Text>
            </Pressable>
          )}
        </View>
        <Text style={eStyles.timeTextSystem}>{fmtTime(msg.createdAt)}</Text>
      </View>
    </View>
  );
}

function QuoteCard({ msg }: { msg: Message }) {
  const meta = msg.metadata as OfferMeta | null;
  if (!meta) return null;
  const { expertAmount, userAmount, description, status, proposedBy } = meta;
  const isExpertSide = msg.senderType === "EXPERT";
  const isAccepted = status === "ACCEPTED";
  const isRejected = status === "REJECTED" || status === "EXPIRED";
  const isCounter = proposedBy === "USER" && status === "PENDING";
  const displayAmount = isCounter ? (userAmount ?? expertAmount) : expertAmount;
  let headerLabel = isExpertSide ? "견적서 전송됨" : "역제안";
  let statusPill: { label: string; color: string } | null = null;
  if (isAccepted) statusPill = { label: "견적 승락됨", color: "#2DB25E" };
  else if (isRejected) statusPill = { label: "견적 부결", color: "#EF4444" };
  else if (isCounter) headerLabel = "고객 역제안";

  return (
    <View style={[quoteCardStyles.wrap, !isExpertSide && { alignItems: "flex-start" }]}>
      <View style={[
        quoteCardStyles.card,
        !isExpertSide && { borderBottomRightRadius: 14, borderBottomLeftRadius: 4, backgroundColor: "#F0F4FF", borderColor: "#C7D5FF" },
      ]}>
        <View style={quoteCardStyles.header}>
          <Feather name="file-text" size={12} color={isExpertSide ? "#7C3AED" : "#2563EB"} />
          <Text style={[quoteCardStyles.headerLabel, !isExpertSide && { color: "#2563EB" }]}>{headerLabel}</Text>
          {statusPill && (
            <View style={[quoteCardStyles.acceptedPill, { backgroundColor: statusPill.color }]}>
              <Text style={quoteCardStyles.acceptedPillTxt}>{statusPill.label}</Text>
            </View>
          )}
        </View>
        <Text style={quoteCardStyles.amount}>{displayAmount.toLocaleString("ko-KR")}원</Text>
        {description ? <Text style={quoteCardStyles.desc} numberOfLines={3}>{description}</Text> : null}
        <Text style={quoteCardStyles.time}>{fmtTime(msg.createdAt)}</Text>
      </View>
    </View>
  );
}

function QuoteRequestCard({
  msg, onWriteOffer, sentOffer, onAcceptOffer, onCounterOffer, offerActionLoading,
}: {
  msg: Message;
  onWriteOffer: () => void;
  sentOffer?: Message | null;
  onAcceptOffer?: (offerId: number) => void;
  onCounterOffer?: (offerId: number) => void;
  offerActionLoading?: boolean;
}) {
  const meta = msg.metadata as QuoteRequestMeta | null;
  const [lightboxUrl, setLightboxUrl] = useState<string | null>(null);
  const [showOfferDetail, setShowOfferDetail] = useState(false);
  const offerMeta = sentOffer ? (sentOffer.metadata as OfferMeta | null) : null;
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
        {meta?.cancelled ? (
          <View style={[qrStyles.writeOfferBtn, { backgroundColor: "#EF4444" }]}>
            <Feather name="x-circle" size={14} color="#fff" />
            <Text style={qrStyles.writeOfferBtnTxt}>이용자가 견적 요청을 취소했습니다</Text>
          </View>
        ) : sentOffer ? (
          <>
            <View style={qrStyles.sentOfferRow}>
              <View style={qrStyles.sentOfferLeft}>
                {offerMeta?.status === "ACCEPTED" ? (
                  <><Feather name="check-circle" size={14} color="#2DB25E" /><Text style={[qrStyles.sentOfferTxt, { color: "#2DB25E" }]}>이용자 수락됨</Text></>
                ) : offerMeta?.status === "REJECTED" ? (
                  <><Feather name="x-circle" size={14} color="#EF4444" /><Text style={[qrStyles.sentOfferTxt, { color: "#EF4444" }]}>이용자 거절</Text></>
                ) : offerMeta?.proposedBy === "USER" ? (
                  <><Feather name="refresh-cw" size={14} color="#D97706" /><Text style={[qrStyles.sentOfferTxt, { color: "#D97706" }]}>역제안 받음</Text></>
                ) : (
                  <><Feather name="check-circle" size={14} color="#2DB25E" /><Text style={qrStyles.sentOfferTxt}>견적 전달완료</Text></>
                )}
              </View>
              <Pressable style={qrStyles.detailBtn} onPress={() => setShowOfferDetail(true)}>
                <Text style={qrStyles.detailBtnTxt}>상세보기</Text>
                <Feather name="chevron-right" size={13} color="#7C3AED" />
              </Pressable>
            </View>
            {offerMeta?.proposedBy === "USER" && offerMeta?.status === "PENDING" && offerMeta?.offerId && (
              <View style={qrStyles.counterActionRow}>
                <View style={qrStyles.counterAmountBox}>
                  <Text style={qrStyles.counterAmountLabel}>이용자 제안 금액</Text>
                  <Text style={qrStyles.counterAmountValue}>
                    {(offerMeta.userAmount ?? 0).toLocaleString("ko-KR")}원
                  </Text>
                  <Text style={qrStyles.counterRoundTxt}>
                    {offerMeta.currentRound - 1} / {offerMeta.maxRounds - 1} 라운드
                  </Text>
                </View>
                <View style={qrStyles.counterBtnRow}>
                  <Pressable
                    style={[qrStyles.acceptOfferBtn, offerActionLoading && { opacity: 0.6 }]}
                    onPress={() => onAcceptOffer?.(offerMeta.offerId)}
                    disabled={offerActionLoading}
                  >
                    <Feather name="check" size={14} color="#fff" />
                    <Text style={qrStyles.acceptOfferBtnTxt}>수락</Text>
                  </Pressable>
                  {offerMeta.currentRound < offerMeta.maxRounds && (
                    <Pressable
                      style={[qrStyles.counterOfferBtn, offerActionLoading && { opacity: 0.6 }]}
                      onPress={() => onCounterOffer?.(offerMeta.offerId)}
                      disabled={offerActionLoading}
                    >
                      <Feather name="refresh-cw" size={14} color="#2563EB" />
                      <Text style={qrStyles.counterOfferBtnTxt}>역제안</Text>
                    </Pressable>
                  )}
                </View>
              </View>
            )}
          </>
        ) : (
          <Pressable style={qrStyles.writeOfferBtn} onPress={onWriteOffer}>
            <Feather name="tag" size={14} color="#fff" />
            <Text style={qrStyles.writeOfferBtnTxt}>견적 작성하기</Text>
          </Pressable>
        )}
      </View>
      <View style={qrStyles.cardFooter}>
        <Text style={qrStyles.time}>{fmtTime(msg.createdAt)}</Text>
      </View>
      {showOfferDetail && offerMeta && (
        <Modal visible transparent animationType="fade" onRequestClose={() => setShowOfferDetail(false)}>
          <Pressable style={qrStyles.offerDetailOverlay} onPress={() => setShowOfferDetail(false)}>
            <Pressable style={qrStyles.offerDetailSheet} onPress={e => e.stopPropagation()}>
              <View style={qrStyles.offerDetailHeader}>
                <Text style={qrStyles.offerDetailTitle}>견적 전달 내역</Text>
                <Pressable onPress={() => setShowOfferDetail(false)}>
                  <Feather name="x" size={20} color="#444" />
                </Pressable>
              </View>
              <View style={qrStyles.offerDetailBody}>
                <View style={qrStyles.offerDetailRow}>
                  <Text style={qrStyles.offerDetailLabel}>전문가 제시 금액</Text>
                  <Text style={qrStyles.offerDetailValue}>{offerMeta.expertAmount.toLocaleString("ko-KR")}원</Text>
                </View>
                {offerMeta.description ? (
                  <View style={[qrStyles.offerDetailRow, { alignItems: "flex-start" }]}>
                    <Text style={qrStyles.offerDetailLabel}>설명</Text>
                    <Text style={[qrStyles.offerDetailValue, { flex: 1, textAlign: "right" }]}>{offerMeta.description}</Text>
                  </View>
                ) : null}
                <View style={qrStyles.offerDetailRow}>
                  <Text style={qrStyles.offerDetailLabel}>협상 단계</Text>
                  <Text style={qrStyles.offerDetailValue}>{offerMeta.currentRound - 1} / {offerMeta.maxRounds - 1} 라운드</Text>
                </View>
                <View style={qrStyles.offerDetailRow}>
                  <Text style={qrStyles.offerDetailLabel}>상태</Text>
                  <View style={[qrStyles.offerStatusPill,
                    offerMeta.status === "ACCEPTED" ? { backgroundColor: "#D1FAE5" }
                    : offerMeta.status === "PENDING" ? { backgroundColor: "#FEF3C7" }
                    : { backgroundColor: "#FEE2E2" },
                  ]}>
                    <Text style={[qrStyles.offerStatusTxt,
                      offerMeta.status === "ACCEPTED" ? { color: "#065F46" }
                      : offerMeta.status === "PENDING" ? { color: "#92400E" }
                      : { color: "#991B1B" },
                    ]}>
                      {offerMeta.status === "ACCEPTED" ? "수락됨"
                        : offerMeta.status === "PENDING" ? "대기 중"
                        : offerMeta.status === "REJECTED" ? "거절됨"
                        : offerMeta.status === "EXPIRED" ? "만료됨"
                        : offerMeta.status}
                    </Text>
                  </View>
                </View>
                <View style={qrStyles.offerDetailRow}>
                  <Text style={qrStyles.offerDetailLabel}>전달 시각</Text>
                  <Text style={qrStyles.offerDetailValue}>{fmtTime(sentOffer!.createdAt)}</Text>
                </View>
              </View>
            </Pressable>
          </Pressable>
        </Modal>
      )}
      {lightboxUrl && (
        <Modal visible transparent animationType="fade" onRequestClose={() => setLightboxUrl(null)}>
          <Pressable style={qrStyles.lightboxOverlay} onPress={() => setLightboxUrl(null)}>
            <Pressable style={qrStyles.lightboxCloseBtn} onPress={() => setLightboxUrl(null)}>
              <Text style={qrStyles.lightboxCloseText}>✕</Text>
            </Pressable>
            <Image source={{ uri: lightboxUrl }} style={qrStyles.lightboxImage} resizeMode="contain" />
          </Pressable>
        </Modal>
      )}
    </View>
  );
}

/* ── Main component ── */

interface Props {
  roomId: number | null;
  token: string | null;
  baseUrl: string;
  onRoomUpdate?: () => void;
}

export function EmbeddedChatPane({ roomId, token, baseUrl, onRoomUpdate }: Props) {
  const [room, setRoom] = useState<ChatRoom | null>(null);
  const [messages, setMessages] = useState<Message[]>([]);
  const [loading, setLoading] = useState(true);
  const [input, setInput] = useState("");
  const [sending, setSending] = useState(false);
  const [uploading, setUploading] = useState(false);

  const [quoteSheetVisible, setQuoteSheetVisible] = useState(false);
  const [quoteAmountStr, setQuoteAmountStr] = useState("");
  const [quotePeriod, setQuotePeriod] = useState("");
  const [quoteDesc, setQuoteDesc] = useState("");
  const [quoteSubmitting, setQuoteSubmitting] = useState(false);
  const [quotePrefillMeta, setQuotePrefillMeta] = useState<QuoteRequestMeta | null>(null);

  const [offerActionLoading, setOfferActionLoading] = useState(false);
  const [counterModalVisible, setCounterModalVisible] = useState(false);
  const [counterAmountStr, setCounterAmountStr] = useState("");
  const [pendingOfferId, setPendingOfferId] = useState<number | null>(null);

  const [reservationsModalVisible, setReservationsModalVisible] = useState(false);
  const [reservationsList, setReservationsList] = useState<ReservationSummary[]>([]);
  const [reservationsLoading, setReservationsLoading] = useState(false);
  const [expandedReservations, setExpandedReservations] = useState<Set<number>>(new Set());
  const [lightboxUrl, setLightboxUrl] = useState<string | null>(null);

  const scrollRef = useRef<ScrollView>(null);
  const pollRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const stepMsgGroups = useMemo(() => {
    const byResId = new Map<number, Message[]>();
    for (const msg of messages) {
      const meta = msg.metadata as { repairStep?: string; reservationId?: number } | null;
      if (msg.msgType === "NOTIFICATION" && meta?.repairStep && meta?.reservationId != null) {
        const resId = meta.reservationId;
        if (!byResId.has(resId)) byResId.set(resId, []);
        byResId.get(resId)!.push(msg);
      }
    }
    const activeIds = new Set<number>();
    const collapsedById = new Map<number, Message[]>();
    for (const [resId, msgs] of byResId) {
      activeIds.add(msgs[msgs.length - 1].id);
      if (msgs.length > 1) collapsedById.set(resId, msgs.slice(0, -1));
    }
    return { activeIds, collapsedById };
  }, [messages]);

  const fetchMessages = useCallback(async (silent = false) => {
    if (!token || !roomId) return;
    try {
      const res = await fetch(`${baseUrl}/expert/chat/rooms/${roomId}/messages`, {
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
  }, [roomId, token, baseUrl]);

  useEffect(() => {
    if (!roomId) return;
    setLoading(true);
    setMessages([]);
    setRoom(null);
    setInput("");
    fetchMessages();
    if (pollRef.current) clearInterval(pollRef.current);
    pollRef.current = setInterval(() => fetchMessages(true), POLL_MS);
    let onFocus: (() => void) | undefined;
    if (Platform.OS === "web") {
      onFocus = () => { if (document.visibilityState === "visible") fetchMessages(true); };
      document.addEventListener("visibilitychange", onFocus);
    }
    return () => {
      if (pollRef.current) clearInterval(pollRef.current);
      if (Platform.OS === "web" && onFocus) {
        document.removeEventListener("visibilitychange", onFocus);
      }
    };
  }, [fetchMessages, roomId]);

  useEffect(() => {
    if (messages.length > 0) {
      setTimeout(() => scrollRef.current?.scrollToEnd({ animated: false }), 80);
    }
  }, [messages.length]);

  const sendMessage = async () => {
    const text = input.trim();
    if (!text || sending || !roomId) return;
    setSending(true);
    setInput("");
    try {
      await fetch(`${baseUrl}/expert/chat/rooms/${roomId}/messages`, {
        method: "POST",
        headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
        body: JSON.stringify({ content: text, msgType: "TEXT" }),
      });
      await fetchMessages(true);
      onRoomUpdate?.();
      setTimeout(() => scrollRef.current?.scrollToEnd({ animated: true }), 80);
    } catch {
      setInput(text);
    } finally {
      setSending(false);
    }
  };

  const openReservationsModal = async () => {
    if (!roomId) return;
    setReservationsModalVisible(true);
    setReservationsLoading(true);
    try {
      const res = await fetch(`${baseUrl}/expert/chat/rooms/${roomId}/reservations`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (!res.ok) return;
      const data = await res.json();
      setReservationsList(data.reservations ?? []);
    } catch { } finally {
      setReservationsLoading(false);
    }
  };

  const openImagePicker = () => {
    if (Platform.OS !== "web" || !roomId) return;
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
          const uploadRes = await fetch(`${baseUrl}/expert/upload`, {
            method: "POST",
            headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
            body: JSON.stringify({ data: base64, mimeType: file.type }),
          });
          if (!uploadRes.ok) return;
          const { url } = await uploadRes.json();
          await fetch(`${baseUrl}/expert/chat/rooms/${roomId}/messages`, {
            method: "POST",
            headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
            body: JSON.stringify({ content: url, msgType: "IMAGE" }),
          });
          await fetchMessages(true);
          onRoomUpdate?.();
          setTimeout(() => scrollRef.current?.scrollToEnd({ animated: true }), 80);
        };
        reader.readAsDataURL(file);
      } finally {
        setUploading(false);
      }
    };
    fileInputRef.current.click();
  };

  const handleAcceptOffer = async (offerId: number) => {
    if (offerActionLoading || !roomId) return;
    setOfferActionLoading(true);
    try {
      const res = await fetch(`${baseUrl}/expert/chat/rooms/${roomId}/offer/${offerId}/accept`, {
        method: "PATCH",
        headers: { Authorization: `Bearer ${token}` },
      });
      if (!res.ok) {
        const d = await res.json() as { error?: string };
        Alert.alert("오류", d.error ?? "수락에 실패했습니다.");
        return;
      }
      await fetchMessages(true);
      setTimeout(() => scrollRef.current?.scrollToEnd({ animated: true }), 80);
    } catch {
      Alert.alert("오류", "네트워크 오류가 발생했습니다.");
    } finally {
      setOfferActionLoading(false);
    }
  };

  const openCounterModal = (offerId: number) => {
    setPendingOfferId(offerId);
    setCounterAmountStr("");
    setCounterModalVisible(true);
  };

  const submitCounterOffer = async () => {
    if (!pendingOfferId || offerActionLoading || !roomId) return;
    const amount = parseInt(counterAmountStr.replace(/[^0-9]/g, ""), 10);
    if (!amount || amount <= 0) {
      Alert.alert("알림", "역제안 금액을 입력해주세요.");
      return;
    }
    setOfferActionLoading(true);
    try {
      const res = await fetch(`${baseUrl}/expert/chat/rooms/${roomId}/offer/${pendingOfferId}/counter`, {
        method: "PATCH",
        headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
        body: JSON.stringify({ amount }),
      });
      if (!res.ok) {
        const d = await res.json() as { error?: string };
        Alert.alert("오류", d.error ?? "역제안 전송에 실패했습니다.");
        return;
      }
      setCounterModalVisible(false);
      setCounterAmountStr("");
      setPendingOfferId(null);
      await fetchMessages(true);
      setTimeout(() => scrollRef.current?.scrollToEnd({ animated: true }), 80);
    } catch {
      Alert.alert("오류", "네트워크 오류가 발생했습니다.");
    } finally {
      setOfferActionLoading(false);
    }
  };

  const openQuoteSheet = (meta?: QuoteRequestMeta | null) => {
    setQuoteAmountStr("");
    setQuotePeriod("");
    setQuoteDesc("");
    setQuotePrefillMeta(meta ?? null);
    setQuoteSheetVisible(true);
  };

  const submitQuote = async () => {
    if (!roomId) return;
    const amount = parseInt(quoteAmountStr.replace(/[^0-9]/g, ""), 10);
    if (!amount || amount <= 0) {
      Alert.alert("알림", "견적 금액을 입력해주세요.");
      return;
    }
    setQuoteSubmitting(true);
    try {
      const res = await fetch(`${baseUrl}/expert/chat/rooms/${roomId}/offer`, {
        method: "POST",
        headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
        body: JSON.stringify({
          amount,
          description: [quoteDesc.trim(), quotePeriod.trim() ? `예상 소요기간: ${quotePeriod.trim()}` : ""].filter(Boolean).join("\n") || undefined,
          serviceId: quotePrefillMeta?.serviceId ?? null,
        }),
      });
      if (!res.ok) {
        const d = await res.json() as { error?: string };
        Alert.alert("오류", d.error ?? "견적 전송에 실패했습니다.");
        return;
      }
      setQuoteSheetVisible(false);
      setQuoteAmountStr("");
      setQuotePeriod("");
      setQuoteDesc("");
      setQuotePrefillMeta(null);
      await fetchMessages(true);
      setTimeout(() => scrollRef.current?.scrollToEnd({ animated: true }), 80);
    } catch {
      Alert.alert("오류", "네트워크 오류가 발생했습니다.");
    } finally {
      setQuoteSubmitting(false);
    }
  };

  const headerName = room?.userName ? `${room.userName} 님` : "이용자";

  if (!roomId) {
    return (
      <View style={eStyles.emptyState}>
        <Image
          source={require("../assets/images/expert-tab-chat.png")}
          style={{ width: 52, height: 52, opacity: 0.15, marginBottom: 16 }}
          resizeMode="contain"
        />
        <Text style={eStyles.emptyTitle}>채팅방을 선택해주세요</Text>
        <Text style={eStyles.emptySub}>왼쪽 목록에서 이용자를 선택하면{"\n"}대화 내용을 볼 수 있어요</Text>
      </View>
    );
  }

  return (
    <View style={eStyles.root}>
      {/* Chat card — header + messages + input all inside */}
      <View style={eStyles.chatCard}>
        {/* Card header */}
        <View style={eStyles.chatHeader}>
          <View style={eStyles.chatHeaderLeft}>
            <View style={eStyles.chatHeaderAvatar}>
              <Image
                source={require("../assets/images/icon-profile-placeholder.png")}
                style={eStyles.chatHeaderAvatarImg}
                resizeMode="cover"
              />
            </View>
            <Text style={eStyles.chatTitle} numberOfLines={1}>{headerName}</Text>
          </View>
          {room && room.reservationCount > 0 && (
            <Pressable style={eStyles.reservationBtn} onPress={openReservationsModal}>
              <Text style={eStyles.reservationBtnText}>예약 내역</Text>
              {room.reservationCount > 1 && (
                <View style={eStyles.countBadge}>
                  <Text style={eStyles.countBadgeText}>{room.reservationCount}</Text>
                </View>
              )}
            </Pressable>
          )}
        </View>

        {loading ? (
          <View style={eStyles.center}><ActivityIndicator color={PRIMARY} /></View>
        ) : (
          <ScrollView
            ref={scrollRef}
            style={{ flex: 1 }}
            contentContainerStyle={{ padding: 20, gap: 4 }}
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
              const stepMeta = msg.metadata as { repairStep?: string; reservationId?: number } | null;
              const isStepNotif = msg.msgType === "NOTIFICATION" && !!stepMeta?.repairStep && stepMeta?.reservationId != null;
              const isActiveStepNotif = isStepNotif && stepMsgGroups.activeIds.has(msg.id);
              const isCollapsedStepNotif = isStepNotif && !isActiveStepNotif;
              if (isCollapsedStepNotif) return null;

              const qrServiceId = isQuoteRequest ? (msg.metadata as { serviceId?: number } | null)?.serviceId : undefined;
              const sentOfferMsg = isQuoteRequest
                ? ([...messages].reverse().find(m =>
                    m.msgType === "PRICE_OFFER" &&
                    new Date(m.createdAt) > new Date(msg.createdAt) &&
                    (qrServiceId == null || (m.metadata as { serviceId?: number } | null)?.serviceId === qrServiceId),
                  ) ?? null)
                : null;

              return (
                <View key={msg.id}>
                  {showDate && (
                    <View style={eStyles.dateSep}>
                      <View style={eStyles.dateSepLine} />
                      <View style={eStyles.dateSepPill}>
                        <Text style={eStyles.dateSepText}>{fmtDate(msg.createdAt)}</Text>
                      </View>
                      <View style={eStyles.dateSepLine} />
                    </View>
                  )}
                  {isSystem ? (
                    <>
                      <SystemBubble msg={msg} />
                      {isActiveStepNotif && stepMeta?.reservationId != null && stepMsgGroups.collapsedById.has(stepMeta.reservationId) && (
                        <>
                          <Pressable
                            style={eStyles.stepToggleBtn}
                            onPress={() => setExpandedReservations(prev => {
                              const next = new Set(prev);
                              if (next.has(stepMeta.reservationId!)) next.delete(stepMeta.reservationId!);
                              else next.add(stepMeta.reservationId!);
                              return next;
                            })}
                          >
                            <Text style={eStyles.stepToggleTxt}>
                              {expandedReservations.has(stepMeta.reservationId)
                                ? `이전 알림 ${stepMsgGroups.collapsedById.get(stepMeta.reservationId)!.length}개 ▲`
                                : `이전 알림 ${stepMsgGroups.collapsedById.get(stepMeta.reservationId)!.length}개 ▼`}
                            </Text>
                          </Pressable>
                          {expandedReservations.has(stepMeta.reservationId) && (
                            <View style={eStyles.stepHistoryList}>
                              {[...stepMsgGroups.collapsedById.get(stepMeta.reservationId)!].reverse().map(old => (
                                <Text key={old.id} style={eStyles.stepHistoryItem}>
                                  · {old.content.replace("[알림] ", "")} · {fmtTime(old.createdAt)}
                                </Text>
                              ))}
                            </View>
                          )}
                        </>
                      )}
                    </>
                  ) : isQuoteRequest ? (
                    <QuoteRequestCard
                      msg={msg}
                      sentOffer={sentOfferMsg}
                      onWriteOffer={() => openQuoteSheet(msg.metadata as QuoteRequestMeta | null)}
                      onAcceptOffer={handleAcceptOffer}
                      onCounterOffer={openCounterModal}
                      offerActionLoading={offerActionLoading}
                    />
                  ) : isPriceOffer ? (
                    <QuoteCard msg={msg} />
                  ) : isMine ? (
                    <View style={eStyles.rowRight}>
                      <View style={{ flexDirection: "row", alignItems: "flex-end", gap: hs(3) }}>
                        {!msg.isRead && <Text style={eStyles.unreadCount}>1</Text>}
                        <Text style={eStyles.timeText}>{fmtTime(msg.createdAt)}</Text>
                      </View>
                      {msg.msgType === "IMAGE" ? (
                        <Pressable onPress={() => setLightboxUrl(msg.content)} style={eStyles.chatImagePressable}>
                          <Image source={{ uri: msg.content }} style={eStyles.chatImage} resizeMode="cover" />
                        </Pressable>
                      ) : (
                        <View style={eStyles.bubbleMine}>
                          <Text style={eStyles.bubbleMineText}>{msg.content}</Text>
                        </View>
                      )}
                    </View>
                  ) : (
                    <View style={eStyles.rowLeft}>
                      <View style={eStyles.msgAvatar}>
                        <Image
                          source={require("../assets/images/icon-profile-placeholder.png")}
                          style={eStyles.msgAvatarImg}
                          resizeMode="cover"
                        />
                      </View>
                      <View style={eStyles.leftBubbleCol}>
                        {msg.msgType === "IMAGE" ? (
                          <Pressable onPress={() => setLightboxUrl(msg.content)} style={eStyles.chatImagePressable}>
                            <Image source={{ uri: msg.content }} style={eStyles.chatImage} resizeMode="cover" />
                          </Pressable>
                        ) : (
                          <View style={eStyles.bubbleTheirs}>
                            <Text style={eStyles.bubbleTheirsText}>{msg.content}</Text>
                          </View>
                        )}
                        <Text style={eStyles.timeTextLeft}>{fmtTime(msg.createdAt)}</Text>
                      </View>
                    </View>
                  )}
                </View>
              );
            })}
            <View style={{ height: 8 }} />
          </ScrollView>
        )}

        {/* Input bar */}
        <View style={eStyles.inputBar}>
          <TextInput
            style={eStyles.textInput}
            placeholder="내용을 입력하세요"
            placeholderTextColor="#AAAAAA"
            value={input}
            onChangeText={setInput}
            multiline
            maxLength={500}
            onKeyPress={(e: any) => {
              if (e.nativeEvent?.key === "Enter" && !e.nativeEvent?.shiftKey) {
                e.preventDefault?.();
                sendMessage();
              }
            }}
          />
          <Pressable
            onPress={openImagePicker}
            hitSlop={8}
            disabled={uploading || sending}
            style={[eStyles.inputIconBtn, (uploading || sending) && { opacity: 0.4 }]}
          >
            {uploading ? (
              <ActivityIndicator size="small" color={PRIMARY} />
            ) : (
              <Feather name="image" size={20} color={PRIMARY} />
            )}
          </Pressable>
          <Pressable
            onPress={sendMessage}
            hitSlop={8}
            disabled={!input.trim() || sending || uploading}
            style={[eStyles.sendBtn, (!input.trim() || sending || uploading) && eStyles.sendBtnDisabled]}
          >
            {sending ? (
              <ActivityIndicator size="small" color="#fff" />
            ) : (
              <Feather name="send" size={16} color={input.trim() && !sending && !uploading ? "#fff" : "#AAA"} />
            )}
          </Pressable>
        </View>
      </View>

      {/* Reservations modal — desktop dialog */}
      <Modal visible={reservationsModalVisible} transparent animationType="fade" onRequestClose={() => setReservationsModalVisible(false)}>
        <Pressable style={resDialog.overlay} onPress={() => setReservationsModalVisible(false)}>
          <Pressable style={resDialog.card} onPress={e => e.stopPropagation()}>
            {/* Dialog header */}
            <View style={resDialog.header}>
              <View style={resDialog.headerLeft}>
                <Feather name="calendar" size={18} color={PRIMARY} />
                <Text style={resDialog.title}>예약 내역</Text>
              </View>
              <Pressable onPress={() => setReservationsModalVisible(false)} style={resDialog.closeBtn} hitSlop={8}>
                <Feather name="x" size={20} color="#888" />
              </Pressable>
            </View>

            {/* Content */}
            {reservationsLoading ? (
              <View style={resDialog.emptyBox}>
                <ActivityIndicator size="small" color={PRIMARY} />
              </View>
            ) : reservationsList.length === 0 ? (
              <View style={resDialog.emptyBox}>
                <Feather name="inbox" size={36} color="#D0D3D8" />
                <Text style={resDialog.emptyText}>예약 내역이 없습니다</Text>
              </View>
            ) : (
              <ScrollView style={resDialog.list} showsVerticalScrollIndicator={false}>
                {reservationsList.map((rsv, idx) => {
                  const statusLabel = rsv.status === "CONFIRMED" ? "확정" : rsv.status === "COMPLETED" ? "완료" : rsv.status === "CANCELLED" ? "취소됨" : rsv.status === "PENDING" ? "대기중" : rsv.status;
                  const statusColor = rsv.status === "CONFIRMED" ? PRIMARY : rsv.status === "COMPLETED" ? "#2563EB" : rsv.status === "CANCELLED" ? "#888" : "#E87C1E";
                  const scheduledText = rsv.scheduledAt ? (() => {
                    const d = new Date(rsv.scheduledAt);
                    const yy = String(d.getFullYear()).slice(2);
                    const mm = String(d.getMonth() + 1).padStart(2, "0");
                    const dd = String(d.getDate()).padStart(2, "0");
                    const h = d.getHours();
                    const m = String(d.getMinutes()).padStart(2, "0");
                    const ampm = h < 12 ? "오전" : "오후";
                    const h12 = h % 12 || 12;
                    return `${yy}.${mm}.${dd} ${ampm} ${h12}:${m}`;
                  })() : "날짜 미정";
                  return (
                    <Pressable
                      key={rsv.id}
                      style={[resDialog.row, idx < reservationsList.length - 1 && resDialog.rowBorder]}
                      onPress={() => { setReservationsModalVisible(false); router.push(`/reservation/${rsv.id}` as never); }}
                    >
                      {/* Left: service info */}
                      <View style={resDialog.rowLeft}>
                        <Text style={resDialog.rowTitle} numberOfLines={1}>{rsv.serviceTitle || "서비스"}</Text>
                        <View style={resDialog.rowMeta}>
                          <Feather name="clock" size={12} color="#AAA" />
                          <Text style={resDialog.rowDate}>{scheduledText}</Text>
                        </View>
                      </View>

                      {/* Right: price + status + arrow */}
                      <View style={resDialog.rowRight}>
                        {rsv.totalPrice != null && (
                          <Text style={resDialog.rowPrice}>{rsv.totalPrice.toLocaleString("ko-KR")}원</Text>
                        )}
                        <View style={[resDialog.statusPill, { backgroundColor: statusColor + "18" }]}>
                          <Text style={[resDialog.statusTxt, { color: statusColor }]}>{statusLabel}</Text>
                        </View>
                        <Feather name="chevron-right" size={15} color="#CCC" />
                      </View>
                    </Pressable>
                  );
                })}
              </ScrollView>
            )}
          </Pressable>
        </Pressable>
      </Modal>

      {/* Quote sheet modal */}
      <Modal visible={quoteSheetVisible} transparent animationType="slide" onRequestClose={() => setQuoteSheetVisible(false)}>
        <Pressable style={eStyles.modalOverlay} onPress={() => setQuoteSheetVisible(false)}>
          <Pressable style={eStyles.modalSheet} onPress={e => e.stopPropagation()}>
            <View style={eStyles.quoteSheetHeader}>
              <View style={eStyles.quoteSheetTitleRow}>
                <Feather name="file-text" size={18} color="#7C3AED" />
                <Text style={eStyles.quoteSheetTitle}>견적서 작성</Text>
              </View>
              <Pressable onPress={() => setQuoteSheetVisible(false)} hitSlop={12}>
                <Feather name="x" size={20} color="#888" />
              </Pressable>
            </View>
            {quotePrefillMeta && (
              <View style={eStyles.quoteContextBox}>
                <Text style={eStyles.quoteContextService} numberOfLines={1}>{quotePrefillMeta.serviceTitle}</Text>
                <Text style={eStyles.quoteContextSub}>
                  {quotePrefillMeta.priceType === "QUOTE" ? "전문가 견적 후 확정" : `${quotePrefillMeta.priceMin.toLocaleString("ko-KR")}원~`}
                </Text>
              </View>
            )}
            <View style={eStyles.quoteFieldRow}>
              <Text style={eStyles.quoteFieldLabel}>견적 금액</Text>
              <View style={eStyles.quoteAmountRow}>
                <Text style={eStyles.quoteWonPrefix}>₩</Text>
                <TextInput
                  style={eStyles.quoteAmountInput}
                  placeholder="금액 입력"
                  placeholderTextColor="#BBB"
                  keyboardType="numeric"
                  value={quoteAmountStr}
                  onChangeText={v => setQuoteAmountStr(v.replace(/[^0-9]/g, ""))}
                />
                {quoteAmountStr.length > 0 && (
                  <Text style={eStyles.quoteParsedAmount}>
                    {parseInt(quoteAmountStr, 10).toLocaleString("ko-KR")}원
                  </Text>
                )}
              </View>
            </View>
            <View style={eStyles.quoteFieldRow}>
              <Text style={eStyles.quoteFieldLabel}>예상 소요기간 <Text style={eStyles.quoteOptional}>(선택)</Text></Text>
              <TextInput
                style={eStyles.modalInput}
                placeholder="예: 3일, 1주일"
                placeholderTextColor="#BBB"
                value={quotePeriod}
                onChangeText={setQuotePeriod}
              />
            </View>
            <View style={eStyles.quoteFieldRow}>
              <Text style={eStyles.quoteFieldLabel}>메모 <Text style={eStyles.quoteOptional}>(선택)</Text></Text>
              <TextInput
                style={[eStyles.modalInput, { height: 72 }]}
                placeholder="수선 내용, 소재, 주의사항 등"
                placeholderTextColor="#BBB"
                multiline
                value={quoteDesc}
                onChangeText={setQuoteDesc}
              />
            </View>
            <Pressable
              style={[eStyles.modalSubmitBtn, (!quoteAmountStr || quoteSubmitting) && eStyles.modalSubmitBtnDisabled]}
              onPress={submitQuote}
              disabled={!quoteAmountStr || quoteSubmitting}
            >
              {quoteSubmitting
                ? <ActivityIndicator color="#fff" />
                : (
                  <View style={{ flexDirection: "row", alignItems: "center", gap: 6 }}>
                    <Feather name="send" size={15} color="#fff" />
                    <Text style={eStyles.modalSubmitTxt}>견적서 보내기</Text>
                  </View>
                )}
            </Pressable>
          </Pressable>
        </Pressable>
      </Modal>

      {/* Counter offer modal */}
      <Modal visible={counterModalVisible} transparent animationType="slide" onRequestClose={() => setCounterModalVisible(false)}>
        <KeyboardAvoidingView
          behavior={Platform.OS === "ios" ? "padding" : undefined}
          style={{ flex: 1 }}
        >
        <Pressable style={eStyles.modalOverlay} onPress={() => setCounterModalVisible(false)}>
          <Pressable style={[eStyles.modalSheet, { maxHeight: 360 }]} onPress={e => e.stopPropagation()}>
            <View style={eStyles.resModalHeader}>
              <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
                <Feather name="refresh-cw" size={18} color="#2563EB" />
                <Text style={[eStyles.quoteSheetTitle, { color: "#2563EB" }]}>역제안 금액 입력</Text>
              </View>
              <Pressable onPress={() => setCounterModalVisible(false)} hitSlop={12}>
                <Feather name="x" size={20} color="#888" />
              </Pressable>
            </View>
            <View style={eStyles.quoteFieldRow}>
              <Text style={eStyles.quoteFieldLabel}>제안 금액</Text>
              <View style={eStyles.quoteAmountRow}>
                <Text style={eStyles.quoteWonPrefix}>₩</Text>
                <TextInput
                  style={eStyles.quoteAmountInput}
                  placeholder="금액 입력"
                  placeholderTextColor="#BBB"
                  keyboardType="numeric"
                  value={counterAmountStr}
                  onChangeText={v => setCounterAmountStr(v.replace(/[^0-9]/g, ""))}
                  autoFocus
                />
                {counterAmountStr.length > 0 && (
                  <Text style={eStyles.quoteParsedAmount}>
                    {parseInt(counterAmountStr, 10).toLocaleString("ko-KR")}원
                  </Text>
                )}
              </View>
            </View>
            <Pressable
              style={[eStyles.modalSubmitBtn, { backgroundColor: "#2563EB" }, (!counterAmountStr || offerActionLoading) && eStyles.modalSubmitBtnDisabled]}
              onPress={submitCounterOffer}
              disabled={!counterAmountStr || offerActionLoading}
            >
              {offerActionLoading
                ? <ActivityIndicator color="#fff" />
                : (
                  <View style={{ flexDirection: "row", alignItems: "center", gap: 6 }}>
                    <Feather name="send" size={15} color="#fff" />
                    <Text style={eStyles.modalSubmitTxt}>역제안 전송</Text>
                  </View>
                )}
            </Pressable>
          </Pressable>
        </Pressable>
        </KeyboardAvoidingView>
      </Modal>

      {lightboxUrl && (
        <Modal visible transparent animationType="fade" onRequestClose={() => setLightboxUrl(null)}>
          <Pressable style={qrStyles.lightboxOverlay} onPress={() => setLightboxUrl(null)}>
            <Pressable style={qrStyles.lightboxCloseBtn} onPress={() => setLightboxUrl(null)}>
              <Text style={qrStyles.lightboxCloseText}>✕</Text>
            </Pressable>
            <Image source={{ uri: lightboxUrl }} style={qrStyles.lightboxImage} resizeMode="contain" />
          </Pressable>
        </Modal>
      )}
    </View>
  );
}

/* ── Styles ── */

const eStyles = StyleSheet.create({
  root: { flex: 1, flexDirection: "column" },
  emptyState: { flex: 1, alignItems: "center", justifyContent: "center", gap: 8 },
  emptyTitle: { fontSize: 16, fontWeight: "600", color: "#C0C2C6" },
  emptySub: { fontSize: 13, color: "#D0D3D8", textAlign: "center", lineHeight: 20 },

  chatHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 12,
    paddingHorizontal: 20,
    paddingVertical: 16,
    borderBottomWidth: 1,
    borderBottomColor: "#F0F2F5",
  },
  chatHeaderLeft: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    flex: 1,
    minWidth: 0,
  },
  chatHeaderAvatar: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: "#F0F0F0",
    overflow: "hidden",
    alignItems: "center",
    justifyContent: "center",
    flexShrink: 0,
  },
  chatHeaderAvatarImg: { width: 44, height: 44 },
  chatTitle: { fontSize: 15, fontWeight: "700", color: "#131415", flex: 1 },
  reservationBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    backgroundColor: "#E8F7EE",
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 6,
    flexShrink: 0,
  },
  reservationBtnText: { fontSize: 13, fontWeight: "700", color: PRIMARY },
  countBadge: {
    backgroundColor: PRIMARY,
    borderRadius: 10,
    minWidth: 18,
    height: 18,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 4,
  },
  countBadgeText: { fontSize: 11, fontWeight: "700", color: "#fff" },

  chatCard: {
    flex: 1,
    backgroundColor: "#fff",
    borderRadius: 20,
    borderWidth: 1,
    borderColor: "#E5E8EE",
    overflow: "hidden",
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.05,
    shadowRadius: 10,
  },
  center: { flex: 1, alignItems: "center", justifyContent: "center" },

  inputBar: {
    flexDirection: "row",
    alignItems: "flex-end",
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderTopWidth: 1,
    borderTopColor: "#F0F0F0",
    gap: 8,
    backgroundColor: "#fff",
  },
  textInput: {
    flex: 1,
    maxHeight: 100,
    borderRadius: 12,
    backgroundColor: "#F5F6F8",
    paddingHorizontal: 16,
    paddingVertical: 10,
    fontSize: 15,
    color: "#111",
    lineHeight: 22,
  },
  inputIconBtn: { padding: 6 },
  inputIcon: { width: hs(22), height: vs(22) },
  sendIcon: { width: hs(22), height: vs(22) },
  sendBtn: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: PRIMARY,
    alignItems: "center",
    justifyContent: "center",
    flexShrink: 0,
  },
  sendBtnDisabled: { backgroundColor: "#E4E6EA" },

  /* Date separator */
  dateSep: { flexDirection: "row", alignItems: "center", marginVertical: vs(14), gap: hs(8) },
  dateSepLine: { flex: 1, height: StyleSheet.hairlineWidth, backgroundColor: "#E0E0E0" },
  dateSepPill: { backgroundColor: "#F0F2F5", borderRadius: hs(12), paddingHorizontal: hs(12), paddingVertical: vs(4) },
  dateSepText: { fontSize: ms(12), color: "#999" },

  /* Message rows */
  rowRight: { flexDirection: "row", alignItems: "flex-end", justifyContent: "flex-end", marginVertical: vs(3), gap: hs(6) },
  rowLeft: { flexDirection: "row", alignItems: "flex-end", marginVertical: vs(3), gap: hs(8) },
  msgAvatar: { width: hs(32), height: hs(32), borderRadius: hs(16), overflow: "hidden", backgroundColor: "#F0F0F0", flexShrink: 0 },
  msgAvatarImg: { width: hs(32), height: hs(32) },
  leftBubbleCol: { gap: vs(3), maxWidth: "70%" as any },
  bubbleMine: { backgroundColor: PRIMARY, borderRadius: hs(14), borderBottomRightRadius: hs(4), paddingHorizontal: hs(14), paddingVertical: vs(10), maxWidth: "70%" as any },
  bubbleMineText: { fontSize: ms(15), color: "#fff", lineHeight: ms(22) },
  bubbleTheirs: { backgroundColor: "#F0F1F3", borderRadius: hs(14), borderBottomLeftRadius: hs(4), paddingHorizontal: hs(14), paddingVertical: vs(10) },
  bubbleTheirsText: { fontSize: ms(15), color: "#111", lineHeight: ms(22) },
  timeText: { fontSize: ms(11), color: "#C0C2C6" },
  unreadCount: { fontSize: ms(11), color: "#F5C518", fontWeight: "700", lineHeight: ms(14) },
  timeTextLeft: { fontSize: ms(11), color: "#C0C2C6", marginLeft: hs(2) },
  chatImage: { width: hs(180), height: vs(180), borderRadius: hs(10), backgroundColor: "#E4E6EA" },
  chatImagePressable: { cursor: "pointer" as any },

  /* System bubble */
  systemRow: { flexDirection: "row", alignItems: "flex-start", marginVertical: vs(6), gap: hs(8) },
  systemIcon: { width: hs(28), height: hs(28), borderRadius: hs(14), backgroundColor: "#F0F2F5", alignItems: "center", justifyContent: "center", flexShrink: 0 },
  systemIconImg: { width: hs(14), height: hs(14) },
  systemBodyWrap: { flex: 1, gap: vs(3) },
  systemBody: { backgroundColor: "#F5F6F8", borderRadius: hs(10), borderBottomLeftRadius: hs(3), paddingHorizontal: hs(12), paddingVertical: vs(10), gap: vs(8) },
  systemText: { fontSize: ms(13), color: "#555", lineHeight: ms(19) },
  systemBtn: { backgroundColor: "#E8F7EE", borderRadius: hs(8), paddingHorizontal: hs(12), paddingVertical: vs(7), alignSelf: "flex-start" },
  systemBtnText: { fontSize: ms(12), fontWeight: "700", color: PRIMARY },
  timeTextSystem: { fontSize: ms(11), color: "#C0C2C6", marginLeft: hs(2) },

  /* Step toggle */
  stepToggleBtn: { alignSelf: "center", marginTop: vs(4), paddingVertical: vs(4), paddingHorizontal: hs(12) },
  stepToggleTxt: { fontSize: ms(12), color: "#999" },
  stepHistoryList: { marginLeft: hs(36), marginTop: vs(2), gap: vs(2) },
  stepHistoryItem: { fontSize: ms(11), color: "#AAA" },

  /* Modals */
  modalOverlay: { flex: 1, backgroundColor: "rgba(0,0,0,0.45)", justifyContent: "flex-end" },
  resModalSheet: {
    backgroundColor: "#fff",
    borderTopLeftRadius: hs(20),
    borderTopRightRadius: hs(20),
    paddingTop: vs(10),
    paddingHorizontal: hs(20),
    paddingBottom: vs(32),
    marginTop: "auto",
  },
  resModalHandle: { width: hs(40), height: vs(4), borderRadius: hs(2), backgroundColor: "#DDD", alignSelf: "center", marginBottom: vs(14) },
  resModalHeader: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", marginBottom: vs(16) },
  resModalTitle: { fontSize: ms(17), fontWeight: "700", color: "#111" },
  resModalClose: { padding: hs(4) },
  resModalEmpty: { textAlign: "center", color: "#888", paddingVertical: vs(32), fontSize: ms(14) },
  resItem: { flexDirection: "row", alignItems: "flex-start", justifyContent: "space-between", paddingVertical: vs(14), gap: hs(12) },
  resItemBorder: { borderBottomWidth: 1, borderBottomColor: "#F0F1F3" },
  resItemLeft: { flex: 1, gap: vs(3) },
  resItemRight: { alignItems: "flex-end", gap: vs(2) },
  resItemTitle: { fontSize: ms(15), fontWeight: "700", color: "#111" },
  resItemDate: { fontSize: ms(13), color: "#888" },
  resItemPrice: { fontSize: ms(13), fontWeight: "600", color: "#555" },
  resStatusBadge: { borderRadius: hs(8), paddingHorizontal: hs(8), paddingVertical: vs(3) },
  resStatusText: { fontSize: ms(12), fontWeight: "700" },
  modalSheet: {
    backgroundColor: "#fff",
    borderTopLeftRadius: hs(20),
    borderTopRightRadius: hs(20),
    paddingTop: vs(20),
    paddingHorizontal: hs(20),
    paddingBottom: vs(32),
    gap: vs(16),
  },
  quoteSheetHeader: { flexDirection: "row", alignItems: "center", justifyContent: "space-between" },
  quoteSheetTitleRow: { flexDirection: "row", alignItems: "center", gap: hs(8) },
  quoteSheetTitle: { fontSize: ms(18), fontWeight: "700", color: "#7C3AED" },
  quoteContextBox: {
    backgroundColor: "#F5F0FF",
    borderRadius: hs(12),
    padding: hs(14),
    borderWidth: 1,
    borderColor: "#DDD5FF",
    gap: vs(4),
  },
  quoteContextService: { fontSize: ms(15), fontWeight: "700", color: "#1A1A1A" },
  quoteContextSub: { fontSize: ms(12), color: "#7C3AED" },
  quoteFieldRow: { gap: vs(8) },
  quoteFieldLabel: { fontSize: ms(13), fontWeight: "600", color: "#444" },
  quoteOptional: { fontSize: ms(12), color: "#AAA", fontWeight: "400" },
  quoteAmountRow: { flexDirection: "row", alignItems: "center", borderWidth: 1.5, borderColor: "#E0E0E0", borderRadius: hs(10), paddingHorizontal: hs(12), gap: hs(4) },
  quoteWonPrefix: { fontSize: ms(18), fontWeight: "700", color: "#111" },
  quoteAmountInput: { flex: 1, fontSize: ms(20), fontWeight: "700", color: "#111", paddingVertical: vs(10) },
  quoteParsedAmount: { fontSize: ms(13), color: "#888" },
  modalInput: {
    borderWidth: 1.5,
    borderColor: "#E0E0E0",
    borderRadius: hs(10),
    paddingHorizontal: hs(14),
    paddingVertical: vs(10),
    fontSize: ms(14),
    color: "#111",
  },
  modalSubmitBtn: { backgroundColor: PRIMARY, borderRadius: hs(12), paddingVertical: vs(14), alignItems: "center", justifyContent: "center" },
  modalSubmitBtnDisabled: { opacity: 0.45 },
  modalSubmitTxt: { fontSize: ms(15), fontWeight: "700", color: "#fff" },
});

const qrStyles = StyleSheet.create({
  card: {
    marginVertical: vs(8),
    marginHorizontal: hs(4),
    backgroundColor: "#fff",
    borderRadius: hs(16),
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
    paddingHorizontal: hs(14),
    paddingVertical: vs(10),
    borderBottomWidth: 1,
    borderBottomColor: "#E4D9FF",
  },
  cardHeaderLeft: { flexDirection: "row", alignItems: "center", gap: hs(6) },
  cardHeaderLabel: { fontSize: ms(12), fontWeight: "700", color: "#7C3AED" },
  categoryPill: { backgroundColor: "#EDE9FE", borderRadius: hs(10), paddingHorizontal: hs(8), paddingVertical: vs(3) },
  categoryPillTxt: { fontSize: ms(11), fontWeight: "700", color: "#7C3AED" },
  cardBody: { padding: hs(16), gap: vs(12) },
  serviceRow: { flexDirection: "row", gap: hs(12), alignItems: "flex-start" },
  serviceThumb: { width: hs(56), height: hs(56), borderRadius: hs(10), backgroundColor: "#E4E6EA", flexShrink: 0 },
  serviceInfo: { flex: 1, gap: vs(4) },
  serviceTitle: { fontSize: ms(15), fontWeight: "700", color: "#1A1A1A", lineHeight: ms(20) },
  servicePrice: { fontSize: ms(12), color: "#7C3AED", fontWeight: "600" },
  divider: { height: 1, backgroundColor: "#F0F1F3" },
  descBox: { flexDirection: "row", alignItems: "flex-start", gap: hs(8) },
  descTxt: { flex: 1, fontSize: ms(14), color: "#333", lineHeight: ms(20) },
  photoCountRow: { flexDirection: "row", alignItems: "center", gap: hs(6), backgroundColor: "#F8F9FA", borderRadius: hs(8), paddingHorizontal: hs(10), paddingVertical: vs(7) },
  photoTxt: { fontSize: ms(12), color: "#888" },
  photoScroll: { marginHorizontal: -hs(4) },
  photoThumbRow: { flexDirection: "row", gap: hs(8), paddingHorizontal: hs(4), paddingVertical: vs(2) },
  photoThumb: { width: hs(80), height: hs(80), borderRadius: hs(10), backgroundColor: "#E4E6EA" },
  lightboxOverlay: { flex: 1, backgroundColor: "rgba(0,0,0,0.92)", alignItems: "center", justifyContent: "center" },
  lightboxImage: { width: "100%", height: "85%" },
  lightboxCloseBtn: { position: "absolute", top: 20, right: 20, zIndex: 10, width: 36, height: 36, borderRadius: 18, backgroundColor: "rgba(255,255,255,0.18)", alignItems: "center", justifyContent: "center" },
  lightboxCloseText: { color: "#fff", fontSize: 18, fontWeight: "700", lineHeight: 20 },
  writeOfferBtn: { flexDirection: "row", alignItems: "center", justifyContent: "center", gap: hs(6), backgroundColor: "#7C3AED", borderRadius: hs(10), paddingVertical: vs(11), marginTop: vs(4) },
  writeOfferBtnTxt: { fontSize: ms(14), fontWeight: "700", color: "#fff" },
  sentOfferRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    backgroundColor: "#F0FDF4",
    borderRadius: hs(10),
    borderWidth: 1,
    borderColor: "#BBF7D0",
    paddingHorizontal: hs(14),
    paddingVertical: vs(10),
    marginTop: vs(4),
  },
  sentOfferLeft: { flexDirection: "row", alignItems: "center", gap: hs(6) },
  sentOfferTxt: { fontSize: ms(13), fontWeight: "700", color: "#2DB25E" },
  detailBtn: { flexDirection: "row", alignItems: "center", gap: hs(3) },
  detailBtnTxt: { fontSize: ms(13), fontWeight: "600", color: "#7C3AED" },
  counterActionRow: { marginTop: vs(8), backgroundColor: "#EFF6FF", borderRadius: hs(10), borderWidth: 1, borderColor: "#BFDBFE", padding: hs(12), gap: vs(10) },
  counterAmountBox: { gap: vs(2) },
  counterAmountLabel: { fontSize: ms(11), color: "#6B7280", fontWeight: "500" },
  counterAmountValue: { fontSize: ms(16), fontWeight: "700", color: "#1D4ED8" },
  counterRoundTxt: { fontSize: ms(11), color: "#9CA3AF" },
  counterBtnRow: { flexDirection: "row", gap: hs(8) },
  acceptOfferBtn: { flex: 1, flexDirection: "row", alignItems: "center", justifyContent: "center", gap: hs(5), backgroundColor: "#16A34A", borderRadius: hs(8), paddingVertical: vs(9) },
  acceptOfferBtnTxt: { color: "#fff", fontSize: ms(13), fontWeight: "700" },
  counterOfferBtn: { flex: 1, flexDirection: "row", alignItems: "center", justifyContent: "center", gap: hs(5), backgroundColor: "#EFF6FF", borderRadius: hs(8), paddingVertical: vs(9), borderWidth: 1.5, borderColor: "#2563EB" },
  counterOfferBtnTxt: { color: "#2563EB", fontSize: ms(13), fontWeight: "700" },
  offerDetailOverlay: { flex: 1, backgroundColor: "rgba(0,0,0,0.45)", justifyContent: "flex-end" },
  offerDetailSheet: { backgroundColor: "#fff", borderTopLeftRadius: hs(20), borderTopRightRadius: hs(20), paddingBottom: vs(32) },
  offerDetailHeader: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", paddingHorizontal: hs(20), paddingVertical: vs(16), borderBottomWidth: 1, borderBottomColor: "#F0F1F3" },
  offerDetailTitle: { fontSize: ms(16), fontWeight: "700", color: "#1A1A1A" },
  offerDetailBody: { paddingHorizontal: hs(20), paddingTop: vs(12), gap: vs(14) },
  offerDetailRow: { flexDirection: "row", alignItems: "center", justifyContent: "space-between" },
  offerDetailLabel: { fontSize: ms(13), color: "#888", fontWeight: "500" },
  offerDetailValue: { fontSize: ms(14), color: "#1A1A1A", fontWeight: "600" },
  offerStatusPill: { borderRadius: hs(8), paddingHorizontal: hs(10), paddingVertical: vs(3) },
  offerStatusTxt: { fontSize: ms(12), fontWeight: "700" },
  cardFooter: { paddingHorizontal: hs(16), paddingBottom: vs(10), alignItems: "flex-end" },
  time: { fontSize: ms(10), color: "#BBB" },
});

const quoteCardStyles = StyleSheet.create({
  wrap: { alignItems: "flex-end", marginVertical: vs(4) },
  card: {
    backgroundColor: "#F5F0FF",
    borderRadius: hs(14),
    borderBottomRightRadius: hs(4),
    borderWidth: 1,
    borderColor: "#DDD5FF",
    paddingHorizontal: hs(14),
    paddingVertical: vs(12),
    maxWidth: hs(240),
    gap: vs(6),
  },
  header: { flexDirection: "row", alignItems: "center", gap: hs(5) },
  headerLabel: { fontSize: ms(11), fontWeight: "700", color: "#7C3AED", flex: 1 },
  acceptedPill: { backgroundColor: "#2DB25E", borderRadius: hs(8), paddingHorizontal: hs(6), paddingVertical: vs(1) },
  acceptedPillTxt: { fontSize: ms(9), fontWeight: "700", color: "#fff" },
  amount: { fontSize: ms(20), fontWeight: "800", color: "#1A1A1A" },
  desc: { fontSize: ms(12), color: "#666", lineHeight: ms(17) },
  time: { fontSize: ms(10), color: "#AAA", alignSelf: "flex-end" },
});

/* ── Reservation dialog (desktop) ── */
const resDialog = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: "rgba(0,0,0,0.35)",
    alignItems: "center",
    justifyContent: "center",
  },
  card: {
    backgroundColor: "#fff",
    borderRadius: 16,
    width: 520,
    maxWidth: "90%" as any,
    maxHeight: 560,
    overflow: "hidden",
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.12,
    shadowRadius: 24,
    elevation: 12,
  },
  header: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 24,
    paddingVertical: 18,
    borderBottomWidth: 1,
    borderBottomColor: "#F0F2F5",
  },
  headerLeft: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
  },
  title: {
    fontSize: 16,
    fontWeight: "700",
    color: "#131415",
  },
  closeBtn: {
    width: 32,
    height: 32,
    borderRadius: 8,
    backgroundColor: "#F5F6F8",
    alignItems: "center",
    justifyContent: "center",
  },
  emptyBox: {
    alignItems: "center",
    justifyContent: "center",
    paddingVertical: 52,
    gap: 12,
  },
  emptyText: {
    fontSize: 14,
    color: "#B0B3BA",
    fontWeight: "500",
  },
  list: {
    maxHeight: 460,
  },
  row: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 24,
    paddingVertical: 16,
    gap: 16,
  },
  rowBorder: {
    borderBottomWidth: 1,
    borderBottomColor: "#F5F6F8",
  },
  rowLeft: {
    flex: 1,
    gap: 5,
    minWidth: 0,
  },
  rowTitle: {
    fontSize: 14,
    fontWeight: "700",
    color: "#131415",
  },
  rowMeta: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
  },
  rowDate: {
    fontSize: 12,
    color: "#AAA",
  },
  rowRight: {
    alignItems: "flex-end",
    gap: 6,
    flexShrink: 0,
  },
  rowPrice: {
    fontSize: 13,
    fontWeight: "700",
    color: "#333",
  },
  statusPill: {
    borderRadius: 8,
    paddingHorizontal: 10,
    paddingVertical: 3,
  },
  statusTxt: {
    fontSize: 12,
    fontWeight: "700",
  },
});
