import React, { useState, useMemo, useEffect, useCallback } from "react";
import {
  View,
  Text,
  ScrollView,
  StyleSheet,
  Pressable,
  Image,
  ActivityIndicator,
  Alert,
  Platform,
} from "react-native";
import { router } from "expo-router";
import { Feather } from "@expo/vector-icons";
import { PngIcon } from "@/components/PngIcon";
import { AppHeader } from "@/components/AppHeader";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useCart, CartItem, QuoteState } from "@/contexts/CartContext";
import { useAuth } from "@/contexts/AuthContext";
import ScheduleSheet from "@/components/ScheduleSheet";
import BookingConfirmSheet from "@/components/BookingConfirmSheet";
import { apiFetch } from "@/lib/api";

const PRIMARY = "#2DB25E";

const CATEGORY_LABELS: Record<string, string> = {
  clothing: "의류",
  shoes: "신발",
  bag: "가방",
  accessory: "악세서리",
  etc: "기타",
};

const TABS = ["방문예약", "픽업서비스"] as const;
type Tab = (typeof TABS)[number];

interface QuoteInfo {
  serviceId: number;
  quoteState: QuoteState;
  status: string | null;
  amount: number | null;
  chatRoomId: number | null;
  offerId: number | null;
}

export default function CartScreen() {
  const insets = useSafeAreaInsets();
  const { items, removeItem, updateItemQuote } = useCart();
  const { token } = useAuth();

  const [activeTab, setActiveTab] = useState<Tab>("방문예약");
  const [scheduledAt, setScheduledAt] = useState<string | null>(null);
  const [scheduledAtISO, setScheduledAtISO] = useState<string | null>(null);
  const [scheduleSheetVisible, setScheduleSheetVisible] = useState(false);
  const [bookingSheetVisible, setBookingSheetVisible] = useState(false);
  const [openingChatFor, setOpeningChatFor] = useState<number | null>(null);

  const quoteItems = useMemo(() => items.filter(i => i.priceType === "QUOTE"), [items]);
  const fixedItems = useMemo(() => items.filter(i => i.priceType !== "QUOTE"), [items]);

  const fetchQuoteStatuses = useCallback(async () => {
    if (!token || quoteItems.length === 0) return;
    try {
      const ids = quoteItems.map(i => i.serviceId).join(",");
      const data = await apiFetch<{ quotes: QuoteInfo[] }>(`/chat/quotes?serviceIds=${ids}`);
      for (const q of data.quotes) {
        updateItemQuote(
          q.serviceId,
          q.quoteState,
          q.amount,
          q.chatRoomId,
          q.offerId,
        );
      }
    } catch { /* ignore */ }
  }, [token, quoteItems, updateItemQuote]);

  useEffect(() => {
    if (quoteItems.length === 0) return;
    fetchQuoteStatuses();
    const timer = setInterval(fetchQuoteStatuses, 10000);
    return () => clearInterval(timer);
  }, [fetchQuoteStatuses, quoteItems.length]);

  const total = useMemo(
    () => items.reduce((sum, i) => {
      if (i.priceType === "QUOTE") {
        return sum + (i.quotedPrice ?? 0);
      }
      return sum + i.price;
    }, 0),
    [items],
  );

  const hasUnresolvedQuotes = useMemo(
    () => quoteItems.some(i => i.quoteStatus !== "ACCEPTED"),
    [quoteItems],
  );

  const expertGroups = useMemo(() => {
    const map = new Map<number, CartItem[]>();
    for (const item of items) {
      const arr = map.get(item.expertId) ?? [];
      arr.push(item);
      map.set(item.expertId, arr);
    }
    return Array.from(map.entries()).map(([expertId, groupItems]) => ({
      expertId,
      expertName: groupItems[0].expertName,
      expertProfileImageUrl: groupItems[0].expertProfileImageUrl,
      items: groupItems,
    }));
  }, [items]);

  const handleBooking = () => {
    if (!token) {
      Alert.alert("로그인 필요", "로그인이 필요합니다. 로그인 화면으로 이동할까요?", [
        { text: "취소", style: "cancel" },
        { text: "이동", onPress: () => router.push("/login") },
      ]);
      return;
    }
    if (items.length === 0) return;
    setBookingSheetVisible(true);
  };

  const handleRemove = (serviceId: number) => {
    const item = items.find(i => i.serviceId === serviceId);
    const hasActiveQuote =
      item?.priceType === "QUOTE" &&
      (item.quoteStatus === "REQUESTED" || item.quoteStatus === "NEGOTIATING") &&
      !!item.chatRoomId;

    if (!hasActiveQuote) {
      removeItem(serviceId);
      return;
    }

    const doRemove = async () => {
      try {
        await apiFetch(`/chat/rooms/${item!.chatRoomId}/quote-cancel`, {
          method: "PATCH",
          body: JSON.stringify({ serviceId }),
        });
      } catch { /* ignore — still remove from cart */ }
      removeItem(serviceId);
    };

    if (Platform.OS === "web") {
      const confirmed = window.confirm(
        "이 항목을 삭제하면 진행 중인 견적 요청이 자동으로 취소됩니다.\n삭제하시겠습니까?"
      );
      if (confirmed) void doRemove();
    } else {
      Alert.alert(
        "견적 요청 취소",
        "이 항목을 삭제하면 진행 중인 견적 요청이 자동으로 취소됩니다.\n삭제하시겠습니까?",
        [
          { text: "돌아가기", style: "cancel" },
          { text: "삭제", style: "destructive", onPress: () => void doRemove() },
        ],
      );
    }
  };

  const handleOpenChat = async (item: CartItem) => {
    if (!token) {
      router.push("/login");
      return;
    }
    setOpeningChatFor(item.serviceId);
    try {
      const data = await apiFetch<{ id: number }>("/chat/rooms", {
        method: "POST",
        body: JSON.stringify({ expertId: item.expertId }),
      });
      // chatRoomId를 cart item에 즉시 저장 (폴링 대기 없이 삭제 알림에 사용)
      if (!item.chatRoomId) {
        updateItemQuote(item.serviceId, item.quoteStatus ?? null, item.quotedPrice, data.id, item.offerId);
      }
      router.push(`/chat/${data.id}`);
    } catch {
      /* ignore */
    } finally {
      setOpeningChatFor(null);
    }
  };

  const isCheckoutDisabled = items.length === 0 || !scheduledAt || hasUnresolvedQuotes;

  return (
    <View style={[styles.container, { paddingTop: insets.top }]}>
      <AppHeader title="장바구니" onBack={() => router.back()} />

      <View style={styles.tabRow}>
        {TABS.map((t) => (
          <Pressable
            key={t}
            style={[styles.tabItem, activeTab === t && styles.tabItemActive]}
            onPress={() => setActiveTab(t)}
          >
            <Text style={[styles.tabText, activeTab === t && styles.tabTextActive]}>
              {t}
            </Text>
          </Pressable>
        ))}
      </View>

      {items.length === 0 ? (
        <View style={styles.emptyContainer}>
          <PngIcon name="cart" size={48} color="#AAA" />
          <Text style={styles.emptyTitle}>장바구니가 비어있습니다</Text>
          <Text style={styles.emptySub}>수선집에서 서비스를 찾아보세요</Text>
          <Pressable style={styles.browseBtn} onPress={() => router.push("/")}>
            <Text style={styles.browseBtnText}>서비스 둘러보기</Text>
          </Pressable>
        </View>
      ) : (
        <>
          <ScrollView
            showsVerticalScrollIndicator={false}
            contentContainerStyle={{ paddingBottom: 140 }}
          >
            <View style={styles.scheduleRow}>
              <View style={styles.scheduleAvatar}>
                <Feather name="calendar" size={20} color="#666" />
              </View>
              <View style={styles.scheduleInfo}>
                <Text style={styles.scheduleName}>예약 일정</Text>
                {scheduledAt ? (
                  <Text style={styles.scheduleDate}>{scheduledAt}</Text>
                ) : (
                  <Text style={styles.schedulePlaceholder}>일정을 선택해 주세요</Text>
                )}
              </View>
              <Pressable
                style={styles.scheduleBtn}
                onPress={() => setScheduleSheetVisible(true)}
              >
                <Text style={styles.scheduleBtnText}>일정 선택</Text>
              </Pressable>
            </View>

            {expertGroups.map((group) => (
              <View key={group.expertId} style={styles.expertSection}>
                <View style={styles.expertHeader}>
                  {group.expertProfileImageUrl ? (
                    <Image source={{ uri: group.expertProfileImageUrl }} style={styles.expertAvatar} />
                  ) : (
                    <View style={[styles.expertAvatar, styles.expertAvatarPlaceholder]}>
                      <Feather name="user" size={14} color="#AAA" />
                    </View>
                  )}
                  <Text style={styles.expertName}>{group.expertName} 전문가</Text>
                </View>

                {group.items.map((item, idx) => (
                  <View key={item.serviceId}>
                    {idx > 0 && <View style={styles.itemDivider} />}
                    <View style={styles.serviceCard}>
                      <View style={styles.serviceTopRow}>
                        <View style={styles.serviceThumbnail}>
                          {item.imageUrl ? (
                            <Image
                              source={{ uri: item.imageUrl }}
                              style={styles.serviceThumbnailImg}
                              resizeMode="cover"
                            />
                          ) : null}
                        </View>
                        <View style={styles.serviceInfo}>
                          <View style={styles.serviceNameRow}>
                            <Text style={styles.serviceName} numberOfLines={2}>
                              {item.serviceTitle}
                            </Text>
                            <Pressable
                              onPress={() => handleRemove(item.serviceId)}
                              style={styles.removeBtn}
                              hitSlop={8}
                            >
                              <PngIcon name="x" size={18} color="#999" />
                            </Pressable>
                          </View>

                          {!!item.category && (
                            <View style={styles.categoryPill}>
                              <Text style={styles.categoryPillTxt}>
                                {CATEGORY_LABELS[item.category] ?? item.category}
                              </Text>
                            </View>
                          )}

                          {item.priceType === "QUOTE" ? (
                            <View style={styles.quoteBadgeRow}>
                              {item.quoteStatus === "ACCEPTED" ? (
                                <View style={[styles.quoteBadge, styles.quoteBadgeAccepted]}>
                                  <Text style={[styles.quoteBadgeTxt, styles.quoteBadgeTxtAccepted]}>견적 수락</Text>
                                </View>
                              ) : item.quoteStatus === "EXPIRED" ? (
                                <View style={[styles.quoteBadge, styles.quoteBadgeExpired]}>
                                  <Text style={[styles.quoteBadgeTxt, styles.quoteBadgeTxtExpired]}>견적 만료</Text>
                                </View>
                              ) : item.quoteStatus === "NEGOTIATING" ? (
                                <View style={[styles.quoteBadge, styles.quoteBadgeNegotiating]}>
                                  <Text style={[styles.quoteBadgeTxt, styles.quoteBadgeTxtNegotiating]}>견적 협의중</Text>
                                </View>
                              ) : (
                                <View style={[styles.quoteBadge, styles.quoteBadgePending]}>
                                  <Text style={[styles.quoteBadgeTxt, styles.quoteBadgeTxtPending]}>견적 요청중</Text>
                                </View>
                              )}
                            </View>
                          ) : (
                            <Text style={styles.basePrice}>
                              {item.basePrice.toLocaleString()}원
                            </Text>
                          )}
                        </View>
                      </View>

                      {item.options.length > 0 && (
                        <View style={styles.optionsBlock}>
                          {item.options.map((opt, oi) => (
                            <View key={oi} style={styles.optionRow}>
                              <Text style={styles.optionTitle}>{opt.title}</Text>
                              <Text style={styles.optionPrice}>+{opt.price.toLocaleString()}원</Text>
                            </View>
                          ))}
                        </View>
                      )}

                      <View style={styles.cardFooter}>
                        {item.priceType === "QUOTE" ? (
                          <Pressable
                            style={styles.chatQuoteBtn}
                            onPress={() => handleOpenChat(item)}
                            disabled={openingChatFor === item.serviceId}
                          >
                            {openingChatFor === item.serviceId ? (
                              <ActivityIndicator size="small" color={PRIMARY} />
                            ) : (
                              <>
                                <Feather name="message-circle" size={14} color={PRIMARY} />
                                <Text style={styles.chatQuoteBtnTxt}>채팅으로 견적받기</Text>
                              </>
                            )}
                          </Pressable>
                        ) : (
                          <Pressable
                            onPress={() => router.push(`/service/${item.serviceId}?expertId=${item.expertId}`)}
                          >
                            <Text style={styles.changeOptions}>옵션 변경</Text>
                          </Pressable>
                        )}
                        <Text style={styles.itemTotal}>
                          {item.priceType === "QUOTE" ? (
                            item.quoteStatus === "ACCEPTED" && item.quotedPrice != null ? (
                              <>
                                {"가격 "}
                                <Text style={styles.itemTotalBold}>{item.quotedPrice.toLocaleString()}원</Text>
                              </>
                            ) : (
                              <Text style={styles.itemTotalQuote}>견적요청</Text>
                            )
                          ) : (
                            <>
                              {"가격 "}
                              <Text style={styles.itemTotalBold}>{item.price.toLocaleString()}원</Text>
                            </>
                          )}
                        </Text>
                      </View>
                    </View>
                  </View>
                ))}
              </View>
            ))}

            {hasUnresolvedQuotes && (
              <View style={styles.quoteWarningBox}>
                <Feather name="alert-circle" size={16} color="#E67E22" />
                <Text style={styles.quoteWarningTxt}>
                  견적 대기중인 항목이 있습니다. 채팅으로 견적을 확정한 후 예약하세요.
                </Text>
              </View>
            )}
          </ScrollView>

          <View style={[styles.bottomBar, { paddingBottom: insets.bottom + 12 }]}>
            <View style={styles.totalRow}>
              <Text style={styles.totalLabel}>최종 결제금액</Text>
              <Text style={styles.totalAmount}>
                {total > 0 ? `${total.toLocaleString()}원` : "견적 후 확정"}
              </Text>
            </View>
            <Pressable
              style={[styles.bookingBtn, isCheckoutDisabled && styles.bookingBtnDisabled]}
              onPress={handleBooking}
              disabled={isCheckoutDisabled}
            >
              <Text style={styles.bookingBtnText}>
                {hasUnresolvedQuotes ? "견적 확정 후 예약 가능" : "예약하기"}
              </Text>
            </Pressable>
          </View>
        </>
      )}

      <ScheduleSheet
        visible={scheduleSheetVisible}
        onClose={() => setScheduleSheetVisible(false)}
        onConfirm={(label, isoDate) => {
          setScheduledAt(label);
          setScheduledAtISO(isoDate);
        }}
        expertId={expertGroups[0]?.expertId}
      />

      <BookingConfirmSheet
        visible={bookingSheetVisible}
        scheduledAt={scheduledAt}
        scheduledAtISO={scheduledAtISO}
        onClose={() => setBookingSheetVisible(false)}
        onEdit={() => setBookingSheetVisible(false)}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: "#fff" },

  tabRow: {
    flexDirection: "row",
    borderBottomWidth: 1.5,
    borderBottomColor: "#E8E9EC",
    backgroundColor: "#fff",
  },
  tabItem: {
    flex: 1,
    alignItems: "center",
    paddingVertical: 12,
    borderBottomWidth: 2,
    borderBottomColor: "transparent",
    marginBottom: -1.5,
  },
  tabItemActive: { borderBottomColor: PRIMARY },
  tabText: { fontSize: 15, fontWeight: "500", color: "#999" },
  tabTextActive: { color: PRIMARY, fontWeight: "700" },

  emptyContainer: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    gap: 10,
    paddingBottom: 60,
  },
  emptyTitle: { fontSize: 16, fontWeight: "600", color: "#555" },
  emptySub: { fontSize: 14, color: "#AAA" },
  browseBtn: {
    marginTop: 8,
    paddingHorizontal: 24,
    paddingVertical: 12,
    backgroundColor: PRIMARY,
    borderRadius: 10,
  },
  browseBtnText: { color: "#fff", fontSize: 14, fontWeight: "700" },

  scheduleRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    paddingHorizontal: 20,
    paddingVertical: 16,
    backgroundColor: "#fff",
    borderBottomWidth: 1,
    borderBottomColor: "#F0F1F3",
  },
  scheduleAvatar: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: "#E8EAED",
    alignItems: "center",
    justifyContent: "center",
  },
  scheduleInfo: { flex: 1 },
  scheduleName: { fontSize: 14, fontWeight: "700", color: "#1A1A1A" },
  scheduleDate: { fontSize: 13, color: "#555", marginTop: 2 },
  schedulePlaceholder: { fontSize: 13, color: "#BBB", marginTop: 2 },
  scheduleBtn: {
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: "#DDD",
  },
  scheduleBtnText: { fontSize: 13, fontWeight: "600", color: "#1A1A1A" },

  expertSection: {
    marginTop: 12,
    backgroundColor: "#fff",
    borderTopWidth: 1,
    borderTopColor: "#F0F1F3",
  },
  expertHeader: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    paddingHorizontal: 20,
    paddingVertical: 14,
  },
  expertAvatar: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: "#E0E0E0",
  },
  expertAvatarPlaceholder: { alignItems: "center", justifyContent: "center" },
  expertName: { fontSize: 14, fontWeight: "700", color: "#1A1A1A" },

  itemDivider: { height: 1, backgroundColor: "#F5F5F5", marginHorizontal: 20 },

  serviceCard: { paddingHorizontal: 20, paddingBottom: 14 },

  serviceTopRow: { flexDirection: "row", gap: 12, alignItems: "flex-start" },
  serviceThumbnail: {
    width: 72,
    height: 72,
    borderRadius: 8,
    backgroundColor: "#E8EAED",
    overflow: "hidden",
    flexShrink: 0,
  },
  serviceThumbnailImg: { width: "100%", height: "100%" },

  serviceInfo: { flex: 1 },
  serviceNameRow: { flexDirection: "row", alignItems: "flex-start", gap: 6 },
  serviceName: {
    flex: 1,
    fontSize: 15,
    fontWeight: "600",
    color: "#1A1A1A",
    lineHeight: 20,
  },
  removeBtn: { padding: 2 },
  categoryPill: {
    alignSelf: "flex-start",
    backgroundColor: "#F0F7FF",
    borderRadius: 4,
    paddingHorizontal: 6,
    paddingVertical: 2,
    marginTop: 4,
    marginBottom: 2,
  },
  categoryPillTxt: { fontSize: 11, fontWeight: "600", color: "#4A90D9" },
  basePrice: { fontSize: 14, color: "#555", marginTop: 6, fontWeight: "500" },

  quoteBadgeRow: { marginTop: 6 },
  quoteBadge: {
    alignSelf: "flex-start",
    borderRadius: 6,
    paddingHorizontal: 8,
    paddingVertical: 3,
  },
  quoteBadgePending: { backgroundColor: "#FFF3E0" },
  quoteBadgeNegotiating: { backgroundColor: "#E8F0FE" },
  quoteBadgeAccepted: { backgroundColor: "#E8F5E9" },
  quoteBadgeExpired: { backgroundColor: "#F5F5F5" },
  quoteBadgeTxt: { fontSize: 12, fontWeight: "600" },
  quoteBadgeTxtPending: { color: "#E67E22" },
  quoteBadgeTxtNegotiating: { color: "#1565C0" },
  quoteBadgeTxtAccepted: { color: PRIMARY },
  quoteBadgeTxtExpired: { color: "#999" },

  optionsBlock: { marginTop: 10, gap: 6 },
  optionRow: { flexDirection: "row", justifyContent: "space-between", alignItems: "center" },
  optionTitle: { fontSize: 13, color: "#666" },
  optionPrice: { fontSize: 13, color: "#444", fontWeight: "500" },

  cardFooter: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginTop: 12,
    paddingTop: 10,
    borderTopWidth: 1,
    borderTopColor: "#F2F3F5",
  },
  changeOptions: { fontSize: 13, color: "#777", textDecorationLine: "underline" },
  chatQuoteBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: PRIMARY,
  },
  chatQuoteBtnTxt: { fontSize: 12, color: PRIMARY, fontWeight: "600" },
  itemTotal: { fontSize: 13, color: "#555" },
  itemTotalBold: { fontWeight: "800", color: "#1A1A1A", fontSize: 14 },
  itemTotalQuote: { fontSize: 13, color: "#E67E22", fontWeight: "600" },

  quoteWarningBox: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 8,
    marginHorizontal: 20,
    marginTop: 12,
    marginBottom: 4,
    padding: 12,
    backgroundColor: "#FFF8F0",
    borderRadius: 10,
    borderWidth: 1,
    borderColor: "#FFE0B2",
  },
  quoteWarningTxt: { flex: 1, fontSize: 13, color: "#E67E22", lineHeight: 18 },

  bottomBar: {
    position: "absolute",
    bottom: 0,
    left: 0,
    right: 0,
    paddingHorizontal: 20,
    paddingTop: 14,
    backgroundColor: "#fff",
    borderTopWidth: 1,
    borderTopColor: "#F0F1F3",
  },
  totalRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 12,
  },
  totalLabel: { fontSize: 15, fontWeight: "600", color: "#1A1A1A" },
  totalAmount: { fontSize: 18, fontWeight: "800", color: PRIMARY },
  bookingBtn: {
    height: 54,
    backgroundColor: PRIMARY,
    borderRadius: 14,
    alignItems: "center",
    justifyContent: "center",
  },
  bookingBtnDisabled: { backgroundColor: "#C8C9CC" },
  bookingBtnText: { color: "#fff", fontSize: 16, fontWeight: "700" },
});
