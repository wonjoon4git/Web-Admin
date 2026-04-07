import { useState, useEffect, useRef } from "react";
import {
  View, Text, TextInput, Pressable, StyleSheet,
  Alert, ActivityIndicator, KeyboardAvoidingView, Platform,
  ScrollView,
} from "react-native";
import { router, useLocalSearchParams } from "expo-router";
import { Feather } from "@expo/vector-icons";
import { useAuth } from "@/contexts/AuthContext";
import Colors from "@/constants/colors";
import { ms, hs, vs } from "@/lib/scale";

const C = Colors.light;
const OTP_SECONDS = 180;

export default function PhoneVerifyScreen() {
  const { source, name, email, password } = useLocalSearchParams<{
    source?: string;
    name?: string;
    email?: string;
    password?: string;
  }>();
  const { sendOtp, verifyOtp, confirmSocialConsent, confirmKakaoConsent, register } = useAuth();

  const [phone, setPhone] = useState("");
  const [code, setCode] = useState("");
  const [step, setStep] = useState<"phone" | "otp">("phone");

  const [sendLoading, setSendLoading] = useState(false);
  const [verifyLoading, setVerifyLoading] = useState(false);
  const [devCode, setDevCode] = useState<string | null>(null);

  const [seconds, setSeconds] = useState(0);
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);

  const startTimer = () => {
    if (timerRef.current) clearInterval(timerRef.current);
    setSeconds(OTP_SECONDS);
    timerRef.current = setInterval(() => {
      setSeconds(s => {
        if (s <= 1) { clearInterval(timerRef.current!); return 0; }
        return s - 1;
      });
    }, 1000);
  };

  useEffect(() => () => { if (timerRef.current) clearInterval(timerRef.current); }, []);

  const formatTime = (s: number) => {
    const m = Math.floor(s / 60);
    const rem = s % 60;
    return `${m.toString().padStart(2, "0")}:${rem.toString().padStart(2, "0")}`;
  };

  const cleanPhone = (raw: string) => raw.replace(/[^0-9]/g, "");

  const handleSend = async () => {
    const p = cleanPhone(phone);
    if (!/^01[0-9]{8,9}$/.test(p)) {
      Alert.alert("알림", "올바른 휴대폰 번호를 입력해주세요.\n(예: 01012345678)");
      return;
    }
    setSendLoading(true);
    try {
      const res = await sendOtp(p);
      setDevCode(res.devCode ?? null);
      setStep("otp");
      startTimer();
    } catch (err) {
      const msg = err instanceof Error ? err.message : "다시 시도해주세요.";
      Alert.alert("오류", msg);
    } finally {
      setSendLoading(false);
    }
  };

  const handleResend = async () => {
    setCode("");
    const p = cleanPhone(phone);
    setSendLoading(true);
    try {
      const res = await sendOtp(p);
      setDevCode(res.devCode ?? null);
      startTimer();
    } catch (err) {
      const msg = err instanceof Error ? err.message : "다시 시도해주세요.";
      Alert.alert("오류", msg);
    } finally {
      setSendLoading(false);
    }
  };

  const handleVerify = async () => {
    const p = cleanPhone(phone);
    if (code.length !== 6) {
      Alert.alert("알림", "6자리 인증번호를 입력해주세요.");
      return;
    }
    if (seconds === 0) {
      Alert.alert("알림", "인증번호가 만료되었습니다. 재전송해주세요.");
      return;
    }
    setVerifyLoading(true);
    try {
      await verifyOtp(p, code);

      if (source === "email") {
        if (!name || !email || !password) {
          Alert.alert("오류", "가입 정보가 누락되었습니다. 다시 시도해주세요.");
          router.replace("/register");
          return;
        }
        await register(name, email, password, p);
      } else if (source === "naver") {
        await confirmSocialConsent(p, "naver");
      } else {
        await confirmKakaoConsent(p);
      }

      router.replace("/(tabs)");
    } catch (err) {
      const msg = err instanceof Error ? err.message : "다시 시도해주세요.";
      Alert.alert("인증 실패", msg);
    } finally {
      setVerifyLoading(false);
    }
  };

  const handleBack = () => {
    if (step === "otp") {
      setStep("phone");
      setCode("");
      setDevCode(null);
      if (timerRef.current) clearInterval(timerRef.current);
      setSeconds(0);
    } else {
      router.back();
    }
  };

  const isPhoneValid = /^01[0-9]{8,9}$/.test(cleanPhone(phone));
  const isCodeValid = code.length === 6 && seconds > 0;

  return (
    <KeyboardAvoidingView
      style={styles.container}
      behavior={Platform.OS === "ios" ? "padding" : undefined}
    >
      {/* Back */}
      <Pressable style={styles.backBtn} onPress={handleBack} hitSlop={12}>
        <Feather name="chevron-left" size={ms(24)} color={C.text} />
      </Pressable>

      <ScrollView
        style={styles.scroll}
        contentContainerStyle={styles.scrollContent}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
      >
        {step === "phone" ? (
          /* ── Step 1: 휴대폰 번호 입력 ── */
          <>
            <Text style={styles.title}>
              본인인증을 위해{"\n"}휴대폰번호를 입력해주세요.
            </Text>

            <Text style={styles.fieldLabel}>휴대폰번호</Text>
            <View style={styles.inputBox}>
              <TextInput
                style={styles.input}
                placeholder="- 없이 숫자만 입력"
                placeholderTextColor="#BBBBBB"
                value={phone}
                onChangeText={t => setPhone(cleanPhone(t))}
                keyboardType="number-pad"
                maxLength={11}
                autoFocus
              />
            </View>
          </>
        ) : (
          /* ── Step 2: OTP 입력 ── */
          <>
            <Text style={styles.title}>
              문자로 전송된{"\n"}인증번호를 입력해주세요.
            </Text>

            {/* Dev hint */}
            {devCode && (
              <View style={styles.devHint}>
                <Feather name="info" size={ms(13)} color="#1A6FBF" />
                <Text style={styles.devHintText}>
                  테스트 인증번호: <Text style={styles.devCode}>{devCode}</Text>
                </Text>
              </View>
            )}

            {/* OTP 입력 */}
            <Text style={styles.fieldLabel}>인증번호</Text>
            <View style={[styles.inputBox, styles.inputBoxRow]}>
              <TextInput
                style={[styles.input, { flex: 1 }]}
                placeholder="6자리 숫자 입력"
                placeholderTextColor="#BBBBBB"
                value={code}
                onChangeText={t => setCode(cleanPhone(t))}
                keyboardType="number-pad"
                maxLength={6}
                autoFocus
              />
              {seconds > 0 && (
                <Text style={styles.timer}>{formatTime(seconds)}</Text>
              )}
            </View>

            {/* 재전송 */}
            <View style={styles.resendRow}>
              <Text style={styles.resendGuide}>인증번호를 받지 못하셨나요?</Text>
              <Pressable onPress={handleResend} disabled={sendLoading} hitSlop={8}>
                {sendLoading
                  ? <ActivityIndicator size="small" color={C.primary} />
                  : <Text style={styles.resendBtn}>재전송</Text>
                }
              </Pressable>
            </View>

            {/* 전송된 번호 */}
            <View style={styles.sentToRow}>
              <Feather name="smartphone" size={ms(14)} color={C.textSecondary} />
              <Text style={styles.sentToText}>
                {cleanPhone(phone).replace(/(\d{3})(\d{3,4})(\d{4})/, "$1-$2-$3")}으로 전송됨
              </Text>
            </View>
          </>
        )}
      </ScrollView>

      {/* Footer 버튼 */}
      <View style={styles.footer}>
        {step === "phone" ? (
          <Pressable
            style={[styles.confirmBtn, (!isPhoneValid || sendLoading) && styles.confirmBtnDisabled]}
            onPress={handleSend}
            disabled={!isPhoneValid || sendLoading}
          >
            {sendLoading
              ? <ActivityIndicator size="small" color="#fff" />
              : <Text style={styles.confirmBtnText}>인증번호 받기</Text>
            }
          </Pressable>
        ) : (
          <Pressable
            style={[styles.confirmBtn, (!isCodeValid || verifyLoading) && styles.confirmBtnDisabled]}
            onPress={handleVerify}
            disabled={!isCodeValid || verifyLoading}
          >
            {verifyLoading
              ? <ActivityIndicator size="small" color="#fff" />
              : <Text style={styles.confirmBtnText}>확인</Text>
            }
          </Pressable>
        )}
      </View>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: "#FFFFFF" },

  backBtn: {
    paddingHorizontal: hs(16),
    paddingTop: vs(56),
    paddingBottom: vs(8),
    alignSelf: "flex-start",
  },

  scroll: { flex: 1 },
  scrollContent: {
    paddingHorizontal: hs(24),
    paddingTop: vs(16),
    paddingBottom: vs(24),
  },

  title: {
    fontSize: ms(24),
    fontWeight: "700",
    color: C.text,
    lineHeight: ms(34),
    marginBottom: vs(40),
  },

  fieldLabel: {
    fontSize: ms(13),
    color: C.textSecondary,
    marginBottom: vs(8),
    fontWeight: "500",
  },

  inputBox: {
    borderWidth: 1,
    borderColor: "#E0E0E0",
    borderRadius: hs(10),
    paddingHorizontal: hs(16),
    paddingVertical: vs(14),
    backgroundColor: "#FAFAFA",
  },
  inputBoxRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: hs(8),
  },
  input: {
    fontSize: ms(16),
    color: C.text,
    padding: 0,
  },

  timer: {
    fontSize: ms(14),
    color: "#E53935",
    fontWeight: "700",
  },

  resendRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: hs(8),
    marginTop: vs(14),
    marginBottom: vs(20),
  },
  resendGuide: {
    fontSize: ms(13),
    color: C.textSecondary,
  },
  resendBtn: {
    fontSize: ms(13),
    color: C.primary,
    fontWeight: "700",
    textDecorationLine: "underline",
  },

  sentToRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: hs(6),
    backgroundColor: "#F5F5F5",
    borderRadius: hs(8),
    paddingHorizontal: hs(12),
    paddingVertical: vs(10),
  },
  sentToText: {
    fontSize: ms(13),
    color: C.textSecondary,
  },

  devHint: {
    flexDirection: "row",
    alignItems: "center",
    gap: hs(6),
    backgroundColor: "#EBF3FC",
    borderRadius: hs(8),
    paddingHorizontal: hs(12),
    paddingVertical: vs(8),
    marginBottom: vs(20),
  },
  devHintText: { fontSize: ms(13), color: "#1A6FBF" },
  devCode: { fontWeight: "700", letterSpacing: 1 },

  footer: {
    paddingHorizontal: hs(24),
    paddingBottom: vs(40),
    paddingTop: vs(12),
    backgroundColor: "#FFFFFF",
  },
  confirmBtn: {
    height: vs(56),
    backgroundColor: C.primary,
    borderRadius: hs(12),
    alignItems: "center",
    justifyContent: "center",
  },
  confirmBtnDisabled: { backgroundColor: "#DDDDDD" },
  confirmBtnText: { fontSize: ms(16), fontWeight: "700", color: "#FFFFFF" },
});
