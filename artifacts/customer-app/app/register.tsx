import React, { useState, useCallback } from "react";
import {
  View, Text, TextInput, StyleSheet, Pressable,
  Platform, ActivityIndicator,
} from "react-native";
import { router } from "expo-router";
import { Feather } from "@expo/vector-icons";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { AuthCard } from "@/components/AuthCard";
import Colors from "@/constants/colors";
import { ms, hs, vs } from "@/lib/scale";

const C = Colors.light;
const PW_MIN = 8;

/* ── Validation helpers ──────────────────────────────── */
const validateName = (v: string) =>
  v.trim().length === 0 ? "이름을 입력해주세요" : "";

const validateEmail = (v: string) => {
  if (!v.trim()) return "이메일을 입력해주세요";
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v.trim())) return "올바른 이메일 형식이 아닙니다";
  return "";
};

const validatePassword = (v: string) => {
  if (!v) return "비밀번호를 입력해주세요";
  if (v.length < PW_MIN) return `비밀번호는 ${PW_MIN}자 이상이어야 합니다`;
  return "";
};

const validateConfirm = (v: string, pw: string) => {
  if (!v) return "비밀번호를 다시 입력해주세요";
  if (v !== pw) return "비밀번호가 일치하지 않습니다";
  return "";
};

