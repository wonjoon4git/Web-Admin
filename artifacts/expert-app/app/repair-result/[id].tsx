import React, { useCallback, useEffect, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  Image,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from "react-native";
import { useLocalSearchParams, useRouter } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useAuth } from "../../contexts/AuthContext";
import { hs, vs, ms } from "@/utils/responsive";
import { getApiBaseUrl } from "@/utils/api";

const PRIMARY = "#2DB25E";
const GRAY_BG = "#F5F5F5";
const BORDER = "#EBEBEB";
const TEXT_MAIN = "#111111";
const TEXT_SUB = "#888888";

interface PaymentRequest {
  status: string;
  totalAmount: number;
  settlementRequestedAt: string | null;
}

interface Reservation {
  id: number;
  serviceTitle: string;
  customerName: string;
  customerPhone?: string;
  repairContent?: string;
  repairImageUrls?: string[];
  completionDate?: string | null;
  totalPrice?: number | null;
  paymentRequest?: PaymentRequest | null;
  updatedAt?: string;
}

function fmtDate(iso: string | null | undefined): string {
  if (!iso) return "—";
  const d = new Date(iso);
  return `${d.getFullYear()}년 ${d.getMonth() + 1}월 ${d.getDate()}일`;
}

function fmtPrice(p: number | null | undefined): string {
  if (p == null) return "—";
  return p.toLocaleString("ko-KR") + "원";
}

function fmtPaymentStatus(s: string | null | undefined): { label: string; color: string } {
  if (s === "RELEASED") return { label: "정산 완료", color: PRIMARY };
  if (s === "PAID") return { label: "결제 완료", color: "#2563EB" };
  if (s === "PENDING") return { label: "결제 대기중", color: "#F59E0B" };
  return { label: "미청구", color: TEXT_SUB };
}

