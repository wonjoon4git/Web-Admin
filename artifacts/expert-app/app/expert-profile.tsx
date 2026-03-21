import React, { useState } from "react";
import {
  ActivityIndicator,
  Alert,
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

const PRIMARY = "#2DB25E";
const TEXT_MAIN = "#111111";
const TEXT_SUB = "#888888";
const BORDER = "#E0E2E6";

const ICON_CAL = require("../assets/images/my-icon-calendar.png");
const ICON_CHEVRON_LEFT = require("../assets/images/expert-icon-chevron-left.png");
const ICON_X = require("../assets/images/expert-icon-chevron-left.png"); // placeholder, using text X

const CURRENT_YEAR = new Date().getFullYear();
const YEARS = Array.from({ length: CURRENT_YEAR - 1969 }, (_, i) => CURRENT_YEAR - i);

export default function ExpertProfileScreen() {
  const insets = useSafeAreaInsets();
  const { token } = useAuth();
  const BASE_URL = `https://${process.env.EXPO_PUBLIC_DOMAIN}/api/app`;

  const [careerStartYear, setCareerStartYear] = useState<number | null>(null);
  const [bio, setBio] = useState("");
  const [yearPickerVisible, setYearPickerVisible] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  const careerYears = careerStartYear ? CURRENT_YEAR - careerStartYear : null;

  const handleSubmit = async () => {
    if (!careerStartYear) {
      Alert.alert("알림", "경력 시작 연도를 선택해주세요.");
      return;
    }
    if (!bio.trim()) {
      Alert.alert("알림", "전문가 소개를 입력해주세요.");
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
        throw new Error(err.error || "등록에 실패했습니다.");
      }
      Alert.alert("완료", "전문가 정보가 등록되었습니다.", [
        {
          text: "확인",
          onPress: () => {
            if (router.canGoBack()) router.back();
            else router.replace("/(tabs)/my");
          },
        },
      ]);
    } catch (e: any) {
      Alert.alert("오류", e.message || "등록에 실패했습니다.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <View style={[styles.container, { paddingTop: insets.top }]}>
      {/* HEADER — in-progress와 동일한 구조, 백버튼 자리에 spacer, X 버튼 */}
      <View style={styles.header}>
        <View style={styles.headerSide} />
        <Text style={styles.headerTitle}>전문가 정보</Text>
        <Pressable
          style={styles.headerSide}
          hitSlop={12}
          onPress={() => {
            if (router.canGoBack()) router.back();
            else router.replace("/(tabs)/my");
          }}
        >
          <Text style={styles.closeText}>✕</Text>
        </Pressable>
      </View>

      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={[styles.scroll, { paddingBottom: insets.bottom + 100 }]}
        keyboardShouldPersistTaps="handled"
      >
        <Text style={styles.pageTitle}>전문가 정보를 입력해주세요</Text>

        {/* 경력 시작 연도 */}
        <Text style={styles.label}>경력 시작 연도</Text>
        <Pressable style={styles.yearInput} onPress={() => setYearPickerVisible(true)}>
          <Image source={ICON_CAL} style={styles.calIcon} resizeMode="contain" />
          <Text style={[styles.yearText, !careerStartYear && styles.placeholder]}>
            {careerStartYear
              ? `${careerStartYear}년 (경력 ${careerYears}년)`
              : "연도 선택"}
          </Text>
        </Pressable>
        <Text style={styles.hint}>자동으로 경력이 계산됩니다</Text>

        {/* 전문가 소개 */}
        <Text style={[styles.label, { marginTop: 28 }]}>전문가 소개</Text>
        <TextInput
          style={styles.bioInput}
          placeholder={
            "경력, 작업 가능 범위, 강점을 자유롭게 작성해주세요\n(예: 가죽 수선 10년 경력, 명품 복원 전문 등)"
          }
          placeholderTextColor="#C0C2C6"
          value={bio}
          onChangeText={setBio}
          multiline
          maxLength={500}
          textAlignVertical="top"
        />
      </ScrollView>

      {/* BOTTOM BUTTON */}
      <View style={[styles.footer, { paddingBottom: insets.bottom + 12 }]}>
        <Pressable
          style={[styles.submitBtn, submitting && { opacity: 0.6 }]}
          onPress={handleSubmit}
          disabled={submitting}
        >
          {submitting ? (
            <ActivityIndicator color="#fff" />
          ) : (
            <Text style={styles.submitText}>등록하기</Text>
          )}
        </Pressable>
      </View>

      {/* 연도 선택 모달 */}
      <Modal
        visible={yearPickerVisible}
        transparent
        animationType="slide"
        onRequestClose={() => setYearPickerVisible(false)}
      >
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
                  style={[
                    styles.yearRow,
                    careerStartYear === y && styles.yearRowSelected,
                  ]}
                  onPress={() => {
                    setCareerStartYear(y);
                    setYearPickerVisible(false);
                  }}
                >
                  <Text
                    style={[
                      styles.yearRowText,
                      careerStartYear === y && styles.yearRowTextSelected,
                    ]}
                  >
                    {y}년
                  </Text>
                </Pressable>
              ))}
            </ScrollView>
          </View>
        </Pressable>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: "#fff" },

  /* 헤더 — in-progress와 동일 */
  header: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 16,
    paddingVertical: 14,
  },
  headerSide: { width: 32, alignItems: "flex-end" },
  headerTitle: { fontSize: 16, fontWeight: "600", color: TEXT_MAIN },
  closeText: { fontSize: 18, color: "#555" },

  scroll: { paddingHorizontal: 20, paddingTop: 8 },

  pageTitle: {
    fontSize: 20,
    fontWeight: "700",
    color: TEXT_MAIN,
    marginBottom: 28,
    marginTop: 4,
  },

  label: {
    fontSize: 15,
    fontWeight: "700",
    color: TEXT_MAIN,
    marginBottom: 10,
  },

  yearInput: {
    flexDirection: "row",
    alignItems: "center",
    borderWidth: 1,
    borderColor: BORDER,
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: 14,
    gap: 10,
    backgroundColor: "#fff",
  },
  calIcon: { width: 22, height: 22 },
  yearText: { fontSize: 15, color: TEXT_MAIN, flex: 1 },
  placeholder: { color: "#C0C2C6" },
  hint: { fontSize: 13, color: TEXT_SUB, marginTop: 8 },

  bioInput: {
    borderWidth: 1,
    borderColor: BORDER,
    borderRadius: 12,
    padding: 14,
    fontSize: 14,
    color: TEXT_MAIN,
    lineHeight: 22,
    minHeight: 140,
    outlineStyle: "none" as any,
  },

  footer: {
    position: "absolute",
    bottom: 0,
    left: 0,
    right: 0,
    paddingHorizontal: 20,
    paddingTop: 12,
    backgroundColor: "#fff",
  },
  submitBtn: {
    backgroundColor: PRIMARY,
    borderRadius: 14,
    paddingVertical: 16,
    alignItems: "center",
  },
  submitText: { fontSize: 16, fontWeight: "700", color: "#fff" },

  /* 연도 모달 */
  modalOverlay: {
    flex: 1,
    backgroundColor: "rgba(0,0,0,0.35)",
    justifyContent: "flex-end",
  },
  pickerSheet: {
    backgroundColor: "#fff",
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    paddingHorizontal: 20,
    paddingTop: 16,
    paddingBottom: 32,
  },
  pickerHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: 16,
  },
  pickerTitle: { fontSize: 16, fontWeight: "700", color: TEXT_MAIN },
  pickerClose: { fontSize: 18, color: "#555" },
  yearRow: {
    paddingVertical: 14,
    paddingHorizontal: 4,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: "#EBEBEB",
  },
  yearRowSelected: { backgroundColor: "#E8F7EE" },
  yearRowText: { fontSize: 16, color: TEXT_MAIN },
  yearRowTextSelected: { color: PRIMARY, fontWeight: "700" },
});
