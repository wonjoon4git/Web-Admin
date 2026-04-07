import React, { useState } from "react";
import {
  View,
  Text,
  Image,
  Pressable,
  StyleSheet,
  ActivityIndicator,
  TextInput,
  Platform,
  Alert,
} from "react-native";
import { Feather } from "@expo/vector-icons";
import { router } from "expo-router";
import { useAuth } from "@/contexts/AuthContext";
import { useLoginModal } from "@/contexts/LoginModalContext";
import { PngIcon } from "@/components/PngIcon";
import { getOrigin } from "@/lib/api";
import Colors from "@/constants/colors";
import { webStyle, WebStyleMap } from "@/lib/webStyles";

const PRIMARY = "#2DB25E";
const C = Colors.light;

const KAKAO_REST_KEY = process.env.EXPO_PUBLIC_KAKAO_REST_API_KEY ?? "";

function getKakaoRedirectUri(): string {
  if (Platform.OS === "web") return `${window.location.origin}/customer-app/auth/kakao/callback`;
  return "";
}

function generateOAuthState(): string {
  if (typeof crypto !== "undefined" && crypto.getRandomValues) {
    const arr = new Uint8Array(16);
    crypto.getRandomValues(arr);
    return Array.from(arr, (b) => b.toString(16).padStart(2, "0")).join("");
  }
  return Math.random().toString(36).slice(2) + Date.now().toString(36);
}

const IMG = {
  logoIcon: require("@/assets/images/login-logo-icon.png"),
  logoText: require("@/assets/images/login-logo-text.png"),
  btnKakao: require("@/assets/images/login-btn-kakao.png"),
  btnNaver: require("@/assets/images/login-btn-naver.png"),
  btnApple: require("@/assets/images/login-btn-apple.png"),
  btnPhone: require("@/assets/images/login-btn-phone.png"),
};

const overlayFixed: WebStyleMap = webStyle({
  position: "fixed",
  top: 0,
  left: 0,
  right: 0,
  bottom: 0,
  zIndex: 9999,
});

type ModalView = "social" | "email";

