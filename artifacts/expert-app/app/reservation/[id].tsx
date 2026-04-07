import React, { useEffect, useState } from "react";
import {
  View,
  Text,
  Image,
  ScrollView,
  Pressable,
  StyleSheet,
  ActivityIndicator,
  Alert,
  TextInput,
  KeyboardAvoidingView,
  Platform,
} from "react-native";
import { router, useLocalSearchParams } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useAuth } from "@/contexts/AuthContext";
import { hs, vs, ms, useResponsive } from "@/utils/responsive";
import { getApiBaseUrl } from "@/utils/api";
import { DesktopShell } from "@/components/DesktopShell";

const PRIMARY = "#2DB25E";
const DAYS = ["일", "월", "화", "수", "목", "금", "토"];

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
  settlementRequestedAt: string | null;
  releasedAt: string | null;
  cancelledAt: string | null;
}

interface ReservationDetail {
  id: number;
  customerName: string;
  serviceTitle: string;
  serviceItems: ServiceItem[] | null;
  totalPrice: number | null;
  scheduledAt: string | null;
  status: string;
  repairStep: string | null;
  completionDate: string | null;
  repairContent: string | null;
  repairImageUrls: string[] | null;
  adminMemo: string | null;
  createdAt: string;
  customerPhone: string | null;
  paymentRequest: PaymentRequest | null;
}

function formatScheduledAt(iso: string | null): string {
  if (!iso) return "날짜 미정";
  const d = new Date(iso);
  const yy = String(d.getFullYear()).slice(2);
  const mm = String(d.getMonth() + 1).padStart(2, "0");
  const dd = String(d.getDate()).padStart(2, "0");
  const day = DAYS[d.getDay()];
  const h = d.getHours();
  const m = String(d.getMinutes()).padStart(2, "0");
  const isAm = h < 12;
  const h12 = h % 12 || 12;
  return `${yy}.${mm}.${dd}(${day}) ${isAm ? "오전" : "오후"} ${h12}:${m}`;
}

function formatPrice(price: number | null): string {
  if (price == null) return "금액 미정";
  return price.toLocaleString("ko-KR") + "원";
}

