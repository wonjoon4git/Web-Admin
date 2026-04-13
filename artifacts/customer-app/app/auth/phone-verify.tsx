import { useState } from "react";
import {
  View, Text, Pressable, StyleSheet,
  ActivityIndicator, Platform, ScrollView,
} from "react-native";
import { router, useLocalSearchParams } from "expo-router";
import { Feather } from "@expo/vector-icons";
import * as WebBrowser from "expo-web-browser";
import * as Linking from "expo-linking";
import { useAuth } from "@/contexts/AuthContext";
import { AuthCard } from "@/components/AuthCard";
import Colors from "@/constants/colors";
import { ms, hs, vs } from "@/lib/scale";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useResponsive } from "@/lib/responsive";
import { getOrigin } from "@/lib/api";

const C = Colors.light;

function getCertCallbackUri(): string {
  if (Platform.OS === "web") {
    return `${window.location.origin}/customer-app/auth/portone/callback`;
  }
  return Linking.createURL("auth/portone/callback");
}

export default function PhoneVerifyScreen() {
  const insets = useSafeAreaInsets();
  const { isDesktop } = useResponsive();
  const { source, name, email, password, smsMarketing, emailMarketing } = useLocalSearchParams<{
    source?: string; name?: string; email?: string;
    password?: string; smsMarketing?: string; emailMarketing?: string;
  }>();
  const { verifyPortone, confirmSocialConsentPortone, confirmKakaoConsentPortone } = useAuth();
  const marketing = {
    agreedMarketingSms:   smsMarketing === "1",
    agreedMarketingEmail: emailMarketing === "1",
  };

  const [loading,   setLoading]   = useState(false);
  const [certDone,  setCertDone]  = useState(false);
  const [certPhone, setCertPhone] = useState("");
  const [error,     setError]     = useState("");

  const handleBack = () => router.back();

  const handleStartCert = async () => {
    setError("");
    setLoading(true);

    const merchantUid = `suseonzip_cert_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
    const callbackUri = getCertCallbackUri();
    const origin      = getOrigin();
    const certUrl     = `${origin}/api/certification?merchant_uid=${encodeURIComponent(merchantUid)}&callback_uri=${encodeURIComponent(callbackUri)}`;

    /* ── 웹: window.open 팝업 + postMessage ── */
    if (Platform.OS === "web") {
      // 팝업 차단 시 콜백 페이지가 사용할 데이터 저장
      sessionStorage.setItem("portone_phoneverify_pending", JSON.stringify({
        source: source ?? "kakao",
        marketing,
      }));

      let messageReceived = false;

      const handleMessage = async (event: MessageEvent) => {
        if (event.origin !== window.location.origin) return;
        if ((event.data as Record<string, unknown>)?.type !== "portone_callback") return;
        messageReceived = true;
        window.removeEventListener("message", handleMessage);
        sessionStorage.removeItem("portone_phoneverify_pending");

        const { imp_uid, merchant_uid: retMuid, success, error_msg } =
          event.data as { imp_uid?: string; merchant_uid?: string; success: boolean; error_msg?: string };

        if (!success || !imp_uid) {
          setError(error_msg || "인증에 실패했습니다.");
          setLoading(false);
          return;
        }

        try {
          const verified = await verifyPortone(imp_uid, retMuid ?? merchantUid);
          setCertPhone(verified.phone);
          setCertDone(true);
          if (source === "naver") {
            await confirmSocialConsentPortone(imp_uid, "naver", marketing);
          } else {
            await confirmKakaoConsentPortone(imp_uid, marketing);
          }
          router.replace("/(tabs)");
        } catch (err) {
          setError(err instanceof Error ? err.message : "인증에 실패했습니다.");
          setLoading(false);
        }
      };

      window.addEventListener("message", handleMessage);

      const popup = window.open(certUrl, "portone_cert", "width=500,height=680,scrollbars=yes,resizable=yes");

      if (!popup || popup.closed) {
        // 팝업 차단 → 동일 탭으로 이동 (callback 페이지가 처리)
        window.removeEventListener("message", handleMessage);
        window.location.href = certUrl;
        return;
      }

      // 팝업 닫힘 감지
      const checkClosed = setInterval(() => {
        try {
          if (popup.closed) {
            clearInterval(checkClosed);
            if (!messageReceived) {
              window.removeEventListener("message", handleMessage);
              sessionStorage.removeItem("portone_phoneverify_pending");
              setError("인증이 취소되었습니다.");
              setLoading(false);
            }
          }
        } catch { /* cross-origin 무시 */ }
      }, 500);

      return;
    }

    /* ── 네이티브: WebBrowser ── */
    try {
      const result = await WebBrowser.openAuthSessionAsync(certUrl, callbackUri);

      if (result.type === "cancel" || result.type === "dismiss") {
        setError("인증이 취소되었습니다.");
        return;
      }
      if (result.type !== "success") {
        setError("인증에 실패했습니다. 다시 시도해주세요.");
        return;
      }

      const url = new URL(result.url);
      const successFlag        = url.searchParams.get("success");
      const returnedImpUid     = url.searchParams.get("imp_uid");
      const returnedMerchantUid= url.searchParams.get("merchant_uid");
      const errMsg             = url.searchParams.get("error_msg");

      if (successFlag !== "true" || !returnedImpUid) {
        setError(decodeURIComponent(errMsg ?? "") || "인증에 실패했습니다.");
        return;
      }

      const verified = await verifyPortone(returnedImpUid, returnedMerchantUid ?? merchantUid);
      setCertPhone(verified.phone);
      setCertDone(true);

      if (source === "naver") {
        await confirmSocialConsentPortone(returnedImpUid, "naver", marketing);
      } else {
        await confirmKakaoConsentPortone(returnedImpUid, marketing);
      }
      router.replace("/(tabs)");
    } catch (err) {
      setError(err instanceof Error ? err.message : "인증에 실패했습니다. 다시 시도해주세요.");
    } finally {
      setLoading(false);
    }
  };

  const content = (
    <>
      <Text style={s.title}>본인인증</Text>

      <View style={s.certCard}>
        <View style={s.certIconWrap}>
          <Feather name="shield" size={ms(32)} color={C.primary} />
        </View>
        <Text style={s.certTitle}>다날 본인인증</Text>
        <Text style={s.certDesc}>
          소셜 로그인 후 본인 확인을 위해{"\n"}휴대폰 인증이 필요합니다.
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

  const footer = (
    <>
      {!!error && (
        <View style={s.errorBanner}>
          <Feather name="alert-circle" size={ms(14)} color="#E53935" />
          <Text style={s.errorBannerText}>{error}</Text>
        </View>
      )}
      <Pressable
        style={[s.confirmBtn, loading && s.confirmBtnDisabled]}
        onPress={handleStartCert}
        disabled={loading}
      >
        {loading ? (
          <ActivityIndicator size="small" color="#fff" />
        ) : (
          <View style={s.btnInner}>
            <Feather name="shield" size={ms(16)} color="#fff" style={{ marginRight: hs(6) }} />
            <Text style={s.confirmBtnText}>본인인증 시작</Text>
          </View>
        )}
      </Pressable>
    </>
  );

  if (isDesktop) {
    return (
      <View style={d.root}>
        <BrandPanel />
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
                <Feather name="shield" size={12} color="#13A664" />
                <Text style={d.cardBadgeText}>본인인증</Text>
              </View>
              <Text style={d.formTitle}>본인인증</Text>
              <View style={d.contentWrap}>{content}</View>
              <View style={d.footerWrap}>{footer}</View>
            </View>
          </ScrollView>
        </View>
      </View>
    );
  }

  const mobileHeader = (
    <Pressable
      style={[s.backBtn, { paddingTop: Platform.OS === "web" ? 8 : Math.max(insets.top, vs(48)) }]}
      onPress={handleBack}
      hitSlop={12}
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

function BrandPanel() {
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
            { icon: "shield" as const,       label: "본인인증",   desc: "다날을 통해 안전하게 인증합니다" },
            { icon: "lock" as const,          label: "안전한 인증", desc: "본인 명의 휴대폰으로만 인증 가능합니다" },
            { icon: "check-circle" as const,  label: "인증 완료",  desc: "인증 후 바로 서비스를 이용하실 수 있습니다" },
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

const s = StyleSheet.create({
  backBtn:      { paddingHorizontal: hs(4), paddingBottom: vs(8), alignSelf: "flex-start" },
  title:        { fontSize: ms(24), fontWeight: "700", color: C.text, lineHeight: ms(34), marginBottom: vs(20) },
  certCard:     { backgroundColor: "#F9FAFB", borderRadius: hs(16), padding: hs(24), alignItems: "center", marginVertical: vs(8) },
  certIconWrap: { width: ms(64), height: ms(64), borderRadius: ms(32), backgroundColor: "#ECFDF5", alignItems: "center", justifyContent: "center", marginBottom: vs(16) },
  certTitle:    { fontSize: ms(18), fontWeight: "700", color: C.text, marginBottom: vs(8) },
  certDesc:     { fontSize: ms(13), color: C.textSecondary, textAlign: "center", lineHeight: ms(20), marginBottom: vs(16) },
  certInfoBox:  { flexDirection: "row", alignItems: "flex-start", gap: hs(8), backgroundColor: "#F3F4F6", borderRadius: hs(10), padding: hs(12), width: "100%" },
  certInfoText: { flex: 1, fontSize: ms(12), color: "#6B7280", lineHeight: ms(18) },
  certSuccessBox:  { flexDirection: "row", alignItems: "center", gap: hs(8), backgroundColor: "#ECFDF5", borderRadius: hs(10), padding: hs(12), width: "100%" },
  certSuccessText: { flex: 1, fontSize: ms(13), color: "#2DB25E", fontWeight: "600" },
  errorBanner:  { flexDirection: "row", alignItems: "center", gap: hs(6), backgroundColor: "#FFF5F5", borderWidth: 1, borderColor: "#FFCDD2", borderRadius: hs(8), paddingHorizontal: hs(12), paddingVertical: vs(10), marginBottom: vs(10) },
  errorBannerText: { flex: 1, fontSize: ms(13), color: "#E53935", lineHeight: ms(18) },
  confirmBtn:         { height: vs(56), backgroundColor: C.primary, borderRadius: hs(12), alignItems: "center", justifyContent: "center" },
  confirmBtnDisabled: { backgroundColor: "#DDDDDD" },
  confirmBtnText:     { fontSize: ms(16), fontWeight: "700", color: "#FFFFFF" },
  btnInner:     { flexDirection: "row", alignItems: "center" },
});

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
