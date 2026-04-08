import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  ActivityIndicator,
  Image,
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

function SystemMessage({ msg }: { msg: Message }) {
  const meta = msg.metadata as { reservationId?: number; actionLabel?: string } | null;
  const reservationId = meta?.reservationId;
  const actionLabel = meta?.actionLabel ?? "예약 상세보기";
  return (
    <View style={st.sysWrap}>
      <View style={st.sysInner}>
        <Feather name="info" size={13} color={PRIMARY} />
        <Text style={st.sysTxt}>{msg.content}</Text>
      </View>
      {reservationId && (
        <Pressable style={st.sysBtn} onPress={() => router.push(`/reservation/${reservationId}`)}>
          <Text style={st.sysBtnTxt}>{actionLabel} →</Text>
        </Pressable>
      )}
    </View>
  );
}

function QuoteRequestCard({
  msg, latestOffer, isActionable, offerActionLoading, onAccept, onReject, onCounter,
}: {
  msg: Message;
  latestOffer?: Message | null;
  isActionable?: boolean;
  offerActionLoading?: boolean;
  onAccept?: () => void;
  onReject?: () => void;
  onCounter?: () => void;
}) {
  const meta = msg.metadata as QuoteRequestMeta | null;
  const [lightboxUrl, setLightboxUrl] = React.useState<string | null>(null);
  const [showOfferDetail, setShowOfferDetail] = React.useState(false);

  const CATEGORY_LABELS: Record<string, string> = {
    clothing: "의류", shoes: "신발", bag: "가방", accessory: "악세서리", etc: "기타",
  };
  const categoryLabel = meta?.category ? (CATEGORY_LABELS[meta.category] ?? meta.category) : null;
  const hasPhotos = meta?.photoUrls && meta.photoUrls.length > 0;

  const offerMeta = latestOffer ? (latestOffer.metadata as OfferMeta | null) : null;
  const canCounter = offerMeta ? offerMeta.currentRound < offerMeta.maxRounds : false;
  const displayAmount = offerMeta
    ? (offerMeta.proposedBy === "USER" && offerMeta.userAmount ? offerMeta.userAmount : offerMeta.expertAmount)
    : 0;

  let statusBadge: { label: string; color: string; bg: string } | null = null;
  if (meta?.cancelled) {
    statusBadge = { label: "견적요청취소", color: "#999", bg: "#F0F0F0" };
  } else if (offerMeta) {
    if (offerMeta.status === "ACCEPTED") statusBadge = { label: "견적 확정", color: "#059669", bg: "#D1FAE5" };
    else if (offerMeta.status === "REJECTED" || offerMeta.status === "EXPIRED") statusBadge = { label: "견적 거절", color: "#DC2626", bg: "#FEE2E2" };
    else if (offerMeta.proposedBy === "USER" && offerMeta.status === "PENDING") statusBadge = { label: "역제안 전달됨", color: "#D97706", bg: "#FEF3C7" };
    else statusBadge = { label: "견적 도착", color: "#059669", bg: "#D1FAE5" };
  }

  return (
    <View style={[qr.card, meta?.cancelled && qr.cardCancelled]}>
      <View style={[qr.cardHeader, meta?.cancelled && qr.cardHeaderCancelledBg]}>
        <View style={qr.cardHeaderLeft}>
          <Feather name="clipboard" size={13} color={meta?.cancelled ? "#999" : "#7C3AED"} />
          <Text style={[qr.cardHeaderLabel, meta?.cancelled && qr.cardHeaderLabelCancelled]}>견적 요청</Text>
        </View>
        {statusBadge ? (
          <View style={[qr.categoryPill, { backgroundColor: statusBadge.bg }]}>
            <Text style={[qr.categoryPillTxt, { color: statusBadge.color }]}>{statusBadge.label}</Text>
          </View>
        ) : categoryLabel ? (
          <View style={qr.categoryPill}><Text style={qr.categoryPillTxt}>{categoryLabel}</Text></View>
        ) : null}
      </View>

      <View style={[qr.cardBody, meta?.cancelled && { opacity: 0.45 }]}>
        {meta?.serviceImageUrl ? (
          <View style={qr.serviceRow}>
            <Image source={{ uri: meta.serviceImageUrl }} style={qr.serviceThumb} resizeMode="cover" />
            <View style={qr.serviceInfo}>
              <Text style={qr.serviceTitle} numberOfLines={2}>{meta.serviceTitle}</Text>
              <Text style={qr.servicePrice}>
                {meta.priceType === "QUOTE" ? "전문가 견적 후 확정"
                  : meta.priceMin === meta.priceMax ? `${meta.priceMin.toLocaleString("ko-KR")}원`
                  : `${meta.priceMin.toLocaleString("ko-KR")}원~`}
              </Text>
            </View>
          </View>
        ) : (
          <View style={{ gap: 4 }}>
            <Text style={qr.serviceTitle}>{meta?.serviceTitle ?? "서비스"}</Text>
            <Text style={qr.servicePrice}>
              {meta?.priceType === "QUOTE" ? "전문가 견적 후 확정"
                : meta && meta.priceMin === meta.priceMax ? `${meta.priceMin.toLocaleString("ko-KR")}원`
                : meta ? `${meta.priceMin.toLocaleString("ko-KR")}원~` : ""}
            </Text>
          </View>
        )}
        <View style={qr.divider} />
        <View style={qr.descBox}>
          <Feather name="message-square" size={13} color="#7C3AED" style={{ marginTop: 1 }} />
          <Text style={qr.descTxt}>{msg.content}</Text>
        </View>
        {hasPhotos ? (
          <ScrollView horizontal showsHorizontalScrollIndicator={false} style={qr.photoScroll}>
            <View style={qr.photoThumbRow}>
              {(meta!.photoUrls ?? []).map((url, i) => (
                <Pressable key={i} onPress={() => setLightboxUrl(getPhotoUrl(url))}>
                  <Image source={{ uri: getPhotoUrl(url) }} style={qr.photoThumb} resizeMode="cover" />
                </Pressable>
              ))}
            </View>
          </ScrollView>
        ) : meta && meta.photoCount > 0 ? (
          <View style={qr.photoCountRow}>
            <Feather name="camera" size={13} color="#888" />
            <Text style={qr.photoTxt}>사진 {meta.photoCount}장 첨부됨</Text>
          </View>
        ) : null}
      </View>

      {isActionable && offerMeta && (
        <View style={qr.offerActionBox}>
          <View style={qr.offerAmountRow}>
            <View>
              <Text style={qr.offerAmountLabel}>전문가 제시 금액</Text>
              <Text style={qr.offerAmountValue}>{(offerMeta.expertAmount ?? 0).toLocaleString("ko-KR")}원</Text>
            </View>
            <View style={qr.offerRoundPill}>
              <Text style={qr.offerRoundTxt}>{offerMeta.currentRound - 1} / {offerMeta.maxRounds - 1} 라운드</Text>
            </View>
          </View>
          <View style={qr.offerInlineBtnRow}>
            <Pressable style={[qr.offerAcceptBtn, offerActionLoading && { opacity: 0.6 }]} onPress={onAccept} disabled={offerActionLoading}>
              {offerActionLoading ? <ActivityIndicator size="small" color="#fff" /> : <><Feather name="check" size={14} color="#fff" /><Text style={qr.offerAcceptBtnTxt}>승락</Text></>}
            </Pressable>
            {canCounter && (
              <Pressable style={[qr.offerCounterBtn, offerActionLoading && { opacity: 0.6 }]} onPress={onCounter} disabled={offerActionLoading}>
                <Feather name="refresh-cw" size={13} color="#2563EB" />
                <Text style={qr.offerCounterBtnTxt}>역제안</Text>
              </Pressable>
            )}
            <Pressable style={[qr.offerRejectBtn, offerActionLoading && { opacity: 0.6 }]} onPress={onReject} disabled={offerActionLoading}>
              <Feather name="x" size={14} color="#EF4444" />
              <Text style={qr.offerRejectBtnTxt}>거절</Text>
            </Pressable>
          </View>
        </View>
      )}

      <View style={qr.cardFooter}>
        {latestOffer && !meta?.cancelled && !isActionable ? (
          <Pressable style={qr.offerDetailBtn} onPress={() => setShowOfferDetail(true)}>
            <Text style={qr.offerDetailBtnTxt}>상세보기</Text>
            <Feather name="chevron-right" size={13} color="#7C3AED" />
          </Pressable>
        ) : (
          <Text style={qr.time}>{fmtTime(msg.createdAt)}</Text>
        )}
      </View>

      {lightboxUrl && (
        <Modal visible transparent animationType="fade" onRequestClose={() => setLightboxUrl(null)}>
          <Pressable style={qr.lightboxOverlay} onPress={() => setLightboxUrl(null)}>
            <Image source={{ uri: lightboxUrl }} style={qr.lightboxImage} resizeMode="contain" />
          </Pressable>
        </Modal>
      )}

      {latestOffer && offerMeta && (
        <Modal visible={showOfferDetail} transparent animationType="fade" onRequestClose={() => setShowOfferDetail(false)}>
          <Pressable style={qr.offerOverlay} onPress={() => setShowOfferDetail(false)}>
            <Pressable style={qr.offerSheet} onPress={e => e.stopPropagation()}>
              <View style={qr.offerSheetHeader}>
                <Text style={qr.offerSheetTitle}>견적 상세</Text>
                <Pressable onPress={() => setShowOfferDetail(false)}><Feather name="x" size={20} color="#666" /></Pressable>
              </View>
              <Text style={qr.offerSheetService}>{meta?.serviceTitle ?? "서비스"}</Text>
              <Text style={qr.offerSheetAmount}>{displayAmount.toLocaleString("ko-KR")}원</Text>
              {offerMeta.description ? <Text style={qr.offerSheetDesc}>{offerMeta.description}</Text> : null}
              <View style={qr.offerSheetMeta}>
                <Text style={qr.offerSheetMetaTxt}>협상 {offerMeta.currentRound - 1}/{offerMeta.maxRounds - 1}회차</Text>
                {statusBadge && (
                  <View style={[qr.categoryPill, { backgroundColor: statusBadge.bg }]}>
                    <Text style={[qr.categoryPillTxt, { color: statusBadge.color }]}>{statusBadge.label}</Text>
                  </View>
                )}
              </View>
            </Pressable>
          </Pressable>
        </Modal>
      )}
    </View>
  );
}

