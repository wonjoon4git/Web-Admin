import React, { useMemo } from "react";
import {
  View,
  Text,
  StyleSheet,
  SectionList,
  Pressable,
  ActivityIndicator,
  RefreshControl,
  Image,
  Platform,
} from "react-native";
import { Feather } from "@expo/vector-icons";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useQuery } from "@tanstack/react-query";
import { router } from "expo-router";

import Colors from "@/constants/colors";
import { authFetch } from "@/lib/api";

const C = Colors.light;

const ICON_CHEVRON_LEFT = require("@/assets/images/icon-chevron-left.png");
const ICON_CHEVRON_RIGHT = require("@/assets/images/icon-chevron-right.png");

interface Reservation {
  id: number;
  status: string;
  scheduledAt: string;
  totalPrice: number | null;
  customer: { id: number; name: string; phone: string | null } | null;
  service: { id: number; title: string; category: string } | null;
}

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

function getInitial(name: string): string {
  return name ? name.charAt(0) : "?";
}

function PendingCard({ item }: { item: Reservation }) {
  const name = item.customer?.name ?? "-";
  const serviceTitle = item.service?.title ?? "-";

  return (
    <Pressable
      style={styles.card}
      onPress={() => router.push(`/reservation/${item.id}` as any)}
    >
      {/* 이름 + 아바타 + 화살표 */}
      <View style={styles.cardTop}>
        <View style={styles.avatarCircle}>
          <Text style={styles.avatarText}>{getInitial(name)}</Text>
        </View>
        <Text style={styles.cardName}>{name}</Text>
        <Image
          source={ICON_CHEVRON_RIGHT}
          style={styles.iconChevron}
          resizeMode="contain"
        />
      </View>

      {/* 희망 예약일 */}
      <View style={styles.cardRow}>
        <Text style={styles.cardLabel}>희망 예약일</Text>
        <Text style={styles.cardValue}>{formatScheduledAt(item.scheduledAt)}</Text>
      </View>

      {/* 서비스 + 가격 */}
      <View style={styles.cardRow}>
        <Text style={styles.cardService} numberOfLines={1}>
          {serviceTitle}
        </Text>
        {item.totalPrice != null && (
          <Text style={styles.cardPrice}>
            {item.totalPrice.toLocaleString()}원
          </Text>
        )}
      </View>
    </Pressable>
  );
}

export default function ReservationsScreen() {
  const insets = useSafeAreaInsets();
  const webTopInset = Platform.OS === "web" ? 67 : 0;

  const { data: list, isLoading, refetch, isRefetching } = useQuery({
    queryKey: ["reservations", "PENDING"],
    queryFn: () =>
      authFetch<Reservation[]>("/api/app/expert/reservations?status=PENDING"),
  });

  const count = list?.length ?? 0;

  const sections = useMemo(() => {
    if (!list || list.length === 0) return [];
    const groups: Record<string, Reservation[]> = {};
    for (const r of list) {
      const key = toDateKey(r.scheduledAt);
      if (!groups[key]) groups[key] = [];
      groups[key].push(r);
    }
    return Object.entries(groups)
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([key, data]) => ({ title: formatGroupDate(key), data }));
  }, [list]);

  return (
    <View style={[styles.container, { paddingTop: insets.top + webTopInset }]}>
      {/* 헤더 */}
      <View style={styles.header}>
        <Pressable onPress={() => router.back()} hitSlop={12} style={styles.backBtn}>
          <Image
            source={ICON_CHEVRON_LEFT}
            style={styles.iconBack}
            resizeMode="contain"
          />
        </Pressable>
        <Text style={styles.headerTitle}>예약 확정 대기</Text>
        <View style={styles.backBtn} />
      </View>

      {/* 본문 */}
      {isLoading ? (
        <ActivityIndicator style={{ marginTop: 40 }} color={C.primary} />
      ) : sections.length === 0 ? (
        <View style={styles.emptyBox}>
          <Feather name="inbox" size={40} color={C.textTertiary} />
          <Text style={styles.emptyText}>대기 중인 예약이 없어요</Text>
        </View>
      ) : (
        <SectionList
          sections={sections}
          keyExtractor={(item) => String(item.id)}
          contentContainerStyle={{ paddingHorizontal: 20, paddingBottom: 100 }}
          refreshControl={
            <RefreshControl refreshing={isRefetching} onRefresh={refetch} />
          }
          ListHeaderComponent={
            <Text style={styles.pageTitle}>
              {count}건의 예약을 확정해주세요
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
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: "#fff" },

  header: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 16,
    paddingVertical: 14,
    backgroundColor: "#fff",
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: C.border,
  },
  backBtn: { width: 36, alignItems: "flex-start" },
  iconBack: { width: 20, height: 20 },
  headerTitle: {
    fontSize: 16,
    fontFamily: "Inter_600SemiBold",
    color: C.text,
    textAlign: "center",
  },

  pageTitle: {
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

  card: {
    backgroundColor: "#fff",
    borderRadius: 16,
    borderWidth: 1,
    borderColor: "#D3D4D6",
    padding: 20,
    gap: 12,
  },
  cardTop: {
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
  cardName: {
    flex: 1,
    fontSize: 18,
    fontFamily: "Inter_600SemiBold",
    color: "#3D3E41",
  },
  iconChevron: { width: 16, height: 16, opacity: 0.4 },

  cardRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  cardLabel: {
    fontSize: 14,
    fontFamily: "Inter_400Regular",
    color: C.textSecondary,
  },
  cardValue: {
    fontSize: 14,
    fontFamily: "Inter_500Medium",
    color: C.text,
  },
  cardService: {
    flex: 1,
    fontSize: 14,
    fontFamily: "Inter_400Regular",
    color: C.textSecondary,
    marginRight: 8,
  },
  cardPrice: {
    fontSize: 14,
    fontFamily: "Inter_600SemiBold",
    color: C.text,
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
