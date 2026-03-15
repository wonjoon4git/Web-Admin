import React, { useState } from "react";
import {
  View,
  Text,
  StyleSheet,
  FlatList,
  Pressable,
  ActivityIndicator,
  RefreshControl,
  Platform,
} from "react-native";
import { Feather } from "@expo/vector-icons";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useQuery } from "@tanstack/react-query";
import { router } from "expo-router";

import Colors from "@/constants/colors";
import { authFetch } from "@/lib/api";

const STATUS_TABS = [
  { key: "", label: "전체" },
  { key: "PENDING", label: "대기" },
  { key: "CONFIRMED", label: "확정" },
  { key: "COMPLETED", label: "완료" },
  { key: "CANCELLED", label: "취소" },
];

const STATUS_STYLES: Record<string, { color: string; bg: string; label: string }> = {
  PENDING: { color: Colors.light.warning, bg: Colors.light.warningBg, label: "대기" },
  CONFIRMED: { color: Colors.light.primary, bg: Colors.light.primaryBg, label: "확정" },
  COMPLETED: { color: Colors.light.success, bg: Colors.light.successBg, label: "완료" },
  CANCELLED: { color: Colors.light.danger, bg: Colors.light.dangerBg, label: "취소" },
  CHANGE_REQUESTED: { color: "#8B5CF6", bg: "#F5F3FF", label: "변경요청" },
};

interface Reservation {
  id: number;
  customerName: string | null;
  shopName: string | null;
  serviceTitle: string;
  status: string;
  scheduledAt: string | null;
  createdAt: string;
  adminMemo: string | null;
}

export default function ReservationsScreen() {
  const insets = useSafeAreaInsets();
  const [activeTab, setActiveTab] = useState("");
  const webTopInset = Platform.OS === "web" ? 67 : 0;

  const { data, isLoading, refetch, isRefetching } = useQuery({
    queryKey: ["expertReservations", activeTab],
    queryFn: () => {
      const params = new URLSearchParams();
      if (activeTab) params.set("status", activeTab);
      params.set("limit", "50");
      return authFetch<{ reservations: Reservation[]; total: number }>(
        `/api/app/expert/reservations?${params.toString()}`
      );
    },
  });

  const formatDate = (dateStr: string | null) => {
    if (!dateStr) return "-";
    const d = new Date(dateStr);
    return `${d.getMonth() + 1}/${d.getDate()} ${d.getHours().toString().padStart(2, "0")}:${d.getMinutes().toString().padStart(2, "0")}`;
  };

  const renderItem = ({ item }: { item: Reservation }) => {
    const st = STATUS_STYLES[item.status] ?? STATUS_STYLES.PENDING;
    return (
      <Pressable
        style={({ pressed }) => [styles.card, pressed && { opacity: 0.7 }]}
        onPress={() => router.push({ pathname: "/reservation/[id]", params: { id: String(item.id) } })}
      >
        <View style={styles.cardHeader}>
          <View style={[styles.statusBadge, { backgroundColor: st.bg }]}>
            <Text style={[styles.statusText, { color: st.color }]}>{st.label}</Text>
          </View>
          <Text style={styles.cardDate}>{formatDate(item.scheduledAt)}</Text>
        </View>
        <Text style={styles.cardService}>{item.serviceTitle}</Text>
        <View style={styles.cardFooter}>
          <Feather name="user" size={13} color={Colors.light.textTertiary} />
          <Text style={styles.cardCustomer}>{item.customerName ?? "이용자"}</Text>
          {item.shopName && (
            <>
              <Feather name="map-pin" size={13} color={Colors.light.textTertiary} style={{ marginLeft: 10 }} />
              <Text style={styles.cardCustomer}>{item.shopName}</Text>
            </>
          )}
        </View>
      </Pressable>
    );
  };

  return (
    <View style={[styles.container, { paddingTop: insets.top + webTopInset }]}>
      <Text style={styles.screenTitle}>예약 관리</Text>

      <View style={styles.tabRow}>
        {STATUS_TABS.map((tab) => (
          <Pressable
            key={tab.key}
            style={[styles.tab, activeTab === tab.key && styles.tabActive]}
            onPress={() => setActiveTab(tab.key)}
          >
            <Text
              style={[styles.tabText, activeTab === tab.key && styles.tabTextActive]}
            >
              {tab.label}
            </Text>
          </Pressable>
        ))}
      </View>

      {isLoading ? (
        <ActivityIndicator style={{ marginTop: 40 }} color={Colors.light.primary} />
      ) : (
        <FlatList
          data={data?.reservations ?? []}
          keyExtractor={(item) => String(item.id)}
          renderItem={renderItem}
          contentContainerStyle={{ paddingHorizontal: 20, paddingBottom: 100 }}
          refreshControl={<RefreshControl refreshing={isRefetching} onRefresh={refetch} />}
          scrollEnabled={(data?.reservations?.length ?? 0) > 0}
          ListEmptyComponent={
            <View style={styles.empty}>
              <Feather name="inbox" size={40} color={Colors.light.textTertiary} />
              <Text style={styles.emptyText}>예약이 없습니다</Text>
            </View>
          }
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: Colors.light.background,
  },
  screenTitle: {
    fontSize: 22,
    fontFamily: "Inter_700Bold",
    color: Colors.light.text,
    paddingHorizontal: 20,
    paddingTop: 12,
    paddingBottom: 14,
  },
  tabRow: {
    flexDirection: "row",
    paddingHorizontal: 16,
    marginBottom: 14,
    gap: 6,
  },
  tab: {
    paddingHorizontal: 14,
    paddingVertical: 7,
    borderRadius: 20,
    backgroundColor: Colors.light.surfaceSecondary,
  },
  tabActive: {
    backgroundColor: Colors.light.primary,
  },
  tabText: {
    fontSize: 13,
    fontFamily: "Inter_500Medium",
    color: Colors.light.textSecondary,
  },
  tabTextActive: {
    color: "#fff",
  },
  card: {
    backgroundColor: Colors.light.surface,
    borderRadius: 14,
    padding: 16,
    marginBottom: 10,
    borderWidth: 1,
    borderColor: Colors.light.borderLight,
  },
  cardHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 8,
  },
  statusBadge: {
    paddingHorizontal: 10,
    paddingVertical: 3,
    borderRadius: 10,
  },
  statusText: {
    fontSize: 12,
    fontFamily: "Inter_600SemiBold",
  },
  cardDate: {
    fontSize: 13,
    fontFamily: "Inter_400Regular",
    color: Colors.light.textTertiary,
  },
  cardService: {
    fontSize: 16,
    fontFamily: "Inter_600SemiBold",
    color: Colors.light.text,
    marginBottom: 8,
  },
  cardFooter: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
  },
  cardCustomer: {
    fontSize: 13,
    fontFamily: "Inter_400Regular",
    color: Colors.light.textSecondary,
  },
  empty: {
    alignItems: "center",
    marginTop: 60,
    gap: 12,
  },
  emptyText: {
    fontSize: 15,
    fontFamily: "Inter_500Medium",
    color: Colors.light.textTertiary,
  },
});
