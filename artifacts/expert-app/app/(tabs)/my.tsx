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
} from "react-native";
import { Feather } from "@expo/vector-icons";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useQuery } from "@tanstack/react-query";
import { router } from "expo-router";

import Colors from "@/constants/colors";
import { useAuth } from "@/contexts/AuthContext";
import { authFetch } from "@/lib/api";

const C = Colors.light;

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
  icon,
  label,
  sublabel,
  onPress,
  danger,
}: {
  icon: keyof typeof Feather.glyphMap;
  label: string;
  sublabel?: string;
  onPress: () => void;
  danger?: boolean;
}) {
  return (
    <Pressable style={styles.menuItem} onPress={onPress}>
      <View
        style={[
          styles.menuIcon,
          danger
            ? { backgroundColor: "#FEE2E2" }
            : { backgroundColor: C.primaryBg },
        ]}
      >
        <Feather name={icon} size={18} color={danger ? C.danger : C.primary} />
      </View>
      <View style={styles.menuCenter}>
        <Text style={[styles.menuLabel, danger && { color: C.danger }]}>
          {label}
        </Text>
        {sublabel ? (
          <Text style={styles.menuSublabel}>{sublabel}</Text>
        ) : null}
      </View>
      {!danger && (
        <Feather name="chevron-right" size={18} color={C.textTertiary} />
      )}
    </Pressable>
  );
}