export function DesktopLoginModal() {
  const { closeLoginModal } = useLoginModal();
  const { login, loginWithKakaoCode, loginWithNaverCode } = useAuth();
  const [view, setView] = useState<ModalView>("social");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [kakaoLoading, setKakaoLoading] = useState(false);
  const [naverLoading, setNaverLoading] = useState(false);
  const [showPw, setShowPw] = useState(false);

  const handleClose = () => {
    setView("social");
    setEmail("");
    setPassword("");
    closeLoginModal();
  };

  const handleLogin = async () => {
    if (!email.trim() || !password.trim()) {
      Alert.alert("알림", "이메일과 비밀번호를 입력해주세요.");
      return;
    }
    setLoading(true);
    try {
      await login(email.trim(), password);
      handleClose();
      router.replace("/(tabs)");
    } catch (err) {
      Alert.alert("로그인 실패", err instanceof Error ? err.message : "다시 시도해주세요.");
    } finally {
      setLoading(false);
    }
  };

  const handleKakaoLogin = async () => {
    if (!KAKAO_REST_KEY) return;
    const redirectUri = getKakaoRedirectUri();
    const state = generateOAuthState();
    const authUrl =
      `https://kauth.kakao.com/oauth/authorize` +
      `?client_id=${KAKAO_REST_KEY}` +
      `&redirect_uri=${encodeURIComponent(redirectUri)}` +
      `&response_type=code&state=${state}`;
    window.sessionStorage.setItem("kakao_oauth_state", state);
    window.location.href = authUrl;
  };

  const handleNaverLogin = async () => {
    setNaverLoading(true);
    try {
      const redirectUri = `${window.location.origin}/customer-app/auth/naver/callback`;
      const state = generateOAuthState();
      const urlRes = await fetch(
        `${getOrigin()}/api/app/auth/naver-url?redirectUri=${encodeURIComponent(redirectUri)}&state=${state}`
      );
      if (!urlRes.ok) return;
      const { url } = await urlRes.json() as { url: string };
      window.sessionStorage.setItem("naver_oauth_state", state);
      window.location.href = url;
    } catch {
    } finally {
      setNaverLoading(false);
    }
  };

  return (
    <View style={[styles.overlay, overlayFixed as object]}>
      {/* Backdrop */}
      <Pressable style={styles.backdrop} onPress={handleClose} />

      {/* Card */}
      <View style={styles.card}>
        {/* Close button */}
        <Pressable style={styles.closeBtn} onPress={handleClose}>
          <Feather name="x" size={20} color="#666" />
        </Pressable>

        {view === "social" ? (
          <>
            {/* Logo */}
            <View style={styles.logoRow}>
              <Image source={IMG.logoIcon} style={styles.logoIcon} resizeMode="contain" />
              <Image source={IMG.logoText} style={styles.logoTextImg} resizeMode="contain" />
            </View>

            <Text style={styles.title}>로그인하고 수선집을{"\n"}더 편리하게 이용하세요</Text>

            {/* Social buttons */}
            <View style={styles.btnGroup}>
              <Pressable
                style={[styles.socialBtn, { backgroundColor: "#FEE500" }, kakaoLoading && { opacity: 0.7 }]}
                onPress={handleKakaoLogin}
                disabled={kakaoLoading}
              >
                {kakaoLoading
                  ? <ActivityIndicator size="small" color="#3A1D1D" />
                  : <Image source={IMG.btnKakao} style={styles.btnContent} resizeMode="contain" />}
              </Pressable>

              <Pressable
                style={[styles.socialBtn, { backgroundColor: "#5AC467" }, naverLoading && { opacity: 0.7 }]}
                onPress={handleNaverLogin}
                disabled={naverLoading}
              >
                {naverLoading
                  ? <ActivityIndicator size="small" color="#fff" />
                  : <Image source={IMG.btnNaver} style={styles.btnContent} resizeMode="contain" />}
              </Pressable>

              <Pressable
                style={[styles.socialBtn, styles.borderedBtn]}
                onPress={() => Alert.alert("Apple", "현재 준비 중입니다.")}
              >
                <Image source={IMG.btnApple} style={styles.btnContent} resizeMode="contain" />
              </Pressable>

              <Pressable
                style={[styles.socialBtn, styles.borderedBtn]}
                onPress={() => Alert.alert("휴대폰", "현재 준비 중입니다.")}
              >
                <Image source={IMG.btnPhone} style={styles.btnContent} resizeMode="contain" />
              </Pressable>
            </View>

            <Pressable style={styles.emailLink} onPress={() => setView("email")}>
              <Text style={styles.emailLinkText}>이메일 또는 아이디로 로그인</Text>
              <Feather name="chevron-right" size={14} color="#6F7277" />
            </Pressable>

            <View style={styles.divider} />

            <Pressable style={styles.browseBtn} onPress={() => { handleClose(); router.navigate("/(tabs)" as any); }}>
              <Text style={styles.browseTxt}>로그인 없이 둘러보기</Text>
              <Feather name="chevron-right" size={13} color="#CCCCCC" />
            </Pressable>
          </>
        ) : (
          <>
            <Pressable style={styles.backBtn} onPress={() => setView("social")}>
              <Feather name="arrow-left" size={16} color={PRIMARY} />
              <Text style={styles.backTxt}>다른 로그인 방법</Text>
            </Pressable>

            <Text style={styles.emailTitle}>이메일 로그인</Text>

            <View style={styles.inputWrap}>
              <Feather name="mail" size={16} color={C.textTertiary} style={styles.inputIcon} />
              <TextInput
                style={styles.input}
                placeholder="이메일"
                placeholderTextColor={C.textTertiary}
                value={email}
                onChangeText={setEmail}
                autoCapitalize="none"
                keyboardType="email-address"
              />
            </View>

            <View style={styles.inputWrap}>
              <Feather name="lock" size={16} color={C.textTertiary} style={styles.inputIcon} />
              <TextInput
                style={[styles.input, { paddingRight: 40 }]}
                placeholder="비밀번호"
                placeholderTextColor={C.textTertiary}
                value={password}
                onChangeText={setPassword}
                secureTextEntry={!showPw}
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
              {loading
                ? <ActivityIndicator color="#fff" size="small" />
                : <Text style={styles.submitTxt}>로그인</Text>}
            </Pressable>

            <Pressable
              style={styles.registerLink}
              onPress={() => { handleClose(); router.push("/register"); }}
            >
              <Text style={styles.registerTxt}>
                계정이 없으신가요?{" "}
                <Text style={{ color: PRIMARY, fontWeight: "700" }}>회원가입</Text>
              </Text>
            </Pressable>
          </>
        )}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  overlay: {
    alignItems: "center",
    justifyContent: "center",
  },
  backdrop: {
    position: "absolute",
    top: 0, left: 0, right: 0, bottom: 0,
    backgroundColor: "rgba(0,0,0,0.45)",
  },
  card: {
    width: 420,
    backgroundColor: "#fff",
    borderRadius: 20,
    paddingHorizontal: 40,
    paddingTop: 44,
    paddingBottom: 36,
    alignItems: "center",
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 20 },
    shadowOpacity: 0.18,
    shadowRadius: 48,
    position: "relative",
  },
  closeBtn: {
    position: "absolute",
    top: 16,
    right: 16,
    padding: 8,
    borderRadius: 8,
  },

  logoRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    marginBottom: 20,
  },
  logoIcon: { width: 40, height: 40 },
  logoTextImg: { width: 88, height: 38 },

  title: {
    fontSize: 17,
    fontWeight: "700",
    color: "#1A1A1A",
    textAlign: "center",
    lineHeight: 26,
    marginBottom: 28,
  },

  btnGroup: {
    alignSelf: "stretch",
    gap: 10,
    marginBottom: 20,
  },
  socialBtn: {
    height: 48,
    borderRadius: 10,
    alignItems: "center",
    justifyContent: "center",
  },
  borderedBtn: {
    backgroundColor: "#fff",
    borderWidth: 1,
    borderColor: "#E5E5E5",
  },
  btnContent: { height: 22, width: 180 },

  emailLink: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    marginBottom: 16,
  },
  emailLinkText: { fontSize: 13, fontWeight: "600", color: "#6F7277" },

  divider: { height: 1, backgroundColor: "#EEEEEE", width: "40%", marginBottom: 16 },

  browseBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 3,
    paddingVertical: 4,
  },
  browseTxt: { fontSize: 13, color: "#AAAAAA", fontWeight: "500" },

  backBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    alignSelf: "flex-start",
    marginBottom: 16,
  },
  backTxt: { fontSize: 13, color: PRIMARY, fontWeight: "600" },

  emailTitle: {
    fontSize: 20,
    fontWeight: "700",
    color: "#1A1A1A",
    alignSelf: "flex-start",
    marginBottom: 16,
  },
  inputWrap: {
    flexDirection: "row",
    alignItems: "center",
    height: 48,
    borderWidth: 1,
    borderColor: "#E5E7EB",
    borderRadius: 10,
    backgroundColor: "#F9FAFB",
    paddingHorizontal: 14,
    alignSelf: "stretch",
    marginBottom: 10,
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
    height: 48,
    backgroundColor: PRIMARY,
    borderRadius: 10,
    alignItems: "center",
    justifyContent: "center",
    alignSelf: "stretch",
    marginTop: 4,
    marginBottom: 16,
  },
  submitTxt: { color: "#fff", fontSize: 15, fontWeight: "700" },

  registerLink: { paddingVertical: 8 },
  registerTxt: { fontSize: 13, color: "#888" },
});
