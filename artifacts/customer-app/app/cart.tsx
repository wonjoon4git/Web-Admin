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

if (Platform.OS === "web" && typeof document !== "undefined") {
  const id = "__cart-hover-styles";
  if (!document.getElementById(id)) {
    const el = document.createElement("style");
    el.id = id;
    el.textContent = `
      .__cart-booking-btn:not([disabled]) { transition: opacity 0.14s ease, transform 0.12s ease; cursor: pointer; }
      .__cart-booking-btn:not([disabled]):hover { opacity: 0.9; transform: translateY(-1px); }
      .__cart-booking-btn:not([disabled]):focus-visible { outline: 2px solid #2DB25E; outline-offset: 2px; }
      .__cart-schedule-btn { cursor: pointer; transition: background 0.14s ease; }
      .__cart-schedule-btn:hover { background: rgba(45,178,94,0.04) !important; }
    `;
    document.head.appendChild(el);
  }
}
import { ms, hs, vs } from "@/lib/scale";
import { router, useFocusEffect } from "expo-router";
import { Feather } from "@expo/vector-icons";
import { PngIcon } from "@/components/PngIcon";
import { AppHeader } from "@/components/AppHeader";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useCart, CartItem, QuoteState } from "@/contexts/CartContext";
import { useAuth } from "@/contexts/AuthContext";
import ScheduleSheet from "@/components/ScheduleSheet";
import BookingConfirmSheet from "@/components/BookingConfirmSheet";
import { apiFetch } from "@/lib/api";
import { useResponsive, CONTENT_MAX_WIDTH, DESKTOP_NAV_HEIGHT } from "@/lib/responsive";
import { DesktopPageHeader } from "@/components/desktop/DesktopPageHeader";
import { DesktopShell } from "@/components/desktop/DesktopShell";

