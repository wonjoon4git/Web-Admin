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
import { hs, vs, ms } from "@/utils/responsive";

const C = Colors.light;

const IMG = {
  logoIcon: require("@/assets/images/login-logo-icon.png"),
  logoText: require("@/assets/images/login-logo-text.png"),
};

type LoginStatus = "pending" | "rejected" | null;

export default function LoginScreen() {
  const insets = useSafeAreaInsets();
  const { login } = useAuth();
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

          {/* Email Login Section */}
          <View style={styles.emailSection}>
            <Text style={styles.emailTitle}>이메일 로그인</Text>

            <View style={styles.inputWrapper}>
              <Feather name="mail" size={16} color={C.textTertiary} style={styles.inputIcon} />
              <TextInput
                style={styles.input}
                placeholder="이메일 또는 아이디"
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

            {errorMsg && (
              <View style={styles.errorBanner}>
                <Feather name="alert-circle" size={15} color="#B91C1C" style={{ marginTop: 1 }} />
                <Text style={styles.errorBannerText}>{errorMsg}</Text>
              </View>
            )}

            {loginStatus === "pending" && (
              <View style={styles.statusBanner}>
                <View style={styles.statusBannerIconWrap}>
                  <Feather name="clock" size={20} color="#B45309" />
                </View>
                <View style={styles.statusBannerBody}>
                  <Text style={styles.statusBannerTitle}>승인 검토 중</Text>
                  <Text style={styles.statusBannerDesc}>
                    가입 신청이 완료되었습니다.{"\n"}관리자 승인 후 로그인하실 수 있습니다.
                  </Text>
                </View>
              </View>
            )}

            {loginStatus === "rejected" && (
              <View style={[styles.statusBanner, styles.statusBannerRejected]}>
                <View style={[styles.statusBannerIconWrap, styles.statusBannerIconRejected]}>
                  <Feather name="x-circle" size={20} color="#B91C1C" />
                </View>
                <View style={styles.statusBannerBody}>
                  <Text style={[styles.statusBannerTitle, { color: "#B91C1C" }]}>가입 반려됨</Text>
                  <Text style={[styles.statusBannerDesc, { color: "#7F1D1D" }]}>
                    가입 신청이 반려되었습니다.{"\n"}자세한 내용은 관리자에게 문의해주세요.
                  </Text>
                </View>
              </View>
            )}

            <Pressable style={styles.registerLink} onPress={() => router.push("/register")}>
              <Text style={styles.registerLinkText}>
                계정이 없으신가요?{" "}
                <Text style={{ color: C.primary, fontWeight: "700" }}>회원가입</Text>
              </Text>
            </Pressable>
          </View>
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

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
