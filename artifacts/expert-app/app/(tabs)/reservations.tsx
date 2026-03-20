import React, { useState } from "react";
import {
  View, Text, StyleSheet, SectionList, Pressable,
  ActivityIndicator, RefreshControl, Platform,
} from "react-native";
import { Feather } from "@expo/vector-icons";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { router } from "expo-router";

import Colors from "@/constants/colors";
import { authFetch } from "@/lib/api";

const GREEN = Colors.light.primary;

const STATUS_TABS = [
  { key: "PENDING", label: "예약 확정 대기" },
  { key: "CONFIRMED", label: "진행 중" },
];

const STATUS_LABELS: Record<string, string> = {
  PENDING: "확정 대기",
  CONFIRMED: "진행 중",
  COMPLETED: "완료",
  CANCELLED: "취소",
};

const STATUS_COLORS: Record<string, string> = {
  PENDING: "#F59E0B",
  CONFIRMED: GREEN,
  COMPLETED: "#10B981",
  CANCELLED: "#EF4444",
};

const STATUS_BG: Record<string, string> = {
  PENDING: "#FEF3C7",
  CONFIRMED: "#ECFDF5",
  COMPLETED: "#D1FAE5",
  CANCELLED: "#FEE2E2",
};

interface Reservation {
  id: number;
  customerName: string | null;
  serviceTitle: string;
  status: string;
  scheduledAt: string | null;
  totalPrice: number | null;
  repairStep: string | null;
  completionDate: string | null;
  createdAt: string;
}

function formatDate(str: string | null): string {
  if (!str) return "-";
  const d = new Date(str);
  return `${d.getMonth() + 1}/${d.getDate()} ${d.getHours().toString().padStart(2, "0")}:${d.getMinutes().toString().padStart(2, "0")}`;
}

function formatPrice(n: number | null): string {
  if (!n) return "-";
  return `${n.toLocaleString()}원`;
}

function ReservationCard({ item, onConfirm, onReject, isActing }: {
  item: Reservation;
  onConfirm?: () => void;
  onReject?: () => void;
  isActing?: boolean;
}) {
  return (
    <Pressable style={styles.card} onPress={() => router.push(`/reservation/${item.id}` as any)}>
      <View style={styles.cardHeader}>
        <Text style={styles.cardName}>{item.customerName ?? "손님"}</Text>
        <View style={[styles.badge, { backgroundColor: STATUS_BG[item.status] }]}>
          <Text style={[styles.badgeText, { color: STATUS_COLORS[item.status] }]}>
            {STATUS_LABELS[item.status] ?? item.status}
          </Text>
        </View>
      </View>
      <Text style={styles.cardService}>{item.serviceTitle}</Text>
      <View style={styles.cardMeta}>
        <Feather name="calendar" size={13} color={Colors.light.textSecondary} />
        <Text style={styles.cardMetaText}>{formatDate(item.scheduledAt)}</Text>
        {item.totalPrice != null && (
          <>
            <Text style={styles.metaDot}>·</Text>
            <Feather name="dollar-sign" size={13} color={Colors.light.textSecondary} />
            <Text style={styles.cardMetaText}>{formatPrice(item.totalPrice)}</Text>
          </>
        )}
      </View>
      {item.repairStep && (
        <View style={styles.stepRow}>
          <Feather name="activity" size={12} color={GREEN} />
          <Text style={styles.stepText}>{item.repairStep}</Text>
        </View>
      )}
      {item.status === "PENDING" && onConfirm && onReject && (
        <View style={styles.actions}>
          <Pressable
            style={[styles.btn, styles.btnReject]}
            onPress={onReject}
            disabled={isActing}
          >
            <Text style={styles.btnRejectText}>거절</Text>
          </Pressable>
          <Pressable
            style={[styles.btn, styles.btnConfirm]}
            onPress={onConfirm}
            disabled={isActing}
          >
            {isActing ? <ActivityIndicator size="small" color="#fff" /> : <Text style={styles.btnConfirmText}>확정</Text>}
          </Pressable>
        </View>
      )}
    </Pressable>
  );
}