/* ── Component ───────────────────────────────────────── */
export default function RegisterScreen() {
  const insets = useSafeAreaInsets();

  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [showPw, setShowPw] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);

  /* touched: show errors only after the user has left the field */
  const [touched, setTouched] = useState({
    name: false,
    email: false,
    password: false,
    confirmPassword: false,
  });

  const touch = useCallback(
    (field: keyof typeof touched) =>
      setTouched((prev) => ({ ...prev, [field]: true })),
    []
  );

  /* Live error strings */
  const errors = {
    name: validateName(name),
    email: validateEmail(email),
    password: validatePassword(password),
    confirmPassword: validateConfirm(confirmPassword, password),
  };

  const isFormValid = !errors.name && !errors.email && !errors.password && !errors.confirmPassword;

  /* Submit: touch everything so errors appear, then proceed if valid */
  const handleNext = () => {
    setTouched({ name: true, email: true, password: true, confirmPassword: true });
    if (!isFormValid) return;
    router.push({
      pathname: "/auth/terms",
      params: { source: "email", name: name.trim(), email: email.trim(), password },
    });
  };

  const handleBack = () => {
    if (router.canGoBack()) router.back();
    else router.replace("/login");
  };

  /* ── Sub-components ──────────────────────────────── */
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
        style={[
          styles.submitBtn,
          (loading || !isFormValid) && styles.submitBtnDisabled,
        ]}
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

  /* ── Render ─────────────────────────────────────── */
  return (
    <AuthCard header={header} footer={footer}>
      <Text style={styles.title}>회원가입</Text>
      <Text style={styles.subtitle}>수선집에 오신 것을 환영합니다</Text>

      <View style={styles.form}>
        {/* 이름 */}
        <View style={styles.fieldGroup}>
          <Text style={styles.fieldLabel}>이름</Text>
          <TextInput
            style={[
              styles.input,
              touched.name && errors.name ? styles.inputError : undefined,
            ]}
            placeholder="이름을 입력하세요"
            placeholderTextColor={C.textTertiary}
            value={name}
            onChangeText={setName}
            onBlur={() => touch("name")}
            textContentType="name"
          />
          {touched.name && errors.name ? (
            <View style={styles.errorRow}>
              <Feather name="alert-circle" size={12} color="#E53E3E" />
              <Text style={styles.errorText}>{errors.name}</Text>
            </View>
          ) : null}
        </View>

        {/* 이메일 */}
        <View style={styles.fieldGroup}>
          <Text style={styles.fieldLabel}>이메일</Text>
          <TextInput
            style={[
              styles.input,
              touched.email && errors.email ? styles.inputError : undefined,
            ]}
            placeholder="이메일을 입력하세요"
            placeholderTextColor={C.textTertiary}
            value={email}
            onChangeText={setEmail}
            onBlur={() => touch("email")}
            autoCapitalize="none"
            keyboardType="email-address"
            textContentType="emailAddress"
          />
          {touched.email && errors.email ? (
            <View style={styles.errorRow}>
              <Feather name="alert-circle" size={12} color="#E53E3E" />
              <Text style={styles.errorText}>{errors.email}</Text>
            </View>
          ) : null}
        </View>

        {/* 비밀번호 */}
        <View style={styles.fieldGroup}>
          <Text style={styles.fieldLabel}>비밀번호</Text>
          <View style={styles.pwWrap}>
            <TextInput
              style={[
                styles.input,
                styles.pwInput,
                touched.password && errors.password ? styles.inputError : undefined,
              ]}
              placeholder="비밀번호를 입력하세요 (8자 이상)"
              placeholderTextColor={C.textTertiary}
              value={password}
              onChangeText={(v) => {
                setPassword(v);
                /* Re-validate confirm live once user starts typing */
                if (touched.confirmPassword) {
                  setTouched((p) => ({ ...p, confirmPassword: true }));
                }
              }}
              onBlur={() => touch("password")}
              secureTextEntry={!showPw}
              textContentType="newPassword"
            />
            <Pressable style={styles.eyeBtn} onPress={() => setShowPw(!showPw)}>
              <Feather name={showPw ? "eye-off" : "eye"} size={ms(18)} color={C.textTertiary} />
            </Pressable>
          </View>
          {touched.password && errors.password ? (
            <View style={styles.errorRow}>
              <Feather name="alert-circle" size={12} color="#E53E3E" />
              <Text style={styles.errorText}>{errors.password}</Text>
            </View>
          ) : null}
          {/* Password strength hint when no error */}
          {!errors.password && password.length > 0 ? (
            <View style={styles.errorRow}>
              <Feather name="check-circle" size={12} color="#38A169" />
              <Text style={[styles.errorText, { color: "#38A169" }]}>사용 가능한 비밀번호입니다</Text>
            </View>
          ) : null}
        </View>

        {/* 비밀번호 확인 */}
        <View style={styles.fieldGroup}>
          <Text style={styles.fieldLabel}>비밀번호 확인</Text>
          <View style={styles.pwWrap}>
            <TextInput
              style={[
                styles.input,
                styles.pwInput,
                touched.confirmPassword && errors.confirmPassword ? styles.inputError : undefined,
                touched.confirmPassword && !errors.confirmPassword && confirmPassword.length > 0
                  ? styles.inputSuccess
                  : undefined,
              ]}
              placeholder="비밀번호를 다시 입력하세요"
              placeholderTextColor={C.textTertiary}
              value={confirmPassword}
              onChangeText={setConfirmPassword}
              onBlur={() => touch("confirmPassword")}
              secureTextEntry={!showConfirm}
              textContentType="newPassword"
            />
            <Pressable style={styles.eyeBtn} onPress={() => setShowConfirm(!showConfirm)}>
              <Feather name={showConfirm ? "eye-off" : "eye"} size={ms(18)} color={C.textTertiary} />
            </Pressable>
          </View>
          {touched.confirmPassword && errors.confirmPassword ? (
            <View style={styles.errorRow}>
              <Feather name="alert-circle" size={12} color="#E53E3E" />
              <Text style={styles.errorText}>{errors.confirmPassword}</Text>
            </View>
          ) : null}
          {touched.confirmPassword && !errors.confirmPassword && confirmPassword.length > 0 ? (
            <View style={styles.errorRow}>
              <Feather name="check-circle" size={12} color="#38A169" />
              <Text style={[styles.errorText, { color: "#38A169" }]}>비밀번호가 일치합니다</Text>
            </View>
          ) : null}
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

  fieldGroup: { gap: vs(4) },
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
  inputError: {
    borderColor: "#E53E3E",
    backgroundColor: "#FFF5F5",
  },
  inputSuccess: {
    borderColor: "#38A169",
    backgroundColor: "#F0FFF4",
  },

  pwWrap: {
    position: "relative",
    justifyContent: "center",
  },
  pwInput: {
    paddingRight: hs(44),
  },
  eyeBtn: {
    position: "absolute",
    right: hs(14),
    top: 0,
    bottom: 0,
    justifyContent: "center",
  },

  errorRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: hs(4),
    marginTop: vs(2),
  },
  errorText: {
    fontSize: ms(12),
    color: "#E53E3E",
  },

  submitBtn: {
    backgroundColor: C.primary,
    height: vs(54),
    borderRadius: hs(12),
    alignItems: "center",
    justifyContent: "center",
  },
  submitBtnDisabled: {
    backgroundColor: "#B2D8C2",
  },
  submitText: { color: "#fff", fontSize: ms(16), fontWeight: "700" },

  switchBtn: { marginTop: vs(16), alignItems: "center" },
  switchText: { fontSize: ms(14), color: C.textSecondary },
});
