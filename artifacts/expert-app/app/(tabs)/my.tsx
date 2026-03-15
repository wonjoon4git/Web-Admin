import React from "react";
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  Pressable,
  Alert,
  ActivityIndicator,
  RefreshControl,
  Platform,
} from "react-native";
import { Feather } from "@expo/vector-icons";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useQuery } from "@tanstack/react-query";
import { router } from "expo-router";
import * as Haptics from "expo-haptics";

import Colors from "@/constants/colors";
import { useAuth } from "@/contexts/AuthContext";
import { authFetch } from "@/lib/api";

interface ExpertProfile {
  id: number;
  name: string;
  email: string;
  phone: string | null;
  approvalStatus: string;
  rejectReason: string | null;
  profileImageUrl: string | null;
  specialties: string[];
  serviceCategories: string[];
  shop: { id: number; name: string; address: string; phone: string | null } | null;
  memberships: Array<{ membershipId: number; shopId: number; shopName: string | null; status: string }>;
  createdAt: string;
}

const STATUS_LABELS: Record<string, { label: string; color: string; bg: string }> = {
  PENDING: { label: "승인 대기", color: Colors.light.warning, bg: Colors.light.warningBg },
  APPROVED: { label: "승인됨", color: Colors.light.success, bg: Colors.light.successBg },
  REJECTED: { label: "거절됨", color: Colors.light.danger, bg: Colors.light.dangerBg },
};

export default function MyScreen() {
  const insets = useSafeAreaInsets();
  const { logout, expert: authExpert } = useAuth();
  const webTopInset = Platform.OS === "web" ? 67 : 0;

  const { data: profile, isLoading, refetch, isRefetching } = useQuery({
    queryKey: ["expertProfile"],
    queryFn: () => authFetch<ExpertProfile>("/api/app/expert/me"),
  });

  const handleLogout = () => {
    Alert.alert("로그아웃", "로그아웃 하시겠습니까?", [
      { text: "취소", style: "cancel" },
      {
        text: "로그아웃",
        style: "destructive",
        onPress: async () => {
          Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning);
          await logout();
          router.replace("/login");
        },
      },
    ]);
  };

  const st = STATUS_LABELS[profile?.approvalStatus ?? authExpert?.approvalStatus ?? "PENDING"];

  return (
    <ScrollView
      style={styles.container}
      contentContainerStyle={{ paddingTop: insets.top + 12 + webTopInset, paddingBottom: 100 }}
      refreshControl={<RefreshControl refreshing={isRefetching} onRefresh={refetch} />}
    >
      <Text style={styles.screenTitle}>MY</Text>

      {isLoading ? (
        <ActivityIndicator style={{ marginTop: 40 }} color={Colors.light.primary} />
      ) : profile ? (
        <>
          <View style={styles.profileCard}>
            <View style={styles.avatarLarge}>
              <Feather name="user" size={28} color={Colors.light.primary} />
            </View>
            <Text style={styles.profileName}>{profile.name}</Text>
            <Text style={styles.profileEmail}>{profile.email}</Text>
            <View style={[styles.statusBadge, { backgroundColor: st.bg }]}>
              <Text style={[styles.statusText, { color: st.color }]}>{st.label}</Text>
            </View>
          </View>

          <View style={styles.section}>
            <Text style={styles.sectionTitle}>기본 정보</Text>
            <View style={styles.infoCard}>
              <InfoRow icon="mail" label="이메일" value={profile.email} />
              <InfoRow icon="phone" label="전화번호" value={profile.phone ?? "-"} />
              <InfoRow
                icon="tag"
                label="전문분야"
                value={profile.specialties.length > 0 ? profile.specialties.join(", ") : "-"}
              />
              <InfoRow
                icon="calendar"
                label="가입일"
                value={new Date(profile.createdAt).toLocaleDateString("ko-KR")}
                last
              />
            </View>
          </View>

          {profile.shop && (
            <View style={styles.section}>
              <Text style={styles.sectionTitle}>소속 업장</Text>
              <View style={styles.infoCard}>
                <InfoRow icon="home" label="업장명" value={profile.shop.name} />
                <InfoRow icon="map-pin" label="주소" value={profile.shop.address} />
                <InfoRow icon="phone" label="전화" value={profile.shop.phone ?? "-"} last />
              </View>
            </View>
          )}

          {profile.memberships.length > 0 && (
            <View style={styles.section}>
              <Text style={styles.sectionTitle}>소속 멤버십</Text>
              {profile.memberships.map((m) => (
                <View key={m.membershipId} style={styles.membershipCard}>
                  <Feather name="briefcase" size={16} color={Colors.light.primary} />
                  <View style={{ flex: 1, marginLeft: 10 }}>
                    <Text style={styles.membershipName}>{m.shopName ?? `업장 #${m.shopId}`}</Text>
                    <Text style={styles.membershipStatus}>{m.status}</Text>
                  </View>
                </View>
              ))}
            </View>
          )}

          <Pressable
            style={({ pressed }) => [styles.logoutBtn, pressed && { opacity: 0.8 }]}
            onPress={handleLogout}
          >
            <Feather name="log-out" size={18} color={Colors.light.danger} />
            <Text style={styles.logoutText}>로그아웃</Text>
          </Pressable>
        </>
      ) : null}
    </ScrollView>
  );
}