export default function ReservationsScreen() {
  const insets = useSafeAreaInsets();
  const webTopInset = Platform.OS === "web" ? 67 : 0;
  const qc = useQueryClient();
  const [tab, setTab] = useState<"PENDING" | "CONFIRMED">("PENDING");
  const [actingId, setActingId] = useState<number | null>(null);

  const { data, isLoading, refetch, isRefetching } = useQuery<{ reservations: Reservation[] }>({
    queryKey: ["expertReservations", tab],
    queryFn: () => authFetch(`/api/app/expert/reservations?status=${tab}`),
  });

  const statusMutation = useMutation({
    mutationFn: ({ id, status }: { id: number; status: string }) =>
      authFetch(`/api/app/expert/reservations/${id}/status`, {
        method: "PATCH",
        body: JSON.stringify({ status }),
      }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["expertReservations"] });
      qc.invalidateQueries({ queryKey: ["expertDashboard"] });
      setActingId(null);
    },
    onError: () => setActingId(null),
  });

  const reservations = data?.reservations ?? [];

  return (
    <View style={[styles.container, { paddingTop: insets.top + webTopInset }]}>
      <View style={styles.header}>
        <Pressable style={styles.backBtn} onPress={() => router.back()}>
          <Feather name="arrow-left" size={22} color={Colors.light.text} />
        </Pressable>
        <Text style={styles.headerTitle}>예약 관리</Text>
        <View style={{ width: 32 }} />
      </View>

      <View style={styles.tabRow}>
        {STATUS_TABS.map(t => (
          <Pressable
            key={t.key}
            style={[styles.tabBtn, tab === t.key && styles.tabBtnActive]}
            onPress={() => setTab(t.key as "PENDING" | "CONFIRMED")}
          >
            <Text style={[styles.tabText, tab === t.key && styles.tabTextActive]}>{t.label}</Text>
          </Pressable>
        ))}
      </View>

      {isLoading ? (
        <ActivityIndicator style={{ margin: 40 }} color={GREEN} />
      ) : reservations.length === 0 ? (
        <View style={styles.empty}>
          <Feather name="inbox" size={48} color="#D1D5DB" />
          <Text style={styles.emptyText}>
            {tab === "PENDING" ? "확정 대기 중인 예약이 없습니다" : "진행 중인 수선이 없습니다"}
          </Text>
        </View>
      ) : (
        <SectionList
          sections={[{ data: reservations }]}
          keyExtractor={item => String(item.id)}
          contentContainerStyle={{ padding: 16, paddingBottom: 80 }}
          refreshControl={<RefreshControl refreshing={isRefetching} onRefresh={refetch} />}
          renderItem={({ item }) => (
            <ReservationCard
              item={item}
              onConfirm={tab === "PENDING" ? () => {
                setActingId(item.id);
                statusMutation.mutate({ id: item.id, status: "CONFIRMED" });
              } : undefined}
              onReject={tab === "PENDING" ? () => {
                setActingId(item.id);
                statusMutation.mutate({ id: item.id, status: "CANCELLED" });
              } : undefined}
              isActing={actingId === item.id && statusMutation.isPending}
            />
          )}
          renderSectionHeader={() => null}
          stickySectionHeadersEnabled={false}
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: "#fff" },
  header: {
    flexDirection: "row", alignItems: "center", justifyContent: "space-between",
    paddingHorizontal: 16, paddingVertical: 12,
  },
  backBtn: { width: 32, height: 32, alignItems: "center", justifyContent: "center" },
  headerTitle: { fontSize: 17, fontFamily: "Inter_700Bold", color: Colors.light.text },
  tabRow: {
    flexDirection: "row", borderBottomWidth: 1, borderBottomColor: "#F3F4F6",
  },
  tabBtn: {
    flex: 1, paddingVertical: 12, alignItems: "center",
    borderBottomWidth: 2, borderBottomColor: "transparent",
  },
  tabBtnActive: { borderBottomColor: GREEN },
  tabText: { fontSize: 14, fontFamily: "Inter_400Regular", color: Colors.light.textSecondary },
  tabTextActive: { color: GREEN, fontFamily: "Inter_600SemiBold" },
  card: {
    backgroundColor: "#fff", borderRadius: 12, borderWidth: 1, borderColor: "#E5E7EB",
    padding: 16, marginBottom: 12,
  },
  cardHeader: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", marginBottom: 6 },
  cardName: { fontSize: 15, fontFamily: "Inter_700Bold", color: Colors.light.text },
  badge: { paddingHorizontal: 8, paddingVertical: 3, borderRadius: 6 },
  badgeText: { fontSize: 12, fontFamily: "Inter_600SemiBold" },
  cardService: { fontSize: 14, fontFamily: "Inter_400Regular", color: Colors.light.text, marginBottom: 8 },
  cardMeta: { flexDirection: "row", alignItems: "center", gap: 4, marginBottom: 6 },
  cardMetaText: { fontSize: 13, color: Colors.light.textSecondary, fontFamily: "Inter_400Regular" },
  metaDot: { color: Colors.light.textSecondary, marginHorizontal: 2 },
  stepRow: { flexDirection: "row", alignItems: "center", gap: 4, marginBottom: 8 },
  stepText: { fontSize: 12, color: GREEN, fontFamily: "Inter_500Medium" },
  actions: { flexDirection: "row", gap: 8, marginTop: 12 },
  btn: { flex: 1, paddingVertical: 10, borderRadius: 8, alignItems: "center", justifyContent: "center" },
  btnReject: { backgroundColor: "#F3F4F6" },
  btnRejectText: { fontSize: 14, fontFamily: "Inter_600SemiBold", color: Colors.light.textSecondary },
  btnConfirm: { backgroundColor: GREEN },
  btnConfirmText: { fontSize: 14, fontFamily: "Inter_600SemiBold", color: "#fff" },
  empty: { flex: 1, alignItems: "center", justifyContent: "center", gap: 12, paddingBottom: 80 },
  emptyText: { fontSize: 15, color: Colors.light.textSecondary, fontFamily: "Inter_400Regular" },
});
