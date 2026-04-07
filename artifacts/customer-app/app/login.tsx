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
import { Feather } from "@expo/vector-icons";
import * as WebBrowser from "expo-web-browser";
import * as Linking from "expo-linking";
import { PngIcon } from "@/components/PngIcon";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useAuth } from "@/contexts/AuthContext";
import { getOrigin } from "@/lib/api";
import Colors from "@/constants/colors";

const KAKAO_REST_KEY = process.env.EXPO_PUBLIC_KAKAO_REST_API_KEY ?? "";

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
    return Array.from(arr, b => b.toString(16).padStart(2, "0")).join("");
  }
  return Math.random().toString(36).slice(2) + Date.now().toString(36);
}

const C = Colors.light;

const IMG = {
  logoIcon: require("@/assets/images/login-logo-icon.png"),
  logoText: require("@/assets/images/login-logo-text.png"),
  btnKakao: require("@/assets/images/login-btn-kakao.png"),
  btnNaver: require("@/assets/images/login-btn-naver.png"),
  btnApple: require("@/assets/images/login-btn-apple.png"),
  btnPhone: require("@/assets/images/login-btn-phone.png"),
};

type LoginView = "social" | "email";

export default function LoginScreen() {
  const insets = useSafeAreaInsets();
  const { login, loginWithKakaoCode, loginWithNaverCode } = useAuth();
  const [view, setView] = useState<LoginView>("social");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [kakaoLoading, setKakaoLoading] = useState(false);
  const [naverLoading, setNaverLoading] = useState(false);
  const [showPw, setShowPw] = useState(false);

  const handleLogin = async () => {
    if (!email.trim() || !password.trim()) {
      Alert.alert("알림", "이메일과 비밀번호를 입력해주세요.");
      return;
    }
    setLoading(true);
    try {
      await login(email.trim(), password);
      router.replace("/(tabs)");
    } catch (err) {
      const msg = err instanceof Error ? err.message : "다시 시도해주세요.";
      Alert.alert("로그인 실패", msg);
    } finally {
      setLoading(false);
    }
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
        if (error || !code) {
          Alert.alert("카카오 로그인", "로그인이 취소되었습니다.");
          return;
        }
        if (returnedState !== state) {
          Alert.alert("오류", "보안 검증에 실패했습니다. 다시 시도해주세요.");
          return;
        }
        const { isNewUser } = await loginWithKakaoCode(code, redirectUri);
        if (isNewUser) {
          router.replace({ pathname: "/auth/terms", params: { source: "kakao" } });
        } else {
          router.replace("/(tabs)");
        }
      }
    } catch (err) {
      const msg = err instanceof Error ? err.message : "다시 시도해주세요.";
      Alert.alert("카카오 로그인 실패", msg);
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
        if (error || !code) {
          Alert.alert("네이버 로그인", "로그인이 취소되었습니다.");
          return;
        }
        if (returnedState !== state) {
          Alert.alert("오류", "보안 검증에 실패했습니다. 다시 시도해주세요.");
          return;
        }
        const { isNewUser } = await loginWithNaverCode(code, returnedState, redirectUri);
        if (isNewUser) {
          router.replace({ pathname: "/auth/terms", params: { source: "naver" } });
        } else {
          router.replace("/(tabs)");
        }
      }
    } catch (err) {
      const msg = err instanceof Error ? err.message : "다시 시도해주세요.";
      Alert.alert("네이버 로그인 실패", msg);
    } finally {
      setNaverLoading(false);
    }
  };

  const handleSocialNotReady = (method: string) => {
    Alert.alert(method, "현재 준비 중인 로그인 방식입니다.");
  };

  return (
    <KeyboardAvoidingView
      style={[styles.container, { paddingTop: insets.top, paddingBottom: insets.bottom }]}
      behavior={Platform.OS === "ios" ? "padding" : undefined}
    >
      <ScrollView
        contentContainerStyle={styles.scroll}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
      >
        <View style={styles.inner}>
          {/* Logo Section */}
          <View style={styles.logoSection}>
            <Text style={styles.taglineText}>고쳐쓰는 생활의 기준</Text>
            <View style={styles.logoRow}>
              <Image source={IMG.logoIcon} style={styles.logoIcon} resizeMode="contain" />
              <Image source={IMG.logoText} style={styles.logoTextImg} resizeMode="contain" />
            </View>
          </View>

          {view === "social" ? (
            /* Social Login Section */
            <View style={styles.btnSection}>
              <View style={styles.btnGroup}>
                <Pressable
                  style={({ pressed }) => [styles.socialBtn, { backgroundColor: "#FEE500" }, pressed && styles.pressed, kakaoLoading && { opacity: 0.7 }]}
                  onPress={handleKakaoLogin}
                  disabled={kakaoLoading}
                >
                  {kakaoLoading
                    ? <ActivityIndicator size="small" color="#3A1D1D" />
                    : <Image source={IMG.btnKakao} style={styles.btnContent} resizeMode="contain" />}
                </Pressable>

                <Pressable
                  style={({ pressed }) => [styles.socialBtn, { backgroundColor: "#5AC467" }, pressed && styles.pressed, naverLoading && { opacity: 0.7 }]}
                  onPress={handleNaverLogin}
                  disabled={naverLoading}
                >
                  {naverLoading
                    ? <ActivityIndicator size="small" color="#fff" />
                    : <Image source={IMG.btnNaver} style={styles.btnContent} resizeMode="contain" />}
                </Pressable>

                <Pressable
                  style={({ pressed }) => [styles.socialBtn, styles.borderedBtn, pressed && styles.pressed]}
                  onPress={() => handleSocialNotReady("Apple")}
                >
                  <Image source={IMG.btnApple} style={styles.btnContent} resizeMode="contain" />
                </Pressable>

                <Pressable
                  style={({ pressed }) => [styles.socialBtn, styles.borderedBtn, pressed && styles.pressed]}
                  onPress={() => handleSocialNotReady("휴대폰")}
                >
                  <Image source={IMG.btnPhone} style={styles.btnContent} resizeMode="contain" />
                </Pressable>
              </View>

              <Pressable style={styles.emailLink} onPress={() => setView("email")}>
                <Text style={styles.emailLinkText}>이메일 또는 아이디로 로그인</Text>
                <PngIcon name="chevron-right" size={14} color="#6F7277" />
              </Pressable>

              <View style={styles.dividerRow}>
                <View style={styles.dividerLine} />
              </View>

              <Pressable
                style={({ pressed }) => [styles.browseBtn, pressed && { opacity: 0.6 }]}
                onPress={() => router.navigate("/(tabs)" as any)}
              >
                <Text style={styles.browseBtnText}>로그인 없이 둘러보기</Text>
                <Feather name="chevron-right" size={13} color="#CCCCCC" />
              </Pressable>
            </View>
          ) : (
            /* Email Login Section */
            <View style={styles.emailSection}>
              <Pressable style={styles.backToSocial} onPress={() => setView("social")}>
                <PngIcon name="arrow-left" size={16} color={C.primary} />
                <Text style={styles.backToSocialText}>다른 로그인 방법</Text>
              </Pressable>

              <Text style={styles.emailTitle}>이메일 로그인</Text>

              <View style={styles.inputWrapper}>
                <Feather name="mail" size={16} color={C.textTertiary} style={styles.inputIcon} />
                <TextInput
                  style={styles.input}
                  placeholder="이메일"
                  placeholderTextColor={C.textTertiary}
                  value={email}
                  onChangeText={setEmail}
                  autoCapitalize="none"
                  keyboardType="email-address"
                  textContentType="emailAddress"
                />
              </View>

              <View style={styles.inputWrapper}>
                <Feather name="lock" size={16} color={C.textTertiary} style={styles.inputIcon} />
                <TextInput
                  style={[styles.input, { paddingRight: 44 }]}
                  placeholder="비밀번호"
                  placeholderTextColor={C.textTertiary}
                  value={password}
                  onChangeText={setPassword}
                  secureTextEntry={!showPw}
                  textContentType="password"
                />
                <Pressable style={styles.eyeBtn} onPress={() => setShowPw(!showPw)}>
                  <Feather name={showPw ? "eye-off" : "eye"} size={16} color={C.textTertiary} />
                </Pressable>
              </View>

              <Pressable
                style={[styles.submitBtn, loading && { opacity: 0.7 }]}
                onPress={handleLogin}
                disabled={loading}
              >
                {loading ? (
                  <ActivityIndicator color="#fff" size="small" />
                ) : (
                  <Text style={styles.submitText}>로그인</Text>
                )}
              </Pressable>

              <Pressable
                style={styles.registerLink}
                onPress={() => { setView("social"); router.push("/register"); }}
              >
                <Text style={styles.registerLinkText}>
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

const BUTTON_W = hs(295);
const BUTTON_H = vs(56);

const styles = StyleSheet.create({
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
  pressed: {
    opacity: 0.85,
  },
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
});