export default function ReservationDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const insets = useSafeAreaInsets();
  const { token } = useAuth();
  const { isDesktop } = useResponsive();
  const [reservation, setReservation] = useState<ReservationDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [actionLoading, setActionLoading] = useState(false);

  const [extraAmountText, setExtraAmountText] = useState("");
  const [extraReason, setExtraReason] = useState("");
  const [paymentLoading, setPaymentLoading] = useState(false);
  const [paymentConfirming, setPaymentConfirming] = useState(false);
  const [settlementLoading, setSettlementLoading] = useState(false);

  const BASE_URL = getApiBaseUrl();

  const fetchDetail = async () => {
    if (!id || !token) return;
    try {
      const res = await fetch(`${BASE_URL}/expert/reservations/${id}`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (res.ok) {
        const data = await res.json() as ReservationDetail;
        setReservation(data);
      }
    } catch {
      // ignore
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchDetail();
  }, [id, token]);

  const handleStatus = async (newStatus: "CONFIRMED" | "CANCELLED") => {
    if (!reservation || actionLoading) return;
    setActionLoading(true);
    try {
      const res = await fetch(`${BASE_URL}/expert/reservations/${reservation.id}/status`, {
        method: "PATCH",
        headers: {
          Authorization: `Bearer ${token}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ status: newStatus }),
      });
      if (res.ok) {
        router.canGoBack() ? router.back() : router.replace("/pending-reservations" as never);
      } else {
        Alert.alert("오류", "처리 중 오류가 발생했습니다.");
      }
    } catch {
      Alert.alert("오류", "네트워크 오류가 발생했습니다.");
    } finally {
      setActionLoading(false);
    }
  };

  const handlePaymentRequest = () => {
    if (!reservation || paymentLoading) return;
    const extra = parseInt(extraAmountText.replace(/[^0-9]/g, ""), 10) || 0;
    if (extra > 0 && !extraReason.trim()) {
      Alert.alert("오류", "추가 금액이 있을 경우 사유를 입력해주세요.");
      return;
    }
    setPaymentConfirming(true);
  };

  const handlePaymentConfirm = async () => {
    if (!reservation || paymentLoading) return;
    const extra = parseInt(extraAmountText.replace(/[^0-9]/g, ""), 10) || 0;
    setPaymentConfirming(false);
    setPaymentLoading(true);
    try {
      const body: Record<string, unknown> = {};
      if (extra > 0) {
        body.extraAmount = extra;
        body.extraReason = extraReason.trim();
      }
      const res = await fetch(`${BASE_URL}/expert/reservations/${reservation.id}/payment-request`, {
        method: "POST",
        headers: {
          Authorization: `Bearer ${token}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify(body),
      });
      const data = await res.json() as { paymentRequest?: PaymentRequest; error?: string };
      if (res.ok && data.paymentRequest) {
        setReservation(prev => prev ? { ...prev, paymentRequest: data.paymentRequest! } : prev);
        setExtraAmountText("");
        setExtraReason("");
      } else {
        Alert.alert("오류", data.error ?? "결제 요청에 실패했습니다.");
      }
    } catch {
      Alert.alert("오류", "네트워크 오류가 발생했습니다.");
    } finally {
      setPaymentLoading(false);
    }
  };

  const handleSettlementRequest = async () => {
    if (!reservation || settlementLoading) return;
    Alert.alert(
      "정산 신청",
      "관리자에게 정산을 신청하시겠습니까? 신청 후 관리자 승인 시 정산이 완료됩니다.",
      [
        { text: "취소", style: "cancel" },
        {
          text: "신청",
          onPress: async () => {
            setSettlementLoading(true);
            try {
              const res = await fetch(`${BASE_URL}/expert/reservations/${reservation.id}/settlement-request`, {
                method: "POST",
                headers: { Authorization: `Bearer ${token}` },
              });
              const data = await res.json() as { paymentRequest?: PaymentRequest; error?: string };
              if (res.ok && data.paymentRequest) {
                setReservation(prev => prev ? { ...prev, paymentRequest: data.paymentRequest! } : prev);
              } else {
                Alert.alert("오류", data.error ?? "정산 신청에 실패했습니다.");
              }
            } catch {
              Alert.alert("오류", "네트워크 오류가 발생했습니다.");
            } finally {
              setSettlementLoading(false);
            }
          },
        },
      ]
    );
  };

  const isPending = reservation?.status === "PENDING";
  const isCollectionStep = reservation?.repairStep === "수거완료";
  const isCompleted = reservation?.status === "COMPLETED";
  const paymentReq = reservation?.paymentRequest ?? null;
  const itemsTotal = reservation?.serviceItems?.reduce((s, i) => s + i.price, 0) ?? null;
  const baseAmount = reservation?.totalPrice ?? itemsTotal ?? 0;

  const STATUS_MAP: Record<string, { label: string; color: string; bg: string }> = {
    PENDING:           { label: "대기중",     color: "#D97706", bg: "#FEF3C7" },
    CONFIRMED:         { label: "예약 확정",  color: "#2563EB", bg: "#DBEAFE" },
    CHANGE_REQUESTED:  { label: "변경 요청",  color: "#7C3AED", bg: "#EDE9FE" },
    COMPLETED:         { label: "수선 완료",  color: "#059669", bg: "#D1FAE5" },
    CANCELLED:         { label: "취소됨",     color: "#DC2626", bg: "#FEE2E2" },
  };
  const statusInfo = reservation ? (STATUS_MAP[reservation.status] ?? { label: reservation.status, color: "#555", bg: "#F0F0F0" }) : null;
  const hasRepairImages = (reservation?.repairImageUrls?.length ?? 0) > 0;

  if (isDesktop) {
    return (
      <DesktopShell scrollable={false}>
        <View style={dStyles.pageHeader}>
          <Pressable
            style={dStyles.backBtn}
            onPress={() => router.canGoBack() ? router.back() : router.replace("/pending-reservations" as never)}
          >
            <Text style={dStyles.backText}>← 뒤로</Text>
          </Pressable>
          {reservation && statusInfo && (
            <View style={[dStyles.statusBadge, { backgroundColor: statusInfo.bg }]}>
              <Text style={[dStyles.statusBadgeText, { color: statusInfo.color }]}>{statusInfo.label}</Text>
            </View>
          )}
          <Text style={dStyles.pageTitle}>예약 #{id}</Text>
        </View>

        {loading ? (
          <View style={styles.center}><ActivityIndicator color={PRIMARY} /></View>
        ) : !reservation ? (
          <View style={styles.center}><Text style={styles.errorText}>예약 정보를 불러올 수 없습니다.</Text></View>
        ) : (
          <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingBottom: 60 }}>
            <View style={dStyles.columns}>
              {/* LEFT COLUMN */}
              <View style={dStyles.col}>
                {reservation.repairStep && (
                  <View style={[styles.repairStepRow, { marginBottom: 16 }]}>
                    <Text style={styles.repairStepLabel}>수선 단계</Text>
                    <Text style={styles.repairStepValue}>{reservation.repairStep}</Text>
                  </View>
                )}
                <View style={dStyles.card}>
                  <View style={styles.sectionHeader}>
                    <Image source={require("../../assets/images/expert-icon-calendar.png")} style={styles.sectionIcon} resizeMode="contain" />
                    <Text style={dStyles.sectionTitle}>희망 예약일</Text>
                  </View>
                  <Text style={styles.dateText}>{formatScheduledAt(reservation.scheduledAt)}</Text>
                </View>

                <View style={dStyles.card}>
                  <View style={styles.sectionHeader}>
                    <Image source={require("../../assets/images/expert-icon-service.png")} style={styles.sectionIcon} resizeMode="contain" />
                    <Text style={dStyles.sectionTitle}>요청 서비스</Text>
                  </View>
                  {(reservation.serviceItems && reservation.serviceItems.length > 0
                    ? reservation.serviceItems
                    : reservation.serviceTitle.split(", ").filter(Boolean).map((n) => ({ name: n, price: null as number | null }))
                  ).map((item, i) => (
                    <View key={i} style={styles.serviceItemRow}>
                      <View style={styles.serviceDot} />
                      <Text style={styles.serviceLabel}>{item.name}</Text>
                      {item.price != null && <Text style={styles.serviceItemPrice}>{formatPrice(item.price)}</Text>}
                    </View>
                  ))}
                  <View style={styles.divider} />
                  <View style={styles.serviceRow}>
                    <Text style={styles.totalLabel}>합계</Text>
                    <Text style={styles.totalPrice}>{formatPrice(reservation.totalPrice)}</Text>
                  </View>
                </View>

                <View style={dStyles.card}>
                  <View style={styles.sectionHeader}>
                    <Image source={require("../../assets/images/expert-icon-person.png")} style={styles.sectionIcon} resizeMode="contain" />
                    <Text style={dStyles.sectionTitle}>예약자 정보</Text>
                  </View>
                  <View style={styles.infoRow}>
                    <Text style={styles.infoLabel}>예약자</Text>
                    <Text style={styles.infoValue}>{reservation.customerName}</Text>
                  </View>
                  <View style={styles.infoRow}>
                    <Text style={styles.infoLabel}>연락처</Text>
                    <Text style={styles.infoValue}>{reservation.customerPhone ?? "정보 없음"}</Text>
                  </View>
                  <View style={styles.infoRow}>
                    <Text style={styles.infoLabel}>예약 일시</Text>
                    <Text style={styles.infoValue}>{formatScheduledAt(reservation.createdAt)}</Text>
                  </View>
                  {reservation.completionDate && (
                    <View style={styles.infoRow}>
                      <Text style={styles.infoLabel}>완료일</Text>
                      <Text style={styles.infoValue}>{formatScheduledAt(reservation.completionDate)}</Text>
                    </View>
                  )}
                </View>

                {reservation.repairContent && (
                  <View style={dStyles.card}>
                    <Text style={dStyles.sectionTitle}>수선 내용</Text>
                    <Text style={[styles.repairContentText, { marginTop: 8 }]}>{reservation.repairContent}</Text>
                  </View>
                )}

                {hasRepairImages && (
                  <View style={dStyles.card}>
                    <Text style={dStyles.sectionTitle}>수선 이미지</Text>
                    <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginTop: 10 }}>
                      <View style={styles.repairImageRow}>
                        {(reservation.repairImageUrls ?? []).map((url, i) => (
                          <Image
                            key={i}
                            source={{ uri: url.startsWith("http") ? url : `https://${process.env.EXPO_PUBLIC_DOMAIN}/api/app/storage${url}` }}
                            style={styles.repairImage}
                            resizeMode="cover"
                          />
                        ))}
                      </View>
                    </ScrollView>
                  </View>
                )}

                {reservation.adminMemo && (
                  <View style={[dStyles.card, styles.adminMemoSection]}>
                    <Text style={styles.adminMemoLabel}>관리자 메모</Text>
                    <Text style={styles.adminMemoText}>{reservation.adminMemo}</Text>
                  </View>
                )}
              </View>

              {/* RIGHT COLUMN */}
              <View style={dStyles.col}>
                {isPending && (
                  <View style={dStyles.card}>
                    <Text style={[dStyles.sectionTitle, { marginBottom: 16 }]}>예약 처리</Text>
                    <View style={{ flexDirection: "row", gap: 12 }}>
                      <Pressable
                        style={[dStyles.rejectBtn, actionLoading && { opacity: 0.6 }]}
                        onPress={() => handleStatus("CANCELLED")}
                        disabled={actionLoading}
                      >
                        <Text style={dStyles.rejectBtnText}>거절</Text>
                      </Pressable>
                      <Pressable
                        style={[dStyles.confirmBtn, actionLoading && { opacity: 0.6 }]}
                        onPress={() => handleStatus("CONFIRMED")}
                        disabled={actionLoading}
                      >
                        {actionLoading ? <ActivityIndicator color="#fff" /> : <Text style={dStyles.confirmBtnText}>예약 확정</Text>}
                      </Pressable>
                    </View>
                  </View>
                )}

                {isCollectionStep && (
                  <View style={dStyles.card}>
                    <Text style={[dStyles.sectionTitle, { marginBottom: 16 }]}>결제 요청</Text>
                    {paymentReq == null && (
                      <>
                        {reservation.serviceItems && reservation.serviceItems.length > 0 ? (
                          <>
                            {reservation.serviceItems.map((item, idx) => (
                              <View key={idx} style={styles.infoRow}>
                                <Text style={styles.infoLabel}>{item.name}</Text>
                                <Text style={styles.infoValue}>{item.price.toLocaleString()}원</Text>
                              </View>
                            ))}
                            <View style={[styles.infoRow, styles.itemSubtotalRow]}>
                              <Text style={styles.itemSubtotalLabel}>기본 금액 소계</Text>
                              <Text style={styles.itemSubtotalValue}>
                                {reservation.serviceItems.reduce((s, i) => s + i.price, 0).toLocaleString()}원
                              </Text>
                            </View>
                          </>
                        ) : (
                          <View style={styles.infoRow}>
                            <Text style={styles.infoLabel}>기본 금액</Text>
                            <Text style={styles.infoValue}>{formatPrice(reservation.totalPrice)}</Text>
                          </View>
                        )}
                        <Text style={styles.inputLabel}>추가 금액 (선택)</Text>
                        <TextInput
                          style={styles.textInput}
                          value={extraAmountText}
                          onChangeText={t => setExtraAmountText(t.replace(/[^0-9]/g, ""))}
                          keyboardType="numeric"
                          placeholder="0"
                          placeholderTextColor="#BBB"
                        />
                        {(parseInt(extraAmountText, 10) || 0) > 0 && (
                          <>
                            <Text style={[styles.inputLabel, { marginTop: 10 }]}>추가 사유 (필수)</Text>
                            <TextInput
                              style={styles.textInput}
                              value={extraReason}
                              onChangeText={setExtraReason}
                              placeholder="추가 사유를 입력해주세요"
                              placeholderTextColor="#BBB"
                            />
                          </>
                        )}
                        <View style={[styles.infoRow, { marginTop: 10 }]}>
                          <Text style={styles.totalLabel}>합계</Text>
                          <Text style={styles.payTotalValue}>
                            {(baseAmount + (parseInt(extraAmountText, 10) || 0)).toLocaleString()}원
                          </Text>
                        </View>
                        <Pressable
                          style={[dStyles.confirmBtn, { marginTop: 12 }, paymentLoading && { opacity: 0.6 }]}
                          onPress={handlePaymentRequest}
                          disabled={paymentLoading}
                        >
                          {paymentLoading ? <ActivityIndicator color="#fff" size="small" /> : <Text style={dStyles.confirmBtnText}>결제 요청 보내기</Text>}
                        </Pressable>
                      </>
                    )}
                    {paymentReq != null && (
                      <>
                        <View style={styles.infoRow}>
                          <Text style={styles.infoLabel}>기본 금액</Text>
                          <Text style={styles.infoValue}>{paymentReq.basePrice.toLocaleString()}원</Text>
                        </View>
                        {paymentReq.extraAmount != null && paymentReq.extraAmount > 0 && (
                          <View style={styles.infoRow}>
                            <Text style={styles.infoLabel}>추가 금액{paymentReq.extraReason ? ` (${paymentReq.extraReason})` : ""}</Text>
                            <Text style={styles.infoValue}>+{paymentReq.extraAmount.toLocaleString()}원</Text>
                          </View>
                        )}
                        <View style={[styles.infoRow, styles.payTotalRow]}>
                          <Text style={styles.totalLabel}>합계</Text>
                          <Text style={styles.payTotalValue}>{paymentReq.totalAmount.toLocaleString()}원</Text>
                        </View>
                        {paymentReq.status === "PENDING" && (
                          <View style={styles.payPendingChip}><Text style={styles.payPendingChipText}>결제 요청됨 · 이용자 결제 대기중</Text></View>
                        )}
                        {paymentReq.status === "PAID" && (
                          <View style={styles.payHeldChip}><Text style={styles.payHeldChipText}>✓ 결제 완료 · 에스크로 보관중</Text></View>
                        )}
                        {paymentReq.status === "RELEASED" && (
                          <View style={styles.payReleasedChip}><Text style={styles.payReleasedChipText}>정산 완료</Text></View>
                        )}
                      </>
                    )}
                  </View>
                )}

                {isCompleted && paymentReq?.status === "PAID" && (
                  <View style={dStyles.card}>
                    <Text style={[dStyles.sectionTitle, { marginBottom: 16 }]}>정산 신청</Text>
                    <View style={styles.infoRow}>
                      <Text style={styles.infoLabel}>결제 금액</Text>
                      <Text style={[styles.infoValue, { fontWeight: "700" }]}>{paymentReq.totalAmount.toLocaleString()}원</Text>
                    </View>
                    {paymentReq.settlementRequestedAt ? (
                      <View style={styles.settlementRequestedChip}>
                        <Text style={styles.settlementRequestedChipText}>✓ 정산 신청 완료 · 관리자 검토중</Text>
                      </View>
                    ) : (
                      <Pressable
                        style={[dStyles.confirmBtn, { marginTop: 12 }, settlementLoading && { opacity: 0.6 }]}
                        onPress={handleSettlementRequest}
                        disabled={settlementLoading}
                      >
                        {settlementLoading ? <ActivityIndicator color="#fff" size="small" /> : <Text style={dStyles.confirmBtnText}>정산 신청</Text>}
                      </Pressable>
                    )}
                  </View>
                )}

                {isCompleted && paymentReq?.status === "RELEASED" && (
                  <View style={dStyles.card}>
                    <Text style={[dStyles.sectionTitle, { marginBottom: 12 }]}>정산</Text>
                    <View style={styles.payReleasedChip}><Text style={styles.payReleasedChipText}>✓ 정산 완료</Text></View>
                  </View>
                )}
              </View>
            </View>
          </ScrollView>
        )}
      </DesktopShell>
    );
  }

  return (
    <KeyboardAvoidingView
      style={{ flex: 1 }}
      behavior={Platform.OS === "ios" ? "padding" : undefined}
    >
      <View style={[styles.container, { paddingTop: insets.top }]}>
        <View style={styles.header}>
          <View style={styles.headerSide} />
          <Text style={styles.headerTitle}>예약 내역</Text>
          <Pressable
            onPress={() => router.canGoBack() ? router.back() : router.replace("/pending-reservations" as never)}
            hitSlop={12}
            style={styles.headerSide}
          >
            <Image
              source={require("../../assets/images/icon-x.png")}
              style={[styles.closeIcon, { tintColor: "#222" }]}
              resizeMode="contain"
            />
          </Pressable>
        </View>

        {loading ? (
          <View style={styles.center}>
            <ActivityIndicator color={PRIMARY} />
          </View>
        ) : !reservation ? (
          <View style={styles.center}>
            <Text style={styles.errorText}>예약 정보를 불러올 수 없습니다.</Text>
          </View>
        ) : (
          <>
            <ScrollView
              showsVerticalScrollIndicator={false}
              contentContainerStyle={[
                styles.scroll,
                { paddingBottom: insets.bottom + (isPending ? 100 : 40) },
              ]}
            >
              {/* 예약 번호 + 상태 배지 */}
              <View style={styles.topRow}>
                <Text style={styles.mainTitle}>예약 #{reservation.id}</Text>
                {statusInfo && (
                  <View style={[styles.statusBadge, { backgroundColor: statusInfo.bg }]}>
                    <Text style={[styles.statusBadgeText, { color: statusInfo.color }]}>{statusInfo.label}</Text>
                  </View>
                )}
              </View>

              {reservation.repairStep ? (
                <View style={styles.repairStepRow}>
                  <Text style={styles.repairStepLabel}>수선 단계</Text>
                  <Text style={styles.repairStepValue}>{reservation.repairStep}</Text>
                </View>
              ) : null}

              {/* 상태별 목록 바로가기 버튼 */}
              {isPending && (
                <Pressable
                  style={styles.shortcutBtn}
                  onPress={() => router.push("/(tabs)/index" as never)}
                >
                  <Text style={styles.shortcutBtnText}>예약확정대기 목록 보기</Text>
                  <Image
                    source={require("../../assets/images/expert-icon-chevron-left.png")}
                    style={[styles.shortcutBtnArrow, { tintColor: PRIMARY }]}
                    resizeMode="contain"
                  />
                </Pressable>
              )}
              {reservation.status === "CONFIRMED" && (
                <Pressable
                  style={styles.shortcutBtn}
                  onPress={() => router.push("/in-progress" as never)}
                >
                  <Text style={styles.shortcutBtnText}>진행중인 수선내역 보기</Text>
                  <Image
                    source={require("../../assets/images/expert-icon-chevron-left.png")}
                    style={[styles.shortcutBtnArrow, { tintColor: PRIMARY }]}
                    resizeMode="contain"
                  />
                </Pressable>
              )}

              <View style={styles.section}>
                <View style={styles.sectionHeader}>
                  <Image
                    source={require("../../assets/images/expert-icon-calendar.png")}
                    style={styles.sectionIcon}
                    resizeMode="contain"
                  />
                  <Text style={styles.sectionTitle}>희망 예약일</Text>
                </View>
                <Text style={styles.dateText}>{formatScheduledAt(reservation.scheduledAt)}</Text>
              </View>

              <View style={styles.section}>
                <View style={styles.sectionHeader}>
                  <Image
                    source={require("../../assets/images/expert-icon-service.png")}
                    style={styles.sectionIcon}
                    resizeMode="contain"
                  />
                  <Text style={styles.sectionTitle}>요청 서비스</Text>
                </View>
                {(reservation.serviceItems && reservation.serviceItems.length > 0
                  ? reservation.serviceItems
                  : reservation.serviceTitle.split(", ").filter(Boolean).map((n) => ({ name: n, price: null as number | null }))
                ).map((item, i) => (
                  <View key={i} style={styles.serviceItemRow}>
                    <View style={styles.serviceDot} />
                    <Text style={styles.serviceLabel}>{item.name}</Text>
                    {item.price != null && (
                      <Text style={styles.serviceItemPrice}>{formatPrice(item.price)}</Text>
                    )}
                  </View>
                ))}
                <View style={styles.divider} />
                <View style={styles.serviceRow}>
                  <Text style={styles.totalLabel}>합계</Text>
                  <Text style={styles.totalPrice}>{formatPrice(reservation.totalPrice)}</Text>
                </View>
              </View>

              <View style={styles.section}>
                <View style={styles.sectionHeader}>
                  <Image
                    source={require("../../assets/images/expert-icon-person.png")}
                    style={styles.sectionIcon}
                    resizeMode="contain"
                  />
                  <Text style={styles.sectionTitle}>예약자 정보</Text>
                </View>
                <View style={styles.infoRow}>
                  <Text style={styles.infoLabel}>예약자</Text>
                  <Text style={styles.infoValue}>{reservation.customerName}</Text>
                </View>
                <View style={styles.infoRow}>
                  <Text style={styles.infoLabel}>연락처</Text>
                  <Text style={styles.infoValue}>{reservation.customerPhone ?? "정보 없음"}</Text>
                </View>
                <View style={styles.infoRow}>
                  <Text style={styles.infoLabel}>예약 일시</Text>
                  <Text style={styles.infoValue}>{formatScheduledAt(reservation.createdAt)}</Text>
                </View>
                {reservation.completionDate && (
                  <View style={styles.infoRow}>
                    <Text style={styles.infoLabel}>완료일</Text>
                    <Text style={styles.infoValue}>{formatScheduledAt(reservation.completionDate)}</Text>
                  </View>
                )}
              </View>

              {/* 수선 내용 섹션 */}
              {reservation.repairContent ? (
                <View style={styles.section}>
                  <Text style={styles.sectionTitle}>수선 내용</Text>
                  <Text style={styles.repairContentText}>{reservation.repairContent}</Text>
                </View>
              ) : null}

              {/* 수선 이미지 섹션 */}
              {hasRepairImages && (
                <View style={styles.section}>
                  <Text style={styles.sectionTitle}>수선 이미지</Text>
                  <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginTop: 10 }}>
                    <View style={styles.repairImageRow}>
                      {(reservation.repairImageUrls ?? []).map((url, i) => (
                        <Image
                          key={i}
                          source={{ uri: url.startsWith("http") ? url : `https://${process.env.EXPO_PUBLIC_DOMAIN}/api/app/storage${url}` }}
                          style={styles.repairImage}
                          resizeMode="cover"
                        />
                      ))}
                    </View>
                  </ScrollView>
                </View>
              )}

              {/* 관리자 메모 */}
              {reservation.adminMemo ? (
                <View style={[styles.section, styles.adminMemoSection]}>
                  <Text style={styles.adminMemoLabel}>관리자 메모</Text>
                  <Text style={styles.adminMemoText}>{reservation.adminMemo}</Text>
                </View>
              ) : null}

              {/* 정산 신청 섹션 — 수선완료 + 결제완료 상태에서만 노출 */}
              {isCompleted && paymentReq?.status === "PAID" && (
                <View style={styles.section}>
                  <Text style={styles.sectionTitle}>정산 신청</Text>
                  <View style={styles.infoRow}>
                    <Text style={styles.infoLabel}>결제 금액</Text>
                    <Text style={[styles.infoValue, { fontWeight: "700" }]}>
                      {(paymentReq.totalAmount).toLocaleString()}원
                    </Text>
                  </View>
                  {paymentReq.settlementRequestedAt ? (
                    <View style={styles.settlementRequestedChip}>
                      <Text style={styles.settlementRequestedChipText}>✓ 정산 신청 완료 · 관리자 검토중</Text>
                    </View>
                  ) : (
                    <Pressable
                      style={[styles.settlementBtn, settlementLoading && { opacity: 0.6 }]}
                      onPress={handleSettlementRequest}
                      disabled={settlementLoading}
                    >
                      {settlementLoading
                        ? <ActivityIndicator color="#fff" size="small" />
                        : <Text style={styles.settlementBtnText}>정산 신청</Text>
                      }
                    </Pressable>
                  )}
                </View>
              )}

              {/* 수선완료 후 RELEASED */}
              {isCompleted && paymentReq?.status === "RELEASED" && (
                <View style={styles.section}>
                  <Text style={styles.sectionTitle}>정산</Text>
                  <View style={[styles.payReleasedChip, { marginTop: 0 }]}>
                    <Text style={styles.payReleasedChipText}>✓ 정산 완료</Text>
                  </View>
                </View>
              )}

              {/* 결제 요청 섹션 — 수거완료 단계에서만 노출 */}
              {isCollectionStep && (
                <View style={styles.section}>
                  <Text style={styles.sectionTitle}>결제 요청</Text>

                  {paymentReq == null && (
                    <>
                      {reservation.serviceItems && reservation.serviceItems.length > 0 ? (
                        <>
                          {reservation.serviceItems.map((item, idx) => (
                            <View key={idx} style={styles.infoRow}>
                              <Text style={styles.infoLabel}>{item.name}</Text>
                              <Text style={styles.infoValue}>{item.price.toLocaleString()}원</Text>
                            </View>
                          ))}
                          <View style={[styles.infoRow, styles.itemSubtotalRow]}>
                            <Text style={styles.itemSubtotalLabel}>기본 금액 소계</Text>
                            <Text style={styles.itemSubtotalValue}>
                              {reservation.serviceItems.reduce((s, i) => s + i.price, 0).toLocaleString()}원
                            </Text>
                          </View>
                        </>
                      ) : (
                        <View style={styles.infoRow}>
                          <Text style={styles.infoLabel}>기본 금액</Text>
                          <Text style={styles.infoValue}>{formatPrice(reservation.totalPrice)}</Text>
                        </View>
                      )}
                      <Text style={styles.inputLabel}>추가 금액 (선택)</Text>
                      <TextInput
                        style={styles.textInput}
                        value={extraAmountText}
                        onChangeText={t => setExtraAmountText(t.replace(/[^0-9]/g, ""))}
                        keyboardType="numeric"
                        placeholder="0"
                        placeholderTextColor="#BBB"
                      />
                      {(parseInt(extraAmountText, 10) || 0) > 0 && (
                        <>
                          <Text style={[styles.inputLabel, { marginTop: 10 }]}>추가 사유 (필수)</Text>
                          <TextInput
                            style={styles.textInput}
                            value={extraReason}
                            onChangeText={setExtraReason}
                            placeholder="추가 사유를 입력해주세요"
                            placeholderTextColor="#BBB"
                          />
                        </>
                      )}
                      <View style={[styles.infoRow, { marginTop: 10 }]}>
                        <Text style={styles.totalLabel}>합계</Text>
                        <Text style={styles.payTotalValue}>
                          {(baseAmount + (parseInt(extraAmountText, 10) || 0)).toLocaleString()}원
                        </Text>
                      </View>
                      {paymentConfirming ? (
                        <View style={styles.confirmBox}>
                          <Text style={styles.confirmText}>
                            총 {(baseAmount + (parseInt(extraAmountText, 10) || 0)).toLocaleString()}원을 결제 요청할까요?
                          </Text>
                          <View style={styles.confirmBtns}>
                            <Pressable
                              style={styles.confirmCancelBtn}
                              onPress={() => setPaymentConfirming(false)}
                            >
                              <Text style={styles.confirmCancelText}>취소</Text>
                            </Pressable>
                            <Pressable
                              style={[styles.confirmOkBtn, paymentLoading && { opacity: 0.6 }]}
                              onPress={handlePaymentConfirm}
                              disabled={paymentLoading}
                            >
                              {paymentLoading
                                ? <ActivityIndicator color="#fff" size="small" />
                                : <Text style={styles.confirmOkText}>요청</Text>
                              }
                            </Pressable>
                          </View>
                        </View>
                      ) : (
                        <Pressable
                          style={[styles.payRequestBtn, paymentLoading && { opacity: 0.6 }]}
                          onPress={handlePaymentRequest}
                          disabled={paymentLoading}
                        >
                          {paymentLoading
                            ? <ActivityIndicator color="#fff" size="small" />
                            : <Text style={styles.payRequestBtnText}>결제 요청 보내기</Text>
                          }
                        </Pressable>
                      )}
                    </>
                  )}

                  {paymentReq != null && (
                    <>
                      <View style={styles.infoRow}>
                        <Text style={styles.infoLabel}>기본 금액</Text>
                        <Text style={styles.infoValue}>{paymentReq.basePrice.toLocaleString()}원</Text>
                      </View>
                      {paymentReq.extraAmount != null && paymentReq.extraAmount > 0 && (
                        <View style={styles.infoRow}>
                          <Text style={styles.infoLabel}>
                            추가 금액{paymentReq.extraReason ? ` (${paymentReq.extraReason})` : ""}
                          </Text>
                          <Text style={styles.infoValue}>+{paymentReq.extraAmount.toLocaleString()}원</Text>
                        </View>
                      )}
                      <View style={[styles.infoRow, styles.payTotalRow]}>
                        <Text style={styles.totalLabel}>합계</Text>
                        <Text style={styles.payTotalValue}>{paymentReq.totalAmount.toLocaleString()}원</Text>
                      </View>

                      {paymentReq.status === "PENDING" && (
                        <View style={styles.payPendingChip}>
                          <Text style={styles.payPendingChipText}>결제 요청됨 · 이용자 결제 대기중</Text>
                        </View>
                      )}
                      {paymentReq.status === "PAID" && (
                        <View style={styles.payHeldChip}>
                          <Text style={styles.payHeldChipText}>✓ 결제 완료 · 에스크로 보관중</Text>
                        </View>
                      )}
                      {paymentReq.status === "RELEASED" && (
                        <View style={styles.payReleasedChip}>
                          <Text style={styles.payReleasedChipText}>정산 완료</Text>
                        </View>
                      )}
                    </>
                  )}
                </View>
              )}
            </ScrollView>

            {isPending && (
              <View style={[styles.bottomBar, { paddingBottom: insets.bottom + 12 }]}>
                <Pressable
                  style={styles.rejectBtn}
                  onPress={() => handleStatus("CANCELLED")}
                  disabled={actionLoading}
                >
                  <Text style={styles.rejectText}>거절</Text>
                </Pressable>
                <Pressable
                  style={[styles.confirmBtn, actionLoading && { opacity: 0.6 }]}
                  onPress={() => handleStatus("CONFIRMED")}
                  disabled={actionLoading}
                >
                  {actionLoading ? (
                    <ActivityIndicator color="#fff" />
                  ) : (
                    <Text style={styles.confirmBtnText}>예약 확정</Text>
                  )}
                </Pressable>
              </View>
            )}
          </>
        )}
      </View>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: "#fff" },

  header: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: hs(20),
    paddingVertical: vs(14),
  },
  headerSide: { width: hs(28), alignItems: "flex-end" },
  headerTitle: { fontSize: ms(16), fontWeight: "600", color: "#111" },
  closeIcon: { width: hs(18), height: hs(18) },

  center: { flex: 1, alignItems: "center", justifyContent: "center" },
  errorText: { fontSize: ms(15), color: "#999" },

  scroll: { paddingHorizontal: hs(20), paddingTop: vs(4) },

  topRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: vs(12),
  },
  mainTitle: { fontSize: ms(22), fontWeight: "700", color: "#111" },
  statusBadge: {
    borderRadius: hs(20),
    paddingHorizontal: hs(12),
    paddingVertical: vs(5),
  },
  statusBadgeText: { fontSize: ms(13), fontWeight: "700" },

  repairStepRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: hs(8),
    backgroundColor: "#F8F9FA",
    borderRadius: hs(10),
    paddingHorizontal: hs(14),
    paddingVertical: vs(10),
    marginBottom: vs(12),
  },
  repairStepLabel: { fontSize: ms(12), color: "#888", flex: 1 },
  repairStepValue: { fontSize: ms(13), fontWeight: "700", color: "#2DB25E" },

  shortcutBtn: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    backgroundColor: "#F0FBF5",
    borderWidth: 1,
    borderColor: "#2DB25E",
    borderRadius: hs(10),
    paddingHorizontal: hs(16),
    paddingVertical: vs(12),
    marginBottom: vs(12),
  },
  shortcutBtnText: { fontSize: ms(14), fontWeight: "600", color: "#2DB25E" },
  shortcutBtnArrow: { width: hs(16), height: hs(16), transform: [{ rotate: "180deg" }] },

  repairContentText: { fontSize: ms(14), color: "#333", lineHeight: ms(22), marginTop: vs(8) },
  repairImageRow: { flexDirection: "row", gap: hs(10), paddingBottom: vs(4) },
  repairImage: { width: hs(100), height: hs(100), borderRadius: hs(10), backgroundColor: "#E4E6EA" },
  adminMemoSection: { backgroundColor: "#FFFBEB", borderColor: "#FDE68A" },
  adminMemoLabel: { fontSize: ms(12), color: "#92400E", fontWeight: "700", marginBottom: vs(6) },
  adminMemoText: { fontSize: ms(14), color: "#78350F", lineHeight: ms(20) },

  section: {
    borderWidth: 1,
    borderColor: "#E5E5E5",
    borderRadius: hs(12),
    padding: hs(18),
    marginBottom: vs(12),
  },
  sectionHeader: {
    flexDirection: "row",
    alignItems: "center",
    gap: hs(8),
    marginBottom: vs(12),
  },
  sectionIcon: { width: hs(22), height: hs(22) },
  sectionTitle: { fontSize: ms(15), fontWeight: "700", color: "#111" },

  dateText: { fontSize: ms(14), color: "#555" },

  serviceRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: vs(8),
  },
  serviceItemRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: hs(8),
    paddingVertical: vs(6),
  },
  serviceDot: {
    width: hs(6),
    height: hs(6),
    borderRadius: hs(3),
    backgroundColor: "#2DB25E",
    flexShrink: 0,
  },
  serviceLabel: { fontSize: ms(14), color: "#333", flex: 1 },
  serviceItemPrice: { fontSize: ms(14), fontWeight: "600", color: "#111" },
  divider: { height: 1, backgroundColor: "#F0F0F0", marginVertical: vs(10) },
  totalLabel: { fontSize: ms(14), fontWeight: "600", color: "#111" },
  totalPrice: { fontSize: ms(15), fontWeight: "700", color: "#111" },

  infoRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: vs(8),
  },
  infoLabel: { fontSize: ms(14), color: "#666" },
  infoValue: { fontSize: ms(14), color: "#333" },

  inputLabel: { fontSize: ms(13), color: "#666", marginBottom: vs(6) },
  textInput: {
    borderWidth: 1,
    borderColor: "#E0E0E0",
    borderRadius: hs(8),
    paddingHorizontal: hs(12),
    paddingVertical: vs(10),
    fontSize: ms(14),
    color: "#111",
    backgroundColor: "#FAFAFA",
  },

  payTotalRow: { marginTop: vs(6), marginBottom: vs(12) },
  payTotalValue: { fontSize: ms(15), fontWeight: "700", color: PRIMARY },

  itemSubtotalRow: {
    marginTop: vs(6),
    paddingTop: vs(8),
    borderTopWidth: 1,
    borderTopColor: "#EFEFEF",
  },
  itemSubtotalLabel: { fontSize: ms(13), fontWeight: "700", color: "#555" },
  itemSubtotalValue: { fontSize: ms(13), fontWeight: "700", color: "#333" },

  payRequestBtn: {
    backgroundColor: PRIMARY,
    borderRadius: hs(10),
    height: vs(48),
    alignItems: "center",
    justifyContent: "center",
    marginTop: vs(4),
  },
  payRequestBtnText: { fontSize: ms(15), fontWeight: "700", color: "#fff" },

  confirmBox: {
    backgroundColor: "#F8F9FA",
    borderRadius: hs(10),
    padding: hs(14),
    marginTop: vs(4),
    borderWidth: 1,
    borderColor: "#E9ECEF",
  },
  confirmText: { fontSize: ms(14), color: "#333", marginBottom: vs(12), textAlign: "center" },
  confirmBtns: { flexDirection: "row", gap: hs(10) },
  confirmCancelBtn: {
    flex: 1,
    height: vs(44),
    borderRadius: hs(8),
    borderWidth: 1,
    borderColor: "#CCC",
    alignItems: "center",
    justifyContent: "center",
  },
  confirmCancelText: { fontSize: ms(14), fontWeight: "600", color: "#666" },
  confirmOkBtn: {
    flex: 1,
    height: vs(44),
    borderRadius: hs(8),
    backgroundColor: PRIMARY,
    alignItems: "center",
    justifyContent: "center",
  },
  confirmOkText: { fontSize: ms(14), fontWeight: "700", color: "#fff" },

  payPendingChip: {
    backgroundColor: "#FFF3E0",
    borderRadius: hs(8),
    paddingVertical: vs(10),
    alignItems: "center",
    marginTop: vs(8),
  },
  payPendingChipText: { fontSize: ms(13), fontWeight: "600", color: "#F57C00" },

  payHeldChip: {
    backgroundColor: "#E8F7EE",
    borderRadius: hs(8),
    paddingVertical: vs(10),
    alignItems: "center",
    marginTop: vs(8),
  },
  payHeldChipText: { fontSize: ms(13), fontWeight: "600", color: PRIMARY },

  payReleasedChip: {
    backgroundColor: "#F0F0F0",
    borderRadius: hs(8),
    paddingVertical: vs(10),
    alignItems: "center",
    marginTop: vs(8),
  },
  payReleasedChipText: { fontSize: ms(13), fontWeight: "600", color: "#666" },

  settlementBtn: {
    backgroundColor: PRIMARY,
    borderRadius: hs(10),
    height: vs(48),
    alignItems: "center",
    justifyContent: "center",
    marginTop: vs(10),
  },
  settlementBtnText: { fontSize: ms(15), fontWeight: "700", color: "#fff" },

  settlementRequestedChip: {
    backgroundColor: "#EDF7F1",
    borderRadius: hs(8),
    paddingVertical: vs(12),
    alignItems: "center",
    marginTop: vs(10),
    borderWidth: 1,
    borderColor: "#C3E6D0",
  },
  settlementRequestedChipText: { fontSize: ms(13), fontWeight: "600", color: PRIMARY },

  bottomBar: {
    position: "absolute",
    bottom: 0,
    left: 0,
    right: 0,
    flexDirection: "row",
    gap: hs(12),
    paddingHorizontal: hs(20),
    paddingTop: vs(12),
    backgroundColor: "#fff",
    borderTopWidth: 1,
    borderTopColor: "#F0F0F0",
  },
  rejectBtn: {
    flex: 1,
    height: vs(52),
    borderRadius: hs(10),
    borderWidth: 1,
    borderColor: "#BDBDBD",
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "#fff",
  },
  rejectText: { fontSize: ms(16), fontWeight: "600", color: "#555" },
  confirmBtn: {
    flex: 2,
    height: vs(52),
    borderRadius: hs(10),
    backgroundColor: PRIMARY,
    alignItems: "center",
    justifyContent: "center",
  },
  confirmBtnText: { fontSize: ms(16), fontWeight: "700", color: "#fff" },
});

