import { useState, useEffect, useRef } from "react";
import {
  View, Text, TextInput, Pressable, StyleSheet,
  ActivityIndicator, Platform, ScrollView,
} from "react-native";
import { router, useLocalSearchParams } from "expo-router";
import { Feather } from "@expo/vector-icons";
import { useAuth } from "@/contexts/AuthContext";
import { AuthCard } from "@/components/AuthCard";
import Colors from "@/constants/colors";
import { ms, hs, vs } from "@/lib/scale";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useResponsive } from "@/lib/responsive";

const C = Colors.light;
const OTP_SECONDS = 180;

export default function PhoneVerifyScreen() {
  const insets = useSafeAreaInsets();
  const { isDesktop } = useResponsive();
  const { source, name, email, password, smsMarketing, emailMarketing } = useLocalSearchParams<{
    source?: string; name?: string; email?: string;
    password?: string; smsMarketing?: string; emailMarketing?: string;
  }>();
  const { sendOtp, verifyOtp, confirmSocialConsent, confirmKakaoConsent, register } = useAuth();
  const marketing = {
    agreedMarketingSms:   smsMarketing === "1",
    agreedMarketingEmail: emailMarketing === "1",
  };

  const [phone,        setPhone]         = useState("");
  const [code,         setCode]          = useState("");
  const [step,         setStep]          = useState<"phone" | "otp">("phone");
  const [sendLoading,  setSendLoading]   = useState(false);
  const [verifyLoading,setVerifyLoading] = useState(false);
  const [devCode,      setDevCode]       = useState<string | null>(null);
  const [seconds,      setSeconds]       = useState(0);
  const [sendError,    setSendError]     = useState("");
  const [verifyError,  setVerifyError]   = useState("");
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);

  useEffect(() => () => { if (timerRef.current) clearInterval(timerRef.current); }, []);

  const startTimer = () => {
    if (timerRef.current) clearInterval(timerRef.current);
    setSeconds(OTP_SECONDS);
    timerRef.current = setInterval(() => {
      setSeconds(s => { if (s <= 1) { clearInterval(timerRef.current!); return 0; } return s - 1; });
    }, 1000);
  };

  const formatTime = (s: number) => {
    const m = Math.floor(s / 60), r = s % 60;
    return `${m.toString().padStart(2, "0")}:${r.toString().padStart(2, "0")}`;
  };
  const cleanPhone = (raw: string) => raw.replace(/[^0-9]/g, "");

  const handleSend = async () => {
    const p = cleanPhone(phone);
    if (!/^01[0-9]{8,9}$/.test(p)) { setSendError("올바른 휴대폰 번호를 입력해주세요. (예: 01012345678)"); return; }
    setSendError(""); setSendLoading(true);
    try {
      const res = await sendOtp(p);
      setDevCode(res.devCode ?? null); setStep("otp"); startTimer();
    } catch (err) { setSendError(err instanceof Error ? err.message : "다시 시도해주세요."); }
    finally { setSendLoading(false); }
  };

  const handleResend = async () => {
    setCode(""); setVerifyError(""); setSendLoading(true);
    try {
      const res = await sendOtp(cleanPhone(phone));
      setDevCode(res.devCode ?? null); startTimer();
    } catch (err) { setVerifyError(err instanceof Error ? err.message : "재전송에 실패했습니다."); }
    finally { setSendLoading(false); }
  };

  const handleVerify = async () => {
    const p = cleanPhone(phone);
    setVerifyError("");
    if (code.length !== 6) { setVerifyError("6자리 인증번호를 입력해주세요."); return; }
    if (seconds === 0) { setVerifyError("인증번호가 만료되었습니다. 재전송해주세요."); return; }
    setVerifyLoading(true);
    try {
      await verifyOtp(p, code);
      if (source === "email") {
        if (!name || !email || !password) { setVerifyError("가입 정보가 누락되었습니다. 다시 시도해주세요."); router.replace("/register"); return; }
        await register(name, email, password, p, marketing);
      } else if (source === "naver") {
        await confirmSocialConsent(p, "naver", marketing);
      } else {
        await confirmKakaoConsent(p, marketing);
      }
      router.replace("/(tabs)");
    } catch (err) { setVerifyError(err instanceof Error ? err.message : "인증에 실패했습니다. 다시 시도해주세요."); }
    finally { setVerifyLoading(false); }
  };

  const handleBack = () => {
    if (step === "otp") {
      setStep("phone"); setCode(""); setDevCode(""); setVerifyError("");
      if (timerRef.current) clearInterval(timerRef.current); setSeconds(0);
    } else { router.back(); }
  };

  const isPhoneValid = /^01[0-9]{8,9}$/.test(cleanPhone(phone));
  const isCodeValid  = code.length === 6 && seconds > 0;

  /* ── Phone step content ── */
  const phoneContent = (
    <>
      <Text style={s.title}>본인인증을 위해{"\n"}휴대폰번호를 입력해주세요.</Text>
      <Text style={s.fieldLabel}>휴대폰번호</Text>
      <View style={[s.inputBox, !!sendError && s.inputBoxError]}>
        <TextInput
          style={s.input}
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
      {!!sendError && <ErrBanner msg={sendError} />}
      <Pressable
        style={[s.confirmBtn, (!isPhoneValid || sendLoading) && s.confirmBtnDisabled]}
        onPress={handleSend} disabled={!isPhoneValid || sendLoading}
      >
        {sendLoading ? <ActivityIndicator size="small" color="#fff" /> : <Text style={s.confirmBtnText}>인증번호 받기</Text>}
      </Pressable>
    </>
  );

  /* ── OTP step content ── */
  const otpContent = (
    <>
      <Text style={s.title}>문자로 전송된{"\n"}인증번호를 입력해주세요.</Text>
      {devCode && (
        <View style={s.devHint}>
          <Feather name="info" size={ms(13)} color="#1A6FBF" />
          <Text style={s.devHintText}>테스트 인증번호: <Text style={s.devCode}>{devCode}</Text></Text>
        </View>
      )}
      <Text style={s.fieldLabel}>인증번호</Text>
      <View style={[s.inputBox, s.inputBoxRow, !!verifyError && s.inputBoxError]}>
        <TextInput
          style={[s.input, { flex: 1 }]}
          placeholder="6자리 숫자 입력"
          placeholderTextColor="#BBBBBB"
          value={code}
          onChangeText={t => { setCode(cleanPhone(t)); setVerifyError(""); }}
          keyboardType="number-pad"
          maxLength={6}
          autoFocus
        />
        {seconds > 0 && <Text style={s.timer}>{formatTime(seconds)}</Text>}
      </View>
      <View style={s.resendRow}>
        <Text style={s.resendGuide}>인증번호를 받지 못하셨나요?</Text>
        <Pressable onPress={handleResend} disabled={sendLoading} hitSlop={8}>
          {sendLoading ? <ActivityIndicator size="small" color={C.primary} /> : <Text style={s.resendBtn}>재전송</Text>}
        </Pressable>
      </View>
      <View style={s.sentToRow}>
        <Feather name="smartphone" size={ms(14)} color={C.textSecondary} />
        <Text style={s.sentToText}>{cleanPhone(phone).replace(/(\d{3})(\d{3,4})(\d{4})/, "$1-$2-$3")}으로 전송됨</Text>
      </View>
    </>
  );

  const otpFooter = (
    <>
      {!!verifyError && <ErrBanner msg={verifyError} />}
      <Pressable
        style={[s.confirmBtn, (!isCodeValid || verifyLoading) && s.confirmBtnDisabled]}
        onPress={handleVerify} disabled={!isCodeValid || verifyLoading}
      >
        {verifyLoading ? <ActivityIndicator size="small" color="#fff" /> : <Text style={s.confirmBtnText}>확인</Text>}
      </Pressable>
    </>
  );

  const content = step === "phone" ? phoneContent : otpContent;
  const footer  = step === "phone" ? phoneFooter  : otpFooter;

  /* ── Desktop layout ── */
  if (isDesktop) {
    return (
      <View style={d.root}>
        <BrandPanel step={step} />
        <View style={d.formPanel}>
          <ScrollView
            showsVerticalScrollIndicator={false}
            contentContainerStyle={d.formScroll}
            keyboardShouldPersistTaps="handled"
          >
            <View style={d.formCard}>
              <Pressable style={d.backBtn} onPress={handleBack} hitSlop={12}>
                <Feather name="chevron-left" size={ms(22)} color={C.text} />
              </Pressable>
              <View style={d.cardBadge}>
                <Feather name="smartphone" size={12} color="#13A664" />
                <Text style={d.cardBadgeText}>본인인증</Text>
              </View>
              <Text style={d.formTitle}>
                {step === "phone" ? "휴대폰번호 입력" : "인증번호 확인"}
              </Text>
              <View style={d.contentWrap}>{content}</View>
              <View style={d.footerWrap}>{footer}</View>
            </View>
          </ScrollView>
        </View>
      </View>
    );
  }

  /* ── Mobile layout ── */
  const mobileHeader = (
    <Pressable
      style={[s.backBtn, { paddingTop: Platform.OS === "web" ? 8 : Math.max(insets.top, vs(48)) }]}
      onPress={handleBack} hitSlop={12}
    >
      <Feather name="chevron-left" size={ms(24)} color={C.text} />
    </Pressable>
  );

  return (
    <AuthCard header={mobileHeader} footer={footer}>
      {content}
    </AuthCard>
  );
}

