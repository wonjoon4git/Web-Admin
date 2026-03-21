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
import { PngIcon } from "@/components/PngIcon";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useAuth } from "@/contexts/AuthContext";
import Colors from "@/constants/colors";

const C = Colors.light;

export default function RegisterScreen() {
  const insets = useSafeAreaInsets();
  const { register } = useAuth();
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [loading, setLoading] = useState(false);

  const handleRegister = async () => {
    if (!name.trim() || !email.trim() || !phone.trim() || !password.trim()) {
      Alert.alert("알림", "모든 항목을 입력해주세요.");
      return;
    }
    if (password !== confirmPassword) {
      Alert.alert("알림", "비밀번호가 일치하지 않습니다.");
      return;
    }
    setLoading(true);
    try {
      await register(name.trim(), email.trim(), phone.trim(), password);
      router.replace("/(tabs)");
    } catch (e: unknown) {
      Alert.alert("회원가입 실패", e instanceof Error ? e.message : "다시 시도해주세요.");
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
        <Pressable
          onPress={() => (router.canGoBack() ? router.back() : router.replace("/login"))}
          style={styles.backBtn}
        >
          <PngIcon name="x" size={24} color={C.text} />
        </Pressable>
      </View>

      <View style={styles.content}>
        <Text style={styles.title}>회원가입</Text>
        <Text style={styles.subtitle}>수선집에 오신 것을 환영합니다</Text>

        <View style={styles.form}>
          <TextInput
            style={styles.input}
            placeholder="이름"
            placeholderTextColor={C.textTertiary}
            value={name}
            onChangeText={setName}
            textContentType="name"
          />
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
          <TextInput
            style={styles.input}
            placeholder="전화번호"
            placeholderTextColor={C.textTertiary}
            value={phone}
            onChangeText={setPhone}
            keyboardType="phone-pad"
            textContentType="telephoneNumber"
          />
          <TextInput
            style={styles.input}
            placeholder="비밀번호"
            placeholderTextColor={C.textTertiary}
            value={password}
            onChangeText={setPassword}
            secureTextEntry
            textContentType="newPassword"
          />
          <TextInput
            style={styles.input}
            placeholder="비밀번호 확인"
            placeholderTextColor={C.textTertiary}
            value={confirmPassword}
            onChangeText={setConfirmPassword}
            secureTextEntry
            textContentType="newPassword"
          />

          <Pressable
            style={[styles.submitBtn, loading && { opacity: 0.7 }]}
            onPress={handleRegister}
            disabled={loading}
          >
            {loading ? (
              <ActivityIndicator color="#fff" />
            ) : (
              <Text style={styles.submitText}>회원가입</Text>
            )}
          </Pressable>
        </View>

        <Pressable
          onPress={() => router.replace("/login")}
          style={styles.switchBtn}
        >
          <Text style={styles.switchText}>
            이미 계정이 있으신가요?{" "}
            <Text style={{ color: C.primary, fontWeight: "600" }}>로그인</Text>
          </Text>
        </Pressable>
      </View>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: C.surface },
  topBar: { flexDirection: "row", paddingHorizontal: 16, paddingVertical: 8 },
  backBtn: { padding: 4 },
  content: {
    flex: 1,
    paddingHorizontal: 24,
    justifyContent: "center",
    marginTop: -40,
  },
  title: { fontSize: 28, fontWeight: "700", color: C.text, marginBottom: 8 },
  subtitle: { fontSize: 15, color: C.textSecondary, marginBottom: 32 },
  form: { gap: 12 },
  input: {
    height: 50,
    borderWidth: 1,
    borderColor: C.border,
    borderRadius: 10,
    paddingHorizontal: 16,
    fontSize: 15,
    color: C.text,
    backgroundColor: C.background,
  },
  submitBtn: {
    backgroundColor: C.primary,
    height: 50,
    borderRadius: 10,
    alignItems: "center",
    justifyContent: "center",
    marginTop: 4,
  },
  submitText: { color: "#fff", fontSize: 16, fontWeight: "600" },
  switchBtn: { marginTop: 24, alignItems: "center" },
  switchText: { fontSize: 14, color: C.textSecondary },
});
