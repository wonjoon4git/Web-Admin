/**
 * 이용자 회원가입 — 4단계 단일 페이지
 *
 * step: "info" → "terms" → "phone" → "otp"
 *
 * Desktop : 좌측 브랜드 패널 + 우측 카드 (login.tsx 구조와 동일)
 * Mobile  : AuthCard 기반 단일 화면, 뒤로가기로 단계 이동
 */
import React, { useState, useEffect, useRef } from "react";
import {
  View, Text, TextInput, StyleSheet, Pressable,
  Platform, ActivityIndicator, ScrollView,
} from "react-native";
import { router } from "expo-router";
import { Feather } from "@expo/vector-icons";
import * as WebBrowser from "expo-web-browser";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useAuth } from "@/contexts/AuthContext";
import { AuthCard } from "@/components/AuthCard";
import Colors from "@/constants/colors";
import { ms, hs, vs } from "@/lib/scale";
import { useResponsive } from "@/lib/responsive";

const C = Colors.light;
const PW_MIN = 8;
const OTP_SECONDS = 180;

/* ─────────── 약관 목록 ─────────── */
const TERMS = [
  { key: "age14",          label: "만 14세 이상입니다.",                   required: true,  url: null },
  { key: "service",        label: "서비스 이용약관 동의",                  required: true,  url: "/terms/service" },
  { key: "ecommerce",      label: "전자금융거래 기본약관 동의",            required: true,  url: "/terms/ecommerce" },
  { key: "privacy",        label: "개인정보 수집 및 이용 동의",            required: true,  url: "/terms/privacy" },
  { key: "privacy3rd",     label: "개인정보 제3자 제공 동의",             required: true,  url: "/terms/privacy-third" },
  { key: "smsMarketing",   label: "SMS 이벤트등 마케팅 수신 동의",        required: false, url: null },
  { key: "emailMarketing", label: "이메일 이벤트등 마케팅 수신 동의",     required: false, url: null },
] as const;
type TermKey = typeof TERMS[number]["key"];

/* ─────────── Validation ─────────── */
const validateName   = (v: string) => v.trim().length === 0 ? "이름을 입력해주세요" : "";
const validateEmail  = (v: string) => {
  if (!v.trim()) return "이메일을 입력해주세요";
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v.trim())) return "올바른 이메일 형식이 아닙니다";
  return "";
};
const validatePw     = (v: string) => {
  if (!v) return "비밀번호를 입력해주세요";
  if (v.length < PW_MIN) return `비밀번호는 ${PW_MIN}자 이상이어야 합니다`;
  return "";
};
const validateConfirm = (v: string, pw: string) => {
  if (!v) return "비밀번호를 다시 입력해주세요";
  if (v !== pw) return "비밀번호가 일치하지 않습니다";
  return "";
};

