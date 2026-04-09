import React, { useState, useMemo } from "react";
import {
  View,
  Text,
  StyleSheet,
  Pressable,
  ScrollView,
  Modal,
  Alert,
  ActivityIndicator,
  Image,
  useWindowDimensions,
} from "react-native";

import { ms, hs, vs } from "@/lib/scale";
import { Feather } from "@expo/vector-icons";
import { PngIcon } from "./PngIcon";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { router } from "expo-router";
import { useCart, CartItem } from "@/contexts/CartContext";
import { useAuth } from "@/contexts/AuthContext";
import { apiFetch } from "@/lib/api";
import { useResponsive } from "@/lib/responsive";

const PRIMARY = "#2DB25E";

function itemEffectivePrice(item: CartItem): number {
  if (item.priceType === "QUOTE") {
    return item.quotedPrice ?? 0;
  }
  return item.price;
}

interface Props {
  visible: boolean;
  scheduledAt: string | null;
  scheduledAtISO: string | null;
  onClose: () => void;
  onEdit: () => void;
}

interface ExpertGroup {
  expertId: number;
  expertName: string;
  expertProfileImageUrl?: string | null;
  items: CartItem[];
  subtotal: number;
}

export default function BookingConfirmSheet({
  visible,
  scheduledAt,
  scheduledAtISO,
  onClose,
  onEdit,
}: Props) {
  const insets = useSafeAreaInsets();
  const { height: screenHeight } = useWindowDimensions();
  const { isDesktop } = useResponsive();
  const { items, clearCart } = useCart();
  const { user, token } = useAuth();

  const [expanded, setExpanded] = useState(false);
  const [loading, setLoading] = useState(false);

  const expertGroups: ExpertGroup[] = useMemo(() => {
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
      subtotal: groupItems.reduce((s, i) => s + itemEffectivePrice(i), 0),
    }));
  }, [items]);

  const total = useMemo(
    () => items.reduce((s, i) => s + itemEffectivePrice(i), 0),
    [items],
  );

  const firstGroup = expertGroups[0];
  const totalItemCount = items.length;
  const extraCount = totalItemCount - 1;
  const summaryLabel =
    firstGroup
      ? extraCount > 0
        ? `${firstGroup.expertName} 전문가 외 ${extraCount}건`
        : `${firstGroup.expertName} 전문가 1건`
      : "서비스 없음";

  const handleConfirm = async () => {
    if (!token) {
      Alert.alert("알림", "로그인이 필요합니다.");
      return;
    }
    setLoading(true);
    try {
      for (const group of expertGroups) {
        const allOptions = group.items.flatMap((i) => i.options.map((o) => o.title));
        const quoteItems = group.items.filter((i) => i.priceType === "QUOTE");
        const offerId = quoteItems.length === 1 ? (quoteItems[0].offerId ?? null) : null;
        await apiFetch("/reservations", {
          method: "POST",
          body: JSON.stringify({
            expertId: group.expertId,
            shopId: group.items[0].shopId,
            serviceTitle: group.items.map((i) => i.serviceTitle).join(", "),
            serviceItems: group.items.map((i) => ({
              name: i.serviceTitle,
              price: itemEffectivePrice(i),
            })),
            scheduledAt: scheduledAtISO ?? new Date().toISOString(),
            note: allOptions.length > 0 ? allOptions.join(", ") : null,
            totalPrice: group.subtotal > 0 ? group.subtotal : null,
            offerId,
          }),
        });
      }
      clearCart();
      onClose();
      router.replace("/booking-success");
    } catch (err: any) {
      Alert.alert(
        "예약 오류",
        err?.message ?? "예약 중 오류가 발생했습니다. 다시 시도해주세요.",
      );
    } finally {
      setLoading(false);
    }
  };

  /* ── Scrollable body ── */
  const scrollBody = (
    <ScrollView
      showsVerticalScrollIndicator={false}
      style={{ flex: 1 }}
      contentContainerStyle={styles.scrollContent}
    >
      <Text style={styles.heading}>아래 내용이 맞는지 확인해주세요</Text>

      <View style={styles.scheduleCard}>
        <View style={styles.scheduleAvatar}>
          <Feather name="user" size={20} color="#AAA" />
        </View>
        <View style={styles.scheduleInfo}>
          <Text style={styles.scheduleName}>{user?.name ?? "상호명"}</Text>
          <Text style={styles.scheduleTime}>{scheduledAt ?? "일정 미선택"}</Text>
        </View>
      </View>

      <View style={styles.expertCard}>
        <Pressable style={styles.expertCollapsedRow} onPress={() => setExpanded((v) => !v)}>
          <View style={styles.expertAvatarSmall}>
            {firstGroup?.expertProfileImageUrl ? (
              <Image source={{ uri: firstGroup.expertProfileImageUrl }} style={styles.expertAvatarImg} />
            ) : (
              <Feather name="user" size={14} color="#AAA" />
            )}
          </View>
          <Text style={styles.expertSummaryText}>{summaryLabel}</Text>
          <PngIcon name={expanded ? "chevron-up" : "chevron-down"} size={16} color="#888" />
        </Pressable>

        {!expanded && (
          <View style={styles.collapsedPrice}>
            <Text style={styles.collapsedPriceLabel}>가격</Text>
            <Text style={styles.collapsedPriceValue}>{total.toLocaleString()}원</Text>
          </View>
        )}

        {expanded && (
          <View style={styles.expandedBody}>
            {expertGroups.map((group, gi) => (
              <View key={group.expertId} style={[gi > 0 && styles.expertGroupDivider]}>
                <View style={styles.expertGroupHeader}>
                  <View style={styles.expertAvatarMed}>
                    {group.expertProfileImageUrl ? (
                      <Image source={{ uri: group.expertProfileImageUrl }} style={styles.expertAvatarImg} />
                    ) : (
                      <Feather name="user" size={14} color="#AAA" />
                    )}
                  </View>
                  <Text style={styles.expertGroupName}>{group.expertName} 전문가</Text>
                </View>
                {group.items.map((item, ii) => (
                  <View key={item.serviceId} style={[styles.itemBlock, ii > 0 && styles.itemBlockGap]}>
                    <View style={styles.itemRow}>
                      <Text style={styles.itemName}>{item.serviceTitle}</Text>
                      {item.priceType === "QUOTE" ? (
                        <Text style={styles.itemQuoteBadge}>견적확정</Text>
                      ) : (
                        <Text style={styles.itemBasePrice}>{item.basePrice.toLocaleString()}원</Text>
                      )}
                    </View>
                    {item.options.map((opt, oi) => (
                      <View key={oi} style={styles.itemRow}>
                        <Text style={styles.optionName}>{opt.title}</Text>
                        <Text style={styles.optionPrice}>+{opt.price.toLocaleString()}원</Text>
                      </View>
                    ))}
                    <View style={styles.itemPriceRow}>
                      <Text style={styles.itemPriceLabel}>가격</Text>
                      <Text style={styles.itemPriceValue}>{itemEffectivePrice(item).toLocaleString()}원</Text>
                    </View>
                  </View>
                ))}
              </View>
            ))}
            <View style={styles.totalRow}>
              <Text style={styles.totalLabel}>가격</Text>
              <Text style={styles.totalValue}>{total.toLocaleString()}원</Text>
            </View>
          </View>
        )}
      </View>

      <View style={styles.bookerCard}>
        <View style={styles.bookerHeader}>
          <Text style={styles.bookerTitle}>예약자 정보</Text>
          <Pressable style={styles.editSmallBtn} onPress={() => { onClose(); router.push("/my/profile"); }}>
            <Text style={styles.editSmallText}>수정하기</Text>
          </Pressable>
        </View>
        <View style={styles.bookerRow}>
          <Text style={styles.bookerLabel}>예약자</Text>
          <Text style={styles.bookerValue}>{user?.name ?? "—"}</Text>
        </View>
        <View style={styles.bookerRow}>
          <Text style={styles.bookerLabel}>연락처</Text>
          <Text style={styles.bookerValue}>{user?.email ?? "010-0000-0000"}</Text>
        </View>
      </View>
    </ScrollView>
  );

  /* ── Bottom action buttons ── */
  const actionButtons = (
    <View style={[styles.bottomButtons, isDesktop && deskStyles.bottomButtons]}>
      <Pressable style={styles.editBtn} onPress={onEdit}>
        <Text style={styles.editBtnText}>수정하기</Text>
      </Pressable>
      <Pressable
        style={[styles.confirmBtn, loading && { opacity: 0.7 }]}
        onPress={handleConfirm}
        disabled={loading}
      >
        {loading ? (
          <ActivityIndicator color="#fff" size="small" />
        ) : (
          <Text style={styles.confirmBtnText}>예약 신청하기</Text>
        )}
      </Pressable>
    </View>
  );

  /* ══════════════════════════════════════════════
     DESKTOP: centered dialog (only on wide viewports)
  ══════════════════════════════════════════════ */
  if (isDesktop) {
    return (
      <Modal visible={visible} animationType="fade" transparent onRequestClose={onClose}>
        <Pressable style={styles.backdrop} onPress={onClose}>
          <Pressable style={deskStyles.dialog} onPress={() => {}}>
            {/* Header */}
            <View style={deskStyles.header}>
              <Text style={deskStyles.headerTitle}>예약하기</Text>
              <Pressable onPress={onClose} style={deskStyles.closeBtn} hitSlop={8}>
                <PngIcon name="x" size={20} color="#1A1A1A" />
              </Pressable>
            </View>

            {/* Scrollable content */}
            {scrollBody}

            {/* Action buttons pinned at bottom */}
            {actionButtons}
          </Pressable>
        </Pressable>
      </Modal>
    );
  }

  /* ══════════════════════════════════════════════
     MOBILE: bottom sheet
     top + bottom anchoring gives definite height
     so flex:1 on ScrollView works in Yoga layout.
  ══════════════════════════════════════════════ */
  return (
    <Modal visible={visible} animationType="slide" transparent onRequestClose={onClose}>
      {/* Backdrop */}
      <Pressable style={styles.backdrop} onPress={onClose} />

      {/* Sheet — anchored top(8%) → bottom for definite height */}
      <View
        style={[
          styles.sheet,
          { top: screenHeight * 0.08, paddingBottom: insets.bottom + 16 },
        ]}
      >
        {/* Header */}
        <View style={styles.header}>
          <View style={{ width: 32 }} />
          <Text style={styles.headerTitle}>예약하기</Text>
          <Pressable onPress={onClose} style={styles.closeBtn} hitSlop={8}>
            <PngIcon name="x" size={20} color="#1A1A1A" />
          </Pressable>
        </View>

        {/* Scrollable content — flex:1 fills space between header and buttons */}
        {scrollBody}

        {/* Action buttons pinned at bottom */}
        {actionButtons}
      </View>
    </Modal>
  );
}

