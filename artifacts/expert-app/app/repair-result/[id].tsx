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

const PRIMARY = "#2DB25E";
const GRAY_BG = "#F5F5F5";
const BORDER = "#EBEBEB";
const TEXT_MAIN = "#111111";
const TEXT_SUB = "#888888";

interface Reservation {
  id: number;
  serviceTitle: string;
  customerName: string;
  customerPhone?: string;
  repairContent?: string;
  repairImageUrls?: string[];
  completionDate?: string | null;
  totalPrice?: number | null;
  paymentRequestStatus?: string | null;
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
  if (s === "PAID") return { label: "결제 완료 · 에스크로 보관중", color: "#2563EB" };
  if (s === "PENDING") return { label: "결제 대기중", color: "#F59E0B" };
  return { label: "미청구", color: TEXT_SUB };
}

export default function RepairResultScreen() {
  const { id, from } = useLocalSearchParams<{ id: string; from?: string }>();
  const isCompleted = from === "completed";
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { token } = useAuth();
  const BASE_URL = `https://${process.env.EXPO_PUBLIC_DOMAIN}/api/app`;

  const [reservation, setReservation] = useState<Reservation | null>(null);
  const [loading, setLoading] = useState(true);
  const [serviceOpen, setServiceOpen] = useState(false);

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

  if (loading) {
    return (
      <View style={styles.center}>
        <ActivityIndicator size="large" color={PRIMARY} />
      </View>
    );
  }

  const imageUrls: string[] = reservation?.repairImageUrls ?? [];
  const payStatus = fmtPaymentStatus(reservation?.paymentRequestStatus);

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
                <Text style={styles.infoValue}>{fmtPrice(reservation?.totalPrice)}</Text>
              </View>
              <View style={styles.infoRow}>
                <Text style={styles.infoLabel}>결제 상태</Text>
                <Text style={[styles.infoValue, { color: payStatus.color, fontWeight: "600" }]}>
                  {payStatus.label}
                </Text>
              </View>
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
    paddingHorizontal: 20,
    paddingVertical: 14,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: BORDER,
  },
  headerSide: { width: 28, alignItems: "flex-end" },
  headerTitle: { fontSize: 16, fontWeight: "600", color: "#111" },
  closeText: { fontSize: 16, color: TEXT_MAIN },
  body: { padding: 20, gap: 12 },
  pageTitle: { fontSize: 20, fontWeight: "700", color: TEXT_MAIN, marginBottom: 8 },
  card: {
    backgroundColor: "#fff",
    borderRadius: 12,
    borderWidth: 1,
    borderColor: "#E0E0E0",
    overflow: "hidden",
  },
  sectionRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 16,
    paddingVertical: 16,
  },
  sectionLeft: { flexDirection: "row", alignItems: "center", gap: 10 },
  sectionIcon: { width: 22, height: 22 },
  sectionTitle: { fontSize: 15, fontWeight: "600", color: TEXT_MAIN },
  chevron: { fontSize: 12, color: TEXT_SUB },
  editBtn: {
    borderWidth: 1,
    borderColor: "#E0E0E0",
    borderRadius: 8,
    paddingHorizontal: 12,
    paddingVertical: 6,
  },
  editBtnText: { fontSize: 13, color: TEXT_MAIN },
  sectionContent: {
    paddingHorizontal: 16,
    paddingBottom: 16,
    gap: 4,
    borderTopWidth: 1,
    borderTopColor: GRAY_BG,
  },
  sectionValue: { fontSize: 14, color: TEXT_MAIN, paddingTop: 4 },
  infoRow: { flexDirection: "row", alignItems: "center", paddingTop: 6 },
  infoLabel: { fontSize: 14, color: TEXT_SUB, flex: 1 },
  infoValue: { fontSize: 14, color: TEXT_MAIN, textAlign: "right" },
  subLabel: { fontSize: 14, fontWeight: "600", color: TEXT_MAIN, marginTop: 8, marginBottom: 4 },
  contentText: { fontSize: 14, color: TEXT_MAIN, lineHeight: 22 },
  emptyText: { fontSize: 14, color: TEXT_SUB },
  imageGrid: { flexDirection: "row", flexWrap: "wrap", gap: 8, marginTop: 4 },
  thumbImage: { width: THUMB, height: THUMB, borderRadius: 8 },
  thumbPlaceholder: { width: THUMB, height: THUMB, borderRadius: 8, backgroundColor: GRAY_BG },
});
