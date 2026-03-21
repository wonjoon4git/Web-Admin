import React, { useState, useMemo } from "react";
import {
  View,
  Text,
  StyleSheet,
  SectionList,
  FlatList,
  Pressable,
  ActivityIndicator,
  RefreshControl,
  Alert,
  Image,
} from "react-native";
import { Feather } from "@expo/vector-icons";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { router } from "expo-router";

import Colors from "@/constants/colors";
import { authFetch } from "@/lib/api";

const C = Colors.light;

const ICON_CHEVRON_RIGHT = require("@/assets/images/icon-chevron-right.png");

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

const DAYS_KR = ["일", "월", "화", "수", "목", "금", "토"];

function toDateKey(dateStr: string): string {
  const d = new Date(dateStr);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

function formatGroupDate(key: string): string {
  const [, m, d] = key.split("-").map(Number);
  return `${m}월 ${d}일 요청`;
}

function formatScheduledAt(dateStr: string): string {
  const d = new Date(dateStr);
  const mon = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  const dow = DAYS_KR[d.getDay()];
  const hour = d.getHours();
  const min = d.getMinutes();
  const ampm = hour < 12 ? "오전" : "오후";
  const h = hour === 0 ? 12 : hour > 12 ? hour - 12 : hour;
  return `${mon}.${day}(${dow}) ${ampm} ${h}:${String(min).padStart(2, "0")}`;
}

function formatInProgressDate(dateStr: string): string {
  const d = new Date(dateStr);
  const mon = d.getMonth() + 1;
  const day = d.getDate();
  const hour = d.getHours();
  const min = d.getMinutes();
  const ampm = hour < 12 ? "오전" : "오후";
  const h = hour === 0 ? 12 : hour > 12 ? hour - 12 : hour;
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
            <View style={[styles.stepLine, i < idx && { backgroundColor: C.primary }]} />
          )}
        </React.Fragment>
      ))}
    </View>
  );
}

function PendingCard({ item }: { item: Reservation }) {
  const name = item.customer?.name ?? "-";
  const serviceTitle = item.service?.title ?? "-";

  return (
    <Pressable
      style={styles.pendingCard}
      onPress={() => router.push(`/reservation/${item.id}` as any)}
    >
      {/* 이름 + 아바타 + 화살표 */}
      <View style={styles.pendingCardTop}>
        <View style={styles.avatarCircle}>
          <Text style={styles.avatarText}>{getInitial(name)}</Text>
        </View>
        <Text style={styles.pendingCardName}>{name}</Text>
        <Image source={ICON_CHEVRON_RIGHT} style={styles.iconChevron} resizeMode="contain" />
      </View>

      {/* 희망 예약일 */}
      <View style={styles.pendingCardRow}>
        <Text style={styles.pendingCardLabel}>희망 예약일</Text>
        <Text style={styles.pendingCardValue}>{formatScheduledAt(item.scheduledAt)}</Text>
      </View>

      {/* 서비스 + 가격 */}
      <View style={styles.pendingCardRow}>
        <Text style={styles.pendingCardService} numberOfLines={1}>
          {serviceTitle}
        </Text>
        {item.totalPrice != null && (
          <Text style={styles.pendingCardPrice}>
            {item.totalPrice.toLocaleString()}원
          </Text>
        )}
      </View>
    </Pressable>
  );
}

