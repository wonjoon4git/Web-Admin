import React, { useEffect, useState } from "react";
import {
  ActivityIndicator,
  Image,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { router } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useAuth } from "@/contexts/AuthContext";
import { hs, vs, ms, useResponsive } from "@/utils/responsive";
import { getApiBaseUrl } from "@/utils/api";
import { DesktopShell } from "@/components/DesktopShell";

const PRIMARY = "#2DB25E";
const TEXT_MAIN = "#111111";
const TEXT_SUB = "#888888";
const BORDER = "#E0E2E6";
const ERROR = "#E53935";

const ICON_CAL = require("../assets/images/my-icon-calendar.png");

const CURRENT_YEAR = new Date().getFullYear();
const YEARS = Array.from({ length: CURRENT_YEAR - 1969 }, (_, i) => CURRENT_YEAR - i);

export default function ExpertProfileScreen() {
  const insets = useSafeAreaInsets();
  const { token } = useAuth();
  const { isDesktop } = useResponsive();
  const BASE_URL = getApiBaseUrl();

  const [loadingProfile, setLoadingProfile] = useState(true);
  const [careerStartYear, setCareerStartYear] = useState<number | null>(null);
  const [bio, setBio] = useState("");
  const [yearPickerVisible, setYearPickerVisible] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState("");

  /* 기존 프로필 데이터 로딩 */
  useEffect(() => {
    if (!token) { setLoadingProfile(false); return; }
    void (async () => {
      try {
        const res = await fetch(`${BASE_URL}/expert/me`, {
          headers: { Authorization: `Bearer ${token}` },
        });
        if (res.ok) {
          const d = await res.json() as { careerStartYear?: number | null; bio?: string | null };
          if (d.careerStartYear) setCareerStartYear(d.careerStartYear);
          if (d.bio) setBio(d.bio);
        }
      } catch {
        // ignore — 빈 상태로 진행
      } finally {
        setLoadingProfile(false);
      }
    })();
  }, [token]);

  const careerYears = careerStartYear ? CURRENT_YEAR - careerStartYear : null;

  const goBack = () => {
    if (router.canGoBack()) router.back();
    else router.replace("/(tabs)/my");
  };

  const handleSubmit = async () => {
    setErrorMsg("");
    if (!careerStartYear) {
      setErrorMsg("경력 시작 연도를 선택해주세요.");
      return;
    }
    if (!bio.trim()) {
      setErrorMsg("전문가 소개를 입력해주세요.");
      return;
    }
    setSubmitting(true);
    try {
      const res = await fetch(`${BASE_URL}/expert/profile`, {
        method: "PATCH",
        headers: {
          Authorization: `Bearer ${token}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ careerStartYear, bio: bio.trim() }),
      });
      if (!res.ok) {
        const err = await res.json().catch(() => ({})) as { error?: string };
        setErrorMsg(err.error || "등록에 실패했습니다.");
        return;
      }
      goBack();
    } catch {
      setErrorMsg("네트워크 오류가 발생했습니다.");
    } finally {
      setSubmitting(false);
    }
  };

  /* ── 공통 콘텐츠 JSX ──────────────────────────── */
  const formContent = (
    <>
      <Text style={styles.label}>경력 시작 연도</Text>
      <Pressable style={styles.yearInput} onPress={() => setYearPickerVisible(true)}>
        <Image source={ICON_CAL} style={styles.calIcon} resizeMode="contain" />
        <Text style={[styles.yearText, !careerStartYear && styles.placeholder]}>
          {careerStartYear ? `${careerStartYear}년 (경력 ${careerYears}년)` : "연도 선택"}
        </Text>
      </Pressable>
      <Text style={styles.hint}>자동으로 경력이 계산됩니다</Text>
      <Text style={[styles.label, { marginTop: 28 }]}>전문가 소개</Text>
      <TextInput
        style={styles.bioInput}
        placeholder={"경력, 작업 가능 범위, 강점을 자유롭게 작성해주세요\n(예: 가죽 수선 10년 경력, 명품 복원 전문 등)"}
        placeholderTextColor="#C0C2C6"
        value={bio}
        onChangeText={setBio}
        multiline
        maxLength={500}
        textAlignVertical="top"
      />
    </>
  );

  const modalYear = (
    <Modal visible={yearPickerVisible} transparent animationType="slide" onRequestClose={() => setYearPickerVisible(false)}>
      <Pressable style={styles.modalOverlay} onPress={() => setYearPickerVisible(false)}>
        <View style={styles.pickerSheet}>
          <View style={styles.pickerHeader}>
            <Text style={styles.pickerTitle}>경력 시작 연도 선택</Text>
            <Pressable onPress={() => setYearPickerVisible(false)} hitSlop={12}>
              <Text style={styles.pickerClose}>✕</Text>
            </Pressable>
          </View>
          <ScrollView showsVerticalScrollIndicator={false} style={{ maxHeight: 320 }}>
            {YEARS.map((y) => (
              <Pressable
                key={y}
                style={[styles.yearRow, careerStartYear === y && styles.yearRowSelected]}
                onPress={() => { setCareerStartYear(y); setYearPickerVisible(false); }}
              >
                <Text style={[styles.yearRowText, careerStartYear === y && styles.yearRowTextSelected]}>{y}년</Text>
              </Pressable>
            ))}
          </ScrollView>
        </View>
      </Pressable>
    </Modal>
  );

  /* ── 데스크탑 ────────────────────────────────── */
  if (isDesktop) {
    return (
      <DesktopShell maxWidth={640}>
        {loadingProfile ? (
          <View style={[styles.container, { alignItems: "center", justifyContent: "center", minHeight: 200 }]}>
            <ActivityIndicator color={PRIMARY} size="large" />
          </View>
        ) : (
          <View style={dStyles.formCard}>
            <View style={dStyles.pageHeader}>
              <Pressable onPress={goBack} style={dStyles.backBtn}>
                <Text style={dStyles.backTxt}>← 돌아가기</Text>
              </Pressable>
              <Text style={dStyles.pageTitle}>전문가 정보</Text>
            </View>
            <Text style={[styles.pageTitle, { marginBottom: 24 }]}>전문가 정보를 입력해주세요</Text>
            {formContent}
            {!!errorMsg && <Text style={[styles.errorText, { marginTop: 16 }]}>{errorMsg}</Text>}
            <Pressable style={[styles.submitBtn, { marginTop: 24 }, submitting && { opacity: 0.6 }]} onPress={handleSubmit} disabled={submitting}>
              {submitting ? <ActivityIndicator color="#fff" /> : <Text style={styles.submitText}>저장하기</Text>}
            </Pressable>
          </View>
        )}
        {modalYear}
      </DesktopShell>
    );
  }

  /* ── 모바일 ────────────────────────────────── */
  if (loadingProfile) {
    return (
      <View style={[styles.container, { paddingTop: insets.top, alignItems: "center", justifyContent: "center" }]}>
        <ActivityIndicator color={PRIMARY} size="large" />
      </View>
    );
  }

  return (
    <View style={[styles.container, { paddingTop: insets.top }]}>
      <View style={styles.header}>
        <View style={styles.headerSide} />
        <Text style={styles.headerTitle}>전문가 정보</Text>
        <Pressable style={styles.headerSide} hitSlop={12} onPress={goBack}>
          <Text style={styles.closeText}>✕</Text>
        </Pressable>
      </View>

      <ScrollView
        style={styles.scroll}
        showsVerticalScrollIndicator={false}
        contentContainerStyle={{ paddingHorizontal: 20, paddingTop: 8, paddingBottom: 24 }}
        keyboardShouldPersistTaps="handled"
      >
        <Text style={styles.pageTitle}>전문가 정보를 입력해주세요</Text>
        {formContent}
      </ScrollView>

      <View style={[styles.footer, { paddingBottom: Math.max(insets.bottom, 16) }]}>
        {!!errorMsg && <Text style={styles.errorText}>{errorMsg}</Text>}
        <Pressable style={[styles.submitBtn, submitting && { opacity: 0.6 }]} onPress={handleSubmit} disabled={submitting}>
          {submitting ? <ActivityIndicator color="#fff" /> : <Text style={styles.submitText}>저장하기</Text>}
        </Pressable>
      </View>

      {modalYear}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: "#fff" },

  header: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: hs(16),
    paddingVertical: vs(14),
  },
  headerSide: { width: hs(32), alignItems: "flex-end" },
  headerTitle: { fontSize: ms(16), fontWeight: "600", color: TEXT_MAIN },
  closeText: { fontSize: ms(18), color: "#555" },

  scroll: { flex: 1 },

  pageTitle: {
    fontSize: ms(20),
    fontWeight: "700",
    color: TEXT_MAIN,
    marginBottom: vs(28),
    marginTop: vs(4),
  },
  label: {
    fontSize: ms(15),
    fontWeight: "700",
    color: TEXT_MAIN,
    marginBottom: vs(10),
  },
  yearInput: {
    flexDirection: "row",
    alignItems: "center",
    borderWidth: 1,
    borderColor: BORDER,
    borderRadius: hs(12),
    paddingHorizontal: hs(14),
    paddingVertical: vs(14),
    gap: hs(10),
    backgroundColor: "#fff",
  },
  calIcon: { width: hs(22), height: hs(22) },
  yearText: { fontSize: ms(15), color: TEXT_MAIN, flex: 1 },
  placeholder: { color: "#C0C2C6" },
  hint: { fontSize: ms(13), color: TEXT_SUB, marginTop: vs(8) },

  bioInput: {
    borderWidth: 1,
    borderColor: BORDER,
    borderRadius: hs(12),
    padding: hs(14),
    fontSize: ms(14),
    color: TEXT_MAIN,
    lineHeight: ms(22),
    minHeight: vs(140),
    outlineStyle: "none" as any,
  },

  footer: {
    paddingHorizontal: hs(20),
    paddingTop: vs(12),
    backgroundColor: "#fff",
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: "#EBEBEB",
  },
  errorText: {
    fontSize: ms(13),
    color: ERROR,
    marginBottom: vs(8),
    textAlign: "center",
  },
  submitBtn: {
    backgroundColor: PRIMARY,
    borderRadius: hs(14),
    paddingVertical: vs(16),
    alignItems: "center",
  },
  submitText: { fontSize: ms(16), fontWeight: "700", color: "#fff" },

  modalOverlay: {
    flex: 1,
    backgroundColor: "rgba(0,0,0,0.35)",
    justifyContent: "flex-end",
  },
  pickerSheet: {
    backgroundColor: "#fff",
    borderTopLeftRadius: hs(20),
    borderTopRightRadius: hs(20),
    paddingHorizontal: hs(20),
    paddingTop: vs(16),
    paddingBottom: vs(32),
  },
  pickerHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: vs(16),
  },
  pickerTitle: { fontSize: ms(16), fontWeight: "700", color: TEXT_MAIN },
  pickerClose: { fontSize: ms(18), color: "#555" },
  yearRow: {
    paddingVertical: vs(14),
    paddingHorizontal: hs(4),
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: "#EBEBEB",
  },
  yearRowSelected: { backgroundColor: "#E8F7EE" },
  yearRowText: { fontSize: ms(16), color: TEXT_MAIN },
  yearRowTextSelected: { color: PRIMARY, fontWeight: "700" },
});

const dStyles = StyleSheet.create({
  formCard: {
    backgroundColor: "#fff",
    borderRadius: 20,
    borderWidth: 1,
    borderColor: "#E0E2E6",
    padding: 32,
  },
  pageHeader: { flexDirection: "row", alignItems: "center", gap: 16, marginBottom: 28 },
  backBtn: {},
  backTxt: { fontSize: 14, color: PRIMARY, fontWeight: "600" },
  pageTitle: { fontSize: 22, fontWeight: "800", color: TEXT_MAIN },
});