/* ─────────── Main component ─────────── */
export default function RegisterScreen() {
  const insets = useSafeAreaInsets();
  const { isDesktop } = useResponsive();
  const { sendOtp, verifyOtp, register } = useAuth();

  /* ── step ── */
  type Step = "info" | "terms" | "phone" | "otp";
  const [step, setStep] = useState<Step>("info");

  /* ── step 1: info ── */
  const [name,            setName]            = useState("");
  const [email,           setEmail]           = useState("");
  const [password,        setPassword]        = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showPw,          setShowPw]          = useState(false);
  const [showConfirm,     setShowConfirm]     = useState(false);
  const [touched, setTouched] = useState({
    name: false, email: false, password: false, confirmPassword: false,
  });
  const touch = (f: keyof typeof touched) =>
    setTouched(p => ({ ...p, [f]: true }));

  const errors = {
    name:            validateName(name),
    email:           validateEmail(email),
    password:        validatePw(password),
    confirmPassword: validateConfirm(confirmPassword, password),
  };
  const isInfoValid = !errors.name && !errors.email && !errors.password && !errors.confirmPassword;

  /* ── step 2: terms ── */
  const [checked, setChecked] = useState<Record<TermKey, boolean>>({
    age14: false, service: false, ecommerce: false, privacy: false,
    privacy3rd: false, smsMarketing: false, emailMarketing: false,
  });
  const allRequired = TERMS.filter(t => t.required).every(t => checked[t.key]);
  const allChecked  = TERMS.every(t => checked[t.key]);
  const toggleAll = () => {
    const next = !allChecked;
    const update = {} as Record<TermKey, boolean>;
    TERMS.forEach(t => { update[t.key] = next; });
    setChecked(update);
  };
  const openUrl = async (url: string) => {
    if (url.startsWith("/")) {
      router.push(url as any);
      return;
    }
    if (Platform.OS === "web") { window.open(url, "_blank"); }
    else { await WebBrowser.openBrowserAsync(url); }
  };

  /* ── step 3/4: phone + otp ── */
  const [phone,        setPhone]        = useState("");
  const [otpCode,      setOtpCode]      = useState("");
  const [sendLoading,  setSendLoading]  = useState(false);
  const [verifyLoading,setVerifyLoading]= useState(false);
  const [devCode,      setDevCode]      = useState<string | null>(null);
  const [seconds,      setSeconds]      = useState(0);
  const [sendError,    setSendError]    = useState("");
  const [verifyError,  setVerifyError]  = useState("");
  const [submitError,  setSubmitError]  = useState("");
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  useEffect(() => () => { if (timerRef.current) clearInterval(timerRef.current); }, []);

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
  const formatTime = (s: number) => {
    const m = Math.floor(s / 60);
    const r = s % 60;
    return `${m.toString().padStart(2,"0")}:${r.toString().padStart(2,"0")}`;
  };
  const cleanPhone = (raw: string) => raw.replace(/[^0-9]/g, "");

  /* ── navigation ── */
  const goBack = () => {
    if (step === "info")  { router.canGoBack() ? router.back() : router.replace("/login"); return; }
    if (step === "terms") { setStep("info"); return; }
    if (step === "phone") { setStep("terms"); return; }
    if (step === "otp")   {
      setOtpCode(""); setDevCode(null); setVerifyError("");
      if (timerRef.current) clearInterval(timerRef.current);
      setSeconds(0); setStep("phone"); return;
    }
  };

  /* ── handlers ── */
  const handleInfoNext = () => {
    setTouched({ name: true, email: true, password: true, confirmPassword: true });
    if (!isInfoValid) return;
    setStep("terms");
  };

  const handleTermsNext = () => {
    if (!allRequired) return;
    setStep("phone");
  };

  const handleSendOtp = async () => {
    const p = cleanPhone(phone);
    if (!/^01[0-9]{8,9}$/.test(p)) {
      setSendError("올바른 휴대폰 번호를 입력해주세요. (예: 01012345678)");
      return;
    }
    setSendError(""); setSendLoading(true);
    try {
      const res = await sendOtp(p, { checkDuplicate: true });
      setDevCode(res.devCode ?? null);
      startTimer();
      setStep("otp");
    } catch (err) {
      setSendError(err instanceof Error ? err.message : "다시 시도해주세요.");
    } finally {
      setSendLoading(false);
    }
  };

  const handleResend = async () => {
    setOtpCode(""); setVerifyError("");
    setSendLoading(true);
    try {
      const res = await sendOtp(cleanPhone(phone));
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
    setVerifyError(""); setSubmitError("");
    if (otpCode.length !== 6) { setVerifyError("6자리 인증번호를 입력해주세요."); return; }
    if (seconds === 0) { setVerifyError("인증번호가 만료되었습니다. 재전송해주세요."); return; }
    setVerifyLoading(true);
    try {
      await verifyOtp(p, otpCode);
      const marketing = {
        agreedMarketingSms:   checked.smsMarketing,
        agreedMarketingEmail: checked.emailMarketing,
      };
      await register(name.trim(), email.trim(), password, p, marketing);
      router.replace("/(tabs)");
    } catch (err) {
      const msg = err instanceof Error ? err.message : "인증에 실패했습니다. 다시 시도해주세요.";
      setVerifyError(msg);
    } finally {
      setVerifyLoading(false);
    }
  };

  const isPhoneValid = /^01[0-9]{8,9}$/.test(cleanPhone(phone));
  const isCodeValid  = otpCode.length === 6 && seconds > 0;

  /* ─────────────────────────── Content blocks ─────────────────────────── */

  /* Step 1 – Info */
  const infoContent = (
    <>
      {!isDesktop && <Text style={s.title}>회원가입</Text>}
      {!isDesktop && <Text style={s.subtitle}>수선집에 오신 것을 환영합니다</Text>}
      <View style={s.form}>
        {/* 이름 */}
        <View style={s.fieldGroup}>
          <Text style={s.fieldLabel}>이름</Text>
          <TextInput
            style={[s.input, touched.name && errors.name ? s.inputError : undefined]}
            placeholder="이름을 입력하세요"
            placeholderTextColor={C.textTertiary}
            value={name}
            onChangeText={setName}
            onBlur={() => touch("name")}
            textContentType="name"
          />
          {touched.name && errors.name ? <ErrRow msg={errors.name} /> : null}
        </View>

        {/* 이메일 */}
        <View style={s.fieldGroup}>
          <Text style={s.fieldLabel}>이메일</Text>
          <TextInput
            style={[s.input, touched.email && errors.email ? s.inputError : undefined]}
            placeholder="이메일을 입력하세요"
            placeholderTextColor={C.textTertiary}
            value={email}
            onChangeText={setEmail}
            onBlur={() => touch("email")}
            autoCapitalize="none"
            keyboardType="email-address"
            textContentType="emailAddress"
          />
          {touched.email && errors.email ? <ErrRow msg={errors.email} /> : null}
        </View>

        {/* 비밀번호 */}
        <View style={s.fieldGroup}>
          <Text style={s.fieldLabel}>비밀번호</Text>
          <View style={s.pwWrap}>
            <TextInput
              style={[s.input, s.pwInput, touched.password && errors.password ? s.inputError : undefined]}
              placeholder="비밀번호를 입력하세요 (8자 이상)"
              placeholderTextColor={C.textTertiary}
              value={password}
              onChangeText={v => { setPassword(v); if (touched.confirmPassword) setTouched(p => ({ ...p, confirmPassword: true })); }}
              onBlur={() => touch("password")}
              secureTextEntry={!showPw}
              textContentType="newPassword"
            />
            <Pressable style={s.eyeBtn} onPress={() => setShowPw(p => !p)}>
              <Feather name={showPw ? "eye-off" : "eye"} size={ms(18)} color={C.textTertiary} />
            </Pressable>
          </View>
          {touched.password && errors.password ? <ErrRow msg={errors.password} /> : null}
          {!errors.password && password.length > 0 ? <OkRow msg="사용 가능한 비밀번호입니다" /> : null}
        </View>

        {/* 비밀번호 확인 */}
        <View style={s.fieldGroup}>
          <Text style={s.fieldLabel}>비밀번호 확인</Text>
          <View style={s.pwWrap}>
            <TextInput
              style={[
                s.input, s.pwInput,
                touched.confirmPassword && errors.confirmPassword ? s.inputError : undefined,
                touched.confirmPassword && !errors.confirmPassword && confirmPassword.length > 0 ? s.inputSuccess : undefined,
              ]}
              placeholder="비밀번호를 다시 입력하세요"
              placeholderTextColor={C.textTertiary}
              value={confirmPassword}
              onChangeText={setConfirmPassword}
              onBlur={() => touch("confirmPassword")}
              secureTextEntry={!showConfirm}
              textContentType="newPassword"
            />
            <Pressable style={s.eyeBtn} onPress={() => setShowConfirm(p => !p)}>
              <Feather name={showConfirm ? "eye-off" : "eye"} size={ms(18)} color={C.textTertiary} />
            </Pressable>
          </View>
          {touched.confirmPassword && errors.confirmPassword ? <ErrRow msg={errors.confirmPassword} /> : null}
          {touched.confirmPassword && !errors.confirmPassword && confirmPassword.length > 0 ? <OkRow msg="비밀번호가 일치합니다" /> : null}
        </View>
      </View>
    </>
  );

  const infoFooter = (
    <>
      <Pressable
        style={[s.submitBtn, !isInfoValid && s.submitBtnDisabled]}
        onPress={handleInfoNext}
      >
        <Text style={s.submitText}>다음</Text>
      </Pressable>
      <Pressable onPress={() => router.replace("/login")} style={s.switchBtn}>
        <Text style={s.switchText}>
          이미 계정이 있으신가요?{" "}
          <Text style={{ color: C.primary, fontWeight: "600" }}>로그인</Text>
        </Text>
      </Pressable>
    </>
  );

  /* Step 2 – Terms */
  const termsContent = (
    <>
      {!isDesktop && <Text style={s.title}>약관에 동의해주세요.</Text>}

      <Pressable style={s.allRow} onPress={toggleAll}>
        <Text style={s.allLabel}>아래 약관에 모두 동의합니다.</Text>
        <Feather name="check" size={ms(20)} color={allChecked ? C.primary : "#CCCCCC"} />
      </Pressable>

      <View style={s.divider} />

      {TERMS.map(t => (
        <View key={t.key} style={s.termRow}>
          <Pressable style={s.termLeft} onPress={() => setChecked(p => ({ ...p, [t.key]: !p[t.key] }))}>
            <Text style={s.termLabel}>
              {t.label}
              <Text style={t.required ? s.required : s.optional}>
                {" "}{t.required ? "(필수)" : "(선택)"}
              </Text>
            </Text>
          </Pressable>
          <View style={s.termRight}>
            {t.url && (
              <Pressable onPress={() => openUrl(t.url!)} hitSlop={8} style={s.viewBtn}>
                <Feather name="chevron-right" size={ms(16)} color="#CCCCCC" />
              </Pressable>
            )}
            <Pressable onPress={() => setChecked(p => ({ ...p, [t.key]: !p[t.key] }))} hitSlop={8}>
              <Feather name="check" size={ms(18)} color={checked[t.key] ? C.primary : "#CCCCCC"} />
            </Pressable>
          </View>
        </View>
      ))}
    </>
  );

  const termsFooter = (
    <Pressable
      style={[s.submitBtn, !allRequired && s.submitBtnDisabled]}
      onPress={handleTermsNext}
      disabled={!allRequired}
    >
      <Text style={[s.submitText, !allRequired && { color: "#AAAAAA" }]}>다음</Text>
    </Pressable>
  );

  /* Step 3 – Phone */
  const phoneContent = (
    <>
      {!isDesktop && <Text style={s.title}>본인인증을 위해{"\n"}휴대폰번호를 입력해주세요.</Text>}
      <Text style={s.fieldLabel}>휴대폰번호</Text>
      <View style={[s.inputBox, !!sendError && s.inputBoxError]}>
        <TextInput
          style={s.numInput}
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
  );

  const phoneFooter = (
    <>
      {!!sendError && (
        <View style={s.errorBanner}>
          <Feather name="alert-circle" size={ms(14)} color="#E53935" />
          <Text style={s.errorBannerText}>{sendError}</Text>
        </View>
      )}
      <Pressable
        style={[s.submitBtn, (!isPhoneValid || sendLoading) && s.submitBtnDisabled]}
        onPress={handleSendOtp}
        disabled={!isPhoneValid || sendLoading}
      >
        {sendLoading
          ? <ActivityIndicator size="small" color="#fff" />
          : <Text style={s.submitText}>인증번호 받기</Text>
        }
      </Pressable>
    </>
  );

  /* Step 4 – OTP */
  const otpContent = (
    <>
      {!isDesktop && <Text style={s.title}>문자로 전송된{"\n"}인증번호를 입력해주세요.</Text>}

      {devCode && (
        <View style={s.devHint}>
          <Feather name="info" size={ms(13)} color="#1A6FBF" />
          <Text style={s.devHintText}>
            테스트 인증번호: <Text style={s.devCode}>{devCode}</Text>
          </Text>
        </View>
      )}

      <Text style={s.fieldLabel}>인증번호</Text>
      <View style={[s.inputBox, s.inputBoxRow, !!verifyError && s.inputBoxError]}>
        <TextInput
          style={[s.numInput, { flex: 1 }]}
          placeholder="6자리 숫자 입력"
          placeholderTextColor="#BBBBBB"
          value={otpCode}
          onChangeText={t => { setOtpCode(cleanPhone(t)); setVerifyError(""); }}
          keyboardType="number-pad"
          maxLength={6}
          autoFocus
        />
        {seconds > 0 && <Text style={s.timer}>{formatTime(seconds)}</Text>}
      </View>

      <View style={s.resendRow}>
        <Text style={s.resendGuide}>인증번호를 받지 못하셨나요?</Text>
        <Pressable onPress={handleResend} disabled={sendLoading} hitSlop={8}>
          {sendLoading
            ? <ActivityIndicator size="small" color={C.primary} />
            : <Text style={s.resendBtn}>재전송</Text>
          }
        </Pressable>
      </View>

      <View style={s.sentToRow}>
        <Feather name="smartphone" size={ms(14)} color={C.textSecondary} />
        <Text style={s.sentToText}>
          {cleanPhone(phone).replace(/(\d{3})(\d{3,4})(\d{4})/, "$1-$2-$3")}으로 전송됨
        </Text>
      </View>
    </>
  );

  const otpFooter = (
    <>
      {!!verifyError && (
        <View style={s.errorBanner}>
          <Feather name="alert-circle" size={ms(14)} color="#E53935" />
          <Text style={s.errorBannerText}>{verifyError}</Text>
        </View>
      )}
      {!!submitError && (
        <View style={s.errorBanner}>
          <Feather name="alert-circle" size={ms(14)} color="#E53935" />
          <Text style={s.errorBannerText}>{submitError}</Text>
        </View>
      )}
      <Pressable
        style={[s.submitBtn, (!isCodeValid || verifyLoading) && s.submitBtnDisabled]}
        onPress={handleVerify}
        disabled={!isCodeValid || verifyLoading}
      >
        {verifyLoading
          ? <ActivityIndicator size="small" color="#fff" />
          : <Text style={s.submitText}>확인</Text>
        }
      </Pressable>
    </>
  );

  /* ─── Pick content for current step ─── */
  const content = step === "info"  ? infoContent
               : step === "terms" ? termsContent
               : step === "phone" ? phoneContent
               :                    otpContent;

  const footer  = step === "info"  ? infoFooter
               : step === "terms" ? termsFooter
               : step === "phone" ? phoneFooter
               :                    otpFooter;

  const backIcon = step === "info" ? "x" : "chevron-left";

  /* ─────────────────────────── Desktop layout ─────────────────────────── */
  if (isDesktop) {
    return (
      <View style={d.root}>
        {/* Left brand panel */}
        <View style={d.brandPanel}>
          <View style={d.blob1} />
          <View style={d.blob2} />
          <View style={d.brandInner}>
            <View style={d.logoRow}>
              <View style={d.logoMark}>
                <Feather name="scissors" size={20} color="#0D8F55" />
              </View>
              <Text style={d.brandText}>수선집</Text>
            </View>
            <Text style={d.tagline}>간편하게 맡기고{"\n"}안심하고 받으세요</Text>
            <Text style={d.taglineSub}>가방, 시계, 의류, 신발까지 전문가에게 간편하게 맡기세요.</Text>
            <View style={d.featureList}>
              {[
                { icon: "edit-3" as const,     label: "정보 입력",   desc: "이름·이메일·비밀번호를 입력하세요" },
                { icon: "check-square" as const,label: "약관 동의",  desc: "서비스 이용에 필요한 약관에 동의하세요" },
                { icon: "smartphone" as const,  label: "본인인증",   desc: "휴대폰 인증 후 바로 이용 가능합니다" },
              ].map(f => (
                <View key={f.label} style={d.featureItem}>
                  <View style={d.featureIconWrap}>
                    <Feather name={f.icon} size={16} color="#0D8F55" />
                  </View>
                  <View style={d.featureText}>
                    <Text style={d.featureLabel}>{f.label}</Text>
                    <Text style={d.featureDesc}>{f.desc}</Text>
                  </View>
                </View>
              ))}
            </View>
          </View>
        </View>

        {/* Right form panel */}
        <View style={d.formPanel}>
          <ScrollView
            showsVerticalScrollIndicator={false}
            contentContainerStyle={d.formScroll}
            keyboardShouldPersistTaps="handled"
          >
            <View style={d.formCard}>
              {/* Back button */}
              <Pressable style={d.backBtn} onPress={goBack} hitSlop={12}>
                <Feather name={backIcon} size={ms(22)} color={C.text} />
              </Pressable>

              {/* Badge + title */}
              <View style={d.cardBadge}>
                <Feather name="user-plus" size={12} color="#13A664" />
                <Text style={d.cardBadgeText}>이용자 가입</Text>
              </View>
              <Text style={d.formTitle}>
                {step === "info"  ? "회원가입"
               : step === "terms" ? "약관 동의"
               : step === "phone" ? "본인인증"
               :                    "인증번호 확인"}
              </Text>
              <Text style={d.formSubtitle}>
                {step === "info"  ? "수선집에 오신 것을 환영합니다"
               : step === "terms" ? "서비스 이용에 필요한 약관에 동의해주세요"
               : step === "phone" ? "본인 확인을 위해 휴대폰번호를 입력해주세요"
               :                    "문자로 전송된 인증번호를 입력해주세요"}
              </Text>

              {/* Step progress dots */}
              <StepDots step={step} />

              {/* Content */}
              <View style={d.contentWrap}>{content}</View>

              {/* Footer */}
              <View style={d.footerWrap}>{footer}</View>
            </View>
          </ScrollView>
        </View>
      </View>
    );
  }

  /* ─────────────────────────── Mobile layout ─────────────────────────── */
  const mobileHeader = (
    <Pressable
      style={[s.backBtn, { paddingTop: Platform.OS === "web" ? 8 : Math.max(insets.top, vs(48)) }]}
      onPress={goBack}
      hitSlop={12}
    >
      <Feather name={backIcon} size={ms(22)} color={C.text} />
    </Pressable>
  );

  return (
    <AuthCard header={mobileHeader} footer={footer}>
      <StepDots step={step} />
      {content}
    </AuthCard>
  );
}

