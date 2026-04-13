import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import * as ImagePicker from "expo-image-picker";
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
import { router, useLocalSearchParams } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useAuth } from "@/contexts/AuthContext";
import { Feather } from "@expo/vector-icons";
import { hs, vs, ms, useResponsive } from "@/utils/responsive";
import { DesktopShell } from "@/components/DesktopShell";
import { getApiBaseUrl } from "@/utils/api";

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
  const BASE_URL = getApiBaseUrl();
  const { isDesktop } = useResponsive();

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
  const [sidebarRooms, setSidebarRooms] = useState<ChatRoom[]>([]);
  const [lightboxUrl, setLightboxUrl] = useState<string | null>(null);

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
      fetch(`${BASE_URL}/expert/chat/rooms/${roomId}/read`, {
        method: "PATCH",
        headers: { Authorization: `Bearer ${token}` },
      }).catch(() => {});
    } catch {
      if (!silent) setLoading(false);
    }
  }, [roomId, token, BASE_URL]);

  useEffect(() => {
    fetchMessages();
    pollRef.current = setInterval(() => fetchMessages(true), POLL_MS);
    if (Platform.OS === "web") {
      const onFocus = () => { if (document.visibilityState === "visible") fetchMessages(true); };
      document.addEventListener("visibilitychange", onFocus);
      return () => {
        if (pollRef.current) clearInterval(pollRef.current);
        document.removeEventListener("visibilitychange", onFocus);
      };
    }
    return () => {
      if (pollRef.current) clearInterval(pollRef.current);
    };
  }, [fetchMessages]);

  useEffect(() => {
    if (messages.length > 0) {
      setTimeout(() => scrollRef.current?.scrollToEnd({ animated: false }), 80);
    }
  }, [messages.length]);

  useEffect(() => {
    if (!isDesktop || !token) return;
    const fetchRooms = async () => {
      try {
        const res = await fetch(`${BASE_URL}/expert/chat/rooms`, {
          headers: { Authorization: `Bearer ${token}` },
        });
        if (res.ok) {
          const data = await res.json();
          setSidebarRooms(Array.isArray(data) ? data : (data.chatRooms ?? []));
        }
      } catch {}
    };
    fetchRooms();
    const id = setInterval(fetchRooms, 3000);
    return () => clearInterval(id);
  }, [isDesktop, token, BASE_URL]);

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

  const openReservationsModal = async () => {
    setReservationsModalVisible(true);
    setReservationsLoading(true);
    try {
      const res = await fetch(`${BASE_URL}/expert/chat/rooms/${roomId}/reservations`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (!res.ok) return;
      const data = await res.json();
      setReservationsList(data.reservations ?? []);
    } catch { /* ignore */ } finally {
      setReservationsLoading(false);
    }
  };

  const openImagePicker = async () => {
    if (Platform.OS !== "web") {
      const { status } = await ImagePicker.requestMediaLibraryPermissionsAsync();
      if (status !== "granted") {
        Alert.alert("권한 필요", "사진 라이브러리 접근 권한이 필요합니다.");
        return;
      }
      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ImagePicker.MediaTypeOptions.Images,
        quality: 0.8,
        base64: true,
      });
      if (result.canceled || !result.assets[0]) return;
      const asset = result.assets[0];
      const base64 = asset.base64;
      const mimeType = asset.mimeType ?? "image/jpeg";
      setUploading(true);
      try {
        const uploadRes = await fetch(`${BASE_URL}/expert/upload`, {
          method: "POST",
          headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
          body: JSON.stringify({ data: base64, mimeType }),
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
      } finally {
        setUploading(false);
      }
      return;
    }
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

  const handleAcceptOffer = async (offerId: number) => {
    if (offerActionLoading) return;
    setOfferActionLoading(true);
    try {
      const res = await fetch(`${BASE_URL}/expert/chat/rooms/${roomId}/offer/${offerId}/accept`, {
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
    if (!pendingOfferId || offerActionLoading) return;
    const amount = parseInt(counterAmountStr.replace(/[^0-9]/g, ""), 10);
    if (!amount || amount <= 0) {
      Alert.alert("알림", "역제안 금액을 입력해주세요.");
      return;
    }
    setOfferActionLoading(true);
    try {
      const res = await fetch(`${BASE_URL}/expert/chat/rooms/${roomId}/offer/${pendingOfferId}/counter`, {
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
    const amount = parseInt(quoteAmountStr.replace(/[^0-9]/g, ""), 10);
    if (!amount || amount <= 0) {
      Alert.alert("알림", "견적 금액을 입력해주세요.");
      return;
    }
    setQuoteSubmitting(true);
    try {
      const res = await fetch(`${BASE_URL}/expert/chat/rooms/${roomId}/offer`, {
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

  if (isDesktop) {
    return (
      <DesktopShell fullBleed>
        <View style={dStyles.splitLayout}>
          {/* LEFT SIDEBAR — room list */}
          <View style={dStyles.sidebar}>
            <View style={dStyles.sidebarHeader}>
              <Text style={dStyles.sidebarTitle}>채팅</Text>
            </View>
            <ScrollView showsVerticalScrollIndicator={false} style={{ flex: 1 }}>
              {sidebarRooms.length === 0 ? (
                <View style={{ alignItems: "center", paddingVertical: 40 }}>
                  <Text style={{ fontSize: 13, color: "#BBB" }}>채팅방이 없습니다</Text>
                </View>
              ) : sidebarRooms.map((r) => (
                <Pressable
                  key={r.id}
                  style={[dStyles.sidebarRow, Number(roomId) === r.id && dStyles.sidebarRowActive]}
                  onPress={() => router.replace(`/chat/${r.id}` as never)}
                >
                  <View style={dStyles.sidebarAvatar}>
                    <Image source={require("../../assets/images/icon-profile-placeholder.png")} style={{ width: 32, height: 32, borderRadius: 16 }} resizeMode="cover" />
                  </View>
                  <View style={{ flex: 1, gap: 2 }}>
                    <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center" }}>
                      <Text style={dStyles.sidebarName} numberOfLines={1}>{r.userName ? `${r.userName} 님` : "이용자"}</Text>
                      <Text style={dStyles.sidebarTime}>{r.lastMessageAt ? fmtTime(r.lastMessageAt) : ""}</Text>
                    </View>
                    <Text style={dStyles.sidebarMsg} numberOfLines={1}>{r.lastMessage ?? "대화를 시작해보세요"}</Text>
                  </View>
                  {r.expertUnreadCount > 0 && (
                    <View style={dStyles.sidebarBadge}>
                      <Text style={dStyles.sidebarBadgeTxt}>{r.expertUnreadCount > 9 ? "9+" : r.expertUnreadCount}</Text>
                    </View>
                  )}
                </Pressable>
              ))}
            </ScrollView>
          </View>

          {/* RIGHT — chat pane */}
          <View style={dStyles.chatPane}>
            {/* Desktop chat header row */}
            <View style={dStyles.chatHeader}>
              <Text style={dStyles.chatTitle}>{headerName}</Text>
              {room && room.reservationCount > 0 && (
                <Pressable style={dStyles.reservationBtn} onPress={openReservationsModal}>
                  <Text style={dStyles.reservationBtnText}>예약 내역 확인</Text>
                  {room.reservationCount > 1 && (
                    <View style={dStyles.countBadge}>
                      <Text style={dStyles.countBadgeText}>{room.reservationCount}</Text>
                    </View>
                  )}
                </Pressable>
              )}
            </View>

            {/* Chat area as a card */}
            <View style={dStyles.chatCard}>
          {/* Messages */}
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
              {(() => {
                return messages.map((msg, idx) => {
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
                        <View style={styles.dateSep}>
                          <View style={styles.dateSepLine} />
                          <View style={styles.dateSepPill}>
                            <Text style={styles.dateSepText}>{fmtDate(msg.createdAt)}</Text>
                          </View>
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
                          sentOffer={sentOfferMsg}
                          onWriteOffer={() => openQuoteSheet(msg.metadata as QuoteRequestMeta | null)}
                          onAcceptOffer={handleAcceptOffer}
                          onCounterOffer={openCounterModal}
                          offerActionLoading={offerActionLoading}
                        />
                      ) : isPriceOffer ? null
                      : isMine ? (
                        <View style={styles.rowRight}>
                          <View style={{ flexDirection: "row", alignItems: "flex-end", gap: hs(3) }}>
                            {!msg.isRead && <Text style={styles.unreadCount}>1</Text>}
                            <Text style={styles.timeText}>{fmtTime(msg.createdAt)}</Text>
                          </View>
                          {msg.msgType === "IMAGE" ? (
                            <Pressable onPress={() => setLightboxUrl(msg.content)} style={styles.chatImagePressable}>
                              <Image source={{ uri: msg.content }} style={styles.chatImage} resizeMode="cover" />
                            </Pressable>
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
                              <Pressable onPress={() => setLightboxUrl(msg.content)} style={styles.chatImagePressable}>
                                <Image source={{ uri: msg.content }} style={styles.chatImage} resizeMode="cover" />
                              </Pressable>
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
                });
              })()}
              <View style={{ height: 8 }} />
            </ScrollView>
          )}

          {/* Input bar */}
          <View style={dStyles.inputBar}>
            <TextInput
              style={dStyles.textInput}
              placeholder="내용을 입력하세요"
              placeholderTextColor="#AAAAAA"
              value={input}
              onChangeText={setInput}
              multiline
              maxLength={500}
            />
            <Pressable onPress={openImagePicker} hitSlop={8} disabled={uploading || sending} style={dStyles.inputIconBtn}>
              {uploading ? (
                <ActivityIndicator size="small" color={PRIMARY} />
              ) : (
                <Image source={require("../../assets/images/icon-chat-image.png")} style={styles.inputIcon} resizeMode="contain" />
              )}
            </Pressable>
            <Pressable onPress={sendMessage} hitSlop={8} disabled={!input.trim() || sending || uploading} style={dStyles.inputIconBtn}>
              {sending ? (
                <ActivityIndicator size="small" color={PRIMARY} />
              ) : (
                <Image source={require("../../assets/images/icon-chat-send.png")} style={styles.sendIcon} resizeMode="contain" />
              )}
            </Pressable>
          </View>
        </View>
            </View>{/* /chatPane */}
          </View>{/* /splitLayout */}

        {/* Modals — same as mobile */}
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
                        onPress={() => { setReservationsModalVisible(false); router.push(`/reservation/${rsv.id}`); }}
                      >
                        <View style={styles.resItemLeft}>
                          <Text style={styles.resItemTitle} numberOfLines={1}>{rsv.serviceTitle || "서비스"}</Text>
                          <Text style={styles.resItemDate}>{scheduledText}</Text>
                          {rsv.totalPrice != null && (
                            <Text style={styles.resItemPrice}>{rsv.totalPrice.toLocaleString("ko-KR")}원</Text>
                          )}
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

        <Modal visible={quoteSheetVisible} transparent animationType="slide" onRequestClose={() => setQuoteSheetVisible(false)}>
          <Pressable style={styles.modalOverlay} onPress={() => setQuoteSheetVisible(false)}>
            <Pressable style={styles.modalSheet} onPress={e => e.stopPropagation()}>
              <View style={styles.quoteSheetHeader}>
                <View style={styles.quoteSheetTitleRow}>
                  <Feather name="file-text" size={18} color="#7C3AED" />
                  <Text style={styles.quoteSheetTitle}>견적서 작성</Text>
                </View>
                <Pressable onPress={() => setQuoteSheetVisible(false)} hitSlop={12}>
                  <Feather name="x" size={20} color="#888" />
                </Pressable>
              </View>
              {quotePrefillMeta && (
                <View style={styles.quoteContextBox}>
                  <Text style={styles.quoteContextService} numberOfLines={1}>{quotePrefillMeta.serviceTitle}</Text>
                  <Text style={styles.quoteContextSub}>
                    {quotePrefillMeta.priceType === "QUOTE" ? "전문가 견적 후 확정" : `${quotePrefillMeta.priceMin.toLocaleString("ko-KR")}원~`}
                  </Text>
                </View>
              )}
              <View style={styles.quoteFieldRow}>
                <Text style={styles.quoteFieldLabel}>견적 금액</Text>
                <View style={styles.quoteAmountRow}>
                  <Text style={styles.quoteWonPrefix}>₩</Text>
                  <TextInput
                    style={styles.quoteAmountInput}
                    placeholder="금액 입력"
                    placeholderTextColor="#BBB"
                    keyboardType="numeric"
                    value={quoteAmountStr}
                    onChangeText={v => setQuoteAmountStr(v.replace(/[^0-9]/g, ""))}
                  />
                  {quoteAmountStr.length > 0 && (
                    <Text style={styles.quoteParsedAmount}>
                      {parseInt(quoteAmountStr, 10).toLocaleString("ko-KR")}원
                    </Text>
                  )}
                </View>
              </View>
              <View style={styles.quoteFieldRow}>
                <Text style={styles.quoteFieldLabel}>예상 소요기간 <Text style={styles.quoteOptional}>(선택)</Text></Text>
                <TextInput
                  style={styles.modalInput}
                  placeholder="예: 3일, 1주일"
                  placeholderTextColor="#BBB"
                  value={quotePeriod}
                  onChangeText={setQuotePeriod}
                />
              </View>
              <View style={styles.quoteFieldRow}>
                <Text style={styles.quoteFieldLabel}>메모 <Text style={styles.quoteOptional}>(선택)</Text></Text>
                <TextInput
                  style={[styles.modalInput, { height: 72 }]}
                  placeholder="수선 내용, 소재, 주의사항 등"
                  placeholderTextColor="#BBB"
                  multiline
                  value={quoteDesc}
                  onChangeText={setQuoteDesc}
                />
              </View>
              <Pressable
                style={[styles.modalSubmitBtn, (!quoteAmountStr || quoteSubmitting) && styles.modalSubmitBtnDisabled]}
                onPress={submitQuote}
                disabled={!quoteAmountStr || quoteSubmitting}
              >
                {quoteSubmitting
                  ? <ActivityIndicator color="#fff" />
                  : (
                    <View style={{ flexDirection: "row", alignItems: "center", gap: 6 }}>
                      <Feather name="send" size={15} color="#fff" />
                      <Text style={styles.modalSubmitTxt}>견적서 보내기</Text>
                    </View>
                  )}
              </Pressable>
            </Pressable>
          </Pressable>
        </Modal>

        <Modal visible={counterModalVisible} transparent animationType="slide" onRequestClose={() => setCounterModalVisible(false)}>
          <KeyboardAvoidingView behavior={Platform.OS === "ios" ? "padding" : undefined} style={{ flex: 1 }}>
          <Pressable style={styles.modalOverlay} onPress={() => setCounterModalVisible(false)}>
            <Pressable style={[styles.modalSheet, { maxHeight: 360 }]} onPress={e => e.stopPropagation()}>
              <View style={styles.quoteSheetHeader}>
                <Text style={[styles.quoteSheetTitle, { color: "#111" }]}>역제안 금액</Text>
                <Pressable onPress={() => setCounterModalVisible(false)} hitSlop={12}>
                  <Feather name="x" size={20} color="#888" />
                </Pressable>
              </View>
              <View style={styles.quoteFieldRow}>
                <Text style={styles.quoteFieldLabel}>역제안 금액</Text>
                <View style={styles.quoteAmountRow}>
                  <Text style={styles.quoteWonPrefix}>₩</Text>
                  <TextInput
                    style={styles.quoteAmountInput}
                    placeholder="금액 입력"
                    placeholderTextColor="#BBB"
                    keyboardType="numeric"
                    value={counterAmountStr}
                    onChangeText={v => setCounterAmountStr(v.replace(/[^0-9]/g, ""))}
                  />
                </View>
              </View>
              <Pressable
                style={[styles.modalSubmitBtn, (!counterAmountStr || offerActionLoading) && styles.modalSubmitBtnDisabled]}
                onPress={submitCounterOffer}
                disabled={!counterAmountStr || offerActionLoading}
              >
                {offerActionLoading
                  ? <ActivityIndicator color="#fff" />
                  : <Text style={styles.modalSubmitTxt}>역제안 보내기</Text>}
              </Pressable>
            </Pressable>
          </Pressable>
          </KeyboardAvoidingView>
        </Modal>
      </DesktopShell>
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

        {room && room.reservationCount > 0 ? (
          <Pressable
            style={styles.reservationBtn}
            onPress={openReservationsModal}
          >
            <Image
              source={require("../../assets/images/icon-chat-reservation.png")}
              style={styles.reservationBtnIcon}
              resizeMode="contain"
            />
            <Text style={styles.reservationBtnText}>예약 내역 확인</Text>
            {room.reservationCount > 1 && (
              <View style={styles.reservationCountBadge}>
                <Text style={styles.reservationCountText}>{room.reservationCount}</Text>
              </View>
            )}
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
          {(() => {
            return messages.map((msg, idx) => {
            const prev = messages[idx - 1];
            const showDate = !prev || !isSameDay(prev.createdAt, msg.createdAt);
            const isSystem = msg.senderType === "SYSTEM" || msg.msgType === "SYSTEM" || msg.msgType === "NOTIFICATION";
            const isPriceOffer = msg.msgType === "PRICE_OFFER";
            const isQuoteRequest = msg.msgType === "QUOTE_REQUEST";
            const isMine = msg.senderType === "EXPERT";

            // 단계 변경 알림 그룹핑
            const stepMeta = msg.metadata as { repairStep?: string; reservationId?: number } | null;
            const isStepNotif = msg.msgType === "NOTIFICATION" && !!stepMeta?.repairStep && stepMeta?.reservationId != null;
            const isActiveStepNotif = isStepNotif && stepMsgGroups.activeIds.has(msg.id);
            const isCollapsedStepNotif = isStepNotif && !isActiveStepNotif;
            if (isCollapsedStepNotif) return null;

            // 이 견적요청 이후 최신 PRICE_OFFER 메시지 탐색 (이용자 수락/역제안/거절 포함)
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
                  <View style={styles.dateSep}>
                    <View style={styles.dateSepLine} />
                    <View style={styles.dateSepPill}>
                      <Text style={styles.dateSepText}>{fmtDate(msg.createdAt)}</Text>
                    </View>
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
                    sentOffer={sentOfferMsg}
                    onWriteOffer={() => openQuoteSheet(msg.metadata as QuoteRequestMeta | null)}
                    onAcceptOffer={handleAcceptOffer}
                    onCounterOffer={openCounterModal}
                    offerActionLoading={offerActionLoading}
                  />
                ) : isPriceOffer ? null
                : isMine ? (
                  <View style={styles.rowRight}>
                    <View style={{ flexDirection: "row", alignItems: "flex-end", gap: hs(3) }}>
                      {!msg.isRead && <Text style={styles.unreadCount}>1</Text>}
                      <Text style={styles.timeText}>{fmtTime(msg.createdAt)}</Text>
                    </View>
                    {msg.msgType === "IMAGE" ? (
                      <Pressable onPress={() => setLightboxUrl(msg.content)} style={styles.chatImagePressable}>
                        <Image source={{ uri: msg.content }} style={styles.chatImage} resizeMode="cover" />
                      </Pressable>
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
                        <Pressable onPress={() => setLightboxUrl(msg.content)} style={styles.chatImagePressable}>
                          <Image source={{ uri: msg.content }} style={styles.chatImage} resizeMode="cover" />
                        </Pressable>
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
          });
          })()}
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

      {/* RESERVATIONS LIST MODAL */}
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
                      onPress={() => { setReservationsModalVisible(false); router.push(`/reservation/${rsv.id}`); }}
                    >
                      <View style={styles.resItemLeft}>
                        <Text style={styles.resItemTitle} numberOfLines={1}>{rsv.serviceTitle || "서비스"}</Text>
                        <Text style={styles.resItemDate}>{scheduledText}</Text>
                        {rsv.totalPrice != null && (
                          <Text style={styles.resItemPrice}>{rsv.totalPrice.toLocaleString("ko-KR")}원</Text>
                        )}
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

      {/* QUOTE SHEET */}
      <Modal visible={quoteSheetVisible} transparent animationType="slide" onRequestClose={() => setQuoteSheetVisible(false)}>
        <Pressable style={styles.modalOverlay} onPress={() => setQuoteSheetVisible(false)}>
          <Pressable style={styles.modalSheet} onPress={e => e.stopPropagation()}>
            <View style={styles.quoteSheetHeader}>
              <View style={styles.quoteSheetTitleRow}>
                <Feather name="file-text" size={18} color="#7C3AED" />
                <Text style={styles.quoteSheetTitle}>견적서 작성</Text>
              </View>
              <Pressable onPress={() => setQuoteSheetVisible(false)} hitSlop={12}>
                <Feather name="x" size={20} color="#888" />
              </Pressable>
            </View>

            {quotePrefillMeta && (
              <View style={styles.quoteContextBox}>
                <Text style={styles.quoteContextService} numberOfLines={1}>{quotePrefillMeta.serviceTitle}</Text>
                <Text style={styles.quoteContextSub}>
                  {quotePrefillMeta.priceType === "QUOTE" ? "전문가 견적 후 확정" : `${quotePrefillMeta.priceMin.toLocaleString("ko-KR")}원~`}
                </Text>
              </View>
            )}

            <View style={styles.quoteFieldRow}>
              <Text style={styles.quoteFieldLabel}>견적 금액</Text>
              <View style={styles.quoteAmountRow}>
                <Text style={styles.quoteWonPrefix}>₩</Text>
                <TextInput
                  style={styles.quoteAmountInput}
                  placeholder="금액 입력"
                  placeholderTextColor="#BBB"
                  keyboardType="numeric"
                  value={quoteAmountStr}
                  onChangeText={v => setQuoteAmountStr(v.replace(/[^0-9]/g, ""))}
                />
                {quoteAmountStr.length > 0 && (
                  <Text style={styles.quoteParsedAmount}>
                    {parseInt(quoteAmountStr, 10).toLocaleString("ko-KR")}원
                  </Text>
                )}
              </View>
            </View>

            <View style={styles.quoteFieldRow}>
              <Text style={styles.quoteFieldLabel}>예상 소요기간 <Text style={styles.quoteOptional}>(선택)</Text></Text>
              <TextInput
                style={styles.modalInput}
                placeholder="예: 3일, 1주일"
                placeholderTextColor="#BBB"
                value={quotePeriod}
                onChangeText={setQuotePeriod}
              />
            </View>

            <View style={styles.quoteFieldRow}>
              <Text style={styles.quoteFieldLabel}>메모 <Text style={styles.quoteOptional}>(선택)</Text></Text>
              <TextInput
                style={[styles.modalInput, { height: 72 }]}
                placeholder="수선 내용, 소재, 주의사항 등"
                placeholderTextColor="#BBB"
                multiline
                value={quoteDesc}
                onChangeText={setQuoteDesc}
              />
            </View>

            <Pressable
              style={[styles.modalSubmitBtn, (!quoteAmountStr || quoteSubmitting) && styles.modalSubmitBtnDisabled]}
              onPress={submitQuote}
              disabled={!quoteAmountStr || quoteSubmitting}
            >
              {quoteSubmitting
                ? <ActivityIndicator color="#fff" />
                : (
                  <View style={{ flexDirection: "row", alignItems: "center", gap: 6 }}>
                    <Feather name="send" size={15} color="#fff" />
                    <Text style={styles.modalSubmitTxt}>견적서 보내기</Text>
                  </View>
                )}
            </Pressable>
          </Pressable>
        </Pressable>
      </Modal>

      {/* 역제안 금액 입력 모달 */}
      <Modal visible={counterModalVisible} transparent animationType="slide" onRequestClose={() => setCounterModalVisible(false)}>
        <KeyboardAvoidingView behavior={Platform.OS === "ios" ? "padding" : undefined} style={{ flex: 1 }}>
        <Pressable style={styles.modalOverlay} onPress={() => setCounterModalVisible(false)}>
          <Pressable style={[styles.modalSheet, { gap: 16 }]} onPress={e => e.stopPropagation()}>
            <View style={styles.resModalHeader}>
              <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
                <Feather name="refresh-cw" size={18} color="#2563EB" />
                <Text style={[styles.quoteSheetTitle, { color: "#2563EB" }]}>역제안 금액 입력</Text>
              </View>
              <Pressable onPress={() => setCounterModalVisible(false)} hitSlop={12}>
                <Feather name="x" size={20} color="#888" />
              </Pressable>
            </View>

            <View style={styles.quoteFieldRow}>
              <Text style={styles.quoteFieldLabel}>제안 금액</Text>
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
                  <Text style={styles.quoteParsedAmount}>
                    {parseInt(counterAmountStr, 10).toLocaleString("ko-KR")}원
                  </Text>
                )}
              </View>
            </View>

            <Pressable
              style={[styles.modalSubmitBtn, { backgroundColor: "#2563EB" }, (!counterAmountStr || offerActionLoading) && styles.modalSubmitBtnDisabled]}
              onPress={submitCounterOffer}
              disabled={!counterAmountStr || offerActionLoading}
            >
              {offerActionLoading
                ? <ActivityIndicator color="#fff" />
                : (
                  <View style={{ flexDirection: "row", alignItems: "center", gap: 6 }}>
                    <Feather name="send" size={15} color="#fff" />
                    <Text style={styles.modalSubmitTxt}>역제안 전송</Text>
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
    </KeyboardAvoidingView>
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
  const [lightboxUrl, setLightboxUrl] = React.useState<string | null>(null);
  const [showOfferDetail, setShowOfferDetail] = React.useState(false);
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

            {/* 역제안 받았을 때 수락/역제안 액션 버튼 */}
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

      {/* 견적 상세보기 모달 */}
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
  categoryPill: {
    backgroundColor: "#EDE9FE",
    borderRadius: hs(10),
    paddingHorizontal: hs(8),
    paddingVertical: vs(3),
  },
  categoryPillTxt: { fontSize: ms(11), fontWeight: "700", color: "#7C3AED" },
  cardBody: { padding: hs(16), gap: vs(12) },
  serviceRow: { flexDirection: "row", gap: hs(12), alignItems: "flex-start" },
  serviceThumb: {
    width: hs(56),
    height: hs(56),
    borderRadius: hs(10),
    backgroundColor: "#E4E6EA",
    flexShrink: 0,
  },
  serviceInfo: { flex: 1, gap: vs(4) },
  serviceTitle: { fontSize: ms(15), fontWeight: "700", color: "#1A1A1A", lineHeight: ms(20) },
  servicePrice: { fontSize: ms(12), color: "#7C3AED", fontWeight: "600" },
  divider: { height: 1, backgroundColor: "#F0F1F3" },
  descBox: { flexDirection: "row", alignItems: "flex-start", gap: hs(8) },
  descTxt: { flex: 1, fontSize: ms(14), color: "#333", lineHeight: ms(20) },
  photoCountRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: hs(6),
    backgroundColor: "#F8F9FA",
    borderRadius: hs(8),
    paddingHorizontal: hs(10),
    paddingVertical: vs(7),
  },
  photoTxt: { fontSize: ms(12), color: "#888" },
  photoScroll: { marginHorizontal: -hs(4) },
  photoThumbRow: { flexDirection: "row", gap: hs(8), paddingHorizontal: hs(4), paddingVertical: vs(2) },
  photoThumb: {
    width: hs(80),
    height: hs(80),
    borderRadius: hs(10),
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
    height: "85%",
  },
  lightboxCloseBtn: { position: "absolute", top: 20, right: 20, zIndex: 10, width: 36, height: 36, borderRadius: 18, backgroundColor: "rgba(255,255,255,0.18)", alignItems: "center", justifyContent: "center" },
  lightboxCloseText: { color: "#fff", fontSize: 18, fontWeight: "700", lineHeight: 20 },
  writeOfferBtn: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: hs(6),
    backgroundColor: "#7C3AED",
    borderRadius: hs(10),
    paddingVertical: vs(11),
    marginTop: vs(4),
  },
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
  counterActionRow: {
    marginTop: vs(8),
    backgroundColor: "#EFF6FF",
    borderRadius: hs(10),
    borderWidth: 1,
    borderColor: "#BFDBFE",
    padding: hs(12),
    gap: vs(10),
  },
  counterAmountBox: { gap: vs(2) },
  counterAmountLabel: { fontSize: ms(11), color: "#6B7280", fontWeight: "500" },
  counterAmountValue: { fontSize: ms(16), fontWeight: "700", color: "#1D4ED8" },
  counterRoundTxt: { fontSize: ms(11), color: "#9CA3AF" },
  counterBtnRow: { flexDirection: "row", gap: hs(8) },
  acceptOfferBtn: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: hs(5),
    backgroundColor: "#16A34A",
    borderRadius: hs(8),
    paddingVertical: vs(9),
  },
  acceptOfferBtnTxt: { color: "#fff", fontSize: ms(13), fontWeight: "700" },
  counterOfferBtn: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: hs(5),
    backgroundColor: "#EFF6FF",
    borderRadius: hs(8),
    paddingVertical: vs(9),
    borderWidth: 1.5,
    borderColor: "#2563EB",
  },
  counterOfferBtnTxt: { color: "#2563EB", fontSize: ms(13), fontWeight: "700" },
  offerDetailOverlay: {
    flex: 1,
    backgroundColor: "rgba(0,0,0,0.45)",
    justifyContent: "flex-end",
  },
  offerDetailSheet: {
    backgroundColor: "#fff",
    borderTopLeftRadius: hs(20),
    borderTopRightRadius: hs(20),
    paddingBottom: vs(32),
  },
  offerDetailHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: hs(20),
    paddingVertical: vs(16),
    borderBottomWidth: 1,
    borderBottomColor: "#F0F1F3",
  },
  offerDetailTitle: { fontSize: ms(16), fontWeight: "700", color: "#1A1A1A" },
  offerDetailBody: { paddingHorizontal: hs(20), paddingTop: vs(12), gap: vs(14) },
  offerDetailRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  offerDetailLabel: { fontSize: ms(13), color: "#888", fontWeight: "500" },
  offerDetailValue: { fontSize: ms(14), color: "#1A1A1A", fontWeight: "600" },
  offerStatusPill: {
    borderRadius: hs(8),
    paddingHorizontal: hs(10),
    paddingVertical: vs(3),
  },
  offerStatusTxt: { fontSize: ms(12), fontWeight: "700" },
  cardFooter: {
    paddingHorizontal: hs(16),
    paddingBottom: vs(10),
    alignItems: "flex-end",
  },
  time: { fontSize: ms(10), color: "#BBB" },
});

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

function SystemBubble({ msg }: { msg: Message }) {
  const meta = msg.metadata as { reservationId?: number; actionLabel?: string } | null;
  const reservationId = meta?.reservationId;
  const label = meta?.actionLabel ?? "예약 상세보기";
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

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: "#fff" },
  center: { flex: 1, alignItems: "center", justifyContent: "center" },

  header: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: hs(16),
    paddingVertical: vs(14),
    backgroundColor: "#fff",
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: BORDER,
  },
  backBtn: { width: hs(36), alignItems: "flex-start", justifyContent: "center" },
  backIcon: { width: hs(9), height: vs(16) },
  headerTitle: { flex: 1, fontSize: ms(17), fontWeight: "700", color: "#111", textAlign: "center" },
  headerRight: { width: hs(36) },

  reservationBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: hs(5),
    borderWidth: 1.5,
    borderColor: PRIMARY,
    borderRadius: hs(20),
    paddingHorizontal: hs(10),
    paddingVertical: vs(6),
  },
  reservationBtnIcon: { width: hs(18), height: hs(18) },
  reservationBtnText: { fontSize: ms(12), fontWeight: "600", color: PRIMARY },
  reservationCountBadge: {
    backgroundColor: PRIMARY,
    borderRadius: hs(10),
    minWidth: hs(18),
    height: hs(18),
    paddingHorizontal: hs(4),
    alignItems: "center",
    justifyContent: "center",
  },
  reservationCountText: { fontSize: ms(11), fontWeight: "700", color: "#fff" },

  resModalSheet: {
    backgroundColor: "#fff",
    borderTopLeftRadius: hs(20),
    borderTopRightRadius: hs(20),
    paddingTop: vs(10),
    paddingHorizontal: hs(20),
    paddingBottom: vs(32),
    marginTop: "auto",
  },
  resModalHandle: {
    width: hs(40),
    height: vs(4),
    borderRadius: hs(2),
    backgroundColor: "#DDD",
    alignSelf: "center",
    marginBottom: vs(14),
  },
  resModalHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: vs(16),
  },
  resModalTitle: { fontSize: ms(17), fontWeight: "700", color: "#111" },
  resModalClose: { padding: hs(4) },
  resModalEmpty: { textAlign: "center", color: "#888", paddingVertical: vs(32), fontSize: ms(14) },
  resItem: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingVertical: vs(14),
  },
  resItemBorder: { borderBottomWidth: 1, borderBottomColor: BORDER },
  resItemLeft: { flex: 1, marginRight: hs(10) },
  resItemRight: { alignItems: "flex-end" },
  resItemTitle: { fontSize: ms(14), fontWeight: "600", color: "#111", marginBottom: vs(3) },
  resItemDate: { fontSize: ms(12), color: "#666" },
  resItemPrice: { fontSize: ms(12), fontWeight: "600", color: "#111", marginTop: vs(3) },
  resStatusBadge: { borderRadius: hs(10), paddingHorizontal: hs(9), paddingVertical: vs(3) },
  resStatusText: { fontSize: ms(11), fontWeight: "700" },

  msgScroll: { flex: 1, backgroundColor: BG },
  msgContent: { paddingHorizontal: hs(16), paddingVertical: vs(16), gap: vs(4) },

  dateSep: {
    flexDirection: "row",
    alignItems: "center",
    marginVertical: vs(14),
    gap: hs(8),
  },
  dateSepLine: { flex: 1, height: 1, backgroundColor: "#E4E6EA" },
  dateSepPill: {
    backgroundColor: "#EFEFEF",
    borderRadius: hs(20),
    paddingHorizontal: hs(12),
    paddingVertical: vs(4),
  },
  dateSepText: { fontSize: ms(11), fontWeight: "600", color: "#888" },

  systemRow: { flexDirection: "row", gap: hs(8), marginVertical: vs(6), alignItems: "flex-start" },
  systemIcon: {
    width: hs(36),
    height: hs(36),
    borderRadius: hs(18),
    backgroundColor: PRIMARY,
    alignItems: "center",
    justifyContent: "center",
    flexShrink: 0,
    marginTop: vs(2),
  },
  systemIconImg: { width: hs(20), height: hs(20) },
  systemBodyWrap: { flex: 1, gap: vs(4), maxWidth: "80%" },
  systemBody: {
    backgroundColor: "#fff",
    borderRadius: hs(14),
    borderTopLeftRadius: hs(4),
    padding: hs(14),
    gap: vs(12),
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.06,
    shadowRadius: 4,
    elevation: 1,
  },
  systemText: { fontSize: ms(14), color: "#111", lineHeight: ms(22) },
  systemBtn: {
    borderWidth: 1.5,
    borderColor: PRIMARY,
    borderRadius: hs(8),
    paddingVertical: vs(9),
    alignItems: "center",
  },
  systemBtnText: { fontSize: ms(14), fontWeight: "600", color: PRIMARY },
  timeTextSystem: { fontSize: ms(11), color: "#AAAAAA", alignSelf: "flex-end" },

  rowRight: {
    flexDirection: "row",
    alignItems: "flex-end",
    justifyContent: "flex-end",
    gap: hs(6),
    marginVertical: vs(2),
  },
  rowLeft: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: hs(8),
    marginVertical: vs(2),
  },
  leftBubbleCol: { gap: vs(4) },

  bubbleMine: {
    backgroundColor: PRIMARY,
    borderRadius: hs(18),
    borderBottomRightRadius: hs(4),
    paddingHorizontal: hs(14),
    paddingVertical: vs(11),
    maxWidth: hs(240),
  },
  bubbleMineText: { fontSize: ms(14), color: "#fff", lineHeight: ms(21) },
  bubbleTheirs: {
    backgroundColor: "#fff",
    borderRadius: hs(18),
    borderTopLeftRadius: hs(4),
    paddingHorizontal: hs(14),
    paddingVertical: vs(11),
    maxWidth: hs(240),
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.06,
    shadowRadius: 3,
    elevation: 1,
  },
  bubbleTheirsText: { fontSize: ms(14), color: "#111", lineHeight: ms(21) },

  timeText: { fontSize: ms(11), color: "#AAAAAA", marginBottom: vs(4), flexShrink: 0 },
  unreadCount: { fontSize: ms(11), color: "#F5C518", fontWeight: "700", lineHeight: ms(14) },
  timeTextLeft: { fontSize: ms(11), color: "#AAAAAA" },
  msgAvatar: { width: hs(36), height: hs(36), flexShrink: 0, marginTop: vs(2) },
  msgAvatarImg: { width: hs(36), height: hs(36), borderRadius: hs(18) },
  chatImage: { width: hs(180), height: hs(180), borderRadius: hs(12), backgroundColor: "#E4E6EA" },
  chatImagePressable: { cursor: "pointer" as any },

  inputBar: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: hs(12),
    paddingTop: vs(10),
    backgroundColor: "#fff",
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: BORDER,
    gap: hs(8),
  },
  textInput: {
    flex: 1,
    minHeight: vs(44),
    maxHeight: vs(120),
    borderRadius: hs(22),
    backgroundColor: "#F5F6F8",
    paddingHorizontal: hs(18),
    paddingVertical: vs(12),
    fontSize: ms(14),
    color: "#111",
    outlineStyle: "none" as any,
  },
  inputIconBtn: {
    alignItems: "center",
    justifyContent: "center",
    flexShrink: 0,
    outlineStyle: "none" as any,
  },
  inputIcon: { width: hs(26), height: hs(26) },
  sendIcon: { width: hs(24), height: hs(24) },

  modalOverlay: {
    flex: 1,
    backgroundColor: "rgba(0,0,0,0.4)",
    justifyContent: "flex-end",
  },
  modalSheet: {
    backgroundColor: "#fff",
    borderTopLeftRadius: hs(20),
    borderTopRightRadius: hs(20),
    padding: hs(24),
    gap: vs(12),
  },
  modalTitle: { fontSize: ms(18), fontWeight: "700", color: "#1A1A1A", marginBottom: vs(4) },
  modalLabel: { fontSize: ms(13), fontWeight: "600", color: "#555" },
  modalInput: {
    borderWidth: 1,
    borderColor: "#E4E6EA",
    borderRadius: hs(10),
    paddingHorizontal: hs(14),
    paddingVertical: vs(12),
    fontSize: ms(15),
    color: "#1A1A1A",
  },
  modalSubmitBtn: {
    backgroundColor: PRIMARY,
    borderRadius: hs(12),
    paddingVertical: vs(14),
    alignItems: "center",
    marginTop: vs(4),
  },
  modalSubmitBtnDisabled: { backgroundColor: "#C8EDD8" },
  modalSubmitTxt: { fontSize: ms(16), fontWeight: "700", color: "#fff" },
  quoteSheetHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: vs(4),
  },
  quoteSheetTitleRow: { flexDirection: "row", alignItems: "center", gap: hs(7) },
  quoteSheetTitle: { fontSize: ms(18), fontWeight: "700", color: "#1A1A1A" },
  quoteContextBox: {
    backgroundColor: "#F5F0FF",
    borderRadius: hs(10),
    paddingHorizontal: hs(14),
    paddingVertical: vs(10),
    gap: vs(3),
    borderWidth: 1,
    borderColor: "#E0D6FF",
  },
  quoteContextService: { fontSize: ms(14), fontWeight: "700", color: "#1A1A1A" },
  quoteContextSub: { fontSize: ms(12), color: "#7C3AED", fontWeight: "600" },
  quoteFieldRow: { gap: vs(6) },
  quoteFieldLabel: { fontSize: ms(13), fontWeight: "600", color: "#333" },
  quoteOptional: { fontWeight: "400", color: "#AAA" },
  quoteAmountRow: {
    flexDirection: "row",
    alignItems: "center",
    borderWidth: 1,
    borderColor: "#E4E6EA",
    borderRadius: hs(10),
    paddingHorizontal: hs(14),
    paddingVertical: vs(12),
    gap: hs(4),
  },
  quoteWonPrefix: { fontSize: ms(18), fontWeight: "700", color: "#7C3AED" },
  quoteAmountInput: {
    flex: 1,
    fontSize: ms(20),
    fontWeight: "700",
    color: "#1A1A1A",
    padding: 0,
    margin: 0,
  },
  quoteParsedAmount: { fontSize: ms(13), color: "#888", fontWeight: "500" },

  stepToggleBtn: { alignSelf: "center", paddingVertical: vs(4), paddingHorizontal: hs(12), marginTop: vs(2), marginBottom: vs(6) },
  stepToggleTxt: { fontSize: ms(12), color: "#888", textDecorationLine: "underline" },
  stepHistoryList: { marginHorizontal: hs(24), backgroundColor: "#F7F7F7", borderRadius: hs(8), paddingHorizontal: hs(12), paddingVertical: vs(8), marginBottom: vs(8), gap: vs(4) },
  stepHistoryItem: { fontSize: ms(12), color: "#666", lineHeight: ms(18) },
});

const dStyles = StyleSheet.create({
  splitLayout: {
    flex: 1,
    flexDirection: "row",
  },
  sidebar: {
    width: 280,
    backgroundColor: "#fff",
    borderRightWidth: 1,
    borderRightColor: "#EBEBEB",
    flexDirection: "column",
  },
  sidebarHeader: {
    paddingHorizontal: 20,
    paddingVertical: 16,
    borderBottomWidth: 1,
    borderBottomColor: "#F0F0F0",
  },
  sidebarTitle: {
    fontSize: 18,
    fontWeight: "800",
    color: "#111",
  },
  sidebarRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    paddingHorizontal: 16,
    paddingVertical: 14,
    borderBottomWidth: 1,
    borderBottomColor: "#F5F5F5",
  },
  sidebarRowActive: {
    backgroundColor: "#F0FBF4",
  },
  sidebarAvatar: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: "#EEE",
    overflow: "hidden",
    alignItems: "center",
    justifyContent: "center",
    flexShrink: 0,
  },
  sidebarName: {
    fontSize: 14,
    fontWeight: "700",
    color: "#111",
    flex: 1,
  },
  sidebarTime: {
    fontSize: 11,
    color: "#BBB",
    flexShrink: 0,
  },
  sidebarMsg: {
    fontSize: 12,
    color: "#888",
  },
  sidebarBadge: {
    backgroundColor: PRIMARY,
    borderRadius: 10,
    minWidth: 18,
    height: 18,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 4,
    flexShrink: 0,
  },
  sidebarBadgeTxt: {
    fontSize: 10,
    fontWeight: "700",
    color: "#fff",
  },
  chatPane: {
    flex: 1,
    flexDirection: "column",
    padding: 24,
    backgroundColor: "#F5F6F8",
  },
  chatHeader: {
    flexDirection: "row",
    alignItems: "center",
    gap: 16,
    marginBottom: 20,
  },
  backBtn: { padding: 4 },
  backText: { fontSize: 15, color: PRIMARY, fontWeight: "600" },
  chatTitle: { fontSize: 22, fontWeight: "800", color: "#111", flex: 1 },
  reservationBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    backgroundColor: "#EDF7F1",
    borderRadius: 10,
    paddingHorizontal: 14,
    paddingVertical: 8,
  },
  reservationBtnText: { fontSize: 14, fontWeight: "600", color: PRIMARY },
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
    borderColor: "#E0E2E6",
    overflow: "hidden",
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.05,
    shadowRadius: 8,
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
});
