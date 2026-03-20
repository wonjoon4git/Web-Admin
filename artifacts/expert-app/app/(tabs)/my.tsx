import React from "react";
import {
  View, Text, StyleSheet, ScrollView, Pressable,
  Alert, ActivityIndicator, RefreshControl, Platform,
} from "react-native";
import { Feather } from "@expo/vector-icons";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useQuery } from "@tanstack/react-query";
import { router } from "expo-router";

import Colors from "@/constants/colors";
import { useAuth } from "@/contexts/AuthContext";
import { authFetch } from "@/lib/api";

const GREEN = Colors.light.primary;

interface ExpertProfile {
  id: number;
  name: string;
  email: string;
  phone: string | null;
  approvalStatus: string;
  specialties: string[];
  serviceCategories: string[];
  careerStartYear: number | null;
  bio: string | null;
  shop: { id: number; name: string; address: string } | null;
  createdAt: string;
}

function MenuItem({
  icon, label, onPress, badge,
}: {
  icon: string;
  label: string;
  onPress: () => void;
  badge?: number;
}) {
  return (
    <Pressable style={styles.menuItem} onPress={onPress}>
      <View style={styles.menuLeft}>
        <View style={styles.menuIconWrap}>
          <Feather name={icon as any} size={18} color={GREEN} />
        </View>
        <Text style={styles.menuLabel}>{label}</Text>
      </View>
      <View style={styles.menuRight}>
        {badge != null && badge > 0 && (
          <View style={styles.menuBadge}>
            <Text style={styles.menuBadgeText}>{badge}</Text>
          </View>
        )}
        <Feather name="chevron-right" size={18} color={Colors.light.textSecondary} />
      </View>
    </Pressable>
  );
}

