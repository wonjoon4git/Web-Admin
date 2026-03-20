import React, { useState } from "react";
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  Pressable,
  Alert,
  ActivityIndicator,
  Modal,
} from "react-native";
import { Feather } from "@expo/vector-icons";
import { useLocalSearchParams, router } from "expo-router";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import Colors from "@/constants/colors";
import { authFetch } from "@/lib/api";
import { Header } from "@/components/Header";

const C = Colors.light;

type RepairStep =
  | "VISIT_BEFORE"
  | "PICKUP_DONE"
  | "REPAIRING"
  | "RETURN_WAIT"
  | "DONE";

interface ReservationDetail {
  id: number;
  status: string;
  scheduledAt: string;
  totalPrice: number | null;
  repairStep: RepairStep | null;
  completionDate: string | null;
  notes: string | null;
  customer: {
    id: number;
    name: string;
    phone: string | null;
    email: string;
  } | null;
  service: {
    id: number;
    title: string;
    category: string;
    description: string | null;
  } | null;
  shop: { id: number; name: string; address: string } | null;
}

const STEPS: RepairStep[] = [
  "VISIT_BEFORE",
  "PICKUP_DONE",
  "REPAIRING",
  "RETURN_WAIT",
  "DONE",
];

const STEP_LABELS: Record<RepairStep, string> = {
  VISIT_BEFORE: "방문 전",
  PICKUP_DONE: "수거 완료",
  REPAIRING: "수리 중",
  RETURN_WAIT: "수거 대기",
  DONE: "수선 완료",
};

const STEP_DESCS: Record<RepairStep, string> = {
  VISIT_BEFORE: "고객 방문을 기다리고 있어요",
  PICKUP_DONE: "의류를 수거했어요",
  REPAIRING: "수선 작업 중이에요",
  RETURN_WAIT: "고객이 찾아가길 기다리고 있어요",
  DONE: "수선이 완료되었어요",
};

function formatDateTime(dateStr: string): string {
  const d = new Date(dateStr);
  const y = d.getFullYear();
  const mo = d.getMonth() + 1;
  const day = d.getDate();
  const h = d.getHours();
  const m = d.getMinutes();
  const ampm = h < 12 ? "오전" : "오후";
  const dh = h > 12 ? h - 12 : h === 0 ? 12 : h;
  return `${y}년 ${mo}월 ${day}일 ${ampm} ${dh}:${String(m).padStart(2, "0")}`;
}

function formatDate(dateStr: string): string {
  const d = new Date(dateStr);
  return `${d.getFullYear()}년 ${d.getMonth() + 1}월 ${d.getDate()}일`;
}

function StatusBadge({ status }: { status: string }) {
  const map: Record<string, { label: string; color: string; bg: string }> = {
    PENDING: { label: "확정 대기", color: C.warning, bg: C.warningBg },
    CONFIRMED: { label: "확정됨", color: C.primary, bg: C.primaryBg },
    REJECTED: { label: "거절됨", color: C.danger, bg: C.dangerBg },
    CANCELLED: { label: "취소됨", color: C.textSecondary, bg: C.surfaceSecondary },
    COMPLETED: { label: "완료됨", color: C.info, bg: C.infoBg },
  };
  const s = map[status] ?? { label: status, color: C.textSecondary, bg: C.surfaceSecondary };
  return (
    <View style={[styles.badge, { backgroundColor: s.bg }]}>
      <Text style={[styles.badgeText, { color: s.color }]}>{s.label}</Text>
    </View>
  );
}

