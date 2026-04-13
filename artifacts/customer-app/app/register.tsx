/**
 * 이용자 회원가입 — 2단계 단일 페이지
 *
 * step: "info" → "terms"
 *
 * info 스텝: 이름 / 전화번호(+다날 인증) / 이메일(중복확인) / 비밀번호
 * terms 스텝: 약관 동의 후 바로 회원가입
 *
 * Desktop: 좌측 브랜드 패널 + 우측 카드
 * Mobile:  AuthCard 기반 단일 화면, 뒤로가기로 단계 이동
 */
import React, { useState, useEffect } from "react";
import {
  View, Text, TextInput, StyleSheet, Pressable,
  Platform, ActivityIndicator, ScrollView,
} from "react-native";
import { router } from "expo-router";
import { Feather } from "@expo/vector-icons";
import * as WebBrowser from "expo-web-browser";
import * as Linking from "expo-linking";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useAuth } from "@/contexts/AuthContext";
import { AuthCard } from "@/components/AuthCard";
import Colors from "@/constants/colors";
import { ms, hs, vs } from "@/lib/scale";
import { useResponsive } from "@/lib/responsive";
import { apiFetch, getOrigin } from "@/lib/api";

const C = Colors.light;
const PW_MIN = 8;

/* ─────────── 약관 목록 ─────────── */
const TERMS = [
  { key: "age14",          label: "만 14세 이상입니다.",                required: true,  url: null },
  { key: "service",        label: "서비스 이용약관 동의",               required: true,  url: "/terms/service" },
  { key: "ecommerce",      label: "전자금융거래 기본약관 동의",         required: true,  url: "/terms/ecommerce" },
  { key: "privacy",        label: "개인정보 수집 및 이용 동의",         required: true,  url: "/terms/privacy" },
  { key: "privacy3rd",     label: "개인정보 제3자 제공 동의",          required: true,  url: "/terms/privacy-third" },
  { key: "smsMarketing",   label: "SMS 이벤트등 마케팅 수신 동의",     required: false, url: null },
  { key: "emailMarketing", label: "이메일 이벤트등 마케팅 수신 동의",  required: false, url: null },
] as const;
type TermKey = typeof TERMS[number]["key"];

/* ─────────── Validation ─────────── */
const validateName   = (v: string) => v.trim().length === 0 ? "이름을 입력해주세요" : "";
const validatePhone  = (v: string) => {
  const digits = v.replace(/[^0-9]/g, "");
  if (!digits) return "전화번호를 입력해주세요";
  if (!/^01[016789]\d{7,8}$/.test(digits)) return "올바른 전화번호 형식이 아닙니다 (예: 010-0000-0000)";
  return "";
};
const validateEmail  = (v: string) => {
  if (!v.trim()) return "이메일을 입력해주세요";
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v.trim())) return "올바른 이메일 형식이 아닙니다";
  return "";
};
const validatePw = (v: string) => {
  if (!v) return "비밀번호를 입력해주세요";
  if (v.length < PW_MIN) return `비밀번호는 ${PW_MIN}자 이상이어야 합니다`;
  return "";
};
const validateConfirm = (v: string, pw: string) => {
  if (!v) return "비밀번호를 다시 입력해주세요";
  if (v !== pw) return "비밀번호가 일치하지 않습니다";
  return "";
};

function getCertCallbackUri(): string {
  if (Platform.OS === "web") {
    return `${window.location.origin}/customer-app/auth/portone/callback`;
  }
  return Linking.createURL("auth/portone/callback");
}

