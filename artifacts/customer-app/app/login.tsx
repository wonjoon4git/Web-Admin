import React, { useState } from "react";
import {
  View,
  Text,
  TextInput,
  StyleSheet,
  Pressable,
  KeyboardAvoidingView,
  Platform,
  Alert,
  ActivityIndicator,
  ScrollView,
} from "react-native";
import { router } from "expo-router";
import { Feather } from "@expo/vector-icons";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useAuth } from "@/contexts/AuthContext";
import Colors from "@/constants/colors";
import { LogoMark } from "@/components/LogoMark";

const C = Colors.light;

type View = "social" | "email";

function SocialBtn({
  onPress,
  bg,
  textColor,
  borderColor,
  children,
}: {
  onPress: () => void;
  bg: string;
  textColor: string;
  borderColor?: string;
  children: React.ReactNode;
}) {
  return (
    <Pressable
      onPress={onPress}
      style={({ pressed }) => [
        styles.socialBtn,
        { backgroundColor: bg, borderColor: borderColor ?? "transparent", borderWidth: borderColor ? 1 : 0 },
        pressed && { opacity: 0.85 },
      ]}
    >
      {children}
    </Pressable>
  );
}

export default function LoginScreen() {
  const insets = useSafeAreaInsets();
  const { login } = useAuth();
  const [view, setView] = useState<View>("social");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [showPw, setShowPw] = useState(false);

  const handleLogin = async () => {
    if (!email.trim() || !password.trim()) {
      Alert.alert("알림", "이메일과 비밀번호를 입력해주세요.");
      return;
    }
    setLoading(true);
    try {
      await login(email.trim(), password);
      router.canGoBack() ? router.back() : router.replace("/");
    } catch (e: any) {
      Alert.alert("로그인 실패", e.message || "다시 시도해주세요.");
    } finally {
      setLoading(false);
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
      <Pressable style={styles.closeBtn} onPress={() => router.canGoBack() ? router.back() : router.replace("/")}>
        <Feather name="x" size={22} color={C.text} />
      </Pressable>

      <ScrollView contentContainerStyle={styles.scroll} showsVerticalScrollIndicator={false} keyboardShouldPersistTaps="handled">
        {/* Logo */}
        <View style={styles.logoArea}>
          <Text style={styles.tagline}>고쳐쓰는 생활의 기준</Text>
          <View style={{ marginTop: 8 }}>
            <LogoMark size="lg" />
          </View>
        </View>

        {view === "social" ? (
          <View style={styles.btnArea}>
            <SocialBtn onPress={() => handleSocialNotReady("카카오")} bg={C.kakao} textColor={C.kakaoText}>
              <Feather name="message-circle" size={20} color={C.kakaoText} />
              <Text style={[styles.socialBtnText, { color: C.kakaoText }]}>카카오로 로그인</Text>
            </SocialBtn>

            <SocialBtn onPress={() => handleSocialNotReady("네이버")} bg={C.naver} textColor={C.naverText}>
              <Text style={[styles.naverN, { color: C.naverText }]}>N</Text>
              <Text style={[styles.socialBtnText, { color: C.naverText }]}>네이버로 로그인</Text>
            </SocialBtn>

            <SocialBtn onPress={() => handleSocialNotReady("Apple")} bg="#FFFFFF" textColor="#000000" borderColor={C.border}>
              <Feather name="smartphone" size={20} color="#000000" />
              <Text style={[styles.socialBtnText, { color: "#000000" }]}>Apple로 계속하기</Text>
            </SocialBtn>

            <SocialBtn onPress={() => handleSocialNotReady("휴대폰")} bg="#FFFFFF" textColor={C.text} borderColor={C.border}>
              <Feather name="phone" size={20} color={C.text} />
              <Text style={[styles.socialBtnText, { color: C.text }]}>휴대폰번호로 로그인</Text>
            </SocialBtn>

            <Pressable style={styles.emailLink} onPress={() => setView("email")}>
              <Text style={styles.emailLinkText}>이메일 또는 아이디로 로그인 </Text>
              <Feather name="chevron-right" size={14} color={C.textSecondary} />
            </Pressable>
          </View>
        ) : (
          <View style={styles.btnArea}>
            <Pressable style={styles.backToSocial} onPress={() => setView("social")}>
              <Feather name="arrow-left" size={16} color={C.primary} />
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
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: "#FFFFFF" },
  closeBtn: {
    position: "absolute",
    top: 56,
    right: 20,
    zIndex: 10,
    padding: 8,
  },
  scroll: {
    flexGrow: 1,
    paddingHorizontal: 28,
    paddingTop: 60,
    paddingBottom: 40,
  },
  logoArea: {
    alignItems: "flex-start",
    marginBottom: 48,
    marginTop: 20,
  },
  tagline: {
    fontSize: 13,
    color: C.primary,
    fontWeight: "500",
    letterSpacing: 0.2,
    marginBottom: 4,
  },
  btnArea: { gap: 12 },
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
    letterSpacing: -0.2,
  },
  naverN: {
    fontSize: 17,
    fontWeight: "900",
    width: 20,
    textAlign: "center",
  },
  emailLink: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    paddingVertical: 12,
    marginTop: 4,
  },
  emailLinkText: {
    fontSize: 13,
    color: C.textSecondary,
  },
  backToSocial: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    marginBottom: 8,
  },
  backToSocialText: {
    fontSize: 13,
    color: C.primary,
    fontWeight: "600",
  },
  emailTitle: {
    fontSize: 20,
    fontWeight: "700",
    color: C.text,
    marginBottom: 4,
  },
  inputWrapper: {
    flexDirection: "row",
    alignItems: "center",
    height: 52,
    borderWidth: 1,
    borderColor: C.border,
    borderRadius: 12,
    backgroundColor: C.background,
    paddingHorizontal: 14,
  },
  inputIcon: { marginRight: 10 },
  input: {
    flex: 1,
    fontSize: 15,
    color: C.text,
  },
  eyeBtn: {
    position: "absolute",
    right: 14,
    padding: 4,
  },
  submitBtn: {
    height: 52,
    backgroundColor: C.primary,
    borderRadius: 12,
    alignItems: "center",
    justifyContent: "center",
    marginTop: 4,
  },
  submitText: { color: "#fff", fontSize: 16, fontWeight: "700" },
  registerLink: { alignItems: "center", paddingVertical: 8 },
  registerLinkText: { fontSize: 14, color: C.textSecondary },
});
