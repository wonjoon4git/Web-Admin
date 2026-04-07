import React, { useState } from "react";
import {
  View, Text, TextInput, StyleSheet, Pressable,
  Platform, Alert, ActivityIndicator,
} from "react-native";
import { router } from "expo-router";
import { Feather } from "@expo/vector-icons";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { AuthCard } from "@/components/AuthCard";
import Colors from "@/constants/colors";
import { ms, hs, vs } from "@/lib/scale";

const C = Colors.light;

export default function RegisterScreen() {
  const insets = useSafeAreaInsets();
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [loading, setLoading] = useState(false);

  const handleNext = () => {
    if (!name.trim() || !email.trim() || !password.trim()) {
      Alert.alert("알림", "모든 항목을 입력해주세요.");
      return;
    }
    if (password !== confirmPassword) {
      Alert.alert("알림", "비밀번호가 일치하지 않습니다.");
      return;
    }
    router.push({
      pathname: "/auth/terms",
      params: { source: "email", name: name.trim(), email: email.trim(), password },
    });
  };

  const handleBack = () => {
    if (router.canGoBack()) router.back();
    else router.replace("/login");
  };

  const header = (
    <Pressable
      style={[styles.backBtn, { paddingTop: Platform.OS === "web" ? 8 : Math.max(insets.top, vs(48)) }]}
      onPress={handleBack}
      hitSlop={12}
    >
      <Feather name="x" size={ms(22)} color={C.text} />
    </Pressable>
  );

  const footer = (
    <>
      <Pressable
        style={[styles.submitBtn, loading && { opacity: 0.7 }]}
        onPress={handleNext}
        disabled={loading}
      >
        {loading
          ? <ActivityIndicator color="#fff" />
          : <Text style={styles.submitText}>다음</Text>
        }
      </Pressable>
      <Pressable
        onPress={() => { handleBack(); router.push("/login"); }}
        style={styles.switchBtn}
      >
        <Text style={styles.switchText}>
          이미 계정이 있으신가요?{" "}
          <Text style={{ color: C.primary, fontWeight: "600" }}>로그인</Text>
        </Text>
      </Pressable>
    </>
  );

  return (
    <AuthCard header={header} footer={footer}>
      <Text style={styles.title}>회원가입</Text>
      <Text style={styles.subtitle}>수선집에 오신 것을 환영합니다</Text>

      <View style={styles.form}>
        <View style={styles.fieldGroup}>
          <Text style={styles.fieldLabel}>이름</Text>
          <TextInput
            style={styles.input}
            placeholder="이름을 입력하세요"
            placeholderTextColor={C.textTertiary}
            value={name}
            onChangeText={setName}
            textContentType="name"
          />
        </View>

        <View style={styles.fieldGroup}>
          <Text style={styles.fieldLabel}>이메일</Text>
          <TextInput
            style={styles.input}
            placeholder="이메일을 입력하세요"
            placeholderTextColor={C.textTertiary}
            value={email}
            onChangeText={setEmail}
            autoCapitalize="none"
            keyboardType="email-address"
            textContentType="emailAddress"
          />
        </View>

        <View style={styles.fieldGroup}>
          <Text style={styles.fieldLabel}>비밀번호</Text>
          <TextInput
            style={styles.input}
            placeholder="비밀번호를 입력하세요"
            placeholderTextColor={C.textTertiary}
            value={password}
            onChangeText={setPassword}
            secureTextEntry
            textContentType="newPassword"
          />
        </View>

        <View style={styles.fieldGroup}>
          <Text style={styles.fieldLabel}>비밀번호 확인</Text>
          <TextInput
            style={styles.input}
            placeholder="비밀번호를 다시 입력하세요"
            placeholderTextColor={C.textTertiary}
            value={confirmPassword}
            onChangeText={setConfirmPassword}
            secureTextEntry
            textContentType="newPassword"
          />
        </View>
      </View>
    </AuthCard>
  );
}

const styles = StyleSheet.create({
  backBtn: {
    paddingHorizontal: hs(4),
    paddingBottom: vs(8),
    alignSelf: "flex-start",
  },

  title: {
    fontSize: ms(26),
    fontWeight: "700",
    color: C.text,
    marginBottom: vs(6),
  },
  subtitle: {
    fontSize: ms(14),
    color: C.textSecondary,
    marginBottom: vs(32),
  },

  form: { gap: vs(16) },

  fieldGroup: { gap: vs(6) },
  fieldLabel: {
    fontSize: ms(13),
    fontWeight: "500",
    color: C.textSecondary,
  },
  input: {
    height: vs(50),
    borderWidth: 1,
    borderColor: C.border,
    borderRadius: hs(10),
    paddingHorizontal: hs(16),
    fontSize: ms(15),
    color: C.text,
    backgroundColor: "#FAFAFA",
  },

  submitBtn: {
    backgroundColor: C.primary,
    height: vs(54),
    borderRadius: hs(12),
    alignItems: "center",
    justifyContent: "center",
  },
  submitText: { color: "#fff", fontSize: ms(16), fontWeight: "700" },

  switchBtn: { marginTop: vs(16), alignItems: "center" },
  switchText: { fontSize: ms(14), color: C.textSecondary },
});
