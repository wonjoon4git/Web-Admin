import { useState } from "react";
import { View, Text, Pressable, StyleSheet, ScrollView, Platform, ActivityIndicator, Alert } from "react-native";
import { router } from "expo-router";
import * as WebBrowser from "expo-web-browser";
import { Feather } from "@expo/vector-icons";
import { useAuth } from "@/contexts/AuthContext";
import Colors from "@/constants/colors";

const C = Colors.light;
const PRIVACY_URL = "https://suseonzip.com/privacy";

export default function PrivacyConsentScreen() {
  const [agreed, setAgreed] = useState(false);
  const [loading, setLoading] = useState(false);
  const { confirmKakaoConsent, logout } = useAuth();

  const openPrivacy = async () => {
    if (Platform.OS === "web") {
      window.open(PRIVACY_URL, "_blank");
    } else {
      await WebBrowser.openBrowserAsync(PRIVACY_URL);
    }
  };

  const handleAgree = async () => {
    if (!agreed) return;
    setLoading(true);
    try {
      await confirmKakaoConsent();
      router.replace("/(tabs)");
    } catch {
      Alert.alert("오류", "계정 생성에 실패했습니다. 다시 로그인해주세요.");
      router.replace("/login");
    } finally {
      setLoading(false);
    }
  };

  const handleDecline = async () => {
    await logout();
    router.replace("/login");
  };

  return (
    <View style={styles.container}>
      <ScrollView contentContainerStyle={styles.scroll} showsVerticalScrollIndicator={false}>
        <Text style={styles.title}>서비스 이용 동의</Text>
        <Text style={styles.subtitle}>수선집 서비스를 이용하시려면{"\n"}아래 항목에 동의해주세요.</Text>

        <View style={styles.card}>
          <Pressable style={styles.row} onPress={() => setAgreed(!agreed)}>
            <View style={[styles.checkbox, agreed && styles.checkboxChecked]}>
              {agreed && <Feather name="check" size={14} color="#fff" />}
            </View>
            <View style={styles.rowTextWrap}>
              <Text style={styles.rowLabel}>
                <Text style={styles.required}>[필수] </Text>
                개인정보 처리방침 동의
              </Text>
              <Pressable onPress={openPrivacy} hitSlop={8}>
                <Text style={styles.link}>내용 보기</Text>
              </Pressable>
            </View>
          </Pressable>
        </View>

        <Text style={styles.notice}>
          수선집은 서비스 제공을 위해 최소한의 개인정보만 수집하며,
          수집된 정보는 서비스 운영 이외의 목적으로 사용하지 않습니다.
        </Text>
      </ScrollView>

      <View style={styles.footer}>
        <Pressable
          style={[styles.agreeBtn, (!agreed || loading) && styles.agreeBtnDisabled]}
          onPress={handleAgree}
          disabled={!agreed || loading}
        >
          {loading
            ? <ActivityIndicator size="small" color="#fff" />
            : <Text style={[styles.agreeBtnText, !agreed && styles.agreeBtnTextDisabled]}>동의하고 시작하기</Text>}
        </Pressable>
        <Pressable style={styles.declineBtn} onPress={handleDecline} disabled={loading}>
          <Text style={styles.declineBtnText}>동의하지 않음</Text>
        </Pressable>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: C.background },
  scroll: { padding: 24, paddingTop: 60 },
  title: { fontSize: 26, fontWeight: "700", color: C.text, marginBottom: 8 },
  subtitle: { fontSize: 15, color: C.textSecondary, marginBottom: 32, lineHeight: 22 },
  card: {
    backgroundColor: C.surface,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: C.border,
    paddingHorizontal: 16,
    paddingVertical: 14,
    marginBottom: 20,
  },
  row: { flexDirection: "row", alignItems: "center", gap: 12 },
  checkbox: {
    width: 22,
    height: 22,
    borderRadius: 6,
    borderWidth: 1.5,
    borderColor: C.border,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: C.background,
  },
  checkboxChecked: { backgroundColor: C.primary, borderColor: C.primary },
  rowTextWrap: { flex: 1, flexDirection: "row", alignItems: "center", justifyContent: "space-between" },
  rowLabel: { fontSize: 14, color: C.text },
  required: { color: C.primary, fontWeight: "600" },
  link: { fontSize: 13, color: C.primary, fontWeight: "500" },
  notice: {
    fontSize: 13,
    color: C.textTertiary,
    lineHeight: 20,
  },
  footer: {
    padding: 20,
    paddingBottom: 32,
    gap: 10,
  },
  agreeBtn: {
    backgroundColor: C.primary,
    height: 52,
    borderRadius: 12,
    alignItems: "center",
    justifyContent: "center",
  },
  agreeBtnDisabled: { backgroundColor: C.border },
  agreeBtnText: { fontSize: 16, fontWeight: "700", color: "#fff" },
  agreeBtnTextDisabled: { color: C.textTertiary },
  declineBtn: {
    height: 44,
    alignItems: "center",
    justifyContent: "center",
  },
  declineBtnText: { fontSize: 14, color: C.textSecondary },
});