const PRIMARY = "#2DB25E";
const BG = "#F6F8FA";
const CART_STICKY = Platform.select<object>({
  web: { position: "sticky", top: DESKTOP_NAV_HEIGHT },
  default: {},
})!;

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
  const { isDesktop } = useResponsive();
  const { items, removeItem, updateItemQuote } = useCart();
  const { token } = useAuth();
  const [isFocused, setIsFocused] = useState(true);
  useFocusEffect(useCallback(() => { setIsFocused(true); return () => setIsFocused(false); }, []));

  const [activeTab, setActiveTab] = useState<Tab>("방문예약");
  const [scheduledAt, setScheduledAt] = useState<string | null>(null);
  const [scheduledAtISO, setScheduledAtISO] = useState<string | null>(null);
  const [scheduleSheetVisible, setScheduleSheetVisible] = useState(false);
  const [bookingSheetVisible, setBookingSheetVisible] = useState(false);
  const [openingChatFor, setOpeningChatFor] = useState<number | null>(null);

  const quoteItems = useMemo(() => items.filter(i => i.priceType === "QUOTE"), [items]);

  const fetchQuoteStatuses = useCallback(async () => {
    if (!token || quoteItems.length === 0) return;
    try {
      const ids = quoteItems.map(i => i.serviceId).join(",");
      const data = await apiFetch<{ quotes: QuoteInfo[] }>(`/chat/quotes?serviceIds=${ids}`);
      for (const q of data.quotes) {
        updateItemQuote(q.serviceId, q.quoteState, q.amount, q.chatRoomId, q.offerId);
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
      if (i.priceType === "QUOTE") return sum + (i.quotedPrice ?? 0);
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
    const isQuote = item?.priceType === "QUOTE";
    const isAccepted = isQuote && item?.quoteStatus === "ACCEPTED" && !!item.chatRoomId;
    const hasActiveQuote =
      isQuote &&
      (item?.quoteStatus === "REQUESTED" || item?.quoteStatus === "NEGOTIATING") &&
      !!item?.chatRoomId;

    if (!isAccepted && !hasActiveQuote) {
      removeItem(serviceId);
      return;
    }

    const doRemove = async () => {
      try {
        await apiFetch(`/chat/rooms/${item!.chatRoomId}/quote-cancel`, {
          method: "PATCH",
          body: JSON.stringify({ serviceId }),
        });
      } catch { /* ignore */ }
      removeItem(serviceId);
    };

    if (isAccepted) {
      if (Platform.OS === "web") {
        const confirmed = window.confirm(
          "제안받은 견적이 더이상 유효하지 않게 됩니다.\n삭제하면 다시 견적을 요청해야 합니다.\n그래도 삭제하시겠습니까?"
        );
        if (confirmed) void doRemove();
      } else {
        Alert.alert(
          "견적 삭제 확인",
          "제안받은 견적이 더이상 유효하지 않게 됩니다.\n삭제하면 다시 견적을 요청해야 합니다.\n그래도 삭제하시겠습니까?",
          [
            { text: "돌아가기", style: "cancel" },
            { text: "삭제", style: "destructive", onPress: () => void doRemove() },
          ],
        );
      }
    } else {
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

  const tabRowJSX = (
    <View style={styles.tabRow}>
      {TABS.map((t) => (
        <Pressable key={t} style={styles.tabItem} onPress={() => setActiveTab(t)}>
          <Text style={[styles.tabText, activeTab === t && styles.tabTextActive]}>{t}</Text>
          {activeTab === t && <View style={styles.tabUnderline} />}
        </Pressable>
      ))}
    </View>
  );

  const itemsScrollJSX = (
    <ScrollView
      showsVerticalScrollIndicator={false}
      contentContainerStyle={{ paddingBottom: isDesktop ? 60 : insets.bottom + 200, backgroundColor: BG }}
    >
            {/* 예약 일정 카드 */}
            <View style={styles.scheduleCard}>
              <View style={styles.scheduleIconWrap}>
                <Feather name="calendar" size={18} color={PRIMARY} />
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
                style={[styles.scheduleBtn, scheduledAt && styles.scheduleBtnActive]}
                onPress={() => setScheduleSheetVisible(true)}
              >
                <Text style={[styles.scheduleBtnText, scheduledAt && styles.scheduleBtnTextActive]}>
                  {scheduledAt ? "변경" : "일정 선택"}
                </Text>
              </Pressable>
            </View>

            {expertGroups.map((group) => (
              <View key={group.expertId} style={styles.expertSection}>
                <View style={styles.expertHeader}>
                  {group.expertProfileImageUrl ? (
                    <Image source={{ uri: group.expertProfileImageUrl }} style={styles.expertAvatar} />
                  ) : (
                    <View style={[styles.expertAvatar, styles.expertAvatarPlaceholder]}>
                      <Feather name="user" size={14} color="#999" />
                    </View>
                  )}
                  <Text style={styles.expertName}>{group.expertName} 전문가</Text>
                  <View style={styles.expertItemCount}>
                    <Text style={styles.expertItemCountTxt}>{group.items.length}개</Text>
                  </View>
                </View>

                <View style={styles.cardsWrap}>
                  {group.items.map((item, idx) => (
                    <View key={item.serviceId} style={[styles.serviceCard, idx > 0 && { marginTop: 10 }]}>
                      <View style={styles.serviceTopRow}>
                        <View style={styles.serviceThumbnail}>
                          {item.imageUrl ? (
                            <Image source={{ uri: item.imageUrl }} style={styles.serviceThumbnailImg} resizeMode="cover" />
                          ) : (
                            <View style={styles.thumbnailPlaceholder}>
                              <Feather name="scissors" size={18} color="#CCC" />
                            </View>
                          )}
                        </View>
                        <View style={styles.serviceInfo}>
                          <View style={styles.serviceNameRow}>
                            <Text style={styles.serviceName} numberOfLines={2}>{item.serviceTitle}</Text>
                            <Pressable onPress={() => handleRemove(item.serviceId)} style={styles.removeBtn} hitSlop={8}>
                              <Feather name="x" size={16} color="#BCC" />
                            </Pressable>
                          </View>

                          <View style={styles.pillsRow}>
                            {!!item.category && (
                              <View style={styles.categoryPill}>
                                <Text style={styles.categoryPillTxt}>{CATEGORY_LABELS[item.category] ?? item.category}</Text>
                              </View>
                            )}
                            {item.priceType === "QUOTE" && (
                              <View style={[
                                styles.quoteBadge,
                                item.quoteStatus === "ACCEPTED" ? styles.quoteBadgeAccepted
                                : item.quoteStatus === "EXPIRED" ? styles.quoteBadgeExpired
                                : item.quoteStatus === "NEGOTIATING" ? styles.quoteBadgeNegotiating
                                : styles.quoteBadgePending,
                              ]}>
                                <View style={[
                                  styles.quoteDot,
                                  item.quoteStatus === "ACCEPTED" ? { backgroundColor: PRIMARY }
                                  : item.quoteStatus === "EXPIRED" ? { backgroundColor: "#999" }
                                  : item.quoteStatus === "NEGOTIATING" ? { backgroundColor: "#1565C0" }
                                  : { backgroundColor: "#E67E22" },
                                ]} />
                                <Text style={[
                                  styles.quoteBadgeTxt,
                                  item.quoteStatus === "ACCEPTED" ? styles.quoteBadgeTxtAccepted
                                  : item.quoteStatus === "EXPIRED" ? styles.quoteBadgeTxtExpired
                                  : item.quoteStatus === "NEGOTIATING" ? styles.quoteBadgeTxtNegotiating
                                  : styles.quoteBadgeTxtPending,
                                ]}>
                                  {item.quoteStatus === "ACCEPTED" ? "견적 수락"
                                    : item.quoteStatus === "EXPIRED" ? "견적 만료"
                                    : item.quoteStatus === "NEGOTIATING" ? "견적 협의중"
                                    : "견적 요청중"}
                                </Text>
                              </View>
                            )}
                          </View>

                          {item.priceType !== "QUOTE" && (
                            <Text style={styles.basePrice}>{item.basePrice.toLocaleString()}원</Text>
                          )}
                        </View>
                      </View>

                      {item.options.length > 0 && (
                        <View style={styles.optionsBlock}>
                          {item.options.map((opt, oi) => (
                            <View key={oi} style={styles.optionRow}>
                              <Text style={styles.optionTitle}>+ {opt.title}</Text>
                              <Text style={styles.optionPrice}>{opt.price.toLocaleString()}원</Text>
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
                                <Feather name="message-circle" size={13} color={PRIMARY} />
                                <Text style={styles.chatQuoteBtnTxt}>채팅으로 견적받기</Text>
                              </>
                            )}
                          </Pressable>
                        ) : (
                          <Pressable
                            style={styles.changeOptionsBtn}
                            onPress={() => router.push(`/service/${item.serviceId}?expertId=${item.expertId}`)}
                          >
                            <Feather name="sliders" size={12} color="#888" />
                            <Text style={styles.changeOptionsTxt}>옵션 변경</Text>
                          </Pressable>
                        )}

                        <View style={styles.priceChip}>
                          {item.priceType === "QUOTE" ? (
                            item.quoteStatus === "ACCEPTED" && item.quotedPrice != null ? (
                              <Text style={styles.priceChipAmt}>{item.quotedPrice.toLocaleString()}원</Text>
                            ) : (
                              <Text style={styles.priceChipQuote}>견적요청</Text>
                            )
                          ) : (
                            <Text style={styles.priceChipAmt}>{item.price.toLocaleString()}원</Text>
                          )}
                        </View>
                      </View>
                    </View>
                  ))}
                </View>
              </View>
            ))}

            {hasUnresolvedQuotes && (
              <View style={styles.quoteWarningBox}>
                <View style={styles.warningIconWrap}>
                  <Feather name="alert-circle" size={15} color="#E67E22" />
                </View>
                <Text style={styles.quoteWarningTxt}>
                  견적 대기중인 항목이 있습니다. 채팅으로 견적을 확정한 후 예약하세요.
                </Text>
              </View>
            )}
    </ScrollView>
  );

  if (isDesktop) {
    return (
      <DesktopShell isFocused={isFocused} backgroundColor="#F0F2F5" noPad scrollable={false}>
        <View style={styles.deskWrapper}>
          <DesktopPageHeader
            icon="shopping-bag"
            title="장바구니"
            subtitle="수선 서비스를 담고 한번에 예약하세요"
            right={
              items.length > 0 ? (
                <View style={styles.deskItemCount}>
                  <Text style={styles.deskItemCountTxt}>총 {items.length}개</Text>
                </View>
              ) : undefined
            }
          />

          {items.length === 0 ? (
            <View style={styles.deskCard}>
              {tabRowJSX}
              <View style={styles.emptyContainer}>
                <View style={styles.emptyIconWrap}>
                  <PngIcon name="cart" size={36} color="#BBB" />
                </View>
                <Text style={styles.emptyTitle}>장바구니가 비어있습니다</Text>
                <Text style={styles.emptySub}>마음에 드는 수선 서비스를 담아보세요</Text>
                <Pressable style={styles.browseBtn} onPress={() => router.push("/")}>
                  <Feather name="search" size={14} color="#fff" />
                  <Text style={styles.browseBtnText}>서비스 둘러보기</Text>
                </Pressable>
              </View>
            </View>
          ) : (
            <View style={styles.deskRow}>
              {/* LEFT / MAIN column */}
              <View style={styles.deskMainCol}>
                {tabRowJSX}
                {itemsScrollJSX}
              </View>

              {/* RIGHT: sticky summary panel */}
              <View style={[styles.deskSideCol, CART_STICKY]}>
                <View style={styles.summaryPanel}>
                  <Text style={styles.summaryPanelTitle}>결제 정보</Text>

                  <Pressable
                    className="__cart-schedule-btn"
                    style={styles.summaryScheduleRow}
                    onPress={() => setScheduleSheetVisible(true)}
                  >
                    <View style={{ flex: 1 }}>
                      <Text style={styles.summaryLabel}>예약 일정</Text>
                      <Text style={scheduledAt ? styles.summaryDate : styles.summaryPlaceholder}>
                        {scheduledAt ?? "일정을 선택해 주세요"}
                      </Text>
                    </View>
                    <Feather name="chevron-right" size={16} color="#CCC" />
                  </Pressable>

                  <View style={styles.summaryDivider} />

                  <View style={styles.summaryTotalRow}>
                    <Text style={styles.totalLabel}>최종 결제 예상금액</Text>
                    <Text style={styles.totalAmount}>
                      {total > 0 ? `${total.toLocaleString()}원` : "견적 후 확정"}
                    </Text>
                  </View>

                  <Pressable
                    className="__cart-booking-btn"
                    style={[styles.bookingBtn, isCheckoutDisabled && styles.bookingBtnDisabled]}
                    onPress={handleBooking}
                    disabled={isCheckoutDisabled}
                  >
                    {!isCheckoutDisabled && (
                      <Feather name="check-circle" size={16} color="#fff" style={{ marginRight: 6 }} />
                    )}
                    <Text style={styles.bookingBtnText}>
                      {hasUnresolvedQuotes
                        ? "견적 확정 후 예약 가능"
                        : !scheduledAt
                          ? "일정을 선택해 주세요"
                          : "예약하기"}
                    </Text>
                  </Pressable>

                  {hasUnresolvedQuotes && (
                    <View style={[styles.quoteWarningBox, { marginTop: 12, marginBottom: 0 }]}>
                      <View style={styles.warningIconWrap}>
                        <Feather name="alert-circle" size={15} color="#E67E22" />
                      </View>
                      <Text style={styles.quoteWarningTxt}>
                        견적 대기중인 항목이 있습니다.
                      </Text>
                    </View>
                  )}
                </View>
              </View>
            </View>
          )}
        </View>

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
      </DesktopShell>
    );
  }

  return (
    <View style={styles.container}>
      <View style={{ height: insets.top, backgroundColor: "#fff" }} />
      <View style={{ alignSelf: "center" as const, width: "100%", maxWidth: CONTENT_MAX_WIDTH, flex: 1 }}>
        <AppHeader title="장바구니" onBack={() => router.back()} />

        {items.length === 0 ? (
          <View style={{ flex: 1 }}>
            {tabRowJSX}
            <View style={styles.emptyContainer}>
              <View style={styles.emptyIconWrap}>
                <PngIcon name="cart" size={36} color="#BBB" />
              </View>
              <Text style={styles.emptyTitle}>장바구니가 비어있습니다</Text>
              <Text style={styles.emptySub}>마음에 드는 수선 서비스를 담아보세요</Text>
              <Pressable style={styles.browseBtn} onPress={() => router.push("/")}>
                <Feather name="search" size={14} color="#fff" />
                <Text style={styles.browseBtnText}>서비스 둘러보기</Text>
              </Pressable>
            </View>
          </View>
        ) : (
          <View style={{ flex: 1 }}>
            {tabRowJSX}
            {itemsScrollJSX}
          </View>
        )}
      </View>

      {/* MOBILE BOTTOM BAR */}
      {items.length > 0 && (
        <View style={[styles.bottomBar, { paddingBottom: insets.bottom + 14 }]}>
          <View style={styles.totalRow}>
            <Text style={styles.totalLabel}>최종 결제 예상금액</Text>
            <Text style={styles.totalAmount}>
              {total > 0 ? `${total.toLocaleString()}원` : "견적 후 확정"}
            </Text>
          </View>
          <Pressable
            style={[styles.bookingBtn, isCheckoutDisabled && styles.bookingBtnDisabled]}
            onPress={handleBooking}
            disabled={isCheckoutDisabled}
          >
            {!isCheckoutDisabled && (
              <Feather name="check-circle" size={16} color="#fff" style={{ marginRight: 6 }} />
            )}
            <Text style={styles.bookingBtnText}>
              {hasUnresolvedQuotes
                ? "견적 확정 후 예약 가능"
                : !scheduledAt
                  ? "일정을 선택해 주세요"
                  : "예약하기"}
            </Text>
          </Pressable>
        </View>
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
  container: { flex: 1, backgroundColor: BG },

  tabRow: {
    flexDirection: "row",
    borderBottomWidth: 1,
    borderBottomColor: "#EBEBEB",
    backgroundColor: "#fff",
  },
  tabItem: {
    flex: 1,
    alignItems: "center",
    paddingVertical: vs(12),
    position: "relative",
  },
  tabText: { fontSize: ms(14), fontWeight: "500", color: "#AAA" },
  tabTextActive: { color: "#1A1A1A", fontWeight: "700" },
  tabUnderline: {
    position: "absolute",
    bottom: 0,
    left: "10%",
    right: "10%",
    height: 2,
    borderRadius: 1,
    backgroundColor: PRIMARY,
  },

  emptyContainer: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    gap: vs(10),
    paddingBottom: vs(60),
    backgroundColor: "#fff",
  },
  emptyIconWrap: {
    width: hs(80),
    height: hs(80),
    borderRadius: hs(40),
    backgroundColor: "#F4F5F7",
    alignItems: "center",
    justifyContent: "center",
    marginBottom: vs(4),
  },
  emptyTitle: { fontSize: ms(16), fontWeight: "700", color: "#444" },
  emptySub: { fontSize: ms(14), color: "#AAA" },
  browseBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: hs(6),
    marginTop: vs(10),
    paddingHorizontal: hs(24),
    paddingVertical: vs(12),
    backgroundColor: PRIMARY,
    borderRadius: hs(12),
  },
  browseBtnText: { color: "#fff", fontSize: ms(14), fontWeight: "700" },

  /* Schedule */
  scheduleCard: {
    flexDirection: "row",
    alignItems: "center",
    gap: hs(12),
    marginHorizontal: hs(16),
    marginTop: vs(16),
    marginBottom: vs(4),
    paddingHorizontal: hs(16),
    paddingVertical: vs(14),
    backgroundColor: "#fff",
    borderRadius: hs(16),
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.06,
    shadowRadius: 6,
    elevation: 2,
  },
  scheduleIconWrap: {
    width: hs(42),
    height: hs(42),
    borderRadius: hs(21),
    backgroundColor: "#E8F8EF",
    alignItems: "center",
    justifyContent: "center",
  },
  scheduleInfo: { flex: 1 },
  scheduleName: { fontSize: ms(13), fontWeight: "700", color: "#1A1A1A" },
  scheduleDate: { fontSize: ms(13), color: PRIMARY, marginTop: vs(2), fontWeight: "600" },
  schedulePlaceholder: { fontSize: ms(13), color: "#BBB", marginTop: vs(2) },
  scheduleBtn: {
    paddingHorizontal: hs(14),
    paddingVertical: vs(8),
    borderRadius: hs(10),
    borderWidth: 1.5,
    borderColor: "#DDD",
    backgroundColor: "#fff",
  },
  scheduleBtnActive: { borderColor: PRIMARY, backgroundColor: "#E8F8EF" },
  scheduleBtnText: { fontSize: ms(13), fontWeight: "600", color: "#666" },
  scheduleBtnTextActive: { color: PRIMARY },

  /* Expert group */
  expertSection: {
    marginTop: vs(14),
  },
  expertHeader: {
    flexDirection: "row",
    alignItems: "center",
    gap: hs(8),
    paddingHorizontal: hs(20),
    paddingBottom: vs(10),
  },
  expertAvatar: {
    width: hs(32),
    height: hs(32),
    borderRadius: hs(16),
    backgroundColor: "#E0E0E0",
  },
  expertAvatarPlaceholder: { alignItems: "center", justifyContent: "center" },
  expertName: { flex: 1, fontSize: ms(14), fontWeight: "700", color: "#1A1A1A" },
  expertItemCount: {
    paddingHorizontal: hs(8),
    paddingVertical: vs(3),
    backgroundColor: "#F0F1F3",
    borderRadius: hs(20),
  },
  expertItemCountTxt: { fontSize: ms(12), fontWeight: "600", color: "#777" },

  cardsWrap: { paddingHorizontal: hs(16), paddingBottom: vs(4) },

  /* Service card */
  serviceCard: {
    backgroundColor: "#fff",
    borderRadius: hs(16),
    padding: hs(14),
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.06,
    shadowRadius: 6,
    elevation: 2,
  },
  serviceTopRow: { flexDirection: "row", gap: hs(12), alignItems: "flex-start" },
  serviceThumbnail: {
    width: hs(72),
    height: hs(72),
    borderRadius: hs(10),
    backgroundColor: "#F0F1F3",
    overflow: "hidden",
    flexShrink: 0,
  },
  serviceThumbnailImg: { width: "100%", height: "100%" },
  thumbnailPlaceholder: { flex: 1, alignItems: "center", justifyContent: "center" },

  serviceInfo: { flex: 1 },
  serviceNameRow: { flexDirection: "row", alignItems: "flex-start", gap: hs(4) },
  serviceName: {
    flex: 1,
    fontSize: ms(14),
    fontWeight: "700",
    color: "#1A1A1A",
    lineHeight: ms(20),
  },
  removeBtn: { padding: hs(2), marginTop: vs(1) },

  pillsRow: { flexDirection: "row", flexWrap: "wrap", gap: hs(6), marginTop: vs(6) },
  categoryPill: {
    backgroundColor: "#EFF6FF",
    borderRadius: hs(6),
    paddingHorizontal: hs(7),
    paddingVertical: vs(2),
  },
  categoryPillTxt: { fontSize: ms(11), fontWeight: "600", color: "#3B82F6" },

  quoteBadge: {
    flexDirection: "row",
    alignItems: "center",
    gap: hs(4),
    borderRadius: hs(6),
    paddingHorizontal: hs(7),
    paddingVertical: vs(2),
  },
  quoteDot: { width: hs(6), height: hs(6), borderRadius: hs(3) },
  quoteBadgePending: { backgroundColor: "#FFF3E0" },
  quoteBadgeNegotiating: { backgroundColor: "#E8F0FE" },
  quoteBadgeAccepted: { backgroundColor: "#E8F5E9" },
  quoteBadgeExpired: { backgroundColor: "#F5F5F5" },
  quoteBadgeTxt: { fontSize: ms(11), fontWeight: "700" },
  quoteBadgeTxtPending: { color: "#E67E22" },
  quoteBadgeTxtNegotiating: { color: "#1565C0" },
  quoteBadgeTxtAccepted: { color: PRIMARY },
  quoteBadgeTxtExpired: { color: "#999" },

  basePrice: { fontSize: ms(13), color: "#666", marginTop: vs(6), fontWeight: "500" },

  optionsBlock: {
    marginTop: vs(10),
    paddingTop: vs(10),
    borderTopWidth: 1,
    borderTopColor: "#F2F3F5",
    gap: vs(5),
  },
  optionRow: { flexDirection: "row", justifyContent: "space-between", alignItems: "center" },
  optionTitle: { fontSize: ms(12), color: "#888" },
  optionPrice: { fontSize: ms(12), color: "#555", fontWeight: "600" },

  cardFooter: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginTop: vs(12),
    paddingTop: vs(10),
    borderTopWidth: 1,
    borderTopColor: "#F2F3F5",
  },
  changeOptionsBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: hs(4),
    paddingHorizontal: hs(10),
    paddingVertical: vs(6),
    borderRadius: hs(8),
    backgroundColor: "#F5F6F8",
  },
  changeOptionsTxt: { fontSize: ms(12), color: "#777", fontWeight: "500" },
  chatQuoteBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: hs(5),
    paddingHorizontal: hs(12),
    paddingVertical: vs(7),
    borderRadius: hs(10),
    borderWidth: 1.5,
    borderColor: PRIMARY,
    backgroundColor: "#F0FBF5",
  },
  chatQuoteBtnTxt: { fontSize: ms(12), color: PRIMARY, fontWeight: "700" },
  priceChip: {
    paddingHorizontal: hs(12),
    paddingVertical: vs(5),
    backgroundColor: "#F5F6F8",
    borderRadius: hs(8),
  },
  priceChipAmt: { fontSize: ms(14), fontWeight: "800", color: "#1A1A1A" },
  priceChipQuote: { fontSize: ms(12), color: "#E67E22", fontWeight: "600" },

  quoteWarningBox: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: hs(10),
    marginHorizontal: hs(16),
    marginTop: vs(14),
    padding: hs(14),
    backgroundColor: "#FFFBF0",
    borderRadius: hs(12),
    borderWidth: 1,
    borderColor: "#FFE0B2",
  },
  warningIconWrap: {
    width: hs(26),
    height: hs(26),
    borderRadius: hs(13),
    backgroundColor: "#FFF3CD",
    alignItems: "center",
    justifyContent: "center",
    flexShrink: 0,
  },
  quoteWarningTxt: { flex: 1, fontSize: ms(13), color: "#B45309", lineHeight: ms(19) },

  /* Bottom bar */
  bottomBar: {
    position: "absolute",
    bottom: 0,
    left: 0,
    right: 0,
    paddingHorizontal: hs(20),
    paddingTop: vs(16),
    backgroundColor: "#fff",
    borderTopWidth: 1,
    borderTopColor: "#ECEEF1",
    shadowColor: "#000",
    shadowOffset: { width: 0, height: -3 },
    shadowOpacity: 0.06,
    shadowRadius: 12,
    elevation: 10,
  },
  totalRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: vs(12),
  },
  totalLabel: { fontSize: ms(14), fontWeight: "600", color: "#555" },
  totalAmount: { fontSize: ms(20), fontWeight: "800", color: PRIMARY },
  bookingBtn: {
    flexDirection: "row",
    justifyContent: "center",
    alignItems: "center",
    backgroundColor: PRIMARY,
    borderRadius: hs(14),
    paddingVertical: vs(15),
  },
  bookingBtnDisabled: { backgroundColor: "#C8C9CC" },
  bookingBtnText: { color: "#fff", fontSize: ms(16), fontWeight: "700" },

  /* Desktop layout */
  deskBg: { backgroundColor: "#F0F2F5" },
  deskWrapper: {
    maxWidth: CONTENT_MAX_WIDTH,
    alignSelf: "center" as const,
    width: "100%",
    flex: 1,
    paddingHorizontal: 48,
    paddingTop: 40,
    paddingBottom: 60,
  },
  deskItemCount: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    backgroundColor: "#EAF6EE",
    borderRadius: 20,
    borderWidth: 1,
    borderColor: "#C6EDD8",
  },
  deskItemCountTxt: { fontSize: 13, color: PRIMARY, fontWeight: "600" as const },
  deskCard: {
    backgroundColor: "#fff",
    borderRadius: 20,
    overflow: "hidden" as const,
    marginTop: 16,
    paddingBottom: 40,
    flex: 1,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.08,
    shadowRadius: 20,
    elevation: 5,
    borderWidth: 1,
    borderColor: "rgba(0,0,0,0.04)",
  },
  deskRow: {
    flexDirection: "row",
    alignItems: "flex-start",
    paddingTop: 16,
    paddingBottom: 0,
    gap: 24,
  },
  deskMainCol: {
    flex: 2,
    backgroundColor: "#fff",
    borderRadius: 20,
    overflow: "hidden" as const,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.08,
    shadowRadius: 20,
    elevation: 5,
    borderWidth: 1,
    borderColor: "rgba(0,0,0,0.04)",
  },
  deskSideCol: {
    width: 320,
    alignSelf: "flex-start",
  },
  summaryPanel: {
    backgroundColor: "#fff",
    borderRadius: 20,
    padding: 28,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.08,
    shadowRadius: 20,
    elevation: 5,
    borderWidth: 1,
    borderColor: "rgba(0,0,0,0.04)",
  },
  summaryPanelTitle: {
    fontSize: ms(18),
    fontWeight: "800",
    color: "#1A1A1A",
    marginBottom: 22,
    letterSpacing: -0.3,
  },
  summaryScheduleRow: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#F6F8FA",
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: 12,
    marginBottom: 4,
  },
  summaryLabel: { fontSize: ms(11), color: "#888", marginBottom: 3 },
  summaryDate: { fontSize: ms(14), fontWeight: "600", color: "#1A1A1A" },
  summaryPlaceholder: { fontSize: ms(13), color: "#BBB" },
  summaryDivider: { height: 1, backgroundColor: "#F2F3F5", marginVertical: 16 },
  summaryTotalRow: { marginBottom: 16 },
});
