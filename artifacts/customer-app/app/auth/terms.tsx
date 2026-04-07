import { useState } from "react";
import {
  View, Text, Pressable, StyleSheet, ScrollView, Platform,
  Alert, ActivityIndicator,
} from "react-native";
import { router, useLocalSearchParams } from "expo-router";
import * as WebBrowser from "expo-web-browser";
import { Feather } from "@expo/vector-icons";
import { useAuth } from "@/contexts/AuthContext";
import Colors from "@/constants/colors";
import { ms, hs, vs } from "@/lib/scale";

const C = Colors.light;

const TERMS = [
  { key: "age14",      label: "만 14세 이상입니다.",                    required: true,  url: null },
  { key: "service",    label: "서비스 이용약관 동의",                   required: true,  url: "https://suseonzip.com/terms/service" },
  { key: "ecommerce",  label: "전자금융거래 기본약관 동의",             required: true,  url: "https://suseonzip.com/terms/ecommerce" },
  { key: "privacy",    label: "개인정보 수집 및 이용 동의",             required: true,  url: "https://suseonzip.com/privacy" },
  { key: "privacy3rd", label: "개인정보 제3자 제공 동의",              required: true,  url: "https://suseonzip.com/terms/privacy-third" },
  { key: "smsMarketing", label: "SMS 이벤트등 마케팅 수신 동의",       required: false, url: null },
  { key: "emailMarketing", label: "이메일 이벤트등 마케팅 수신 동의",  required: false, url: null },
] as const;

type TermKey = typeof TERMS[number]["key"];

export default function TermsScreen() {
  const { source, name, email, password } = useLocalSearchParams<{
    source?: string;
    name?: string;
    email?: string;
    password?: string;
  }>();
  const { logout } = useAuth();

  const [checked, setChecked] = useState<Record<TermKey, boolean>>({
    age14: false, service: false, ecommerce: false, privacy: false,
    privacy3rd: false, smsMarketing: false, emailMarketing: false,
  });
  const [loading, setLoading] = useState(false);

  const allRequired = TERMS.filter(t => t.required).every(t => checked[t.key]);
  const allChecked = TERMS.every(t => checked[t.key]);

  const toggleAll = () => {
    const next = !allChecked;
    const update = {} as Record<TermKey, boolean>;
    TERMS.forEach(t => { update[t.key] = next; });
    setChecked(update);
  };

  const toggle = (key: TermKey) => {
    setChecked(prev => ({ ...prev, [key]: !prev[key] }));
  };

  const openUrl = async (url: string) => {
    if (Platform.OS === "web") {
      window.open(url, "_blank");
    } else {
      await WebBrowser.openBrowserAsync(url);
    }
  };

  const handleNext = () => {
    if (!allRequired) return;
    router.push({
      pathname: "/auth/phone-verify",
      params: {
        source: source ?? "kakao",
        ...(source === "email" ? { name, email, password } : {}),
      },
    });
  };

  const handleBack = async () => {
    if (source === "email") {
      router.back();
      return;
    }
    setLoading(true);
    try {
      await logout();
    } finally {
      setLoading(false);
    }
    router.replace("/login");
  };

  return (
    <View style={styles.container}>
      {/* Back button */}
      <Pressable style={styles.backBtn} onPress={handleBack} disabled={loading}>
        <Feather name="chevron-left" size={ms(24)} color={C.text} />
      </Pressable>

      <ScrollView
        style={styles.scroll}
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
      >
        <Text style={styles.title}>약관에 동의해주세요.</Text>

        {/* All-agree row */}
        <Pressable style={styles.allRow} onPress={toggleAll}>
          <Text style={styles.allLabel}>아래 약관에 모두 동의합니다.</Text>
          <Feather
            name="check"
            size={ms(20)}
            color={allChecked ? C.primary : "#CCCCCC"}
          />
        </Pressable>

        {/* Divider */}
        <View style={styles.divider} />

        {/* Individual terms */}
        {TERMS.map(t => (
          <View key={t.key} style={styles.termRow}>
            <Pressable style={styles.termLeft} onPress={() => toggle(t.key)}>
              <Text style={styles.termLabel}>
                {t.label}
                <Text style={t.required ? styles.required : styles.optional}>
                  {t.required ? "(필수)" : "(선택)"}
                </Text>
              </Text>
            </Pressable>
            <View style={styles.termRight}>
              {t.url && (
                <Pressable onPress={() => openUrl(t.url!)} hitSlop={8} style={styles.viewBtn}>
                  <Feather name="chevron-right" size={ms(16)} color="#CCCCCC" />
                </Pressable>
              )}
              <Pressable onPress={() => toggle(t.key)} hitSlop={8}>
                <Feather
                  name="check"
                  size={ms(18)}
                  color={checked[t.key] ? C.primary : "#CCCCCC"}
                />
              </Pressable>
            </View>
          </View>
        ))}
      </ScrollView>

      {/* Footer */}
      <View style={styles.footer}>
        <Pressable
          style={[styles.nextBtn, !allRequired && styles.nextBtnDisabled]}
          onPress={handleNext}
          disabled={!allRequired || loading}
        >
          {loading
            ? <ActivityIndicator size="small" color="#fff" />
            : <Text style={[styles.nextBtnText, !allRequired && styles.nextBtnTextDisabled]}>다음</Text>
          }
        </Pressable>
      </View>
    </View>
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
    fontSize: ms(26),
    fontWeight: "700",
    color: C.text,
    marginBottom: vs(28),
    lineHeight: ms(34),
  },

  allRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    backgroundColor: "#F5F5F5",
    borderRadius: hs(10),
    paddingHorizontal: hs(16),
    paddingVertical: vs(16),
    marginBottom: vs(4),
  },
  allLabel: {
    fontSize: ms(15),
    fontWeight: "700",
    color: C.primary,
  },

  divider: {
    height: 1,
    backgroundColor: "#EEEEEE",
    marginVertical: vs(12),
  },

  termRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingVertical: vs(13),
    borderBottomWidth: 1,
    borderBottomColor: "#F0F0F0",
  },
  termLeft: { flex: 1, paddingRight: hs(8) },
  termLabel: {
    fontSize: ms(14),
    color: C.text,
    lineHeight: ms(20),
  },
  required: {
    color: C.textTertiary,
    fontWeight: "400",
    fontSize: ms(13),
  },
  optional: {
    color: "#AAAAAA",
    fontWeight: "400",
    fontSize: ms(13),
  },
  termRight: {
    flexDirection: "row",
    alignItems: "center",
    gap: hs(4),
  },
  viewBtn: { padding: hs(2) },

  footer: {
    paddingHorizontal: hs(24),
    paddingBottom: vs(40),
    paddingTop: vs(12),
    backgroundColor: "#FFFFFF",
  },
  nextBtn: {
    height: vs(56),
    backgroundColor: C.primary,
    borderRadius: hs(12),
    alignItems: "center",
    justifyContent: "center",
  },
  nextBtnDisabled: { backgroundColor: "#DDDDDD" },
  nextBtnText: { fontSize: ms(16), fontWeight: "700", color: "#FFFFFF" },
  nextBtnTextDisabled: { color: "#AAAAAA" },
});
