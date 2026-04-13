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
  TextStyle,
  View,
} from "react-native";
import { router, useLocalSearchParams } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import * as ImagePickerLib from "expo-image-picker";
import { useAuth } from "@/contexts/AuthContext";
import { useNotification } from "@/contexts/NotificationContext";
import { useCart } from "@/contexts/CartContext";
import { Feather } from "@expo/vector-icons";
import { hs, vs, ms } from "@/lib/scale";
import { useResponsive } from "@/lib/responsive";
import { DesktopShell } from "@/components/desktop/DesktopShell";
import { apiFetch } from "@/lib/api";

const PRIMARY = "#2DB25E";
const BORDER = "#EBEBEB";
const BG = "#F5F6F8";
const POLL_MS = 1500;
const SIDEBAR_POLL_MS = 3000;

const PLACEHOLDER = require("../../assets/images/icon-profile-placeholder.png");
const ICON_BACK = require("../../assets/images/icon-chat-back.png");
const ICON_SEND = require("../../assets/images/icon-chat-send.png");
const ICON_IMAGE = require("../../assets/images/icon-chat-image.png");
const ICON_SYSTEM = require("../../assets/images/icon-chat-system.png");
const ICON_RESERVATION = require("../../assets/images/icon-chat-reservation.png");

function getPhotoUrl(objectPath: string): string {
  if (objectPath.startsWith("http")) return objectPath;
  if (Platform.OS === "web" && typeof window !== "undefined" && window.location?.origin) {
    return `${window.location.origin}/api/app/storage${objectPath}`;
  }
  const domain = process.env.EXPO_PUBLIC_DOMAIN ?? "";
  if (domain) return `https://${domain}/api/app/storage${objectPath}`;
  return `/api/app/storage${objectPath}`;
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

async function uploadImageToPresignedUrl(
  uri: string,
  name: string,
  type: string,
): Promise<string> {
  const { uploadURL, objectPath } = await apiFetch<{ uploadURL: string; objectPath: string }>(
    "/storage/uploads/request-url",
    { method: "POST", body: JSON.stringify({ name, size: 0, contentType: type }) },
  );
  const fileResp = await fetch(uri);
  const blob = await fileResp.blob();
  await fetch(uploadURL, {
    method: "PUT",
    headers: { "Content-Type": type },
    body: blob,
  });
  return objectPath;
}

interface SidebarRoom {
  id: number;
  expertName: string;
  shopName: string;
  lastMessage: string;
  updatedAt: string;
  unreadCount: number;
}

interface ChatRoom {
  id: number;
  expertId: number;
  expertName: string | null;
  shopId: number | null;
  shopName: string | null;
  expertProfileImageUrl?: string | null;
  reservationCount?: number;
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

/* ─────────────── SystemBubble ─────────────── */
function SystemBubble({ msg }: { msg: Message }) {
  const meta = msg.metadata as { reservationId?: number; actionLabel?: string } | null;
  const reservationId = meta?.reservationId;
  const label = meta?.actionLabel ?? "예약 상세보기";
  return (
    <View style={styles.systemRow}>
      <View style={styles.systemIcon}>
        <Image source={ICON_SYSTEM} style={styles.systemIconImg} resizeMode="contain" />
      </View>
      <View style={styles.systemBodyWrap}>
        <View style={styles.systemBody}>
          <Text style={styles.systemText}>{msg.content}</Text>
          {reservationId && (
            <Pressable style={styles.systemBtn} onPress={() => router.push(`/reservation/${reservationId}` as never)}>
              <Text style={styles.systemBtnText}>{label}</Text>
            </Pressable>
          )}
        </View>
        <Text style={styles.timeTextSystem}>{fmtTime(msg.createdAt)}</Text>
      </View>
    </View>
  );
}

/* ─────────────── QuoteRequestCard ─────────────── */
const CATEGORY_LABELS: Record<string, string> = {
  clothing: "의류", shoes: "신발", bag: "가방", accessory: "악세서리", etc: "기타",
};

function QuoteRequestCard({
  msg, latestOffer, offerActionLoading, onAccept, onReject, onCounter,
}: {
  msg: Message;
  latestOffer: Message | null;
  offerActionLoading: boolean;
  onAccept?: () => void;
  onReject?: () => void;
  onCounter?: () => void;
}) {
  const meta = msg.metadata as QuoteRequestMeta | null;
  const offerMeta = latestOffer ? (latestOffer.metadata as OfferMeta | null) : null;
  const [lightboxUrl, setLightboxUrl] = useState<string | null>(null);
  const [showOfferDetail, setShowOfferDetail] = useState(false);
  const categoryLabel = meta?.category ? (CATEGORY_LABELS[meta.category] ?? meta.category) : null;
  const hasPhotos = meta?.photoUrls && meta.photoUrls.length > 0;

  const isActionable = !!(offerMeta && offerMeta.proposedBy === "EXPERT" && offerMeta.status === "PENDING");
  const isUserProposed = !!(offerMeta && offerMeta.proposedBy === "USER" && offerMeta.status === "PENDING");
  const isAccepted = offerMeta?.status === "ACCEPTED";
  const isRejected = offerMeta?.status === "REJECTED" || offerMeta?.status === "EXPIRED";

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

        {meta?.cancelled ? (
          <View style={[qrStyles.statusRow, { backgroundColor: "#FEE2E2" }]}>
            <Feather name="x-circle" size={14} color="#EF4444" />
            <Text style={[qrStyles.statusTxt, { color: "#EF4444" }]}>견적 요청 취소됨</Text>
          </View>
        ) : !latestOffer ? (
          <View style={[qrStyles.statusRow, { backgroundColor: "#FEF3C7" }]}>
            <Feather name="clock" size={14} color="#D97706" />
            <Text style={[qrStyles.statusTxt, { color: "#D97706" }]}>전문가 견적 대기 중</Text>
          </View>
        ) : isAccepted ? (
          <View style={[qrStyles.statusRow, { backgroundColor: "#D1FAE5" }]}>
            <Feather name="check-circle" size={14} color="#2DB25E" />
            <Text style={[qrStyles.statusTxt, { color: "#2DB25E" }]}>견적 수락됨</Text>
          </View>
        ) : isRejected ? (
          <View style={[qrStyles.statusRow, { backgroundColor: "#FEE2E2" }]}>
            <Feather name="x-circle" size={14} color="#EF4444" />
            <Text style={[qrStyles.statusTxt, { color: "#EF4444" }]}>견적 거절됨</Text>
          </View>
        ) : isUserProposed ? (
          <>
            <View style={[qrStyles.statusRow, { backgroundColor: "#EFF6FF" }]}>
              <Feather name="refresh-cw" size={14} color="#2563EB" />
              <Text style={[qrStyles.statusTxt, { color: "#2563EB" }]}>역제안 전달됨 (대기 중)</Text>
            </View>
            {offerMeta && (
              <Pressable style={qrStyles.detailRow} onPress={() => setShowOfferDetail(true)}>
                <Text style={qrStyles.detailRowTxt}>내 역제안 금액: {(offerMeta.userAmount ?? 0).toLocaleString("ko-KR")}원</Text>
                <Feather name="chevron-right" size={13} color="#7C3AED" />
              </Pressable>
            )}
          </>
        ) : isActionable ? (
          <>
            <View style={qrStyles.offerBox}>
              <Text style={qrStyles.offerBoxLabel}>전문가 견적</Text>
              <Text style={qrStyles.offerBoxAmount}>{(offerMeta!.expertAmount).toLocaleString("ko-KR")}원</Text>
              {offerMeta!.description ? <Text style={qrStyles.offerBoxDesc}>{offerMeta!.description}</Text> : null}
            </View>
            <View style={qrStyles.actionRow}>
              <Pressable
                style={[qrStyles.acceptBtn, offerActionLoading && { opacity: 0.6 }]}
                onPress={onAccept}
                disabled={offerActionLoading}
              >
                <Feather name="check" size={15} color="#fff" />
                <Text style={qrStyles.acceptBtnTxt}>수락</Text>
              </Pressable>
              {offerMeta!.currentRound < offerMeta!.maxRounds && (
                <Pressable
                  style={[qrStyles.counterBtn, offerActionLoading && { opacity: 0.6 }]}
                  onPress={onCounter}
                  disabled={offerActionLoading}
                >
                  <Feather name="refresh-cw" size={14} color="#2563EB" />
                  <Text style={qrStyles.counterBtnTxt}>역제안</Text>
                </Pressable>
              )}
              <Pressable
                style={[qrStyles.rejectBtn, offerActionLoading && { opacity: 0.6 }]}
                onPress={onReject}
                disabled={offerActionLoading}
              >
                <Feather name="x" size={15} color="#EF4444" />
                <Text style={qrStyles.rejectBtnTxt}>거절</Text>
              </Pressable>
            </View>
          </>
        ) : (
          <Pressable style={qrStyles.detailRow} onPress={() => setShowOfferDetail(true)}>
            <Text style={qrStyles.detailRowTxt}>견적 상세보기</Text>
            <Feather name="chevron-right" size={13} color="#7C3AED" />
          </Pressable>
        )}
      </View>

      <View style={qrStyles.cardFooter}>
        <Text style={qrStyles.footerTime}>{fmtTime(msg.createdAt)}</Text>
      </View>

      {showOfferDetail && offerMeta && (
        <Modal visible transparent animationType="fade" onRequestClose={() => setShowOfferDetail(false)}>
          <Pressable style={styles.modalOverlay} onPress={() => setShowOfferDetail(false)}>
            <Pressable style={styles.modalSheet} onPress={e => e.stopPropagation()}>
              <View style={styles.modalHeader}>
                <Text style={styles.modalTitle}>견적 내역</Text>
                <Pressable onPress={() => setShowOfferDetail(false)}><Feather name="x" size={20} color="#444" /></Pressable>
              </View>
              <View style={{ gap: vs(14), paddingTop: vs(4) }}>
                <View style={styles.detailRow}><Text style={styles.detailLabel}>전문가 제시 금액</Text><Text style={styles.detailValue}>{offerMeta.expertAmount.toLocaleString("ko-KR")}원</Text></View>
                {offerMeta.userAmount != null && <View style={styles.detailRow}><Text style={styles.detailLabel}>내 역제안 금액</Text><Text style={styles.detailValue}>{offerMeta.userAmount.toLocaleString("ko-KR")}원</Text></View>}
                {offerMeta.description && <View style={[styles.detailRow, { alignItems: "flex-start" }]}><Text style={styles.detailLabel}>설명</Text><Text style={[styles.detailValue, { flex: 1, textAlign: "right" }]}>{offerMeta.description}</Text></View>}
                <View style={styles.detailRow}><Text style={styles.detailLabel}>협상 단계</Text><Text style={styles.detailValue}>{offerMeta.currentRound - 1} / {offerMeta.maxRounds - 1} 라운드</Text></View>
                <View style={styles.detailRow}>
                  <Text style={styles.detailLabel}>상태</Text>
                  <Text style={[styles.detailValue, {
                    color: offerMeta.status === "ACCEPTED" ? "#2DB25E"
                      : offerMeta.status === "PENDING" ? "#D97706" : "#EF4444"
                  }]}>
                    {offerMeta.status === "ACCEPTED" ? "수락됨"
                      : offerMeta.status === "PENDING" ? "대기 중"
                      : offerMeta.status === "REJECTED" ? "거절됨"
                      : offerMeta.status === "EXPIRED" ? "만료됨" : offerMeta.status}
                  </Text>
                </View>
              </View>
            </Pressable>
          </Pressable>
        </Modal>
      )}

      {lightboxUrl && (
        <Modal visible transparent animationType="fade" onRequestClose={() => setLightboxUrl(null)}>
          <Pressable style={styles.lightboxOverlay} onPress={() => setLightboxUrl(null)}>
            <Pressable style={styles.lightboxCloseBtn} onPress={() => setLightboxUrl(null)}>
              <Text style={styles.lightboxCloseTxt}>✕</Text>
            </Pressable>
            <Image source={{ uri: lightboxUrl }} style={styles.lightboxImage} resizeMode="contain" />
          </Pressable>
        </Modal>
      )}
    </View>
  );
}

/* ─────────────── Main screen ─────────────── */
export default function ChatRoomScreen() {
  const insets = useSafeAreaInsets();
  const { chatId } = useLocalSearchParams<{ chatId: string }>();
  const { token } = useAuth();
  const { refresh: refreshNotif } = useNotification();
  const { removeItem } = useCart();
  const { isDesktop } = useResponsive();

  const [room, setRoom] = useState<ChatRoom | null>(null);
  const [messages, setMessages] = useState<Message[]>([]);
  const [pendingReview, setPendingReview] = useState<{ reservationId: number } | null>(null);
  const [loading, setLoading] = useState(true);
  const [input, setInput] = useState("");
  const [sending, setSending] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [lightboxUrl, setLightboxUrl] = useState<string | null>(null);

  const [reservationsModalVisible, setReservationsModalVisible] = useState(false);
  const [reservationsList, setReservationsList] = useState<ReservationSummary[]>([]);
  const [reservationsLoading, setReservationsLoading] = useState(false);

  const [offerActionLoading, setOfferActionLoading] = useState(false);
  const [counterModalVisible, setCounterModalVisible] = useState(false);
  const [counterAmountStr, setCounterAmountStr] = useState("");
  const [pendingCounterOfferId, setPendingCounterOfferId] = useState<number | null>(null);

  const [expandedReservations, setExpandedReservations] = useState<Set<number>>(new Set());
  const [sidebarRooms, setSidebarRooms] = useState<SidebarRoom[]>([]);

  const scrollRef = useRef<ScrollView>(null);
  const pollRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const sidebarPollRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  /* ── step-notif grouping ── */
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

  /* ── fetch messages ── */
  const fetchMessages = useCallback(async (silent = false) => {
    if (!token) {
      if (!silent) setLoading(false);
      return;
    }
    try {
      const data = await apiFetch<{ room: ChatRoom; messages: Message[]; pendingReview: { reservationId: number } | null }>(
        `/chat/rooms/${chatId}/messages?limit=100`,
      );
      setRoom(data.room);
      setMessages(data.messages ?? []);
      setPendingReview(data.pendingReview ?? null);
      if (!silent) setLoading(false);
      apiFetch(`/chat/rooms/${chatId}/read`, { method: "PATCH" })
        .then(() => refreshNotif())
        .catch(() => {});
    } catch {
      if (!silent) setLoading(false);
    }
  }, [chatId, token, refreshNotif]);

  /* ref로 항상 최신 fetchMessages 참조 — poll effect가 재시작되지 않도록 */
  const fetchMessagesRef = useRef(fetchMessages);
  useEffect(() => { fetchMessagesRef.current = fetchMessages; }, [fetchMessages]);

  /* ── fetch sidebar rooms ── */
  const fetchSidebarRooms = useCallback(async () => {
    if (!token) return;
    try {
      const data = await apiFetch<{ chatRooms: SidebarRoom[] }>("/chat/rooms");
      setSidebarRooms(data.chatRooms ?? []);
    } catch {}
  }, [token]);

  /* ── poll messages — chatId 바뀔 때만 재시작 ── */
  useEffect(() => {
    setLoading(true);
    setMessages([]);
    fetchMessagesRef.current();
    if (pollRef.current) clearInterval(pollRef.current);
    pollRef.current = setInterval(() => fetchMessagesRef.current(true), POLL_MS);
    let cleanup: (() => void) | undefined;
    if (Platform.OS === "web" && typeof document !== "undefined") {
      const onVisibility = () => { if (document.visibilityState === "visible") fetchMessagesRef.current(true); };
      document.addEventListener("visibilitychange", onVisibility);
      cleanup = () => document.removeEventListener("visibilitychange", onVisibility);
    }
    return () => {
      if (pollRef.current) clearInterval(pollRef.current);
      cleanup?.();
    };
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [chatId]);

  /* ── poll sidebar (desktop only) ── */
  useEffect(() => {
    if (!isDesktop) return;
    fetchSidebarRooms();
    sidebarPollRef.current = setInterval(fetchSidebarRooms, SIDEBAR_POLL_MS);
    return () => { if (sidebarPollRef.current) clearInterval(sidebarPollRef.current); };
  }, [isDesktop, fetchSidebarRooms]);

  /* ── scroll to bottom on new message ── */
  useEffect(() => {
    if (messages.length > 0) {
      setTimeout(() => scrollRef.current?.scrollToEnd({ animated: false }), 80);
    }
  }, [messages.length]);

  /* ── send text ── */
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
      setTimeout(() => scrollRef.current?.scrollToEnd({ animated: true }), 80);
    } catch {
      setInput(text);
    } finally {
      setSending(false);
    }
  };

  /* ── image upload (presigned URL, cross-platform) ── */
  const openImagePicker = async () => {
    if (uploading || sending) return;

    if (Platform.OS === "web") {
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
          const { uploadURL, objectPath } = await apiFetch<{ uploadURL: string; objectPath: string }>(
            "/storage/uploads/request-url",
            { method: "POST", body: JSON.stringify({ name: file.name, size: file.size, contentType: file.type }) },
          );
          await fetch(uploadURL, { method: "PUT", headers: { "Content-Type": file.type }, body: file });
          await apiFetch(`/chat/rooms/${chatId}/messages`, {
            method: "POST",
            body: JSON.stringify({ content: objectPath, msgType: "IMAGE" }),
          });
          await fetchMessages(true);
          setTimeout(() => scrollRef.current?.scrollToEnd({ animated: true }), 80);
        } catch {
          Alert.alert("오류", "이미지 전송에 실패했습니다.");
        } finally {
          setUploading(false);
        }
      };
      fileInputRef.current.click();
    } else {
      const perm = await ImagePickerLib.requestMediaLibraryPermissionsAsync();
      if (!perm.granted) {
        Alert.alert("권한 필요", "사진 라이브러리 접근 권한이 필요합니다.");
        return;
      }
      const result = await ImagePickerLib.launchImageLibraryAsync({
        mediaTypes: "images",
        quality: 0.8,
      });
      if (result.canceled || !result.assets?.[0]) return;
      const asset = result.assets[0];
      const ext = asset.uri.split(".").pop() ?? "jpg";
      const type = asset.mimeType ?? `image/${ext === "jpg" ? "jpeg" : ext}`;
      const name = `chat-${Date.now()}.${ext}`;
      setUploading(true);
      try {
        const objectPath = await uploadImageToPresignedUrl(asset.uri, name, type);
        await apiFetch(`/chat/rooms/${chatId}/messages`, {
          method: "POST",
          body: JSON.stringify({ content: objectPath, msgType: "IMAGE" }),
        });
        await fetchMessages(true);
        setTimeout(() => scrollRef.current?.scrollToEnd({ animated: true }), 80);
      } catch {
        Alert.alert("오류", "이미지 전송에 실패했습니다.");
      } finally {
        setUploading(false);
      }
    }
  };

  /* ── reservations modal ── */
  const openReservationsModal = async () => {
    setReservationsModalVisible(true);
    setReservationsLoading(true);
    try {
      const data = await apiFetch<{ reservations: ReservationSummary[] }>(`/chat/rooms/${chatId}/reservations`);
      setReservationsList(data.reservations ?? []);
    } catch {} finally {
      setReservationsLoading(false);
    }
  };

  /* ── offer actions ── */
  const handleOfferAccept = async (offerId: number) => {
    if (offerActionLoading) return;
    setOfferActionLoading(true);
    try {
      await apiFetch(`/chat/rooms/${chatId}/offer/${offerId}/accept`, { method: "PATCH" });
      await fetchMessages(true);
      setTimeout(() => scrollRef.current?.scrollToEnd({ animated: true }), 80);
    } catch (err) {
      Alert.alert("오류", "수락에 실패했습니다.");
    } finally {
      setOfferActionLoading(false);
    }
  };

  const handleOfferReject = async (offerId: number, serviceId?: number | null) => {
    if (offerActionLoading) return;
    setOfferActionLoading(true);
    try {
      await apiFetch(`/chat/rooms/${chatId}/offer/${offerId}/reject`, { method: "PATCH" });
      if (serviceId != null) removeItem(serviceId);
      await fetchMessages(true);
      setTimeout(() => scrollRef.current?.scrollToEnd({ animated: true }), 80);
    } catch {
      Alert.alert("오류", "거절에 실패했습니다.");
    } finally {
      setOfferActionLoading(false);
    }
  };

  const openCounterModal = (offerId: number) => {
    setPendingCounterOfferId(offerId);
    setCounterAmountStr("");
    setCounterModalVisible(true);
  };

  const submitCounter = async () => {
    if (!pendingCounterOfferId || offerActionLoading) return;
    const amount = parseInt(counterAmountStr.replace(/[^0-9]/g, ""), 10);
    if (!amount || amount <= 0) { Alert.alert("알림", "역제안 금액을 입력해주세요."); return; }
    setOfferActionLoading(true);
    try {
      await apiFetch(`/chat/rooms/${chatId}/offer/${pendingCounterOfferId}/counter`, {
        method: "PATCH",
        body: JSON.stringify({ amount }),
      });
      setCounterModalVisible(false);
      setCounterAmountStr("");
      setPendingCounterOfferId(null);
      await fetchMessages(true);
      setTimeout(() => scrollRef.current?.scrollToEnd({ animated: true }), 80);
    } catch {
      Alert.alert("오류", "역제안 전송에 실패했습니다.");
    } finally {
      setOfferActionLoading(false);
    }
  };

  /* ── helpers for QuoteRequest card ── */
  const getLatestOffer = (msg: Message): Message | null => {
    const qrServiceId = (msg.metadata as QuoteRequestMeta | null)?.serviceId;
    return messages.filter(m =>
      m.msgType === "PRICE_OFFER" &&
      new Date(m.createdAt) > new Date(msg.createdAt) &&
      (qrServiceId == null || (m.metadata as OfferMeta | null)?.serviceId === qrServiceId),
    ).slice(-1)[0] ?? null;
  };

  /* ── message list renderer ── */
  const renderMessages = () => {
    return messages.map((msg, idx) => {
      const prev = messages[idx - 1];
      const showDate = !prev || !isSameDay(prev.createdAt, msg.createdAt);
      const isSystem = msg.senderType === "SYSTEM" || msg.msgType === "SYSTEM" || msg.msgType === "NOTIFICATION";
      const isPriceOffer = msg.msgType === "PRICE_OFFER";
      const isQuoteRequest = msg.msgType === "QUOTE_REQUEST";
      const isMine = msg.senderType === "USER";

      const stepMeta = msg.metadata as { repairStep?: string; reservationId?: number } | null;
      const isStepNotif = msg.msgType === "NOTIFICATION" && !!stepMeta?.repairStep && stepMeta?.reservationId != null;
      const isActiveStepNotif = isStepNotif && stepMsgGroups.activeIds.has(msg.id);
      const isCollapsedStepNotif = isStepNotif && !isActiveStepNotif;
      if (isCollapsedStepNotif) return null;
      if (isPriceOffer) return null;

      const latestOffer = isQuoteRequest ? getLatestOffer(msg) : null;
      const latestOfferMeta = latestOffer ? (latestOffer.metadata as OfferMeta | null) : null;

      return (
        <View key={msg.id}>
          {showDate && (
            <View style={styles.dateSep}>
              <View style={styles.dateSepLine} />
              <View style={styles.dateSepPill}><Text style={styles.dateSepText}>{fmtDate(msg.createdAt)}</Text></View>
              <View style={styles.dateSepLine} />
            </View>
          )}

          {isSystem ? (
            <>
              <SystemBubble msg={msg} />
              {isActiveStepNotif && stepMeta?.reservationId != null && stepMsgGroups.collapsedById.has(stepMeta.reservationId) && (
                <>
                  <Pressable
                    style={styles.stepToggleBtn}
                    onPress={() => setExpandedReservations(prev => {
                      const next = new Set(prev);
                      if (next.has(stepMeta.reservationId!)) next.delete(stepMeta.reservationId!);
                      else next.add(stepMeta.reservationId!);
                      return next;
                    })}
                  >
                    <Text style={styles.stepToggleTxt}>
                      {expandedReservations.has(stepMeta.reservationId)
                        ? `이전 알림 ${stepMsgGroups.collapsedById.get(stepMeta.reservationId)!.length}개 ▲`
                        : `이전 알림 ${stepMsgGroups.collapsedById.get(stepMeta.reservationId)!.length}개 ▼`}
                    </Text>
                  </Pressable>
                  {expandedReservations.has(stepMeta.reservationId) && (
                    <View style={styles.stepHistoryList}>
                      {[...stepMsgGroups.collapsedById.get(stepMeta.reservationId)!].reverse().map(old => (
                        <Text key={old.id} style={styles.stepHistoryItem}>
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
              latestOffer={latestOffer}
              offerActionLoading={offerActionLoading}
              onAccept={latestOfferMeta ? () => handleOfferAccept(latestOfferMeta.offerId) : undefined}
              onReject={latestOfferMeta ? () => handleOfferReject(latestOfferMeta.offerId, latestOfferMeta.serviceId) : undefined}
              onCounter={latestOfferMeta ? () => openCounterModal(latestOfferMeta.offerId) : undefined}
            />
          ) : isMine ? (
            <View style={styles.rowRight}>
              <View style={{ flexDirection: "row", alignItems: "flex-end", gap: hs(3) }}>
                {!msg.isRead && <Text style={styles.unreadCount}>1</Text>}
                <Text style={styles.timeText}>{fmtTime(msg.createdAt)}</Text>
              </View>
              {msg.msgType === "IMAGE" ? (
                <Pressable onPress={() => setLightboxUrl(getPhotoUrl(msg.content))} style={styles.chatImagePressable}>
                  <Image source={{ uri: getPhotoUrl(msg.content) }} style={styles.chatImage} resizeMode="cover" />
                </Pressable>
              ) : (
                <View style={styles.bubbleMine}><Text style={styles.bubbleMineText}>{msg.content}</Text></View>
              )}
            </View>
          ) : (
            <View style={styles.rowLeft}>
              <View style={styles.msgAvatar}>
                <Image
                  source={room?.expertProfileImageUrl ? { uri: room.expertProfileImageUrl } : PLACEHOLDER}
                  style={styles.msgAvatarImg}
                  resizeMode="cover"
                />
              </View>
              <View style={styles.leftBubbleCol}>
                {msg.msgType === "IMAGE" ? (
                  <Pressable onPress={() => setLightboxUrl(getPhotoUrl(msg.content))} style={styles.chatImagePressable}>
                    <Image source={{ uri: getPhotoUrl(msg.content) }} style={styles.chatImage} resizeMode="cover" />
                  </Pressable>
                ) : (
                  <View style={styles.bubbleTheirs}><Text style={styles.bubbleTheirsText}>{msg.content}</Text></View>
                )}
                <Text style={styles.timeTextLeft}>{fmtTime(msg.createdAt)}</Text>
              </View>
            </View>
          )}
        </View>
      );
    });
  };

  /* ── input bar ── */
  const renderInputBar = (extraStyle?: object) => (
    <View style={[styles.inputBar, extraStyle]}>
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
        {uploading
          ? <ActivityIndicator size="small" color={PRIMARY} />
          : <Image source={ICON_IMAGE} style={styles.inputIcon} resizeMode="contain" />}
      </Pressable>
      <Pressable onPress={sendMessage} hitSlop={8} disabled={!input.trim() || sending || uploading} style={styles.inputIconBtn}>
        {sending
          ? <ActivityIndicator size="small" color={PRIMARY} />
          : <Image source={ICON_SEND} style={styles.sendIcon} resizeMode="contain" />}
      </Pressable>
    </View>
  );

  /* ── no auth guard (after all hooks) ── */
  if (!token) {
    return (
      <View style={[styles.root, { alignItems: "center", justifyContent: "center", gap: vs(16) }]}>
        <Feather name="lock" size={40} color="#CCC" />
        <Text style={{ fontSize: ms(15), color: "#888" }}>로그인이 필요합니다</Text>
        <Pressable style={styles.modalSubmitBtn} onPress={() => router.replace("/login" as never)}>
          <Text style={styles.modalSubmitTxt}>로그인하기</Text>
        </Pressable>
      </View>
    );
  }

  const headerName = room?.expertName ?? "전문가";

  /* ──────────────────────── DESKTOP ──────────────────────── */
  if (isDesktop) {
    return (
      <DesktopShell noPad scrollable={false} flexRow>
        {/* LEFT SIDEBAR */}
        <View style={dStyles.sidebar}>
          <View style={dStyles.sidebarHeader}>
            <Text style={dStyles.sidebarTitle}>채팅</Text>
          </View>
          <ScrollView showsVerticalScrollIndicator={false} style={{ flex: 1 }}>
            {sidebarRooms.length === 0 ? (
              <View style={{ alignItems: "center", paddingVertical: 40 }}>
                <Text style={{ fontSize: 13, color: "#BBB" }}>채팅방이 없습니다</Text>
              </View>
            ) : sidebarRooms.map(r => (
              <Pressable
                key={r.id}
                style={[dStyles.sidebarRow, Number(chatId) === r.id && dStyles.sidebarRowActive]}
                onPress={() => router.replace(`/chat/${r.id}` as never)}
              >
                <View style={dStyles.sidebarAvatar}>
                  <Image source={PLACEHOLDER} style={{ width: 32, height: 32, borderRadius: 16 }} resizeMode="cover" />
                </View>
                <View style={{ flex: 1, gap: 2 }}>
                  <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center" }}>
                    <Text style={dStyles.sidebarName} numberOfLines={1}>{r.expertName || "전문가"}</Text>
                    <Text style={dStyles.sidebarTime}>{r.updatedAt ? fmtTime(r.updatedAt) : ""}</Text>
                  </View>
                  <Text style={dStyles.sidebarMsg} numberOfLines={1}>{r.lastMessage || "대화를 시작해보세요"}</Text>
                </View>
                {r.unreadCount > 0 && (
                  <View style={dStyles.sidebarBadge}>
                    <Text style={dStyles.sidebarBadgeTxt}>{r.unreadCount > 9 ? "9+" : r.unreadCount}</Text>
                  </View>
                )}
              </Pressable>
            ))}
          </ScrollView>
        </View>

        {/* RIGHT CHAT PANE */}
        <View style={dStyles.chatPane}>
          <View style={dStyles.chatHeader}>
            <Image
              source={room?.expertProfileImageUrl ? { uri: room.expertProfileImageUrl } : PLACEHOLDER}
              style={dStyles.chatHeaderAvatar}
              resizeMode="cover"
            />
            <View style={{ flex: 1 }}>
              <Text style={dStyles.chatTitle} numberOfLines={1}>{headerName}</Text>
              {room?.shopName ? (
                <Pressable onPress={() => room.shopId && router.push(`/shop/${room.shopId}` as never)}>
                  <Text style={dStyles.chatShop}>{room.shopName}</Text>
                </Pressable>
              ) : null}
            </View>
            {room && (room.reservationCount ?? 0) > 0 && (
              <Pressable style={dStyles.reservationBtn} onPress={openReservationsModal}>
                <Text style={dStyles.reservationBtnText}>예약 내역 확인</Text>
              </Pressable>
            )}
          </View>

          <View style={dStyles.chatCard}>
            {loading ? (
              <View style={dStyles.center}><ActivityIndicator color={PRIMARY} /></View>
            ) : (
              <ScrollView
                ref={scrollRef}
                style={{ flex: 1 }}
                contentContainerStyle={{ padding: 20, gap: 4 }}
                showsVerticalScrollIndicator={false}
                keyboardShouldPersistTaps="handled"
              >
                {renderMessages()}
                <View style={{ height: 8 }} />
              </ScrollView>
            )}
            {pendingReview && (
              <View style={dStyles.reviewBar}>
                <Text style={dStyles.reviewBarTxt}>서비스는 어떠셨나요? 이용 후기를 남겨주세요</Text>
                <Pressable
                  style={dStyles.reviewBarBtn}
                  onPress={() => router.push({
                    pathname: "/review",
                    params: { reservationId: String(pendingReview.reservationId), expertName: room?.expertName ?? "", shopName: room?.shopName ?? "" },
                  } as never)}
                >
                  <Text style={dStyles.reviewBarBtnTxt}>리뷰 작성하기</Text>
                </Pressable>
              </View>
            )}
            {renderInputBar()}
          </View>
        </View>

        {/* Modals */}
        {renderModals()}
      </DesktopShell>
    );
  }

  /* ──────────────────────── MOBILE ──────────────────────── */
  function renderModals() {
    return (
      <>
        <Modal visible={reservationsModalVisible} transparent animationType="slide" onRequestClose={() => setReservationsModalVisible(false)}>
          <Pressable style={styles.modalOverlay} onPress={() => setReservationsModalVisible(false)}>
            <Pressable style={styles.resModalSheet} onPress={e => e.stopPropagation()}>
              <View style={styles.resModalHandle} />
              <View style={styles.resModalHeader}>
                <Text style={styles.resModalTitle}>예약 내역</Text>
                <Pressable onPress={() => setReservationsModalVisible(false)} style={styles.resModalClose}>
                  <Feather name="x" size={22} color="#666" />
                </Pressable>
              </View>
              {reservationsLoading ? (
                <ActivityIndicator size="small" color={PRIMARY} style={{ marginVertical: 32 }} />
              ) : reservationsList.length === 0 ? (
                <Text style={styles.resModalEmpty}>예약 내역이 없습니다.</Text>
              ) : (
                <ScrollView style={{ maxHeight: 420 }} showsVerticalScrollIndicator={false}>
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
                        style={[styles.resItem, idx < reservationsList.length - 1 && styles.resItemBorder]}
                        onPress={() => { setReservationsModalVisible(false); router.push(`/reservation/${rsv.id}` as never); }}
                      >
                        <View style={styles.resItemLeft}>
                          <Text style={styles.resItemTitle} numberOfLines={1}>{rsv.serviceTitle || "서비스"}</Text>
                          <Text style={styles.resItemDate}>{scheduledText}</Text>
                          {rsv.totalPrice != null && <Text style={styles.resItemPrice}>{rsv.totalPrice.toLocaleString("ko-KR")}원</Text>}
                        </View>
                        <View style={styles.resItemRight}>
                          <View style={[styles.resStatusBadge, { backgroundColor: statusColor + "18" }]}>
                            <Text style={[styles.resStatusText, { color: statusColor }]}>{statusLabel}</Text>
                          </View>
                          <Feather name="chevron-right" size={16} color="#BBB" style={{ marginTop: 6 }} />
                        </View>
                      </Pressable>
                    );
                  })}
                </ScrollView>
              )}
            </Pressable>
          </Pressable>
        </Modal>

        <Modal visible={counterModalVisible} transparent animationType="fade" onRequestClose={() => setCounterModalVisible(false)}>
          <Pressable style={styles.modalOverlay} onPress={() => setCounterModalVisible(false)}>
            <Pressable style={[styles.modalSheet, { maxHeight: 320 }]} onPress={e => e.stopPropagation()}>
              <View style={styles.modalHeader}>
                <View style={{ flexDirection: "row", alignItems: "center", gap: hs(8) }}>
                  <Feather name="refresh-cw" size={18} color="#2563EB" />
                  <Text style={[styles.modalTitle, { color: "#2563EB" }]}>역제안 금액 입력</Text>
                </View>
                <Pressable onPress={() => setCounterModalVisible(false)} hitSlop={12}>
                  <Feather name="x" size={20} color="#888" />
                </Pressable>
              </View>
              <View style={styles.quoteAmountRow}>
                <Text style={styles.quoteWonPrefix}>₩</Text>
                <TextInput
                  style={styles.quoteAmountInput}
                  placeholder="금액 입력"
                  placeholderTextColor="#BBB"
                  keyboardType="numeric"
                  value={counterAmountStr}
                  onChangeText={v => setCounterAmountStr(v.replace(/[^0-9]/g, ""))}
                  autoFocus
                />
                {counterAmountStr.length > 0 && (
                  <Text style={styles.quoteParsedAmount}>{parseInt(counterAmountStr, 10).toLocaleString("ko-KR")}원</Text>
                )}
              </View>
              <Pressable
                style={[styles.modalSubmitBtn, { backgroundColor: "#2563EB" }, (!counterAmountStr || offerActionLoading) && styles.modalSubmitBtnDisabled]}
                onPress={submitCounter}
                disabled={!counterAmountStr || offerActionLoading}
              >
                {offerActionLoading
                  ? <ActivityIndicator color="#fff" />
                  : <Text style={styles.modalSubmitTxt}>역제안 보내기</Text>}
              </Pressable>
            </Pressable>
          </Pressable>
        </Modal>

        {lightboxUrl && (
          <Modal visible transparent animationType="fade" onRequestClose={() => setLightboxUrl(null)}>
            <Pressable style={styles.lightboxOverlay} onPress={() => setLightboxUrl(null)}>
              <Pressable style={styles.lightboxCloseBtn} onPress={() => setLightboxUrl(null)}>
                <Text style={styles.lightboxCloseTxt}>✕</Text>
              </Pressable>
              <Image source={{ uri: lightboxUrl }} style={styles.lightboxImage} resizeMode="contain" />
            </Pressable>
          </Modal>
        )}
      </>
    );
  }

  return (
    <KeyboardAvoidingView
      style={styles.root}
      behavior={Platform.OS === "ios" ? "padding" : "height"}
      keyboardVerticalOffset={0}
    >
      <View style={{ height: insets.top, backgroundColor: "#fff" }} />
      {/* HEADER */}
      <View style={styles.header}>
        <Pressable
          onPress={() => router.canGoBack() ? router.back() : router.replace("/chat/list" as never)}
          hitSlop={12}
          style={styles.backBtn}
        >
          <Image source={ICON_BACK} style={styles.backIcon} resizeMode="contain" />
        </Pressable>
        <View style={styles.headerCenter}>
          <Image
            source={room?.expertProfileImageUrl ? { uri: room.expertProfileImageUrl } : PLACEHOLDER}
            style={styles.headerAvatar}
            resizeMode="cover"
          />
          <View style={{ flex: 1 }}>
            <Text style={styles.headerTitle} numberOfLines={1}>{headerName}</Text>
            {room?.shopName ? (
              <Pressable onPress={() => room.shopId && router.push(`/shop/${room.shopId}` as never)}>
                <Text style={styles.headerShop} numberOfLines={1}>{room.shopName}</Text>
              </Pressable>
            ) : null}
          </View>
        </View>
        {room && (room.reservationCount ?? 0) > 0 ? (
          <Pressable style={styles.reservationBtn} onPress={openReservationsModal}>
            <Image source={ICON_RESERVATION} style={styles.reservationBtnIcon} resizeMode="contain" />
            <Text style={styles.reservationBtnText}>예약 내역</Text>
          </Pressable>
        ) : (
          <View style={styles.headerRight} />
        )}
      </View>

      {/* MESSAGES */}
      {loading ? (
        <View style={styles.center}><ActivityIndicator color={PRIMARY} /></View>
      ) : (
        <ScrollView
          ref={scrollRef}
          style={styles.msgScroll}
          contentContainerStyle={styles.msgContent}
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
        >
          {renderMessages()}
          <View style={{ height: 8 }} />
        </ScrollView>
      )}

      {/* PENDING REVIEW BANNER */}
      {pendingReview && (
        <View style={styles.reviewBar}>
          <Text style={styles.reviewBarTxt}>이용하신 서비스는 어떠셨나요?{"\n"}이용 후기를 남겨주세요</Text>
          <Pressable
            style={styles.reviewBarBtn}
            onPress={() => router.push({
              pathname: "/review",
              params: { reservationId: String(pendingReview.reservationId), expertName: room?.expertName ?? "", shopName: room?.shopName ?? "" },
            } as never)}
          >
            <Text style={styles.reviewBarBtnTxt}>리뷰 작성하기</Text>
          </Pressable>
        </View>
      )}

      {renderInputBar({ paddingBottom: Math.max(insets.bottom, 10) })}
      {renderModals()}
    </KeyboardAvoidingView>
  );
}

/* ─────────────────── QUOTE REQUEST CARD STYLES ─────────────────── */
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
  photoScroll: { marginHorizontal: hs(-2) },
  photoThumbRow: { flexDirection: "row", gap: hs(8), paddingHorizontal: hs(2) },
  photoThumb: { width: hs(72), height: hs(72), borderRadius: hs(8), backgroundColor: "#E4E6EA" },
  photoCountRow: { flexDirection: "row", alignItems: "center", gap: hs(6) },
  photoTxt: { fontSize: ms(12), color: "#888" },
  statusRow: { flexDirection: "row", alignItems: "center", gap: hs(8), borderRadius: hs(10), paddingHorizontal: hs(12), paddingVertical: vs(10) },
  statusTxt: { fontSize: ms(13), fontWeight: "600" },
  offerBox: { backgroundColor: "#F5F0FF", borderRadius: hs(10), padding: hs(12), gap: vs(4) },
  offerBoxLabel: { fontSize: ms(11), fontWeight: "600", color: "#7C3AED" },
  offerBoxAmount: { fontSize: ms(20), fontWeight: "800", color: "#1A1A1A" },
  offerBoxDesc: { fontSize: ms(12), color: "#555", lineHeight: ms(18) },
  actionRow: { flexDirection: "row", gap: hs(8) },
  acceptBtn: { flex: 1, flexDirection: "row", alignItems: "center", justifyContent: "center", gap: hs(5), backgroundColor: PRIMARY, borderRadius: hs(10), paddingVertical: vs(11) },
  acceptBtnTxt: { fontSize: ms(14), fontWeight: "700", color: "#fff" },
  counterBtn: { flex: 1, flexDirection: "row", alignItems: "center", justifyContent: "center", gap: hs(5), backgroundColor: "#EFF6FF", borderRadius: hs(10), paddingVertical: vs(11), borderWidth: 1.5, borderColor: "#2563EB" },
  counterBtnTxt: { fontSize: ms(14), fontWeight: "700", color: "#2563EB" },
  rejectBtn: { flex: 1, flexDirection: "row", alignItems: "center", justifyContent: "center", gap: hs(5), backgroundColor: "#FEF2F2", borderRadius: hs(10), paddingVertical: vs(11), borderWidth: 1.5, borderColor: "#EF4444" },
  rejectBtnTxt: { fontSize: ms(14), fontWeight: "700", color: "#EF4444" },
  detailRow: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", backgroundColor: "#F5F0FF", borderRadius: hs(10), paddingHorizontal: hs(12), paddingVertical: vs(10) },
  detailRowTxt: { fontSize: ms(13), fontWeight: "600", color: "#7C3AED" },
  cardFooter: { paddingHorizontal: hs(16), paddingBottom: vs(10), alignItems: "flex-end" },
  footerTime: { fontSize: ms(10), color: "#BBB" },
});

