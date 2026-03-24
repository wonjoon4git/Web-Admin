import React, { useCallback, useRef, useState } from "react";
import {
  ActivityIndicator,
  Image,
  Keyboard,
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableWithoutFeedback,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { router, useFocusEffect } from "expo-router";
import { useAuth } from "@/contexts/AuthContext";
import { useNotifications } from "@/contexts/NotificationContext";

const PRIMARY = "#2DB25E";
const BORDER = "#EBEBEB";
const TEXT_MAIN = "#111111";
const TEXT_SUB = "#888888";
const BASE_URL = `https://${process.env.EXPO_PUBLIC_DOMAIN}/api/app`;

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
  const [inquiryVisible, setInquiryVisible] = useState(false);
  const [inquiryTitle, setInquiryTitle] = useState("");
  const [inquiryContent, setInquiryContent] = useState("");
  const [inquirySending, setInquirySending] = useState(false);
  const [inquiryDone, setInquiryDone] = useState(false);
  const [inquiryError, setInquiryError] = useState("");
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
        <Image source={ICON_CAMERA} style={styles.cameraIcon} resizeMode="contain" tintColor="#fff" />
      </View>
    </Pressable>
  );

  async function sendInquiry() {
    if (!inquiryTitle.trim() || !inquiryContent.trim()) {
      setInquiryError("제목과 내용을 모두 입력해주세요.");
      return;
    }
    setInquirySending(true);
    setInquiryError("");
    try {
      const res = await fetch(`${BASE_URL}/expert/inquiries`, {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
        body: JSON.stringify({ title: inquiryTitle.trim(), content: inquiryContent.trim() }),
      });
      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        setInquiryError((err as any).error || "전송에 실패했습니다.");
      } else {
        setInquiryDone(true);
      }
    } catch {
      setInquiryError("네트워크 오류가 발생했습니다.");
    } finally {
      setInquirySending(false);
    }
  }

  function closeInquiry() {
    setInquiryVisible(false);
    setInquiryTitle("");
    setInquiryContent("");
    setInquiryError("");
    setInquiryDone(false);
  }

  return (
    <SafeAreaView style={styles.container} edges={["top"]}>
      {/* HEADER */}
      <View style={styles.header}>
        <Image source={ICON_LOGO} style={styles.logo} resizeMode="contain" />
        <View style={styles.headerRight}>
          <Pressable
            hitSlop={8}
            onPress={() => { setInquiryVisible(true); setInquiryDone(false); }}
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

      {/* 문의하기 모달 */}
      <Modal visible={inquiryVisible} transparent animationType="fade" onRequestClose={closeInquiry}>
        <TouchableWithoutFeedback onPress={Keyboard.dismiss}>
          <View style={styles.modalOverlay}>
            <KeyboardAvoidingView behavior={Platform.OS === "ios" ? "padding" : "height"} style={{ width: "100%" }}>
              <TouchableWithoutFeedback>
                <View style={styles.modalCard}>
                  <Text style={styles.modalTitle}>관리자에게 문의</Text>
                  {inquiryDone ? (
                    <>
                      <Text style={styles.doneText}>문의가 접수되었습니다.{"\n"}빠른 시일 내에 답변 드리겠습니다.</Text>
                      <Pressable style={styles.submitBtn} onPress={closeInquiry}>
                        <Text style={styles.submitBtnText}>닫기</Text>
                      </Pressable>
                    </>
                  ) : (
                    <>
                      <Text style={styles.inputLabel}>제목</Text>
                      <TextInput
                        style={styles.textInput}
                        placeholder="문의 제목을 입력해주세요"
                        placeholderTextColor="#AAAAAA"
                        value={inquiryTitle}
                        onChangeText={setInquiryTitle}
                        maxLength={100}
                        returnKeyType="next"
                      />
                      <Text style={styles.inputLabel}>내용</Text>
                      <TextInput
                        style={[styles.textInput, styles.textArea]}
                        placeholder="문의 내용을 자세히 입력해주세요"
                        placeholderTextColor="#AAAAAA"
                        value={inquiryContent}
                        onChangeText={setInquiryContent}
                        multiline
                        numberOfLines={5}
                        textAlignVertical="top"
                        maxLength={1000}
                      />
                      {!!inquiryError && <Text style={styles.errorText}>{inquiryError}</Text>}
                      <View style={styles.modalBtns}>
                        <Pressable style={styles.cancelBtn} onPress={closeInquiry} disabled={inquirySending}>
                          <Text style={styles.cancelBtnText}>취소</Text>
                        </Pressable>
                        <Pressable style={[styles.submitBtn, { flex: 1 }]} onPress={sendInquiry} disabled={inquirySending}>
                          {inquirySending
                            ? <ActivityIndicator color="#fff" size="small" />
                            : <Text style={styles.submitBtnText}>문의 보내기</Text>
                          }
                        </Pressable>
                      </View>
                    </>
                  )}
                </View>
              </TouchableWithoutFeedback>
            </KeyboardAvoidingView>
          </View>
        </TouchableWithoutFeedback>
      </Modal>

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
    paddingHorizontal: 20,
    paddingVertical: 14,
    backgroundColor: "#fff",
  },
  logo: { width: 72, height: 28 },
  headerRight: { flexDirection: "row", alignItems: "center", gap: 12 },
  inquiryBtn: {
    paddingHorizontal: 12,
    paddingVertical: 5,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: PRIMARY,
  },
  inquiryBtnText: { fontSize: 13, fontWeight: "600", color: PRIMARY },

  bellIcon: { width: 22, height: 22 },
  badge: {
    position: "absolute",
    top: -5,
    right: -6,
    minWidth: 16,
    height: 16,
    borderRadius: 8,
    backgroundColor: "#FF3B30",
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 3,
  },
  badgeText: { fontSize: 10, color: "#fff", fontWeight: "700" },

  scroll: { paddingBottom: 40 },

  /* ── 프로필 카드 공통 ── */
  profileCard: {
    marginHorizontal: 16,
    marginTop: 12,
    marginBottom: 20,
    borderWidth: 1,
    borderColor: BORDER,
    borderRadius: 16,
    paddingVertical: 24,
    paddingHorizontal: 20,
    alignItems: "center",
    gap: 10,
    backgroundColor: "#fff",
  },

  /* 등록 완료 카드 — 상단 수정 버튼 행 */
  registeredTop: {
    flexDirection: "row",
    alignSelf: "stretch",
    alignItems: "center",
    marginBottom: -4,
  },
  editText: { fontSize: 14, fontWeight: "600", color: PRIMARY },

  /* 아바타 */
  avatarPressable: { position: "relative", marginBottom: 4 },
  avatarWrap: {
    width: 80,
    height: 80,
    borderRadius: 40,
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
  avatar: { width: 80, height: 80 },
  cameraBtn: {
    position: "absolute",
    bottom: 0,
    right: -2,
    width: 26,
    height: 26,
    borderRadius: 13,
    backgroundColor: PRIMARY,
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 2,
    borderColor: "#fff",
  },
  cameraIcon: { width: 13, height: 13 },

  /* 경력 배지 */
  careerBadge: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#E8F7EE",
    borderRadius: 20,
    paddingHorizontal: 12,
    paddingVertical: 5,
    gap: 5,
  },
  verifiedIcon: { width: 16, height: 16 },
  careerBadgeText: { fontSize: 13, fontWeight: "700", color: PRIMARY },

  expertName: { fontSize: 18, fontWeight: "700", color: TEXT_MAIN },
  bioText: {
    fontSize: 13,
    color: TEXT_SUB,
    textAlign: "center",
    lineHeight: 20,
    paddingHorizontal: 4,
  },

  /* 미등록 카드 — 등록 버튼 */
  registerBtn: {
    backgroundColor: PRIMARY,
    borderRadius: 8,
    paddingHorizontal: 20,
    paddingVertical: 10,
    marginTop: 4,
  },
  registerBtnText: { fontSize: 14, fontWeight: "600", color: "#fff" },

  divider: { height: 8, backgroundColor: "#F5F6F8", marginBottom: 4 },

  /* 메뉴 */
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
  menuBadge: {
    backgroundColor: "#E8F7EE",
    borderRadius: 20,
    paddingHorizontal: 12,
    paddingVertical: 5,
    flexShrink: 0,
  },
  menuBadgeText: { fontSize: 13, fontWeight: "600", color: PRIMARY },
  menuDivider: { height: StyleSheet.hairlineWidth, backgroundColor: BORDER },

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

  /* 문의 모달 */
  modalOverlay: {
    flex: 1,
    backgroundColor: "rgba(0,0,0,0.45)",
    justifyContent: "center",
    alignItems: "center",
    paddingHorizontal: 20,
  },
  modalCard: {
    backgroundColor: "#fff",
    borderRadius: 20,
    padding: 24,
    width: "100%",
    gap: 10,
  },
  modalTitle: { fontSize: 17, fontWeight: "700", color: TEXT_MAIN, marginBottom: 4 },
  inputLabel: { fontSize: 13, fontWeight: "600", color: TEXT_SUB, marginTop: 4 },
  textInput: {
    borderWidth: 1,
    borderColor: BORDER,
    borderRadius: 10,
    paddingHorizontal: 14,
    paddingVertical: 10,
    fontSize: 14,
    color: TEXT_MAIN,
    backgroundColor: "#FAFAFA",
  },
  textArea: { height: 110, paddingTop: 10 },
  errorText: { fontSize: 12, color: "#E53935" },
  doneText: { fontSize: 15, color: TEXT_MAIN, textAlign: "center", lineHeight: 24, marginVertical: 12 },
  modalBtns: { flexDirection: "row", gap: 10, marginTop: 6 },
  cancelBtn: {
    flex: 1,
    paddingVertical: 13,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: BORDER,
    alignItems: "center",
  },
  cancelBtnText: { fontSize: 15, fontWeight: "600", color: TEXT_SUB },
  submitBtn: {
    paddingVertical: 13,
    borderRadius: 12,
    backgroundColor: PRIMARY,
    alignItems: "center",
    justifyContent: "center",
  },
  submitBtnText: { fontSize: 15, fontWeight: "700", color: "#fff" },
});
