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
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useAuth } from "@/contexts/AuthContext";
import Colors from "@/constants/colors";

const C = Colors.light;

export default function LoginScreen() {
  const insets = useSafeAreaInsets();
  const { login } = useAuth();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);

  const handleLogin = async () => {
    if (!email.trim() || !password.trim()) {
      Alert.alert("알림", "이메일과 비밀번호를 입력해주세요.");
      return;
    }
    setLoading(true);
    try {
      await login(email.trim(), password);
      if (router.canGoBack()) {
        router.back();
      } else {
        router.replace("/");
      }
    } catch (e: any) {
      Alert.alert("로그인 실패", e.message || "다시 시도해주세요.");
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
        <Pressable onPress={() => router.back()} style={styles.backBtn}>
          <Feather name="x" size={24} color={C.text} />
        </Pressable>
      </View>

      <View style={styles.content}>
        <Text style={styles.title}>로그인</Text>
        <Text style={styles.subtitle}>수선집 서비스를 이용해보세요</Text>

        <View style={styles.form}>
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
            placeholder="비밀번호"
            placeholderTextColor={C.textTertiary}
            value={password}
            onChangeText={setPassword}
            secureTextEntry
            textContentType="password"
          />
          <Pressable
            style={[styles.submitBtn, loading && { opacity: 0.7 }]}
            onPress={handleLogin}
            disabled={loading}
          >
            {loading ? (
              <ActivityIndicator color="#fff" />
            ) : (
              <Text style={styles.submitText}>로그인</Text>
            )}
          </Pressable>
        </View>

        <Pressable onPress={() => { router.back(); router.push("/register"); }} style={styles.switchBtn}>
          <Text style={styles.switchText}>
            계정이 없으신가요? <Text style={{ color: C.primary, fontWeight: "600" }}>회원가입</Text>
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
  content: { flex: 1, paddingHorizontal: 24, justifyContent: "center", marginTop: -60 },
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
