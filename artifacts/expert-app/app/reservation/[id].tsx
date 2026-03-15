import React from "react";
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  Pressable,
  Alert,
  ActivityIndicator,
} from "react-native";
import { Feather } from "@expo/vector-icons";
import { useLocalSearchParams, router } from "expo-router";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import * as Haptics from "expo-haptics";

import Colors from "@/constants/colors";
import { authFetch } from "@/lib/api";

interface ReservationDetail {
  id: number;
  customerId: number;
  customerName: string | null;
  expertId: number;
  expertName: string | null;
  shopId: number | null;
  shopName: string | null;
  serviceTitle: string;
  status: string;
  scheduledAt: string | null;
  adminMemo: string | null;
  createdAt: string;
  updatedAt: string;
}

const STATUS_STYLES: Record<string, { color: string; bg: string; label: string }> = {
  PENDING: { color: Colors.light.warning, bg: Colors.light.warningBg, label: "대기" },
  CONFIRMED: { color: Colors.light.primary, bg: Colors.light.primaryBg, label: "확정" },
  COMPLETED: { color: Colors.light.success, bg: Colors.light.successBg, label: "완료" },
  CANCELLED: { color: Colors.light.danger, bg: Colors.light.dangerBg, label: "취소" },
  CHANGE_REQUESTED: { color: "#8B5CF6", bg: "#F5F3FF", label: "변경요청" },
};

export default function ReservationDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const queryClient = useQueryClient();

  const { data: reservation, isLoading } = useQuery({
    queryKey: ["reservationDetail", id],
    queryFn: async () => {
      const res = await authFetch<{ reservations: ReservationDetail[]; total: number }>(
        `/api/app/expert/reservations?limit=500`
      );
      const found = res.reservations.find((r) => r.id === Number(id));
      if (!found) throw new Error("예약을 찾을 수 없습니다.");
      return found;
    },
    enabled: !!id,
    initialData: () => {
      const cached = queryClient.getQueryData<{ reservations: ReservationDetail[] }>(["expertReservations", ""]);
      return cached?.reservations?.find((r) => r.id === Number(id)) ?? undefined;
    },
  });

  const statusMutation = useMutation({
    mutationFn: (params: { status: string; memo?: string }) =>
      authFetch(`/api/app/expert/reservations/${id}/status`, {
        method: "PATCH",
        body: JSON.stringify(params),
      }),
    onSuccess: () => {
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      queryClient.invalidateQueries({ queryKey: ["reservationDetail", id] });
      queryClient.invalidateQueries({ queryKey: ["expertReservations"] });
      queryClient.invalidateQueries({ queryKey: ["expertDashboard"] });
    },
    onError: (err: Error) => Alert.alert("오류", err.message),
  });

  const handleStatusChange = (newStatus: string, label: string) => {
    Alert.alert(
      `예약 ${label}`,
      `이 예약을 ${label} 처리하시겠습니까?`,
      [
        { text: "취소", style: "cancel" },
        {
          text: label,
          style: newStatus === "CANCELLED" ? "destructive" : "default",
          onPress: () => statusMutation.mutate({ status: newStatus }),
        },
      ]
    );
  };

  const formatDate = (dateStr: string | null) => {
    if (!dateStr) return "-";
    const d = new Date(dateStr);
    return `${d.getFullYear()}.${(d.getMonth() + 1).toString().padStart(2, "0")}.${d.getDate().toString().padStart(2, "0")} ${d.getHours().toString().padStart(2, "0")}:${d.getMinutes().toString().padStart(2, "0")}`;
  };

  if (isLoading) {
    return (
      <View style={styles.loading}>
        <ActivityIndicator color={Colors.light.primary} size="large" />
      </View>
    );
  }

  if (!reservation) {
    return (
      <View style={styles.loading}>
        <Feather name="alert-circle" size={40} color={Colors.light.textTertiary} />
        <Text style={styles.emptyText}>예약을 찾을 수 없습니다</Text>
      </View>
    );
  }

  const st = STATUS_STYLES[reservation.status] ?? STATUS_STYLES.PENDING;
  const canConfirm = reservation.status === "PENDING" || reservation.status === "CHANGE_REQUESTED";
  const canComplete = reservation.status === "CONFIRMED";
  const canCancel = reservation.status === "PENDING" || reservation.status === "CONFIRMED";

  return (
    <ScrollView style={styles.container} contentContainerStyle={{ paddingBottom: 60 }}>
      <View style={styles.statusSection}>
        <View style={[styles.statusBadgeLg, { backgroundColor: st.bg }]}>
          <Text style={[styles.statusTextLg, { color: st.color }]}>{st.label}</Text>
        </View>
      </View>

      <View style={styles.card}>
        <Text style={styles.cardLabel}>서비스</Text>
        <Text style={styles.cardValue}>{reservation.serviceTitle}</Text>
      </View>

      <View style={styles.card}>
        <DetailRow icon="user" label="고객" value={reservation.customerName ?? "-"} />
        <DetailRow icon="calendar" label="예약일시" value={formatDate(reservation.scheduledAt)} />
        <DetailRow icon="home" label="업장" value={reservation.shopName ?? "-"} />
        <DetailRow icon="clock" label="접수일" value={formatDate(reservation.createdAt)} />
        {reservation.adminMemo && (
          <DetailRow icon="file-text" label="메모" value={reservation.adminMemo} last />
        )}
      </View>

      {(canConfirm || canComplete || canCancel) && (
        <View style={styles.actionSection}>
          {canConfirm && (
            <Pressable
              style={({ pressed }) => [styles.actionBtn, styles.confirmBtn, pressed && { opacity: 0.8 }]}
              onPress={() => handleStatusChange("CONFIRMED", "확정")}
              disabled={statusMutation.isPending}
            >
              <Feather name="check" size={18} color="#fff" />
              <Text style={styles.actionBtnText}>확정</Text>
            </Pressable>
          )}
          {canComplete && (
            <Pressable
              style={({ pressed }) => [styles.actionBtn, styles.completeBtn, pressed && { opacity: 0.8 }]}
              onPress={() => handleStatusChange("COMPLETED", "완료")}
              disabled={statusMutation.isPending}
            >
              <Feather name="check-circle" size={18} color="#fff" />
              <Text style={styles.actionBtnText}>완료</Text>
            </Pressable>
          )}
          {canCancel && (
            <Pressable
              style={({ pressed }) => [styles.actionBtn, styles.cancelBtn, pressed && { opacity: 0.8 }]}
              onPress={() => handleStatusChange("CANCELLED", "취소")}
              disabled={statusMutation.isPending}
            >
              <Feather name="x" size={18} color={Colors.light.danger} />
              <Text style={[styles.actionBtnText, { color: Colors.light.danger }]}>취소</Text>
            </Pressable>
          )}
        </View>
      )}
    </ScrollView>
  );
}