const dStyles = StyleSheet.create({
  pageHeader: { flexDirection: "row", alignItems: "center", gap: 12, marginBottom: 28 },
  backBtn: { padding: 4 },
  backText: { fontSize: 15, color: PRIMARY, fontWeight: "600" },
  pageTitle: { fontSize: 26, fontWeight: "800", color: "#111" },
  statusBadge: { borderRadius: 20, paddingHorizontal: 12, paddingVertical: 5, marginLeft: "auto" as any },
  statusBadgeText: { fontSize: 13, fontWeight: "700" },
  columns: { flexDirection: "row", gap: 24, alignItems: "flex-start" },
  col: { flex: 1, gap: 16 },
  card: {
    backgroundColor: "#fff",
    borderRadius: 16,
    borderWidth: 1,
    borderColor: "#E0E2E6",
    padding: 24,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.05,
    shadowRadius: 8,
  },
  sectionTitle: { fontSize: 15, fontWeight: "700", color: "#111" },
  rejectBtn: {
    flex: 1,
    height: 48,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: "#BDBDBD",
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "#fff",
  },
  rejectBtnText: { fontSize: 15, fontWeight: "600", color: "#555" },
  confirmBtn: {
    flex: 2,
    height: 48,
    borderRadius: 10,
    backgroundColor: PRIMARY,
    alignItems: "center",
    justifyContent: "center",
  },
  confirmBtnText: { fontSize: 15, fontWeight: "700", color: "#fff" },
});
