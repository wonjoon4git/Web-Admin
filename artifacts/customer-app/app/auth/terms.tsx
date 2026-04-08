import { useState } from "react";
import {
  View, Text, Pressable, StyleSheet, Platform,
  ActivityIndicator, ScrollView,
} from "react-native";
import { router, useLocalSearchParams } from "expo-router";
import * as WebBrowser from "expo-web-browser";
import { Feather } from "@expo/vector-icons";
import { useAuth } from "@/contexts/AuthContext";
import { AuthCard } from "@/components/AuthCard";
import Colors from "@/constants/colors";
import { ms, hs, vs } from "@/lib/scale";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useResponsive } from "@/lib/responsive";

const C = Colors.light;

const TERMS = [
  { key: "age14",          label: "만 14세 이상입니다.",                   required: true,  url: null },
  { key: "service",        label: "서비스 이용약관 동의",                  required: true,  url: "https://suseonzip.com/terms/service" },
  { key: "ecommerce",      label: "전자금융거래 기본약관 동의",            required: true,  url: "https://suseonzip.com/terms/ecommerce" },
  { key: "privacy",        label: "개인정보 수집 및 이용 동의",            required: true,  url: "https://suseonzip.com/privacy" },
  { key: "privacy3rd",     label: "개인정보 제3자 제공 동의",             required: true,  url: "https://suseonzip.com/terms/privacy-third" },
  { key: "smsMarketing",   label: "SMS 이벤트등 마케팅 수신 동의",        required: false, url: null },
  { key: "emailMarketing", label: "이메일 이벤트등 마케팅 수신 동의",     required: false, url: null },
] as const;
type TermKey = typeof TERMS[number]["key"];

export default function TermsScreen() {
  const insets = useSafeAreaInsets();
  const { isDesktop } = useResponsive();
  const { source, name, email, password } = useLocalSearchParams<{
    source?: string; name?: string; email?: string; password?: string;
  }>();
  const { logout } = useAuth();

  const [checked, setChecked] = useState<Record<TermKey, boolean>>({
    age14: false, service: false, ecommerce: false, privacy: false,
    privacy3rd: false, smsMarketing: false, emailMarketing: false,
  });
  const [loading, setLoading] = useState(false);

  const allRequired = TERMS.filter(t => t.required).every(t => checked[t.key]);
  const allChecked  = TERMS.every(t => checked[t.key]);

  const toggleAll = () => {
    const next = !allChecked;
    const update = {} as Record<TermKey, boolean>;
    TERMS.forEach(t => { update[t.key] = next; });
    setChecked(update);
  };

  const openUrl = async (url: string) => {
    if (Platform.OS === "web") { window.open(url, "_blank"); }
    else { await WebBrowser.openBrowserAsync(url); }
  };

  const handleNext = () => {
    if (!allRequired) return;
    router.push({
      pathname: "/auth/phone-verify",
      params: {
        source: source ?? "kakao",
        smsMarketing: checked.smsMarketing ? "1" : "0",
        emailMarketing: checked.emailMarketing ? "1" : "0",
        ...(source === "email" ? { name, email, password } : {}),
      },
    });
  };

  const handleBack = async () => {
    if (source === "email") { router.back(); return; }
    setLoading(true);
    try { await logout(); } finally { setLoading(false); }
    router.replace("/login");
  };

  /* ── Shared content ── */
  const termsContent = (
    <>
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

  const submitBtn = (
    <Pressable
      style={[s.nextBtn, (!allRequired || loading) && s.nextBtnDisabled]}
      onPress={handleNext}
      disabled={!allRequired || loading}
    >
      {loading
        ? <ActivityIndicator size="small" color="#fff" />
        : <Text style={[s.nextBtnText, !allRequired && s.nextBtnTextDisabled]}>다음</Text>
      }
    </Pressable>
  );

  /* ── Desktop layout ── */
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
              <Pressable style={d.backBtn} onPress={handleBack} disabled={loading} hitSlop={12}>
                <Feather name="chevron-left" size={ms(22)} color={C.text} />
              </Pressable>
              <View style={d.cardBadge}>
                <Feather name="file-text" size={12} color="#13A664" />
                <Text style={d.cardBadgeText}>약관 동의</Text>
              </View>
              <Text style={d.formTitle}>약관에 동의해주세요.</Text>
              {termsContent}
              <View style={d.footerWrap}>{submitBtn}</View>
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
      onPress={handleBack}
      disabled={loading}
      hitSlop={12}
    >
      <Feather name="chevron-left" size={ms(24)} color={C.text} />
    </Pressable>
  );

  return (
    <AuthCard header={mobileHeader} footer={submitBtn}>
      <Text style={s.title}>약관에 동의해주세요.</Text>
      {termsContent}
    </AuthCard>
  );
}

/* ── Shared brand panel (same as register.tsx) ── */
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
        <Text style={d.taglineSub}>수선집 서비스를 이용하시려면 약관 동의가 필요합니다.</Text>
        <View style={d.featureList}>
          {[
            { icon: "shield" as const,      label: "개인정보 보호",  desc: "수집된 정보는 서비스 제공 목적으로만 사용됩니다" },
            { icon: "check-circle" as const, label: "필수 약관 동의", desc: "서비스 이용에 필요한 필수 약관을 확인해주세요" },
            { icon: "bell" as const,         label: "마케팅 수신",    desc: "이벤트 및 할인 혜택 정보를 받아보실 수 있습니다" },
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

/* ── Mobile-specific styles ── */
const s = StyleSheet.create({
  backBtn:  { paddingHorizontal: hs(4), paddingBottom: vs(8), alignSelf: "flex-start" },
  title:    { fontSize: ms(26), fontWeight: "700", color: C.text, marginBottom: vs(28), lineHeight: ms(34) },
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
  nextBtn:         { height: vs(56), backgroundColor: C.primary, borderRadius: hs(12), alignItems: "center", justifyContent: "center" },
  nextBtnDisabled: { backgroundColor: "#DDDDDD" },
  nextBtnText:         { fontSize: ms(16), fontWeight: "700", color: "#FFFFFF" },
  nextBtnTextDisabled: { color: "#AAAAAA" },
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
  footerWrap:      { marginTop: 24 },
});
