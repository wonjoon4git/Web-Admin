import React, { useState } from "react";
import {
  View, Text, StyleSheet, ScrollView, Pressable,
  Alert, ActivityIndicator, Modal, TextInput, Platform,
} from "react-native";
import { Feather } from "@expo/vector-icons";
import { useLocalSearchParams, router } from "expo-router";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import Colors from "@/constants/colors";
import { authFetch } from "@/lib/api";

const GREEN = Colors.light.primary;

const REPAIR_STEPS = ["방문전", "수거완료", "수리중", "수거대기", "수선완료"];

interface ReservationDetail {
  id: number;
  customerName: string | null;
  serviceTitle: string;
  status: string;
  scheduledAt: string | null;
  totalPrice: number | null;
  repairStep: string | null;
  completionDate: string | null;
  adminMemo: string | null;
  createdAt: string;
}

const STATUS_LABELS: Record<string, { label: string; color: string; bg: string }> = {
  PENDING: { label: "확정 대기", color: "#F59E0B", bg: "#FEF3C7" },
  CONFIRMED: { label: "진행 중", color: GREEN, bg: "#ECFDF5" },
  COMPLETED: { label: "완료", color: "#10B981", bg: "#D1FAE5" },
  CANCELLED: { label: "취소", color: "#EF4444", bg: "#FEE2E2" },
};

function formatDate(str: string | null): string {
  if (!str) return "-";
  const d = new Date(str);
  return `${d.getFullYear()}년 ${d.getMonth() + 1}월 ${d.getDate()}일 ${d.getHours().toString().padStart(2, "0")}:${d.getMinutes().toString().padStart(2, "0")}`;
}

function StepProgress({ currentStep }: { currentStep: string | null }) {
  const idx = currentStep ? REPAIR_STEPS.indexOf(currentStep) : -1;
  return (
    <View style={styles.stepContainer}>
      {REPAIR_STEPS.map((step, i) => (
        <View key={step} style={styles.stepItem}>
          <View style={[styles.stepCircle, i <= idx && styles.stepCircleActive]}>
            {i < idx ? (
              <Feather name="check" size={12} color="#fff" />
            ) : i === idx ? (
              <View style={styles.stepDot} />
            ) : null}
          </View>
          <Text style={[styles.stepLabel, i === idx && styles.stepLabelActive]}>{step}</Text>
          {i < REPAIR_STEPS.length - 1 && (
            <View style={[styles.stepLine, i < idx && styles.stepLineActive]} />
          )}
        </View>
      ))}
    </View>
  );
}