function DetailRow({
  icon,
  label,
  value,
  last,
}: {
  icon: React.ComponentProps<typeof Feather>["name"];
  label: string;
  value: string;
  last?: boolean;
}) {
  return (
    <View style={[styles.detailRow, !last && styles.detailRowBorder]}>
      <Feather name={icon} size={15} color={Colors.light.textTertiary} />
      <Text style={styles.detailLabel}>{label}</Text>
      <Text style={styles.detailValue}>{value}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: Colors.light.background,
  },
  loading: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    backgroundColor: Colors.light.background,
    gap: 12,
  },
  emptyText: {
    fontSize: 15,
    fontFamily: "Inter_500Medium",
    color: Colors.light.textTertiary,
  },
  statusSection: {
    alignItems: "center",
    paddingVertical: 20,
  },
  statusBadgeLg: {
    paddingHorizontal: 20,
    paddingVertical: 8,
    borderRadius: 16,
  },
  statusTextLg: {
    fontSize: 16,
    fontFamily: "Inter_700Bold",
  },
  card: {
    backgroundColor: Colors.light.surface,
    marginHorizontal: 20,
    borderRadius: 14,
    padding: 16,
    marginBottom: 12,
    borderWidth: 1,
    borderColor: Colors.light.borderLight,
  },
  cardLabel: {
    fontSize: 12,
    fontFamily: "Inter_500Medium",
    color: Colors.light.textTertiary,
    marginBottom: 4,
  },
  cardValue: {
    fontSize: 18,
    fontFamily: "Inter_700Bold",
    color: Colors.light.text,
  },
  detailRow: {
    flexDirection: "row",
    alignItems: "center",
    paddingVertical: 12,
    gap: 8,
  },
  detailRowBorder: {
    borderBottomWidth: 1,
    borderBottomColor: Colors.light.borderLight,
  },
  detailLabel: {
    fontSize: 13,
    fontFamily: "Inter_500Medium",
    color: Colors.light.textSecondary,
    width: 60,
  },
  detailValue: {
    flex: 1,
    fontSize: 14,
    fontFamily: "Inter_400Regular",
    color: Colors.light.text,
    textAlign: "right",
  },
  actionSection: {
    flexDirection: "row",
    paddingHorizontal: 20,
    gap: 10,
    marginTop: 8,
  },
  actionBtn: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
    paddingVertical: 14,
    borderRadius: 12,
  },
  confirmBtn: {
    backgroundColor: Colors.light.primary,
  },
  completeBtn: {
    backgroundColor: Colors.light.success,
  },
  cancelBtn: {
    backgroundColor: Colors.light.dangerBg,
    borderWidth: 1,
    borderColor: Colors.light.danger,
  },
  actionBtnText: {
    fontSize: 15,
    fontFamily: "Inter_600SemiBold",
    color: "#fff",
  },
});
