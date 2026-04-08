import React, { useState } from "react";
import {
  View,
  Text,
  Image,
  TextInput,
  StyleSheet,
  Pressable,
  KeyboardAvoidingView,
  Platform,
  Alert,
  ActivityIndicator,
  ScrollView,
} from "react-native";
import { ms, hs, vs } from "@/lib/scale";
import { router } from "expo-router";
import { Feather, Ionicons } from "@expo/vector-icons";
import * as WebBrowser from "expo-web-browser";
import * as Linking from "expo-linking";
import { PngIcon } from "@/components/PngIcon";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useAuth } from "@/contexts/AuthContext";
import { getOrigin } from "@/lib/api";
import Colors from "@/constants/colors";
import { useResponsive } from "@/lib/responsive";

/* ── Constants ─────────────────────────────────────────────── */
const KAKAO_REST_KEY = process.env.EXPO_PUBLIC_KAKAO_REST_API_KEY ?? "";
const FAKE_CODE = "123456";
const C = Colors.light;

/* ── Helpers ────────────────────────────────────────────────── */
function getKakaoRedirectUri(): string {
  if (Platform.OS === "web") {
    return `${window.location.origin}/customer-app/auth/kakao/callback`;
  }
  return Linking.createURL("auth/kakao/callback");
}

function generateOAuthState(): string {
  if (typeof crypto !== "undefined" && crypto.getRandomValues) {
    const arr = new Uint8Array(16);
    crypto.getRandomValues(arr);
    return Array.from(arr, (b) => b.toString(16).padStart(2, "0")).join("");
  }
  return Math.random().toString(36).slice(2) + Date.now().toString(36);
}

/* ── Static data ─────────────────────────────────────────────── */
const IMG = {
  logoIcon: require("@/assets/images/login-logo-icon.png"),
  logoText: require("@/assets/images/login-logo-text.png"),
  btnKakao: require("@/assets/images/login-btn-kakao.png"),
  btnNaver: require("@/assets/images/login-btn-naver.png"),
  btnApple: require("@/assets/images/login-btn-apple.png"),
  btnPhone: require("@/assets/images/login-btn-phone.png"),
};

const D_FEATURES = [
  { icon: "map-pin" as const, label: "내 주변 전문가 연결", desc: "지역 기반으로 가까운 수선 전문가를 찾아보세요" },
  { icon: "message-circle" as const, label: "1:1 채팅으로 상담", desc: "전문가와 직접 소통하며 맞춤 견적을 받으세요" },
  { icon: "package" as const, label: "간편 수선 접수", desc: "간단한 단계로 수선 요청을 시작하세요" },
];

type LoginView = "social" | "email" | "phone" | "phoneVerify";

/* ─────────────────────────────────────────────────────────────────
   DeskEmailForm — defined OUTSIDE main component so React
   never remounts it on state changes → TextInput stays focused
───────────────────────────────────────────────────────────────── */
function DeskEmailForm({
  email, setEmail,
  password, setPassword,
  loading, showPw, setShowPw,
  errorMsg, handleLogin,
}: {
  email: string; setEmail: (v: string) => void;
  password: string; setPassword: (v: string) => void;
  loading: boolean; showPw: boolean; setShowPw: (v: boolean) => void;
  errorMsg: string | null; handleLogin: () => void;
}) {
  return (
    <View style={desk.emailSection}>
      <View style={desk.inputWrap}>
        <Feather name="mail" size={16} color={C.textTertiary} style={desk.inputIcon} />
        <TextInput
          style={desk.input}
          placeholder="이메일 또는 아이디"
          placeholderTextColor={C.textTertiary}
          value={email}
          onChangeText={setEmail}
          autoCapitalize="none"
          keyboardType="email-address"
          textContentType="emailAddress"
        />
      </View>

      <View style={desk.inputWrap}>
        <Feather name="lock" size={16} color={C.textTertiary} style={desk.inputIcon} />
        <TextInput
          style={[desk.input, { paddingRight: 44 }]}
          placeholder="비밀번호"
          placeholderTextColor={C.textTertiary}
          value={password}
          onChangeText={setPassword}
          secureTextEntry={!showPw}
          textContentType="password"
        />
        <Pressable style={desk.eyeBtn} onPress={() => setShowPw(!showPw)}>
          <Feather name={showPw ? "eye-off" : "eye"} size={16} color={C.textTertiary} />
        </Pressable>
      </View>

      {errorMsg != null && (
        <View style={desk.errorBanner}>
          <Feather name="alert-circle" size={15} color="#B91C1C" style={{ marginTop: 1 }} />
          <Text style={desk.errorTxt}>{errorMsg}</Text>
        </View>
      )}

      <Pressable
        style={[desk.submitBtn, loading && { opacity: 0.7 }]}
        onPress={handleLogin}
        disabled={loading}
      >
        {loading ? (
          <ActivityIndicator color="#fff" size="small" />
        ) : (
          <Text style={desk.submitTxt}>로그인</Text>
        )}
      </Pressable>

      <Pressable style={desk.registerLink} onPress={() => router.push("/register")}>
        <Text style={desk.registerTxt}>
          계정이 없으신가요?{" "}
          <Text style={{ color: C.primary, fontWeight: "700" }}>회원가입</Text>
        </Text>
      </Pressable>
    </View>
  );
}

