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
  ActivityIndicator,
  ScrollView,
} from "react-native";
import { router } from "expo-router";
import { Feather } from "@expo/vector-icons";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useAuth } from "@/contexts/AuthContext";
import Colors from "@/constants/colors";
import { hs, vs, ms, useResponsive } from "@/utils/responsive";

const C = Colors.light;

const IMG = {
  logoIcon: require("@/assets/images/login-logo-icon.png"),
  logoText: require("@/assets/images/login-logo-text.png"),
};

type LoginStatus = "pending" | "rejected" | null;

function LoginForm({
  email, setEmail, password, setPassword,
  loading, showPw, setShowPw,
  loginStatus, errorMsg, handleLogin,
}: {
  email: string; setEmail: (v: string) => void;
  password: string; setPassword: (v: string) => void;
  loading: boolean; showPw: boolean; setShowPw: (v: boolean) => void;
  loginStatus: LoginStatus; errorMsg: string | null;
  handleLogin: () => void;
}) {
  return (
    <View style={form.emailSection}>
      <Text style={form.emailTitle}>이메일 로그인</Text>

      <View style={form.inputWrapper}>
        <Feather name="mail" size={16} color={C.textTertiary} style={form.inputIcon} />
        <TextInput
          style={form.input}
          placeholder="이메일 또는 아이디"
          placeholderTextColor={C.textTertiary}
          value={email}
          onChangeText={setEmail}
          autoCapitalize="none"
          keyboardType="email-address"
          textContentType="emailAddress"
        />
      </View>

      <View style={form.inputWrapper}>
        <Feather name="lock" size={16} color={C.textTertiary} style={form.inputIcon} />
        <TextInput
          style={[form.input, { paddingRight: 44 }]}
          placeholder="비밀번호"
          placeholderTextColor={C.textTertiary}
          value={password}
          onChangeText={setPassword}
          secureTextEntry={!showPw}
          textContentType="password"
        />
        <Pressable style={form.eyeBtn} onPress={() => setShowPw(!showPw)}>
          <Feather name={showPw ? "eye-off" : "eye"} size={16} color={C.textTertiary} />
        </Pressable>
      </View>

      <Pressable
        style={[form.submitBtn, loading && { opacity: 0.7 }]}
        onPress={handleLogin}
        disabled={loading}
      >
        {loading ? (
          <ActivityIndicator color="#fff" size="small" />
        ) : (
          <Text style={form.submitText}>로그인</Text>
        )}
      </Pressable>

      {errorMsg && (
        <View style={form.errorBanner}>
          <Feather name="alert-circle" size={15} color="#B91C1C" style={{ marginTop: 1 }} />
          <Text style={form.errorBannerText}>{errorMsg}</Text>
        </View>
      )}

      {loginStatus === "pending" && (
        <View style={form.statusBanner}>
          <View style={form.statusBannerIconWrap}>
            <Feather name="clock" size={20} color="#B45309" />
          </View>
          <View style={form.statusBannerBody}>
            <Text style={form.statusBannerTitle}>승인 검토 중</Text>
            <Text style={form.statusBannerDesc}>
              가입 신청이 완료되었습니다.{"\n"}관리자 승인 후 로그인하실 수 있습니다.
            </Text>
          </View>
        </View>
      )}

      {loginStatus === "rejected" && (
        <View style={[form.statusBanner, form.statusBannerRejected]}>
          <View style={[form.statusBannerIconWrap, form.statusBannerIconRejected]}>
            <Feather name="x-circle" size={20} color="#B91C1C" />
          </View>
          <View style={form.statusBannerBody}>
            <Text style={[form.statusBannerTitle, { color: "#B91C1C" }]}>가입 반려됨</Text>
            <Text style={[form.statusBannerDesc, { color: "#7F1D1D" }]}>
              가입 신청이 반려되었습니다.{"\n"}자세한 내용은 관리자에게 문의해주세요.
            </Text>
          </View>
        </View>
      )}

      <Pressable style={form.registerLink} onPress={() => router.push("/register")}>
        <Text style={form.registerLinkText}>
          계정이 없으신가요?{" "}
          <Text style={{ color: C.primary, fontWeight: "700" }}>회원가입</Text>
        </Text>
      </Pressable>
    </View>
  );
}

