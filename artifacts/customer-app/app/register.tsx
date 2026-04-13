/**
 * 이용자 회원가입 — 3단계 단일 페이지
 *
 * step: "info" → "terms" → "cert" (PortOne 본인인증)
 *
 * Desktop : 좌측 브랜드 패널 + 우측 카드
 * Mobile  : AuthCard 기반 단일 화면, 뒤로가기로 단계 이동
 */
import React, { useState } from "react";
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

  type Step = "info" | "terms" | "cert";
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

  /* 이메일 중복확인 상태 */
  const [emailAvailable, setEmailAvailable] = useState(false);   // 확인 완료 + 사용 가능
  const [emailTaken,     setEmailTaken]     = useState(false);   // 이미 가입됨
  const [emailCheckErr,  setEmailCheckErr]  = useState(false);   // API 오류
  const [checkingEmail,  setCheckingEmail]  = useState(false);   // 확인 중

  /* 이메일 포맷 유효성 (중복확인 버튼 활성화 여부용) */
  const emailFormatOk = !validateEmail(email);

  const errors = {
    name:            validateName(name),
    email:           emailTaken
      ? "이미 가입된 이메일입니다."
      : emailCheckErr
      ? "이메일 확인 중 오류가 발생했습니다. 다시 시도해주세요."
      : validateEmail(email),
    password:        validatePw(password),
    confirmPassword: validateConfirm(confirmPassword, password),
  };
  /* 다음 단계로 가려면 중복확인 완료(사용 가능) 상태가 필요 */
  const isInfoValid =
    !errors.name &&
    !errors.email &&
    emailAvailable &&
    !errors.password &&
    !errors.confirmPassword;

  /* ── step 2: terms ── */
  const [checked, setChecked] = useState<Record<TermKey, boolean>>({
    age14: false, service: false, ecommerce: false, privacy: false,
    privacy3rd: false, smsMarketing: false, emailMarketing: false,
  });
  const allRequired = TERMS.filter(t => t.required).every(t => checked[t.key]);
  const allChecked  = TERMS.every(t => checked[t.key]);
  const toggleAll = () => {
    const next = !allChecked;
    const upd  = {} as Record<TermKey, boolean>;
    TERMS.forEach(t => { upd[t.key] = next; });
    setChecked(upd);
  };
  const openUrl = async (url: string) => {
    if (url.startsWith("/")) { router.push(url as any); return; }
    if (Platform.OS === "web") { window.open(url, "_blank"); }
    else { await WebBrowser.openBrowserAsync(url); }
  };

  /* ── step 3: certification ── */
  const [certLoading, setCertLoading] = useState(false);
  const [certError,   setCertError]   = useState("");
  const [certDone,    setCertDone]    = useState(false);
  const [impUid,      setImpUid]      = useState<string | null>(null);
  const [certPhone,   setCertPhone]   = useState<string>("");

  /* ── navigation ── */
  const goBack = () => {
    if (step === "info")  { router.canGoBack() ? router.back() : router.replace("/login"); return; }
    if (step === "terms") { setStep("info"); return; }
    if (step === "cert")  { setStep("terms"); return; }
  };

  /* 중복확인 버튼 핸들러 */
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
    setTouched({ name: true, email: true, password: true, confirmPassword: true });
    if (!isInfoValid) return;
    setStep("terms");
  };

  const handleTermsNext = () => {
    if (!allRequired) return;
    setStep("cert");
  };

  /* ── PortOne 인증 완료 처리 (imp_uid 수신 후 공통 로직) ── */
  const completeCert = async (
    returnedImpUid: string,
    returnedMerchantUid: string,
    regName: string,
    regEmail: string,
    regPassword: string,
    regMarketing: { agreedMarketingSms: boolean; agreedMarketingEmail: boolean },
  ) => {
    const verified = await verifyPortone(returnedImpUid, returnedMerchantUid);
    setImpUid(returnedImpUid);
    setCertPhone(verified.phone);
    setCertDone(true);
    await registerWithPortone(regName, regEmail, regPassword, returnedImpUid, regMarketing);
    router.replace("/(tabs)");
  };

  /* ── PortOne 인증 시작 ── */
  const handleStartCert = async () => {
    setCertError("");
    setCertLoading(true);

    const merchantUid = `suseonzip_cert_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
    const callbackUri = getCertCallbackUri();
    const origin      = getOrigin();
    const certUrl     = `${origin}/api/certification?merchant_uid=${encodeURIComponent(merchantUid)}&callback_uri=${encodeURIComponent(callbackUri)}`;

    const regName     = name.trim();
    const regEmail    = email.trim();
    const regPassword = password;
    const regMarketing = {
      agreedMarketingSms:   checked.smsMarketing,
      agreedMarketingEmail: checked.emailMarketing,
    };

    /* ── 웹: window.open + postMessage ── */
    if (Platform.OS === "web") {
      // sessionStorage에 회원가입 데이터 저장 (팝업 차단 시 callback 페이지가 사용)
      sessionStorage.setItem("portone_pending", JSON.stringify({
        name: regName, email: regEmail, password: regPassword,
        marketing: regMarketing, merchantUid,
      }));

      let messageReceived = false;

      const handleMessage = async (event: MessageEvent) => {
        if (event.origin !== window.location.origin) return;
        if ((event.data as Record<string, unknown>)?.type !== "portone_callback") return;
        messageReceived = true;
        window.removeEventListener("message", handleMessage);
        sessionStorage.removeItem("portone_pending");

        const { imp_uid, merchant_uid: retMuid, success, error_msg } =
          event.data as { imp_uid?: string; merchant_uid?: string; success: boolean; error_msg?: string };

        if (!success || !imp_uid) {
          setCertError(error_msg || "인증에 실패했습니다.");
          setCertLoading(false);
          return;
        }

        try {
          await completeCert(imp_uid, retMuid ?? merchantUid, regName, regEmail, regPassword, regMarketing);
        } catch (err) {
          setCertError(err instanceof Error ? err.message : "인증에 실패했습니다.");
          setCertLoading(false);
        }
      };

      window.addEventListener("message", handleMessage);

      const popup = window.open(certUrl, "portone_cert", "width=500,height=680,scrollbars=yes,resizable=yes");

      if (!popup || popup.closed) {
        // 팝업 차단됨 → 직접 이동 (callback 페이지가 sessionStorage로 처리)
        window.removeEventListener("message", handleMessage);
        window.location.href = certUrl;
        return; // 페이지가 이동하므로 loading false 불필요
      }

      // 팝업 닫힘 감지
      const checkClosed = setInterval(() => {
        try {
          if (popup.closed) {
            clearInterval(checkClosed);
            if (!messageReceived) {
              window.removeEventListener("message", handleMessage);
              sessionStorage.removeItem("portone_pending");
              setCertError("인증이 취소되었습니다.");
              setCertLoading(false);
            }
          }
        } catch {
          // cross-origin 에러 무시
        }
      }, 500);

      return; // 나머지는 handleMessage에서 처리
    }

    /* ── 네이티브: WebBrowser ── */
    try {
      const result = await WebBrowser.openAuthSessionAsync(certUrl, callbackUri);

      if (result.type === "cancel" || result.type === "dismiss") {
        setCertError("인증이 취소되었습니다.");
        return;
      }
      if (result.type !== "success") {
        setCertError("인증에 실패했습니다. 다시 시도해주세요.");
        return;
      }

      const url             = new URL(result.url);
      const successFlag     = url.searchParams.get("imp_success") || url.searchParams.get("success");
      const returnedImpUid  = url.searchParams.get("imp_uid");
      const retMuid         = url.searchParams.get("merchant_uid");
      const errMsg          = url.searchParams.get("error_msg");

      const isSuccess = successFlag === "true" || (!!returnedImpUid && successFlag !== "false");
      if (!isSuccess || !returnedImpUid) {
        setCertError(decodeURIComponent(errMsg ?? "") || "인증에 실패했습니다.");
        return;
      }

      await completeCert(returnedImpUid, retMuid ?? merchantUid, regName, regEmail, regPassword, regMarketing);
    } catch (err) {
      setCertError(err instanceof Error ? err.message : "인증에 실패했습니다. 다시 시도해주세요.");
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
                  : emailAvailable            ? s.checkEmailBtnOk
                  : emailTaken || emailCheckErr ? s.checkEmailBtnErr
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
                  !emailFormatOk             ? s.checkEmailTextDisabled
                    : emailAvailable         ? s.checkEmailTextOk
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

  /* Step 3 – Cert */
  const certContent = (
    <>
      {!isDesktop && <Text style={s.title}>본인인증</Text>}

      <View style={s.certCard}>
        <View style={s.certIconWrap}>
          <Feather name="shield" size={ms(32)} color={C.primary} />
        </View>
        <Text style={s.certTitle}>다날 본인인증</Text>
        <Text style={s.certDesc}>
          안전한 서비스 이용을 위해{"\n"}휴대폰 본인인증이 필요합니다.
        </Text>

        {certDone && certPhone ? (
          <View style={s.certSuccessBox}>
            <Feather name="check-circle" size={ms(16)} color="#2DB25E" />
            <Text style={s.certSuccessText}>
              {certPhone.replace(/(\d{3})(\d{3,4})(\d{4})/, "$1-$2-$3")} 인증 완료
            </Text>
          </View>
        ) : (
          <View style={s.certInfoBox}>
            <Feather name="info" size={ms(14)} color="#6B7280" />
            <Text style={s.certInfoText}>
              실명·휴대폰 번호로 인증합니다.{"\n"}본인 명의 휴대폰만 사용 가능합니다.
            </Text>
          </View>
        )}
      </View>
    </>
  );

  const certFooter = (
    <>
      {!!certError && (
        <View style={s.errorBanner}>
          <Feather name="alert-circle" size={ms(14)} color="#E53935" />
          <Text style={s.errorBannerText}>{certError}</Text>
        </View>
      )}
      <Pressable
        style={[s.submitBtn, certLoading && s.submitBtnDisabled]}
        onPress={handleStartCert}
        disabled={certLoading}
      >
        {certLoading ? (
          <ActivityIndicator size="small" color="#fff" />
        ) : (
          <View style={s.certBtnInner}>
            <Feather name="shield" size={ms(16)} color="#fff" style={{ marginRight: hs(6) }} />
            <Text style={s.submitText}>본인인증 시작</Text>
          </View>
        )}
      </Pressable>
    </>
  );

  /* ─── Pick content for current step ─── */
  const content = step === "info"  ? infoContent
               : step === "terms" ? termsContent
               :                    certContent;

  const footer  = step === "info"  ? infoFooter
               : step === "terms" ? termsFooter
               :                    certFooter;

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
                { icon: "edit-3" as const,      label: "정보 입력",  desc: "이름·이메일·비밀번호를 입력하세요" },
                { icon: "check-square" as const, label: "약관 동의",  desc: "서비스 이용에 필요한 약관에 동의하세요" },
                { icon: "shield" as const,       label: "본인인증",   desc: "다날을 통해 안전하게 본인 확인합니다" },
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
                {step === "info"  ? "회원가입"
               : step === "terms" ? "약관 동의"
               :                    "본인인증"}
              </Text>
              <Text style={d.formSubtitle}>
                {step === "info"  ? "수선집에 오신 것을 환영합니다"
               : step === "terms" ? "서비스 이용에 필요한 약관에 동의해주세요"
               :                    "다날을 통해 본인 확인을 진행합니다"}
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

/* ── Step dots ── */
function StepDots({ current }: { current: "info" | "terms" | "cert" }) {
  const steps: Array<"info" | "terms" | "cert"> = ["info", "terms", "cert"];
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
  /* email field with inline check button */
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
  certCard:    { backgroundColor: "#F9FAFB", borderRadius: hs(16), padding: hs(24), alignItems: "center", marginVertical: vs(8) },
  certIconWrap:{ width: ms(64), height: ms(64), borderRadius: ms(32), backgroundColor: "#ECFDF5", alignItems: "center", justifyContent: "center", marginBottom: vs(16) },
  certTitle:   { fontSize: ms(18), fontWeight: "700", color: C.text, marginBottom: vs(8) },
  certDesc:    { fontSize: ms(13), color: C.textSecondary, textAlign: "center", lineHeight: ms(20), marginBottom: vs(16) },
  certInfoBox: { flexDirection: "row", alignItems: "flex-start", gap: hs(8), backgroundColor: "#F3F4F6", borderRadius: hs(10), padding: hs(12), width: "100%" },
  certInfoText:{ flex: 1, fontSize: ms(12), color: "#6B7280", lineHeight: ms(18) },
  certSuccessBox:{ flexDirection: "row", alignItems: "center", gap: hs(8), backgroundColor: "#ECFDF5", borderRadius: hs(10), padding: hs(12), width: "100%" },
  certSuccessText:{ flex: 1, fontSize: ms(13), color: "#2DB25E", fontWeight: "600" },
  certBtnInner:{ flexDirection: "row", alignItems: "center" },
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