/* ─────────────────── MOBILE STYLES ─────────────────── */
const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: BG },
  center: { flex: 1, alignItems: "center", justifyContent: "center" },

  header: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: hs(16),
    paddingVertical: vs(12),
    backgroundColor: "#fff",
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: BORDER,
    gap: hs(8),
  },
  backBtn: { width: hs(36), alignItems: "flex-start", justifyContent: "center" },
  backIcon: { width: hs(9), height: vs(16) },
  headerCenter: { flex: 1, flexDirection: "row", alignItems: "center", gap: hs(10) },
  headerAvatar: { width: hs(36), height: hs(36), borderRadius: hs(18) },
  headerTitle: { fontSize: ms(15), fontWeight: "700", color: "#111" },
  headerShop: { fontSize: ms(12), color: PRIMARY, marginTop: vs(1) },
  headerRight: { width: hs(36) },
  reservationBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: hs(4),
    borderWidth: 1.5,
    borderColor: PRIMARY,
    borderRadius: hs(16),
    paddingHorizontal: hs(8),
    paddingVertical: vs(5),
  },
  reservationBtnIcon: { width: hs(14), height: hs(14) },
  reservationBtnText: { fontSize: ms(11), fontWeight: "600", color: PRIMARY },

  msgScroll: { flex: 1 },
  msgContent: { paddingHorizontal: hs(16), paddingVertical: vs(16), gap: vs(4) },

  dateSep: { flexDirection: "row", alignItems: "center", marginVertical: vs(14), gap: hs(8) },
  dateSepLine: { flex: 1, height: 1, backgroundColor: "#E4E6EA" },
  dateSepPill: { backgroundColor: "#EFEFEF", borderRadius: hs(20), paddingHorizontal: hs(12), paddingVertical: vs(4) },
  dateSepText: { fontSize: ms(11), fontWeight: "600", color: "#888" },

  systemRow: { flexDirection: "row", gap: hs(8), marginVertical: vs(6), alignItems: "flex-start" },
  systemIcon: { width: hs(36), height: hs(36), borderRadius: hs(18), backgroundColor: PRIMARY, alignItems: "center", justifyContent: "center", flexShrink: 0, marginTop: vs(2) },
  systemIconImg: { width: hs(20), height: hs(20) },
  systemBodyWrap: { flex: 1, gap: vs(4), maxWidth: "80%" },
  systemBody: { backgroundColor: "#fff", borderRadius: hs(14), borderTopLeftRadius: hs(4), padding: hs(14), gap: vs(12), shadowColor: "#000", shadowOffset: { width: 0, height: 1 }, shadowOpacity: 0.06, shadowRadius: 4, elevation: 1 },
  systemText: { fontSize: ms(14), color: "#111", lineHeight: ms(22) },
  systemBtn: { borderWidth: 1.5, borderColor: PRIMARY, borderRadius: hs(8), paddingVertical: vs(9), alignItems: "center" },
  systemBtnText: { fontSize: ms(14), fontWeight: "600", color: PRIMARY },
  timeTextSystem: { fontSize: ms(11), color: "#AAAAAA", alignSelf: "flex-end" },

  rowRight: { flexDirection: "row", alignItems: "flex-end", justifyContent: "flex-end", gap: hs(6), marginVertical: vs(2) },
  rowLeft: { flexDirection: "row", alignItems: "flex-start", gap: hs(8), marginVertical: vs(2) },
  leftBubbleCol: { gap: vs(4) },
  bubbleMine: { backgroundColor: PRIMARY, borderRadius: hs(18), borderBottomRightRadius: hs(4), paddingHorizontal: hs(14), paddingVertical: vs(11), maxWidth: hs(240) },
  bubbleMineText: { fontSize: ms(14), color: "#fff", lineHeight: ms(21) },
  bubbleTheirs: { backgroundColor: "#fff", borderRadius: hs(18), borderTopLeftRadius: hs(4), paddingHorizontal: hs(14), paddingVertical: vs(11), maxWidth: hs(240), shadowColor: "#000", shadowOffset: { width: 0, height: 1 }, shadowOpacity: 0.06, shadowRadius: 3, elevation: 1 },
  bubbleTheirsText: { fontSize: ms(14), color: "#111", lineHeight: ms(21) },
  timeText: { fontSize: ms(11), color: "#AAAAAA", marginBottom: vs(4), flexShrink: 0 },
  unreadCount: { fontSize: ms(11), color: "#F5C518", fontWeight: "700", lineHeight: ms(14) },
  timeTextLeft: { fontSize: ms(11), color: "#AAAAAA" },
  msgAvatar: { width: hs(36), height: hs(36), flexShrink: 0, marginTop: vs(2) },
  msgAvatarImg: { width: hs(36), height: hs(36), borderRadius: hs(18) },
  chatImage: { width: hs(180), height: hs(180), borderRadius: hs(12), backgroundColor: "#E4E6EA" },
  chatImagePressable: { ...(Platform.OS === "web" ? { cursor: "pointer" } : {}) },

  inputBar: { flexDirection: "row", alignItems: "center", paddingHorizontal: hs(12), paddingTop: vs(10), backgroundColor: "#fff", borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: BORDER, gap: hs(8) },
  textInput: { flex: 1, minHeight: vs(44), maxHeight: vs(120), borderRadius: hs(22), backgroundColor: "#F5F6F8", paddingHorizontal: hs(18), paddingVertical: vs(12), fontSize: ms(14), color: "#111", ...(Platform.OS === "web" ? { outlineStyle: "none" } : {}) } as TextStyle,
  inputIconBtn: { alignItems: "center", justifyContent: "center", flexShrink: 0 },
  inputIcon: { width: hs(26), height: hs(26) },
  sendIcon: { width: hs(24), height: hs(24) },

  reviewBar: { backgroundColor: "#F0FBF4", borderTopWidth: 1, borderTopColor: "#C8EDD8", paddingHorizontal: hs(16), paddingVertical: vs(12), flexDirection: "row", alignItems: "center", gap: hs(12) },
  reviewBarTxt: { flex: 1, fontSize: ms(13), color: "#2A5C3F", lineHeight: ms(19) },
  reviewBarBtn: { backgroundColor: PRIMARY, borderRadius: hs(10), paddingHorizontal: hs(14), paddingVertical: vs(9) },
  reviewBarBtnTxt: { color: "#fff", fontSize: ms(13), fontWeight: "700" },

  stepToggleBtn: { alignSelf: "center", paddingVertical: vs(4), paddingHorizontal: hs(12), marginTop: vs(2), marginBottom: vs(6) },
  stepToggleTxt: { fontSize: ms(12), color: "#888", textDecorationLine: "underline" },
  stepHistoryList: { marginHorizontal: hs(24), backgroundColor: "#F7F7F7", borderRadius: hs(8), paddingHorizontal: hs(12), paddingVertical: vs(8), marginBottom: vs(8), gap: vs(4) },
  stepHistoryItem: { fontSize: ms(12), color: "#666", lineHeight: ms(18) },

  modalOverlay: { flex: 1, backgroundColor: "rgba(0,0,0,0.4)", justifyContent: "flex-end" },
  modalSheet: { backgroundColor: "#fff", borderTopLeftRadius: hs(20), borderTopRightRadius: hs(20), padding: hs(24), gap: vs(14) },
  modalHeader: { flexDirection: "row", alignItems: "center", justifyContent: "space-between" },
  modalTitle: { fontSize: ms(18), fontWeight: "700", color: "#1A1A1A" },
  detailRow: { flexDirection: "row", alignItems: "center", justifyContent: "space-between" },
  detailLabel: { fontSize: ms(13), color: "#888", fontWeight: "500" },
  detailValue: { fontSize: ms(14), color: "#1A1A1A", fontWeight: "600" },
  quoteAmountRow: { flexDirection: "row", alignItems: "center", borderWidth: 1, borderColor: "#E4E6EA", borderRadius: hs(10), paddingHorizontal: hs(14), paddingVertical: vs(12), gap: hs(4) },
  quoteWonPrefix: { fontSize: ms(18), fontWeight: "700", color: "#2563EB" },
  quoteAmountInput: { flex: 1, fontSize: ms(20), fontWeight: "700", color: "#1A1A1A", padding: 0, margin: 0 },
  quoteParsedAmount: { fontSize: ms(13), color: "#888", fontWeight: "500" },
  modalSubmitBtn: { backgroundColor: PRIMARY, borderRadius: hs(12), paddingVertical: vs(14), alignItems: "center" },
  modalSubmitBtnDisabled: { backgroundColor: "#C8EDD8" },
  modalSubmitTxt: { fontSize: ms(16), fontWeight: "700", color: "#fff" },

  resModalSheet: { backgroundColor: "#fff", borderTopLeftRadius: hs(20), borderTopRightRadius: hs(20), paddingTop: vs(10), paddingHorizontal: hs(20), paddingBottom: vs(32), marginTop: "auto" },
  resModalHandle: { width: hs(40), height: vs(4), borderRadius: hs(2), backgroundColor: "#DDD", alignSelf: "center", marginBottom: vs(14) },
  resModalHeader: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", marginBottom: vs(16) },
  resModalTitle: { fontSize: ms(17), fontWeight: "700", color: "#111" },
  resModalClose: { padding: hs(4) },
  resModalEmpty: { textAlign: "center", color: "#888", paddingVertical: vs(32), fontSize: ms(14) },
  resItem: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", paddingVertical: vs(14) },
  resItemBorder: { borderBottomWidth: 1, borderBottomColor: BORDER },
  resItemLeft: { flex: 1, marginRight: hs(10) },
  resItemRight: { alignItems: "flex-end" },
  resItemTitle: { fontSize: ms(14), fontWeight: "600", color: "#111", marginBottom: vs(3) },
  resItemDate: { fontSize: ms(12), color: "#666" },
  resItemPrice: { fontSize: ms(12), fontWeight: "600", color: "#111", marginTop: vs(3) },
  resStatusBadge: { borderRadius: hs(10), paddingHorizontal: hs(9), paddingVertical: vs(3) },
  resStatusText: { fontSize: ms(11), fontWeight: "700" },

  lightboxOverlay: { flex: 1, backgroundColor: "rgba(0,0,0,0.92)", alignItems: "center", justifyContent: "center" },
  lightboxCloseBtn: { position: "absolute", top: 50, right: 20, zIndex: 10, backgroundColor: "rgba(255,255,255,0.15)", borderRadius: 20, width: 40, height: 40, alignItems: "center", justifyContent: "center" },
  lightboxCloseTxt: { color: "#fff", fontSize: 18, fontWeight: "700" },
  lightboxImage: { width: "90%", height: "80%" },
});

