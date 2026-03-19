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
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { apiFetch } from "@/lib/api";

const PRIMARY = "#2DB25E";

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
  customerName: string;
  customerPhone: string | null;
  adminMemo: string | null;
  createdAt: string;
}

const STATUS_LABEL: Record<string, string> = {
  PENDING: "예약대기",
  CONFIRMED: "예약확정",
  COMPLETED: "방문완료",
  CANCELLED: "예약취소",
};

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

export default function ReservationDetailScreen() {
  const insets = useSafeAreaInsets();
  const { id } = useLocalSearchParams<{ id: string }>();
  const [reservation, setReservation] = useState<ReservationDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [cancelling, setCancelling] = useState(false);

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

  const canCancel = reservation?.status === "PENDING" || reservation?.status === "CONFIRMED";

  if (loading) {
    return (
      <View style={[styles.root, { paddingTop: insets.top }]}>
        <View style={styles.header}>
          <Text style={styles.headerTitle}>예약 상세</Text>
          <Pressable style={styles.closeBtn} onPress={() => router.back()} hitSlop={8}>
            <PngIcon name="x" size={22} color="#1A1A1A" />
          </Pressable>
        </View>
        <ActivityIndicator color={PRIMARY} style={{ marginTop: 80 }} />
      </View>
    );
  }

  if (!reservation) return null;

  return (
    <View style={[styles.root, { paddingTop: insets.top }]}>
      {/* HEADER */}
      <View style={styles.header}>
        <Text style={styles.headerTitle}>예약 상세</Text>
        <Pressable style={styles.closeBtn} onPress={() => router.back()} hitSlop={8}>
          <PngIcon name="x" size={22} color="#1A1A1A" />
        </Pressable>
      </View>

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
              {reservation.expertProfileImageUrl ? (
                <Image source={{ uri: reservation.expertProfileImageUrl }} style={styles.expertAvatarImg} />
              ) : (
                <View style={[styles.expertAvatarImg, styles.avatarPlaceholder]}>
                  <Feather name="user" size={22} color="#CCC" />
                </View>
              )}
            </View>
            <Text style={styles.expertName}>{reservation.expertName ?? "—"} 전문가</Text>
          </View>

          <View style={styles.divider} />

          {/* Service breakdown */}
          <View style={styles.serviceRow}>
            <Text style={styles.serviceTitle}>{reservation.serviceTitle}</Text>
          </View>

          {reservation.adminMemo ? (
            <View style={styles.noteRow}>
              <Text style={styles.noteLabel}>메모</Text>
              <Text style={styles.noteValue}>{reservation.adminMemo}</Text>
            </View>
          ) : null}
        </View>

        {/* 예약자 정보 */}
        <View style={styles.section}>
          <View style={styles.sectionHeaderRow}>
            <Text style={styles.sectionTitle}>예약자 정보</Text>
            <Pressable style={styles.editBtn} hitSlop={8}>
              <Text style={styles.editBtnTxt}>수정하기</Text>
            </Pressable>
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
  serviceTitle: { fontSize: 15, fontWeight: "600", color: "#1A1A1A" },
  noteRow: { flexDirection: "row", gap: 12, marginTop: 8 },
  noteLabel: { fontSize: 13, color: "#999", width: 40 },
  noteValue: { fontSize: 13, color: "#555", flex: 1 },

  sectionHeaderRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 12,
  },
  sectionTitle: { fontSize: 14, fontWeight: "700", color: "#1A1A1A", marginBottom: 12 },
  editBtn: {
    paddingHorizontal: 12,
    paddingVertical: 5,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: "#EBEBEB",
  },
  editBtnTxt: { fontSize: 12, color: "#555" },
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
});
