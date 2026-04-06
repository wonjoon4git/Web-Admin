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
} from "react-native";
import { router } from "expo-router";
import { Feather } from "@expo/vector-icons";
import * as WebBrowser from "expo-web-browser";
import { PngIcon } from "@/components/PngIcon";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useAuth } from "@/contexts/AuthContext";
import Colors from "@/constants/colors";
import { ms, hs, vs } from "@/lib/scale";

const PRIVACY_URL = "https://suseonzip.com/privacy";

const C = Colors.light;

export default function RegisterScreen() {
  const insets = useSafeAreaInsets();
  const { register } = useAuth();
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [privacyAgreed, setPrivacyAgreed] = useState(false);
  const [loading, setLoading] = useState(false);

  const openPrivacy = async () => {
    if (Platform.OS === "web") {
      window.open(PRIVACY_URL, "_blank");
    } else {
      await WebBrowser.openBrowserAsync(PRIVACY_URL);
    }
  };

  const handleRegister = async () => {
    if (!name.trim() || !email.trim() || !password.trim()) {
      Alert.alert("알림", "모든 항목을 입력해주세요.");
      return;
    }
    if (password !== confirmPassword) {
      Alert.alert("알림", "비밀번호가 일치하지 않습니다.");
      return;
    }
    if (!privacyAgreed) {
      Alert.alert("알림", "개인정보 처리방침에 동의해주세요.");
      return;
    }
    setLoading(true);
    try {
      await register(name.trim(), email.trim(), password);
      router.replace("/(tabs)");
    } catch (err) {
      const msg = err instanceof Error ? err.message : "다시 시도해주세요.";
      Alert.alert("회원가입 실패", msg);
    } finally {
      setLoading(false);
    }
  };

  return (
    <KeyboardAvoidingView
      style={[styles.container, { paddingTop: insets.top }]}
      behavior={Platform.OS === "ios" ? "padding" : undefined}
    >
      <View style={styles.topBar}>
        <Pressable onPress={() => router.canGoBack() ? router.back() : router.replace("/login")} style={styles.backBtn}>
          <PngIcon name="x" size={ms(24)} color={C.text} />
        </Pressable>
      </View>
      <View style={styles.content}>
        <Text style={styles.title}>회원가입</Text>
        <Text style={styles.subtitle}>수선집에 오신 것을 환영합니다</Text>
        <View style={styles.form}>
          <TextInput style={styles.input} placeholder="이름" placeholderTextColor={C.textTertiary} value={name} onChangeText={setName} textContentType="name" />
          <TextInput style={styles.input} placeholder="이메일" placeholderTextColor={C.textTertiary} value={email} onChangeText={setEmail} autoCapitalize="none" keyboardType="email-address" textContentType="emailAddress" />
          <TextInput style={styles.input} placeholder="비밀번호" placeholderTextColor={C.textTertiary} value={password} onChangeText={setPassword} secureTextEntry textContentType="newPassword" />
          <TextInput style={styles.input} placeholder="비밀번호 확인" placeholderTextColor={C.textTertiary} value={confirmPassword} onChangeText={setConfirmPassword} secureTextEntry textContentType="newPassword" />

          <Pressable style={styles.privacyRow} onPress={() => setPrivacyAgreed(!privacyAgreed)}>
            <View style={[styles.checkbox, privacyAgreed && styles.checkboxChecked]}>
              {privacyAgreed && <Feather name="check" size={ms(12)} color="#fff" />}
            </View>
            <Text style={styles.privacyLabel}>
              <Text style={styles.required}>[필수] </Text>
              개인정보 처리방침에 동의합니다
            </Text>
            <Pressable onPress={openPrivacy} hitSlop={8}>
              <Text style={styles.privacyLink}>보기</Text>
            </Pressable>
          </Pressable>

          <Pressable style={[styles.submitBtn, loading && { opacity: 0.7 }]} onPress={handleRegister} disabled={loading}>
            {loading ? <ActivityIndicator color="#fff" /> : <Text style={styles.submitText}>회원가입</Text>}
          </Pressable>
        </View>
        <Pressable onPress={() => { router.back(); router.push("/login"); }} style={styles.switchBtn}>
          <Text style={styles.switchText}>
            이미 계정이 있으신가요? <Text style={{ color: C.primary, fontWeight: "600" }}>로그인</Text>
          </Text>
        </Pressable>
      </View>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: C.surface },
  topBar: { flexDirection: "row", paddingHorizontal: hs(16), paddingVertical: vs(8) },
  backBtn: { padding: hs(4) },
  content: { flex: 1, paddingHorizontal: hs(24), justifyContent: "center", marginTop: vs(-40) },
  title: { fontSize: ms(28), fontWeight: "700", color: C.text, marginBottom: vs(8) },
  subtitle: { fontSize: ms(15), color: C.textSecondary, marginBottom: vs(32) },
  form: { gap: vs(12) },
  input: { height: vs(50), borderWidth: 1, borderColor: C.border, borderRadius: hs(10), paddingHorizontal: hs(16), fontSize: ms(15), color: C.text, backgroundColor: C.background },
  privacyRow: { flexDirection: "row", alignItems: "center", gap: hs(8), paddingVertical: vs(4) },
  checkbox: {
    width: hs(20), height: hs(20), borderRadius: hs(5), borderWidth: 1.5, borderColor: C.border,
    alignItems: "center", justifyContent: "center", backgroundColor: C.background,
  },
  checkboxChecked: { backgroundColor: C.primary, borderColor: C.primary },
  privacyLabel: { flex: 1, fontSize: ms(13), color: C.text },
  required: { color: C.primary, fontWeight: "600" },
  privacyLink: { fontSize: ms(13), color: C.primary, fontWeight: "500" },
  submitBtn: { backgroundColor: C.primary, height: vs(50), borderRadius: hs(10), alignItems: "center", justifyContent: "center", marginTop: vs(4) },
  submitText: { color: "#fff", fontSize: ms(16), fontWeight: "600" },
  switchBtn: { marginTop: vs(24), alignItems: "center" },
  switchText: { fontSize: ms(14), color: C.textSecondary },
});