export default function LoginScreen() {
  const insets = useSafeAreaInsets();
  const { login } = useAuth();
  const { isDesktop } = useResponsive();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [showPw, setShowPw] = useState(false);
  const [loginStatus, setLoginStatus] = useState<LoginStatus>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const handleLogin = async () => {
    if (!email.trim() || !password.trim()) {
      setErrorMsg("이메일과 비밀번호를 입력해주세요.");
      setLoginStatus(null);
      return;
    }
    setLoginStatus(null);
    setErrorMsg(null);
    setLoading(true);
    try {
      await login(email.trim(), password);
      router.replace("/(tabs)");
    } catch (e: unknown) {
      const msg = e instanceof Error ? e.message : "";
      if (msg.includes("승인 대기")) {
        setLoginStatus("pending");
      } else if (msg.includes("반려")) {
        setLoginStatus("rejected");
      } else {
        setErrorMsg(msg || "로그인에 실패했습니다. 다시 시도해주세요.");
      }
    } finally {
      setLoading(false);
    }
  };

  const formProps = { email, setEmail, password, setPassword, loading, showPw, setShowPw, loginStatus, errorMsg, handleLogin };

  if (isDesktop) {
    return (
      <View style={desk.root}>
        <View style={desk.brandPanel}>
          <View style={desk.brandInner}>
            <View style={desk.logoRow}>
              <Image source={IMG.logoIcon} style={desk.logoIcon} resizeMode="contain" />
              <Image source={IMG.logoText} style={desk.logoTextImg} resizeMode="contain" />
            </View>
            <Text style={desk.tagline}>고쳐쓰는 생활의 기준</Text>
            <Text style={desk.brandDesc}>
              전문가를 위한 수선 업무 관리 플랫폼{"\n"}예약·진행·완료를 한 곳에서
            </Text>
          </View>
        </View>

        <View style={desk.formPanel}>
          <ScrollView
            showsVerticalScrollIndicator={false}
            contentContainerStyle={desk.formScroll}
            keyboardShouldPersistTaps="handled"
          >
            <View style={desk.formCard}>
              <Text style={desk.formTitle}>로그인</Text>
              <Text style={desk.formSubtitle}>수선집 전문가 계정으로 로그인해주세요</Text>
              <LoginForm {...formProps} />
            </View>
          </ScrollView>
        </View>
      </View>
    );
  }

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
          <View style={styles.logoSection}>
            <Text style={styles.taglineText}>고쳐쓰는 생활의 기준</Text>
            <View style={styles.logoRow}>
              <Image source={IMG.logoIcon} style={styles.logoIcon} resizeMode="contain" />
              <Image source={IMG.logoText} style={styles.logoTextImg} resizeMode="contain" />
            </View>
          </View>

          <LoginForm {...formProps} />
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const form = StyleSheet.create({
  emailSection: {
    alignSelf: "stretch",
    gap: vs(12),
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

  errorBanner: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: hs(8),
    backgroundColor: "#FFF5F5",
    borderWidth: 1,
    borderColor: "#FECACA",
    borderRadius: hs(10),
    paddingVertical: vs(10),
    paddingHorizontal: hs(12),
  },
  errorBannerText: {
    flex: 1,
    fontSize: ms(13),
    color: "#B91C1C",
    lineHeight: ms(18),
  },

  statusBanner: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: hs(12),
    backgroundColor: "#FFFBEB",
    borderWidth: 1,
    borderColor: "#FDE68A",
    borderRadius: hs(12),
    paddingHorizontal: hs(14),
    paddingVertical: vs(14),
  },
  statusBannerRejected: {
    backgroundColor: "#FFF5F5",
    borderColor: "#FECACA",
  },
  statusBannerIconWrap: {
    width: hs(36),
    height: hs(36),
    borderRadius: hs(18),
    backgroundColor: "#FEF3C7",
    alignItems: "center",
    justifyContent: "center",
    flexShrink: 0,
  },
  statusBannerIconRejected: {
    backgroundColor: "#FEE2E2",
  },
  statusBannerBody: { flex: 1 },
  statusBannerTitle: {
    fontSize: ms(14),
    fontWeight: "700",
    color: "#B45309",
    marginBottom: vs(3),
  },
  statusBannerDesc: {
    fontSize: ms(13),
    color: "#78350F",
    lineHeight: ms(18),
  },

  registerLink: { alignItems: "center", paddingVertical: vs(8) },
  registerLinkText: { fontSize: ms(14), color: C.textSecondary },
});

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
    letterSpacing: -0.16,
    paddingHorizontal: hs(20),
  },
  logoRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: hs(8),
  },
  logoIcon: {
    width: hs(56),
    height: vs(56),
  },
  logoTextImg: {
    width: hs(123),
    height: vs(53),
  },
});

const desk = StyleSheet.create({
  root: {
    flex: 1,
    flexDirection: "row" as any,
    backgroundColor: "#F5F6F8",
    ...(Platform.OS === "web" ? ({ position: "fixed" as any, top: 0, left: 0, right: 0, bottom: 0 }) : {}),
  },
  brandPanel: {
    flex: 1,
    backgroundColor: "#13A664",
    alignItems: "center",
    justifyContent: "center",
    padding: 48,
  },
  brandInner: {
    maxWidth: 340,
    width: "100%",
  },
  logoRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    marginBottom: 28,
  },
  logoIcon: {
    width: 56,
    height: 56,
  },
  logoTextImg: {
    width: 130,
    height: 56,
    tintColor: "#fff",
  },
  tagline: {
    fontSize: 26,
    fontWeight: "800",
    color: "#fff",
    marginBottom: 16,
    letterSpacing: -0.5,
  },
  brandDesc: {
    fontSize: 15,
    color: "rgba(255,255,255,0.8)",
    lineHeight: 24,
  },
  formPanel: {
    flex: 1,
    backgroundColor: "#F5F6F8",
    alignItems: "center",
    justifyContent: "center",
  },
  formScroll: {
    flexGrow: 1,
    alignItems: "center",
    justifyContent: "center",
    paddingVertical: 40,
    paddingHorizontal: 24,
    width: "100%",
  },
  formCard: {
    backgroundColor: "#fff",
    borderRadius: 20,
    borderWidth: 1,
    borderColor: "#E0E2E6",
    padding: 40,
    width: "100%",
    maxWidth: 440,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.07,
    shadowRadius: 16,
  },
  formTitle: {
    fontSize: 26,
    fontWeight: "800",
    color: "#111",
    marginBottom: 8,
  },
  formSubtitle: {
    fontSize: 14,
    color: "#888",
    marginBottom: 28,
  },
});