/* ─────────── Step progress dots ─────────── */
function StepDots({ step }: { step: "info" | "terms" | "phone" | "otp" }) {
  const order = ["info", "terms", "phone", "otp"];
  const idx   = order.indexOf(step);
  return (
    <View style={dot.row}>
      {order.map((_, i) => (
        <View key={i} style={[dot.dot, i === idx && dot.dotActive, i < idx && dot.dotDone]} />
      ))}
    </View>
  );
}
const dot = StyleSheet.create({
  row:       { flexDirection: "row", gap: hs(6), marginBottom: vs(20), marginTop: vs(4) },
  dot:       { width: hs(8), height: hs(8), borderRadius: hs(4), backgroundColor: "#E0E0E0" },
  dotActive: { backgroundColor: C.primary, width: hs(20) },
  dotDone:   { backgroundColor: "#B2D8C2" },
});

/* ─────────── Tiny error/ok rows ─────────── */
function ErrRow({ msg }: { msg: string }) {
  return (
    <View style={s.iconRow}>
      <Feather name="alert-circle" size={12} color="#E53E3E" />
      <Text style={[s.iconRowText, { color: "#E53E3E" }]}>{msg}</Text>
    </View>
  );
}
function OkRow({ msg }: { msg: string }) {
  return (
    <View style={s.iconRow}>
      <Feather name="check-circle" size={12} color="#38A169" />
      <Text style={[s.iconRowText, { color: "#38A169" }]}>{msg}</Text>
    </View>
  );
}