export default function MyScreen() {
  const insets = useSafeAreaInsets();
  const { logout } = useAuth();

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

  const hasProfile = !!profile?.bio || !!profile?.careerStartYear;

  return (
    <ScrollView
      style={styles.container}
      contentContainerStyle={{ paddingTop: insets.top, paddingBottom: 100 }}
      refreshControl={
        <RefreshControl refreshing={isRefetching} onRefresh={refetch} />
      }
    >
      <View style={styles.header}>
        <Text style={styles.headerTitle}>MY</Text>
      </View>

      {isLoading ? (
        <ActivityIndicator style={{ marginTop: 40 }} color={C.primary} />
      ) : (
        <>
          {/* 프로필 카드 */}
          <View style={styles.profileCard}>
            <View style={styles.avatarWrap}>
              <View style={styles.avatarCircle}>
                <Text style={styles.avatarText}>
                  {(profile?.name ?? "전").charAt(0)}
                </Text>
              </View>
              <Pressable
                style={styles.editAvatarBtn}
                onPress={() => router.push("/expert-info" as any)}
              >
                <Feather name="edit-2" size={12} color="#fff" />
              </Pressable>
            </View>
            <View style={styles.profileInfo}>
              <Text style={styles.profileName}>{profile?.name ?? "-"}</Text>
              {careerYears != null && (
                <Text style={styles.profileCareer}>경력 {careerYears}년</Text>
              )}
              <Text style={styles.profileEmail}>{profile?.email ?? ""}</Text>
            </View>
          </View>

          {/* 소개글 */}
          {profile?.bio ? (
            <View style={styles.bioCard}>
              <Text style={styles.bioText}>{profile.bio}</Text>
            </View>
          ) : null}

          {/* 수선집 주소 */}
          {profile?.shop ? (
            <View style={styles.shopCard}>
              <Feather name="map-pin" size={14} color={C.primary} />
              <View style={{ flex: 1 }}>
                <Text style={styles.shopName}>{profile.shop.name}</Text>
                <Text style={styles.shopAddress}>{profile.shop.address}</Text>
              </View>
              <Feather name="chevron-right" size={16} color={C.textTertiary} />
            </View>
          ) : null}

          {/* 메뉴 - 수선집 관리 */}
          <View style={styles.section}>
            <Text style={styles.sectionTitle}>수선집 관리</Text>
            <View style={styles.menuGroup}>
              <MenuItem
                icon="user"
                label="전문가 정보"
                sublabel={hasProfile ? "등록 완료" : "정보를 입력해주세요"}
                onPress={() => router.push("/expert-info" as any)}
              />
              <View style={styles.divider} />
              <MenuItem
                icon="star"
                label="리뷰 관리"
                onPress={() => router.push("/reviews" as any)}
              />
              <View style={styles.divider} />
              <MenuItem
                icon="tool"
                label="서비스 관리"
                onPress={() => router.push("/(tabs)/services" as any)}
              />
              <View style={styles.divider} />
              <MenuItem
                icon="clock"
                label="영업 정보"
                sublabel={profile?.shop ? "등록 완료" : "아직 미등록"}
                onPress={() => router.push("/business-info" as any)}
              />
            </View>
          </View>

          {/* 메뉴 - 계정 */}
          <View style={styles.section}>
            <Text style={styles.sectionTitle}>계정</Text>
            <View style={styles.menuGroup}>
              <MenuItem
                icon="bell"
                label="알림 설정"
                onPress={() => {}}
              />
              <View style={styles.divider} />
              <MenuItem
                icon="log-out"
                label="로그아웃"
                danger
                onPress={handleLogout}
              />
            </View>
          </View>
        </>
      )}
    </ScrollView>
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

  profileCard: {
    flexDirection: "row",
    alignItems: "center",
    gap: 16,
    backgroundColor: "#fff",
    margin: 16,
    padding: 16,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: C.border,
  },
  avatarWrap: { position: "relative" },
  avatarCircle: {
    width: 60,
    height: 60,
    borderRadius: 30,
    backgroundColor: C.primaryBg,
    alignItems: "center",
    justifyContent: "center",
  },
  avatarText: {
    fontSize: 24,
    fontFamily: "Inter_700Bold",
    color: C.primary,
  },
  editAvatarBtn: {
    position: "absolute",
    bottom: 0,
    right: 0,
    width: 22,
    height: 22,
    borderRadius: 11,
    backgroundColor: C.primary,
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 2,
    borderColor: "#fff",
  },
  profileInfo: { flex: 1 },
  profileName: {
    fontSize: 18,
    fontFamily: "Inter_700Bold",
    color: C.text,
    marginBottom: 2,
  },
  profileCareer: {
    fontSize: 13,
    fontFamily: "Inter_500Medium",
    color: C.primary,
    marginBottom: 2,
  },
  profileEmail: {
    fontSize: 13,
    fontFamily: "Inter_400Regular",
    color: C.textSecondary,
  },

  bioCard: {
    backgroundColor: "#fff",
    marginHorizontal: 16,
    marginBottom: 12,
    padding: 14,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: C.border,
  },
  bioText: {
    fontSize: 14,
    fontFamily: "Inter_400Regular",
    color: C.text,
    lineHeight: 20,
  },

  shopCard: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    backgroundColor: "#fff",
    marginHorizontal: 16,
    marginBottom: 12,
    padding: 14,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: C.border,
  },
  shopName: {
    fontSize: 14,
    fontFamily: "Inter_600SemiBold",
    color: C.text,
    marginBottom: 2,
  },
  shopAddress: {
    fontSize: 13,
    fontFamily: "Inter_400Regular",
    color: C.textSecondary,
  },

  section: { marginTop: 8, paddingHorizontal: 16, marginBottom: 4 },
  sectionTitle: {
    fontSize: 12,
    fontFamily: "Inter_600SemiBold",
    color: C.textSecondary,
    marginBottom: 8,
    letterSpacing: 0.4,
  },
  menuGroup: {
    backgroundColor: "#fff",
    borderRadius: 14,
    borderWidth: 1,
    borderColor: C.border,
    overflow: "hidden",
  },
  menuItem: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 16,
    paddingVertical: 14,
    gap: 12,
  },
  menuIcon: {
    width: 36,
    height: 36,
    borderRadius: 10,
    alignItems: "center",
    justifyContent: "center",
  },
  menuCenter: { flex: 1 },
  menuLabel: {
    fontSize: 15,
    fontFamily: "Inter_500Medium",
    color: C.text,
  },
  menuSublabel: {
    fontSize: 12,
    fontFamily: "Inter_400Regular",
    color: C.textTertiary,
    marginTop: 1,
  },
  divider: {
    height: 1,
    backgroundColor: C.borderLight,
    marginHorizontal: 16,
  },
});