function InfoRow({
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
    <View style={[styles.infoRow, !last && styles.infoRowBorder]}>
      <Feather name={icon} size={15} color={Colors.light.textTertiary} />
      <Text style={styles.infoLabel}>{label}</Text>
      <Text style={styles.infoValue} numberOfLines={2}>{value}</Text>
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
    paddingBottom: 14,
  },
  profileCard: {
    alignItems: "center",
    backgroundColor: Colors.light.surface,
    marginHorizontal: 20,
    borderRadius: 16,
    padding: 24,
    borderWidth: 1,
    borderColor: Colors.light.borderLight,
    marginBottom: 20,
  },
  avatarLarge: {
    width: 64,
    height: 64,
    borderRadius: 32,
    backgroundColor: Colors.light.primaryBg,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 12,
  },
  profileName: {
    fontSize: 20,
    fontFamily: "Inter_700Bold",
    color: Colors.light.text,
    marginBottom: 2,
  },
  profileEmail: {
    fontSize: 14,
    fontFamily: "Inter_400Regular",
    color: Colors.light.textSecondary,
    marginBottom: 10,
  },
  statusBadge: {
    paddingHorizontal: 12,
    paddingVertical: 4,
    borderRadius: 12,
  },
  statusText: {
    fontSize: 13,
    fontFamily: "Inter_600SemiBold",
  },
  section: {
    paddingHorizontal: 20,
    marginBottom: 20,
  },
  sectionTitle: {
    fontSize: 15,
    fontFamily: "Inter_600SemiBold",
    color: Colors.light.textSecondary,
    marginBottom: 10,
  },
  infoCard: {
    backgroundColor: Colors.light.surface,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: Colors.light.borderLight,
    overflow: "hidden",
  },
  infoRow: {
    flexDirection: "row",
    alignItems: "center",
    paddingVertical: 13,
    paddingHorizontal: 14,
    gap: 8,
  },
  infoRowBorder: {
    borderBottomWidth: 1,
    borderBottomColor: Colors.light.borderLight,
  },
  infoLabel: {
    fontSize: 13,
    fontFamily: "Inter_500Medium",
    color: Colors.light.textSecondary,
    width: 60,
  },
  infoValue: {
    flex: 1,
    fontSize: 14,
    fontFamily: "Inter_400Regular",
    color: Colors.light.text,
    textAlign: "right",
  },
  membershipCard: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: Colors.light.surface,
    borderRadius: 12,
    padding: 14,
    borderWidth: 1,
    borderColor: Colors.light.borderLight,
    marginBottom: 8,
  },
  membershipName: {
    fontSize: 14,
    fontFamily: "Inter_600SemiBold",
    color: Colors.light.text,
  },
  membershipStatus: {
    fontSize: 12,
    fontFamily: "Inter_400Regular",
    color: Colors.light.textSecondary,
  },
  logoutBtn: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    marginHorizontal: 20,
    marginTop: 10,
    paddingVertical: 14,
    borderRadius: 12,
    backgroundColor: Colors.light.dangerBg,
  },
  logoutText: {
    fontSize: 15,
    fontFamily: "Inter_600SemiBold",
    color: Colors.light.danger,
  },
});
