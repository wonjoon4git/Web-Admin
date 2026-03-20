import React, { useState } from "react";
import {
  View,
  Text,
  StyleSheet,
  FlatList,
  Pressable,
  ActivityIndicator,
  RefreshControl,
  Alert,
} from "react-native";
import { Feather } from "@expo/vector-icons";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { router } from "expo-router";

import Colors from "@/constants/colors";
import { authFetch } from "@/lib/api";

const C = Colors.light;

type RepairStep =
  | "VISIT_BEFORE"
  | "PICKUP_DONE"
  | "REPAIRING"
  | "RETURN_WAIT"
  | "DONE";

interface Reservation {
  id: number;
  status: string;
  scheduledAt: string;
  totalPrice: number | null;
  repairStep: RepairStep | null;
  completionDate: string | null;
  customer: { id: number; name: string; phone: string | null } | null;
  service: { id: number; title: string; category: string } | null;
  shop: { id: number; name: string } | null;
}

const STEP_LABELS: Record<RepairStep, string> = {
  VISIT_BEFORE: "방문 전",
  PICKUP_DONE: "수거 완료",
  REPAIRING: "수리 중",
  RETURN_WAIT: "수거 대기",
  DONE: "수선 완료",
};

const STEPS: RepairStep[] = [
  "VISIT_BEFORE",
  "PICKUP_DONE",
  "REPAIRING",
  "RETURN_WAIT",
  "DONE",
];

function formatDate(dateStr: string): string {
  const d = new Date(dateStr);
  const mon = d.getMonth() + 1;
  const day = d.getDate();
  const hour = d.getHours();
  const min = d.getMinutes();
  const ampm = hour < 12 ? "오전" : "오후";
  const h = hour > 12 ? hour - 12 : hour;
  return `${mon}월 ${day}일 ${ampm} ${h}:${String(min).padStart(2, "0")}`;
}

function getInitial(name: string): string {
  return name ? name.charAt(0) : "?";
}

function StepProgress({ step }: { step: RepairStep | null }) {
  const idx = step ? STEPS.indexOf(step) : -1;
  return (
    <View style={styles.stepRow}>
      {STEPS.map((s, i) => (
        <React.Fragment key={s}>
          <View style={styles.stepItem}>
            <View
              style={[
                styles.stepDot,
                i <= idx && styles.stepDotActive,
                i === idx && styles.stepDotCurrent,
              ]}
            />
            <Text
              style={[
                styles.stepLabel,
                i === idx && { color: C.primary, fontFamily: "Inter_600SemiBold" },
              ]}
            >
              {STEP_LABELS[s]}
            </Text>
          </View>
          {i < STEPS.length - 1 && (
            <View
              style={[
                styles.stepLine,
                i < idx && { backgroundColor: C.primary },
              ]}
            />
          )}
        </React.Fragment>
      ))}
    </View>
  );
}

function PendingCard({
  item,
  onConfirm,
  onReject,
}: {
  item: Reservation;
  onConfirm: () => void;
  onReject: () => void;
}) {
  return (
    <Pressable
      style={styles.card}
      onPress={() => router.push(`/reservation/${item.id}` as any)}
    >
      <View style={styles.cardTop}>
        <View style={styles.avatarCircle}>
          <Text style={styles.avatarText}>
            {getInitial(item.customer?.name ?? "?")}
          </Text>
        </View>
        <View style={styles.cardInfo}>
          <Text style={styles.cardName}>{item.customer?.name ?? "-"}</Text>
          <Text style={styles.cardService}>{item.service?.title ?? "-"}</Text>
          <Text style={styles.cardDate}>{formatDate(item.scheduledAt)}</Text>
        </View>
        {item.totalPrice != null && (
          <Text style={styles.cardPrice}>
            {item.totalPrice.toLocaleString()}원
          </Text>
        )}
      </View>
      <View style={styles.cardActions}>
        <Pressable style={styles.rejectBtn} onPress={onReject}>
          <Text style={styles.rejectBtnText}>거절</Text>
        </Pressable>
        <Pressable style={styles.confirmBtn} onPress={onConfirm}>
          <Text style={styles.confirmBtnText}>확정</Text>
        </Pressable>
      </View>
    </Pressable>
  );
}

