import React, { useCallback, useRef, useState } from "react";
import {
  ActivityIndicator,
  Image,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { router, useFocusEffect } from "expo-router";
import { useAuth } from "@/contexts/AuthContext";
import { useNotifications } from "@/contexts/NotificationContext";
import { hs, vs, ms } from "@/utils/responsive";
import { getApiBaseUrl } from "@/utils/api";

const PRIMARY = "#2DB25E";
const BORDER = "#EBEBEB";
const TEXT_MAIN = "#111111";
const TEXT_SUB = "#888888";
const BASE_URL = getApiBaseUrl();

const PLACEHOLDER = require("../../assets/images/icon-profile-placeholder.png");
const ICON_LOGO = require("../../assets/images/expert-logo.png");
const ICON_BELL = require("../../assets/images/expert-icon-bell.png");
const ICON_REVIEW = require("../../assets/images/my-icon-review.png");
const ICON_SERVICE = require("../../assets/images/my-icon-service.png");
const ICON_LOCATION = require("../../assets/images/my-icon-location.png");
const ICON_VERIFIED = require("../../assets/images/my-icon-verified.png");
const ICON_CAMERA = require("../../assets/images/icon-camera-plus.png");

const CURRENT_YEAR = new Date().getFullYear();

interface ExpertProfile {
  name: string;
  profileImageUrl: string | null;
  careerStartYear: number | null;
  bio: string | null;
  shop: unknown | null;
}

export default function MyScreen() {
  const { token, user, logout } = useAuth();
  const { unreadCount } = useNotifications();
  const [profile, setProfile] = useState<ExpertProfile | null>(null);
  const [reviewCount, setReviewCount] = useState<number | null>(null);
  const [serviceCount, setServiceCount] = useState<number | null>(null);
  const [shopName, setShopName] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [avatarUploading, setAvatarUploading] = useState(false);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  useFocusEffect(
    useCallback(() => {
      async function load() {
        if (!token) { setLoading(false); return; }
        setLoading(true);
        try {
          const [reviewRes, meRes, svcRes] = await Promise.all([
            fetch(`${BASE_URL}/expert/reviews`, { headers: { Authorization: `Bearer ${token}` } }),
            fetch(`${BASE_URL}/expert/me`, { headers: { Authorization: `Bearer ${token}` } }),
            fetch(`${BASE_URL}/expert/services`, { headers: { Authorization: `Bearer ${token}` } }),
          ]);
          if (meRes.ok) {
            const d = await meRes.json() as ExpertProfile & { shop: { name?: string } | null };
            setProfile(d);
            setShopName(d.shop?.name ?? null);
          }
          if (reviewRes.ok) {
            const d = await reviewRes.json() as { reviews: unknown[] };
            setReviewCount(d.reviews?.length ?? 0);
          }
          if (svcRes.ok) {
            const d = await svcRes.json() as { services: Array<{ isActive: boolean }> };
            setServiceCount(d.services?.filter(s => s.isActive).length ?? 0);
          }
        } catch {
          // ignore
        } finally {
          setLoading(false);
        }
      }
      load();
    }, [token])
  );

  const openAvatarPicker = () => {
    if (Platform.OS !== "web") return;
    if (!fileInputRef.current) {
      const el = document.createElement("input");
      el.type = "file";
      el.accept = "image/*";
      fileInputRef.current = el;
    }
    fileInputRef.current.value = "";
    fileInputRef.current.onchange = async (e) => {
      const file = (e.target as HTMLInputElement).files?.[0];
      if (!file) return;
      setAvatarUploading(true);
      const reader = new FileReader();
      reader.onload = async (ev) => {
        try {
          const base64 = (ev.target?.result as string).split(",")[1];
          const uploadRes = await fetch(`${BASE_URL}/expert/upload`, {
            method: "POST",
            headers: {
              Authorization: `Bearer ${token}`,
              "Content-Type": "application/json",
            },
            body: JSON.stringify({ data: base64, mimeType: file.type }),
          });
          if (!uploadRes.ok) return;
          const { url } = await uploadRes.json() as { url: string };
          const patchRes = await fetch(`${BASE_URL}/expert/profile`, {
            method: "PATCH",
            headers: {
              Authorization: `Bearer ${token}`,
              "Content-Type": "application/json",
            },
            body: JSON.stringify({ profileImageUrl: url }),
          });
          if (patchRes.ok) {
            setProfile((prev) => prev ? { ...prev, profileImageUrl: url } : prev);
          }
        } finally {
          setAvatarUploading(false);
        }
      };
      reader.readAsDataURL(file);
    };
    fileInputRef.current.click();
  };

  const isRegistered = !!(profile?.careerStartYear);
  const careerYears = profile?.careerStartYear ? CURRENT_YEAR - profile.careerStartYear : null;
  const profileImageUrl = profile?.profileImageUrl ?? null;
  const expertName = profile?.name ?? user?.name ?? "전문가";

  const AvatarSection = () => (
    <Pressable onPress={openAvatarPicker} style={styles.avatarPressable}>
      <View style={styles.avatarWrap}>
        {avatarUploading ? (
          <View style={[styles.avatarWrap, styles.avatarOverlay]}>
            <ActivityIndicator color="#fff" />
          </View>
        ) : (
          <Image
            source={profileImageUrl ? { uri: profileImageUrl } : PLACEHOLDER}
            style={styles.avatar}
            resizeMode="cover"
          />
        )}
      </View>
      <View style={styles.cameraBtn}>
        <Image source={ICON_CAMERA} style={[styles.cameraIcon, { tintColor: "#fff" }]} resizeMode="contain" />
      </View>
    </Pressable>
  );

  return (
    <SafeAreaView style={styles.container} edges={["top"]}>
      {/* HEADER */}
      <View style={styles.header}>
        <Image source={ICON_LOGO} style={styles.logo} resizeMode="contain" />
        <View style={styles.headerRight}>
          <Pressable
            hitSlop={8}
            onPress={() => router.push("/inquiries" as never)}
            style={styles.inquiryBtn}
          >
            <Text style={styles.inquiryBtnText}>문의</Text>
          </Pressable>
          <Pressable hitSlop={8} onPress={() => router.push("/notifications" as never)}>
            <View>
              <Image source={ICON_BELL} style={styles.bellIcon} resizeMode="contain" />
              {unreadCount > 0 && (
                <View style={styles.badge}>
                  <Text style={styles.badgeText}>{unreadCount > 99 ? "99+" : String(unreadCount)}</Text>
                </View>
              )}
            </View>
          </Pressable>
        </View>
      </View>

      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.scroll}>

        {/* PROFILE CARD */}
        {loading ? (
          <View style={[styles.profileCard, { alignItems: "center" }]}>
            <ActivityIndicator color={PRIMARY} />
          </View>
        ) : isRegistered ? (
          /* ── 등록 완료 카드 ── */
          <View style={styles.profileCard}>
            <View style={styles.registeredTop}>
              <View style={{ flex: 1 }} />
              <Pressable onPress={() => router.push("/expert-profile")}>
                <Text style={styles.editText}>수정</Text>
              </Pressable>
            </View>
            <AvatarSection />
            {/* 경력 배지 */}
            <View style={styles.careerBadge}>
              <Image source={ICON_VERIFIED} style={styles.verifiedIcon} resizeMode="contain" />
              <Text style={styles.careerBadgeText}>경력 {careerYears}년</Text>
            </View>
            <Text style={styles.expertName}>{expertName} 전문가</Text>
            {!!profile?.bio && (
              <Text style={styles.bioText} numberOfLines={2}>{profile.bio}</Text>
            )}
          </View>
        ) : (
          /* ── 미등록 카드 ── */
          <View style={styles.profileCard}>
            <AvatarSection />
            <Text style={styles.expertName}>{expertName} 전문가</Text>
            <Pressable
              style={styles.registerBtn}
              onPress={() => router.push("/expert-profile")}
            >
              <Text style={styles.registerBtnText}>+ 전문가 정보 등록하기</Text>
            </Pressable>
          </View>
        )}

        <View style={styles.divider} />

        {/* MENU ITEMS */}
        <View style={styles.menuList}>
          {/* 리뷰 관리 */}
          <Pressable style={styles.menuItem} onPress={() => router.push("/reviews")}>
            <View style={styles.menuIconWrap}>
              <Image source={ICON_REVIEW} style={styles.menuIcon} resizeMode="contain" />
            </View>
            <View style={styles.menuInfo}>
              <Text style={styles.menuTitle}>리뷰 관리</Text>
              <Text style={styles.menuSub}>리뷰 확인 및 수정 요청</Text>
            </View>
            <View style={styles.menuBadge}>
              <Text style={styles.menuBadgeText}>
                {reviewCount !== null ? `${reviewCount}개` : "—"}
              </Text>
            </View>
          </Pressable>

          <View style={styles.menuDivider} />

          {/* 제공 서비스 관리 */}
          <Pressable style={styles.menuItem} onPress={() => router.push("/services")}>
            <View style={styles.menuIconWrap}>
              <Image source={ICON_SERVICE} style={styles.menuIcon} resizeMode="contain" />
            </View>
            <View style={styles.menuInfo}>
              <Text style={styles.menuTitle}>제공 서비스 관리</Text>
              <Text style={styles.menuSub}>서비스 추가 및 수정</Text>
            </View>
            <View style={styles.menuBadge}>
              <Text style={styles.menuBadgeText}>
                {serviceCount !== null ? `${serviceCount}개` : "—"}
              </Text>
            </View>
          </Pressable>

          <View style={styles.menuDivider} />

          {/* 영업 정보 */}
          <Pressable style={styles.menuItem} onPress={() => router.push("/business-info")}>
            <View style={styles.menuIconWrap}>
              <Image source={ICON_LOCATION} style={styles.menuIcon} resizeMode="contain" />
            </View>
            <View style={styles.menuInfo}>
              <Text style={styles.menuTitle}>영업 정보</Text>
              <Text style={styles.menuSub}>위치·영업시간 설정</Text>
            </View>
            <View style={styles.menuBadge}>
              <Text style={styles.menuBadgeText}>
                {shopName ? shopName : "추가하기"}
              </Text>
            </View>
          </Pressable>
        </View>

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

  header: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: hs(20),
    paddingVertical: vs(14),
    backgroundColor: "#fff",
  },
  logo: { width: hs(72), height: vs(28) },
  headerRight: { flexDirection: "row", alignItems: "center", gap: hs(12) },
  inquiryBtn: {
    paddingHorizontal: hs(8),
    paddingVertical: vs(3),
    borderRadius: hs(20),
    borderWidth: 1,
    borderColor: PRIMARY,
  },
  inquiryBtnText: { fontSize: ms(11), fontWeight: "600", color: PRIMARY },

  bellIcon: { width: hs(22), height: vs(22) },
  badge: {
    position: "absolute",
    top: -5,
    right: -6,
    minWidth: hs(16),
    height: vs(16),
    borderRadius: hs(8),
    backgroundColor: "#FF3B30",
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: hs(3),
  },
  badgeText: { fontSize: ms(10), color: "#fff", fontWeight: "700" },

  scroll: { paddingBottom: vs(40) },

  /* ── 프로필 카드 공통 ── */
  profileCard: {
    marginHorizontal: hs(16),
    marginTop: vs(12),
    marginBottom: vs(20),
    borderWidth: 1,
    borderColor: BORDER,
    borderRadius: hs(16),
    paddingVertical: vs(24),
    paddingHorizontal: hs(20),
    alignItems: "center",
    gap: vs(10),
    backgroundColor: "#fff",
  },

  /* 등록 완료 카드 — 상단 수정 버튼 행 */
  registeredTop: {
    flexDirection: "row",
    alignSelf: "stretch",
    alignItems: "center",
    marginBottom: vs(-4),
  },
  editText: { fontSize: ms(14), fontWeight: "600", color: PRIMARY },

  /* 아바타 */
  avatarPressable: { position: "relative", marginBottom: vs(4) },
  avatarWrap: {
    width: hs(80),
    height: hs(80),
    borderRadius: hs(40),
    overflow: "hidden",
    backgroundColor: "#E4E6EA",
  },
  avatarOverlay: {
    position: "absolute",
    top: 0, left: 0,
    backgroundColor: "rgba(0,0,0,0.4)",
    alignItems: "center",
    justifyContent: "center",
  },
  avatar: { width: hs(80), height: hs(80) },
  cameraBtn: {
    position: "absolute",
    bottom: 0,
    right: -2,
    width: hs(26),
    height: hs(26),
    borderRadius: hs(13),
    backgroundColor: PRIMARY,
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 2,
    borderColor: "#fff",
  },
  cameraIcon: { width: hs(13), height: hs(13) },

  /* 경력 배지 */
  careerBadge: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#E8F7EE",
    borderRadius: hs(20),
    paddingHorizontal: hs(12),
    paddingVertical: vs(5),
    gap: hs(5),
  },
  verifiedIcon: { width: hs(16), height: vs(16) },
  careerBadgeText: { fontSize: ms(13), fontWeight: "700", color: PRIMARY },

  expertName: { fontSize: ms(18), fontWeight: "700", color: TEXT_MAIN },
  bioText: {
    fontSize: ms(13),
    color: TEXT_SUB,
    textAlign: "center",
    lineHeight: ms(20),
    paddingHorizontal: hs(4),
  },

  /* 미등록 카드 — 등록 버튼 */
  registerBtn: {
    backgroundColor: PRIMARY,
    borderRadius: hs(8),
    paddingHorizontal: hs(20),
    paddingVertical: vs(10),
    marginTop: vs(4),
  },
  registerBtnText: { fontSize: ms(14), fontWeight: "600", color: "#fff" },

  divider: { height: vs(8), backgroundColor: "#F5F6F8", marginBottom: vs(4) },

  /* 메뉴 */
  menuList: { paddingHorizontal: hs(16) },
  menuItem: {
    flexDirection: "row",
    alignItems: "center",
    paddingVertical: vs(18),
    gap: hs(14),
  },
  menuIconWrap: {
    width: hs(48),
    height: hs(48),
    borderRadius: hs(12),
    backgroundColor: "#F5F6F8",
    alignItems: "center",
    justifyContent: "center",
    flexShrink: 0,
  },
  menuIcon: { width: hs(32), height: hs(32) },
  menuInfo: { flex: 1, gap: vs(3) },
  menuTitle: { fontSize: ms(16), fontWeight: "700", color: TEXT_MAIN },
  menuSub: { fontSize: ms(13), color: TEXT_SUB },
  menuBadge: {
    backgroundColor: "#E8F7EE",
    borderRadius: hs(20),
    paddingHorizontal: hs(12),
    paddingVertical: vs(5),
    flexShrink: 0,
  },
  menuBadgeText: { fontSize: ms(13), fontWeight: "600", color: PRIMARY },
  menuDivider: { height: StyleSheet.hairlineWidth, backgroundColor: BORDER },

  /* 로그아웃 */
  logoutBtn: {
    marginTop: vs(32),
    marginHorizontal: hs(16),
    paddingVertical: vs(14),
    borderRadius: hs(10),
    borderWidth: 1,
    borderColor: "#E0E2E6",
    alignItems: "center",
  },
  logoutText: { fontSize: ms(15), fontWeight: "600", color: "#888" },

  /* 문의 모달 */
  modalOverlay: {
    flex: 1,
    backgroundColor: "rgba(0,0,0,0.45)",
    justifyContent: "center",
    alignItems: "center",
    paddingHorizontal: hs(20),
  },
  modalCard: {
    backgroundColor: "#fff",
    borderRadius: hs(20),
    paddingHorizontal: hs(24),
    paddingVertical: vs(24),
    width: "100%",
    gap: vs(10),
  },
  modalTitle: { fontSize: ms(17), fontWeight: "700", color: TEXT_MAIN, marginBottom: vs(4) },
  inputLabel: { fontSize: ms(13), fontWeight: "600", color: TEXT_SUB, marginTop: vs(4) },
  textInput: {
    borderWidth: 1,
    borderColor: BORDER,
    borderRadius: hs(10),
    paddingHorizontal: hs(14),
    paddingVertical: vs(10),
    fontSize: ms(14),
    color: TEXT_MAIN,
    backgroundColor: "#FAFAFA",
  },
  textArea: { height: vs(110), paddingTop: vs(10) },
  errorText: { fontSize: ms(12), color: "#E53935" },
  doneText: { fontSize: ms(15), color: TEXT_MAIN, textAlign: "center", lineHeight: ms(24), marginVertical: vs(12) },
  modalBtns: { flexDirection: "row", gap: hs(10), marginTop: vs(6) },
  cancelBtn: {
    flex: 1,
    paddingVertical: vs(13),
    borderRadius: hs(12),
    borderWidth: 1,
    borderColor: BORDER,
    alignItems: "center",
  },
  cancelBtnText: { fontSize: ms(15), fontWeight: "600", color: TEXT_SUB },
  submitBtn: {
    paddingVertical: vs(13),
    borderRadius: hs(12),
    backgroundColor: PRIMARY,
    alignItems: "center",
    justifyContent: "center",
  },
  submitBtnText: { fontSize: ms(15), fontWeight: "700", color: "#fff" },
});