export function DesktopInlineChatPanel({ chatRoomId }: { chatRoomId: number }) {
  const { token } = useAuth();
  const { refresh: refreshNotif } = useNotification();
  const { removeItem } = useCart();

  const [room, setRoom] = useState<ChatRoom | null>(null);
  const [messages, setMessages] = useState<Message[]>([]);
  const [pendingReview, setPendingReview] = useState<{ reservationId: number } | null>(null);
  const [loading, setLoading] = useState(true);
  const [input, setInput] = useState("");
  const [sending, setSending] = useState(false);
  const [uploading, setUploading] = useState(false);

  const [counterModalVisible, setCounterModalVisible] = useState(false);
  const [counterAmountStr, setCounterAmountStr] = useState("");
  const [counterOfferId, setCounterOfferId] = useState<number | null>(null);
  const [counterExpertAmount, setCounterExpertAmount] = useState(0);
  const [offerActionLoading, setOfferActionLoading] = useState(false);
  const [expandedReservations, setExpandedReservations] = useState<Set<number>>(new Set());

  const scrollRef = useRef<ScrollView>(null);
  const pollRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const imageInputRef = useRef<HTMLInputElement | null>(null);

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
    if (!token) return;
    try {
      const data = await apiFetch<{ room: ChatRoom; messages: Message[]; pendingReview: { reservationId: number } | null }>(
        `/chat/rooms/${chatRoomId}/messages`,
      );
      setRoom(data.room);
      setMessages(data.messages || []);
      setPendingReview(data.pendingReview ?? null);
      if (!silent) setLoading(false);
    } catch {
      if (!silent) setLoading(false);
    }
  }, [chatRoomId, token]);

  useEffect(() => {
    setLoading(true);
    setMessages([]);
    setRoom(null);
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
    if (!token || !chatRoomId) return;
    apiFetch(`/chat/rooms/${chatRoomId}/read`, { method: "PATCH" })
      .then(() => refreshNotif())
      .catch(() => {});
  }, [chatRoomId, token]);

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
      await apiFetch(`/chat/rooms/${chatRoomId}/messages`, {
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
      await apiFetch(`/chat/rooms/${chatRoomId}/messages`, {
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
    if (Platform.OS === "web") imageInputRef.current?.click();
  };

  const handleOfferAccept = async (offerId: number) => {
    if (offerActionLoading) return;
    setOfferActionLoading(true);
    try {
      await apiFetch(`/chat/rooms/${chatRoomId}/offer/${offerId}/accept`, { method: "PATCH" });
      await fetchMessages(true);
    } catch (e) { console.error("견적 승락 실패", e); }
    finally { setOfferActionLoading(false); }
  };

  const handleOfferReject = async (offerId: number, serviceId?: number | null) => {
    if (offerActionLoading) return;
    setOfferActionLoading(true);
    try {
      await apiFetch(`/chat/rooms/${chatRoomId}/offer/${offerId}/reject`, { method: "PATCH" });
      if (serviceId != null) removeItem(serviceId);
      await fetchMessages(true);
    } catch (e) { console.error("견적 거절 실패", e); }
    finally { setOfferActionLoading(false); }
  };

  const openCounterModal = (offerId: number, expertAmount: number) => {
    setCounterOfferId(offerId);
    setCounterExpertAmount(expertAmount);
    setCounterAmountStr("");
    setCounterModalVisible(true);
  };

  const counterAmt = useMemo(() => parseInt(counterAmountStr.replace(/,/g, ""), 10), [counterAmountStr]);
  const isTooLow = useMemo(
    () => counterExpertAmount > 0 && !isNaN(counterAmt) && counterAmt > 0 && counterAmt < counterExpertAmount * 0.8,
    [counterAmt, counterExpertAmount]
  );

  const submitCounter = async () => {
    if (!counterOfferId || offerActionLoading) return;
    const amount = parseInt(counterAmountStr.replace(/,/g, ""), 10);
    if (!amount || amount <= 0) return;
    setOfferActionLoading(true);
    try {
      await apiFetch(`/chat/rooms/${chatRoomId}/offer/${counterOfferId}/counter`, {
        method: "PATCH",
        body: JSON.stringify({ amount }),
      });
      setCounterModalVisible(false);
      await fetchMessages(true);
      setTimeout(() => scrollRef.current?.scrollToEnd({ animated: true }), 100);
    } catch (e) { console.error("역제안 실패", e); }
    finally { setOfferActionLoading(false); }
  };

  return (
    <View style={{ flex: 1, backgroundColor: "#fff" }}>
      {/* HEADER */}
      <View style={st.header}>
        <Image
          source={room?.expertProfileImageUrl ? { uri: room.expertProfileImageUrl } : EXPERT_PLACEHOLDER}
          style={st.headerAvatar}
          resizeMode="cover"
        />
        <View style={{ flex: 1 }}>
          <Text style={st.headerName} numberOfLines={1}>{room?.expertName ?? "전문가"}</Text>
          {room?.shopName ? (
            <Pressable onPress={() => room.shopId && router.push(`/shop/${room.shopId}`)}>
              <Text style={st.headerShop} numberOfLines={1}>{room.shopName}</Text>
            </Pressable>
          ) : (
            <Text style={st.headerSub}>전문가</Text>
          )}
        </View>
        {room?.shopId && (
          <Pressable style={st.headerLinkBtn} onPress={() => router.push(`/shop/${room.shopId}`)}>
            <Text style={st.headerLinkTxt}>수선집 보기</Text>
            <Feather name="external-link" size={12} color={PRIMARY} />
          </Pressable>
        )}
      </View>

      {/* MESSAGES */}
      {loading ? (
        <View style={{ flex: 1, alignItems: "center", justifyContent: "center" }}>
          <ActivityIndicator color={PRIMARY} />
        </View>
      ) : (
        <ScrollView
          ref={scrollRef}
          style={{ flex: 1 }}
          showsVerticalScrollIndicator={false}
          contentContainerStyle={{ padding: 16, paddingTop: 12, gap: 2 }}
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

            if (isPriceOffer) return null;

            const stepMeta = msg.metadata as { repairStep?: string; reservationId?: number } | null;
            const isStepNotif = msg.msgType === "NOTIFICATION" && !!stepMeta?.repairStep && stepMeta?.reservationId != null;
            const isActiveStepNotif = isStepNotif && stepMsgGroups.activeIds.has(msg.id);
            const isCollapsedStepNotif = isStepNotif && !isActiveStepNotif;
            if (isCollapsedStepNotif) return null;

            const qrServiceId = isQuoteRequest ? (msg.metadata as QuoteRequestMeta | null)?.serviceId : undefined;
            const latestOfferMsg = isQuoteRequest
              ? (messages.filter(m =>
                  m.msgType === "PRICE_OFFER" &&
                  new Date(m.createdAt) > new Date(msg.createdAt) &&
                  (qrServiceId == null || (m.metadata as OfferMeta | null)?.serviceId === qrServiceId),
                ).pop() ?? null)
              : null;
            const isActionableOffer = latestOfferMsg
              ? ((latestOfferMsg.metadata as OfferMeta | null)?.proposedBy === "EXPERT" &&
                 (latestOfferMsg.metadata as OfferMeta | null)?.status === "PENDING")
              : false;
            const latestOfferMeta = latestOfferMsg ? (latestOfferMsg.metadata as OfferMeta | null) : null;

            return (
              <View key={msg.id}>
                {showDate && (
                  <View style={st.dateSep}>
                    <View style={st.dateSepLine} />
                    <View style={st.dateSepPill}>
                      <Text style={st.dateSepTxt}>{fmtDate(msg.createdAt)}</Text>
                    </View>
                    <View style={st.dateSepLine} />
                  </View>
                )}

                {isSystem ? (
                  <>
                    <SystemMessage msg={msg} />
                    {isActiveStepNotif && stepMeta?.reservationId != null && stepMsgGroups.collapsedById.has(stepMeta.reservationId) && (
                      <>
                        <Pressable
                          style={st.stepToggleBtn}
                          onPress={() => setExpandedReservations(prev => {
                            const next = new Set(prev);
                            if (next.has(stepMeta.reservationId!)) next.delete(stepMeta.reservationId!);
                            else next.add(stepMeta.reservationId!);
                            return next;
                          })}
                        >
                          <Text style={st.stepToggleTxt}>
                            {expandedReservations.has(stepMeta.reservationId)
                              ? `이전 알림 ${stepMsgGroups.collapsedById.get(stepMeta.reservationId)!.length}개 ▲`
                              : `이전 알림 ${stepMsgGroups.collapsedById.get(stepMeta.reservationId)!.length}개 ▼`}
                          </Text>
                        </Pressable>
                        {expandedReservations.has(stepMeta.reservationId) && (
                          <View style={st.stepHistoryList}>
                            {[...stepMsgGroups.collapsedById.get(stepMeta.reservationId)!].reverse().map(old => (
                              <Text key={old.id} style={st.stepHistoryItem}>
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
                    latestOffer={latestOfferMsg}
                    isActionable={isActionableOffer}
                    offerActionLoading={offerActionLoading}
                    onAccept={() => latestOfferMeta && handleOfferAccept(latestOfferMeta.offerId)}
                    onReject={() => latestOfferMeta && handleOfferReject(latestOfferMeta.offerId, latestOfferMeta.serviceId)}
                    onCounter={() => latestOfferMeta && openCounterModal(latestOfferMeta.offerId, latestOfferMeta.expertAmount)}
                  />
                ) : isMine ? (
                  <View style={st.rowRight}>
                    <Text style={st.msgTime}>{fmtTime(msg.createdAt)}</Text>
                    {msg.msgType === "IMAGE" ? (
                      <Image source={{ uri: getPhotoUrl(msg.content) }} style={st.chatImage} resizeMode="cover" />
                    ) : (
                      <View style={st.bubbleMine}>
                        <Text style={st.bubbleMineTxt}>{msg.content}</Text>
                      </View>
                    )}
                  </View>
                ) : isExpertMsg ? (
                  <View style={st.expertMsgGroup}>
                    {showExpertName && (
                      <Text style={st.expertNameLabel}>{room?.expertName ?? "전문가"}</Text>
                    )}
                    <View style={st.rowLeft}>
                      <Image
                        source={room?.expertProfileImageUrl ? { uri: room.expertProfileImageUrl } : EXPERT_PLACEHOLDER}
                        style={st.msgAvatarImg}
                        resizeMode="cover"
                      />
                      {msg.msgType === "IMAGE" ? (
                        <Image source={{ uri: getPhotoUrl(msg.content) }} style={st.chatImage} resizeMode="cover" />
                      ) : (
                        <View style={st.bubbleTheirs}>
                          <Text style={st.bubbleTheirsTxt}>{msg.content}</Text>
                        </View>
                      )}
                      <Text style={st.msgTime}>{fmtTime(msg.createdAt)}</Text>
                    </View>
                  </View>
                ) : null}
              </View>
            );
          })}
        </ScrollView>
      )}

      {/* 리뷰 작성 배너 */}
      {pendingReview && (
        <View style={st.reviewBar}>
          <Text style={st.reviewBarTxt}>수선이 완료됐어요! 리뷰를 작성해주세요.</Text>
          <Pressable
            style={st.reviewBarBtn}
            onPress={() => router.push({ pathname: "/review", params: { reservationId: String(pendingReview.reservationId) } })}
          >
            <Text style={st.reviewBarBtnTxt}>리뷰 작성하기</Text>
          </Pressable>
        </View>
      )}

      {/* 이미지 인풋 (웹) */}
      {Platform.OS === "web" && (
        <input
          ref={imageInputRef}
          type="file"
          accept="image/*"
          style={{ display: "none" }}
          onChange={(e) => {
            const file = (e.target as HTMLInputElement).files?.[0];
            if (file) handleImageFile(file);
          }}
        />
      )}

      {/* INPUT BAR */}
      <View style={st.inputBar}>
        <TextInput
          style={st.textInput}
          placeholder="내용을 입력하세요"
          placeholderTextColor="#AAA"
          value={input}
          onChangeText={setInput}
          multiline
          maxLength={500}
          onSubmitEditing={sendMessage}
        />
        <View style={st.inputBtns}>
          <Pressable style={st.imageBtn} hitSlop={8} onPress={openImagePicker} disabled={uploading || sending}>
            {uploading ? <ActivityIndicator size="small" color={PRIMARY} /> : <Feather name="image" size={20} color={PRIMARY} />}
          </Pressable>
          <Pressable
            style={[st.sendBtn, (!input.trim() || sending || uploading) && st.sendBtnDisabled]}
            onPress={sendMessage}
            disabled={!input.trim() || sending || uploading}
          >
            <Feather name="send" size={18} color={input.trim() && !sending && !uploading ? "#fff" : "#AAA"} />
          </Pressable>
        </View>
      </View>

      {/* 역제안 모달 */}
      <Modal visible={counterModalVisible} transparent animationType="fade" onRequestClose={() => setCounterModalVisible(false)}>
        <Pressable style={cm.overlay} onPress={() => setCounterModalVisible(false)}>
          <Pressable style={cm.sheet} onPress={e => e.stopPropagation()}>
            <Text style={cm.title}>역제안 금액 입력</Text>
            {counterExpertAmount > 0 && (
              <Text style={cm.expertAmtLabel}>전문가 제안 금액: <Text style={{ fontWeight: "700" }}>{counterExpertAmount.toLocaleString()}원</Text></Text>
            )}
            {counterExpertAmount > 0 && (
              <View style={cm.pctRow}>
                {[5, 10, 15].map((pct) => {
                  const discountedAmt = Math.round(counterExpertAmount * (1 - pct / 100));
                  const selectedAmt = parseInt(counterAmountStr.replace(/,/g, ""), 10);
                  const isActive = selectedAmt === discountedAmt;
                  return (
                    <Pressable key={pct} style={[cm.pctBtn, isActive && cm.pctBtnActive]} onPress={() => setCounterAmountStr(discountedAmt.toLocaleString())}>
                      <Text style={[cm.pctBtnTxt, isActive && cm.pctBtnTxtActive]}>-{pct}%</Text>
                      <Text style={[cm.pctBtnAmt, isActive && cm.pctBtnTxtActive]}>{discountedAmt.toLocaleString()}원</Text>
                    </Pressable>
                  );
                })}
              </View>
            )}
            <View style={cm.inputRow}>
              <TextInput
                style={cm.amtInput}
                placeholder="금액 직접 입력"
                placeholderTextColor="#AAA"
                keyboardType="numeric"
                value={counterAmountStr}
                onChangeText={setCounterAmountStr}
                autoFocus
              />
              <Text style={cm.wonLabel}>원</Text>
            </View>
            {isTooLow && <Text style={cm.tooLowWarn}>으따 묵고는 살아야제~</Text>}
            <View style={cm.btnRow}>
              <Pressable style={cm.cancelBtn} onPress={() => setCounterModalVisible(false)}>
                <Text style={cm.cancelBtnTxt}>취소</Text>
              </Pressable>
              <Pressable style={[cm.submitBtn, (offerActionLoading || isTooLow) && { opacity: 0.4 }]} onPress={submitCounter} disabled={offerActionLoading || isTooLow}>
                {offerActionLoading ? <ActivityIndicator size="small" color="#fff" /> : <Text style={cm.submitBtnTxt}>역제안 전송</Text>}
              </Pressable>
            </View>
          </Pressable>
        </Pressable>
      </Modal>
    </View>
  );
}

const st = StyleSheet.create({
  header: {
    height: 60,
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
  headerAvatar: { width: 36, height: 36, borderRadius: 18, backgroundColor: "#EEE" },
  headerName: { fontSize: 15, fontWeight: "700", color: "#111827" },
  headerShop: { fontSize: 12, color: "#6B7280" },
  headerSub: { fontSize: 12, color: "#9CA3AF" },
  headerLinkBtn: { flexDirection: "row", alignItems: "center", gap: 4, paddingHorizontal: 10, paddingVertical: 6, borderRadius: 8, backgroundColor: "#F0FDF4", borderWidth: 1, borderColor: "#D1FAE5" },
  headerLinkTxt: { fontSize: 12, color: "#2DB25E", fontWeight: "600" },

  dateSep: { flexDirection: "row", alignItems: "center", marginVertical: 16, gap: 10 },
  dateSepLine: { flex: 1, height: 1, backgroundColor: "#EBEBEB" },
  dateSepPill: { backgroundColor: "#F5F6F8", borderRadius: 12, paddingHorizontal: 12, paddingVertical: 4 },
  dateSepTxt: { fontSize: 11, color: "#9CA3AF" },

  sysWrap: { alignItems: "center", marginVertical: 8, gap: 6 },
  sysInner: { flexDirection: "row", alignItems: "center", gap: 6, backgroundColor: "#F0FDF4", paddingHorizontal: 12, paddingVertical: 7, borderRadius: 20 },
  sysTxt: { fontSize: 12, color: "#374151", lineHeight: 16 },
  sysBtn: { backgroundColor: "#fff", borderWidth: 1, borderColor: "#D1FAE5", borderRadius: 10, paddingHorizontal: 12, paddingVertical: 5 },
  sysBtnTxt: { fontSize: 12, color: PRIMARY, fontWeight: "600" },

  stepToggleBtn: { alignSelf: "center", marginVertical: 4, paddingHorizontal: 12, paddingVertical: 4 },
  stepToggleTxt: { fontSize: 11, color: "#9CA3AF" },
  stepHistoryList: { backgroundColor: "#F9FAFB", borderRadius: 8, padding: 10, marginHorizontal: 40, marginBottom: 8, gap: 3 },
  stepHistoryItem: { fontSize: 11, color: "#6B7280", lineHeight: 16 },

  rowRight: { flexDirection: "row", alignItems: "flex-end", justifyContent: "flex-end", gap: 6, marginVertical: 3 },
  rowLeft: { flexDirection: "row", alignItems: "flex-end", gap: 8, marginVertical: 2 },
  expertMsgGroup: { marginVertical: 3 },
  expertNameLabel: { fontSize: 11, color: "#9CA3AF", marginLeft: 46, marginBottom: 3 },

  bubbleMine: { backgroundColor: PRIMARY, borderRadius: 18, borderBottomRightRadius: 4, paddingHorizontal: 14, paddingVertical: 10, maxWidth: "70%" },
  bubbleMineTxt: { fontSize: 14, color: "#fff", lineHeight: 21 },
  bubbleTheirs: { backgroundColor: "#F5F6F8", borderRadius: 18, borderBottomLeftRadius: 4, paddingHorizontal: 14, paddingVertical: 10, maxWidth: "70%" },
  bubbleTheirsTxt: { fontSize: 14, color: "#1A1A1A", lineHeight: 21 },
  msgTime: { fontSize: 10, color: "#9CA3AF", marginBottom: 4 },
  msgAvatarImg: { width: 34, height: 34, borderRadius: 17 },
  chatImage: { width: 200, height: 200, borderRadius: 14 },

  reviewBar: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", paddingHorizontal: 16, paddingVertical: 12, backgroundColor: "#F0FDF4", borderTopWidth: 1, borderTopColor: "#D1FAE5", gap: 12 },
  reviewBarTxt: { fontSize: 13, color: "#065F46", flex: 1 },
  reviewBarBtn: { backgroundColor: PRIMARY, borderRadius: 8, paddingHorizontal: 14, paddingVertical: 8 },
  reviewBarBtnTxt: { fontSize: 13, fontWeight: "700", color: "#fff" },

  inputBar: { flexDirection: "row", alignItems: "center", paddingTop: 10, paddingBottom: 12, backgroundColor: "#fff", borderTopWidth: 1, borderTopColor: "#EBEBEB" },
  textInput: { flexGrow: 1, flexShrink: 1, flexBasis: 0, minHeight: 40, maxHeight: 100, borderRadius: 20, backgroundColor: "#F5F6F8", paddingLeft: 16, paddingRight: 16, paddingVertical: 10, marginLeft: 12, marginRight: 8, fontSize: 14, color: "#1A1A1A", outlineStyle: "none" as any },
  inputBtns: { flexDirection: "row", alignItems: "center", flexShrink: 0, flexGrow: 0, gap: 8, marginRight: 12 },
  imageBtn: { width: 36, height: 36, alignItems: "center", justifyContent: "center" },
  sendBtn: { width: 36, height: 36, borderRadius: 18, backgroundColor: PRIMARY, alignItems: "center", justifyContent: "center" },
  sendBtnDisabled: { backgroundColor: "#E5E7EB" },
});

const qr = StyleSheet.create({
  card: { marginHorizontal: 8, marginVertical: 6, borderRadius: 16, backgroundColor: "#fff", borderWidth: 1, borderColor: "#E0D9FF", overflow: "hidden" },
  cardCancelled: { borderColor: "#E5E7EB" },
  cardHeader: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", paddingHorizontal: 14, paddingVertical: 10, backgroundColor: "#F5F3FF" },
  cardHeaderCancelledBg: { backgroundColor: "#F9FAFB" },
  cardHeaderLeft: { flexDirection: "row", alignItems: "center", gap: 6 },
  cardHeaderLabel: { fontSize: 12, fontWeight: "700", color: "#7C3AED" },
  cardHeaderLabelCancelled: { color: "#9CA3AF" },
  categoryPill: { backgroundColor: "#EDE9FE", borderRadius: 10, paddingHorizontal: 8, paddingVertical: 2 },
  categoryPillTxt: { fontSize: 11, color: "#7C3AED", fontWeight: "600" },
  cardBody: { padding: 14, gap: 10 },
  serviceRow: { flexDirection: "row", gap: 10, alignItems: "flex-start" },
  serviceThumb: { width: 56, height: 56, borderRadius: 10, backgroundColor: "#EEE" },
  serviceInfo: { flex: 1, gap: 3 },
  serviceTitle: { fontSize: 14, fontWeight: "700", color: "#111827", lineHeight: 20 },
  servicePrice: { fontSize: 13, color: "#6B7280" },
  divider: { height: 1, backgroundColor: "#F0F0F0" },
  descBox: { flexDirection: "row", gap: 6, alignItems: "flex-start" },
  descTxt: { fontSize: 13, color: "#374151", flex: 1, lineHeight: 19 },
  photoScroll: { marginTop: 4 },
  photoThumbRow: { flexDirection: "row", gap: 8 },
  photoThumb: { width: 80, height: 80, borderRadius: 10 },
  photoCountRow: { flexDirection: "row", alignItems: "center", gap: 5 },
  photoTxt: { fontSize: 12, color: "#6B7280" },
  offerActionBox: { marginHorizontal: 14, marginBottom: 12, backgroundColor: "#F8F6FF", borderRadius: 12, padding: 12, borderWidth: 1, borderColor: "#E4D9FF", gap: 10 },
  offerAmountRow: { flexDirection: "row", alignItems: "center", justifyContent: "space-between" },
  offerAmountLabel: { fontSize: 12, color: "#6B7280" },
  offerAmountValue: { fontSize: 20, fontWeight: "800", color: "#111827", marginTop: 2 },
  offerRoundPill: { backgroundColor: "#EDE9FE", borderRadius: 10, paddingHorizontal: 8, paddingVertical: 3 },
  offerRoundTxt: { fontSize: 11, color: "#7C3AED", fontWeight: "600" },
  offerInlineBtnRow: { flexDirection: "row", gap: 8 },
  offerAcceptBtn: { flex: 2, flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 6, backgroundColor: "#2DB25E", borderRadius: 10, paddingVertical: 10 },
  offerAcceptBtnTxt: { fontSize: 14, fontWeight: "700", color: "#fff" },
  offerCounterBtn: { flex: 1, flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 5, borderWidth: 1.5, borderColor: "#2563EB", borderRadius: 10, paddingVertical: 10 },
  offerCounterBtnTxt: { fontSize: 13, fontWeight: "700", color: "#2563EB" },
  offerRejectBtn: { flex: 1, flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 5, borderWidth: 1.5, borderColor: "#EF4444", borderRadius: 10, paddingVertical: 10 },
  offerRejectBtnTxt: { fontSize: 13, fontWeight: "700", color: "#EF4444" },
  cardFooter: { flexDirection: "row", justifyContent: "flex-end", paddingHorizontal: 14, paddingBottom: 10 },
  offerDetailBtn: { flexDirection: "row", alignItems: "center", gap: 3 },
  offerDetailBtnTxt: { fontSize: 12, color: "#7C3AED", fontWeight: "600" },
  time: { fontSize: 11, color: "#9CA3AF" },
  lightboxOverlay: { flex: 1, backgroundColor: "rgba(0,0,0,0.9)", alignItems: "center", justifyContent: "center" },
  lightboxImage: { width: "90%", height: "80%" },
  offerOverlay: { flex: 1, backgroundColor: "rgba(0,0,0,0.45)", justifyContent: "center", alignItems: "center", padding: 24 },
  offerSheet: { backgroundColor: "#fff", borderRadius: 16, padding: 24, width: "100%", gap: 12 },
  offerSheetHeader: { flexDirection: "row", justifyContent: "space-between", alignItems: "center" },
  offerSheetTitle: { fontSize: 17, fontWeight: "700", color: "#111827" },
  offerSheetService: { fontSize: 14, color: "#6B7280" },
  offerSheetAmount: { fontSize: 26, fontWeight: "800", color: "#111827" },
  offerSheetDesc: { fontSize: 13, color: "#374151", lineHeight: 19 },
  offerSheetMeta: { flexDirection: "row", alignItems: "center", gap: 8 },
  offerSheetMetaTxt: { fontSize: 12, color: "#9CA3AF" },
  offerSheetBtnRow: { flexDirection: "row", gap: 10, marginTop: 4 },
});

const cm = StyleSheet.create({
  overlay: { flex: 1, backgroundColor: "rgba(0,0,0,0.45)", justifyContent: "center", alignItems: "center", padding: 24 },
  sheet: { backgroundColor: "#fff", borderRadius: 16, padding: 24, width: "100%", gap: 12 },
  title: { fontSize: 17, fontWeight: "700", color: "#131415" },
  expertAmtLabel: { fontSize: 13, color: "#666" },
  pctRow: { flexDirection: "row", gap: 8 },
  pctBtn: { flex: 1, borderWidth: 1, borderColor: "#DDD", borderRadius: 10, paddingVertical: 8, alignItems: "center", gap: 2 },
  pctBtnActive: { borderColor: PRIMARY, backgroundColor: "#F0FDF4" },
  pctBtnTxt: { fontSize: 13, fontWeight: "700", color: "#374151" },
  pctBtnTxtActive: { color: PRIMARY },
  pctBtnAmt: { fontSize: 11, color: "#6B7280" },
  inputRow: { flexDirection: "row", alignItems: "center", gap: 8 },
  amtInput: { flex: 1, borderWidth: 1, borderColor: "#DDD", borderRadius: 10, paddingHorizontal: 14, paddingVertical: 10, fontSize: 15, color: "#111827" },
  wonLabel: { fontSize: 15, fontWeight: "600", color: "#374151" },
  tooLowWarn: { fontSize: 12, color: "#EF4444" },
  btnRow: { flexDirection: "row", gap: 10, marginTop: 4 },
  cancelBtn: { flex: 1, borderWidth: 1, borderColor: "#DDD", borderRadius: 10, paddingVertical: 12, alignItems: "center" },
  cancelBtnTxt: { fontSize: 14, fontWeight: "600", color: "#374151" },
  submitBtn: { flex: 2, backgroundColor: PRIMARY, borderRadius: 10, paddingVertical: 12, alignItems: "center" },
  submitBtnTxt: { fontSize: 14, fontWeight: "700", color: "#fff" },
});