/* ── Brand panel ── */
function BrandPanel({ step }: { step: "phone" | "otp" }) {
  return (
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
        <Text style={d.taglineSub}>본인인증 후 수선집의 모든 서비스를 이용하실 수 있습니다.</Text>
        <View style={d.featureList}>
          {[
            { icon: "smartphone" as const, label: step === "phone" ? "휴대폰번호 입력" : "인증번호 확인", desc: step === "phone" ? "- 없이 숫자만 입력해주세요" : "6자리 인증번호를 입력해주세요" },
            { icon: "lock" as const,       label: "안전한 인증",   desc: "본인 명의 휴대폰으로만 인증 가능합니다" },
            { icon: "check-circle" as const,label: "인증 완료",   desc: "인증 후 바로 서비스를 이용하실 수 있습니다" },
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
  );
}

/* ── Error banner ── */
function ErrBanner({ msg }: { msg: string }) {
  return (
    <View style={s.errorBanner}>
      <Feather name="alert-circle" size={ms(14)} color="#E53935" />
      <Text style={s.errorBannerText}>{msg}</Text>
    </View>
  );
}

/* ── Mobile styles ── */
const s = StyleSheet.create({
  backBtn:     { paddingHorizontal: hs(4), paddingBottom: vs(8), alignSelf: "flex-start" },
  title:       { fontSize: ms(24), fontWeight: "700", color: C.text, lineHeight: ms(34), marginBottom: vs(32) },
  fieldLabel:  { fontSize: ms(13), color: C.textSecondary, marginBottom: vs(8), fontWeight: "500" },
  inputBox:    { borderWidth: 1, borderColor: "#E0E0E0", borderRadius: hs(10), paddingHorizontal: hs(16), paddingVertical: vs(14), backgroundColor: "#FAFAFA", marginBottom: vs(4) },
  inputBoxError: { borderColor: "#E53935", backgroundColor: "#FFF5F5" },
  inputBoxRow: { flexDirection: "row", alignItems: "center", gap: hs(8) },
  input:       { fontSize: ms(16), color: C.text, padding: 0 },
  timer:       { fontSize: ms(14), color: "#E53935", fontWeight: "700" },
  resendRow:   { flexDirection: "row", alignItems: "center", gap: hs(8), marginTop: vs(12), marginBottom: vs(16) },
  resendGuide: { fontSize: ms(13), color: C.textSecondary },
  resendBtn:   { fontSize: ms(13), color: C.primary, fontWeight: "700", textDecorationLine: "underline" },
  sentToRow:   { flexDirection: "row", alignItems: "center", gap: hs(6), backgroundColor: "#F5F5F5", borderRadius: hs(8), paddingHorizontal: hs(12), paddingVertical: vs(10) },
  sentToText:  { fontSize: ms(13), color: C.textSecondary },
  devHint:     { flexDirection: "row", alignItems: "center", gap: hs(6), backgroundColor: "#EBF3FC", borderRadius: hs(8), paddingHorizontal: hs(12), paddingVertical: vs(8), marginBottom: vs(16) },
  devHintText: { fontSize: ms(13), color: "#1A6FBF" },
  devCode:     { fontWeight: "700", letterSpacing: 1 },
  errorBanner: { flexDirection: "row", alignItems: "center", gap: hs(6), backgroundColor: "#FFF5F5", borderWidth: 1, borderColor: "#FFCDD2", borderRadius: hs(8), paddingHorizontal: hs(12), paddingVertical: vs(10), marginBottom: vs(10) },
  errorBannerText: { flex: 1, fontSize: ms(13), color: "#E53935", lineHeight: ms(18) },
  confirmBtn:         { height: vs(56), backgroundColor: C.primary, borderRadius: hs(12), alignItems: "center", justifyContent: "center" },
  confirmBtnDisabled: { backgroundColor: "#DDDDDD" },
  confirmBtnText:     { fontSize: ms(16), fontWeight: "700", color: "#FFFFFF" },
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
  formTitle:       { fontSize: 28, fontWeight: "800", color: "#111827", letterSpacing: -0.5, marginBottom: 20 },
  contentWrap:     { marginTop: 4 },
  footerWrap:      { marginTop: 24 },
});
