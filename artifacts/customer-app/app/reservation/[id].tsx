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
import { ms, hs, vs } from "@/lib/scale";
import { router, useLocalSearchParams } from "expo-router";
import { Feather } from "@expo/vector-icons";
import { PngIcon } from "@/components/PngIcon";
import { AppHeader } from "@/components/AppHeader";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { apiFetch } from "@/lib/api";
import { useResponsive, CONTENT_MAX_WIDTH } from "@/lib/responsive";
import { DesktopShell } from "@/components/desktop/DesktopShell";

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
  repairContent: string | null;
  repairImageUrls: string[] | null;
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
    <View>
      <Text style={styles.progressTitle}>수선 진행 현황</Text>
      <View style={styles.progressStepper}>
        {REPAIR_STEPS.map((s, i) => {
          const done = i < currentIdx;
          const active = i === currentIdx;
          const isLast = i === REPAIR_STEPS.length - 1;
          return (
            <View key={s} style={[styles.progressStepRow, { zIndex: REPAIR_STEPS.length - i }]}>
              <View style={styles.progressStepLeft}>
                <View style={[
                  styles.progressDot,
                  done && styles.progressDotDone,
                  active && styles.progressDotActive,
                ]}>
                  {done
                    ? <Feather name="check" size={10} color="#fff" />
                    : active
                    ? <View style={styles.progressDotInner} />
                    : null}
                </View>
                {!isLast && (
                  <View style={[styles.progressConnector, done && styles.progressConnectorDone]} />
                )}
              </View>
              <Text style={[
                styles.progressStepLabel,
                done && styles.progressStepLabelDone,
                active && styles.progressStepLabelActive,
              ]}>
                {REPAIR_STEP_LABELS[s]}
              </Text>
            </View>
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
  const { isDesktop } = useResponsive();
  const { id } = useLocalSearchParams<{ id: string }>();
  const [reservation, setReservation] = useState<ReservationDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [cancelling, setCancelling] = useState(false);
  const [paying, setPaying] = useState(false);
  const [payConfirming, setPayConfirming] = useState(false);
  const [cancelConfirming, setCancelConfirming] = useState(false);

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
      setCancelConfirming(false);
      if (Platform.OS === "web") {
        router.replace("/(tabs)/reservations?subtab=cancelled" as any);
      } else {
        Alert.alert("알림", "예약이 취소되었습니다.", [
          { text: "확인", onPress: () => router.replace("/(tabs)/reservations?subtab=cancelled" as any) },
        ]);
      }
    } catch (e: any) {
      setCancelConfirming(false);
      Alert.alert("오류", e.message || "취소에 실패했습니다.");
    } finally {
      setCancelling(false);
    }
  };

  const handleCancel = () => {
    if (reservation?.paymentRequest?.status === "PAID") {
      Alert.alert("취소 불가", "결제 완료된 예약은 취소할 수 없습니다.\n고객센터에 문의해주세요.");
      return;
    }
    setCancelConfirming(true);
  };

  const doPay = async () => {
    setPaying(true);
    try {
      await apiFetch(`/reservations/${id}/payment/pay`, { method: "PATCH" });
      setPayConfirming(false);
      await fetchDetail();
    } catch (e: any) {
      setPayConfirming(false);
      Alert.alert("오류", e.message || "결제에 실패했습니다.");
    } finally {
      setPaying(false);
    }
  };

  const canCancel = (reservation?.status === "PENDING" || reservation?.status === "CONFIRMED")
    && reservation?.paymentRequest?.status !== "PAID";

  const serviceItems = reservation?.serviceItems as ServiceItem[] | null;
  const hasServiceItems = Array.isArray(serviceItems) && serviceItems.length > 0;

  const totalAmountStr = reservation?.paymentRequest?.totalAmount != null
    ? `${reservation.paymentRequest.totalAmount.toLocaleString()}원`
    : "";

  if (loading) {
    if (isDesktop) {
      return (
        <DesktopShell backgroundColor="#F5F6F8" noPad scrollable={false}>
          <ActivityIndicator color={PRIMARY} style={{ marginTop: 120 }} />
        </DesktopShell>
      );
    }
    return (
      <View style={[styles.root, { paddingTop: insets.top }]}>
        <AppHeader
          title="예약 상세"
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

  const statusBadgeStyle = reservation.status === "CANCELLED"
    ? styles.badgeCancelled
    : reservation.status === "COMPLETED"
    ? styles.badgeCompleted
    : styles.badgeActive;
  const statusBadgeTxtStyle = reservation.status === "CANCELLED"
    ? styles.badgeCancelledTxt
    : reservation.status === "COMPLETED"
    ? styles.badgeCompletedTxt
    : styles.badgeActiveTxt;

  if (isDesktop) {
    return (
      <DesktopShell backgroundColor="#F5F6F8" noPad scrollable={false}>
        <ScrollView showsVerticalScrollIndicator={false}>
          <View style={deskDetail.outer}>
            {/* Page header */}
            <View style={deskDetail.pageHeader}>
              <Pressable onPress={() => router.back()} style={deskDetail.backBtn}>
                <PngIcon name="chevron-left" size={18} color="#555" />
              </Pressable>
              <Text style={deskDetail.pageTitle}>예약 상세</Text>
            </View>

            {/* 2-column layout */}
            <View style={deskDetail.twoCol}>
              {/* LEFT: main detail cards */}
              <View style={deskDetail.mainCol}>
                {/* Status + Title */}
                <View style={deskDetail.card}>
                  <View style={[styles.statusBadge, statusBadgeStyle]}>
                    <Text style={[styles.statusBadgeTxt, statusBadgeTxtStyle]}>
                      {STATUS_LABEL[reservation.status] ?? reservation.status}
                    </Text>
                  </View>
                  <Text style={deskDetail.heroTitle}>예약 내역을 확인해주세요</Text>
                  <Text style={deskDetail.heroSub}>예약번호 #{String(reservation.id).padStart(6, "0")}</Text>
                </View>

                {/* Shop + Schedule */}
                <View style={deskDetail.card}>
                  <View style={styles.cardIconRow}>
                    <View style={styles.cardIcon}>
                      <Feather name="home" size={16} color={PRIMARY} />
                    </View>
                    <View style={styles.shopInfo}>
                      <Text style={styles.shopName}>{reservation.shopName ?? "—"}</Text>
                      <Text style={styles.shopDatetime}>{fmtDateTime(reservation.scheduledAt)}</Text>
                    </View>
                  </View>
                </View>

                {/* Expert + Services */}
                <View style={deskDetail.card}>
                  <View style={styles.expertRow}>
                    <Image
                      source={reservation.expertProfileImageUrl ? { uri: reservation.expertProfileImageUrl } : EXPERT_PLACEHOLDER}
                      style={styles.expertAvatarImg}
                      resizeMode="cover"
                    />
                    <View style={styles.expertInfo}>
                      <Text style={styles.expertNameLabel}>담당 전문가</Text>
                      <Text style={styles.expertName}>{reservation.expertName ?? "—"}</Text>
                    </View>
                  </View>
                  <View style={styles.divider} />
                  <Text style={styles.cardSectionTitle}>서비스</Text>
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
                    <View>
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
                    <>
                      <View style={styles.divider} />
                      <View style={styles.memoRow}>
                        <Feather name="message-square" size={13} color="#999" />
                        <Text style={styles.memoText}>{reservation.adminMemo}</Text>
                      </View>
                    </>
                  ) : null}
                </View>

                {/* Repair Progress */}
                {(reservation.status === "CONFIRMED" || reservation.status === "COMPLETED") && (
                  <View style={deskDetail.card}>
                    <RepairProgressBar step={reservation.repairStep ?? "방문전"} />
                    {reservation.completionDate && (
                      <View style={[styles.infoRow, { marginTop: 12 }]}>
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

                {/* Repair Result */}
                {(reservation.repairStep === "수거대기" || reservation.repairStep === "수선완료") &&
                  (reservation.repairContent || (Array.isArray(reservation.repairImageUrls) && reservation.repairImageUrls.length > 0)) && (
                  <View style={deskDetail.card}>
                    <Text style={styles.cardSectionTitle}>수선 결과</Text>
                    {reservation.repairContent ? (
                      <Text style={styles.repairContentText}>{reservation.repairContent}</Text>
                    ) : null}
                    {Array.isArray(reservation.repairImageUrls) && reservation.repairImageUrls.length > 0 && (
                      <ScrollView
                        horizontal
                        showsHorizontalScrollIndicator={false}
                        style={{ marginTop: reservation.repairContent ? 12 : 0 }}
                        contentContainerStyle={styles.repairImageRow}
                      >
                        {reservation.repairImageUrls.map((url, i) => (
                          <Image
                            key={i}
                            source={{ uri: url }}
                            style={styles.repairImage}
                            resizeMode="cover"
                          />
                        ))}
                      </ScrollView>
                    )}
                  </View>
                )}
              </View>

              {/* RIGHT: sidebar — payment + info + cancel */}
              <View style={deskDetail.sidebar}>
                {/* Payment card */}
                {reservation.paymentRequest && (
                  <View style={deskDetail.sideCard}>
                    <Text style={deskDetail.sideCardTitle}>결제 내역</Text>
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
                      payConfirming ? (
                        <View style={styles.confirmBox}>
                          <Text style={styles.confirmTitle}>결제를 진행할까요?</Text>
                          <Text style={styles.confirmDesc}>{totalAmountStr}이 결제됩니다.{"\n"}결제 후에는 취소가 어려울 수 있습니다.</Text>
                          <View style={styles.confirmBtnRow}>
                            <Pressable style={styles.confirmCancelBtn} onPress={() => setPayConfirming(false)} disabled={paying}>
                              <Text style={styles.confirmCancelTxt}>취소</Text>
                            </Pressable>
                            <Pressable style={[styles.confirmOkBtn, paying && { opacity: 0.6 }]} onPress={doPay} disabled={paying}>
                              {paying ? <ActivityIndicator color="#fff" size="small" /> : <Text style={styles.confirmOkTxt}>결제하기</Text>}
                            </Pressable>
                          </View>
                        </View>
                      ) : (
                        <Pressable style={styles.payBtn} onPress={() => setPayConfirming(true)}>
                          <Text style={styles.payBtnTxt}>결제하기</Text>
                        </Pressable>
                      )
                    )}
                    {reservation.paymentRequest.status === "PAID" && (
                      <View style={styles.payHeldChip}>
                        <Feather name="check-circle" size={14} color={PRIMARY} />
                        <Text style={styles.payHeldChipTxt}>결제 완료 · 에스크로 보관중</Text>
                      </View>
                    )}
                    {reservation.paymentRequest.status === "RELEASED" && (
                      <View style={styles.payReleasedChip}>
                        <Feather name="check" size={13} color="#888" />
                        <Text style={styles.payReleasedChipTxt}>정산 완료</Text>
                      </View>
                    )}
                  </View>
                )}

                {/* Info card */}
                <View style={deskDetail.sideCard}>
                  <Text style={deskDetail.sideCardTitle}>예약자 정보</Text>
                  <View style={styles.infoRow}>
                    <Text style={styles.infoLabel}>예약자</Text>
                    <Text style={styles.infoValue}>{reservation.customerName}</Text>
                  </View>
                  <View style={styles.infoRow}>
                    <Text style={styles.infoLabel}>연락처</Text>
                    <Text style={styles.infoValue}>{reservation.customerPhone ?? "—"}</Text>
                  </View>
                </View>

                {/* Location card */}
                <View style={deskDetail.sideCard}>
                  <Text style={deskDetail.sideCardTitle}>위치</Text>
                  <View style={styles.infoRow}>
                    <Text style={styles.infoLabel}>주소</Text>
                    <Text style={styles.infoValue} numberOfLines={2}>{reservation.shopAddress ?? "—"}</Text>
                  </View>
                  <View style={styles.infoRow}>
                    <Text style={styles.infoLabel}>전화번호</Text>
                    <Text style={styles.infoValue}>{reservation.shopPhone ?? "—"}</Text>
                  </View>
                </View>

                {/* Cancel button */}
                {canCancel && (
                  cancelConfirming ? (
                    <View style={[styles.confirmBox, { backgroundColor: "#fff", borderWidth: 1, borderColor: "#E8E9EB" }]}>
                      <Text style={styles.confirmTitle}>예약을 취소할까요?</Text>
                      <Text style={styles.confirmDesc}>취소 후에는 되돌릴 수 없습니다.</Text>
                      <View style={styles.confirmBtnRow}>
                        <Pressable style={styles.confirmCancelBtn} onPress={() => setCancelConfirming(false)} disabled={cancelling}>
                          <Text style={styles.confirmCancelTxt}>아니오</Text>
                        </Pressable>
                        <Pressable style={[styles.cancelConfirmOkBtn, cancelling && { opacity: 0.6 }]} onPress={doCancel} disabled={cancelling}>
                          {cancelling ? <ActivityIndicator color="#fff" size="small" /> : <Text style={styles.cancelConfirmOkTxt}>예약 취소</Text>}
                        </Pressable>
                      </View>
                    </View>
                  ) : (
                    <Pressable style={[styles.cancelBtn, { backgroundColor: "#fff" }]} onPress={handleCancel} disabled={cancelling}>
                      <Text style={styles.cancelBtnTxt}>예약 취소하기</Text>
                    </Pressable>
                  )
                )}
              </View>
            </View>
          </View>
        </ScrollView>
      </DesktopShell>
    );
  }

  return (
    <View style={[styles.root, { paddingTop: insets.top }]}>
      <AppHeader
        title="예약 상세"
        right={
          <Pressable onPress={() => router.back()} hitSlop={10}>
            <PngIcon name="x" size={20} color="#1A1A1A" />
          </Pressable>
        }
      />

      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.content}>

        {/* ── 상태 배지 + 타이틀 ── */}
        <View style={styles.heroBlock}>
          <View style={[styles.statusBadge, statusBadgeStyle]}>
            <Text style={[styles.statusBadgeTxt, statusBadgeTxtStyle]}>
              {STATUS_LABEL[reservation.status] ?? reservation.status}
            </Text>
          </View>
          <Text style={styles.heroTitle}>예약 내역을 확인해주세요</Text>
          <Text style={styles.heroSub}>
            예약번호 #{String(reservation.id).padStart(6, "0")}
          </Text>
        </View>

        {/* ── 샵 + 일정 ── */}
        <View style={styles.card}>
          <View style={styles.cardIconRow}>
            <View style={styles.cardIcon}>
              <Feather name="home" size={16} color={PRIMARY} />
            </View>
            <View style={styles.shopInfo}>
              <Text style={styles.shopName}>{reservation.shopName ?? "—"}</Text>
              <Text style={styles.shopDatetime}>{fmtDateTime(reservation.scheduledAt)}</Text>
            </View>
          </View>
        </View>

        {/* ── 전문가 + 서비스 ── */}
        <View style={styles.card}>
          <View style={styles.expertRow}>
            <Image
              source={reservation.expertProfileImageUrl ? { uri: reservation.expertProfileImageUrl } : EXPERT_PLACEHOLDER}
              style={styles.expertAvatarImg}
              resizeMode="cover"
            />
            <View style={styles.expertInfo}>
              <Text style={styles.expertNameLabel}>담당 전문가</Text>
              <Text style={styles.expertName}>{reservation.expertName ?? "—"}</Text>
            </View>
          </View>

          <View style={styles.divider} />

          <Text style={styles.cardSectionTitle}>서비스</Text>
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
            <View>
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
            <>
              <View style={styles.divider} />
              <View style={styles.memoRow}>
                <Feather name="message-square" size={13} color="#999" />
                <Text style={styles.memoText}>{reservation.adminMemo}</Text>
              </View>
            </>
          ) : null}
        </View>

        {/* ── 수선 진행 현황 ── */}
        {(reservation.status === "CONFIRMED" || reservation.status === "COMPLETED") && (
          <View style={styles.card}>
            <RepairProgressBar step={reservation.repairStep ?? "방문전"} />
            {reservation.completionDate && (
              <View style={[styles.infoRow, { marginTop: 12 }]}>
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

        {/* ── 수선 결과 ── */}
        {(reservation.repairStep === "수거대기" || reservation.repairStep === "수선완료") &&
          (reservation.repairContent || (Array.isArray(reservation.repairImageUrls) && reservation.repairImageUrls.length > 0)) && (
          <View style={styles.card}>
            <Text style={styles.cardSectionTitle}>수선 결과</Text>
            {reservation.repairContent ? (
              <Text style={styles.repairContentText}>{reservation.repairContent}</Text>
            ) : null}
            {Array.isArray(reservation.repairImageUrls) && reservation.repairImageUrls.length > 0 && (
              <ScrollView
                horizontal
                showsHorizontalScrollIndicator={false}
                style={{ marginTop: reservation.repairContent ? 12 : 0 }}
                contentContainerStyle={styles.repairImageRow}
              >
                {reservation.repairImageUrls.map((url, i) => (
                  <Image
                    key={i}
                    source={{ uri: url }}
                    style={styles.repairImage}
                    resizeMode="cover"
                  />
                ))}
              </ScrollView>
            )}
          </View>
        )}

        {/* ── 결제 내역 ── */}
        {reservation.paymentRequest && (
          <View style={styles.payCard}>
            <Text style={styles.cardSectionTitle}>결제 내역</Text>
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
              payConfirming ? (
                <View style={styles.confirmBox}>
                  <Text style={styles.confirmTitle}>결제를 진행할까요?</Text>
                  <Text style={styles.confirmDesc}>{totalAmountStr}이 결제됩니다.{"\n"}결제 후에는 취소가 어려울 수 있습니다.</Text>
                  <View style={styles.confirmBtnRow}>
                    <Pressable
                      style={styles.confirmCancelBtn}
                      onPress={() => setPayConfirming(false)}
                      disabled={paying}
                    >
                      <Text style={styles.confirmCancelTxt}>취소</Text>
                    </Pressable>
                    <Pressable
                      style={[styles.confirmOkBtn, paying && { opacity: 0.6 }]}
                      onPress={doPay}
                      disabled={paying}
                    >
                      {paying
                        ? <ActivityIndicator color="#fff" size="small" />
                        : <Text style={styles.confirmOkTxt}>결제하기</Text>
                      }
                    </Pressable>
                  </View>
                </View>
              ) : (
                <Pressable
                  style={styles.payBtn}
                  onPress={() => setPayConfirming(true)}
                >
                  <Text style={styles.payBtnTxt}>결제하기</Text>
                </Pressable>
              )
            )}
            {reservation.paymentRequest.status === "PAID" && (
              <View style={styles.payHeldChip}>
                <Feather name="check-circle" size={14} color={PRIMARY} />
                <Text style={styles.payHeldChipTxt}>결제 완료 · 에스크로 보관중</Text>
              </View>
            )}
            {reservation.paymentRequest.status === "RELEASED" && (
              <View style={styles.payReleasedChip}>
                <Feather name="check" size={13} color="#888" />
                <Text style={styles.payReleasedChipTxt}>정산 완료</Text>
              </View>
            )}
          </View>
        )}

        {/* ── 예약자 정보 ── */}
        <View style={styles.card}>
          <Text style={styles.cardSectionTitle}>예약자 정보</Text>
          <View style={styles.infoRow}>
            <Text style={styles.infoLabel}>예약자</Text>
            <Text style={styles.infoValue}>{reservation.customerName}</Text>
          </View>
          <View style={styles.infoRow}>
            <Text style={styles.infoLabel}>연락처</Text>
            <Text style={styles.infoValue}>{reservation.customerPhone ?? "—"}</Text>
          </View>
        </View>

        {/* ── 위치 ── */}
        <View style={styles.card}>
          <Text style={styles.cardSectionTitle}>위치</Text>
          <View style={styles.infoRow}>
            <Text style={styles.infoLabel}>주소</Text>
            <Text style={styles.infoValue} numberOfLines={2}>{reservation.shopAddress ?? "—"}</Text>
          </View>
          <View style={styles.infoRow}>
            <Text style={styles.infoLabel}>전화번호</Text>
            <Text style={styles.infoValue}>{reservation.shopPhone ?? "—"}</Text>
          </View>
        </View>

        {/* ── 취소 버튼 ── */}
        {canCancel && (
          cancelConfirming ? (
            <View style={styles.confirmBox}>
              <Text style={styles.confirmTitle}>예약을 취소할까요?</Text>
              <Text style={styles.confirmDesc}>취소 후에는 되돌릴 수 없습니다.</Text>
              <View style={styles.confirmBtnRow}>
                <Pressable
                  style={styles.confirmCancelBtn}
                  onPress={() => setCancelConfirming(false)}
                  disabled={cancelling}
                >
                  <Text style={styles.confirmCancelTxt}>아니오</Text>
                </Pressable>
                <Pressable
                  style={[styles.cancelConfirmOkBtn, cancelling && { opacity: 0.6 }]}
                  onPress={doCancel}
                  disabled={cancelling}
                >
                  {cancelling
                    ? <ActivityIndicator color="#fff" size="small" />
                    : <Text style={styles.cancelConfirmOkTxt}>예약 취소</Text>
                  }
                </Pressable>
              </View>
            </View>
          ) : (
            <Pressable style={styles.cancelBtn} onPress={handleCancel} disabled={cancelling}>
              <Text style={styles.cancelBtnTxt}>예약 취소하기</Text>
            </Pressable>
          )
        )}

        <View style={{ height: 40 }} />
      </ScrollView>
    </View>
  );
}

const deskDetail = StyleSheet.create({
  outer: {
    maxWidth: 1200,
    alignSelf: "center",
    width: "100%",
    paddingHorizontal: 32,
    paddingTop: 32,
    paddingBottom: 80,
  },
  pageHeader: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    marginBottom: 28,
  },
  backBtn: {
    width: 36,
    height: 36,
    borderRadius: 10,
    backgroundColor: "#fff",
    borderWidth: 1,
    borderColor: "#E5E7EB",
    alignItems: "center",
    justifyContent: "center",
  },
  pageTitle: {
    fontSize: 22,
    fontWeight: "800",
    color: "#1A1A1A",
  },
  twoCol: {
    flexDirection: "row",
    gap: 24,
    alignItems: "flex-start",
  },
  mainCol: {
    flex: 1,
    gap: 16,
  },
  sidebar: {
    width: 320,
    gap: 16,
  },
  card: {
    backgroundColor: "#fff",
    borderRadius: 16,
    padding: 20,
    borderWidth: 1,
    borderColor: "#EBEBEB",
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.04,
    shadowRadius: 8,
    elevation: 2,
  },
  sideCard: {
    backgroundColor: "#fff",
    borderRadius: 16,
    padding: 20,
    borderWidth: 1,
    borderColor: "#EBEBEB",
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.04,
    shadowRadius: 8,
    elevation: 2,
  },
  sideCardTitle: {
    fontSize: 13,
    fontWeight: "700",
    color: "#888",
    textTransform: "uppercase",
    letterSpacing: 0.5,
    marginBottom: 14,
  },
  heroTitle: {
    fontSize: 20,
    fontWeight: "700",
    color: "#1A1A1A",
    marginTop: 8,
    marginBottom: 4,
  },
  heroSub: {
    fontSize: 13,
    color: "#999",
  },
});

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: "#F6F7F9" },

  content: { paddingHorizontal: hs(16), paddingTop: vs(8), paddingBottom: vs(20) },

  heroBlock: {
    paddingVertical: vs(20),
    alignItems: "flex-start",
    paddingHorizontal: hs(4),
    marginBottom: vs(4),
  },
  statusBadge: {
    borderRadius: hs(20),
    paddingHorizontal: hs(10),
    paddingVertical: vs(4),
    marginBottom: vs(10),
  },
  badgeActive: { backgroundColor: "#E8F7EE" },
  badgeCancelled: { backgroundColor: "#FFF0F0" },
  badgeCompleted: { backgroundColor: "#F0F0FF" },
  statusBadgeTxt: { fontSize: ms(12), fontWeight: "600" },
  badgeActiveTxt: { color: PRIMARY },
  badgeCancelledTxt: { color: "#E53935" },
  badgeCompletedTxt: { color: "#5856D6" },
  heroTitle: { fontSize: ms(20), fontWeight: "700", color: "#1A1A1A", marginBottom: vs(4) },
  heroSub: { fontSize: ms(13), color: "#999" },

  card: {
    backgroundColor: "#fff",
    borderRadius: hs(16),
    padding: hs(16),
    marginBottom: vs(10),
  },
  payCard: {
    backgroundColor: "#fff",
    borderRadius: hs(16),
    padding: hs(16),
    marginBottom: vs(10),
    borderWidth: 1.5,
    borderColor: "#E0F5EA",
  },

  cardIconRow: { flexDirection: "row", alignItems: "center", gap: hs(12) },
  cardIcon: {
    width: hs(40),
    height: hs(40),
    borderRadius: hs(20),
    backgroundColor: "#E8F7EE",
    alignItems: "center",
    justifyContent: "center",
  },
  shopInfo: { flex: 1, gap: vs(3) },
  shopName: { fontSize: ms(15), fontWeight: "600", color: "#1A1A1A" },
  shopDatetime: { fontSize: ms(13), color: "#999" },

  expertRow: { flexDirection: "row", alignItems: "center", gap: hs(12), marginBottom: vs(14) },
  expertAvatarImg: { width: hs(48), height: hs(48), borderRadius: hs(24), backgroundColor: "#E4E6EA" },
  expertInfo: { flex: 1 },
  expertNameLabel: { fontSize: ms(11), color: "#999", marginBottom: vs(2) },
  expertName: { fontSize: ms(15), fontWeight: "700", color: "#1A1A1A" },

  divider: { height: 1, backgroundColor: "#F0F1F3", marginBottom: vs(14) },
  cardSectionTitle: { fontSize: ms(13), fontWeight: "700", color: "#888", marginBottom: vs(10), textTransform: "uppercase", letterSpacing: 0.5 },

  serviceChipsWrap: { flexDirection: "row", flexWrap: "wrap", gap: hs(6), marginBottom: vs(10) },
  serviceChip: {
    backgroundColor: "#F0F8F4",
    borderRadius: hs(20),
    paddingHorizontal: hs(12),
    paddingVertical: vs(5),
  },
  serviceChipTxt: { fontSize: ms(13), color: PRIMARY, fontWeight: "500" },
  servicePriceRow: { flexDirection: "row", justifyContent: "space-between", alignItems: "center" },
  servicePriceLabel: { fontSize: ms(13), color: "#999" },
  servicePriceValue: { fontSize: ms(13), fontWeight: "700", color: "#1A1A1A" },

  serviceItemsBlock: { gap: 0 },
  serviceItemRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    paddingVertical: vs(5),
  },
  serviceItemName: { fontSize: ms(13), color: "#555" },
  serviceItemPrice: { fontSize: ms(13), color: "#1A1A1A" },
  serviceTotalRow: {
    marginTop: vs(6),
    paddingTop: vs(8),
    borderTopWidth: 1,
    borderTopColor: "#F0F1F3",
  },
  serviceTotalLabel: { fontSize: ms(14), fontWeight: "700", color: "#1A1A1A" },
  serviceTotalValue: { fontSize: ms(14), fontWeight: "700", color: PRIMARY },

  memoRow: { flexDirection: "row", gap: hs(6), alignItems: "flex-start" },
  memoText: { fontSize: ms(13), color: "#666", flex: 1, lineHeight: ms(18) },

  repairContentText: { fontSize: ms(14), color: "#333", lineHeight: ms(22) },
  repairImageRow: { gap: hs(8), paddingBottom: vs(4) },
  repairImage: { width: hs(110), height: hs(110), borderRadius: hs(10), backgroundColor: "#E4E6EA" },

  progressTitle: { fontSize: ms(13), fontWeight: "700", color: "#888", marginBottom: vs(12), textTransform: "uppercase", letterSpacing: 0.5 },
  progressStepper: { gap: 0 },
  progressStepRow: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: hs(12),
  },
  progressStepLeft: {
    alignItems: "center",
    width: hs(20),
  },
  progressDot: {
    width: hs(20),
    height: hs(20),
    borderRadius: hs(10),
    backgroundColor: "#E4E6EA",
    alignItems: "center",
    justifyContent: "center",
  },
  progressDotDone: { backgroundColor: PRIMARY },
  progressDotActive: { backgroundColor: PRIMARY },
  progressDotInner: {
    width: hs(8),
    height: hs(8),
    borderRadius: hs(4),
    backgroundColor: "#fff",
  },
  progressConnector: {
    width: 2,
    height: vs(22),
    backgroundColor: "#E4E6EA",
    borderRadius: 1,
    marginVertical: vs(3),
  },
  progressConnectorDone: { backgroundColor: PRIMARY },
  progressStepLabel: {
    fontSize: ms(14),
    color: "#BBB",
    paddingTop: vs(2),
    paddingBottom: vs(25),
    fontWeight: "400",
  },
  progressStepLabelDone: { color: "#AAA" },
  progressStepLabelActive: { color: "#1A1A1A", fontWeight: "700" },

  infoRow: {
    flexDirection: "row",
    alignItems: "flex-start",
    justifyContent: "space-between",
    paddingVertical: vs(5),
    gap: hs(16),
  },
  infoLabel: { fontSize: ms(13), color: "#999", minWidth: hs(72), flexShrink: 0 },
  infoValue: { fontSize: ms(13), color: "#1A1A1A", flex: 1, textAlign: "right" },

  payRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    paddingVertical: vs(5),
  },
  payLabel: { fontSize: ms(13), color: "#999" },
  payValue: { fontSize: ms(13), color: "#1A1A1A" },
  payTotalRow: {
    marginTop: vs(8),
    paddingTop: vs(10),
    borderTopWidth: 1,
    borderTopColor: "#F0F1F3",
  },
  payTotalLabel: { fontSize: ms(15), fontWeight: "700", color: "#1A1A1A" },
  payTotalValue: { fontSize: ms(15), fontWeight: "700", color: PRIMARY },

  payBtn: {
    marginTop: vs(14),
    height: vs(52),
    borderRadius: hs(14),
    backgroundColor: PRIMARY,
    alignItems: "center",
    justifyContent: "center",
  },
  payBtnTxt: { fontSize: ms(15), fontWeight: "700", color: "#fff" },

  payHeldChip: {
    marginTop: vs(14),
    flexDirection: "row",
    alignItems: "center",
    gap: hs(6),
    backgroundColor: "#E8F7EE",
    borderRadius: hs(10),
    paddingHorizontal: hs(14),
    paddingVertical: vs(12),
  },
  payHeldChipTxt: { fontSize: ms(13), fontWeight: "600", color: PRIMARY },
  payReleasedChip: {
    marginTop: vs(14),
    flexDirection: "row",
    alignItems: "center",
    gap: hs(6),
    backgroundColor: "#F5F5F5",
    borderRadius: hs(10),
    paddingHorizontal: hs(14),
    paddingVertical: vs(12),
  },
  payReleasedChipTxt: { fontSize: ms(13), color: "#888" },

  confirmBox: {
    marginTop: vs(14),
    backgroundColor: "#F6F7F9",
    borderRadius: hs(14),
    padding: hs(16),
  },
  confirmTitle: { fontSize: ms(15), fontWeight: "700", color: "#1A1A1A", marginBottom: vs(6) },
  confirmDesc: { fontSize: ms(13), color: "#666", lineHeight: ms(20), marginBottom: vs(14) },
  confirmBtnRow: { flexDirection: "row", gap: hs(8) },
  confirmCancelBtn: {
    flex: 1,
    height: vs(46),
    borderRadius: hs(12),
    borderWidth: 1,
    borderColor: "#DDD",
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "#fff",
  },
  confirmCancelTxt: { fontSize: ms(14), fontWeight: "600", color: "#555" },
  confirmOkBtn: {
    flex: 2,
    height: vs(46),
    borderRadius: hs(12),
    backgroundColor: PRIMARY,
    alignItems: "center",
    justifyContent: "center",
  },
  confirmOkTxt: { fontSize: ms(14), fontWeight: "700", color: "#fff" },

  cancelBtn: {
    borderWidth: 1.5,
    borderColor: "#DDD",
    borderRadius: hs(14),
    paddingVertical: vs(14),
    alignItems: "center",
    marginTop: vs(4),
    backgroundColor: "#fff",
  },
  cancelBtnTxt: { fontSize: ms(15), fontWeight: "600", color: "#888" },

  cancelConfirmOkBtn: {
    flex: 2,
    height: vs(46),
    borderRadius: hs(12),
    backgroundColor: "#E53935",
    alignItems: "center",
    justifyContent: "center",
  },
  cancelConfirmOkTxt: { fontSize: ms(14), fontWeight: "700", color: "#fff" },
});
