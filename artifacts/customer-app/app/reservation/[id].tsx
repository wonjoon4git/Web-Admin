import React, { useCallback, useEffect, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  Image,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { router, useLocalSearchParams } from "expo-router";
import { Feather } from "@expo/vector-icons";
import { PngIcon } from "@/components/PngIcon";
import { AppHeader } from "@/components/AppHeader";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { apiFetch } from "@/lib/api";

const PRIMARY = "#2DB25E";
const EXPERT_PLACEHOLDER = require("../../assets/images/icon-profile-placeholder.png");

interface ServiceItem {
  name: string;
  price: number;
}

interface PaymentRequest {
  id: number;
  reservationId: number;
  basePrice: number;
  extraAmount: number | null;
  extraReason: string | null;
  totalAmount: number;
  status: string;
  requestedAt: string;
  paidAt: string | null;
  releasedAt: string | null;
  cancelledAt: string | null;
}

interface ReservationDetail {
  id: number;
  status: string;
  scheduledAt: string | null;
  shopId: number | null;
  shopName: string | null;
  shopAddress: string | null;
  shopPhone: string | null;
  expertId: number | null;
  expertName: string | null;
  expertProfileImageUrl: string | null;
  expertPhone: string | null;
  serviceTitle: string;
  serviceItems: ServiceItem[] | null;
  totalPrice: number | null;
  repairStep: string | null;
  completionDate: string | null;
  customerName: string;
  customerPhone: string | null;
  adminMemo: string | null;
  createdAt: string;
  paymentRequest: PaymentRequest | null;
}

const STATUS_LABEL: Record<string, string> = {
  PENDING: "예약대기",
  CONFIRMED: "예약확정",
  COMPLETED: "수선완료",
  CANCELLED: "예약취소",
};

const REPAIR_STEPS = ["방문전", "수거완료", "수리중", "수거대기", "수선완료"];
const REPAIR_STEP_LABELS: Record<string, string> = {
  방문전: "방문전",
  수거완료: "수거완료",
  수리중: "수리중",
  수거대기: "수거대기",
  수선완료: "수선완료",
};

function RepairProgressBar({ step }: { step: string | null }) {
  const currentIdx = REPAIR_STEPS.indexOf(step ?? "방문전");
  return (
    <View style={styles.progressContainer}>
      <Text style={styles.progressTitle}>수선 진행 현황</Text>
      <View style={styles.progressRow}>
        {REPAIR_STEPS.map((s, i) => {
          const done = i <= currentIdx;
          const active = i === currentIdx;
          return (
            <React.Fragment key={s}>
              <View style={styles.progressItem}>
                <View style={[styles.progressDot, done && styles.progressDotDone, active && styles.progressDotActive]}>
                  {done && <Feather name="check" size={10} color="#fff" />}
                </View>
                <Text style={[styles.progressLabel, active && styles.progressLabelActive]}>
                  {REPAIR_STEP_LABELS[s]}
                </Text>
              </View>
              {i < REPAIR_STEPS.length - 1 && (
                <View style={[styles.progressLine, i < currentIdx && styles.progressLineDone]} />
              )}
            </React.Fragment>
          );
        })}
      </View>
    </View>
  );
}

function fmtDateTime(s: string | null | undefined): string {
  if (!s) return "—";
  const d = new Date(s);
  const days = ["일", "월", "화", "수", "목", "금", "토"];
  const yy = String(d.getFullYear()).slice(2);
  const mm = String(d.getMonth() + 1).padStart(2, "0");
  const dd = String(d.getDate()).padStart(2, "0");
  const day = days[d.getDay()];
  const hours = d.getHours();
  const mins = String(d.getMinutes()).padStart(2, "0");
  const ampm = hours < 12 ? "오전" : "오후";
  const h = hours % 12 || 12;
  return `${yy}.${mm}.${dd}(${day}) ${ampm} ${h}:${mins}`;
}

function fmtDate(s: string | null | undefined): string {
  if (!s) return "—";
  const d = new Date(s);
  const yy = String(d.getFullYear()).slice(2);
  const mm = String(d.getMonth() + 1).padStart(2, "0");
  const dd = String(d.getDate()).padStart(2, "0");
  return `${yy}.${mm}.${dd}`;
}

export default function ReservationDetailScreen() {
  const insets = useSafeAreaInsets();
  const { id } = useLocalSearchParams<{ id: string }>();
  const [reservation, setReservation] = useState<ReservationDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [cancelling, setCancelling] = useState(false);
  const [paying, setPaying] = useState(false);

  const fetchDetail = useCallback(async () => {
    try {
      const data = await apiFetch<{ reservation: ReservationDetail }>(`/reservations/${id}`);
      setReservation(data.reservation);
    } catch {
      Alert.alert("오류", "예약 정보를 불러올 수 없습니다.", [
        { text: "확인", onPress: () => router.back() },
      ]);
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => { fetchDetail(); }, [fetchDetail]);

  const doCancel = async () => {
    setCancelling(true);
    try {
      await apiFetch(`/reservations/${id}/cancel`, { method: "PATCH" });
      Alert.alert("알림", "예약이 취소되었습니다.", [
        {
          text: "확인",
          onPress: () => router.replace("/(tabs)/reservations?subtab=cancelled" as any),
        },
      ]);
      if (Platform.OS === "web") {
        router.replace("/(tabs)/reservations?subtab=cancelled" as any);
      }
    } catch (e: any) {
      Alert.alert("오류", e.message || "취소에 실패했습니다.");
    } finally {
      setCancelling(false);
    }
  };

  const handleCancel = () => {
    if (reservation?.paymentRequest?.status === "HELD") {
      Alert.alert("취소 불가", "결제 완료된 예약은 취소할 수 없습니다.\n고객센터에 문의해주세요.");
      return;
    }
    if (Platform.OS === "web") {
      if (window.confirm("정말 예약을 취소하시겠습니까?")) {
        doCancel();
      }
    } else {
      Alert.alert("예약 취소", "정말 예약을 취소하시겠습니까?", [
        { text: "아니오", style: "cancel" },
        { text: "취소하기", style: "destructive", onPress: doCancel },
      ]);
    }
  };

  const handlePay = () => {
    const total = reservation?.paymentRequest?.totalAmount;
    const totalStr = total != null ? `${total.toLocaleString()}원` : "해당 금액";
    Alert.alert(
      "결제 확인",
      `${totalStr}을 결제하시겠습니까?\n결제 후에는 취소가 어려울 수 있습니다.`,
      [
        { text: "취소", style: "cancel" },
        {
          text: "결제하기",
          onPress: async () => {
            setPaying(true);
            try {
              await apiFetch(`/reservations/${id}/payment/pay`, { method: "PATCH" });
              await fetchDetail();
              Alert.alert("결제 완료", "결제가 완료되었습니다. 에스크로 보관 중입니다.");
            } catch (e: any) {
              Alert.alert("오류", e.message || "결제에 실패했습니다.");
            } finally {
              setPaying(false);
            }
          },
        },
      ],
    );
  };

  const canCancel = (reservation?.status === "PENDING" || reservation?.status === "CONFIRMED")
    && reservation?.paymentRequest?.status !== "HELD";

  const serviceItems = reservation?.serviceItems as ServiceItem[] | null;
  const hasServiceItems = Array.isArray(serviceItems) && serviceItems.length > 0;

  if (loading) {
    return (
      <View style={[styles.root, { paddingTop: insets.top }]}>
        <AppHeader
          title="예약 상세"
          titleLeft
          right={
            <Pressable onPress={() => router.back()} hitSlop={10}>
              <PngIcon name="x" size={20} color="#1A1A1A" />
            </Pressable>
          }
        />
        <ActivityIndicator color={PRIMARY} style={{ marginTop: 80 }} />
      </View>
    );
  }

  if (!reservation) return null;

  return (
    <View style={[styles.root, { paddingTop: insets.top }]}>
      <AppHeader
        title="예약 상세"
        titleLeft
        right={
          <Pressable onPress={() => router.back()} hitSlop={10}>
            <PngIcon name="x" size={20} color="#1A1A1A" />
          </Pressable>
        }
      />

      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.content}>
        <Text style={styles.pageTitle}>예약 내역을 확인해주세요</Text>

        {/* SHOP / DATETIME CARD */}
        <View style={styles.section}>
          <View style={styles.shopRow}>
            <View style={styles.shopAvatar}>
              <Feather name="home" size={18} color="#AAA" />
            </View>
            <View style={styles.shopInfo}>
              <Text style={styles.shopName}>{reservation.shopName ?? "—"}</Text>
              <Text style={styles.shopDatetime}>{fmtDateTime(reservation.scheduledAt)}</Text>
            </View>
          </View>
        </View>

        {/* EXPERT + SERVICE SECTION */}
        <View style={styles.section}>
          <View style={styles.expertRow}>
            <View style={styles.expertAvatar}>
              <Image
                source={reservation.expertProfileImageUrl ? { uri: reservation.expertProfileImageUrl } : EXPERT_PLACEHOLDER}
                style={styles.expertAvatarImg}
                resizeMode="cover"
              />
            </View>
            <Text style={styles.expertName}>{reservation.expertName ?? "—"} 전문가</Text>
          </View>

          <View style={styles.divider} />

          {/* Service breakdown */}
          {hasServiceItems ? (
            <View style={styles.serviceItemsBlock}>
              {serviceItems!.map((item, i) => (
                <View key={i} style={styles.serviceItemRow}>
                  <Text style={styles.serviceItemName}>{item.name}</Text>
                  <Text style={styles.serviceItemPrice}>{item.price.toLocaleString()}원</Text>
                </View>
              ))}
              {(reservation.totalPrice != null) && (
                <View style={[styles.serviceItemRow, styles.serviceTotalRow]}>
                  <Text style={styles.serviceTotalLabel}>합계</Text>
                  <Text style={styles.serviceTotalValue}>{reservation.totalPrice.toLocaleString()}원</Text>
                </View>
              )}
            </View>
          ) : (
            <View style={styles.serviceRow}>
              <View style={styles.serviceChipsWrap}>
                {reservation.serviceTitle.split(", ").map((t, i) => (
                  <View key={i} style={styles.serviceChip}>
                    <Text style={styles.serviceChipTxt}>{t.trim()}</Text>
                  </View>
                ))}
              </View>
              {(reservation.totalPrice != null) && (
                <View style={styles.servicePriceRow}>
                  <Text style={styles.servicePriceLabel}>예상 금액</Text>
                  <Text style={styles.servicePriceValue}>{reservation.totalPrice.toLocaleString()}원</Text>
                </View>
              )}
            </View>
          )}

          {reservation.adminMemo ? (
            <View style={styles.noteRow}>
              <Text style={styles.noteLabel}>메모</Text>
              <Text style={styles.noteValue}>{reservation.adminMemo}</Text>
            </View>
          ) : null}
        </View>

        {/* 수선 진행 현황 (CONFIRMED 이상) */}
        {(reservation.status === "CONFIRMED" || reservation.status === "COMPLETED") && (
          <View style={styles.section}>
            <RepairProgressBar step={reservation.repairStep ?? "방문전"} />
            {reservation.completionDate && (
              <View style={[styles.infoRow, { marginTop: 10 }]}>
                <Text style={styles.infoLabel}>
                  {reservation.status === "COMPLETED" ? "완료일" : "완료 예정일"}
                </Text>
                <Text style={[styles.infoValue, { color: PRIMARY, fontWeight: "600" }]}>
                  {fmtDate(reservation.completionDate)}
                </Text>
              </View>
            )}
          </View>
        )}

        {/* 예약자 정보 */}
        <View style={styles.section}>
          <View style={styles.sectionHeaderRow}>
            <Text style={styles.sectionTitle}>예약자 정보</Text>
          </View>
          <View style={styles.infoRow}>
            <Text style={styles.infoLabel}>예약자</Text>
            <Text style={styles.infoValue}>{reservation.customerName}</Text>
          </View>
          <View style={styles.infoRow}>
            <Text style={styles.infoLabel}>연락처</Text>
            <Text style={styles.infoValue}>{reservation.customerPhone ?? "—"}</Text>
          </View>
        </View>

        {/* 위치 */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>위치</Text>
          <View style={styles.infoRow}>
            <Text style={styles.infoLabel}>주소</Text>
            <Text style={styles.infoValue} numberOfLines={2}>{reservation.shopAddress ?? "—"}</Text>
          </View>
          <View style={styles.infoRow}>
            <Text style={styles.infoLabel}>전화번호</Text>
            <Text style={styles.infoValue}>{reservation.shopPhone ?? "—"}</Text>
          </View>
        </View>

        {/* 결제 섹션 */}
        {reservation.paymentRequest && (
          <View style={styles.paySection}>
            <Text style={styles.paySectionTitle}>결제 내역</Text>
            <View style={styles.payRow}>
              <Text style={styles.payLabel}>기본 금액</Text>
              <Text style={styles.payValue}>{reservation.paymentRequest.basePrice.toLocaleString()}원</Text>
            </View>
            {reservation.paymentRequest.extraAmount != null && reservation.paymentRequest.extraAmount > 0 && (
              <View style={styles.payRow}>
                <Text style={styles.payLabel}>
                  추가 금액{reservation.paymentRequest.extraReason ? ` (${reservation.paymentRequest.extraReason})` : ""}
                </Text>
                <Text style={styles.payValue}>+{reservation.paymentRequest.extraAmount.toLocaleString()}원</Text>
              </View>
            )}
            <View style={[styles.payRow, styles.payTotalRow]}>
              <Text style={styles.payTotalLabel}>합계</Text>
              <Text style={styles.payTotalValue}>{reservation.paymentRequest.totalAmount.toLocaleString()}원</Text>
            </View>

            {reservation.paymentRequest.status === "PENDING" && (
              <Pressable
                style={[styles.payBtn, paying && { opacity: 0.6 }]}
                onPress={handlePay}
                disabled={paying}
              >
                {paying
                  ? <ActivityIndicator color="#fff" size="small" />
                  : <Text style={styles.payBtnTxt}>결제하기</Text>
                }
              </Pressable>
            )}
            {reservation.paymentRequest.status === "HELD" && (
              <View style={styles.payHeldChip}>
                <Feather name="check-circle" size={14} color={PRIMARY} />
                <Text style={styles.payHeldChipTxt}>결제 완료 · 에스크로 보관중</Text>
              </View>
            )}
            {reservation.paymentRequest.status === "RELEASED" && (
              <View style={styles.payReleasedChip}>
                <Text style={styles.payReleasedChipTxt}>정산 완료</Text>
              </View>
            )}
          </View>
        )}

        {/* STATUS INFO */}
        <View style={styles.statusSection}>
          <View style={styles.statusRow}>
            <Text style={styles.statusLabel}>예약 상태</Text>
            <Text style={[styles.statusValue, { color: PRIMARY }]}>
              {STATUS_LABEL[reservation.status] ?? reservation.status}
            </Text>
          </View>
        </View>

        {/* 취소 버튼 */}
        {canCancel && (
          <Pressable style={styles.cancelBtn} onPress={handleCancel} disabled={cancelling}>
            {cancelling ? (
              <ActivityIndicator color={PRIMARY} size="small" />
            ) : (
              <Text style={styles.cancelBtnTxt}>예약 취소하기</Text>
            )}
          </Pressable>
        )}

        <View style={{ height: 40 }} />
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: "#fff" },
  header: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 16,
    paddingVertical: 14,
    borderBottomWidth: 1,
    borderBottomColor: "#F0F1F3",
  },
  headerTitle: { fontSize: 16, fontWeight: "700", color: "#1A1A1A" },
  closeBtn: { position: "absolute", right: 16 },

  content: { paddingHorizontal: 20, paddingTop: 20 },
  pageTitle: { fontSize: 18, fontWeight: "700", color: "#1A1A1A", marginBottom: 20 },

  section: {
    borderWidth: 1,
    borderColor: "#EBEBEB",
    borderRadius: 14,
    padding: 16,
    marginBottom: 14,
  },
  shopRow: { flexDirection: "row", alignItems: "center", gap: 14 },
  shopAvatar: {
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: "#F0F1F3",
    alignItems: "center",
    justifyContent: "center",
  },
  shopInfo: { flex: 1, gap: 3 },
  shopName: { fontSize: 15, fontWeight: "600", color: "#1A1A1A" },
  shopDatetime: { fontSize: 13, color: "#999" },

  expertRow: { flexDirection: "row", alignItems: "center", gap: 14, marginBottom: 12 },
  expertAvatar: {},
  expertAvatarImg: { width: 52, height: 52, borderRadius: 26, backgroundColor: "#E4E6EA" },
  avatarPlaceholder: { alignItems: "center", justifyContent: "center" },
  expertName: { fontSize: 16, fontWeight: "700", color: "#1A1A1A" },
  divider: { height: 1, backgroundColor: "#F0F1F3", marginBottom: 12 },

  serviceRow: { paddingVertical: 4 },
  serviceChipsWrap: { flexDirection: "row", flexWrap: "wrap", gap: 6, marginBottom: 8 },
  serviceChip: {
    backgroundColor: "#F0F8F4",
    borderRadius: 20,
    paddingHorizontal: 12,
    paddingVertical: 5,
  },
  serviceChipTxt: { fontSize: 13, color: PRIMARY, fontWeight: "500" },
  servicePriceRow: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", marginTop: 4 },
  servicePriceLabel: { fontSize: 13, color: "#999" },
  servicePriceValue: { fontSize: 13, fontWeight: "700", color: "#1A1A1A" },

  serviceItemsBlock: { gap: 0 },
  serviceItemRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    paddingVertical: 5,
  },
  serviceItemName: { fontSize: 13, color: "#555" },
  serviceItemPrice: { fontSize: 13, color: "#1A1A1A" },
  serviceTotalRow: {
    marginTop: 6,
    paddingTop: 8,
    borderTopWidth: 1,
    borderTopColor: "#F0F1F3",
  },
  serviceTotalLabel: { fontSize: 14, fontWeight: "700", color: "#1A1A1A" },
  serviceTotalValue: { fontSize: 14, fontWeight: "700", color: PRIMARY },

  noteRow: { flexDirection: "row", gap: 12, marginTop: 8 },
  noteLabel: { fontSize: 13, color: "#999", width: 40 },
  noteValue: { fontSize: 13, color: "#555", flex: 1 },

  progressContainer: { gap: 10 },
  progressTitle: { fontSize: 13, fontWeight: "600", color: "#1A1A1A" },
  progressRow: { flexDirection: "row", alignItems: "center" },
  progressItem: { alignItems: "center", gap: 4, flex: 0 },
  progressDot: {
    width: 20,
    height: 20,
    borderRadius: 10,
    backgroundColor: "#E0E0E0",
    alignItems: "center",
    justifyContent: "center",
  },
  progressDotDone: { backgroundColor: PRIMARY },
  progressDotActive: { backgroundColor: PRIMARY },
  progressLabel: { fontSize: 9, color: "#AAA", textAlign: "center", width: 38 },
  progressLabelActive: { color: PRIMARY, fontWeight: "700" },
  progressLine: { flex: 1, height: 2, backgroundColor: "#E0E0E0", marginBottom: 14 },
  progressLineDone: { backgroundColor: PRIMARY },

  sectionHeaderRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 12,
  },
  sectionTitle: { fontSize: 14, fontWeight: "700", color: "#1A1A1A", marginBottom: 12 },
  infoRow: {
    flexDirection: "row",
    alignItems: "flex-start",
    justifyContent: "space-between",
    paddingVertical: 5,
    gap: 16,
  },
  infoLabel: { fontSize: 13, color: "#999", width: 52 },
  infoValue: { fontSize: 13, color: "#1A1A1A", flex: 1, textAlign: "right" },

  statusSection: {
    borderWidth: 1,
    borderColor: "#EBEBEB",
    borderRadius: 14,
    padding: 16,
    marginBottom: 14,
  },
  statusRow: { flexDirection: "row", justifyContent: "space-between" },
  statusLabel: { fontSize: 14, fontWeight: "700", color: "#1A1A1A" },
  statusValue: { fontSize: 14, fontWeight: "700" },

  cancelBtn: {
    borderWidth: 1.5,
    borderColor: PRIMARY,
    borderRadius: 12,
    paddingVertical: 14,
    alignItems: "center",
    marginTop: 4,
  },
  cancelBtnTxt: { fontSize: 15, fontWeight: "600", color: PRIMARY },

  paySection: {
    borderWidth: 1,
    borderColor: "#EBEBEB",
    borderRadius: 14,
    padding: 16,
    marginBottom: 14,
  },
  paySectionTitle: { fontSize: 14, fontWeight: "700", color: "#1A1A1A", marginBottom: 12 },
  payRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    paddingVertical: 5,
  },
  payLabel: { fontSize: 13, color: "#999" },
  payValue: { fontSize: 13, color: "#1A1A1A" },
  payTotalRow: {
    marginTop: 8,
    paddingTop: 10,
    borderTopWidth: 1,
    borderTopColor: "#F0F1F3",
  },
  payTotalLabel: { fontSize: 14, fontWeight: "700", color: "#1A1A1A" },
  payTotalValue: { fontSize: 14, fontWeight: "700", color: PRIMARY },
  payBtn: {
    marginTop: 14,
    height: 50,
    borderRadius: 12,
    backgroundColor: PRIMARY,
    alignItems: "center",
    justifyContent: "center",
  },
  payBtnTxt: { fontSize: 15, fontWeight: "700", color: "#fff" },
  payHeldChip: {
    marginTop: 12,
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    backgroundColor: "#E8F7EE",
    borderRadius: 8,
    paddingHorizontal: 12,
    paddingVertical: 10,
  },
  payHeldChipTxt: { fontSize: 13, fontWeight: "600", color: PRIMARY },
  payReleasedChip: {
    marginTop: 12,
    backgroundColor: "#F5F5F5",
    borderRadius: 8,
    paddingHorizontal: 12,
    paddingVertical: 10,
    alignItems: "center",
  },
  payReleasedChipTxt: { fontSize: 13, color: "#888" },
});
