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
import { ms, hs, vs } from "@/lib/scale";
import { router, useLocalSearchParams } from "expo-router";
import { Feather } from "@expo/vector-icons";
import { PngIcon } from "@/components/PngIcon";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { AppHeader } from "@/components/AppHeader";
import { apiFetch } from "@/lib/api";
import { useAuth } from "@/contexts/AuthContext";
import { useNotification } from "@/contexts/NotificationContext";
import { useCart } from "@/contexts/CartContext";
import { useResponsive } from "@/lib/responsive";
import { DesktopShell } from "@/components/desktop/DesktopShell";
import { D_TOKENS } from "@/lib/desktopStyles";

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
  isRead?: boolean;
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

interface SidebarRoom {
  id: number;
  expertName: string;
  shopName: string;
  lastMessage: string;
  updatedAt: string;
  unreadCount: number;
}

export default function ChatRoomScreen() {
  const insets = useSafeAreaInsets();
  const { isDesktop } = useResponsive();
  const { chatId } = useLocalSearchParams<{ chatId: string }>();
  const { token, user } = useAuth();
  const { refresh: refreshNotif } = useNotification();
  const { removeItem } = useCart();

  const [sidebarRooms, setSidebarRooms] = useState<SidebarRoom[]>([]);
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
    if (!isDesktop || !token) return;
    apiFetch<{ chatRooms: SidebarRoom[] }>("/chat/rooms")
      .then((d) => setSidebarRooms(d.chatRooms || []))
      .catch(() => {});
  }, [isDesktop, token]);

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

  const handleOfferAccept = async (offerId: number) => {
    if (offerActionLoading) return;
    setOfferActionLoading(true);
    try {
      await apiFetch(`/chat/rooms/${chatId}/offer/${offerId}/accept`, { method: "PATCH" });
      await fetchMessages(true);
      setTimeout(() => scrollRef.current?.scrollToEnd({ animated: true }), 100);
    } catch (e) {
      console.error("견적 승락 실패", e);
    } finally {
      setOfferActionLoading(false);
    }
  };

  const handleOfferReject = async (offerId: number, serviceId?: number | null) => {
    if (offerActionLoading) return;
    setOfferActionLoading(true);
    try {
      await apiFetch(`/chat/rooms/${chatId}/offer/${offerId}/reject`, { method: "PATCH" });
      if (serviceId != null) {
        removeItem(serviceId);
      }
      await fetchMessages(true);
      setTimeout(() => scrollRef.current?.scrollToEnd({ animated: true }), 100);
    } catch (e) {
      console.error("견적 거절 실패", e);
    } finally {
      setOfferActionLoading(false);
    }
  };

  const counterAmt = useMemo(() => parseInt(counterAmountStr.replace(/,/g, ""), 10), [counterAmountStr]);
  const isTooLow = useMemo(
    () => counterExpertAmount > 0 && !isNaN(counterAmt) && counterAmt > 0 && counterAmt < counterExpertAmount * 0.8,
    [counterAmt, counterExpertAmount]
  );

  const openCounterModal = (offerId: number, expertAmount: number) => {
    setCounterOfferId(offerId);
    setCounterExpertAmount(expertAmount);
    setCounterAmountStr("");
    setCounterModalVisible(true);
  };

  const submitCounter = async () => {
    if (!counterOfferId || offerActionLoading) return;
    const amount = parseInt(counterAmountStr.replace(/,/g, ""), 10);
    if (!amount || amount <= 0) return;
    setOfferActionLoading(true);
    try {
      await apiFetch(`/chat/rooms/${chatId}/offer/${counterOfferId}/counter`, {
        method: "PATCH",
        body: JSON.stringify({ amount }),
      });
      setCounterModalVisible(false);
      await fetchMessages(true);
      setTimeout(() => scrollRef.current?.scrollToEnd({ animated: true }), 100);
    } catch (e) {
      console.error("역제안 실패", e);
    } finally {
      setOfferActionLoading(false);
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

  const cs = isDesktop
    ? (mobile: object, desk: object) => [mobile, desk]
    : (mobile: object, _desk: object) => mobile;


  const chatPane = (
    <KeyboardAvoidingView
      style={isDesktop ? { flex: 1, backgroundColor: "#fff" } : [styles.root, { paddingTop: insets.top }]}
      behavior={Platform.OS === "ios" ? "padding" : "height"}
      keyboardVerticalOffset={0}
    >
      {/* CUSTOM CHAT HEADER */}
      <View style={cs(styles.chatHeader, deskChat.chatHeader)}>
        <Pressable onPress={() => router.back()} hitSlop={12} style={cs(styles.chatHeaderBack, deskChat.chatHeaderBack)}>
          <Image source={ICON_BACK} style={[{ width: 10, height: 18 }, { tintColor: "#1A1A1A" }]} resizeMode="contain" />
        </Pressable>
        <Image
          source={room?.expertProfileImageUrl ? { uri: room.expertProfileImageUrl } : EXPERT_PLACEHOLDER}
          style={cs(styles.chatHeaderAvatar, deskChat.chatHeaderAvatar)}
          resizeMode="cover"
        />
        <View style={cs(styles.chatHeaderText, deskChat.chatHeaderText)}>
          <Text style={cs(styles.chatHeaderName, deskChat.chatHeaderName)} numberOfLines={1}>{room?.expertName ?? "전문가"}</Text>
          {room?.shopName ? (
            <Pressable onPress={() => room.shopId && router.push(`/shop/${room.shopId}`)}>
              <Text style={cs(styles.chatHeaderShop, deskChat.chatHeaderShop)} numberOfLines={1}>{room.shopName}</Text>
            </Pressable>
          ) : (
            <Text style={cs(styles.chatHeaderSub, deskChat.chatHeaderSub)}>전문가</Text>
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
          style={{ flex: 1 }}
          showsVerticalScrollIndicator={false}
          contentContainerStyle={cs(styles.msgContent, deskChat.msgContent)}
          keyboardShouldPersistTaps="handled"
        >
          {(() => {
            return messages.map((msg, idx) => {
            const prev = messages[idx - 1];
            const showDate = !prev || !isSameDay(prev.createdAt, msg.createdAt);
            const isSystem = msg.senderType === "SYSTEM" || msg.msgType === "SYSTEM" || msg.msgType === "NOTIFICATION";
            const isPriceOffer = msg.msgType === "PRICE_OFFER";
            const isQuoteRequest = msg.msgType === "QUOTE_REQUEST";
            const isMine = msg.senderType === "USER";
            const isExpertMsg = !isMine && !isSystem && !isPriceOffer && !isQuoteRequest;
            const prevIsExpert = prev && prev.senderType !== "USER" && prev.senderType !== "SYSTEM" && prev.msgType !== "PRICE_OFFER" && prev.msgType !== "SYSTEM" && prev.msgType !== "QUOTE_REQUEST";
            const showExpertName = isExpertMsg && !prevIsExpert;

            // PRICE_OFFER 메시지는 QuoteRequestCard 내부에서 표시 — 별도 카드 숨김
            if (isPriceOffer) return null;

            // 단계 변경 알림 그룹핑
            const stepMeta = msg.metadata as { repairStep?: string; reservationId?: number } | null;
            const isStepNotif = msg.msgType === "NOTIFICATION" && !!stepMeta?.repairStep && stepMeta?.reservationId != null;
            const isActiveStepNotif = isStepNotif && stepMsgGroups.activeIds.has(msg.id);
            const isCollapsedStepNotif = isStepNotif && !isActiveStepNotif;
            if (isCollapsedStepNotif) return null;

            // 이 견적요청 이후 가장 최신 PRICE_OFFER 탐색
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

            return (
              <View key={msg.id}>
                {showDate && (
                  <View style={cs(styles.dateSep, deskChat.dateSep)}>
                    <View style={styles.dateSepLine} />
                    <View style={cs(styles.dateSepPill, deskChat.dateSepPill)}>
                      <Text style={cs(styles.dateSepTxt, deskChat.dateSepTxt)}>{fmtDate(msg.createdAt)}</Text>
                    </View>
                    <View style={styles.dateSepLine} />
                  </View>
                )}

                {isSystem ? (
                  <>
                    <SystemMessage msg={msg} />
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
                    latestOffer={latestOfferMsg}
                    isActionable={isActionableOffer}
                    offerActionLoading={offerActionLoading}
                    onAccept={latestOfferMsg ? () => handleOfferAccept((latestOfferMsg.metadata as OfferMeta).offerId) : undefined}
                    onReject={latestOfferMsg ? () => handleOfferReject((latestOfferMsg.metadata as OfferMeta).offerId, (latestOfferMsg.metadata as OfferMeta).serviceId) : undefined}
                    onCounter={latestOfferMsg ? () => openCounterModal((latestOfferMsg.metadata as OfferMeta).offerId, (latestOfferMsg.metadata as OfferMeta).expertAmount) : undefined}
                  />
                ) : isMine ? (
                  <View style={cs(styles.rowRight, deskChat.rowRight)}>
                    <View style={{ flexDirection: "row", alignItems: "flex-end", gap: 3 }}>
                      {!msg.isRead && <Text style={styles.unreadCount}>1</Text>}
                      <Text style={cs(styles.msgTime, deskChat.msgTime)}>{fmtTime(msg.createdAt)}</Text>
                    </View>
                    {msg.msgType === "IMAGE" ? (
                      <Pressable onPress={() => setLightboxUrl(getPhotoUrl(msg.content))} style={{ cursor: "pointer" } as any}>
                        <Image
                          source={{ uri: getPhotoUrl(msg.content) }}
                          style={cs(styles.chatImage, deskChat.chatImage)}
                          resizeMode="cover"
                        />
                      </Pressable>
                    ) : (
                      <View style={cs(styles.bubbleMine, deskChat.bubbleMine)}>
                        <Text style={cs(styles.bubbleMineTxt, deskChat.bubbleMineTxt)}>{msg.content}</Text>
                      </View>
                    )}
                  </View>
                ) : (
                  <View style={cs(styles.expertMsgGroup, deskChat.expertMsgGroup)}>
                    {showExpertName && (
                      <Text style={cs(styles.expertNameLabel, deskChat.expertNameLabel)}>{room?.expertName ?? "전문가"}</Text>
                    )}
                    <View style={cs(styles.rowLeft, deskChat.rowLeft)}>
                      <Image
                        source={room?.expertProfileImageUrl ? { uri: room.expertProfileImageUrl } : EXPERT_PLACEHOLDER}
                        style={cs(styles.msgAvatarImg, deskChat.msgAvatarImg)}
                        resizeMode="cover"
                      />
                      {msg.msgType === "IMAGE" ? (
                        <Pressable onPress={() => setLightboxUrl(getPhotoUrl(msg.content))} style={{ cursor: "pointer" } as any}>
                          <Image
                            source={{ uri: getPhotoUrl(msg.content) }}
                            style={cs(styles.chatImage, deskChat.chatImage)}
                            resizeMode="cover"
                          />
                        </Pressable>
                      ) : (
                        <View style={cs(styles.bubbleTheirs, deskChat.bubbleTheirs)}>
                          <Text style={cs(styles.bubbleTheirsTxt, deskChat.bubbleTheirsTxt)}>{msg.content}</Text>
                        </View>
                      )}
                      <Text style={cs(styles.msgTime, deskChat.msgTime)}>{fmtTime(msg.createdAt)}</Text>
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

      {/* REVIEW PROMPT BAR */}
      {pendingReview && (
        <View style={cs(styles.reviewBar, deskChat.reviewBar)}>
          <Text style={cs(styles.reviewBarTxt, deskChat.reviewBarTxt)}>
            이용하신 서비스는 어떠셨나요?{"\n"}이용 후기를 남겨주세요
          </Text>
          <Pressable
            style={cs(styles.reviewBarBtn, deskChat.reviewBarBtn)}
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
      <View style={[isDesktop ? deskChat.inputBar : styles.inputBar, { paddingBottom: insets.bottom + 8 }]}>
        <TextInput
          style={isDesktop ? deskChat.textInput : styles.textInput}
          placeholder="내용을 입력하세요"
          placeholderTextColor="#AAA"
          value={input}
          onChangeText={setInput}
          multiline
          maxLength={500}
          onSubmitEditing={sendMessage}
          onKeyPress={isDesktop ? (e: any) => {
            if (e.nativeEvent?.key === "Enter" && !e.nativeEvent?.shiftKey) {
              e.preventDefault?.();
              sendMessage();
            }
          } : undefined}
        />
        <View style={styles.inputBtns}>
          <Pressable
            style={[styles.imageBtn, (uploading || sending) && { opacity: 0.4 }]}
            hitSlop={8}
            onPress={openImagePicker}
            disabled={uploading || sending}
            focusable={false}
          >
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
            focusable={false}
          >
            {sending ? (
              <ActivityIndicator size="small" color="#fff" />
            ) : (
              <Feather name="send" size={18} color={input.trim() && !sending && !uploading ? "#fff" : "#AAA"} />
            )}
          </Pressable>
        </View>
      </View>

      {/* 역제안 모달 */}
      <Modal
        visible={counterModalVisible}
        transparent
        animationType="fade"
        onRequestClose={() => setCounterModalVisible(false)}
      >
        <Pressable style={counterModalStyles.overlay} onPress={() => setCounterModalVisible(false)}>
          <Pressable style={counterModalStyles.sheet} onPress={e => e.stopPropagation()}>
            <Text style={counterModalStyles.title}>역제안 금액 입력</Text>
            {counterExpertAmount > 0 && (
              <Text style={counterModalStyles.expertAmtLabel}>
                전문가 제안 금액: <Text style={{ fontWeight: "700" }}>{counterExpertAmount.toLocaleString()}원</Text>
              </Text>
            )}

            {/* 퍼센트 빠른선택 버튼 */}
            {counterExpertAmount > 0 && (
              <View style={counterModalStyles.pctRow}>
                {[5, 10, 15].map((pct) => {
                  const discountedAmt = Math.round(counterExpertAmount * (1 - pct / 100));
                  const selectedAmt = parseInt(counterAmountStr.replace(/,/g, ""), 10);
                  const isActive = selectedAmt === discountedAmt;
                  return (
                    <Pressable
                      key={pct}
                      style={[counterModalStyles.pctBtn, isActive && counterModalStyles.pctBtnActive]}
                      onPress={() => setCounterAmountStr(discountedAmt.toLocaleString())}
                    >
                      <Text style={[counterModalStyles.pctBtnTxt, isActive && counterModalStyles.pctBtnTxtActive]}>
                        -{pct}%
                      </Text>
                      <Text style={[counterModalStyles.pctBtnAmt, isActive && counterModalStyles.pctBtnTxtActive]}>
                        {discountedAmt.toLocaleString()}원
                      </Text>
                    </Pressable>
                  );
                })}
              </View>
            )}

            <View style={counterModalStyles.inputRow}>
              <TextInput
                style={counterModalStyles.amtInput}
                placeholder="금액 직접 입력"
                placeholderTextColor="#AAA"
                keyboardType="numeric"
                value={counterAmountStr}
                onChangeText={setCounterAmountStr}
                autoFocus
              />
              <Text style={counterModalStyles.wonLabel}>원</Text>
            </View>

            {isTooLow && (
              <Text style={counterModalStyles.tooLowWarn}>
                으따 묵고는 살아야제~
              </Text>
            )}

            <View style={counterModalStyles.btnRow}>
              <Pressable
                style={counterModalStyles.cancelBtn}
                onPress={() => setCounterModalVisible(false)}
              >
                <Text style={counterModalStyles.cancelBtnTxt}>취소</Text>
              </Pressable>
              <Pressable
                style={[counterModalStyles.submitBtn, (offerActionLoading || isTooLow) && { opacity: 0.4 }]}
                onPress={submitCounter}
                disabled={offerActionLoading || isTooLow}
              >
                {offerActionLoading
                  ? <ActivityIndicator size="small" color="#fff" />
                  : <Text style={counterModalStyles.submitBtnTxt}>역제안 전송</Text>
                }
              </Pressable>
            </View>
          </Pressable>
        </Pressable>
      </Modal>
    </KeyboardAvoidingView>
  );

  if (isDesktop) {
    return (
      <DesktopShell noPad scrollable={false} flexRow>
        {/* LEFT SIDEBAR */}
        <View style={styles.deskSidebar}>
          <View style={styles.deskSidebarHeader}>
            <Text style={styles.deskSidebarTitle}>채팅</Text>
          </View>
          <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingVertical: 8 }}>
            {sidebarRooms.length === 0 ? (
              <View style={{ alignItems: "center", paddingVertical: 40 }}>
                <Feather name="message-circle" size={32} color="#DDD" />
              </View>
            ) : (
              sidebarRooms.map((r) => (
                <Pressable
                  key={r.id}
                  style={[styles.sidebarRoomItem, Number(chatId) === r.id && styles.sidebarRoomItemActive]}
                  onPress={() => router.replace(`/chat/${r.id}` as never)}
                >
                  <View style={styles.sidebarRoomAvatar}>
                    <Image source={require("../../assets/images/icon-susunjip-logo.png")} style={{ width: 20, height: 20 }} resizeMode="contain" />
                  </View>
                  <View style={{ flex: 1, gap: 2 }}>
                    <View style={{ flexDirection: "row", justifyContent: "space-between" }}>
                      <Text style={styles.sidebarRoomName} numberOfLines={1}>{r.expertName}</Text>
                      <Text style={styles.sidebarRoomTime}>
                        {r.updatedAt ? new Date(r.updatedAt).toLocaleDateString("ko-KR") : ""}
                      </Text>
                    </View>
                    <Text style={styles.sidebarRoomShop} numberOfLines={1}>{r.shopName}</Text>
                    <Text style={styles.sidebarRoomMsg} numberOfLines={1}>
                      {r.lastMessage || "대화를 시작해보세요"}
                    </Text>
                  </View>
                  {r.unreadCount > 0 && (
                    <View style={styles.sidebarUnread}>
                      <Text style={styles.sidebarUnreadTxt}>{r.unreadCount}</Text>
                    </View>
                  )}
                </Pressable>
              ))
            )}
          </ScrollView>
        </View>

        {/* RIGHT: Chat pane */}
        {chatPane}
      </DesktopShell>
    );
  }

  return chatPane;
}

const counterModalStyles = StyleSheet.create({
  overlay: { flex: 1, backgroundColor: "rgba(0,0,0,0.45)", justifyContent: "center", alignItems: "center", padding: 24 },
  sheet: { backgroundColor: "#fff", borderRadius: 16, padding: 24, width: "100%", gap: 12 },
  title: { fontSize: 17, fontWeight: "700", color: "#131415" },
  expertAmtLabel: { fontSize: 13, color: "#666" },
  pctRow: { flexDirection: "row", gap: 8 },
  pctBtn: {
    flex: 1,
    borderWidth: 1,
    borderColor: "#DDD",
    borderRadius: 10,
    paddingVertical: 8,
    alignItems: "center",
    gap: 2,
  },
  pctBtnActive: { borderColor: PRIMARY, backgroundColor: "#EAF6EE" },
  pctBtnTxt: { fontSize: 13, fontWeight: "700", color: "#555" },
  pctBtnAmt: { fontSize: 11, color: "#888" },
  pctBtnTxtActive: { color: PRIMARY },
  inputRow: { flexDirection: "row", alignItems: "center", borderWidth: 1, borderColor: "#DDD", borderRadius: 10, paddingHorizontal: 14, paddingVertical: 10, gap: 6 },
  amtInput: { flex: 1, fontSize: 18, fontWeight: "600", color: "#1A1A1A", outlineStyle: "none" } as never,
  wonLabel: { fontSize: 16, color: "#555" },
  tooLowWarn: { fontSize: 12, color: "#E53935", lineHeight: 17 },
  btnRow: { flexDirection: "row", gap: 10, marginTop: 4 },
  cancelBtn: { flex: 1, borderWidth: 1, borderColor: "#DDD", borderRadius: 10, paddingVertical: 12, alignItems: "center" },
  cancelBtnTxt: { fontSize: 15, fontWeight: "600", color: "#666" },
  submitBtn: { flex: 2, backgroundColor: PRIMARY, borderRadius: 10, paddingVertical: 12, alignItems: "center" },
  submitBtnTxt: { fontSize: 15, fontWeight: "700", color: "#fff" },
});

function QuoteRequestCard({
  msg,
  latestOffer,
  isActionable,
  offerActionLoading,
  onAccept,
  onReject,
  onCounter,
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

  // 우선순위: 취소 > 견적 확정 > 견적 거절 > 역제안 전달 > 견적 도착 > 카테고리 > 없음
  let statusBadge: { label: string; color: string; bg: string } | null = null;
  if (meta?.cancelled) {
    statusBadge = { label: "견적요청취소", color: "#999", bg: "#F0F0F0" };
  } else if (offerMeta) {
    if (offerMeta.status === "ACCEPTED") {
      statusBadge = { label: "견적 확정", color: "#059669", bg: "#D1FAE5" };
    } else if (offerMeta.status === "REJECTED" || offerMeta.status === "EXPIRED") {
      statusBadge = { label: "견적 거절", color: "#DC2626", bg: "#FEE2E2" };
    } else if (offerMeta.proposedBy === "USER" && offerMeta.status === "PENDING") {
      statusBadge = { label: "역제안 전달됨", color: "#D97706", bg: "#FEF3C7" };
    } else {
      statusBadge = { label: "견적 도착", color: "#059669", bg: "#D1FAE5" };
    }
  }

  return (
    <View style={[qrStyles.card, meta?.cancelled && qrStyles.cardCancelled]}>
      <View style={[qrStyles.cardHeader, meta?.cancelled && qrStyles.cardHeaderCancelledBg]}>
        <View style={qrStyles.cardHeaderLeft}>
          <Feather name="clipboard" size={13} color={meta?.cancelled ? "#999" : "#7C3AED"} />
          <Text style={[qrStyles.cardHeaderLabel, meta?.cancelled && qrStyles.cardHeaderLabelCancelled]}>
            견적 요청
          </Text>
        </View>
        {statusBadge ? (
          <View style={[qrStyles.categoryPill, { backgroundColor: statusBadge.bg }]}>
            <Text style={[qrStyles.categoryPillTxt, { color: statusBadge.color }]}>{statusBadge.label}</Text>
          </View>
        ) : categoryLabel ? (
          <View style={qrStyles.categoryPill}>
            <Text style={qrStyles.categoryPillTxt}>{categoryLabel}</Text>
          </View>
        ) : null}
      </View>

      <View style={[qrStyles.cardBody, meta?.cancelled && { opacity: 0.45 }]}>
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

      {/* 전문가 견적 도착 시 인라인 액션 카드 */}
      {isActionable && offerMeta && (
        <View style={qrStyles.offerActionBox}>
          <View style={qrStyles.offerAmountRow}>
            <View>
              <Text style={qrStyles.offerAmountLabel}>전문가 제시 금액</Text>
              <Text style={qrStyles.offerAmountValue}>
                {(offerMeta.expertAmount ?? 0).toLocaleString("ko-KR")}원
              </Text>
            </View>
            <View style={qrStyles.offerRoundPill}>
              <Text style={qrStyles.offerRoundTxt}>
                {offerMeta.currentRound - 1} / {offerMeta.maxRounds - 1} 라운드
              </Text>
            </View>
          </View>
          <View style={qrStyles.offerInlineBtnRow}>
            <Pressable
              style={[qrStyles.offerAcceptBtn, offerActionLoading && { opacity: 0.6 }]}
              onPress={onAccept}
              disabled={offerActionLoading}
            >
              {offerActionLoading
                ? <ActivityIndicator size="small" color="#fff" />
                : <><Feather name="check" size={14} color="#fff" /><Text style={qrStyles.offerAcceptBtnTxt}>승락</Text></>
              }
            </Pressable>
            {canCounter && (
              <Pressable
                style={[qrStyles.offerCounterBtn, offerActionLoading && { opacity: 0.6 }]}
                onPress={onCounter}
                disabled={offerActionLoading}
              >
                <Feather name="refresh-cw" size={13} color="#2563EB" />
                <Text style={qrStyles.offerCounterBtnTxt}>역제안</Text>
              </Pressable>
            )}
            <Pressable
              style={[qrStyles.offerRejectBtn, offerActionLoading && { opacity: 0.6 }]}
              onPress={onReject}
              disabled={offerActionLoading}
            >
              <Feather name="x" size={14} color="#EF4444" />
              <Text style={qrStyles.offerRejectBtnTxt}>거절</Text>
            </Pressable>
          </View>
        </View>
      )}

      <View style={qrStyles.cardFooter}>
        {latestOffer && !meta?.cancelled && !isActionable ? (
          <Pressable style={qrStyles.offerDetailBtn} onPress={() => setShowOfferDetail(true)}>
            <Text style={qrStyles.offerDetailBtnTxt}>상세보기</Text>
            <Feather name="chevron-right" size={13} color="#7C3AED" />
          </Pressable>
        ) : (
          <Text style={qrStyles.time}>{fmtTime(msg.createdAt)}</Text>
        )}
      </View>

      {/* 견적 상세보기 모달 */}
      {latestOffer && offerMeta && (
        <Modal
          visible={showOfferDetail}
          transparent
          animationType="fade"
          onRequestClose={() => setShowOfferDetail(false)}
        >
          <Pressable style={qrStyles.offerOverlay} onPress={() => setShowOfferDetail(false)}>
            <Pressable style={qrStyles.offerSheet} onPress={e => e.stopPropagation()}>
              <View style={qrStyles.offerSheetHeader}>
                <Text style={qrStyles.offerSheetTitle}>견적 상세</Text>
                <Pressable onPress={() => setShowOfferDetail(false)}>
                  <Feather name="x" size={20} color="#666" />
                </Pressable>
              </View>

              <Text style={qrStyles.offerSheetService}>{meta?.serviceTitle ?? "서비스"}</Text>

              <Text style={qrStyles.offerSheetAmount}>
                {displayAmount.toLocaleString("ko-KR")}원
              </Text>

              {offerMeta.description ? (
                <Text style={qrStyles.offerSheetDesc}>{offerMeta.description}</Text>
              ) : null}

              <View style={qrStyles.offerSheetMeta}>
                <Text style={qrStyles.offerSheetMetaTxt}>
                  협상 {offerMeta.currentRound - 1}/{offerMeta.maxRounds - 1}회차
                </Text>
                {statusBadge && (
                  <View style={[qrStyles.categoryPill, { backgroundColor: statusBadge.bg }]}>
                    <Text style={[qrStyles.categoryPillTxt, { color: statusBadge.color }]}>{statusBadge.label}</Text>
                  </View>
                )}
              </View>

              {isActionable && (
                <View style={qrStyles.offerSheetBtnRow}>
                  <Pressable
                    style={[qrStyles.offerAcceptBtn, offerActionLoading && { opacity: 0.6 }]}
                    onPress={() => { setShowOfferDetail(false); onAccept?.(); }}
                    disabled={offerActionLoading}
                  >
                    {offerActionLoading
                      ? <ActivityIndicator size="small" color="#fff" />
                      : <><Feather name="check" size={14} color="#fff" /><Text style={qrStyles.offerAcceptBtnTxt}>승락</Text></>
                    }
                  </Pressable>
                  {canCounter && (
                    <Pressable
                      style={[qrStyles.offerCounterBtn, offerActionLoading && { opacity: 0.6 }]}
                      onPress={() => { setShowOfferDetail(false); onCounter?.(); }}
                      disabled={offerActionLoading}
                    >
                      <Feather name="refresh-cw" size={13} color="#2563EB" />
                      <Text style={qrStyles.offerCounterBtnTxt}>역제안</Text>
                    </Pressable>
                  )}
                  <Pressable
                    style={[qrStyles.offerRejectBtn, offerActionLoading && { opacity: 0.6 }]}
                    onPress={() => { setShowOfferDetail(false); onReject?.(); }}
                    disabled={offerActionLoading}
                  >
                    <Feather name="x" size={14} color="#EF4444" />
                    <Text style={qrStyles.offerRejectBtnTxt}>거절</Text>
                  </Pressable>
                </View>
              )}
            </Pressable>
          </Pressable>
        </Modal>
      )}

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
  cardHeaderLabelCancelled: { color: "#999" },
  cardHeaderCancelledBg: { backgroundColor: "#F5F5F5", borderBottomColor: "#E0E0E0" },
  cardCancelled: { borderWidth: 1, borderColor: "#E0E0E0" },
  cancelledPill: {
    backgroundColor: "#F0F0F0",
    borderRadius: 10,
    paddingHorizontal: 8,
    paddingVertical: 3,
  },
  cancelledPillTxt: { fontSize: 11, fontWeight: "700", color: "#999" },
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
  offerDetailBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 3,
    paddingVertical: 2,
  },
  offerDetailBtnTxt: { fontSize: 12, fontWeight: "700", color: "#7C3AED" },
  offerOverlay: {
    flex: 1,
    backgroundColor: "rgba(0,0,0,0.45)",
    justifyContent: "center",
    alignItems: "center",
    padding: 24,
  },
  offerSheet: {
    backgroundColor: "#fff",
    borderRadius: 20,
    padding: 24,
    width: "100%",
    gap: 14,
  },
  offerSheetHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },
  offerSheetTitle: { fontSize: 17, fontWeight: "700", color: "#131415" },
  offerSheetService: { fontSize: 13, color: "#888" },
  offerSheetAmount: { fontSize: 32, fontWeight: "800", color: "#131415" },
  offerSheetDesc: { fontSize: 14, color: "#444", lineHeight: 20 },
  offerSheetMeta: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  offerSheetMetaTxt: { fontSize: 12, color: "#888" },
  offerSheetBtnRow: { flexDirection: "row", gap: 10, marginTop: 4 },
  offerAcceptBtn: {
    flex: 2,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
    backgroundColor: "#2DB25E",
    borderRadius: 12,
    paddingVertical: 13,
  },
  offerAcceptBtnTxt: { fontSize: 15, fontWeight: "700", color: "#fff" },
  offerCounterBtn: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 5,
    borderWidth: 1.5,
    borderColor: "#2563EB",
    borderRadius: 12,
    paddingVertical: 13,
  },
  offerCounterBtnTxt: { fontSize: 14, fontWeight: "700", color: "#2563EB" },
  offerRejectBtn: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 5,
    borderWidth: 1.5,
    borderColor: "#EF4444",
    borderRadius: 12,
    paddingVertical: 13,
  },
  offerRejectBtnTxt: { fontSize: 14, fontWeight: "700", color: "#EF4444" },
  offerActionBox: {
    marginHorizontal: 16,
    marginBottom: 14,
    backgroundColor: "#F8F6FF",
    borderRadius: 14,
    padding: 14,
    borderWidth: 1,
    borderColor: "#E4D9FF",
    gap: 12,
  },
  offerAmountRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  offerAmountLabel: { fontSize: 12, color: "#7C3AED", fontWeight: "600" },
  offerAmountValue: { fontSize: 22, fontWeight: "800", color: "#131415", marginTop: 2 },
  offerRoundPill: {
    backgroundColor: "#EDE9FE",
    borderRadius: 20,
    paddingHorizontal: 10,
    paddingVertical: 4,
  },
  offerRoundTxt: { fontSize: 11, color: "#7C3AED", fontWeight: "700" },
  offerInlineBtnRow: { flexDirection: "row", gap: 8 },
});

function QuoteCard({
  msg, room, isActionable, onAccept, onReject, onCounter,
}: {
  msg: Message; room: ChatRoom | null;
  isActionable?: boolean;
  onAccept?: () => void; onReject?: () => void; onCounter?: () => void;
}) {
  const meta = msg.metadata as OfferMeta | null;
  if (!meta) return null;
  const { expertAmount, userAmount, description, status, proposedBy, currentRound, maxRounds } = meta;
  const isExpertMsg = msg.senderType === "EXPERT";
  const isAccepted = status === "ACCEPTED";
  const isRejected = status === "REJECTED" || status === "EXPIRED";
  const isCounter = proposedBy === "USER" && status === "PENDING";
  const displayAmount = isCounter ? (userAmount ?? expertAmount) : expertAmount;
  const expertName = room?.expertName ?? "전문가";
  const canCounter = currentRound < maxRounds;

  let headerLabel = isExpertMsg ? `${expertName} 전문가의 견적서` : "역제안";
  let statusPill: { label: string; color: string } | null = null;
  if (isAccepted) statusPill = { label: "견적 승락됨", color: "#2DB25E" };
  else if (isRejected) statusPill = { label: "견적 부결", color: "#EF4444" };
  else if (isCounter) headerLabel = "나의 역제안";

  return (
    <View style={quoteCardStyles.wrap}>
      {isExpertMsg && (
        <Image
          source={room?.expertProfileImageUrl ? { uri: room.expertProfileImageUrl } : EXPERT_PLACEHOLDER}
          style={quoteCardStyles.avatar}
          resizeMode="cover"
        />
      )}
      <View style={quoteCardStyles.cardWrap}>
        <View style={[
          quoteCardStyles.card,
          !isExpertMsg && { alignSelf: "flex-end", backgroundColor: "#EEF2FF", borderColor: "#C7D5FF", borderTopLeftRadius: 14, borderTopRightRadius: 4 },
        ]}>
          <View style={quoteCardStyles.header}>
            <Feather name="file-text" size={12} color={isExpertMsg ? "#7C3AED" : "#2563EB"} />
            <Text style={[quoteCardStyles.headerLabel, !isExpertMsg && { color: "#2563EB" }]}>{headerLabel}</Text>
            {statusPill && (
              <View style={[quoteCardStyles.acceptedPill, { backgroundColor: statusPill.color }]}>
                <Text style={quoteCardStyles.acceptedPillTxt}>{statusPill.label}</Text>
              </View>
            )}
          </View>
          <Text style={quoteCardStyles.amount}>{displayAmount.toLocaleString("ko-KR")}원</Text>
          {description ? <Text style={quoteCardStyles.desc} numberOfLines={4}>{description}</Text> : null}
          <Text style={quoteCardStyles.time}>{fmtTime(msg.createdAt)}</Text>
        </View>

        {isActionable && (
          <View style={quoteCardStyles.actionRow}>
            <Pressable style={quoteCardStyles.acceptBtn} onPress={onAccept}>
              <Feather name="check" size={14} color="#fff" />
              <Text style={quoteCardStyles.acceptBtnTxt}>승락</Text>
            </Pressable>
            {canCounter && (
              <Pressable style={quoteCardStyles.counterBtn} onPress={onCounter}>
                <Feather name="refresh-cw" size={13} color="#2563EB" />
                <Text style={quoteCardStyles.counterBtnTxt}>역제안</Text>
              </Pressable>
            )}
            <Pressable style={quoteCardStyles.rejectBtn} onPress={onReject}>
              <Feather name="x" size={14} color="#EF4444" />
              <Text style={quoteCardStyles.rejectBtnTxt}>거절</Text>
            </Pressable>
          </View>
        )}
      </View>
    </View>
  );
}

const quoteCardStyles = StyleSheet.create({
  wrap: { flexDirection: "row", alignItems: "flex-start", gap: 8, marginVertical: 4 },
  avatar: { width: 36, height: 36, borderRadius: 18, backgroundColor: "#E4E6EA", flexShrink: 0, marginTop: 2 },
  cardWrap: { flex: 1, gap: 8 },
  card: {
    backgroundColor: "#F5F0FF",
    borderRadius: 14,
    borderTopLeftRadius: 4,
    borderWidth: 1,
    borderColor: "#DDD5FF",
    paddingHorizontal: 14,
    paddingVertical: 12,
    maxWidth: 240,
    gap: 6,
    alignSelf: "flex-start",
  },
  header: { flexDirection: "row", alignItems: "center", gap: 5 },
  headerLabel: { fontSize: 11, fontWeight: "700", color: "#7C3AED", flex: 1 },
  acceptedPill: { backgroundColor: "#2DB25E", borderRadius: 8, paddingHorizontal: 6, paddingVertical: 1 },
  acceptedPillTxt: { fontSize: 9, fontWeight: "700", color: "#fff" },
  amount: { fontSize: 22, fontWeight: "800", color: "#1A1A1A" },
  desc: { fontSize: 12, color: "#666", lineHeight: 17 },
  time: { fontSize: 10, color: "#AAA", alignSelf: "flex-end" },
  actionRow: { flexDirection: "row", gap: 8, paddingLeft: 2 },
  acceptBtn: { flexDirection: "row", alignItems: "center", gap: 4, backgroundColor: "#2DB25E", borderRadius: 8, paddingHorizontal: 12, paddingVertical: 8 },
  acceptBtnTxt: { fontSize: 13, fontWeight: "700", color: "#fff" },
  counterBtn: { flexDirection: "row", alignItems: "center", gap: 4, borderWidth: 1.5, borderColor: "#2563EB", borderRadius: 8, paddingHorizontal: 12, paddingVertical: 8 },
  counterBtnTxt: { fontSize: 13, fontWeight: "700", color: "#2563EB" },
  rejectBtn: { flexDirection: "row", alignItems: "center", gap: 4, borderWidth: 1.5, borderColor: "#EF4444", borderRadius: 8, paddingHorizontal: 12, paddingVertical: 8 },
  rejectBtnTxt: { fontSize: 13, fontWeight: "700", color: "#EF4444" },
});

function SystemMessage({ msg }: { msg: Message }) {
  const meta = msg.metadata as { reservationId?: number; actionLabel?: string } | null;
  const reservationId = meta?.reservationId;
  const actionLabel = meta?.actionLabel ?? "예약 상세보기";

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

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: "#F5F6F8" },
  center: { flex: 1, alignItems: "center", justifyContent: "center" },
  centerTxt: { fontSize: 15, color: "#AAA" },

  /* Desktop sidebar */
  deskSidebar: {
    width: 320,
    backgroundColor: D_TOKENS.sidebarBg,
    borderRightWidth: 1,
    borderRightColor: D_TOKENS.sidebarBorder,
  },
  deskSidebarHeader: {
    paddingHorizontal: 20,
    paddingTop: 20,
    paddingBottom: 16,
    borderBottomWidth: 1,
    borderBottomColor: D_TOKENS.divider,
  },
  deskSidebarTitle: { fontSize: 20, fontWeight: "800", color: D_TOKENS.headline, letterSpacing: -0.3 },
  sidebarRoomItem: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    paddingHorizontal: 16,
    paddingVertical: 14,
    borderBottomWidth: 1,
    borderBottomColor: "#F5F6F8",
  },
  sidebarRoomItemActive: { backgroundColor: "#F0FAF4" },
  sidebarRoomAvatar: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: "#EAF6EE",
    alignItems: "center",
    justifyContent: "center",
    flexShrink: 0,
  },
  sidebarRoomName: { fontSize: 14, fontWeight: "600", color: "#111827", flex: 1 },
  sidebarRoomTime: { fontSize: 11, color: "#9CA3AF" },
  sidebarRoomShop: { fontSize: 12, color: "#6B7280" },
  sidebarRoomMsg: { fontSize: 12, color: "#9CA3AF" },
  sidebarUnread: {
    backgroundColor: PRIMARY,
    borderRadius: 10,
    minWidth: 20,
    height: 20,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 5,
  },
  sidebarUnreadTxt: { color: "#fff", fontSize: 10, fontWeight: "700" },

  chatHeader: {
    height: vs(56),
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#fff",
    paddingHorizontal: hs(16),
    gap: hs(10),
    borderBottomWidth: 1,
    borderBottomColor: "#F0F1F3",
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.06,
    shadowRadius: 4,
    elevation: 2,
  },
  chatHeaderBack: {
    width: hs(36),
    height: hs(36),
    alignItems: "center",
    justifyContent: "center",
    marginRight: hs(2),
  },
  chatHeaderAvatar: {
    width: hs(36),
    height: hs(36),
    borderRadius: hs(18),
    backgroundColor: "#E4E6EA",
  },
  chatHeaderText: { flex: 1, gap: vs(1) },
  chatHeaderName: { fontSize: ms(15), fontWeight: "700", color: "#1A1A1A" },
  chatHeaderShop: { fontSize: ms(12), color: PRIMARY, fontWeight: "500" },
  chatHeaderSub: { fontSize: ms(12), color: "#AAA" },

  msgContent: { padding: hs(16), paddingTop: vs(12), gap: vs(2) },

  dateSep: {
    flexDirection: "row",
    alignItems: "center",
    marginVertical: vs(16),
    gap: hs(10),
  },
  dateSepLine: { flex: 1, height: 1, backgroundColor: "#E4E6EA" },
  dateSepPill: {
    backgroundColor: "#E8EAED",
    borderRadius: hs(12),
    paddingHorizontal: hs(12),
    paddingVertical: vs(4),
  },
  dateSepTxt: { fontSize: ms(11), fontWeight: "600", color: "#888" },

  sysWrap: {
    alignSelf: "center",
    backgroundColor: "#fff",
    borderRadius: hs(12),
    paddingHorizontal: hs(14),
    paddingVertical: vs(10),
    marginVertical: vs(8),
    maxWidth: "88%",
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.06,
    shadowRadius: 3,
    elevation: 1,
    gap: vs(6),
    alignItems: "center",
  },
  sysInner: { flexDirection: "row", alignItems: "flex-start", gap: hs(6) },
  sysTxt: { fontSize: ms(13), color: "#444", lineHeight: ms(18), flex: 1 },
  sysBtn: { alignSelf: "stretch" },
  sysBtnTxt: { fontSize: ms(13), fontWeight: "700", color: PRIMARY, textAlign: "center" },

  expertMsgGroup: { marginVertical: vs(3) },
  expertNameLabel: {
    fontSize: ms(11),
    fontWeight: "600",
    color: "#888",
    marginLeft: hs(46),
    marginBottom: vs(3),
  },

  rowRight: {
    flexDirection: "row",
    alignItems: "flex-end",
    justifyContent: "flex-end",
    gap: hs(6),
    marginVertical: vs(3),
  },
  rowLeft: {
    flexDirection: "row",
    alignItems: "flex-end",
    gap: hs(8),
    marginVertical: vs(2),
  },
  bubbleMine: {
    backgroundColor: PRIMARY,
    borderRadius: hs(18),
    borderBottomRightRadius: hs(4),
    paddingHorizontal: hs(14),
    paddingVertical: vs(10),
    maxWidth: "72%",
  },
  bubbleMineTxt: { fontSize: ms(14), color: "#fff", lineHeight: ms(21) },
  bubbleTheirs: {
    backgroundColor: "#fff",
    borderRadius: hs(18),
    borderBottomLeftRadius: hs(4),
    paddingHorizontal: hs(14),
    paddingVertical: vs(10),
    maxWidth: "72%",
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.07,
    shadowRadius: 3,
    elevation: 1,
  },
  bubbleTheirsTxt: { fontSize: ms(14), color: "#1A1A1A", lineHeight: ms(21) },
  msgTime: { fontSize: ms(10), color: "#BBB", marginBottom: vs(4) },
  msgAvatarImg: { width: hs(34), height: hs(34), borderRadius: hs(17), flexShrink: 0 },
  chatImage: {
    width: hs(200),
    height: hs(200),
    borderRadius: hs(14),
    backgroundColor: "#E4E6EA",
  },

  reviewBar: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: hs(16),
    paddingVertical: vs(12),
    backgroundColor: "#1A1A1A",
    gap: hs(12),
  },
  reviewBarTxt: { fontSize: ms(13), color: "#fff", lineHeight: ms(18), flex: 1 },
  reviewBarBtn: {
    backgroundColor: "#fff",
    borderRadius: hs(8),
    paddingHorizontal: hs(14),
    paddingVertical: vs(8),
  },
  reviewBarBtnTxt: { fontSize: ms(13), fontWeight: "700", color: "#1A1A1A" },

  inputBar: {
    flexDirection: "row",
    alignItems: "center",
    paddingTop: 10,
    backgroundColor: "#fff",
    borderTopWidth: 1,
    borderTopColor: "#EBEBEB",
  },
  textInput: {
    flexGrow: 1,
    flexShrink: 1,
    flexBasis: 0,
    minHeight: 40,
    maxHeight: 100,
    borderRadius: 20,
    backgroundColor: "#F5F6F8",
    paddingLeft: 16,
    paddingRight: 16,
    paddingVertical: 10,
    marginLeft: 12,
    marginRight: 8,
    fontSize: 14,
    color: "#1A1A1A",
    outlineStyle: "none" as any,
  },
  inputBtns: {
    flexDirection: "row",
    alignItems: "center",
    flexShrink: 0,
    flexGrow: 0,
    gap: 8,
    marginRight: 12,
  },
  imageBtn: {
    width: 36,
    height: 36,
    alignItems: "center",
    justifyContent: "center",
    outlineStyle: "none" as any,
  },
  sendBtn: {
    width: 42,
    height: 42,
    borderRadius: 21,
    backgroundColor: PRIMARY,
    alignItems: "center",
    justifyContent: "center",
    flexShrink: 0,
    outlineStyle: "none" as any,
  },
  sendBtnDisabled: { backgroundColor: "#E4E6EA" },
  unreadCount: { fontSize: 11, color: "#F5C518", fontWeight: "700", lineHeight: 14 },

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

  stepToggleBtn: { alignSelf: "center", paddingVertical: vs(4), paddingHorizontal: hs(12), marginTop: vs(2), marginBottom: vs(6) },
  stepToggleTxt: { fontSize: ms(12), color: "#888", textDecorationLine: "underline" },
  stepHistoryList: { marginHorizontal: hs(24), backgroundColor: "#F7F7F7", borderRadius: hs(8), paddingHorizontal: hs(12), paddingVertical: vs(8), marginBottom: vs(8), gap: vs(4) },
  stepHistoryItem: { fontSize: ms(12), color: "#666", lineHeight: ms(18) },
});

/* ── 데스크탑 전용 오버라이드 (고정 픽셀, hs/vs/ms 없음) ── */
const deskChat = StyleSheet.create({
  chatHeader: { height: 56, paddingHorizontal: 16, gap: 10 },
  chatHeaderBack: { width: 36, height: 36, marginRight: 2 },
  chatHeaderAvatar: { width: 36, height: 36, borderRadius: 18 },
  chatHeaderText: { gap: 1 },
  chatHeaderName: { fontSize: 15 },
  chatHeaderShop: { fontSize: 12 },
  chatHeaderSub: { fontSize: 12 },

  msgContent: { padding: 16, paddingTop: 12, gap: 2 },

  dateSep: { marginVertical: 16, gap: 10 },
  dateSepPill: { borderRadius: 12, paddingHorizontal: 12, paddingVertical: 4 },
  dateSepTxt: { fontSize: 11 },

  expertMsgGroup: { marginVertical: 3 },
  expertNameLabel: { fontSize: 11, marginLeft: 46, marginBottom: 3 },

  rowRight: { gap: 6, marginVertical: 3 },
  rowLeft: { gap: 8, marginVertical: 2 },

  bubbleMine: { borderRadius: 18, borderBottomRightRadius: 4, paddingHorizontal: 14, paddingVertical: 10 },
  bubbleMineTxt: { fontSize: 14, lineHeight: 21 },
  bubbleTheirs: { borderRadius: 18, borderBottomLeftRadius: 4, paddingHorizontal: 14, paddingVertical: 10 },
  bubbleTheirsTxt: { fontSize: 14, lineHeight: 21 },
  msgTime: { fontSize: 10, marginBottom: 4 },
  msgAvatarImg: { width: 34, height: 34, borderRadius: 17 },
  chatImage: { width: 200, height: 200, borderRadius: 14 },

  reviewBar: { paddingHorizontal: 16, paddingVertical: 12, gap: 12 },
  reviewBarTxt: { fontSize: 13, lineHeight: 18 },
  reviewBarBtn: { borderRadius: 8, paddingHorizontal: 14, paddingVertical: 8 },

  inputBar: { flexDirection: "row", alignItems: "center", paddingTop: 10, backgroundColor: "#fff", borderTopWidth: 1, borderTopColor: "#EBEBEB" },
  textInput: { flexGrow: 1, flexShrink: 1, flexBasis: 0, minHeight: 40, maxHeight: 100, borderRadius: 20, backgroundColor: "#F5F6F8", paddingLeft: 16, paddingRight: 16, paddingVertical: 10, marginLeft: 12, marginRight: 8, fontSize: 14, color: "#1A1A1A", outlineStyle: "none" as any },
});