/* ─────────────────── DESKTOP STYLES ─────────────────── */
const dStyles = StyleSheet.create({
  sidebar: { width: 300, backgroundColor: "#fff", borderRightWidth: 1, borderRightColor: BORDER, flexDirection: "column" },
  sidebarHeader: { paddingHorizontal: 20, paddingVertical: 18, borderBottomWidth: 1, borderBottomColor: "#F0F0F0" },
  sidebarTitle: { fontSize: 18, fontWeight: "800", color: "#111" },
  sidebarRow: { flexDirection: "row", alignItems: "center", gap: 12, paddingHorizontal: 16, paddingVertical: 14, borderBottomWidth: 1, borderBottomColor: "#F5F5F5" },
  sidebarRowActive: { backgroundColor: "#F0FBF4" },
  sidebarAvatar: { width: 40, height: 40, borderRadius: 20, backgroundColor: "#EEE", overflow: "hidden", alignItems: "center", justifyContent: "center", flexShrink: 0 },
  sidebarName: { fontSize: 14, fontWeight: "700", color: "#111", flex: 1 },
  sidebarTime: { fontSize: 11, color: "#BBB", flexShrink: 0 },
  sidebarMsg: { fontSize: 12, color: "#888" },
  sidebarBadge: { backgroundColor: PRIMARY, borderRadius: 10, minWidth: 18, height: 18, alignItems: "center", justifyContent: "center", paddingHorizontal: 4, flexShrink: 0 },
  sidebarBadgeTxt: { fontSize: 10, fontWeight: "700", color: "#fff" },

  chatPane: { flex: 1, flexDirection: "column", padding: 24, backgroundColor: BG },
  chatHeader: { flexDirection: "row", alignItems: "center", gap: 14, marginBottom: 20 },
  chatHeaderAvatar: { width: 44, height: 44, borderRadius: 22 },
  chatTitle: { fontSize: 18, fontWeight: "800", color: "#111" },
  chatShop: { fontSize: 13, color: PRIMARY, marginTop: 2 },
  reservationBtn: { flexDirection: "row", alignItems: "center", gap: 6, backgroundColor: "#EDF7F1", borderRadius: 10, paddingHorizontal: 14, paddingVertical: 8 },
  reservationBtnText: { fontSize: 13, fontWeight: "600", color: PRIMARY },
  chatCard: { flex: 1, backgroundColor: "#fff", borderRadius: 20, borderWidth: 1, borderColor: "#E0E2E6", overflow: "hidden", shadowColor: "#000", shadowOffset: { width: 0, height: 2 }, shadowOpacity: 0.05, shadowRadius: 8 },
  center: { flex: 1, alignItems: "center", justifyContent: "center" },
  reviewBar: { backgroundColor: "#F0FBF4", borderTopWidth: 1, borderTopColor: "#C8EDD8", paddingHorizontal: 20, paddingVertical: 12, flexDirection: "row", alignItems: "center", gap: 14 },
  reviewBarTxt: { flex: 1, fontSize: 13, color: "#2A5C3F" },
  reviewBarBtn: { backgroundColor: PRIMARY, borderRadius: 10, paddingHorizontal: 16, paddingVertical: 9 },
  reviewBarBtnTxt: { color: "#fff", fontSize: 13, fontWeight: "700" },
});