/* ─────────────────────────── Shared styles ─────────────────────────── */
const s = StyleSheet.create({
  backBtn:    { paddingHorizontal: hs(4), paddingBottom: vs(8), alignSelf: "flex-start" },
  title:      { fontSize: ms(26), fontWeight: "700", color: C.text, marginBottom: vs(6), lineHeight: ms(34) },
  subtitle:   { fontSize: ms(14), color: C.textSecondary, marginBottom: vs(24) },
  form:       { gap: vs(16) },

  fieldGroup: { gap: vs(4) },
  fieldLabel: { fontSize: ms(13), fontWeight: "500", color: C.textSecondary, marginBottom: vs(2) },

  input: {
    height: vs(50), borderWidth: 1, borderColor: C.border, borderRadius: hs(10),
    paddingHorizontal: hs(16), fontSize: ms(15), color: C.text, backgroundColor: "#FAFAFA",
  },
  inputError:   { borderColor: "#E53E3E", backgroundColor: "#FFF5F5" },
  inputSuccess: { borderColor: "#38A169", backgroundColor: "#F0FFF4" },
  pwWrap:  { position: "relative", justifyContent: "center" },
  pwInput: { paddingRight: hs(44) },
  eyeBtn:  { position: "absolute", right: hs(14), top: 0, bottom: 0, justifyContent: "center" },

  iconRow:     { flexDirection: "row", alignItems: "center", gap: hs(4), marginTop: vs(2) },
  iconRowText: { fontSize: ms(12) },

  /* Terms */
  allRow:   { flexDirection: "row", alignItems: "center", justifyContent: "space-between", backgroundColor: "#F5F5F5", borderRadius: hs(10), paddingHorizontal: hs(16), paddingVertical: vs(16), marginBottom: vs(4) },
  allLabel: { fontSize: ms(15), fontWeight: "700", color: C.primary },
  divider:  { height: 1, backgroundColor: "#EEEEEE", marginVertical: vs(12) },
  termRow:  { flexDirection: "row", alignItems: "center", justifyContent: "space-between", paddingVertical: vs(13), borderBottomWidth: 1, borderBottomColor: "#F0F0F0" },
  termLeft: { flex: 1, paddingRight: hs(8) },
  termLabel:{ fontSize: ms(14), color: C.text, lineHeight: ms(20) },
  required: { color: C.textTertiary, fontWeight: "400", fontSize: ms(13) },
  optional: { color: "#AAAAAA", fontWeight: "400", fontSize: ms(13) },
  termRight:{ flexDirection: "row", alignItems: "center", gap: hs(4) },
  viewBtn:  { padding: hs(2) },

  /* Phone/OTP */
  inputBox:      { borderWidth: 1, borderColor: "#E0E0E0", borderRadius: hs(10), paddingHorizontal: hs(16), paddingVertical: vs(14), backgroundColor: "#FAFAFA", marginBottom: vs(8) },
  inputBoxError: { borderColor: "#E53935", backgroundColor: "#FFF5F5" },
  inputBoxRow:   { flexDirection: "row", alignItems: "center", gap: hs(8) },
  numInput:      { fontSize: ms(16), color: C.text, padding: 0 },
  timer:         { fontSize: ms(14), color: "#E53935", fontWeight: "700" },

  resendRow:   { flexDirection: "row", alignItems: "center", gap: hs(8), marginTop: vs(6), marginBottom: vs(16) },
  resendGuide: { fontSize: ms(13), color: C.textSecondary },
  resendBtn:   { fontSize: ms(13), color: C.primary, fontWeight: "700", textDecorationLine: "underline" },
  sentToRow:   { flexDirection: "row", alignItems: "center", gap: hs(6), backgroundColor: "#F5F5F5", borderRadius: hs(8), paddingHorizontal: hs(12), paddingVertical: vs(10) },
  sentToText:  { fontSize: ms(13), color: C.textSecondary },

  devHint:     { flexDirection: "row", alignItems: "center", gap: hs(6), backgroundColor: "#EBF3FC", borderRadius: hs(8), paddingHorizontal: hs(12), paddingVertical: vs(8), marginBottom: vs(16) },
  devHintText: { fontSize: ms(13), color: "#1A6FBF" },
  devCode:     { fontWeight: "700", letterSpacing: 1 },

  errorBanner:     { flexDirection: "row", alignItems: "center", gap: hs(6), backgroundColor: "#FFF5F5", borderWidth: 1, borderColor: "#FFCDD2", borderRadius: hs(8), paddingHorizontal: hs(12), paddingVertical: vs(10), marginBottom: vs(10) },
  errorBannerText: { flex: 1, fontSize: ms(13), color: "#E53935", lineHeight: ms(18) },

  /* Submit */
  submitBtn:         { backgroundColor: C.primary, height: vs(54), borderRadius: hs(12), alignItems: "center", justifyContent: "center" },
  submitBtnDisabled: { backgroundColor: "#DDDDDD" },
  submitText:        { color: "#fff", fontSize: ms(16), fontWeight: "700" },
  switchBtn:         { marginTop: vs(16), alignItems: "center" },
  switchText:        { fontSize: ms(14), color: C.textSecondary },
});