/* ─── Desktop dialog styles ─── */
const deskStyles = StyleSheet.create({
  dialog: {
    width: 520,
    maxHeight: "88%" as any,
    backgroundColor: "#fff",
    borderRadius: 20,
    overflow: "hidden",
    flexDirection: "column",
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.18,
    shadowRadius: 24,
    elevation: 16,
  },
  header: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 24,
    paddingVertical: 18,
    borderBottomWidth: 1,
    borderBottomColor: "#F0F1F3",
  },
  headerTitle: { fontSize: 17, fontWeight: "700", color: "#1A1A1A" },
  closeBtn: {
    padding: 6,
    borderRadius: 8,
    backgroundColor: "#F5F5F5",
  },
  bottomButtons: {
    paddingHorizontal: 24,
    paddingBottom: 24,
    borderTopWidth: 1,
    borderTopColor: "#F0F1F3",
  },
});

const styles = StyleSheet.create({
  backdrop: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: "rgba(0,0,0,0.45)",
    justifyContent: "center",
    alignItems: "center",
  },
  sheet: {
    position: "absolute",
    bottom: 0,
    left: 0,
    right: 0,
    backgroundColor: "#fff",
    borderTopLeftRadius: hs(20),
    borderTopRightRadius: hs(20),
  },

  header: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: hs(20),
    paddingVertical: vs(16),
    borderBottomWidth: 1,
    borderBottomColor: "#F0F1F3",
  },
  headerTitle: { fontSize: ms(16), fontWeight: "700", color: "#1A1A1A" },
  closeBtn: { padding: hs(4) },

  scrollContent: { paddingHorizontal: hs(20), paddingTop: vs(20), paddingBottom: vs(12) },

  heading: {
    fontSize: ms(16),
    fontWeight: "700",
    color: "#1A1A1A",
    marginBottom: vs(16),
  },

  scheduleCard: {
    flexDirection: "row",
    alignItems: "center",
    gap: hs(12),
    backgroundColor: "#F8F9FA",
    borderRadius: hs(12),
    padding: hs(16),
    marginBottom: vs(12),
  },
  scheduleAvatar: {
    width: hs(44),
    height: hs(44),
    borderRadius: hs(22),
    backgroundColor: "#E0E0E0",
    alignItems: "center",
    justifyContent: "center",
  },
  scheduleInfo: { flex: 1 },
  scheduleName: { fontSize: ms(14), fontWeight: "700", color: "#1A1A1A" },
  scheduleTime: { fontSize: ms(13), color: "#555", marginTop: vs(3) },

  expertCard: {
    borderRadius: hs(12),
    borderWidth: 1,
    borderColor: "#E8EAED",
    overflow: "hidden",
    marginBottom: vs(12),
  },
  expertCollapsedRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: hs(10),
    paddingHorizontal: hs(14),
    paddingVertical: vs(14),
  },
  expertAvatarSmall: {
    width: hs(28),
    height: hs(28),
    borderRadius: hs(14),
    backgroundColor: "#E0E0E0",
    alignItems: "center",
    justifyContent: "center",
    overflow: "hidden",
  },
  expertAvatarImg: { width: "100%", height: "100%" },
  expertSummaryText: {
    flex: 1,
    fontSize: ms(14),
    fontWeight: "600",
    color: "#1A1A1A",
  },
  collapsedPrice: {
    flexDirection: "row",
    justifyContent: "space-between",
    paddingHorizontal: hs(14),
    paddingBottom: vs(14),
  },
  collapsedPriceLabel: { fontSize: ms(14), color: "#555" },
  collapsedPriceValue: {
    fontSize: ms(15),
    fontWeight: "800",
    color: PRIMARY,
  },

  expandedBody: { paddingHorizontal: hs(14), paddingBottom: vs(14) },

  expertGroupDivider: {
    borderTopWidth: 1,
    borderTopColor: "#F0F1F3",
    marginTop: vs(14),
    paddingTop: vs(14),
  },
  expertGroupHeader: {
    flexDirection: "row",
    alignItems: "center",
    gap: hs(10),
    marginBottom: vs(12),
  },
  expertAvatarMed: {
    width: hs(32),
    height: hs(32),
    borderRadius: hs(16),
    backgroundColor: "#E0E0E0",
    alignItems: "center",
    justifyContent: "center",
    overflow: "hidden",
  },
  expertGroupName: { fontSize: ms(14), fontWeight: "700", color: "#1A1A1A" },

  itemBlock: {},
  itemBlockGap: {
    marginTop: vs(14),
    paddingTop: vs(14),
    borderTopWidth: 1,
    borderTopColor: "#F5F5F5",
  },
  itemRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: vs(4),
  },
  itemName: { fontSize: ms(14), fontWeight: "600", color: "#1A1A1A", flex: 1 },
  itemBasePrice: { fontSize: ms(14), color: "#555" },
  itemQuoteBadge: {
    fontSize: ms(12), fontWeight: "600", color: "#2DB25E",
    backgroundColor: "#E8F5E9", paddingHorizontal: hs(8), paddingVertical: vs(3), borderRadius: hs(6),
  },
  optionName: { fontSize: ms(13), color: "#888", flex: 1 },
  optionPrice: { fontSize: ms(13), color: "#777" },
  itemPriceRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    marginTop: vs(6),
  },
  itemPriceLabel: { fontSize: ms(13), color: "#555" },
  itemPriceValue: { fontSize: ms(14), fontWeight: "700", color: "#1A1A1A" },

  totalRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginTop: vs(16),
    paddingTop: vs(12),
    borderTopWidth: 1.5,
    borderTopColor: "#E8EAED",
  },
  totalLabel: { fontSize: ms(15), fontWeight: "600", color: "#1A1A1A" },
  totalValue: { fontSize: ms(17), fontWeight: "800", color: PRIMARY },

  bookerCard: {
    borderRadius: hs(12),
    borderWidth: 1,
    borderColor: "#E8EAED",
    padding: hs(16),
    gap: vs(10),
  },
  bookerHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },
  bookerTitle: { fontSize: ms(14), fontWeight: "700", color: "#1A1A1A" },
  editSmallBtn: {
    paddingHorizontal: hs(12),
    paddingVertical: vs(6),
    borderRadius: hs(6),
    borderWidth: 1,
    borderColor: "#DDD",
  },
  editSmallText: { fontSize: ms(12), fontWeight: "600", color: "#555" },
  bookerRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },
  bookerLabel: { fontSize: ms(14), color: "#888" },
  bookerValue: { fontSize: ms(14), fontWeight: "500", color: "#1A1A1A" },

  bottomButtons: {
    flexDirection: "row",
    gap: hs(10),
    paddingHorizontal: hs(20),
    paddingTop: vs(12),
  },
  editBtn: {
    flex: 1,
    height: vs(52),
    borderRadius: hs(14),
    borderWidth: 1.5,
    borderColor: "#DDD",
    alignItems: "center",
    justifyContent: "center",
  },
  editBtnText: { fontSize: ms(15), fontWeight: "600", color: "#555" },
  confirmBtn: {
    flex: 2,
    height: vs(52),
    backgroundColor: PRIMARY,
    borderRadius: hs(14),
    alignItems: "center",
    justifyContent: "center",
  },
  confirmBtnText: { color: "#fff", fontSize: ms(15), fontWeight: "700" },
});