/* ── Card badge ────────────────────────────────────────────────── */
const DeskBadge = () => (
  <View style={desk.cardBadge}>
    <Feather name="user" size={12} color="#13A664" />
    <Text style={desk.cardBadgeText}>이용자 전용</Text>
  </View>
);

/* ═══════════════════════════════════════════════════════════════
   Main Screen
═══════════════════════════════════════════════════════════════ */
export default function LoginScreen() {
  const insets = useSafeAreaInsets();
  const { isDesktop } = useResponsive();
  const { login, loginWithKakaoCode, loginWithNaverCode } = useAuth();

  const [view, setView] = useState<LoginView>("social");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [kakaoLoading, setKakaoLoading] = useState(false);
  const [naverLoading, setNaverLoading] = useState(false);
  const [showPw, setShowPw] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [phoneNumber, setPhoneNumber] = useState("");
  const [verifyCode, setVerifyCode] = useState("");

  /* ── Handlers ── */
  const handleLogin = async () => {
    if (!email.trim() || !password.trim()) {
      setErrorMsg("이메일과 비밀번호를 입력해주세요.");
      return;
    }
    setErrorMsg(null);
    setLoading(true);
    try {
      await login(email.trim(), password);
      router.replace("/(tabs)");
    } catch (err) {
      const msg = err instanceof Error ? err.message : "로그인에 실패했습니다. 다시 시도해주세요.";
      setErrorMsg(msg);
    } finally {
      setLoading(false);
    }
  };

  const handleSendCode = () => {
    const digits = phoneNumber.replace(/[^0-9]/g, "");
    if (digits.length < 10) {
      setErrorMsg("올바른 휴대폰 번호를 입력해주세요.");
      return;
    }
    setErrorMsg(null);
    setVerifyCode("");
    setView("phoneVerify");
  };

  const handleVerifyPhone = () => {
    if (verifyCode !== FAKE_CODE) {
      setErrorMsg("인증번호가 올바르지 않습니다. 다시 확인해주세요.");
      return;
    }
    setErrorMsg("이 번호로 가입된 계정이 없습니다.\n이메일로 로그인하거나 회원가입을 진행해 주세요.");
  };

  const handleKakaoLogin = async () => {
    if (!KAKAO_REST_KEY) {
      Alert.alert("오류", "카카오 로그인 설정이 완료되지 않았습니다.");
      return;
    }
    const redirectUri = getKakaoRedirectUri();
    const state = generateOAuthState();
    const authUrl =
      `https://kauth.kakao.com/oauth/authorize` +
      `?client_id=${KAKAO_REST_KEY}` +
      `&redirect_uri=${encodeURIComponent(redirectUri)}` +
      `&response_type=code` +
      `&state=${state}`;

    if (Platform.OS === "web") {
      window.sessionStorage.setItem("kakao_oauth_state", state);
      window.location.href = authUrl;
      return;
    }

    setKakaoLoading(true);
    try {
      const result = await WebBrowser.openAuthSessionAsync(authUrl, redirectUri);
      if (result.type === "success") {
        const url = new URL(result.url);
        const code = url.searchParams.get("code");
        const returnedState = url.searchParams.get("state");
        const error = url.searchParams.get("error");
        if (error || !code) { Alert.alert("카카오 로그인", "로그인이 취소되었습니다."); return; }
        if (returnedState !== state) { Alert.alert("오류", "보안 검증에 실패했습니다. 다시 시도해주세요."); return; }
        const { isNewUser } = await loginWithKakaoCode(code, redirectUri);
        if (isNewUser) {
          router.replace({ pathname: "/auth/terms", params: { source: "kakao" } });
        } else {
          router.replace("/(tabs)");
        }
      }
    } catch (err) {
      Alert.alert("카카오 로그인 실패", err instanceof Error ? err.message : "다시 시도해주세요.");
    } finally {
      setKakaoLoading(false);
    }
  };

  const handleNaverLogin = async () => {
    setNaverLoading(true);
    try {
      const redirectUri = Platform.OS === "web"
        ? `${window.location.origin}/customer-app/auth/naver/callback`
        : Linking.createURL("auth/naver/callback");
      const state = generateOAuthState();

      const urlRes = await fetch(
        `${getOrigin()}/api/app/auth/naver-url?redirectUri=${encodeURIComponent(redirectUri)}&state=${state}`
      );
      if (!urlRes.ok) {
        const err = await urlRes.json() as { error?: string };
        Alert.alert("오류", err.error ?? "네이버 로그인 URL을 가져오지 못했습니다.");
        return;
      }
      const { url } = await urlRes.json() as { url: string };

      if (Platform.OS === "web") {
        window.sessionStorage.setItem("naver_oauth_state", state);
        window.location.href = url;
        return;
      }

      const result = await WebBrowser.openAuthSessionAsync(url, redirectUri);
      if (result.type === "success") {
        const parsed = new URL(result.url);
        const code = parsed.searchParams.get("code");
        const returnedState = parsed.searchParams.get("state");
        const error = parsed.searchParams.get("error");
        if (error || !code) { Alert.alert("네이버 로그인", "로그인이 취소되었습니다."); return; }
        if (returnedState !== state) { Alert.alert("오류", "보안 검증에 실패했습니다. 다시 시도해주세요."); return; }
        const { isNewUser } = await loginWithNaverCode(code, returnedState, redirectUri);
        if (isNewUser) {
          router.replace({ pathname: "/auth/terms", params: { source: "naver" } });
        } else {
          router.replace("/(tabs)");
        }
      }
    } catch (err) {
      Alert.alert("네이버 로그인 실패", err instanceof Error ? err.message : "다시 시도해주세요.");
    } finally {
      setNaverLoading(false);
    }
  };

  /* ══════════════════════════════════════════════════════════
     DESKTOP LAYOUT — expert-app 구조 그대로, 소셜 버튼 추가
  ══════════════════════════════════════════════════════════ */
  if (isDesktop) {
    const emailFormProps = { email, setEmail, password, setPassword, loading, showPw, setShowPw, errorMsg, handleLogin };

    return (
      <View style={desk.root}>
        {/* ── Left brand panel ── */}
        <View style={desk.brandPanel}>
          <View style={desk.blob1} />
          <View style={desk.blob2} />

          <View style={desk.brandInner}>
            <Pressable style={desk.logoRow} onPress={() => router.navigate("/(tabs)" as any)}>
              <Image source={IMG.logoIcon} style={desk.dLogoIcon} resizeMode="contain" />
              <Image source={IMG.logoText} style={[desk.dLogoText, { tintColor: "#fff" }]} resizeMode="contain" />
            </Pressable>

            <Text style={desk.tagline}>수선이 이렇게{"\n"}쉬울 줄 몰랐어요</Text>
            <Text style={desk.taglineSub}>가방, 시계, 의류, 신발까지{"\n"}전문가에게 간편하게 맡기세요</Text>

            <View style={desk.featureList}>
              {D_FEATURES.map((f) => (
                <View key={f.label} style={desk.featureItem}>
                  <View style={desk.featureIconWrap}>
                    <Feather name={f.icon} size={16} color="#13A664" />
                  </View>
                  <View style={desk.featureText}>
                    <Text style={desk.featureLabel}>{f.label}</Text>
                    <Text style={desk.featureDesc}>{f.desc}</Text>
                  </View>
                </View>
              ))}
            </View>
          </View>
        </View>

        {/* ── Right form panel ── */}
        <View style={desk.formPanel}>
          <ScrollView
            showsVerticalScrollIndicator={false}
            contentContainerStyle={desk.formScroll}
            keyboardShouldPersistTaps="handled"
          >
            <View style={desk.formCard}>

              {/* ── Phone input view ── */}
              {view === "phone" ? (
                <>
                  <View style={desk.cardHeader}>
                    <DeskBadge />
                    <Text style={desk.formTitle}>휴대폰 로그인</Text>
                    <Text style={desk.formSubtitle}>본인 명의 휴대폰 번호로 로그인하세요</Text>
                  </View>

                  <Pressable style={desk.backBtn} onPress={() => { setView("social"); setErrorMsg(null); }}>
                    <Feather name="arrow-left" size={16} color={C.primary} />
                    <Text style={desk.backTxt}>다른 로그인 방법</Text>
                  </Pressable>

                  <View style={desk.inputWrap}>
                    <Feather name="phone" size={16} color={C.textTertiary} style={desk.inputIcon} />
                    <TextInput
                      style={desk.input}
                      placeholder="휴대폰 번호 입력 (- 없이)"
                      placeholderTextColor={C.textTertiary}
                      value={phoneNumber}
                      onChangeText={setPhoneNumber}
                      onFocus={() => setErrorMsg(null)}
                      keyboardType="phone-pad"
                    />
                  </View>

                  {errorMsg != null && (
                    <View style={desk.errorBanner}>
                      <Feather name="alert-circle" size={14} color="#B91C1C" style={{ marginTop: 1 }} />
                      <Text style={desk.errorTxt}>{errorMsg}</Text>
                    </View>
                  )}

                  <Pressable style={desk.submitBtn} onPress={handleSendCode}>
                    <Text style={desk.submitTxt}>인증번호 발송</Text>
                  </Pressable>
                </>

              /* ── Phone verify view ── */
              ) : view === "phoneVerify" ? (
                <>
                  <View style={desk.cardHeader}>
                    <DeskBadge />
                    <Text style={desk.formTitle}>인증번호 확인</Text>
                    <Text style={desk.formSubtitle}>{phoneNumber}으로 발송된 인증번호를 입력하세요</Text>
                  </View>

                  <View style={desk.fakeCodeBox}>
                    <Feather name="info" size={14} color="#2DB25E" />
                    <Text style={desk.fakeCodeTxt}>
                      개발 중 — 인증번호: <Text style={{ fontWeight: "800" }}>{FAKE_CODE}</Text>
                    </Text>
                  </View>

                  <Pressable style={desk.backBtn} onPress={() => { setView("phone"); setErrorMsg(null); setVerifyCode(""); }}>
                    <Feather name="arrow-left" size={16} color={C.primary} />
                    <Text style={desk.backTxt}>번호 다시 입력</Text>
                  </Pressable>

                  <View style={desk.inputWrap}>
                    <Feather name="shield" size={16} color={C.textTertiary} style={desk.inputIcon} />
                    <TextInput
                      style={desk.input}
                      placeholder="인증번호 6자리"
                      placeholderTextColor={C.textTertiary}
                      value={verifyCode}
                      onChangeText={setVerifyCode}
                      onFocus={() => setErrorMsg(null)}
                      keyboardType="number-pad"
                      maxLength={6}
                    />
                  </View>

                  {errorMsg != null && (
                    <View style={[desk.errorBanner, errorMsg.includes("없습니다") && desk.infoBanner]}>
                      <Feather
                        name={errorMsg.includes("없습니다") ? "info" : "alert-circle"}
                        size={14}
                        color={errorMsg.includes("없습니다") ? "#1D4ED8" : "#B91C1C"}
                        style={{ marginTop: 1 }}
                      />
                      <Text style={[desk.errorTxt, errorMsg.includes("없습니다") && { color: "#1D4ED8" }]}>
                        {errorMsg}
                      </Text>
                    </View>
                  )}

                  <Pressable style={desk.submitBtn} onPress={handleVerifyPhone}>
                    <Text style={desk.submitTxt}>확인</Text>
                  </Pressable>

                  <Pressable style={desk.registerLink} onPress={() => { setView("social"); router.push("/register"); }}>
                    <Text style={desk.registerTxt}>
                      계정이 없으신가요?{" "}
                      <Text style={{ color: C.primary, fontWeight: "700" }}>회원가입</Text>
                    </Text>
                  </Pressable>
                </>

              /* ── Default: social + email ── */
              ) : (
                <>
                  <View style={desk.cardHeader}>
                    <DeskBadge />
                    <Text style={desk.formTitle}>로그인</Text>
                    <Text style={desk.formSubtitle}>수선집 서비스를 이용하려면{"\n"}로그인이 필요해요</Text>
                  </View>

                  {/* Social buttons */}
                  <View style={desk.btnGroup}>
                    <Pressable
                      style={[desk.socialBtn, { backgroundColor: "#FEE500" }, kakaoLoading && { opacity: 0.7 }]}
                      onPress={handleKakaoLogin}
                      disabled={kakaoLoading}
                    >
                      {kakaoLoading ? (
                        <ActivityIndicator size="small" color="#3A1D1D" />
                      ) : (
                        <>
                          <Feather name="message-circle" size={18} color="#3A1D1D" />
                          <Text style={[desk.socialBtnText, { color: "#3A1D1D" }]}>카카오로 로그인</Text>
                        </>
                      )}
                    </Pressable>

                    <Pressable
                      style={[desk.socialBtn, { backgroundColor: "#03C75A" }, naverLoading && { opacity: 0.7 }]}
                      onPress={handleNaverLogin}
                      disabled={naverLoading}
                    >
                      {naverLoading ? (
                        <ActivityIndicator size="small" color="#fff" />
                      ) : (
                        <>
                          <Text style={desk.naverN}>N</Text>
                          <Text style={[desk.socialBtnText, { color: "#fff" }]}>네이버로 로그인</Text>
                        </>
                      )}
                    </Pressable>

                    <Pressable
                      style={[desk.socialBtn, desk.borderedBtn]}
                      onPress={() => Alert.alert("Apple 로그인", "현재 준비 중인 로그인 방식입니다.")}
                    >
                      <Ionicons name="logo-apple" size={18} color="#1A1A1A" />
                      <Text style={desk.socialBtnText}>Apple로 계속하기</Text>
                    </Pressable>

                    <Pressable
                      style={[desk.socialBtn, desk.borderedBtn]}
                      onPress={() => { setErrorMsg(null); setPhoneNumber(""); setVerifyCode(""); setView("phone"); }}
                    >
                      <Feather name="phone" size={18} color="#1A1A1A" />
                      <Text style={desk.socialBtnText}>휴대폰번호로 로그인</Text>
                    </Pressable>
                  </View>

                  {/* Divider */}
                  <View style={desk.dividerRow}>
                    <View style={desk.dividerLine} />
                    <Text style={desk.dividerTxt}>또는 이메일로 로그인</Text>
                    <View style={desk.dividerLine} />
                  </View>

                  {/* Email + Password form (stable component outside) */}
                  <DeskEmailForm {...emailFormProps} />
                </>
              )}
            </View>
          </ScrollView>
        </View>
      </View>
    );
  }

  /* ══════════════════════════════════════════════════════════
     MOBILE LAYOUT
  ══════════════════════════════════════════════════════════ */
  return (
    <KeyboardAvoidingView
      style={[mob.container, { paddingTop: insets.top, paddingBottom: insets.bottom }]}
      behavior={Platform.OS === "ios" ? "padding" : undefined}
    >
      <ScrollView
        contentContainerStyle={mob.scroll}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
      >
        <View style={mob.inner}>
          {/* Logo */}
          <View style={mob.logoSection}>
            <Text style={mob.taglineText}>고쳐쓰는 생활의 기준</Text>
            <View style={mob.logoRow}>
              <Image source={IMG.logoIcon} style={mob.logoIcon} resizeMode="contain" />
              <Image source={IMG.logoText} style={mob.logoTextImg} resizeMode="contain" />
            </View>
          </View>

          {view === "social" ? (
            /* Social */
            <View style={mob.btnSection}>
              <View style={mob.btnGroup}>
                <Pressable
                  style={({ pressed }) => [mob.socialBtn, { backgroundColor: "#FEE500" }, pressed && mob.pressed, kakaoLoading && { opacity: 0.7 }]}
                  onPress={handleKakaoLogin}
                  disabled={kakaoLoading}
                >
                  {kakaoLoading
                    ? <ActivityIndicator size="small" color="#3A1D1D" />
                    : <Image source={IMG.btnKakao} style={mob.btnContent} resizeMode="contain" />}
                </Pressable>

                <Pressable
                  style={({ pressed }) => [mob.socialBtn, { backgroundColor: "#03C75A" }, pressed && mob.pressed, naverLoading && { opacity: 0.7 }]}
                  onPress={handleNaverLogin}
                  disabled={naverLoading}
                >
                  {naverLoading
                    ? <ActivityIndicator size="small" color="#fff" />
                    : <Image source={IMG.btnNaver} style={mob.btnContent} resizeMode="contain" />}
                </Pressable>

                <Pressable
                  style={({ pressed }) => [mob.socialBtn, mob.borderedBtn, pressed && mob.pressed]}
                  onPress={() => Alert.alert("Apple 로그인", "현재 준비 중인 로그인 방식입니다.")}
                >
                  <Image source={IMG.btnApple} style={mob.btnContent} resizeMode="contain" />
                </Pressable>

                <Pressable
                  style={({ pressed }) => [mob.socialBtn, mob.borderedBtn, pressed && mob.pressed]}
                  onPress={() => { setErrorMsg(null); setPhoneNumber(""); setVerifyCode(""); setView("phone"); }}
                >
                  <Image source={IMG.btnPhone} style={mob.btnContent} resizeMode="contain" />
                </Pressable>
              </View>

              <Pressable style={mob.emailLink} onPress={() => { setErrorMsg(null); setView("email"); }}>
                <Text style={mob.emailLinkText}>이메일 또는 아이디로 로그인</Text>
                <PngIcon name="chevron-right" size={14} color="#6F7277" />
              </Pressable>

              <View style={mob.dividerRow}>
                <View style={mob.dividerLine} />
              </View>

              <Pressable
                style={({ pressed }) => [mob.browseBtn, pressed && { opacity: 0.6 }]}
                onPress={() => router.navigate("/(tabs)" as any)}
              >
                <Text style={mob.browseBtnText}>로그인 없이 둘러보기</Text>
                <Feather name="chevron-right" size={13} color="#CCCCCC" />
              </Pressable>
            </View>

          ) : view === "phone" ? (
            /* Phone */
            <View style={mob.emailSection}>
              <Pressable style={mob.backToSocial} onPress={() => { setView("social"); setErrorMsg(null); }}>
                <PngIcon name="arrow-left" size={16} color={C.primary} />
                <Text style={mob.backToSocialText}>다른 로그인 방법</Text>
              </Pressable>
              <Text style={mob.emailTitle}>휴대폰 로그인</Text>
              <View style={mob.inputWrapper}>
                <Feather name="phone" size={16} color={C.textTertiary} style={mob.inputIcon} />
                <TextInput
                  style={mob.input}
                  placeholder="휴대폰 번호 입력 (- 없이)"
                  placeholderTextColor={C.textTertiary}
                  value={phoneNumber}
                  onChangeText={setPhoneNumber}
                  onFocus={() => setErrorMsg(null)}
                  keyboardType="phone-pad"
                />
              </View>
              {errorMsg != null && (
                <View style={mob.errorBanner}>
                  <Feather name="alert-circle" size={14} color="#B91C1C" style={{ marginTop: 1 }} />
                  <Text style={mob.errorBannerText}>{errorMsg}</Text>
                </View>
              )}
              <Pressable style={mob.submitBtn} onPress={handleSendCode}>
                <Text style={mob.submitText}>인증번호 발송</Text>
              </Pressable>
            </View>

          ) : view === "phoneVerify" ? (
            /* Phone verify */
            <View style={mob.emailSection}>
              <Pressable style={mob.backToSocial} onPress={() => { setView("phone"); setErrorMsg(null); setVerifyCode(""); }}>
                <PngIcon name="arrow-left" size={16} color={C.primary} />
                <Text style={mob.backToSocialText}>번호 다시 입력</Text>
              </Pressable>
              <Text style={mob.emailTitle}>인증번호 확인</Text>
              <View style={mob.fakeCodeBox}>
                <Feather name="info" size={13} color="#2DB25E" />
                <Text style={mob.fakeCodeTxt}>개발 중 — 인증번호: <Text style={{ fontWeight: "800" }}>{FAKE_CODE}</Text></Text>
              </View>
              <View style={mob.inputWrapper}>
                <Feather name="shield" size={16} color={C.textTertiary} style={mob.inputIcon} />
                <TextInput
                  style={mob.input}
                  placeholder="인증번호 6자리"
                  placeholderTextColor={C.textTertiary}
                  value={verifyCode}
                  onChangeText={setVerifyCode}
                  onFocus={() => setErrorMsg(null)}
                  keyboardType="number-pad"
                  maxLength={6}
                />
              </View>
              {errorMsg != null && (
                <View style={[mob.errorBanner, errorMsg.includes("없습니다") && mob.infoBanner]}>
                  <Feather
                    name={errorMsg.includes("없습니다") ? "info" : "alert-circle"}
                    size={14}
                    color={errorMsg.includes("없습니다") ? "#1D4ED8" : "#B91C1C"}
                    style={{ marginTop: 1 }}
                  />
                  <Text style={[mob.errorBannerText, errorMsg.includes("없습니다") && { color: "#1D4ED8" }]}>
                    {errorMsg}
                  </Text>
                </View>
              )}
              <Pressable style={mob.submitBtn} onPress={handleVerifyPhone}>
                <Text style={mob.submitText}>확인</Text>
              </Pressable>
              <Pressable style={mob.registerLink} onPress={() => { setView("social"); router.push("/register"); }}>
                <Text style={mob.registerLinkText}>
                  계정이 없으신가요? <Text style={{ color: C.primary, fontWeight: "700" }}>회원가입</Text>
                </Text>
              </Pressable>
            </View>

          ) : (
            /* Email */
            <View style={mob.emailSection}>
              <Pressable style={mob.backToSocial} onPress={() => { setView("social"); setErrorMsg(null); }}>
                <PngIcon name="arrow-left" size={16} color={C.primary} />
                <Text style={mob.backToSocialText}>다른 로그인 방법</Text>
              </Pressable>
              <Text style={mob.emailTitle}>이메일 로그인</Text>
              <View style={mob.inputWrapper}>
                <Feather name="mail" size={16} color={C.textTertiary} style={mob.inputIcon} />
                <TextInput
                  style={mob.input}
                  placeholder="이메일"
                  placeholderTextColor={C.textTertiary}
                  value={email}
                  onChangeText={setEmail}
                  onFocus={() => setErrorMsg(null)}
                  autoCapitalize="none"
                  keyboardType="email-address"
                  textContentType="emailAddress"
                />
              </View>
              <View style={mob.inputWrapper}>
                <Feather name="lock" size={16} color={C.textTertiary} style={mob.inputIcon} />
                <TextInput
                  style={[mob.input, { paddingRight: 44 }]}
                  placeholder="비밀번호"
                  placeholderTextColor={C.textTertiary}
                  value={password}
                  onChangeText={setPassword}
                  onFocus={() => setErrorMsg(null)}
                  secureTextEntry={!showPw}
                  textContentType="password"
                />
                <Pressable style={mob.eyeBtn} onPress={() => setShowPw(!showPw)}>
                  <Feather name={showPw ? "eye-off" : "eye"} size={16} color={C.textTertiary} />
                </Pressable>
              </View>
              {errorMsg != null && (
                <View style={mob.errorBanner}>
                  <Feather name="alert-circle" size={14} color="#B91C1C" style={{ marginTop: 1 }} />
                  <Text style={mob.errorBannerText}>{errorMsg}</Text>
                </View>
              )}
              <Pressable
                style={[mob.submitBtn, loading && { opacity: 0.7 }]}
                onPress={handleLogin}
                disabled={loading}
              >
                {loading
                  ? <ActivityIndicator color="#fff" size="small" />
                  : <Text style={mob.submitText}>로그인</Text>}
              </Pressable>
              <Pressable style={mob.registerLink} onPress={() => { setView("social"); router.push("/register"); }}>
                <Text style={mob.registerLinkText}>
                  계정이 없으신가요? <Text style={{ color: C.primary, fontWeight: "700" }}>회원가입</Text>
                </Text>
              </Pressable>
            </View>
          )}
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

/* ═══════════════════════════════════════════════════════════════
   Styles — Desktop
═══════════════════════════════════════════════════════════════ */
const desk = StyleSheet.create({
  root: {
    flex: 1,
    flexDirection: "row" as any,
    backgroundColor: "#F0F2F5",
    ...(Platform.OS === "web" ? { position: "fixed" as any, top: 0, left: 0, right: 0, bottom: 0 } : {}),
  },

  /* ── Left brand panel ── */
  brandPanel: {
    flex: 1,
    backgroundColor: "#0D8F55",
    alignItems: "center",
    justifyContent: "center",
    padding: 56,
    overflow: "hidden",
  },
  blob1: {
    position: "absolute",
    width: 380,
    height: 380,
    borderRadius: 190,
    backgroundColor: "rgba(255,255,255,0.06)",
    top: -80,
    right: -80,
  },
  blob2: {
    position: "absolute",
    width: 260,
    height: 260,
    borderRadius: 130,
    backgroundColor: "rgba(255,255,255,0.05)",
    bottom: -60,
    left: -40,
  },
  brandInner: {
    maxWidth: 380,
    width: "100%",
    zIndex: 1,
  },
  logoRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    marginBottom: 40,
  },
  dLogoIcon: { width: 40, height: 40 },
  dLogoText: { width: 100, height: 43 },

  tagline: {
    fontSize: 28,
    fontWeight: "800",
    color: "#fff",
    lineHeight: 40,
    letterSpacing: -0.7,
    marginBottom: 14,
  },
  taglineSub: {
    fontSize: 14,
    color: "rgba(255,255,255,0.72)",
    lineHeight: 22,
    marginBottom: 44,
  },
  featureList: { gap: 18 },
  featureItem: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 14,
  },
  featureIconWrap: {
    width: 36,
    height: 36,
    borderRadius: 10,
    backgroundColor: "rgba(255,255,255,0.92)",
    alignItems: "center",
    justifyContent: "center",
    flexShrink: 0,
    marginTop: 2,
  },
  featureText: { flex: 1 },
  featureLabel: {
    fontSize: 14,
    fontWeight: "700",
    color: "#fff",
    marginBottom: 2,
  },
  featureDesc: {
    fontSize: 13,
    color: "rgba(255,255,255,0.68)",
    lineHeight: 19,
  },

  /* ── Right form panel ── */
  formPanel: {
    flex: 1,
    backgroundColor: "#F0F2F5",
    alignItems: "center",
    justifyContent: "center",
  },
  formScroll: {
    flexGrow: 1,
    alignItems: "center",
    justifyContent: "center",
    paddingVertical: 48,
    paddingHorizontal: 32,
    width: "100%",
  },
  formCard: {
    backgroundColor: "#fff",
    borderRadius: 24,
    borderWidth: 1,
    borderColor: "#E4E7EC",
    padding: 44,
    width: "100%",
    maxWidth: 440,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.06,
    shadowRadius: 24,
  },
  cardHeader: {
    marginBottom: 24,
  },
  cardBadge: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
    alignSelf: "flex-start",
    backgroundColor: "#ECFDF5",
    borderRadius: 20,
    paddingHorizontal: 10,
    paddingVertical: 5,
    marginBottom: 16,
  },
  cardBadgeText: {
    fontSize: 12,
    fontWeight: "600",
    color: "#13A664",
  },
  formTitle: {
    fontSize: 28,
    fontWeight: "800",
    color: "#111827",
    letterSpacing: -0.5,
    marginBottom: 6,
  },
  formSubtitle: {
    fontSize: 14,
    color: "#6B7280",
    lineHeight: 22,
  },

  /* Social buttons */
  btnGroup: { gap: 10, marginBottom: 20 },
  socialBtn: {
    height: 52,
    borderRadius: 12,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 10,
  },
  socialBtnText: {
    fontSize: 15,
    fontWeight: "600",
    color: "#1A1A1A",
  },
  naverN: {
    fontSize: 16,
    fontWeight: "900",
    color: "#fff",
    lineHeight: 18,
  },
  borderedBtn: {
    backgroundColor: "#fff",
    borderWidth: 1,
    borderColor: "#E5E5E5",
  },

  /* Divider with text */
  dividerRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    marginBottom: 20,
  },
  dividerLine: {
    flex: 1,
    height: 1,
    backgroundColor: "#E5E7EB",
  },
  dividerTxt: {
    fontSize: 12,
    color: "#9CA3AF",
    fontWeight: "500",
  },

  /* Email form section */
  emailSection: {
    gap: 10,
  },
  inputWrap: {
    flexDirection: "row",
    alignItems: "center",
    height: 50,
    borderWidth: 1,
    borderColor: "#E5E7EB",
    borderRadius: 10,
    backgroundColor: "#F9FAFB",
    paddingHorizontal: 14,
  },
  inputIcon: { marginRight: 10 },
  input: {
    flex: 1,
    fontSize: 14,
    color: "#1A1A1A",
    outlineStyle: "none" as any,
  },
  eyeBtn: { position: "absolute", right: 14 },

  submitBtn: {
    height: 50,
    backgroundColor: C.primary,
    borderRadius: 10,
    alignItems: "center",
    justifyContent: "center",
    marginTop: 4,
    marginBottom: 4,
  },
  submitTxt: { color: "#fff", fontSize: 15, fontWeight: "700" },

  registerLink: { alignItems: "center", paddingVertical: 8 },
  registerTxt: { fontSize: 13, color: "#888" },

  /* Back button */
  backBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    marginBottom: 20,
  },
  backTxt: { fontSize: 13, color: C.primary, fontWeight: "600" },

  /* Error/info banners */
  errorBanner: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 8,
    backgroundColor: "#FEF2F2",
    borderWidth: 1,
    borderColor: "#FECACA",
    borderRadius: 10,
    padding: 12,
    marginBottom: 4,
  },
  errorTxt: {
    flex: 1,
    fontSize: 13,
    color: "#B91C1C",
    lineHeight: 18,
  },
  infoBanner: {
    backgroundColor: "#EFF6FF",
    borderColor: "#BFDBFE",
  },

  /* Dev fake code box */
  fakeCodeBox: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    backgroundColor: "#F0FDF4",
    borderWidth: 1,
    borderColor: "#BBF7D0",
    borderRadius: 8,
    paddingHorizontal: 12,
    paddingVertical: 8,
    marginBottom: 12,
  },
  fakeCodeTxt: {
    fontSize: 12,
    color: "#166534",
  },
});