export default function RepairResultScreen() {
  const { id, from } = useLocalSearchParams<{ id: string; from?: string }>();
  const isCompleted = from === "completed";
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { token } = useAuth();
  const BASE_URL = getApiBaseUrl();

  const [reservation, setReservation] = useState<Reservation | null>(null);
  const [loading, setLoading] = useState(true);
  const [serviceOpen, setServiceOpen] = useState(false);
  const [settlementLoading, setSettlementLoading] = useState(false);

  const fetchReservation = useCallback(async () => {
    if (!token) { setLoading(false); return; }
    try {
      const res = await fetch(`${BASE_URL}/expert/reservations/${id}`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (!res.ok) throw new Error("Not found");
      const data = await res.json();
      setReservation(data);
    } catch {
      Alert.alert("오류", "예약 정보를 불러올 수 없습니다.");
    } finally {
      setLoading(false);
    }
  }, [id, token, BASE_URL]);

  useEffect(() => { fetchReservation(); }, [fetchReservation]);

  const handleSettlementRequest = () => {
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
              const res = await fetch(
                `${BASE_URL}/expert/reservations/${reservation.id}/settlement-request`,
                { method: "POST", headers: { Authorization: `Bearer ${token}` } }
              );
              if (!res.ok) {
                const data = await res.json().catch(() => ({}));
                Alert.alert("오류", (data as { error?: string }).error ?? "정산 신청에 실패했습니다.");
              } else {
                await fetchReservation();
              }
            } catch {
              Alert.alert("오류", "정산 신청 중 문제가 발생했습니다.");
            } finally {
              setSettlementLoading(false);
            }
          },
        },
      ]
    );
  };

  if (loading) {
    return (
      <View style={styles.center}>
        <ActivityIndicator size="large" color={PRIMARY} />
      </View>
    );
  }

  const imageUrls: string[] = reservation?.repairImageUrls ?? [];
  const payReq = reservation?.paymentRequest ?? null;
  const payStatus = fmtPaymentStatus(payReq?.status);

  return (
    <View style={[styles.container, { paddingTop: insets.top }]}>
      <View style={styles.header}>
        <View style={styles.headerSide} />
        <Text style={styles.headerTitle}>
          {isCompleted ? "수선 완료 내역" : "수선 완료"}
        </Text>
        <Pressable onPress={() => router.back()} hitSlop={12} style={styles.headerSide}>
          <Text style={styles.closeText}>✕</Text>
        </Pressable>
      </View>

      <ScrollView contentContainerStyle={styles.body} showsVerticalScrollIndicator={false}>
        {!isCompleted && (
          <Text style={styles.pageTitle}>수선 결과를 입력해주세요</Text>
        )}

        {/* 완료된 건 전용: 완료 정보 카드 */}
        {isCompleted && (
          <View style={styles.card}>
            <View style={styles.sectionRow}>
              <View style={styles.sectionLeft}>
                <Image
                  source={require("../../assets/images/expert-icon-service.png")}
                  style={styles.sectionIcon}
                  resizeMode="contain"
                />
                <Text style={styles.sectionTitle}>완료 정보</Text>
              </View>
            </View>
            <View style={styles.sectionContent}>
              <View style={styles.infoRow}>
                <Text style={styles.infoLabel}>완료일</Text>
                <Text style={styles.infoValue}>{fmtDate(reservation?.completionDate)}</Text>
              </View>
              <View style={styles.infoRow}>
                <Text style={styles.infoLabel}>수선 금액</Text>
                <Text style={styles.infoValue}>
                  {payReq ? fmtPrice(payReq.totalAmount) : fmtPrice(reservation?.totalPrice)}
                </Text>
              </View>
              {/* RELEASED는 아래 칩으로 대체하므로 행 숨김 */}
              {payReq?.status !== "RELEASED" && (
                <View style={styles.infoRow}>
                  <Text style={styles.infoLabel}>결제 상태</Text>
                  <Text style={[styles.infoValue, { color: payStatus.color, fontWeight: "600" }]}>
                    {payStatus.label}
                  </Text>
                </View>
              )}

              {/* 정산 신청 — 결제완료(PAID) 상태일 때만 */}
              {payReq?.status === "PAID" && (
                <View style={styles.settlementSection}>
                  {payReq.settlementRequestedAt ? (
                    <View style={styles.settlementRequestedChip}>
                      <Text style={styles.settlementRequestedChipText}>
                        ✓ 정산 신청 완료 · 관리자 검토중
                      </Text>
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

              {/* 정산 완료 */}
              {payReq?.status === "RELEASED" && (
                <View style={styles.settlementSection}>
                  <View style={styles.settlementDoneChip}>
                    <Text style={styles.settlementDoneChipText}>✓ 정산 완료</Text>
                  </View>
                </View>
              )}
            </View>
          </View>
        )}

        {/* 요청 서비스 */}
        <View style={styles.card}>
          <TouchableOpacity
            style={styles.sectionRow}
            onPress={() => setServiceOpen((o) => !o)}
            activeOpacity={0.7}
          >
            <View style={styles.sectionLeft}>
              <Image
                source={require("../../assets/images/expert-icon-service.png")}
                style={styles.sectionIcon}
                resizeMode="contain"
              />
              <Text style={styles.sectionTitle}>요청 서비스</Text>
            </View>
            <Text style={styles.chevron}>{serviceOpen ? "▲" : "▼"}</Text>
          </TouchableOpacity>
          {serviceOpen && (
            <View style={styles.sectionContent}>
              <Text style={styles.sectionValue}>{reservation?.serviceTitle ?? "-"}</Text>
            </View>
          )}
        </View>

        {/* 예약자 정보 */}
        <View style={styles.card}>
          <View style={styles.sectionRow}>
            <View style={styles.sectionLeft}>
              <Image
                source={require("../../assets/images/expert-icon-person.png")}
                style={styles.sectionIcon}
                resizeMode="contain"
              />
              <Text style={styles.sectionTitle}>예약자 정보</Text>
            </View>
          </View>
          <View style={styles.sectionContent}>
            <View style={styles.infoRow}>
              <Text style={styles.infoLabel}>예약자</Text>
              <Text style={styles.infoValue}>{reservation?.customerName ?? "-"}</Text>
            </View>
            {reservation?.customerPhone ? (
              <View style={styles.infoRow}>
                <Text style={styles.infoLabel}>연락처</Text>
                <Text style={styles.infoValue}>{reservation.customerPhone}</Text>
              </View>
            ) : null}
          </View>
        </View>

        {/* 수선 내용 */}
        <View style={styles.card}>
          <View style={styles.sectionRow}>
            <View style={styles.sectionLeft}>
              <Image
                source={require("../../assets/images/expert-icon-scissors.png")}
                style={styles.sectionIcon}
                resizeMode="contain"
              />
              <Text style={styles.sectionTitle}>수선 내용</Text>
            </View>
            {/* 수거대기(진행중)에서만 수정 버튼 표시 */}
            {!isCompleted && (
              <TouchableOpacity
                style={styles.editBtn}
                onPress={() => router.push(`/repair-content/${id}` as never)}
                activeOpacity={0.75}
              >
                <Text style={styles.editBtnText}>내용 수정</Text>
              </TouchableOpacity>
            )}
          </View>
          <View style={styles.sectionContent}>
            <Text style={styles.subLabel}>작업 내용</Text>
            {reservation?.repairContent ? (
              <Text style={styles.contentText}>{reservation.repairContent}</Text>
            ) : (
              <Text style={styles.emptyText}>
                {isCompleted ? "입력된 수선 내용이 없습니다." : "아직 입력된 수선 내용이 없습니다."}
              </Text>
            )}

            <Text style={[styles.subLabel, { marginTop: 16 }]}>수선 결과 사진</Text>
            <View style={styles.imageGrid}>
              {imageUrls.length > 0
                ? imageUrls.map((url, idx) => (
                    <Image
                      key={url + idx}
                      source={{ uri: url }}
                      style={styles.thumbImage}
                      resizeMode="cover"
                    />
                  ))
                : [0, 1, 2].map((i) => (
                    <View key={i} style={styles.thumbPlaceholder} />
                  ))}
            </View>
          </View>
        </View>

        <View style={{ height: 40 }} />
      </ScrollView>
    </View>
  );
}

const THUMB = 100;

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: "#fff" },
  center: { flex: 1, alignItems: "center", justifyContent: "center" },
  header: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: hs(20),
    paddingVertical: vs(14),
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: BORDER,
  },
  headerSide: { width: hs(28), alignItems: "flex-end" },
  headerTitle: { fontSize: ms(16), fontWeight: "600", color: "#111" },
  closeText: { fontSize: ms(16), color: TEXT_MAIN },
  body: { padding: hs(20), gap: vs(12) },
  pageTitle: { fontSize: ms(20), fontWeight: "700", color: TEXT_MAIN, marginBottom: vs(8) },
  card: {
    backgroundColor: "#fff",
    borderRadius: hs(12),
    borderWidth: 1,
    borderColor: "#E0E0E0",
    overflow: "hidden",
  },
  sectionRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: hs(16),
    paddingVertical: vs(16),
  },
  sectionLeft: { flexDirection: "row", alignItems: "center", gap: hs(10) },
  sectionIcon: { width: hs(22), height: hs(22) },
  sectionTitle: { fontSize: ms(15), fontWeight: "600", color: TEXT_MAIN },
  chevron: { fontSize: ms(12), color: TEXT_SUB },
  editBtn: {
    borderWidth: 1,
    borderColor: "#E0E0E0",
    borderRadius: hs(8),
    paddingHorizontal: hs(12),
    paddingVertical: vs(6),
  },
  editBtnText: { fontSize: ms(13), color: TEXT_MAIN },
  sectionContent: {
    paddingHorizontal: hs(16),
    paddingBottom: vs(16),
    gap: vs(4),
    borderTopWidth: 1,
    borderTopColor: GRAY_BG,
  },
  sectionValue: { fontSize: ms(14), color: TEXT_MAIN, paddingTop: vs(4) },
  infoRow: { flexDirection: "row", alignItems: "center", paddingTop: vs(6) },
  infoLabel: { fontSize: ms(14), color: TEXT_SUB, flex: 1 },
  infoValue: { fontSize: ms(14), color: TEXT_MAIN, textAlign: "right" },
  subLabel: { fontSize: ms(14), fontWeight: "600", color: TEXT_MAIN, marginTop: vs(8), marginBottom: vs(4) },
  contentText: { fontSize: ms(14), color: TEXT_MAIN, lineHeight: ms(22) },
  emptyText: { fontSize: ms(14), color: TEXT_SUB },
  imageGrid: { flexDirection: "row", flexWrap: "wrap", gap: hs(8), marginTop: vs(4) },
  thumbImage: { width: THUMB, height: THUMB, borderRadius: hs(8) },
  thumbPlaceholder: { width: THUMB, height: THUMB, borderRadius: hs(8), backgroundColor: GRAY_BG },

  settlementSection: { marginTop: vs(12) },
  settlementBtn: {
    height: vs(46),
    borderRadius: hs(10),
    backgroundColor: PRIMARY,
    alignItems: "center",
    justifyContent: "center",
  },
  settlementBtnText: { fontSize: ms(15), fontWeight: "700", color: "#fff" },
  settlementRequestedChip: {
    backgroundColor: "#F0FBF4",
    borderRadius: hs(8),
    borderWidth: 1,
    borderColor: "#A7E5BC",
    paddingVertical: vs(10),
    alignItems: "center",
  },
  settlementRequestedChipText: { fontSize: ms(13), fontWeight: "600", color: PRIMARY },
  settlementDoneChip: {
    backgroundColor: GRAY_BG,
    borderRadius: hs(8),
    paddingVertical: vs(10),
    alignItems: "center",
  },
  settlementDoneChipText: { fontSize: ms(13), fontWeight: "600", color: "#666" },
});
