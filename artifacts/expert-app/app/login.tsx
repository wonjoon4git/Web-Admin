import React, { useState } from "react";
import {
  View,
  Text,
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

const FEATURES = [
  { icon: "calendar" as const, label: "예약 관리", desc: "신규 예약 요청을 한눈에 확인하고 수락·거절" },
  { icon: "scissors" as const, label: "수선 진행", desc: "진행 중인 수선 내역과 고객 커뮤니케이션" },
  { icon: "check-circle" as const, label: "완료·정산", desc: "완료된 수선 이력과 매출 현황 파악" },
];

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

  /* ── Desktop layout ── */
  if (isDesktop) {
    return (
      <View style={desk.root}>
        {/* Left brand panel */}
        <View style={desk.brandPanel}>
          <View style={desk.blob1} />
          <View style={desk.blob2} />

          <View style={desk.brandInner}>
            {/* Logo */}
            <View style={desk.logoRow}>
              <View style={desk.logoMark}>
                <Feather name="scissors" size={20} color="#0D8F55" />
              </View>
              <Text style={desk.brandText}>수선집</Text>
            </View>

            {/* Tagline */}
            <Text style={desk.tagline}>전문가를 위한{"\n"}수선 업무 관리 플랫폼</Text>
            <Text style={desk.taglineSub}>예약부터 완료까지, 모든 업무를 한 곳에서 관리하세요.</Text>

            {/* Feature list */}
            <View style={desk.featureList}>
              {FEATURES.map((f) => (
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

        {/* Right form panel */}
        <View style={desk.formPanel}>
          <ScrollView
            showsVerticalScrollIndicator={false}
            contentContainerStyle={desk.formScroll}
            keyboardShouldPersistTaps="handled"
          >
            <View style={desk.formCard}>
              <View style={desk.cardHeader}>
                <View style={desk.cardBadge}>
                  <Feather name="shield" size={12} color="#13A664" />
                  <Text style={desk.cardBadgeText}>전문가 전용</Text>
                </View>
                <Text style={desk.formTitle}>로그인</Text>
                <Text style={desk.formSubtitle}>수선집 전문가 계정으로 로그인해주세요</Text>
              </View>

              <LoginForm {...formProps} />
            </View>
          </ScrollView>
        </View>
      </View>
    );
  }

  /* ── Mobile layout ── */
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
          {/* Logo section */}
          <View style={styles.logoSection}>
            <View style={styles.logoIconWrap}>
              <Feather name="scissors" size={28} color="#fff" />
            </View>
            <Text style={styles.brandName}>수선집</Text>
            <Text style={styles.taglineText}>고쳐쓰는 생활의 기준</Text>
          </View>

          <LoginForm {...formProps} />
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

/* ─────────────────────── Shared form styles ─────────────────────── */
const form = StyleSheet.create({
  emailSection: {
    alignSelf: "stretch",
    gap: vs(12),
  },
  inputWrapper: {
    flexDirection: "row",
    alignItems: "center",
    height: vs(52),
    borderWidth: 1,
    borderColor: C.border,
    borderRadius: hs(12),
    backgroundColor: "#FAFAFA",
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

/* ─────────────────────── Mobile styles ─────────────────────── */
const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: "#FFFFFF",
  },
  scroll: {
    flexGrow: 1,
    justifyContent: "center",
    alignItems: "center",
    paddingVertical: vs(48),
  },
  inner: {
    width: hs(335),
    alignItems: "center",
    gap: vs(56),
  },
  logoSection: {
    alignItems: "center",
    gap: vs(10),
  },
  logoIconWrap: {
    width: hs(72),
    height: hs(72),
    borderRadius: hs(20),
    backgroundColor: C.primary,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: vs(4),
    shadowColor: C.primary,
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.28,
    shadowRadius: 16,
  },
  brandName: {
    fontFamily: "YeongdoOTF-Bold",
    fontSize: ms(40),
    color: C.primary,
    letterSpacing: -1,
    lineHeight: ms(44),
  },
  taglineText: {
    fontSize: ms(14),
    color: C.textSecondary,
    textAlign: "center",
  },
});

/* ─────────────────────── Desktop styles ─────────────────────── */
const desk = StyleSheet.create({
  root: {
    flex: 1,
    flexDirection: "row" as any,
    backgroundColor: "#F0F2F5",
    ...(Platform.OS === "web" ? ({ position: "fixed" as any, top: 0, left: 0, right: 0, bottom: 0 }) : {}),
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
    gap: 12,
    marginBottom: 40,
  },
  logoMark: {
    width: 44,
    height: 44,
    borderRadius: 12,
    backgroundColor: "rgba(255,255,255,0.95)",
    alignItems: "center",
    justifyContent: "center",
  },
  brandText: {
    fontFamily: "YeongdoOTF-Bold",
    fontSize: 28,
    color: "#fff",
    letterSpacing: -0.5,
  },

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
  featureList: {
    gap: 18,
  },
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
  featureText: {
    flex: 1,
  },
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
    marginBottom: 28,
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
    lineHeight: 21,
  },
});
