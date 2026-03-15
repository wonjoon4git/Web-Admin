import React, { useEffect, useState, useCallback } from "react";
import {
  View,
  Text,
  ScrollView,
  StyleSheet,
  Pressable,
  ActivityIndicator,
  Alert,
} from "react-native";
import { router, useLocalSearchParams } from "expo-router";
import { Feather } from "@expo/vector-icons";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { apiFetch } from "@/lib/api";
import { RESERVATION_STATUS_LABELS, RESERVATION_STATUS_COLORS } from "@/lib/constants";
import Colors from "@/constants/colors";

const C = Colors.light;

interface ReservationDetail {
  id: number;
  status: string;
  reservationDate: string;
  reservationTime: string;
  totalPrice: number;
  note: string;
  createdAt: string;
  shop?: { id: number; name: string; address: string };
  expert?: { id: number; name: string };
  items?: { id: number; serviceTitle: string; price: number }[];
}

export default function ReservationDetailScreen() {
  const insets = useSafeAreaInsets();
  const { id } = useLocalSearchParams<{ id: string }>();
  const [reservation, setReservation] = useState<ReservationDetail | null>(null);
  const [loading, setLoading] = useState(true);

  const fetchDetail = useCallback(async () => {
    try {
      const data = await apiFetch<{ reservation: ReservationDetail }>(`/reservations/${id}`);
      setReservation(data.reservation);
    } catch {
      Alert.alert("오류", "예약 정보를 불러올 수 없습니다.");
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    fetchDetail();
  }, [fetchDetail]);

  const handleCancel = async () => {
    Alert.alert("예약 취소", "정말 예약을 취소하시겠습니까?", [
      { text: "아니오", style: "cancel" },
      {
        text: "취소하기",
        style: "destructive",
        onPress: async () => {
          try {
            await apiFetch(`/reservations/${id}/cancel`, { method: "POST" });
            fetchDetail();
            Alert.alert("알림", "예약이 취소되었습니다.");
          } catch (e: any) {
            Alert.alert("오류", e.message || "취소에 실패했습니다.");
          }
        },
      },
    ]);
  };

  if (loading) {
    return (
      <View style={[styles.container, { paddingTop: insets.top }]}>
        <ActivityIndicator color={C.primary} style={{ marginTop: 100 }} />
      </View>
    );
  }

  if (!reservation) {
    return (
      <View style={[styles.container, { paddingTop: insets.top }]}>
        <View style={styles.header}>
          <Pressable onPress={() => router.back()} style={styles.backBtn}>
            <Feather name="arrow-left" size={22} color={C.text} />
          </Pressable>
        </View>
        <View style={styles.emptyContainer}>
          <Text style={styles.emptyText}>예약을 찾을 수 없습니다.</Text>
        </View>
      </View>
    );
  }

  const sc = RESERVATION_STATUS_COLORS[reservation.status] || { bg: "#F3F4F6", text: "#4B5563" };
  const canCancel = reservation.status === "PENDING" || reservation.status === "CONFIRMED";
  const canReview = reservation.status === "COMPLETED";

  return (
    <View style={[styles.container, { paddingTop: insets.top }]}>
      <View style={styles.header}>
        <Pressable onPress={() => router.back()} style={styles.backBtn}>
          <Feather name="arrow-left" size={22} color={C.text} />
        </Pressable>
        <Text style={styles.headerTitle}>예약 상세</Text>
      </View>

      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.content}>
        <View style={styles.statusCard}>
          <View style={[styles.statusBadge, { backgroundColor: sc.bg }]}>
            <Text style={[styles.statusText, { color: sc.text }]}>
              {RESERVATION_STATUS_LABELS[reservation.status] || reservation.status}
            </Text>
          </View>
          <Text style={styles.dateText}>
            {reservation.reservationDate} {reservation.reservationTime}
          </Text>
        </View>

        {reservation.shop && (
          <Pressable style={styles.infoCard} onPress={() => router.push(`/shop/${reservation.shop!.id}`)}>
            <Feather name="home" size={18} color={C.primary} />
            <View style={{ flex: 1 }}>
              <Text style={styles.infoTitle}>{reservation.shop.name}</Text>
              <Text style={styles.infoSub}>{reservation.shop.address || ""}</Text>
            </View>
            <Feather name="chevron-right" size={18} color={C.textTertiary} />
          </Pressable>
        )}

        {reservation.expert && (
          <Pressable style={styles.infoCard} onPress={() => router.push(`/expert/${reservation.expert!.id}`)}>
            <Feather name="user" size={18} color={C.primary} />
            <View style={{ flex: 1 }}>
              <Text style={styles.infoTitle}>{reservation.expert.name}</Text>
              <Text style={styles.infoSub}>담당 전문가</Text>
            </View>
            <Feather name="chevron-right" size={18} color={C.textTertiary} />
          </Pressable>
        )}

        <View style={styles.section}>
          <Text style={styles.sectionTitle}>서비스 내역</Text>
          {reservation.items?.map((item) => (
            <View key={item.id} style={styles.itemRow}>
              <Text style={styles.itemTitle}>{item.serviceTitle}</Text>
              <Text style={styles.itemPrice}>{item.price.toLocaleString()}원</Text>
            </View>
          ))}
          <View style={styles.totalRow}>
            <Text style={styles.totalLabel}>합계</Text>
            <Text style={styles.totalPrice}>{reservation.totalPrice.toLocaleString()}원</Text>
          </View>
        </View>

        {reservation.note ? (
          <View style={styles.section}>
            <Text style={styles.sectionTitle}>요청사항</Text>
            <Text style={styles.noteText}>{reservation.note}</Text>
          </View>
        ) : null}

        <View style={styles.actions}>
          {canCancel && (
            <Pressable style={styles.cancelBtn} onPress={handleCancel}>
              <Text style={styles.cancelBtnText}>예약 취소</Text>
            </Pressable>
          )}
          {canReview && (
            <Pressable style={styles.reviewBtn} onPress={() => router.push(`/review?reservationId=${reservation.id}`)}>
              <Text style={styles.reviewBtnText}>리뷰 작성</Text>
            </Pressable>
          )}
        </View>
        <View style={{ height: 40 }} />
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: C.background },
  header: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 16,
    paddingVertical: 12,
    backgroundColor: C.surface,
    borderBottomWidth: 1,
    borderBottomColor: C.border,
    gap: 12,
  },
  backBtn: { padding: 4 },
  headerTitle: { flex: 1, fontSize: 18, fontWeight: "700", color: C.text },
  content: { padding: 20 },
  statusCard: {
    backgroundColor: C.surface,
    borderRadius: 12,
    padding: 20,
    alignItems: "center",
    gap: 8,
    marginBottom: 12,
    borderWidth: 1,
    borderColor: C.border,
  },
  statusBadge: { paddingHorizontal: 16, paddingVertical: 6, borderRadius: 16 },
  statusText: { fontSize: 14, fontWeight: "700" },
  dateText: { fontSize: 16, fontWeight: "600", color: C.text },
  infoCard: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: C.surface,
    borderRadius: 12,
    padding: 14,
    marginBottom: 10,
    borderWidth: 1,
    borderColor: C.border,
    gap: 12,
  },
  infoTitle: { fontSize: 15, fontWeight: "600", color: C.text },
  infoSub: { fontSize: 12, color: C.textTertiary, marginTop: 2 },
  section: { marginTop: 12, marginBottom: 8 },
  sectionTitle: { fontSize: 16, fontWeight: "700", color: C.text, marginBottom: 12 },
  itemRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    paddingVertical: 8,
    borderBottomWidth: 1,
    borderBottomColor: C.borderLight,
  },
  itemTitle: { fontSize: 14, color: C.text },
  itemPrice: { fontSize: 14, color: C.text },
  totalRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    paddingTop: 12,
  },
  totalLabel: { fontSize: 15, fontWeight: "600", color: C.text },
  totalPrice: { fontSize: 18, fontWeight: "700", color: C.primary },
  noteText: { fontSize: 14, color: C.textSecondary, lineHeight: 22 },
  actions: { marginTop: 16, gap: 10 },
  cancelBtn: {
    height: 48,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: C.danger,
    alignItems: "center",
    justifyContent: "center",
  },
  cancelBtnText: { fontSize: 15, fontWeight: "600", color: C.danger },
  reviewBtn: {
    height: 48,
    borderRadius: 10,
    backgroundColor: C.primary,
    alignItems: "center",
    justifyContent: "center",
  },
  reviewBtnText: { fontSize: 15, fontWeight: "600", color: "#fff" },
  emptyContainer: { flex: 1, alignItems: "center", justifyContent: "center", padding: 40 },
  emptyText: { fontSize: 14, color: C.textTertiary },
});