/* ═══════════════════════════════════════════════════════════════
   Styles — Mobile
═══════════════════════════════════════════════════════════════ */
const BUTTON_W = hs(295);
const BUTTON_H = vs(56);

const mob = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: "#FFFFFF",
  },
  scroll: {
    flexGrow: 1,
    justifyContent: "center",
    alignItems: "center",
    paddingVertical: vs(40),
  },
  inner: {
    width: hs(335),
    alignItems: "center",
    gap: vs(80),
  },
  logoSection: {
    alignSelf: "stretch",
    alignItems: "center",
    gap: vs(6),
  },
  taglineText: {
    fontSize: ms(16),
    fontWeight: "700",
    color: "#13A664",
    textAlign: "center",
    paddingHorizontal: hs(20),
  },
  logoRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: hs(8),
  },
  logoIcon: {
    width: hs(56),
    height: hs(56),
  },
  logoTextImg: {
    width: hs(123),
    height: vs(53),
  },
  btnSection: {
    alignSelf: "stretch",
    alignItems: "center",
    gap: vs(20),
  },
  btnGroup: {
    alignSelf: "stretch",
    alignItems: "center",
    gap: vs(16),
  },
  socialBtn: {
    width: BUTTON_W,
    height: BUTTON_H,
    borderRadius: hs(8),
    alignItems: "center",
    justifyContent: "center",
  },
  borderedBtn: {
    backgroundColor: "#FFFFFF",
    borderWidth: 1,
    borderColor: "#E9E9EA",
  },
  pressed: { opacity: 0.85 },
  btnContent: {
    height: vs(24),
    width: hs(200),
  },
  emailLink: {
    flexDirection: "row",
    alignItems: "center",
    gap: hs(4),
  },
  emailLinkText: {
    fontSize: ms(14),
    fontWeight: "600",
    color: "#6F7277",
  },
  emailSection: {
    alignSelf: "stretch",
    gap: vs(12),
  },
  backToSocial: {
    flexDirection: "row",
    alignItems: "center",
    gap: hs(6),
    marginBottom: vs(4),
  },
  backToSocialText: {
    fontSize: ms(13),
    color: C.primary,
    fontWeight: "600",
  },
  emailTitle: {
    fontSize: ms(20),
    fontWeight: "700",
    color: C.text,
    marginBottom: vs(4),
  },
  inputWrapper: {
    flexDirection: "row",
    alignItems: "center",
    height: vs(52),
    borderWidth: 1,
    borderColor: C.border,
    borderRadius: hs(12),
    backgroundColor: C.background,
    paddingHorizontal: hs(14),
  },
  inputIcon: { marginRight: hs(10) },
  input: {
    flex: 1,
    fontSize: ms(15),
    color: C.text,
  },
  eyeBtn: {
    position: "absolute",
    right: hs(14),
    padding: hs(4),
  },
  submitBtn: {
    height: vs(52),
    backgroundColor: C.primary,
    borderRadius: hs(12),
    alignItems: "center",
    justifyContent: "center",
    marginTop: vs(4),
  },
  submitText: { color: "#fff", fontSize: ms(16), fontWeight: "700" },
  registerLink: { alignItems: "center", paddingVertical: vs(8) },
  registerLinkText: { fontSize: ms(14), color: C.textSecondary },
  dividerRow: {
    width: "100%",
    alignItems: "center",
    paddingVertical: vs(4),
  },
  dividerLine: {
    width: "50%",
    height: 1,
    backgroundColor: "#EEEEEE",
  },
  browseBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: hs(3),
    paddingVertical: vs(8),
  },
  browseBtnText: { fontSize: ms(14), color: "#AAAAAA", fontWeight: "500" },
  errorBanner: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: hs(8),
    backgroundColor: "#FEF2F2",
    borderWidth: 1,
    borderColor: "#FECACA",
    borderRadius: hs(10),
    padding: hs(12),
  },
  errorBannerText: {
    flex: 1,
    fontSize: ms(13),
    color: "#B91C1C",
    lineHeight: ms(18),
  },
  infoBanner: {
    backgroundColor: "#EFF6FF",
    borderColor: "#BFDBFE",
  },
  fakeCodeBox: {
    flexDirection: "row",
    alignItems: "center",
    gap: hs(6),
    backgroundColor: "#F0FDF4",
    borderWidth: 1,
    borderColor: "#BBF7D0",
    borderRadius: hs(8),
    paddingHorizontal: hs(12),
    paddingVertical: vs(8),
  },
  fakeCodeTxt: {
    fontSize: ms(12),
    color: "#166534",
  },
});
