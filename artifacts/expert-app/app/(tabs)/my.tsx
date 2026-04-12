import React, { useCallback, useRef, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  Image,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import * as ImagePicker from "expo-image-picker";
import { SafeAreaView } from "react-native-safe-area-context";
import { router, useFocusEffect } from "expo-router";
import { useAuth } from "@/contexts/AuthContext";
import { useNotifications } from "@/contexts/NotificationContext";
import { hs, vs, ms, useResponsive, DESKTOP_NAV_HEIGHT, CONTENT_MAX_WIDTH } from "@/utils/responsive";
import { getApiBaseUrl } from "@/utils/api";
import { ServicesPanel } from "@/components/panels/ServicesPanel";
import { BusinessInfoPanel } from "@/components/panels/BusinessInfoPanel";
import { ReviewsPanel } from "@/components/panels/ReviewsPanel";
import { Ionicons } from "@expo/vector-icons";

type CareerVerificationStatus = "pending" | "approved" | "rejected" | null;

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
  const { isDesktop } = useResponsive();
  const [profile, setProfile] = useState<ExpertProfile | null>(null);
  const [reviewCount, setReviewCount] = useState<number | null>(null);
  const [serviceCount, setServiceCount] = useState<number | null>(null);
  const [shopName, setShopName] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [avatarUploading, setAvatarUploading] = useState(false);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const [careerVerificationStatus, setCareerVerificationStatus] = useState<CareerVerificationStatus>(null);
  const [careerRejectionReason, setCareerRejectionReason] = useState<string | null>(null);

  const [isFocused, setIsFocused] = useState(true);
  const [activePanel, setActivePanel] = useState<null | "reviews" | "services" | "business-info">(null);
  const [bioEditMode, setBioEditMode] = useState(false);
  const [editingBio, setEditingBio] = useState("");
  const [bioSaving, setBioSaving] = useState(false);
  useFocusEffect(
    useCallback(() => {
      setIsFocused(true);
      return () => setIsFocused(false);
    }, [])
  );

  useFocusEffect(
    useCallback(() => {
      async function load() {
        if (!token) { setLoading(false); return; }
        setLoading(true);
        try {
          const [reviewRes, meRes, svcRes, cvRes] = await Promise.all([
            fetch(`${BASE_URL}/expert/reviews`, { headers: { Authorization: `Bearer ${token}` } }),
            fetch(`${BASE_URL}/expert/me`, { headers: { Authorization: `Bearer ${token}` } }),
            fetch(`${BASE_URL}/expert/services`, { headers: { Authorization: `Bearer ${token}` } }),
            fetch(`${BASE_URL}/expert/career-verification/status`, { headers: { Authorization: `Bearer ${token}` } }),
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
          if (cvRes.ok) {
            const d = await cvRes.json() as { status: string | null; request: { rejectionReason?: string | null } | null };
            setCareerVerificationStatus((d.status ?? null) as CareerVerificationStatus);
            setCareerRejectionReason(d.request?.rejectionReason ?? null);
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

  const openAvatarPicker = async () => {
    if (Platform.OS !== "web") {
      const { status } = await ImagePicker.requestMediaLibraryPermissionsAsync();
      if (status !== "granted") {
        Alert.alert("권한 필요", "사진 라이브러리 접근 권한이 필요합니다.");
        return;
      }
      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ImagePicker.MediaTypeOptions.Images,
        quality: 0.8,
        base64: true,
      });
      if (result.canceled || !result.assets[0]) return;
      const asset = result.assets[0];
      const base64 = asset.base64;
      const mimeType = asset.mimeType ?? "image/jpeg";
      setAvatarUploading(true);
      try {
        const uploadRes = await fetch(`${BASE_URL}/expert/upload`, {
          method: "POST",
          headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
          body: JSON.stringify({ data: base64, mimeType }),
        });
        if (!uploadRes.ok) return;
        const { url } = await uploadRes.json() as { url: string };
        const patchRes = await fetch(`${BASE_URL}/expert/profile`, {
          method: "PATCH",
          headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
          body: JSON.stringify({ profileImageUrl: url }),
        });
        if (patchRes.ok) {
          setProfile((prev) => prev ? { ...prev, profileImageUrl: url } : prev);
        }
      } finally {
        setAvatarUploading(false);
      }
      return;
    }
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
            headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
            body: JSON.stringify({ data: base64, mimeType: file.type }),
          });
          if (!uploadRes.ok) return;
          const { url } = await uploadRes.json() as { url: string };
          const patchRes = await fetch(`${BASE_URL}/expert/profile`, {
            method: "PATCH",
            headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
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

  const CareerVerificationButton = ({ style }: { style?: object }) => {
    if (careerVerificationStatus === "approved") {
      return (
        <View style={[cvStyles.badge, cvStyles.approvedBadge, style]}>
          <Text style={[cvStyles.badgeTxt, { color: "#166534" }]}>✓ 경력이 인증되었습니다</Text>
        </View>
      );
    }
    if (careerVerificationStatus === "pending") {
      return (
        <View style={[cvStyles.badge, cvStyles.pendingBadge, style, { flexDirection: "row", alignItems: "center", gap: 4 }]}>
          <Ionicons name="hourglass-outline" size={ms(13)} color="#B45309" />
          <Text style={[cvStyles.badgeTxt, { color: "#B45309" }]}>경력 인증 심사 중</Text>
        </View>
      );
    }
    if (careerVerificationStatus === "rejected") {
      return (
        <View style={{ gap: vs(6) }}>
          <View style={[cvStyles.badge, cvStyles.rejectedBadge, style]}>
            <Text style={[cvStyles.badgeTxt, { color: "#DC2626" }]}>✕ 경력 인증 반려됨</Text>
          </View>
          {!!careerRejectionReason && (
            <Text style={cvStyles.rejectionReason}>{careerRejectionReason}</Text>
          )}
          <Pressable style={[cvStyles.actionBtn, style]} onPress={() => router.push("/career-verification" as never)}>
            <Text style={cvStyles.actionBtnTxt}>재신청하기</Text>
          </Pressable>
        </View>
      );
    }
    return (
      <Pressable style={[cvStyles.actionBtn, style]} onPress={() => router.push("/career-verification" as never)}>
        <Text style={cvStyles.actionBtnTxt}>경력 인증 신청하기</Text>
      </Pressable>
    );
  };

  const AvatarSection = ({ size = 80 }: { size?: number }) => (
    <Pressable onPress={openAvatarPicker} style={{ position: "relative", marginBottom: isDesktop ? 0 : vs(4) }}>
      <View style={[styles.avatarWrap, { width: size, height: size, borderRadius: size / 2 }]}>
        {avatarUploading ? (
          <View style={[styles.avatarWrap, styles.avatarOverlay, { width: size, height: size, borderRadius: size / 2 }]}>
            <ActivityIndicator color="#fff" />
          </View>
        ) : (
          <Image
            source={profileImageUrl ? { uri: profileImageUrl } : PLACEHOLDER}
            style={{ width: size, height: size }}
            resizeMode="cover"
          />
        )}
      </View>
      <View style={[styles.cameraBtn, isDesktop && { width: 32, height: 32, borderRadius: 16, bottom: 2, right: 2 }]}>
        <Image source={ICON_CAMERA} style={[{ tintColor: "#fff" } as any, isDesktop ? { width: 16, height: 16 } : styles.cameraIcon]} resizeMode="contain" />
      </View>
    </Pressable>
  );

  const MENU_ITEMS = [
    {
      icon: ICON_REVIEW,
      title: "리뷰 관리",
      sub: "리뷰 확인 및 수정 요청",
      badge: reviewCount !== null ? `${reviewCount}개` : "—",
      onPress: () => isDesktop ? setActivePanel("reviews") : router.push("/reviews"),
    },
    {
      icon: ICON_SERVICE,
      title: "제공 서비스 관리",
      sub: "서비스 추가 및 수정",
      badge: serviceCount !== null ? `${serviceCount}개` : "—",
      onPress: () => isDesktop ? setActivePanel("services") : router.push("/services"),
    },
    {
      icon: ICON_LOCATION,
      title: "영업 정보",
      sub: "위치·영업시간 설정",
      badge: shopName ?? "추가하기",
      onPress: () => isDesktop ? setActivePanel("business-info") : router.push("/business-info"),
    },
  ];

  const saveBio = async () => {
    if (!token) return;
    setBioSaving(true);
    try {
      const res = await fetch(`${BASE_URL}/expert/profile`, {
        method: "PATCH",
        headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
        body: JSON.stringify({ bio: editingBio }),
      });
      if (res.ok) {
        setProfile((prev) => prev ? { ...prev, bio: editingBio } : prev);
        setBioEditMode(false);
      }
    } finally {
      setBioSaving(false);
    }
  };

  /* ── Desktop layout ── */
  if (isDesktop) {
    return (
      <View
        style={{
          position: "fixed" as any,
          top: DESKTOP_NAV_HEIGHT,
          left: 0, right: 0, bottom: 0,
          zIndex: 5,
          display: isFocused ? "flex" : ("none" as any),
          backgroundColor: "#F5F6F8",
          overflow: "auto" as any,
        }}
      >
        <View style={dStyles.outer}>
          {/* 페이지 타이틀 */}
          <Text style={dStyles.pageTitle}>MY</Text>

          {loading ? (
            <View style={dStyles.loadingBox}>
              <ActivityIndicator color={PRIMARY} size="large" />
            </View>
          ) : (
            <>
              {/* ── 상단: compact 프로필 스트립 ── */}
              <View style={dStyles.profileStrip}>
                <AvatarSection size={72} />
                <View style={dStyles.stripInfo}>
                  <View style={dStyles.stripNameRow}>
                    <Text style={dStyles.stripName}>{expertName} 전문가</Text>
                    {isRegistered && careerYears !== null && (
                      <View style={dStyles.careerPill}>
                        <Image source={ICON_VERIFIED} style={{ width: 13, height: 13 }} resizeMode="contain" />
                        <Text style={dStyles.careerPillTxt}>경력 {careerYears}년</Text>
                      </View>
                    )}
                  </View>
                  {bioEditMode ? (
                    <View style={dStyles.bioEditWrap}>
                      <TextInput
                        style={dStyles.bioTextarea}
                        value={editingBio}
                        onChangeText={setEditingBio}
                        multiline
                        numberOfLines={3}
                        maxLength={100}
                        editable={!bioSaving}
                        onKeyPress={(e: any) => {
                          if (e.nativeEvent.key === "Escape") {
                            setBioEditMode(false);
                          }
                        }}
                        autoFocus
                      />
                      <Text style={[dStyles.bioCounter, editingBio.length >= 100 && { color: "#E53E3E" }]}>
                        {editingBio.length}/100
                      </Text>
                      <View style={dStyles.bioEditActions}>
                        <Pressable
                          style={[dStyles.bioSaveBtn, bioSaving && { opacity: 0.6 }]}
                          onPress={saveBio}
                          disabled={bioSaving}
                        >
                          {bioSaving ? (
                            <ActivityIndicator color="#fff" size="small" />
                          ) : (
                            <Text style={dStyles.bioSaveBtnTxt}>저장</Text>
                          )}
                        </Pressable>
                        <Pressable
                          style={dStyles.bioCancelBtn}
                          onPress={() => setBioEditMode(false)}
                          disabled={bioSaving}
                        >
                          <Text style={dStyles.bioCancelBtnTxt}>취소</Text>
                        </Pressable>
                      </View>
                    </View>
                  ) : profile?.bio ? (
                    <Text style={dStyles.stripBio} numberOfLines={2}>{profile.bio}</Text>
                  ) : !isRegistered ? (
                    <Text style={dStyles.stripBioEmpty}>소개가 없습니다. 전문가 정보를 등록해주세요.</Text>
                  ) : null}
                </View>
                <View style={dStyles.stripActions}>
                  <Pressable
                    style={dStyles.editBtn}
                    onPress={() => {
                      if (isRegistered) {
                        setEditingBio(profile?.bio ?? "");
                        setBioEditMode(true);
                      } else {
                        router.push("/expert-profile");
                      }
                    }}
                  >
                    <Text style={dStyles.editBtnTxt}>{isRegistered ? "소개 수정" : "+ 정보 등록"}</Text>
                  </Pressable>
                  <CareerVerificationButton style={{ alignSelf: "stretch" }} />
                  <Pressable
                    style={dStyles.logoutBtn}
                    onPress={async () => { await logout(); router.replace("/login"); }}
                  >
                    <Text style={dStyles.logoutTxt}>로그아웃</Text>
                  </Pressable>
                </View>
              </View>

              {/* ── 하단: 설정 영역 ── */}
              <View style={dStyles.settingsArea}>
                {activePanel === "reviews" ? (
                  <ReviewsPanel onBack={() => setActivePanel(null)} />
                ) : activePanel === "services" ? (
                  <ServicesPanel onBack={() => setActivePanel(null)} />
                ) : activePanel === "business-info" ? (
                  <BusinessInfoPanel onBack={() => setActivePanel(null)} />
                ) : (
                  <>
                    <Text style={dStyles.menuSectionTitle}>설정</Text>
                    <View style={dStyles.menuGrid}>
                      {MENU_ITEMS.map((item) => (
                        <Pressable key={item.title} style={dStyles.menuCard} onPress={item.onPress}>
                          <View style={dStyles.menuIconWrap}>
                            <Image source={item.icon} style={dStyles.menuIcon} resizeMode="contain" />
                          </View>
                          <View style={dStyles.menuCardInfo}>
                            <Text style={dStyles.menuCardTitle}>{item.title}</Text>
                            <Text style={dStyles.menuCardSub}>{item.sub}</Text>
                          </View>
                          <View style={dStyles.menuCardBadgeWrap}>
                            <Text style={dStyles.menuCardBadgeTxt}>{item.badge}</Text>
                          </View>
                          <Text style={dStyles.menuChevron}>›</Text>
                        </Pressable>
                      ))}
                    </View>
                  </>
                )}
              </View>
            </>
          )}
        </View>
        <View style={{ height: 60 }} />
      </View>
    );
  }

  /* ── Mobile layout ── */
  return (
    <SafeAreaView style={styles.container} edges={["top"]}>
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
        {loading ? (
          <View style={[styles.profileCard, { alignItems: "center" }]}>
            <ActivityIndicator color={PRIMARY} />
          </View>
        ) : isRegistered ? (
          <View style={styles.profileCard}>
            <View style={styles.registeredTop}>
              <View style={{ flex: 1 }} />
              <Pressable onPress={() => router.push("/expert-profile")}>
                <Text style={styles.editText}>수정</Text>
              </Pressable>
            </View>
            <AvatarSection size={hs(80)} />
            <View style={styles.careerBadge}>
              <Image source={ICON_VERIFIED} style={styles.verifiedIcon} resizeMode="contain" />
              <Text style={styles.careerBadgeText}>경력 {careerYears}년</Text>
            </View>
            <Text style={styles.expertName}>{expertName} 전문가</Text>
            {!!profile?.bio && (
              <Text style={styles.bioText} numberOfLines={2}>{profile.bio}</Text>
            )}
            <CareerVerificationButton style={{ alignSelf: "stretch" }} />
          </View>
        ) : (
          <View style={styles.profileCard}>
            <AvatarSection size={hs(80)} />
            <Text style={styles.expertName}>{expertName} 전문가</Text>
            <Pressable style={styles.registerBtn} onPress={() => router.push("/expert-profile")}>
              <Text style={styles.registerBtnText}>+ 소개 등록하기</Text>
            </Pressable>
            <CareerVerificationButton style={{ alignSelf: "stretch" }} />
          </View>
        )}

        <View style={styles.divider} />

        <View style={styles.menuList}>
          {MENU_ITEMS.map((item, i) => (
            <React.Fragment key={item.title}>
              <Pressable style={styles.menuItem} onPress={item.onPress}>
                <View style={styles.menuIconWrap}>
                  <Image source={item.icon} style={styles.menuIcon} resizeMode="contain" />
                </View>
                <View style={styles.menuInfo}>
                  <Text style={styles.menuTitle}>{item.title}</Text>
                  <Text style={styles.menuSub}>{item.sub}</Text>
                </View>
                <View style={styles.menuBadge}>
                  <Text style={styles.menuBadgeText}>{item.badge}</Text>
                </View>
              </Pressable>
              {i < MENU_ITEMS.length - 1 && <View style={styles.menuDivider} />}
            </React.Fragment>
          ))}
        </View>

        <Pressable
          style={styles.logoutBtn}
          onPress={async () => { await logout(); router.replace("/login"); }}
        >
          <Text style={styles.logoutText}>로그아웃</Text>
        </Pressable>
      </ScrollView>
    </SafeAreaView>
  );
}

/* ── Mobile styles ── */
const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: "#fff" },
  header: {
    flexDirection: "row", alignItems: "center", justifyContent: "space-between",
    paddingHorizontal: hs(20), paddingVertical: vs(14), backgroundColor: "#fff",
  },
  logo: { width: hs(72), height: vs(28) },
  headerRight: { flexDirection: "row", alignItems: "center", gap: hs(12) },
  inquiryBtn: {
    paddingHorizontal: hs(8), paddingVertical: vs(3),
    borderRadius: hs(20), borderWidth: 1, borderColor: PRIMARY,
  },
  inquiryBtnText: { fontSize: ms(11), fontWeight: "600", color: PRIMARY },
  bellIcon: { width: hs(22), height: vs(22) },
  badge: {
    position: "absolute", top: -5, right: -6,
    minWidth: hs(16), height: vs(16),
    borderRadius: hs(8), backgroundColor: "#FF3B30",
    alignItems: "center", justifyContent: "center",
    paddingHorizontal: hs(3),
  },
  badgeText: { fontSize: ms(10), color: "#fff", fontWeight: "700" },
  scroll: { paddingBottom: vs(120) },
  profileCard: {
    marginHorizontal: hs(16), marginTop: vs(12), marginBottom: vs(20),
    borderWidth: 1, borderColor: BORDER, borderRadius: hs(16),
    paddingVertical: vs(24), paddingHorizontal: hs(20),
    alignItems: "center", gap: vs(10), backgroundColor: "#fff",
  },
  registeredTop: {
    flexDirection: "row", alignSelf: "stretch",
    alignItems: "center", marginBottom: vs(-4),
  },
  editText: { fontSize: ms(14), fontWeight: "600", color: PRIMARY },
  avatarWrap: {
    overflow: "hidden", backgroundColor: "#E4E6EA",
  },
  avatarOverlay: {
    position: "absolute", top: 0, left: 0,
    backgroundColor: "rgba(0,0,0,0.4)",
    alignItems: "center", justifyContent: "center",
  },
  cameraBtn: {
    position: "absolute", bottom: 0, right: -2,
    width: hs(26), height: hs(26), borderRadius: hs(13),
    backgroundColor: PRIMARY,
    alignItems: "center", justifyContent: "center",
    borderWidth: 2, borderColor: "#fff",
  },
  cameraIcon: { width: hs(13), height: hs(13) },
  careerBadge: {
    flexDirection: "row", alignItems: "center",
    backgroundColor: "#E8F7EE", borderRadius: hs(20),
    paddingHorizontal: hs(12), paddingVertical: vs(5), gap: hs(5),
  },
  verifiedIcon: { width: hs(16), height: vs(16) },
  careerBadgeText: { fontSize: ms(13), fontWeight: "700", color: PRIMARY },
  expertName: { fontSize: ms(18), fontWeight: "700", color: TEXT_MAIN },
  bioText: { fontSize: ms(13), color: TEXT_SUB, textAlign: "center", lineHeight: ms(20), paddingHorizontal: hs(4) },
  registerBtn: {
    backgroundColor: PRIMARY, borderRadius: hs(8),
    paddingHorizontal: hs(20), paddingVertical: vs(10), marginTop: vs(4),
  },
  registerBtnText: { fontSize: ms(14), fontWeight: "600", color: "#fff" },
  divider: { height: vs(8), backgroundColor: "#F5F6F8", marginBottom: vs(4) },
  menuList: { paddingHorizontal: hs(16) },
  menuItem: { flexDirection: "row", alignItems: "center", paddingVertical: vs(18), gap: hs(14) },
  menuIconWrap: {
    width: hs(48), height: hs(48), borderRadius: hs(12),
    backgroundColor: "#F5F6F8", alignItems: "center", justifyContent: "center", flexShrink: 0,
  },
  menuIcon: { width: hs(32), height: hs(32) },
  menuInfo: { flex: 1, gap: vs(3) },
  menuTitle: { fontSize: ms(16), fontWeight: "700", color: TEXT_MAIN },
  menuSub: { fontSize: ms(13), color: TEXT_SUB },
  menuBadge: {
    backgroundColor: "#E8F7EE", borderRadius: hs(20),
    paddingHorizontal: hs(12), paddingVertical: vs(5), flexShrink: 0,
  },
  menuBadgeText: { fontSize: ms(13), fontWeight: "600", color: PRIMARY },
  menuDivider: { height: StyleSheet.hairlineWidth, backgroundColor: BORDER },
  logoutBtn: {
    marginTop: vs(32), marginHorizontal: hs(16),
    paddingVertical: vs(14), borderRadius: hs(10),
    borderWidth: 1, borderColor: "#E0E2E6", alignItems: "center",
  },
  logoutText: { fontSize: ms(15), fontWeight: "600", color: "#888" },
});

/* ── Desktop styles ── */
const dStyles = StyleSheet.create({
  outer: {
    alignSelf: "center",
    width: "100%",
    maxWidth: CONTENT_MAX_WIDTH,
    paddingHorizontal: 40,
    paddingTop: 36,
  },
  pageTitle: { fontSize: 26, fontWeight: "800", color: "#131415", marginBottom: 28 },
  loadingBox: { alignItems: "center", paddingVertical: 80 },

  /* Compact profile strip */
  profileStrip: {
    flexDirection: "row",
    alignItems: "center",
    gap: 20,
    backgroundColor: "#fff",
    borderRadius: 20,
    borderWidth: 1,
    borderColor: "#E5E8EE",
    paddingVertical: 22,
    paddingHorizontal: 28,
    marginBottom: 24,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.05,
    shadowRadius: 10,
  },
  stripInfo: { flex: 1, gap: 6 },
  stripNameRow: { flexDirection: "row", alignItems: "center", gap: 10 },
  stripName: { fontSize: 20, fontWeight: "800", color: TEXT_MAIN },
  careerPill: {
    flexDirection: "row", alignItems: "center", gap: 5,
    backgroundColor: "#E8F7EE", borderRadius: 20,
    paddingHorizontal: 10, paddingVertical: 4,
  },
  careerPillTxt: { fontSize: 12, fontWeight: "700", color: PRIMARY },
  stripBio: { fontSize: 14, color: TEXT_SUB, lineHeight: 20 },
  stripBioEmpty: { fontSize: 13, color: "#BBBBBB", fontStyle: "italic" },
  bioEditWrap: { marginTop: 4, flex: 1 },
  bioTextarea: {
    borderWidth: 1, borderColor: "#CCCCCC", borderRadius: 8,
    paddingHorizontal: 10, paddingVertical: 8,
    fontSize: 14, color: TEXT_MAIN, lineHeight: 20,
    minHeight: 72, backgroundColor: "#fff",
    textAlignVertical: "top" as any,
  },
  bioCounter: { fontSize: 12, color: "#AAA", textAlign: "right" as any, marginTop: 4 },
  bioEditActions: { flexDirection: "row", gap: 8, marginTop: 8 },
  bioSaveBtn: {
    paddingHorizontal: 16, paddingVertical: 7,
    borderRadius: 16, backgroundColor: PRIMARY,
    minWidth: 56, alignItems: "center", justifyContent: "center",
  },
  bioSaveBtnTxt: { fontSize: 13, fontWeight: "600", color: "#fff" },
  bioCancelBtn: {
    paddingHorizontal: 16, paddingVertical: 7,
    borderRadius: 16, borderWidth: 1, borderColor: "#DDD",
    backgroundColor: "#fff",
  },
  bioCancelBtnTxt: { fontSize: 13, fontWeight: "600", color: "#888" },
  stripActions: { flexDirection: "row", alignItems: "center", gap: 10, flexShrink: 0 },
  editBtn: {
    paddingHorizontal: 16, paddingVertical: 8,
    borderRadius: 20,
    backgroundColor: "#E8F7EE",
  },
  editBtnTxt: { fontSize: 13, fontWeight: "600", color: PRIMARY },
  logoutBtn: {
    paddingHorizontal: 16, paddingVertical: 8,
    borderRadius: 20,
    borderWidth: 1, borderColor: "#DDD",
    backgroundColor: "#fff",
  },
  logoutTxt: { fontSize: 13, fontWeight: "600", color: "#999" },

  /* Settings area */
  settingsArea: { minHeight: 400 },
  menuSectionTitle: { fontSize: 17, fontWeight: "700", color: TEXT_MAIN, marginBottom: 14 },
  menuGrid: {
    flexDirection: "row",
    gap: 16,
  },
  menuCard: {
    flex: 1,
    flexDirection: "column",
    alignItems: "flex-start",
    backgroundColor: "#fff",
    borderRadius: 18,
    borderWidth: 1,
    borderColor: "#E5E8EE",
    padding: 22,
    gap: 12,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.05,
    shadowRadius: 8,
  },
  menuIconWrap: {
    width: 52, height: 52,
    borderRadius: 14,
    backgroundColor: "#F0FAF4",
    alignItems: "center", justifyContent: "center",
    flexShrink: 0,
  },
  menuIcon: { width: 30, height: 30 },
  menuCardInfo: { flex: 1, gap: 3 },
  menuCardTitle: { fontSize: 16, fontWeight: "700", color: TEXT_MAIN },
  menuCardSub: { fontSize: 13, color: TEXT_SUB, lineHeight: 18 },
  menuCardBadgeWrap: {
    backgroundColor: "#E8F7EE",
    borderRadius: 20,
    paddingHorizontal: 12, paddingVertical: 5,
  },
  menuCardBadgeTxt: { fontSize: 13, fontWeight: "700", color: PRIMARY },
  menuChevron: { fontSize: 20, color: "#CCC", lineHeight: 24, alignSelf: "flex-end" },
});

const cvStyles = StyleSheet.create({
  badge: {
    borderRadius: hs(20),
    paddingHorizontal: hs(14),
    paddingVertical: vs(6),
    alignItems: "center",
    justifyContent: "center",
  },
  approvedBadge: { backgroundColor: "#DCFCE7" },
  pendingBadge: { backgroundColor: "#FEF3C7" },
  rejectedBadge: { backgroundColor: "#FEE2E2" },
  badgeTxt: { fontSize: ms(13), fontWeight: "700" },
  rejectionReason: { fontSize: ms(12), color: "#888", textAlign: "center" },
  actionBtn: {
    backgroundColor: PRIMARY,
    borderRadius: hs(10),
    paddingHorizontal: hs(16),
    paddingVertical: vs(10),
    alignItems: "center",
  },
  actionBtnTxt: { fontSize: ms(14), fontWeight: "700", color: "#fff" },
});
