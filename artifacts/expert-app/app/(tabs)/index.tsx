import React from "react";
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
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
import { useAuth } from "@/contexts/AuthContext";
import { authFetch } from "@/lib/api";

interface DashboardStats {
  todayReservations: number;
  newReservations: number;
  pendingInquiries: number;
}

export default function DashboardScreen() {
  const insets = useSafeAreaInsets();
  const { expert } = useAuth();
  const webTopInset = Platform.OS === "web" ? 67 : 0;

  const { data, isLoading, refetch, isRefetching } = useQuery({
    queryKey: ["expertDashboard"],
    queryFn: () => authFetch<DashboardStats>("/api/app/expert/dashboard"),
    enabled: expert?.approvalStatus === "APPROVED",
  });

  if (expert?.approvalStatus === "PENDING") {
    return (
      <View style={[styles.centered, { paddingTop: insets.top + webTopInset }]}>
        <View style={[styles.statusCard, { backgroundColor: Colors.light.warningBg }]}>
          <Feather name="clock" size={40} color={Colors.light.warning} />
          <Text style={styles.statusTitle}>승인 대기 중</Text>
          <Text style={styles.statusDesc}>
            관리자의 승인을 기다리고 있습니다.{"\n"}승인 후 모든 기능을 이용하실 수 있습니다.
          </Text>
        </View>
      </View>
    );
  }

  if (expert?.approvalStatus === "REJECTED") {
    return (
      <View style={[styles.centered, { paddingTop: insets.top + webTopInset }]}>
        <View style={[styles.statusCard, { backgroundColor: Colors.light.dangerBg }]}>
          <Feather name="x-circle" size={40} color={Colors.light.danger} />
          <Text style={styles.statusTitle}>승인 거절됨</Text>
          <Text style={styles.statusDesc}>
            가입 승인이 거절되었습니다.{"\n"}관리자에게 문의해주세요.
          </Text>
        </View>
      </View>
    );
  }

  return (
    <ScrollView
      style={styles.container}
      contentContainerStyle={{ paddingTop: insets.top + 16 + webTopInset, paddingBottom: 100 }}
      refreshControl={<RefreshControl refreshing={isRefetching} onRefresh={refetch} />}
    >
      <View style={styles.header}>
        <View>
          <Text style={styles.greeting}>안녕하세요,</Text>
          <Text style={styles.name}>{expert?.name ?? "전문가"}님</Text>
        </View>
        <View style={styles.avatarCircle}>
          <Feather name="user" size={20} color={Colors.light.primary} />
        </View>
      </View>

      {isLoading ? (
        <ActivityIndicator style={{ marginTop: 40 }} color={Colors.light.primary} />
      ) : (
        <>
          <View style={styles.statsRow}>
            <Pressable
              style={[styles.statCard, { backgroundColor: Colors.light.primaryBg }]}
              onPress={() => router.push("/(tabs)/reservations")}
            >
              <View style={[styles.statIconWrap, { backgroundColor: Colors.light.primary }]}>
                <Feather name="calendar" size={18} color="#fff" />
              </View>
              <Text style={styles.statValue}>{data?.todayReservations ?? 0}</Text>
              <Text style={styles.statLabel}>오늘 예약</Text>
            </Pressable>

            <Pressable
              style={[styles.statCard, { backgroundColor: Colors.light.warningBg }]}
              onPress={() => router.push("/(tabs)/reservations")}
            >
              <View style={[styles.statIconWrap, { backgroundColor: Colors.light.warning }]}>
                <Feather name="inbox" size={18} color="#fff" />
              </View>
              <Text style={styles.statValue}>{data?.newReservations ?? 0}</Text>
              <Text style={styles.statLabel}>신규 예약</Text>
            </Pressable>

            <Pressable
              style={[styles.statCard, { backgroundColor: Colors.light.infoBg }]}
              onPress={() => router.push("/(tabs)/chat")}
            >
              <View style={[styles.statIconWrap, { backgroundColor: Colors.light.info }]}>
                <Feather name="message-circle" size={18} color="#fff" />
              </View>
              <Text style={styles.statValue}>{data?.pendingInquiries ?? 0}</Text>
              <Text style={styles.statLabel}>대기 문의</Text>
            </Pressable>
          </View>

          <View style={styles.quickSection}>
            <Text style={styles.sectionTitle}>빠른 메뉴</Text>
            <View style={styles.quickGrid}>
              <Pressable
                style={({ pressed }) => [styles.quickItem, pressed && { opacity: 0.7 }]}
                onPress={() => router.push("/(tabs)/reservations")}
              >
                <View style={[styles.quickIcon, { backgroundColor: Colors.light.primaryBg }]}>
                  <Feather name="list" size={20} color={Colors.light.primary} />
                </View>
                <Text style={styles.quickLabel}>예약 관리</Text>
              </Pressable>
              <Pressable
                style={({ pressed }) => [styles.quickItem, pressed && { opacity: 0.7 }]}
                onPress={() => router.push("/(tabs)/services")}
              >
                <View style={[styles.quickIcon, { backgroundColor: Colors.light.successBg }]}>
                  <Feather name="tool" size={20} color={Colors.light.success} />
                </View>
                <Text style={styles.quickLabel}>서비스 관리</Text>
              </Pressable>
              <Pressable
                style={({ pressed }) => [styles.quickItem, pressed && { opacity: 0.7 }]}
                onPress={() => router.push("/(tabs)/chat")}
              >
                <View style={[styles.quickIcon, { backgroundColor: Colors.light.warningBg }]}>
                  <Feather name="message-square" size={20} color={Colors.light.warning} />
                </View>
                <Text style={styles.quickLabel}>문의 확인</Text>
              </Pressable>
              <Pressable
                style={({ pressed }) => [styles.quickItem, pressed && { opacity: 0.7 }]}
                onPress={() => router.push("/(tabs)/my")}
              >
                <View style={[styles.quickIcon, { backgroundColor: Colors.light.infoBg }]}>
                  <Feather name="settings" size={20} color={Colors.light.info} />
                </View>
                <Text style={styles.quickLabel}>내 정보</Text>
              </Pressable>
            </View>
          </View>
        </>
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: Colors.light.background,
  },
  centered: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    backgroundColor: Colors.light.background,
    paddingHorizontal: 24,
  },
  statusCard: {
    borderRadius: 16,
    padding: 32,
    alignItems: "center",
    width: "100%",
    maxWidth: 340,
  },
  statusTitle: {
    fontSize: 20,
    fontFamily: "Inter_700Bold",
    color: Colors.light.text,
    marginTop: 16,
    marginBottom: 8,
  },
  statusDesc: {
    fontSize: 14,
    fontFamily: "Inter_400Regular",
    color: Colors.light.textSecondary,
    textAlign: "center",
    lineHeight: 22,
  },
  header: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    paddingHorizontal: 20,
    marginBottom: 24,
  },
  greeting: {
    fontSize: 14,
    fontFamily: "Inter_400Regular",
    color: Colors.light.textSecondary,
  },
  name: {
    fontSize: 24,
    fontFamily: "Inter_700Bold",
    color: Colors.light.text,
  },
  avatarCircle: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: Colors.light.primaryBg,
    alignItems: "center",
    justifyContent: "center",
  },
  statsRow: {
    flexDirection: "row",
    paddingHorizontal: 20,
    gap: 10,
    marginBottom: 28,
  },
  statCard: {
    flex: 1,
    borderRadius: 14,
    padding: 14,
    alignItems: "flex-start",
  },
  statIconWrap: {
    width: 34,
    height: 34,
    borderRadius: 10,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 10,
  },
  statValue: {
    fontSize: 24,
    fontFamily: "Inter_700Bold",
    color: Colors.light.text,
  },
  statLabel: {
    fontSize: 12,
    fontFamily: "Inter_500Medium",
    color: Colors.light.textSecondary,
    marginTop: 2,
  },
  quickSection: {
    paddingHorizontal: 20,
  },
  sectionTitle: {
    fontSize: 17,
    fontFamily: "Inter_600SemiBold",
    color: Colors.light.text,
    marginBottom: 14,
  },
  quickGrid: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 12,
  },
  quickItem: {
    width: "47%",
    backgroundColor: Colors.light.surface,
    borderRadius: 14,
    padding: 16,
    borderWidth: 1,
    borderColor: Colors.light.borderLight,
  },
  quickIcon: {
    width: 42,
    height: 42,
    borderRadius: 12,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 10,
  },
  quickLabel: {
    fontSize: 14,
    fontFamily: "Inter_600SemiBold",
    color: Colors.light.text,
  },
});