function DatePickerModal({
  visible,
  onClose,
  onSelect,
}: {
  visible: boolean;
  onClose: () => void;
  onSelect: (date: string) => void;
}) {
  const today = new Date();
  const [year, setYear] = useState(today.getFullYear());
  const [month, setMonth] = useState(today.getMonth());
  const [day, setDay] = useState(today.getDate());

  const daysInMonth = new Date(year, month + 1, 0).getDate();
  const days = Array.from({ length: daysInMonth }, (_, i) => i + 1);
  const DAYS_KR = ["일", "월", "화", "수", "목", "금", "토"];

  const firstDay = new Date(year, month, 1).getDay();
  const cells: (number | null)[] = [];
  for (let i = 0; i < firstDay; i++) cells.push(null);
  for (let d = 1; d <= daysInMonth; d++) cells.push(d);

  const handleConfirm = () => {
    const dateStr = `${year}-${String(month + 1).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
    onSelect(dateStr);
  };

  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <Pressable style={styles.modalBackdrop} onPress={onClose} />
      <View style={styles.modalSheet}>
        <View style={styles.modalHandle} />
        <Text style={styles.modalTitle}>완료 예정일 선택</Text>

        <View style={styles.calHeader}>
          <Pressable onPress={() => setMonth((m) => (m === 0 ? (setYear(y => y - 1), 11) : m - 1))} hitSlop={8}>
            <Feather name="chevron-left" size={20} color={C.text} />
          </Pressable>
          <Text style={styles.calMonthText}>{year}년 {month + 1}월</Text>
          <Pressable onPress={() => setMonth((m) => (m === 11 ? (setYear(y => y + 1), 0) : m + 1))} hitSlop={8}>
            <Feather name="chevron-right" size={20} color={C.text} />
          </Pressable>
        </View>

        <View style={styles.calDaysRow}>
          {DAYS_KR.map((d, i) => (
            <Text key={d} style={[styles.calDayLabel, i === 0 && { color: C.danger }, i === 6 && { color: C.info }]}>{d}</Text>
          ))}
        </View>

        <View style={styles.calGrid}>
          {cells.map((d, idx) => {
            if (!d) return <View key={`e${idx}`} style={styles.calCell} />;
            const selected = d === day;
            return (
              <Pressable key={`d${d}`} style={styles.calCell} onPress={() => setDay(d)}>
                <View style={[styles.calDayCircle, selected && styles.calDaySelected]}>
                  <Text style={[styles.calDayNum, selected && { color: "#fff" }]}>{d}</Text>
                </View>
              </Pressable>
            );
          })}
        </View>

        <Pressable style={styles.modalConfirmBtn} onPress={handleConfirm}>
          <Text style={styles.modalConfirmText}>완료 예정일 설정</Text>
        </Pressable>
      </View>
    </Modal>
  );
}

export default function ReservationDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const insets = useSafeAreaInsets();
  const qc = useQueryClient();
  const [showDatePicker, setShowDatePicker] = useState(false);

  const { data, isLoading, refetch } = useQuery({
    queryKey: ["reservationDetail", id],
    queryFn: () =>
      authFetch<ReservationDetail>(`/api/app/expert/reservations/${id}`),
  });

  const statusMutation = useMutation({
    mutationFn: (status: string) =>
      authFetch(`/api/app/expert/reservations/${id}/status`, {
        method: "PATCH",
        body: JSON.stringify({ status }),
      }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["reservationDetail", id] });
      qc.invalidateQueries({ queryKey: ["reservations"] });
      qc.invalidateQueries({ queryKey: ["expertDashboard"] });
    },
    onError: () => Alert.alert("오류", "처리에 실패했습니다."),
  });

  const stepMutation = useMutation({
    mutationFn: (repairStep: string) =>
      authFetch(`/api/app/expert/reservations/${id}/repair-step`, {
        method: "PATCH",
        body: JSON.stringify({ repairStep }),
      }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["reservationDetail", id] });
      qc.invalidateQueries({ queryKey: ["reservations"] });
    },
    onError: () => Alert.alert("오류", "단계 변경에 실패했습니다."),
  });

  const dateMutation = useMutation({
    mutationFn: (completionDate: string) =>
      authFetch(`/api/app/expert/reservations/${id}/completion-date`, {
        method: "PATCH",
        body: JSON.stringify({ completionDate }),
      }),
    onSuccess: () => {
      setShowDatePicker(false);
      qc.invalidateQueries({ queryKey: ["reservationDetail", id] });
    },
    onError: () => Alert.alert("오류", "날짜 설정에 실패했습니다."),
  });

  const handleConfirm = () => {
    Alert.alert("예약 확정", "이 예약을 확정하시겠어요?", [
      { text: "취소", style: "cancel" },
      { text: "확정", onPress: () => statusMutation.mutate("CONFIRMED") },
    ]);
  };

  const handleReject = () => {
    Alert.alert("예약 거절", "이 예약을 거절하시겠어요?", [
      { text: "취소", style: "cancel" },
      {
        text: "거절",
        style: "destructive",
        onPress: () => statusMutation.mutate("REJECTED"),
      },
    ]);
  };

  const handleNextStep = () => {
    if (!data) return;
    const curIdx = data.repairStep ? STEPS.indexOf(data.repairStep) : -1;
    if (curIdx >= STEPS.length - 1) return;
    const nextStep = STEPS[curIdx + 1];
    Alert.alert(
      "수선 단계 변경",
      `'${STEP_LABELS[nextStep]}'로 변경하시겠어요?`,
      [
        { text: "취소", style: "cancel" },
        { text: "변경", onPress: () => stepMutation.mutate(nextStep) },
      ]
    );
  };

  if (isLoading) {
    return (
      <View style={styles.loadingContainer}>
        <Header title="예약 상세" onBack={() => router.back()} />
        <ActivityIndicator style={{ flex: 1 }} color={C.primary} />
      </View>
    );
  }

  if (!data) {
    return (
      <View style={styles.loadingContainer}>
        <Header title="예약 상세" onBack={() => router.back()} />
        <View style={styles.errorBox}>
          <Text style={styles.errorText}>예약 정보를 찾을 수 없어요</Text>
        </View>
      </View>
    );
  }

  const currentStepIdx = data.repairStep ? STEPS.indexOf(data.repairStep) : -1;
  const canAdvance =
    data.status === "CONFIRMED" && currentStepIdx < STEPS.length - 1;

  return (
    <View style={styles.container}>
      <Header title="예약 상세" onBack={() => router.back()} />
      <ScrollView
        contentContainerStyle={{ padding: 16, paddingBottom: 100 }}
      >
        {/* 고객 카드 */}
        <View style={styles.card}>
          <View style={styles.cardHeader}>
            <View style={styles.avatarCircle}>
              <Text style={styles.avatarText}>
                {(data.customer?.name ?? "?").charAt(0)}
              </Text>
            </View>
            <View style={styles.cardHeaderInfo}>
              <Text style={styles.customerName}>{data.customer?.name ?? "-"}</Text>
              {data.customer?.phone && (
                <Text style={styles.customerSub}>{data.customer.phone}</Text>
              )}
            </View>
            <StatusBadge status={data.status} />
          </View>
        </View>

        {/* 서비스 정보 */}
        <View style={[styles.card, { marginTop: 12 }]}>
          <Text style={styles.cardLabel}>서비스</Text>
          <Text style={styles.cardValue}>{data.service?.title ?? "-"}</Text>
          {data.service?.category && (
            <View style={styles.categoryChip}>
              <Text style={styles.categoryChipText}>{data.service.category}</Text>
            </View>
          )}
          {data.service?.description && (
            <Text style={styles.cardDesc}>{data.service.description}</Text>
          )}
        </View>

        {/* 예약 정보 */}
        <View style={[styles.card, { marginTop: 12 }]}>
          <View style={styles.infoRow}>
            <Feather name="calendar" size={15} color={C.textSecondary} />
            <Text style={styles.infoLabel}>예약 일시</Text>
            <Text style={styles.infoValue}>{formatDateTime(data.scheduledAt)}</Text>
          </View>
          {data.totalPrice != null && (
            <View style={[styles.infoRow, { marginTop: 10 }]}>
              <Feather name="credit-card" size={15} color={C.textSecondary} />
              <Text style={styles.infoLabel}>결제 금액</Text>
              <Text style={styles.infoValue}>
                {data.totalPrice.toLocaleString()}원
              </Text>
            </View>
          )}
          {data.completionDate && (
            <View style={[styles.infoRow, { marginTop: 10 }]}>
              <Feather name="check-circle" size={15} color={C.primary} />
              <Text style={styles.infoLabel}>완료 예정일</Text>
              <Text style={[styles.infoValue, { color: C.primary }]}>
                {formatDate(data.completionDate)}
              </Text>
            </View>
          )}
          {data.notes && (
            <View style={[styles.notesBox, { marginTop: 10 }]}>
              <Text style={styles.notesText}>{data.notes}</Text>
            </View>
          )}
        </View>

        {/* 진행 단계 - CONFIRMED일 때 */}
        {data.status === "CONFIRMED" && (
          <View style={[styles.card, { marginTop: 12 }]}>
            <Text style={styles.cardLabel}>수선 진행 단계</Text>
            <View style={styles.stepsContainer}>
              {STEPS.map((step, idx) => {
                const isActive = idx <= currentStepIdx;
                const isCurrent = idx === currentStepIdx;
                return (
                  <View key={step} style={styles.stepRow}>
                    <View style={styles.stepIndicator}>
                      <View
                        style={[
                          styles.stepDot,
                          isActive && styles.stepDotActive,
                          isCurrent && styles.stepDotCurrent,
                        ]}
                      >
                        {isActive && !isCurrent && (
                          <Feather name="check" size={8} color="#fff" />
                        )}
                      </View>
                      {idx < STEPS.length - 1 && (
                        <View
                          style={[
                            styles.stepConnector,
                            isActive && { backgroundColor: C.primary },
                          ]}
                        />
                      )}
                    </View>
                    <View style={styles.stepContent}>
                      <Text
                        style={[
                          styles.stepName,
                          isCurrent && { color: C.primary, fontFamily: "Inter_700Bold" },
                          !isActive && { color: C.textTertiary },
                        ]}
                      >
                        {STEP_LABELS[step]}
                      </Text>
                      {isCurrent && (
                        <Text style={styles.stepDesc}>{STEP_DESCS[step]}</Text>
                      )}
                    </View>
                  </View>
                );
              })}
            </View>
          </View>
        )}

        {/* 액션 버튼 */}
        {data.status === "PENDING" && (
          <View style={styles.actionRow}>
            <Pressable style={styles.rejectBtn} onPress={handleReject}>
              <Text style={styles.rejectBtnText}>예약 거절</Text>
            </Pressable>
            <Pressable style={styles.confirmBtn} onPress={handleConfirm}>
              <Text style={styles.confirmBtnText}>예약 확정</Text>
            </Pressable>
          </View>
        )}

        {data.status === "CONFIRMED" && (
          <View style={styles.confirmedActions}>
            {canAdvance && (
              <Pressable style={styles.stepAdvanceBtn} onPress={handleNextStep}>
                <Text style={styles.stepAdvanceBtnText}>다음 단계로 진행</Text>
                <Feather name="arrow-right" size={16} color="#fff" />
              </Pressable>
            )}
            <Pressable
              style={styles.dateSetBtn}
              onPress={() => setShowDatePicker(true)}
            >
              <Feather name="calendar" size={16} color={C.primary} />
              <Text style={styles.dateSetBtnText}>
                {data.completionDate ? "완료 예정일 변경" : "완료 예정일 설정"}
              </Text>
            </Pressable>
          </View>
        )}
      </ScrollView>

      <DatePickerModal
        visible={showDatePicker}
        onClose={() => setShowDatePicker(false)}
        onSelect={(date) => dateMutation.mutate(date)}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: C.background },
  loadingContainer: { flex: 1, backgroundColor: C.background },
  errorBox: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
  },
  errorText: {
    fontSize: 15,
    fontFamily: "Inter_400Regular",
    color: C.textSecondary,
  },

  card: {
    backgroundColor: "#fff",
    borderRadius: 14,
    borderWidth: 1,
    borderColor: C.border,
    padding: 16,
  },
  cardHeader: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
  },
  avatarCircle: {
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: C.primaryBg,
    alignItems: "center",
    justifyContent: "center",
  },
  avatarText: {
    fontSize: 20,
    fontFamily: "Inter_700Bold",
    color: C.primary,
  },
  cardHeaderInfo: { flex: 1 },
  customerName: {
    fontSize: 17,
    fontFamily: "Inter_700Bold",
    color: C.text,
    marginBottom: 2,
  },
  customerSub: {
    fontSize: 13,
    fontFamily: "Inter_400Regular",
    color: C.textSecondary,
  },

  badge: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 8,
  },
  badgeText: {
    fontSize: 12,
    fontFamily: "Inter_600SemiBold",
  },

  cardLabel: {
    fontSize: 12,
    fontFamily: "Inter_600SemiBold",
    color: C.textSecondary,
    marginBottom: 6,
    textTransform: "uppercase",
    letterSpacing: 0.4,
  },
  cardValue: {
    fontSize: 16,
    fontFamily: "Inter_700Bold",
    color: C.text,
    marginBottom: 6,
  },
  categoryChip: {
    alignSelf: "flex-start",
    backgroundColor: C.primaryBg,
    borderRadius: 8,
    paddingHorizontal: 10,
    paddingVertical: 3,
    marginBottom: 6,
  },
  categoryChipText: {
    fontSize: 12,
    fontFamily: "Inter_500Medium",
    color: C.primary,
  },
  cardDesc: {
    fontSize: 14,
    fontFamily: "Inter_400Regular",
    color: C.textSecondary,
    lineHeight: 20,
    marginTop: 4,
  },

  infoRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  infoLabel: {
    fontSize: 14,
    fontFamily: "Inter_400Regular",
    color: C.textSecondary,
    flex: 1,
  },
  infoValue: {
    fontSize: 14,
    fontFamily: "Inter_600SemiBold",
    color: C.text,
  },
  notesBox: {
    backgroundColor: C.background,
    borderRadius: 8,
    padding: 12,
  },
  notesText: {
    fontSize: 14,
    fontFamily: "Inter_400Regular",
    color: C.text,
    lineHeight: 20,
  },

  stepsContainer: { marginTop: 8 },
  stepRow: {
    flexDirection: "row",
    gap: 12,
  },
  stepIndicator: {
    alignItems: "center",
    width: 20,
  },
  stepDot: {
    width: 20,
    height: 20,
    borderRadius: 10,
    backgroundColor: C.border,
    alignItems: "center",
    justifyContent: "center",
  },
  stepDotActive: { backgroundColor: C.primary },
  stepDotCurrent: {
    backgroundColor: "#fff",
    borderWidth: 3,
    borderColor: C.primary,
  },
  stepConnector: {
    width: 2,
    flex: 1,
    backgroundColor: C.border,
    minHeight: 24,
    marginVertical: 2,
  },
  stepContent: { flex: 1, paddingBottom: 16 },
  stepName: {
    fontSize: 14,
    fontFamily: "Inter_500Medium",
    color: C.text,
    paddingTop: 2,
  },
  stepDesc: {
    fontSize: 13,
    fontFamily: "Inter_400Regular",
    color: C.textSecondary,
    marginTop: 3,
  },

  actionRow: {
    flexDirection: "row",
    gap: 12,
    marginTop: 20,
  },
  rejectBtn: {
    flex: 1,
    height: 50,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: C.border,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "#fff",
  },
  rejectBtnText: {
    fontSize: 15,
    fontFamily: "Inter_600SemiBold",
    color: C.textSecondary,
  },
  confirmBtn: {
    flex: 1,
    height: 50,
    borderRadius: 12,
    backgroundColor: C.primary,
    alignItems: "center",
    justifyContent: "center",
  },
  confirmBtnText: {
    fontSize: 15,
    fontFamily: "Inter_600SemiBold",
    color: "#fff",
  },
  confirmedActions: {
    marginTop: 20,
    gap: 12,
  },
  stepAdvanceBtn: {
    flexDirection: "row",
    height: 50,
    borderRadius: 12,
    backgroundColor: C.primary,
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
  },
  stepAdvanceBtnText: {
    fontSize: 15,
    fontFamily: "Inter_600SemiBold",
    color: "#fff",
  },
  dateSetBtn: {
    flexDirection: "row",
    height: 50,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: C.primary,
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    backgroundColor: "#fff",
  },
  dateSetBtnText: {
    fontSize: 15,
    fontFamily: "Inter_600SemiBold",
    color: C.primary,
  },

  modalBackdrop: {
    flex: 1,
    backgroundColor: "rgba(0,0,0,0.4)",
  },
  modalSheet: {
    backgroundColor: "#fff",
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    padding: 20,
    paddingBottom: 32,
  },
  modalHandle: {
    width: 36,
    height: 4,
    borderRadius: 2,
    backgroundColor: C.border,
    alignSelf: "center",
    marginBottom: 16,
  },
  modalTitle: {
    fontSize: 17,
    fontFamily: "Inter_700Bold",
    color: C.text,
    marginBottom: 16,
  },
  calHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: 12,
  },
  calMonthText: {
    fontSize: 15,
    fontFamily: "Inter_600SemiBold",
    color: C.text,
  },
  calDaysRow: { flexDirection: "row", marginBottom: 4 },
  calDayLabel: {
    width: "14.28%",
    textAlign: "center",
    fontSize: 12,
    fontFamily: "Inter_500Medium",
    color: C.textSecondary,
    paddingVertical: 4,
  },
  calGrid: { flexDirection: "row", flexWrap: "wrap", marginBottom: 20 },
  calCell: {
    width: "14.28%",
    alignItems: "center",
    paddingVertical: 2,
  },
  calDayCircle: {
    width: 34,
    height: 34,
    borderRadius: 17,
    alignItems: "center",
    justifyContent: "center",
  },
  calDaySelected: { backgroundColor: C.primary },
  calDayNum: { fontSize: 13, fontFamily: "Inter_400Regular", color: C.text },
  modalConfirmBtn: {
    height: 50,
    borderRadius: 12,
    backgroundColor: C.primary,
    alignItems: "center",
    justifyContent: "center",
  },
  modalConfirmText: {
    fontSize: 15,
    fontFamily: "Inter_600SemiBold",
    color: "#fff",
  },
});
