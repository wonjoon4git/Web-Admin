import { useState, useEffect, useRef } from "react";
import {
  View, Text, TextInput, Pressable, StyleSheet,
  ActivityIndicator, Platform,
} from "react-native";
import { router, useLocalSearchParams } from "expo-router";
import { Feather } from "@expo/vector-icons";
import { useAuth } from "@/contexts/AuthContext";
import { AuthCard } from "@/components/AuthCard";
import Colors from "@/constants/colors";
import { ms, hs, vs } from "@/lib/scale";
import { useSafeAreaInsets } from "react-native-safe-area-context";

const C = Colors.light;
const OTP_SECONDS = 180;

export default function PhoneVerifyScreen() {
  const insets = useSafeAreaInsets();
  const { source, name, email, password, smsMarketing, emailMarketing } = useLocalSearchParams<{
    source?: string;
    name?: string;
    email?: string;
    password?: string;
    smsMarketing?: string;
    emailMarketing?: string;
  }>();
  const { sendOtp, verifyOtp, confirmSocialConsent, confirmKakaoConsent, register } = useAuth();
  const marketing = {
    agreedMarketingSms: smsMarketing === "1",
    agreedMarketingEmail: emailMarketing === "1",
  };

  const [phone, setPhone] = useState("");
  const [code, setCode] = useState("");
  const [step, setStep] = useState<"phone" | "otp">("phone");

  const [sendLoading, setSendLoading] = useState(false);
  const [verifyLoading, setVerifyLoading] = useState(false);
  const [devCode, setDevCode] = useState<string | null>(null);

  const [seconds, setSeconds] = useState(0);
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);

  const [sendError, setSendError] = useState("");
  const [verifyError, setVerifyError] = useState("");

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
      setSendError("올바른 휴대폰 번호를 입력해주세요. (예: 01012345678)");
      return;
    }
    setSendError("");
    setSendLoading(true);
    try {
      const res = await sendOtp(p);
      setDevCode(res.devCode ?? null);
      setStep("otp");
      startTimer();
    } catch (err) {
      setSendError(err instanceof Error ? err.message : "다시 시도해주세요.");
    } finally {
      setSendLoading(false);
    }
  };

  const handleResend = async () => {
    setCode("");
    setVerifyError("");
    const p = cleanPhone(phone);
    setSendLoading(true);
    try {
      const res = await sendOtp(p);
      setDevCode(res.devCode ?? null);
      startTimer();
    } catch (err) {
      setVerifyError(err instanceof Error ? err.message : "재전송에 실패했습니다.");
    } finally {
      setSendLoading(false);
    }
  };

  const handleVerify = async () => {
    const p = cleanPhone(phone);
    setVerifyError("");

    if (code.length !== 6) {
      setVerifyError("6자리 인증번호를 입력해주세요.");
      return;
    }
    if (seconds === 0) {
      setVerifyError("인증번호가 만료되었습니다. 재전송해주세요.");
      return;
    }
    setVerifyLoading(true);
    try {
      await verifyOtp(p, code);

      if (source === "email") {
        if (!name || !email || !password) {
          setVerifyError("가입 정보가 누락되었습니다. 다시 시도해주세요.");
          router.replace("/register");
          return;
        }
        await register(name, email, password, p, marketing);
      } else if (source === "naver") {
        await confirmSocialConsent(p, "naver", marketing);
      } else {
        await confirmKakaoConsent(p, marketing);
      }

      router.replace("/(tabs)");
    } catch (err) {
      setVerifyError(err instanceof Error ? err.message : "인증에 실패했습니다. 다시 시도해주세요.");
    } finally {
      setVerifyLoading(false);
    }
  };

  const handleBack = () => {
    if (step === "otp") {
      setStep("phone");
      setCode("");
      setDevCode(null);
      setVerifyError("");
      if (timerRef.current) clearInterval(timerRef.current);
      setSeconds(0);
    } else {
      router.back();
    }
  };

  const isPhoneValid = /^01[0-9]{8,9}$/.test(cleanPhone(phone));
  const isCodeValid = code.length === 6 && seconds > 0;

  const header = (
    <Pressable
      style={[styles.backBtn, { paddingTop: Platform.OS === "web" ? 8 : Math.max(insets.top, vs(48)) }]}
      onPress={handleBack}
      hitSlop={12}
    >
      <Feather name="chevron-left" size={ms(24)} color={C.text} />
    </Pressable>
  );

  const footer = (
    <>
      {step === "phone" ? (
        <>
          {!!sendError && (
            <View style={styles.errorBanner}>
              <Feather name="alert-circle" size={ms(14)} color="#E53935" />
              <Text style={styles.errorBannerText}>{sendError}</Text>
            </View>
          )}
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
        </>
      ) : (
        <>
          {!!verifyError && (
            <View style={styles.errorBanner}>
              <Feather name="alert-circle" size={ms(14)} color="#E53935" />
              <Text style={styles.errorBannerText}>{verifyError}</Text>
            </View>
          )}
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
        </>
      )}
    </>
  );

  return (
    <AuthCard header={header} footer={footer}>
      {step === "phone" ? (
        /* ── Step 1: 휴대폰 번호 ── */
        <>
          <Text style={styles.title}>
            본인인증을 위해{"\n"}휴대폰번호를 입력해주세요.
          </Text>
          <Text style={styles.fieldLabel}>휴대폰번호</Text>
          <View style={[styles.inputBox, !!sendError && styles.inputBoxError]}>
            <TextInput
              style={styles.input}
              placeholder="- 없이 숫자만 입력"
              placeholderTextColor="#BBBBBB"
              value={phone}
              onChangeText={t => { setPhone(cleanPhone(t)); setSendError(""); }}
              keyboardType="number-pad"
              maxLength={11}
              autoFocus
            />
          </View>
        </>
      ) : (
        /* ── Step 2: OTP ── */
        <>
          <Text style={styles.title}>
            문자로 전송된{"\n"}인증번호를 입력해주세요.
          </Text>

          {devCode && (
            <View style={styles.devHint}>
              <Feather name="info" size={ms(13)} color="#1A6FBF" />
              <Text style={styles.devHintText}>
                테스트 인증번호: <Text style={styles.devCode}>{devCode}</Text>
              </Text>
            </View>
          )}

          <Text style={styles.fieldLabel}>인증번호</Text>
          <View style={[styles.inputBox, styles.inputBoxRow, !!verifyError && styles.inputBoxError]}>
            <TextInput
              style={[styles.input, { flex: 1 }]}
              placeholder="6자리 숫자 입력"
              placeholderTextColor="#BBBBBB"
              value={code}
              onChangeText={t => { setCode(cleanPhone(t)); setVerifyError(""); }}
              keyboardType="number-pad"
              maxLength={6}
              autoFocus
            />
            {seconds > 0 && (
              <Text style={styles.timer}>{formatTime(seconds)}</Text>
            )}
          </View>

          <View style={styles.resendRow}>
            <Text style={styles.resendGuide}>인증번호를 받지 못하셨나요?</Text>
            <Pressable onPress={handleResend} disabled={sendLoading} hitSlop={8}>
              {sendLoading
                ? <ActivityIndicator size="small" color={C.primary} />
                : <Text style={styles.resendBtn}>재전송</Text>
              }
            </Pressable>
          </View>

          <View style={styles.sentToRow}>
            <Feather name="smartphone" size={ms(14)} color={C.textSecondary} />
            <Text style={styles.sentToText}>
              {cleanPhone(phone).replace(/(\d{3})(\d{3,4})(\d{4})/, "$1-$2-$3")}으로 전송됨
            </Text>
          </View>
        </>
      )}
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
  inputBoxError: {
    borderColor: "#E53935",
    backgroundColor: "#FFF5F5",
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

  errorBanner: {
    flexDirection: "row",
    alignItems: "center",
    gap: hs(6),
    backgroundColor: "#FFF5F5",
    borderWidth: 1,
    borderColor: "#FFCDD2",
    borderRadius: hs(8),
    paddingHorizontal: hs(12),
    paddingVertical: vs(10),
    marginBottom: vs(10),
  },
  errorBannerText: {
    flex: 1,
    fontSize: ms(13),
    color: "#E53935",
    lineHeight: ms(18),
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