/* ─────────── Main component ─────────── */
export default function RegisterScreen() {
  const insets     = useSafeAreaInsets();
  const { isDesktop } = useResponsive();
  const { verifyPortone, registerWithPortone } = useAuth();

  type Step = "info" | "terms";
  const [step, setStep] = useState<Step>("info");

  /* ── step 1: info ── */
  const [name,            setName]            = useState("");
  const [phone,           setPhone]           = useState("");
  const [email,           setEmail]           = useState("");
  const [password,        setPassword]        = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showPw,          setShowPw]          = useState(false);
  const [showConfirm,     setShowConfirm]     = useState(false);
  const [touched, setTouched] = useState({
    name: false, phone: false, email: false, password: false, confirmPassword: false,
  });
  const touch = (f: keyof typeof touched) =>
    setTouched(p => ({ ...p, [f]: true }));

  /* 이메일 중복확인 상태 */
  const [emailAvailable, setEmailAvailable] = useState(false);
  const [emailTaken,     setEmailTaken]     = useState(false);
  const [emailCheckErr,  setEmailCheckErr]  = useState(false);
  const [checkingEmail,  setCheckingEmail]  = useState(false);
  const emailFormatOk = !validateEmail(email);

  /* 전화번호 인증 상태 */
  const [phoneVerified,  setPhoneVerified]  = useState(false);
  const [phoneCertError, setPhoneCertError] = useState("");
  const [phoneImpUid,    setPhoneImpUid]    = useState<string | null>(null);
  const [certLoading,    setCertLoading]    = useState(false);
  const phoneFormatOk = !validatePhone(phone);

  /* ── step 2: terms ── */
  const [checked, setChecked] = useState<Record<TermKey, boolean>>({
    age14: false, service: false, ecommerce: false, privacy: false,
    privacy3rd: false, smsMarketing: false, emailMarketing: false,
  });
  const allRequired = TERMS.filter(t => t.required).every(t => checked[t.key]);
  const allChecked  = TERMS.every(t => checked[t.key]);
  const [isRegistering, setIsRegistering] = useState(false);
  const [termsError,    setTermsError]    = useState("");

  /* ── Validation ── */
  const errors = {
    name:            validateName(name),
    phone:           validatePhone(phone),
    email:           emailTaken
      ? "이미 가입된 이메일입니다."
      : emailCheckErr
      ? "이메일 확인 중 오류가 발생했습니다. 다시 시도해주세요."
      : validateEmail(email),
    password:        validatePw(password),
    confirmPassword: validateConfirm(confirmPassword, password),
  };
  const isInfoValid =
    !errors.name &&
    phoneVerified &&
    !errors.email &&
    emailAvailable &&
    !errors.password &&
    !errors.confirmPassword;

  /* ── 팝업차단 폴백: 페이지 복귀 시 sessionStorage에서 인증 결과 복원 ── */
  useEffect(() => {
    if (Platform.OS !== "web") return;
    const raw = sessionStorage.getItem("portone_register_cert_result");
    const pending = sessionStorage.getItem("portone_register_cert_pending");
    if (raw && pending) {
      try {
        const result = JSON.parse(raw) as { imp_uid: string; merchant_uid: string };
        const saved = JSON.parse(pending) as {
          name: string; phone: string; email: string; password: string; merchantUid: string;
        };
        sessionStorage.removeItem("portone_register_cert_result");
        sessionStorage.removeItem("portone_register_cert_pending");
        setName(saved.name);
        setPhone(saved.phone);
        setEmail(saved.email);
        setPassword(saved.password);
        setConfirmPassword(saved.password);
        setEmailAvailable(true);
        setPhoneImpUid(result.imp_uid);
        setPhoneVerified(true);
        setTouched({ name: true, phone: true, email: true, password: true, confirmPassword: true });
      } catch {
        sessionStorage.removeItem("portone_register_cert_result");
        sessionStorage.removeItem("portone_register_cert_pending");
      }
    }
  }, []);

  /* ── navigation ── */
  const goBack = () => {
    if (step === "info")  { router.canGoBack() ? router.back() : router.replace("/login"); return; }
    if (step === "terms") { setStep("info"); return; }
  };

  /* ── 중복확인 버튼 핸들러 ── */
  const handleCheckEmail = async () => {
    setEmailAvailable(false);
    setEmailTaken(false);
    setEmailCheckErr(false);
    setTouched(p => ({ ...p, email: true }));
    setCheckingEmail(true);
    try {
      const res = await apiFetch<{ available: boolean }>(
        `/auth/check-email?email=${encodeURIComponent(email.trim())}`,
      );
      if (res.available) {
        setEmailAvailable(true);
      } else {
        setEmailTaken(true);
      }
    } catch {
      setEmailCheckErr(true);
    } finally {
      setCheckingEmail(false);
    }
  };

  const handleInfoNext = () => {
    setTouched({ name: true, phone: true, email: true, password: true, confirmPassword: true });
    if (!isInfoValid) return;
    setStep("terms");
  };

  const handleTermsNext = async () => {
    if (!allRequired || !phoneVerified || !phoneImpUid || isRegistering) return;
    setIsRegistering(true);
    setTermsError("");
    try {
      const marketing = {
        agreedMarketingSms:   checked.smsMarketing,
        agreedMarketingEmail: checked.emailMarketing,
      };
      await registerWithPortone(
        name.trim(), email.trim(), password, phoneImpUid, marketing,
        phone.replace(/[^0-9]/g, ""),
      );
      router.replace("/(tabs)");
    } catch (err) {
      setTermsError(err instanceof Error ? err.message : "회원가입에 실패했습니다.");
      setIsRegistering(false);
    }
  };

  const openUrl = async (url: string) => {
    if (url.startsWith("/")) { router.push(url as any); return; }
    if (Platform.OS === "web") { window.open(url, "_blank"); }
    else { await WebBrowser.openBrowserAsync(url); }
  };

  const toggleAll = () => {
    const next = !allChecked;
    const upd  = {} as Record<TermKey, boolean>;
    TERMS.forEach(t => { upd[t.key] = next; });
    setChecked(upd);
  };

  /* ── PortOne 인증 완료 처리 ── */
  const completeCert = async (returnedImpUid: string, returnedMerchantUid: string) => {
    await verifyPortone(returnedImpUid, returnedMerchantUid);
    setPhoneImpUid(returnedImpUid);
    setPhoneVerified(true);
    setPhoneCertError("");
  };

  /* ── PortOne 인증 시작 ── */
  const handleStartCert = async () => {
    setTouched(p => ({ ...p, phone: true }));
    if (!phoneFormatOk) return;
    setPhoneCertError("");
    setCertLoading(true);

    const merchantUid = `suseonzip_cert_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
    const callbackUri = getCertCallbackUri();
    const origin      = getOrigin();
    const certUrl     = `${origin}/api/certification?merchant_uid=${encodeURIComponent(merchantUid)}&callback_uri=${encodeURIComponent(callbackUri)}`;

    /* ── 웹: window.open + postMessage ── */
    if (Platform.OS === "web") {
      let messageReceived = false;

      const handleMessage = async (event: MessageEvent) => {
        if (event.origin !== window.location.origin) return;
        if ((event.data as Record<string, unknown>)?.type !== "portone_callback") return;
        messageReceived = true;
        window.removeEventListener("message", handleMessage);

        const { imp_uid, merchant_uid: retMuid, success, error_msg } =
          event.data as { imp_uid?: string; merchant_uid?: string; success: boolean; error_msg?: string };

        if (!success || !imp_uid) {
          setPhoneCertError(error_msg || "인증에 실패했습니다.");
          setCertLoading(false);
          return;
        }

        try {
          await completeCert(imp_uid, retMuid ?? merchantUid);
        } catch (err) {
          setPhoneCertError(err instanceof Error ? err.message : "인증에 실패했습니다.");
        } finally {
          setCertLoading(false);
        }
      };

      window.addEventListener("message", handleMessage);

      const popup = window.open(certUrl, "portone_cert", "width=500,height=680,scrollbars=yes,resizable=yes");

      if (!popup || popup.closed) {
        window.removeEventListener("message", handleMessage);
        /* 팝업 차단 → sessionStorage에 폼 데이터 저장 후 동일 탭 이동 */
        sessionStorage.setItem("portone_register_cert_pending", JSON.stringify({
          name: name.trim(), phone, email: email.trim(), password, merchantUid,
        }));
        window.location.href = certUrl;
        return;
      }

      const checkClosed = setInterval(() => {
        try {
          if (popup.closed) {
            clearInterval(checkClosed);
            if (!messageReceived) {
              window.removeEventListener("message", handleMessage);
              setPhoneCertError("인증이 취소되었습니다.");
              setCertLoading(false);
            }
          }
        } catch { /* cross-origin 에러 무시 */ }
      }, 500);

      return;
    }

    /* ── 네이티브: WebBrowser ── */
    try {
      const result = await WebBrowser.openAuthSessionAsync(certUrl, callbackUri);

      if (result.type === "cancel" || result.type === "dismiss") {
        setPhoneCertError("인증이 취소되었습니다.");
        return;
      }
      if (result.type !== "success") {
        setPhoneCertError("인증에 실패했습니다. 다시 시도해주세요.");
        return;
      }

      const url            = new URL(result.url);
      const successFlag    = url.searchParams.get("imp_success") || url.searchParams.get("success");
      const returnedImpUid = url.searchParams.get("imp_uid");
      const retMuid        = url.searchParams.get("merchant_uid");
      const errMsg         = url.searchParams.get("error_msg");

      const isSuccess = successFlag === "true" || (!!returnedImpUid && successFlag !== "false");
      if (!isSuccess || !returnedImpUid) {
        setPhoneCertError(decodeURIComponent(errMsg ?? "") || "인증에 실패했습니다.");
        return;
      }

      await completeCert(returnedImpUid, retMuid ?? merchantUid);
    } catch (err) {
      setPhoneCertError(err instanceof Error ? err.message : "인증에 실패했습니다. 다시 시도해주세요.");
    } finally {
      setCertLoading(false);
    }
  };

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

        {/* 전화번호 + 인증하기 */}
        <View style={s.fieldGroup}>
          <Text style={s.fieldLabel}>전화번호</Text>
          <View style={s.emailRow}>
            <TextInput
              style={[
                s.input,
                s.emailInput,
                touched.phone && errors.phone && !phoneVerified ? s.inputError : undefined,
                phoneVerified ? s.inputSuccess : undefined,
              ]}
              placeholder="010-0000-0000"
              placeholderTextColor={C.textTertiary}
              value={phone}
              onChangeText={v => {
                setPhone(v);
                setPhoneVerified(false);
                setPhoneCertError("");
                setPhoneImpUid(null);
              }}
              onBlur={() => touch("phone")}
              keyboardType="phone-pad"
              textContentType="telephoneNumber"
              editable={!certLoading && !phoneVerified}
            />
            <Pressable
              style={[
                s.checkEmailBtn,
                !phoneFormatOk || certLoading || phoneVerified ? s.checkEmailBtnDisabled
                  : phoneCertError                             ? s.checkEmailBtnErr
                  : undefined,
                phoneVerified ? s.checkEmailBtnOk : undefined,
              ]}
              onPress={phoneVerified ? undefined : handleStartCert}
              disabled={!phoneFormatOk || certLoading || phoneVerified}
            >
              {certLoading ? (
                <ActivityIndicator size="small" color={C.primary} />
              ) : (
                <Text style={[
                  s.checkEmailText,
                  !phoneFormatOk || certLoading ? s.checkEmailTextDisabled
                    : phoneVerified             ? s.checkEmailTextOk
                    : phoneCertError            ? s.checkEmailTextErr
                    : undefined,
                ]} numberOfLines={1}>
                  {phoneVerified ? "인증완료" : phoneCertError ? "재시도" : "인증하기"}
                </Text>
              )}
            </Pressable>
          </View>
          {phoneVerified
            ? <OkRow msg={`${phone.replace(/[^0-9]/g, "").replace(/(\d{3})(\d{3,4})(\d{4})/, "$1-$2-$3")} 인증 완료`} />
            : touched.phone && !phoneVerified && errors.phone
            ? <ErrRow msg={errors.phone} />
            : phoneCertError
            ? <ErrRow msg={phoneCertError} />
            : null
          }
        </View>

        {/* 이메일 */}
        <View style={s.fieldGroup}>
          <Text style={s.fieldLabel}>이메일</Text>
          <View style={s.emailRow}>
            <TextInput
              style={[
                s.input,
                s.emailInput,
                touched.email && errors.email ? s.inputError : undefined,
                emailAvailable ? s.inputSuccess : undefined,
              ]}
              placeholder="이메일을 입력하세요"
              placeholderTextColor={C.textTertiary}
              value={email}
              onChangeText={v => {
                setEmail(v);
                setEmailAvailable(false);
                setEmailTaken(false);
                setEmailCheckErr(false);
              }}
              onBlur={() => touch("email")}
              autoCapitalize="none"
              keyboardType="email-address"
              textContentType="emailAddress"
            />
            <Pressable
              style={[
                s.checkEmailBtn,
                !emailFormatOk || checkingEmail ? s.checkEmailBtnDisabled
                  : emailAvailable              ? s.checkEmailBtnOk
                  : emailTaken || emailCheckErr  ? s.checkEmailBtnErr
                  : undefined,
              ]}
              onPress={handleCheckEmail}
              disabled={!emailFormatOk || checkingEmail}
            >
              {checkingEmail ? (
                <ActivityIndicator size="small" color="#fff" />
              ) : (
                <Text style={[
                  s.checkEmailText,
                  !emailFormatOk              ? s.checkEmailTextDisabled
                    : emailAvailable          ? s.checkEmailTextOk
                    : emailTaken || emailCheckErr ? s.checkEmailTextErr
                    : undefined,
                ]} numberOfLines={1}>
                  {emailAvailable ? "사용 가능" : emailTaken ? "사용 불가" : emailCheckErr ? "재확인" : "중복확인"}
                </Text>
              )}
            </Pressable>
          </View>
          {touched.email && errors.email
            ? <ErrRow msg={errors.email} />
            : emailAvailable
            ? <OkRow msg="사용 가능한 이메일입니다." />
            : null
          }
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
    <>
      {!!termsError && (
        <View style={s.errorBanner}>
          <Feather name="alert-circle" size={ms(14)} color="#E53935" />
          <Text style={s.errorBannerText}>{termsError}</Text>
        </View>
      )}
      <Pressable
        style={[s.submitBtn, (!allRequired || isRegistering) && s.submitBtnDisabled]}
        onPress={handleTermsNext}
        disabled={!allRequired || isRegistering}
      >
        {isRegistering ? (
          <ActivityIndicator size="small" color="#fff" />
        ) : (
          <Text style={[s.submitText, !allRequired && { color: "#AAAAAA" }]}>완료</Text>
        )}
      </Pressable>
    </>
  );

  /* ─── Pick content for current step ─── */
  const content = step === "info" ? infoContent : termsContent;
  const footer  = step === "info" ? infoFooter  : termsFooter;
  const backIcon = step === "info" ? "x" : "chevron-left";

  /* ─────────────────────────── Desktop layout ─────────────────────────── */
  if (isDesktop) {
    return (
      <View style={d.root}>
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
                { icon: "edit-3" as const,      label: "정보 입력",  desc: "이름·전화번호 인증·이메일·비밀번호를 입력하세요" },
                { icon: "check-square" as const, label: "약관 동의",  desc: "서비스 이용에 필요한 약관에 동의하세요" },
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

        <View style={d.formPanel}>
          <ScrollView
            showsVerticalScrollIndicator={false}
            contentContainerStyle={d.formScroll}
            keyboardShouldPersistTaps="handled"
          >
            <View style={d.formCard}>
              <Pressable style={d.backBtn} onPress={goBack} hitSlop={12}>
                <Feather name={backIcon} size={ms(22)} color={C.text} />
              </Pressable>

              <View style={d.cardBadge}>
                <Feather name="user-plus" size={12} color="#13A664" />
                <Text style={d.cardBadgeText}>이용자 가입</Text>
              </View>
              <Text style={d.formTitle}>
                {step === "info" ? "회원가입" : "약관 동의"}
              </Text>
              <Text style={d.formSubtitle}>
                {step === "info"
                  ? "수선집에 오신 것을 환영합니다"
                  : "서비스 이용에 필요한 약관에 동의해주세요"}
              </Text>

              <StepDots current={step} />

              <View style={d.contentWrap}>{content}</View>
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
      <Feather name={backIcon} size={ms(24)} color={C.text} />
    </Pressable>
  );

  return (
    <AuthCard header={mobileHeader} footer={footer}>
      {content}
    </AuthCard>
  );
}

/* ── Step dots (2 steps) ── */
function StepDots({ current }: { current: "info" | "terms" }) {
  const steps: Array<"info" | "terms"> = ["info", "terms"];
  return (
    <View style={d.stepDots}>
      {steps.map(s => (
        <View
          key={s}
          style={[
            d.dot,
            current === s && d.dotActive,
            steps.indexOf(current) > steps.indexOf(s) && d.dotDone,
          ]}
        />
      ))}
    </View>
  );
}

/* ── Helpers ── */
function ErrRow({ msg }: { msg: string }) {
  return (
    <View style={s.errRow}>
      <Feather name="alert-circle" size={ms(12)} color="#E53935" />
      <Text style={s.errText}>{msg}</Text>
    </View>
  );
}

function OkRow({ msg }: { msg: string }) {
  return (
    <View style={s.okRow}>
      <Feather name="check-circle" size={ms(12)} color="#2DB25E" />
      <Text style={s.okText}>{msg}</Text>
    </View>
  );
}

/* ── Mobile styles ── */
const s = StyleSheet.create({
  backBtn:     { paddingHorizontal: hs(4), paddingBottom: vs(8), alignSelf: "flex-start" },
  title:       { fontSize: ms(24), fontWeight: "700", color: C.text, lineHeight: ms(34), marginBottom: vs(4) },
  subtitle:    { fontSize: ms(14), color: C.textSecondary, marginBottom: vs(28) },
  form:        { gap: vs(4) },
  fieldGroup:  { marginBottom: vs(16) },
  fieldLabel:  { fontSize: ms(13), color: C.textSecondary, marginBottom: vs(6), fontWeight: "500" },
  input:       { borderWidth: 1, borderColor: "#E0E0E0", borderRadius: hs(10), paddingHorizontal: hs(14), paddingVertical: vs(14), fontSize: ms(15), color: C.text, backgroundColor: "#FAFAFA" },
  inputError:  { borderColor: "#E53935", backgroundColor: "#FFF5F5" },
  inputSuccess:{ borderColor: "#2DB25E", backgroundColor: "#F0FDF4" },
  emailRow:    { flexDirection: "row", gap: 8, alignItems: "stretch" },
  emailInput:  { flex: 1 },
  checkEmailBtn: {
    flexBasis: 76, flexShrink: 0, flexGrow: 0, maxWidth: 76,
    borderWidth: 1, borderColor: "#CCCCCC", borderRadius: 8,
    justifyContent: "center", alignItems: "center",
    backgroundColor: "#F0F0F0",
  },
  checkEmailBtnDisabled: { borderColor: "#DDDDDD", backgroundColor: "#F0F0F0" },
  checkEmailBtnOk:  { borderColor: "#2DB25E", backgroundColor: "#ECFDF5" },
  checkEmailBtnErr: { borderColor: "#E53935", backgroundColor: "#FFF5F5" },
  checkEmailText:         { fontSize: 12, fontWeight: "600", color: "#6B7280" },
  checkEmailTextDisabled: { color: "#AAAAAA" },
  checkEmailTextOk:       { color: "#2DB25E" },
  checkEmailTextErr:      { color: "#E53935" },
  pwWrap:      { position: "relative" },
  pwInput:     { paddingRight: hs(48) },
  eyeBtn:      { position: "absolute", right: hs(14), top: 0, bottom: 0, justifyContent: "center" },
  errRow:      { flexDirection: "row", alignItems: "center", gap: hs(4), marginTop: vs(4) },
  errText:     { fontSize: ms(12), color: "#E53935" },
  okRow:       { flexDirection: "row", alignItems: "center", gap: hs(4), marginTop: vs(4) },
  okText:      { fontSize: ms(12), color: "#2DB25E" },
  allRow:      { flexDirection: "row", alignItems: "center", justifyContent: "space-between", paddingVertical: vs(12) },
  allLabel:    { fontSize: ms(15), fontWeight: "700", color: C.text },
  divider:     { height: 1, backgroundColor: "#F0F0F0", marginBottom: vs(4) },
  termRow:     { flexDirection: "row", alignItems: "center", paddingVertical: vs(10) },
  termLeft:    { flex: 1 },
  termLabel:   { fontSize: ms(13), color: C.text, lineHeight: ms(20) },
  termRight:   { flexDirection: "row", alignItems: "center", gap: hs(4) },
  required:    { color: C.primary, fontSize: ms(12) },
  optional:    { color: C.textTertiary, fontSize: ms(12) },
  viewBtn:     { padding: hs(4) },
  errorBanner: { flexDirection: "row", alignItems: "center", gap: hs(6), backgroundColor: "#FFF5F5", borderWidth: 1, borderColor: "#FFCDD2", borderRadius: hs(8), paddingHorizontal: hs(12), paddingVertical: vs(10), marginBottom: vs(10) },
  errorBannerText: { flex: 1, fontSize: ms(13), color: "#E53935", lineHeight: ms(18) },
  submitBtn:         { height: vs(56), backgroundColor: C.primary, borderRadius: hs(12), alignItems: "center", justifyContent: "center", marginBottom: vs(12) },
  submitBtnDisabled: { backgroundColor: "#DDDDDD" },
  submitText:        { fontSize: ms(16), fontWeight: "700", color: "#FFFFFF" },
  switchBtn:  { alignItems: "center", paddingVertical: vs(8) },
  switchText: { fontSize: ms(14), color: C.textSecondary },
});

/* ── Desktop styles ── */
const d = StyleSheet.create({
  root: {
    flex: 1, flexDirection: "row" as any, backgroundColor: "#F0F2F5",
    ...(Platform.OS === "web" ? { position: "fixed" as any, top: 0, left: 0, right: 0, bottom: 0 } : {}),
  },
  brandPanel:      { flex: 1, backgroundColor: "#0D8F55", alignItems: "center", justifyContent: "center", padding: 56, overflow: "hidden" },
  blob1:           { position: "absolute", width: 380, height: 380, borderRadius: 190, backgroundColor: "rgba(255,255,255,0.06)", top: -80, right: -80 },
  blob2:           { position: "absolute", width: 260, height: 260, borderRadius: 130, backgroundColor: "rgba(255,255,255,0.05)", bottom: -60, left: -40 },
  brandInner:      { maxWidth: 380, width: "100%", zIndex: 1 },
  logoRow:         { flexDirection: "row", alignItems: "center", gap: 10, marginBottom: 40 },
  logoMark:        { width: 40, height: 40, borderRadius: 12, backgroundColor: "#fff", alignItems: "center", justifyContent: "center" },
  brandText:       { fontSize: 24, fontWeight: "800", color: "#fff", letterSpacing: -0.5 },
  tagline:         { fontSize: 28, fontWeight: "800", color: "#fff", lineHeight: 40, letterSpacing: -0.7, marginBottom: 14 },
  taglineSub:      { fontSize: 14, color: "rgba(255,255,255,0.72)", lineHeight: 22, marginBottom: 44 },
  featureList:     { gap: 18 },
  featureItem:     { flexDirection: "row", alignItems: "flex-start", gap: 14 },
  featureIconWrap: { width: 36, height: 36, borderRadius: 10, backgroundColor: "rgba(255,255,255,0.92)", alignItems: "center", justifyContent: "center", flexShrink: 0, marginTop: 2 },
  featureText:     { flex: 1 },
  featureLabel:    { fontSize: 14, fontWeight: "700", color: "#fff", marginBottom: 2 },
  featureDesc:     { fontSize: 13, color: "rgba(255,255,255,0.68)", lineHeight: 19 },
  formPanel:       { flex: 1, backgroundColor: "#F0F2F5", alignItems: "center", justifyContent: "center" },
  formScroll:      { flexGrow: 1, alignItems: "center", justifyContent: "center", paddingVertical: 48, paddingHorizontal: 32, width: "100%" },
  formCard:        { backgroundColor: "#fff", borderRadius: 24, borderWidth: 1, borderColor: "#E4E7EC", padding: 44, width: "100%", maxWidth: 480, shadowColor: "#000", shadowOffset: { width: 0, height: 8 }, shadowOpacity: 0.06, shadowRadius: 24 },
  backBtn:         { alignSelf: "flex-start", marginBottom: 16 },
  cardBadge:       { flexDirection: "row", alignItems: "center", gap: 5, alignSelf: "flex-start", backgroundColor: "#ECFDF5", borderRadius: 20, paddingHorizontal: 10, paddingVertical: 5, marginBottom: 12 },
  cardBadgeText:   { fontSize: 12, fontWeight: "600", color: "#13A664" },
  formTitle:       { fontSize: 28, fontWeight: "800", color: "#111827", letterSpacing: -0.5, marginBottom: 4 },
  formSubtitle:    { fontSize: 14, color: "#6B7280", lineHeight: 22, marginBottom: 12 },
  stepDots:        { flexDirection: "row", gap: 6, marginBottom: 28 },
  dot:             { width: 8, height: 8, borderRadius: 4, backgroundColor: "#E5E7EB" },
  dotActive:       { backgroundColor: "#2DB25E", width: 24 },
  dotDone:         { backgroundColor: "#BBDDCC" },
  contentWrap:     { marginTop: 4 },
  footerWrap:      { marginTop: 24 },
});
