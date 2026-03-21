import React, { useEffect, useState } from "react";
import {
  ActivityIndicator,
  Image,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { router } from "expo-router";
import { useAuth } from "@/contexts/AuthContext";

const PRIMARY = "#2DB25E";
const BORDER = "#EBEBEB";
const TEXT_MAIN = "#111111";
const TEXT_SUB = "#888888";
const BASE_URL = `https://${process.env.EXPO_PUBLIC_DOMAIN}/api/app`;

const PLACEHOLDER = require("../../assets/images/icon-profile-placeholder.png");
const ICON_BELL = require("../../assets/images/expert-icon-bell.png");
const ICON_REVIEW = require("../../assets/images/my-icon-review.png");
const ICON_SERVICE = require("../../assets/images/my-icon-service.png");
const ICON_LOCATION = require("../../assets/images/my-icon-location.png");

export default function MyScreen() {
  const { token, user, logout } = useAuth();
  const [reviewCount, setReviewCount] = useState<number | null>(null);
  const [hasShop, setHasShop] = useState<boolean | null>(null);
  const [hasServices, setHasServices] = useState<boolean | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!token) { setLoading(false); return; }
    (async () => {
      try {
        const [reviewRes, meRes, svcRes] = await Promise.all([
          fetch(`${BASE_URL}/expert/reviews`, { headers: { Authorization: `Bearer ${token}` } }),
          fetch(`${BASE_URL}/expert/me`, { headers: { Authorization: `Bearer ${token}` } }),
          fetch(`${BASE_URL}/expert/services`, { headers: { Authorization: `Bearer ${token}` } }),
        ]);
        if (reviewRes.ok) {
          const d = await reviewRes.json() as { reviews: unknown[] };
          setReviewCount(d.reviews?.length ?? 0);
        }
        if (meRes.ok) {
          const d = await meRes.json() as { shop: unknown | null };
          setHasShop(!!d.shop);
        }
        if (svcRes.ok) {
          const d = await svcRes.json() as { services: unknown[] };
          setHasServices((d.services?.length ?? 0) > 0);
        }
      } catch {
        // ignore
      } finally {
        setLoading(false);
      }
    })();
  }, [token]);

  const profileImageUrl = (user as any)?.profileImageUrl ?? null;

  return (
    <SafeAreaView style={styles.container} edges={["top"]}>
      {/* HEADER — same structure as chat & 예약관리 */}
      <View style={styles.header}>
        <Text style={styles.headerTitle}>내 정보</Text>
        <Pressable hitSlop={8}>
          <Image source={ICON_BELL} style={styles.bellIcon} resizeMode="contain" />
        </Pressable>
      </View>

      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.scroll}>
        {/* PROFILE CARD */}
        <View style={styles.profileCard}>
          <View style={styles.avatarWrap}>
            <Image
              source={profileImageUrl ? { uri: profileImageUrl } : PLACEHOLDER}
              style={styles.avatar}
              resizeMode="cover"
            />
          </View>
          <Text style={styles.expertName}>{user?.name ?? "전문가"} 전문가</Text>
          <Pressable style={styles.registerBtn}>
            <Text style={styles.registerBtnText}>+ 전문가 정보 등록하기</Text>
          </Pressable>
        </View>

        <View style={styles.divider} />

        {/* MENU ITEMS */}
        {loading ? (
          <ActivityIndicator color={PRIMARY} style={{ marginTop: 40 }} />
        ) : (
          <View style={styles.menuList}>
            {/* 리뷰 관리 */}
            <Pressable style={styles.menuItem}>
              <View style={styles.menuIconWrap}>
                <Image source={ICON_REVIEW} style={styles.menuIcon} resizeMode="contain" />
              </View>
              <View style={styles.menuInfo}>
                <Text style={styles.menuTitle}>리뷰 관리</Text>
                <Text style={styles.menuSub}>리뷰 확인 및 수정 요청</Text>
              </View>
              <View style={styles.badge}>
                <Text style={styles.badgeText}>
                  {reviewCount !== null ? `${reviewCount}개` : "—"}
                </Text>
              </View>
            </Pressable>

            <View style={styles.menuDivider} />

            {/* 제공 서비스 관리 */}
            <Pressable style={styles.menuItem}>
              <View style={styles.menuIconWrap}>
                <Image source={ICON_SERVICE} style={styles.menuIcon} resizeMode="contain" />
              </View>
              <View style={styles.menuInfo}>
                <Text style={styles.menuTitle}>제공 서비스 관리</Text>
                <Text style={styles.menuSub}>서비스 추가 및 수정</Text>
              </View>
              <View style={styles.badge}>
                <Text style={styles.badgeText}>
                  {hasServices === null ? "—" : hasServices ? "관리하기" : "추가하기"}
                </Text>
              </View>
            </Pressable>

            <View style={styles.menuDivider} />

            {/* 영업 정보 */}
            <Pressable style={styles.menuItem}>
              <View style={styles.menuIconWrap}>
                <Image source={ICON_LOCATION} style={styles.menuIcon} resizeMode="contain" />
              </View>
              <View style={styles.menuInfo}>
                <Text style={styles.menuTitle}>영업 정보</Text>
                <Text style={styles.menuSub}>위치·영업시간 설정</Text>
              </View>
              <View style={styles.badge}>
                <Text style={styles.badgeText}>
                  {hasShop === null ? "—" : hasShop ? "관리하기" : "추가하기"}
                </Text>
              </View>
            </Pressable>
          </View>
        )}

        {/* LOGOUT */}
        <Pressable
          style={styles.logoutBtn}
          onPress={async () => {
            await logout();
            router.replace("/login");
          }}
        >
          <Text style={styles.logoutText}>로그아웃</Text>
        </Pressable>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: "#fff" },

  /* 헤더 — chat & 예약관리와 동일한 구조 */
  header: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 20,
    paddingVertical: 14,
    backgroundColor: "#fff",
  },
  headerTitle: {
    fontSize: 17,
    fontWeight: "700",
    color: TEXT_MAIN,
    height: 28,
    lineHeight: 28,
  },
  bellIcon: { width: 22, height: 22 },

  scroll: { paddingBottom: 40 },

  /* 프로필 카드 */
  profileCard: {
    marginHorizontal: 16,
    marginTop: 12,
    marginBottom: 20,
    borderWidth: 1,
    borderColor: BORDER,
    borderRadius: 16,
    paddingVertical: 28,
    paddingHorizontal: 20,
    alignItems: "center",
    gap: 10,
    backgroundColor: "#fff",
  },
  avatarWrap: {
    width: 80,
    height: 80,
    borderRadius: 40,
    overflow: "hidden",
    backgroundColor: "#E4E6EA",
    marginBottom: 4,
  },
  avatar: { width: 80, height: 80 },
  expertName: { fontSize: 18, fontWeight: "700", color: TEXT_MAIN },
  registerBtn: {
    backgroundColor: PRIMARY,
    borderRadius: 8,
    paddingHorizontal: 20,
    paddingVertical: 10,
    marginTop: 4,
  },
  registerBtnText: { fontSize: 14, fontWeight: "600", color: "#fff" },

  divider: { height: 8, backgroundColor: "#F5F6F8", marginBottom: 4 },

  /* 메뉴 리스트 */
  menuList: { paddingHorizontal: 16 },
  menuItem: {
    flexDirection: "row",
    alignItems: "center",
    paddingVertical: 18,
    gap: 14,
  },
  menuIconWrap: {
    width: 48,
    height: 48,
    borderRadius: 12,
    backgroundColor: "#F5F6F8",
    alignItems: "center",
    justifyContent: "center",
    flexShrink: 0,
  },
  menuIcon: { width: 32, height: 32 },
  menuInfo: { flex: 1, gap: 3 },
  menuTitle: { fontSize: 16, fontWeight: "700", color: TEXT_MAIN },
  menuSub: { fontSize: 13, color: TEXT_SUB },
  badge: {
    backgroundColor: "#E8F7EE",
    borderRadius: 20,
    paddingHorizontal: 12,
    paddingVertical: 5,
    flexShrink: 0,
  },
  badgeText: { fontSize: 13, fontWeight: "600", color: PRIMARY },

  menuDivider: {
    height: StyleSheet.hairlineWidth,
    backgroundColor: BORDER,
  },

  /* 로그아웃 */
  logoutBtn: {
    marginTop: 32,
    marginHorizontal: 16,
    paddingVertical: 14,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: "#E0E2E6",
    alignItems: "center",
  },
  logoutText: { fontSize: 15, fontWeight: "600", color: "#888" },
});