/* ─────────────────────────── Desktop-only styles ─────────────────────────── */
const d = StyleSheet.create({
  root: {
    flex: 1,
    flexDirection: "row" as any,
    backgroundColor: "#F0F2F5",
    ...(Platform.OS === "web" ? { position: "fixed" as any, top: 0, left: 0, right: 0, bottom: 0 } : {}),
  },
  brandPanel:     { flex: 1, backgroundColor: "#0D8F55", alignItems: "center", justifyContent: "center", padding: 56, overflow: "hidden" },
  blob1:          { position: "absolute", width: 380, height: 380, borderRadius: 190, backgroundColor: "rgba(255,255,255,0.06)", top: -80, right: -80 },
  blob2:          { position: "absolute", width: 260, height: 260, borderRadius: 130, backgroundColor: "rgba(255,255,255,0.05)", bottom: -60, left: -40 },
  brandInner:     { maxWidth: 380, width: "100%", zIndex: 1 },
  logoRow:        { flexDirection: "row", alignItems: "center", gap: 10, marginBottom: 40 },
  logoMark:       { width: 40, height: 40, borderRadius: 12, backgroundColor: "#fff", alignItems: "center", justifyContent: "center" },
  brandText:      { fontSize: 24, fontWeight: "800", color: "#fff", letterSpacing: -0.5 },
  tagline:        { fontSize: 28, fontWeight: "800", color: "#fff", lineHeight: 40, letterSpacing: -0.7, marginBottom: 14 },
  taglineSub:     { fontSize: 14, color: "rgba(255,255,255,0.72)", lineHeight: 22, marginBottom: 44 },
  featureList:    { gap: 18 },
  featureItem:    { flexDirection: "row", alignItems: "flex-start", gap: 14 },
  featureIconWrap:{ width: 36, height: 36, borderRadius: 10, backgroundColor: "rgba(255,255,255,0.92)", alignItems: "center", justifyContent: "center", flexShrink: 0, marginTop: 2 },
  featureText:    { flex: 1 },
  featureLabel:   { fontSize: 14, fontWeight: "700", color: "#fff", marginBottom: 2 },
  featureDesc:    { fontSize: 13, color: "rgba(255,255,255,0.68)", lineHeight: 19 },

  formPanel:      { flex: 1, backgroundColor: "#F0F2F5", alignItems: "center", justifyContent: "center" },
  formScroll:     { flexGrow: 1, alignItems: "center", justifyContent: "center", paddingVertical: 48, paddingHorizontal: 32, width: "100%" },
  formCard:       { backgroundColor: "#fff", borderRadius: 24, borderWidth: 1, borderColor: "#E4E7EC", padding: 44, width: "100%", maxWidth: 480, shadowColor: "#000", shadowOffset: { width: 0, height: 8 }, shadowOpacity: 0.06, shadowRadius: 24 },

  backBtn:        { alignSelf: "flex-start", marginBottom: 16 },
  cardBadge:      { flexDirection: "row", alignItems: "center", gap: 5, alignSelf: "flex-start", backgroundColor: "#ECFDF5", borderRadius: 20, paddingHorizontal: 10, paddingVertical: 5, marginBottom: 12 },
  cardBadgeText:  { fontSize: 12, fontWeight: "600", color: "#13A664" },
  formTitle:      { fontSize: 28, fontWeight: "800", color: "#111827", letterSpacing: -0.5, marginBottom: 4 },
  formSubtitle:   { fontSize: 14, color: "#6B7280", lineHeight: 22 },

  contentWrap:    { marginTop: 8 },
  footerWrap:     { marginTop: 24, gap: 8 },
});