function InProgressCard({ item }: { item: Reservation }) {
  return (
    <Pressable
      style={styles.card}
      onPress={() => router.push(`/reservation/${item.id}` as any)}
    >
      <View style={styles.cardTop}>
        <View style={styles.avatarCircle}>
          <Text style={styles.avatarText}>
            {getInitial(item.customer?.name ?? "?")}
          </Text>
        </View>
        <View style={styles.cardInfo}>
          <Text style={styles.cardName}>{item.customer?.name ?? "-"}</Text>
          <Text style={styles.cardService}>{item.service?.title ?? "-"}</Text>
          <Text style={styles.cardDate}>{formatDate(item.scheduledAt)}</Text>
        </View>
        <View
          style={[
            styles.statusBadge,
            item.repairStep === "DONE" && styles.statusDone,
          ]}
        >
          <Text
            style={[
              styles.statusBadgeText,
              item.repairStep === "DONE" && { color: C.primary },
            ]}
          >
            {item.repairStep ? STEP_LABELS[item.repairStep] : "진행 중"}
          </Text>
        </View>
      </View>
      <StepProgress step={item.repairStep} />
    </Pressable>
  );
}

export default function ReservationsScreen() {
  const insets = useSafeAreaInsets();
  const qc = useQueryClient();
  const [tab, setTab] = useState<"pending" | "inprogress">("pending");

  const {
    data: pendingList,
    isLoading: pendingLoading,
    refetch: refetchPending,
    isRefetching: pendingRefetching,
  } = useQuery({
    queryKey: ["reservations", "PENDING"],
    queryFn: () =>
      authFetch<Reservation[]>("/api/app/expert/reservations?status=PENDING"),
  });

  const {
    data: inProgressList,
    isLoading: inProgressLoading,
    refetch: refetchInProgress,
    isRefetching: inProgressRefetching,
  } = useQuery({
    queryKey: ["reservations", "CONFIRMED"],
    queryFn: () =>
      authFetch<Reservation[]>("/api/app/expert/reservations?status=CONFIRMED"),
  });

  const statusMutation = useMutation({
    mutationFn: ({ id, status }: { id: number; status: string }) =>
      authFetch(`/api/app/expert/reservations/${id}/status`, {
        method: "PATCH",
        body: JSON.stringify({ status }),
      }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["reservations"] });
      qc.invalidateQueries({ queryKey: ["expertDashboard"] });
    },
    onError: () => Alert.alert("오류", "처리에 실패했습니다."),
  });

  const handleConfirm = (id: number) => {
    Alert.alert("예약 확정", "이 예약을 확정하시겠어요?", [
      { text: "취소", style: "cancel" },
      {
        text: "확정",
        onPress: () => statusMutation.mutate({ id, status: "CONFIRMED" }),
      },
    ]);
  };

  const handleReject = (id: number) => {
    Alert.alert("예약 거절", "이 예약을 거절하시겠어요?", [
      { text: "취소", style: "cancel" },
      {
        text: "거절",
        style: "destructive",
        onPress: () => statusMutation.mutate({ id, status: "REJECTED" }),
      },
    ]);
  };

  const isLoading = tab === "pending" ? pendingLoading : inProgressLoading;
  const isRefetching =
    tab === "pending" ? pendingRefetching : inProgressRefetching;
  const refetch = tab === "pending" ? refetchPending : refetchInProgress;

  return (
    <View style={[styles.container, { paddingTop: insets.top }]}>
      <View style={styles.header}>
        <Text style={styles.headerTitle}>예약 관리</Text>
      </View>

      <View style={styles.tabBar}>
        <Pressable
          style={[styles.tabItem, tab === "pending" && styles.tabItemActive]}
          onPress={() => setTab("pending")}
        >
          <Text
            style={[styles.tabText, tab === "pending" && styles.tabTextActive]}
          >
            예약 확정 대기
          </Text>
          {(pendingList?.length ?? 0) > 0 && (
            <View style={styles.tabBadge}>
              <Text style={styles.tabBadgeText}>{pendingList?.length}</Text>
            </View>
          )}
        </Pressable>
        <Pressable
          style={[
            styles.tabItem,
            tab === "inprogress" && styles.tabItemActive,
          ]}
          onPress={() => setTab("inprogress")}
        >
          <Text
            style={[
              styles.tabText,
              tab === "inprogress" && styles.tabTextActive,
            ]}
          >
            진행 중인 수선
          </Text>
        </Pressable>
      </View>

      {isLoading ? (
        <ActivityIndicator style={{ marginTop: 40 }} color={C.primary} />
      ) : (
        <FlatList
          data={tab === "pending" ? pendingList : inProgressList}
          keyExtractor={(item) => String(item.id)}
          contentContainerStyle={{ padding: 16, gap: 12, paddingBottom: 100 }}
          refreshControl={
            <RefreshControl refreshing={isRefetching} onRefresh={refetch} />
          }
          ListEmptyComponent={
            <View style={styles.emptyBox}>
              <Feather name="inbox" size={40} color={C.textTertiary} />
              <Text style={styles.emptyText}>
                {tab === "pending"
                  ? "대기 중인 예약이 없어요"
                  : "진행 중인 수선이 없어요"}
              </Text>
            </View>
          }
          renderItem={({ item }) =>
            tab === "pending" ? (
              <PendingCard
                item={item}
                onConfirm={() => handleConfirm(item.id)}
                onReject={() => handleReject(item.id)}
              />
            ) : (
              <InProgressCard item={item} />
            )
          }
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: C.background },
  header: {
    backgroundColor: "#fff",
    paddingHorizontal: 20,
    paddingVertical: 14,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: C.border,
  },
  headerTitle: {
    fontSize: 20,
    fontFamily: "Inter_700Bold",
    color: C.text,
  },
  tabBar: {
    flexDirection: "row",
    backgroundColor: "#fff",
    borderBottomWidth: 1,
    borderBottomColor: C.border,
  },
  tabItem: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
    paddingVertical: 12,
    borderBottomWidth: 2,
    borderBottomColor: "transparent",
  },
  tabItemActive: { borderBottomColor: C.primary },
  tabText: {
    fontSize: 14,
    fontFamily: "Inter_500Medium",
    color: C.textSecondary,
  },
  tabTextActive: { color: C.primary, fontFamily: "Inter_600SemiBold" },
  tabBadge: {
    backgroundColor: C.danger,
    borderRadius: 9,
    minWidth: 18,
    height: 18,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 5,
  },
  tabBadgeText: {
    color: "#fff",
    fontSize: 11,
    fontFamily: "Inter_700Bold",
  },
  card: {
    backgroundColor: "#fff",
    borderRadius: 14,
    borderWidth: 1,
    borderColor: C.border,
    overflow: "hidden",
  },
  cardTop: {
    flexDirection: "row",
    alignItems: "center",
    padding: 14,
    gap: 12,
  },
  avatarCircle: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: C.primaryBg,
    alignItems: "center",
    justifyContent: "center",
  },
  avatarText: {
    fontSize: 18,
    fontFamily: "Inter_700Bold",
    color: C.primary,
  },
  cardInfo: { flex: 1 },
  cardName: {
    fontSize: 15,
    fontFamily: "Inter_600SemiBold",
    color: C.text,
    marginBottom: 2,
  },
  cardService: {
    fontSize: 13,
    fontFamily: "Inter_400Regular",
    color: C.textSecondary,
    marginBottom: 2,
  },
  cardDate: {
    fontSize: 12,
    fontFamily: "Inter_400Regular",
    color: C.textTertiary,
  },
  cardPrice: {
    fontSize: 15,
    fontFamily: "Inter_700Bold",
    color: C.text,
  },
  cardActions: {
    flexDirection: "row",
    borderTopWidth: 1,
    borderTopColor: C.borderLight,
  },
  rejectBtn: {
    flex: 1,
    paddingVertical: 12,
    alignItems: "center",
    borderRightWidth: 1,
    borderRightColor: C.borderLight,
  },
  rejectBtnText: {
    fontSize: 14,
    fontFamily: "Inter_500Medium",
    color: C.textSecondary,
  },
  confirmBtn: {
    flex: 1,
    paddingVertical: 12,
    alignItems: "center",
  },
  confirmBtnText: {
    fontSize: 14,
    fontFamily: "Inter_600SemiBold",
    color: C.primary,
  },
  statusBadge: {
    backgroundColor: C.surfaceSecondary,
    borderRadius: 8,
    paddingHorizontal: 10,
    paddingVertical: 4,
  },
  statusDone: { backgroundColor: C.primaryBg },
  statusBadgeText: {
    fontSize: 12,
    fontFamily: "Inter_500Medium",
    color: C.textSecondary,
  },
  stepRow: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 14,
    paddingBottom: 14,
  },
  stepItem: { alignItems: "center", gap: 4 },
  stepDot: {
    width: 10,
    height: 10,
    borderRadius: 5,
    backgroundColor: C.border,
  },
  stepDotActive: { backgroundColor: C.primary },
  stepDotCurrent: {
    width: 12,
    height: 12,
    borderRadius: 6,
    borderWidth: 2,
    borderColor: C.primary,
    backgroundColor: "#fff",
  },
  stepLabel: {
    fontSize: 10,
    fontFamily: "Inter_400Regular",
    color: C.textTertiary,
    textAlign: "center",
    width: 48,
  },
  stepLine: {
    flex: 1,
    height: 2,
    backgroundColor: C.border,
    marginBottom: 14,
  },
  emptyBox: {
    alignItems: "center",
    justifyContent: "center",
    paddingTop: 80,
    gap: 12,
  },
  emptyText: {
    fontSize: 15,
    fontFamily: "Inter_400Regular",
    color: C.textSecondary,
  },
});