export default function ReservationDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const insets = useSafeAreaInsets();
  const webTopInset = Platform.OS === "web" ? 0 : 0;
  const qc = useQueryClient();
  const [stepModalVisible, setStepModalVisible] = useState(false);
  const [dateModalVisible, setDateModalVisible] = useState(false);
  const [dateInput, setDateInput] = useState("");

  const { data: reservation, isLoading } = useQuery<ReservationDetail>({
    queryKey: ["reservation", id],
    queryFn: () => authFetch(`/api/app/expert/reservations/${id}`),
  });

  const statusMutation = useMutation({
    mutationFn: (status: string) =>
      authFetch(`/api/app/expert/reservations/${id}/status`, { method: "PATCH", body: JSON.stringify({ status }) }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["reservation", id] });
      qc.invalidateQueries({ queryKey: ["expertReservations"] });
      qc.invalidateQueries({ queryKey: ["expertDashboard"] });
    },
  });

  const stepMutation = useMutation({
    mutationFn: (repairStep: string) =>
      authFetch(`/api/app/expert/reservations/${id}/repair-step`, { method: "PATCH", body: JSON.stringify({ repairStep }) }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["reservation", id] });
      qc.invalidateQueries({ queryKey: ["expertReservations"] });
      setStepModalVisible(false);
    },
  });

  const dateMutation = useMutation({
    mutationFn: (completionDate: string) =>
      authFetch(`/api/app/expert/reservations/${id}/completion-date`, { method: "PATCH", body: JSON.stringify({ completionDate }) }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["reservation", id] });
      setDateModalVisible(false);
      setDateInput("");
    },
  });

  const handleConfirm = () => {
    Alert.alert("예약 확정", "예약을 확정 하시겠습니까?", [
      { text: "취소", style: "cancel" },
      { text: "확정", onPress: () => statusMutation.mutate("CONFIRMED") },
    ]);
  };

  const handleReject = () => {
    Alert.alert("예약 거절", "예약을 거절 하시겠습니까?", [
      { text: "취소", style: "cancel" },
      { text: "거절", style: "destructive", onPress: () => statusMutation.mutate("CANCELLED") },
    ]);
  };

  const handleComplete = () => {
    Alert.alert("수선 완료", "수선이 완료되었습니까?", [
      { text: "취소", style: "cancel" },
      { text: "완료 처리", onPress: () => statusMutation.mutate("COMPLETED") },
    ]);
  };

  if (isLoading) {
    return (
      <View style={{ flex: 1, alignItems: "center", justifyContent: "center", backgroundColor: "#fff" }}>
        <ActivityIndicator color={GREEN} />
      </View>
    );
  }

  if (!reservation) {
    return (
      <View style={{ flex: 1, alignItems: "center", justifyContent: "center", backgroundColor: "#fff" }}>
        <Text style={{ color: Colors.light.textSecondary }}>예약을 찾을 수 없습니다.</Text>
      </View>
    );
  }

  const statusStyle = STATUS_LABELS[reservation.status] ?? { label: reservation.status, color: "#6B7280", bg: "#F3F4F6" };

  return (
    <View style={{ flex: 1, backgroundColor: "#fff" }}>
      <View style={[styles.topBar, { paddingTop: insets.top + webTopInset }]}>
        <Pressable style={styles.backBtn} onPress={() => router.back()}>
          <Feather name="arrow-left" size={22} color={Colors.light.text} />
        </Pressable>
        <Text style={styles.topTitle}>예약 상세</Text>
        <View style={{ width: 32 }} />
      </View>

      <ScrollView contentContainerStyle={{ padding: 20, paddingBottom: 120 }}>
        <View style={styles.card}>
          <View style={styles.cardHead}>
            <Text style={styles.cardName}>{reservation.customerName ?? "손님"}</Text>
            <View style={[styles.badge, { backgroundColor: statusStyle.bg }]}>
              <Text style={[styles.badgeText, { color: statusStyle.color }]}>{statusStyle.label}</Text>
            </View>
          </View>
          <Text style={styles.cardService}>{reservation.serviceTitle}</Text>

          <View style={styles.metaRow}>
            <Feather name="calendar" size={14} color={Colors.light.textSecondary} />
            <Text style={styles.metaText}>{formatDate(reservation.scheduledAt)}</Text>
          </View>
          {reservation.totalPrice != null && (
            <View style={styles.metaRow}>
              <Feather name="dollar-sign" size={14} color={Colors.light.textSecondary} />
              <Text style={styles.metaText}>{reservation.totalPrice.toLocaleString()}원</Text>
            </View>
          )}
          {reservation.completionDate && (
            <View style={styles.metaRow}>
              <Feather name="check-circle" size={14} color={Colors.light.textSecondary} />
              <Text style={styles.metaText}>완료 예정일: {formatDate(reservation.completionDate)}</Text>
            </View>
          )}
          {reservation.adminMemo && (
            <View style={styles.memoBox}>
              <Text style={styles.memoText}>{reservation.adminMemo}</Text>
            </View>
          )}
        </View>

        {reservation.status === "CONFIRMED" && (
          <>
            <Text style={styles.sectionTitle}>수선 진행 단계</Text>
            <StepProgress currentStep={reservation.repairStep} />
            <View style={styles.stepActions}>
              <Pressable style={styles.outlineBtn} onPress={() => setStepModalVisible(true)}>
                <Feather name="edit-2" size={14} color={GREEN} />
                <Text style={styles.outlineBtnText}>단계 변경</Text>
              </Pressable>
              <Pressable style={styles.outlineBtn} onPress={() => {
                setDateInput("");
                setDateModalVisible(true);
              }}>
                <Feather name="calendar" size={14} color={GREEN} />
                <Text style={styles.outlineBtnText}>완료 예정일 설정</Text>
              </Pressable>
            </View>
          </>
        )}

        <View style={styles.actionSection}>
          {reservation.status === "PENDING" && (
            <View style={styles.actionRow}>
              <Pressable style={[styles.actionBtn, styles.rejectBtn]} onPress={handleReject} disabled={statusMutation.isPending}>
                <Text style={styles.rejectBtnText}>거절</Text>
              </Pressable>
              <Pressable style={[styles.actionBtn, styles.confirmBtn]} onPress={handleConfirm} disabled={statusMutation.isPending}>
                {statusMutation.isPending ? <ActivityIndicator size="small" color="#fff" /> : <Text style={styles.confirmBtnText}>확정</Text>}
              </Pressable>
            </View>
          )}
          {reservation.status === "CONFIRMED" && (
            <Pressable style={[styles.actionBtn, styles.confirmBtn, { flex: 0, paddingHorizontal: 24 }]} onPress={handleComplete} disabled={statusMutation.isPending}>
              {statusMutation.isPending ? <ActivityIndicator size="small" color="#fff" /> : <Text style={styles.confirmBtnText}>수선 완료 처리</Text>}
            </Pressable>
          )}
        </View>
      </ScrollView>

      <Modal visible={stepModalVisible} transparent animationType="slide">
        <Pressable style={styles.modalBg} onPress={() => setStepModalVisible(false)}>
          <View style={styles.modalSheet}>
            <Text style={styles.modalTitle}>수선 단계 선택</Text>
            {REPAIR_STEPS.map(step => (
              <Pressable key={step} style={[styles.stepOption, reservation.repairStep === step && styles.stepOptionActive]}
                onPress={() => stepMutation.mutate(step)}>
                <Text style={[styles.stepOptionText, reservation.repairStep === step && styles.stepOptionTextActive]}>{step}</Text>
                {reservation.repairStep === step && <Feather name="check" size={16} color={GREEN} />}
              </Pressable>
            ))}
          </View>
        </Pressable>
      </Modal>

      <Modal visible={dateModalVisible} transparent animationType="slide">
        <Pressable style={styles.modalBg} onPress={() => setDateModalVisible(false)}>
          <View style={styles.modalSheet}>
            <Text style={styles.modalTitle}>완료 예정일 설정</Text>
            <Text style={styles.modalSubtitle}>날짜를 입력해주세요 (예: 2025-03-25)</Text>
            <TextInput
              style={styles.dateInput}
              value={dateInput}
              onChangeText={setDateInput}
              placeholder="YYYY-MM-DD"
              placeholderTextColor={Colors.light.textSecondary}
            />
            <Pressable
              style={[styles.actionBtn, styles.confirmBtn, { marginTop: 12 }]}
              onPress={() => {
                if (!dateInput.trim()) return;
                dateMutation.mutate(dateInput.trim());
              }}
              disabled={dateMutation.isPending}
            >
              {dateMutation.isPending ? <ActivityIndicator size="small" color="#fff" /> : <Text style={styles.confirmBtnText}>설정</Text>}
            </Pressable>
          </View>
        </Pressable>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  topBar: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", paddingHorizontal: 16, paddingVertical: 12, borderBottomWidth: 1, borderBottomColor: "#F3F4F6" },
  backBtn: { width: 32, height: 32, alignItems: "center", justifyContent: "center" },
  topTitle: { fontSize: 17, fontFamily: "Inter_700Bold", color: Colors.light.text },
  card: { backgroundColor: "#fff", borderRadius: 14, borderWidth: 1, borderColor: "#E5E7EB", padding: 16, marginBottom: 20 },
  cardHead: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", marginBottom: 8 },
  cardName: { fontSize: 17, fontFamily: "Inter_700Bold", color: Colors.light.text },
  badge: { paddingHorizontal: 10, paddingVertical: 4, borderRadius: 8 },
  badgeText: { fontSize: 12, fontFamily: "Inter_600SemiBold" },
  cardService: { fontSize: 15, color: Colors.light.text, fontFamily: "Inter_400Regular", marginBottom: 12 },
  metaRow: { flexDirection: "row", alignItems: "center", gap: 6, marginBottom: 6 },
  metaText: { fontSize: 14, color: Colors.light.textSecondary, fontFamily: "Inter_400Regular" },
  memoBox: { marginTop: 10, backgroundColor: "#F9FAFB", borderRadius: 8, padding: 10 },
  memoText: { fontSize: 13, color: Colors.light.textSecondary, fontFamily: "Inter_400Regular" },
  sectionTitle: { fontSize: 15, fontFamily: "Inter_700Bold", color: Colors.light.text, marginBottom: 16 },
  stepContainer: { flexDirection: "row", alignItems: "flex-start", marginBottom: 16 },
  stepItem: { flex: 1, alignItems: "center", position: "relative" },
  stepCircle: { width: 24, height: 24, borderRadius: 12, borderWidth: 2, borderColor: "#D1D5DB", backgroundColor: "#fff", alignItems: "center", justifyContent: "center", zIndex: 1 },
  stepCircleActive: { borderColor: GREEN, backgroundColor: GREEN },
  stepDot: { width: 8, height: 8, borderRadius: 4, backgroundColor: "#fff" },
  stepLabel: { fontSize: 10, color: Colors.light.textSecondary, fontFamily: "Inter_400Regular", marginTop: 4, textAlign: "center" },
  stepLabelActive: { color: GREEN, fontFamily: "Inter_600SemiBold" },
  stepLine: { position: "absolute", top: 12, left: "50%", right: "-50%", height: 2, backgroundColor: "#E5E7EB" },
  stepLineActive: { backgroundColor: GREEN },
  stepActions: { flexDirection: "row", gap: 10, marginBottom: 24 },
  outlineBtn: { flex: 1, flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 6, paddingVertical: 10, borderRadius: 8, borderWidth: 1, borderColor: GREEN },
  outlineBtnText: { fontSize: 13, color: GREEN, fontFamily: "Inter_600SemiBold" },
  actionSection: { marginTop: 8 },
  actionRow: { flexDirection: "row", gap: 12 },
  actionBtn: { flex: 1, paddingVertical: 14, borderRadius: 12, alignItems: "center", justifyContent: "center" },
  rejectBtn: { backgroundColor: "#F3F4F6" },
  rejectBtnText: { fontSize: 15, fontFamily: "Inter_600SemiBold", color: Colors.light.textSecondary },
  confirmBtn: { backgroundColor: GREEN },
  confirmBtnText: { fontSize: 15, fontFamily: "Inter_600SemiBold", color: "#fff" },
  modalBg: { flex: 1, backgroundColor: "rgba(0,0,0,0.4)", justifyContent: "flex-end" },
  modalSheet: { backgroundColor: "#fff", borderTopLeftRadius: 20, borderTopRightRadius: 20, padding: 24, paddingBottom: 40 },
  modalTitle: { fontSize: 17, fontFamily: "Inter_700Bold", color: Colors.light.text, marginBottom: 8 },
  modalSubtitle: { fontSize: 13, color: Colors.light.textSecondary, fontFamily: "Inter_400Regular", marginBottom: 12 },
  stepOption: { paddingVertical: 14, paddingHorizontal: 16, borderRadius: 10, flexDirection: "row", alignItems: "center", justifyContent: "space-between", marginBottom: 4 },
  stepOptionActive: { backgroundColor: GREEN + "10" },
  stepOptionText: { fontSize: 15, color: Colors.light.text, fontFamily: "Inter_400Regular" },
  stepOptionTextActive: { color: GREEN, fontFamily: "Inter_600SemiBold" },
  dateInput: { borderWidth: 1, borderColor: "#E5E7EB", borderRadius: 10, padding: 14, fontSize: 15, fontFamily: "Inter_400Regular", color: Colors.light.text },
});