function InProgressCard({ item }: { item: Reservation }) {
  const name = item.customer?.name ?? "-";
  return (
    <Pressable
      style={styles.inProgressCard}
      onPress={() => router.push(`/reservation/${item.id}` as any)}
    >
      <View style={styles.inProgressTop}>
        <View style={styles.avatarCircle}>
          <Text style={styles.avatarText}>{getInitial(name)}</Text>
        </View>
        <View style={styles.inProgressInfo}>
          <Text style={styles.inProgressName}>{name}</Text>
          <Text style={styles.inProgressService} numberOfLines={1}>
            {item.service?.title ?? "-"}
          </Text>
          <Text style={styles.inProgressDate}>
            {formatInProgressDate(item.scheduledAt)}
          </Text>
        </View>
        <View style={[styles.statusBadge, item.repairStep === "DONE" && styles.statusDone]}>
          <Text style={[styles.statusBadgeText, item.repairStep === "DONE" && { color: C.primary }]}>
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

  const pendingCount = pendingList?.length ?? 0;

  const pendingSections = useMemo(() => {
    if (!pendingList || pendingList.length === 0) return [];
    const groups: Record<string, Reservation[]> = {};
    for (const r of pendingList) {
      const key = toDateKey(r.scheduledAt);
      if (!groups[key]) groups[key] = [];
      groups[key].push(r);
    }
    return Object.entries(groups)
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([key, data]) => ({ title: formatGroupDate(key), data }));
  }, [pendingList]);

  const isLoading = tab === "pending" ? pendingLoading : inProgressLoading;
  const isRefetching = tab === "pending" ? pendingRefetching : inProgressRefetching;
  const refetch = tab === "pending" ? refetchPending : refetchInProgress;

  return (
    <View style={[styles.container, { paddingTop: insets.top }]}>
      {/* 헤더 */}
      <View style={styles.header}>
        <Text style={styles.headerTitle}>예약 관리</Text>
      </View>

      {/* 탭바 */}
      <View style={styles.tabBar}>
        <Pressable
          style={[styles.tabItem, tab === "pending" && styles.tabItemActive]}
          onPress={() => setTab("pending")}
        >
          <Text style={[styles.tabText, tab === "pending" && styles.tabTextActive]}>
            예약 확정 대기
          </Text>
          {pendingCount > 0 && (
            <View style={styles.tabBadge}>
              <Text style={styles.tabBadgeText}>{pendingCount}</Text>
            </View>
          )}
        </Pressable>
        <Pressable
          style={[styles.tabItem, tab === "inprogress" && styles.tabItemActive]}
          onPress={() => setTab("inprogress")}
        >
          <Text style={[styles.tabText, tab === "inprogress" && styles.tabTextActive]}>
            진행 중인 수선
          </Text>
        </Pressable>
      </View>

      {/* 컨텐츠 */}
      {isLoading ? (
        <ActivityIndicator style={{ marginTop: 40 }} color={C.primary} />
      ) : tab === "pending" ? (
        pendingSections.length === 0 ? (
          <View style={styles.emptyBox}>
            <Feather name="inbox" size={40} color={C.textTertiary} />
            <Text style={styles.emptyText}>대기 중인 예약이 없어요</Text>
          </View>
        ) : (
          <SectionList
            sections={pendingSections}
            keyExtractor={(item) => String(item.id)}
            contentContainerStyle={{ paddingHorizontal: 20, paddingBottom: 100 }}
            refreshControl={
              <RefreshControl refreshing={pendingRefetching} onRefresh={refetchPending} />
            }
            ListHeaderComponent={
              <Text style={styles.sectionPageTitle}>
                {pendingCount}건의 예약을 확정해주세요
              </Text>
            }
            renderSectionHeader={({ section }) => (
              <Text style={styles.dateGroupLabel}>{section.title}</Text>
            )}
            renderItem={({ item }) => <PendingCard item={item} />}
            SectionSeparatorComponent={() => <View style={{ height: 4 }} />}
            ItemSeparatorComponent={() => <View style={{ height: 12 }} />}
            stickySectionHeadersEnabled={false}
          />
        )
      ) : (
        <FlatList
          data={inProgressList}
          keyExtractor={(item) => String(item.id)}
          contentContainerStyle={{ padding: 16, gap: 12, paddingBottom: 100 }}
          refreshControl={
            <RefreshControl refreshing={inProgressRefetching} onRefresh={refetchInProgress} />
          }
          ListEmptyComponent={
            <View style={styles.emptyBox}>
              <Feather name="inbox" size={40} color={C.textTertiary} />
              <Text style={styles.emptyText}>진행 중인 수선이 없어요</Text>
            </View>
          }
          renderItem={({ item }) => <InProgressCard item={item} />}
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: "#fff" },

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
    paddingVertical: 13,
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

  sectionPageTitle: {
    fontSize: 20,
    fontFamily: "Inter_700Bold",
    color: C.text,
    marginTop: 20,
    marginBottom: 8,
    letterSpacing: -0.3,
  },
  dateGroupLabel: {
    fontSize: 16,
    fontFamily: "Inter_600SemiBold",
    color: C.primary,
    marginTop: 16,
    marginBottom: 10,
  },

  pendingCard: {
    backgroundColor: "#fff",
    borderRadius: 16,
    borderWidth: 1,
    borderColor: "#D3D4D6",
    padding: 20,
    gap: 12,
  },
  pendingCardTop: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  avatarCircle: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: C.primaryBg,
    alignItems: "center",
    justifyContent: "center",
  },
  avatarText: {
    fontSize: 16,
    fontFamily: "Inter_700Bold",
    color: C.primary,
  },
  pendingCardName: {
    flex: 1,
    fontSize: 18,
    fontFamily: "Inter_600SemiBold",
    color: "#3D3E41",
  },
  iconChevron: { width: 16, height: 16, opacity: 0.4 },
  pendingCardRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  pendingCardLabel: {
    fontSize: 14,
    fontFamily: "Inter_400Regular",
    color: C.textSecondary,
  },
  pendingCardValue: {
    fontSize: 14,
    fontFamily: "Inter_500Medium",
    color: C.text,
  },
  pendingCardService: {
    flex: 1,
    fontSize: 14,
    fontFamily: "Inter_400Regular",
    color: C.textSecondary,
    marginRight: 8,
  },
  pendingCardPrice: {
    fontSize: 14,
    fontFamily: "Inter_600SemiBold",
    color: C.text,
  },

  inProgressCard: {
    backgroundColor: "#fff",
    borderRadius: 14,
    borderWidth: 1,
    borderColor: C.border,
    overflow: "hidden",
  },
  inProgressTop: {
    flexDirection: "row",
    alignItems: "center",
    padding: 14,
    gap: 12,
  },
  inProgressInfo: { flex: 1 },
  inProgressName: {
    fontSize: 15,
    fontFamily: "Inter_600SemiBold",
    color: C.text,
    marginBottom: 2,
  },
  inProgressService: {
    fontSize: 13,
    fontFamily: "Inter_400Regular",
    color: C.textSecondary,
    marginBottom: 2,
  },
  inProgressDate: {
    fontSize: 12,
    fontFamily: "Inter_400Regular",
    color: C.textTertiary,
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