export default function MyScreen() {
  const insets = useSafeAreaInsets();
  const { logout } = useAuth();
  const webTopInset = Platform.OS === "web" ? 67 : 0;

  const { data: profile, isLoading, refetch, isRefetching } = useQuery<ExpertProfile>({
    queryKey: ["expertProfile"],
    queryFn: () => authFetch("/api/app/expert/me"),
  });

  const handleLogout = () => {
    Alert.alert("로그아웃", "정말 로그아웃 하시겠어요?", [
      { text: "취소", style: "cancel" },
      { text: "로그아웃", style: "destructive", onPress: logout },
    ]);
  };

  const careerYears = profile?.careerStartYear
    ? new Date().getFullYear() - profile.careerStartYear
    : null;

  return (
    <ScrollView
      style={styles.container}
      contentContainerStyle={{ paddingTop: insets.top + webTopInset, paddingBottom: 120 }}
      refreshControl={<RefreshControl refreshing={isRefetching} onRefresh={refetch} />}
    >
      <View style={styles.header}>
        <Text style={styles.headerTitle}>MY</Text>
      </View>

      {isLoading ? (
        <ActivityIndicator style={{ margin: 40 }} color={GREEN} />
      ) : (
        <>
          <View style={styles.profileCard}>
            <View style={styles.avatarCircle}>
              <Text style={styles.avatarText}>{(profile?.name ?? "전").charAt(0)}</Text>
            </View>
            <View style={styles.profileInfo}>
              <Text style={styles.profileName}>{profile?.name ?? "-"}</Text>
              {careerYears != null && (
                <Text style={styles.profileCareer}>경력 {careerYears}년</Text>
              )}
              <Text style={styles.profileEmail}>{profile?.email ?? ""}</Text>
            </View>
          </View>

          {profile?.bio && (
            <View style={styles.bioSection}>
              <Text style={styles.bioText}>{profile.bio}</Text>
            </View>
          )}

          {profile?.shop && (
            <View style={styles.shopCard}>
              <Feather name="map-pin" size={14} color={Colors.light.textSecondary} />
              <Text style={styles.shopName}>{profile.shop.name}</Text>
              <Text style={styles.shopAddress}>{profile.shop.address}</Text>
            </View>
          )}

          <View style={styles.menuSection}>
            <Text style={styles.menuSectionTitle}>수선집 관리</Text>
            <View style={styles.menuGroup}>
              <MenuItem icon="user" label="전문가 정보" onPress={() => router.push("/expert-info" as any)} />
              <View style={styles.menuDivider} />
              <MenuItem icon="star" label="리뷰 관리" onPress={() => router.push("/reviews" as any)} />
              <View style={styles.menuDivider} />
              <MenuItem icon="tool" label="서비스 관리" onPress={() => router.push("/(tabs)/services" as any)} />
              <View style={styles.menuDivider} />
              <MenuItem icon="clock" label="영업 정보" onPress={() => router.push("/business-info" as any)} />
            </View>
          </View>

          <View style={styles.menuSection}>
            <Text style={styles.menuSectionTitle}>계정</Text>
            <View style={styles.menuGroup}>
              <MenuItem icon="bell" label="알림 설정" onPress={() => {}} />
              <View style={styles.menuDivider} />
              <Pressable style={[styles.menuItem, { paddingVertical: 16 }]} onPress={handleLogout}>
                <View style={styles.menuLeft}>
                  <View style={[styles.menuIconWrap, { backgroundColor: "#FEE2E2" }]}>
                    <Feather name="log-out" size={18} color="#EF4444" />
                  </View>
                  <Text style={[styles.menuLabel, { color: "#EF4444" }]}>로그아웃</Text>
                </View>
              </Pressable>
            </View>
          </View>
        </>
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: "#F9FAFB" },
  header: {
    paddingHorizontal: 20, paddingVertical: 14, backgroundColor: "#fff",
    borderBottomWidth: 1, borderBottomColor: "#F3F4F6",
  },
  headerTitle: { fontSize: 20, fontFamily: "Inter_700Bold", color: Colors.light.text },
  profileCard: {
    flexDirection: "row", alignItems: "center", gap: 14,
    backgroundColor: "#fff", marginHorizontal: 16, marginTop: 16,
    padding: 16, borderRadius: 14, borderWidth: 1, borderColor: "#E5E7EB",
  },
  avatarCircle: {
    width: 56, height: 56, borderRadius: 28,
    backgroundColor: GREEN + "20", alignItems: "center", justifyContent: "center",
  },
  avatarText: { fontSize: 22, fontFamily: "Inter_700Bold", color: GREEN },
  profileInfo: { flex: 1 },
  profileName: { fontSize: 18, fontFamily: "Inter_700Bold", color: Colors.light.text, marginBottom: 2 },
  profileCareer: { fontSize: 13, color: GREEN, fontFamily: "Inter_500Medium", marginBottom: 2 },
  profileEmail: { fontSize: 13, color: Colors.light.textSecondary, fontFamily: "Inter_400Regular" },
  bioSection: {
    backgroundColor: "#fff", marginHorizontal: 16, marginTop: 10,
    padding: 14, borderRadius: 12, borderWidth: 1, borderColor: "#E5E7EB",
  },
  bioText: { fontSize: 14, color: Colors.light.text, fontFamily: "Inter_400Regular", lineHeight: 20 },
  shopCard: {
    flexDirection: "row", alignItems: "center", gap: 6,
    backgroundColor: "#fff", marginHorizontal: 16, marginTop: 10,
    padding: 14, borderRadius: 12, borderWidth: 1, borderColor: "#E5E7EB",
  },
  shopName: { fontSize: 14, fontFamily: "Inter_600SemiBold", color: Colors.light.text },
  shopAddress: { fontSize: 13, color: Colors.light.textSecondary, fontFamily: "Inter_400Regular", flex: 1 },
  menuSection: { marginTop: 20, paddingHorizontal: 16 },
  menuSectionTitle: { fontSize: 12, fontFamily: "Inter_600SemiBold", color: Colors.light.textSecondary, marginBottom: 8, textTransform: "uppercase", letterSpacing: 0.5 },
  menuGroup: {
    backgroundColor: "#fff", borderRadius: 14, borderWidth: 1, borderColor: "#E5E7EB",
    overflow: "hidden",
  },
  menuItem: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", paddingHorizontal: 16, paddingVertical: 14 },
  menuLeft: { flexDirection: "row", alignItems: "center", gap: 12 },
  menuIconWrap: { width: 34, height: 34, borderRadius: 10, backgroundColor: GREEN + "15", alignItems: "center", justifyContent: "center" },
  menuLabel: { fontSize: 15, fontFamily: "Inter_400Regular", color: Colors.light.text },
  menuRight: { flexDirection: "row", alignItems: "center", gap: 6 },
  menuBadge: { backgroundColor: "#EF4444", borderRadius: 10, minWidth: 18, height: 18, paddingHorizontal: 5, alignItems: "center", justifyContent: "center" },
  menuBadgeText: { fontSize: 11, color: "#fff", fontFamily: "Inter_700Bold" },
  menuDivider: { height: 1, backgroundColor: "#F3F4F6", marginHorizontal: 16 },
});
