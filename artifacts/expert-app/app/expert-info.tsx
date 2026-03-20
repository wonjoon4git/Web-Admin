import React, { useState, useEffect } from "react";
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  Pressable,
  TextInput,
  ActivityIndicator,
  Alert,
  KeyboardAvoidingView,
  Platform,
} from "react-native";
import { Feather } from "@expo/vector-icons";
import { router } from "expo-router";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import Colors from "@/constants/colors";
import { authFetch } from "@/lib/api";
import { Header } from "@/components/Header";

const C = Colors.light;

const SPECIALTY_OPTIONS = [
  "양복",
  "청바지",
  "셔츠",
  "원피스",
  "코트",
  "재킷",
  "니트",
  "스커트",
  "바지",
  "가방",
  "신발",
  "가죽",
];

interface ExpertProfile {
  id: number;
  name: string;
  email: string;
  phone: string | null;
  approvalStatus: string;
  specialties: string[];
  serviceCategories: string[];
  careerStartYear: number | null;
  bio: string | null;
  shop: { id: number; name: string; address: string } | null;
}

function FieldLabel({ label, required }: { label: string; required?: boolean }) {
  return (
    <Text style={styles.fieldLabel}>
      {label}
      {required && <Text style={{ color: C.danger }}> *</Text>}
    </Text>
  );
}

export default function ExpertInfoScreen() {
  const insets = useSafeAreaInsets();
  const qc = useQueryClient();

  const { data: profile, isLoading } = useQuery<ExpertProfile>({
    queryKey: ["expertProfile"],
    queryFn: () => authFetch("/api/app/expert/me"),
  });

  const [bio, setBio] = useState("");
  const [careerStartYear, setCareerStartYear] = useState("");
  const [specialties, setSpecialties] = useState<string[]>([]);

  useEffect(() => {
    if (profile) {
      setBio(profile.bio ?? "");
      setCareerStartYear(profile.careerStartYear ? String(profile.careerStartYear) : "");
      setSpecialties(profile.specialties ?? []);
    }
  }, [profile]);

  const mutation = useMutation({
    mutationFn: (data: {
      bio?: string;
      careerStartYear?: number | null;
      specialties?: string[];
    }) =>
      authFetch("/api/app/expert/me", {
        method: "PATCH",
        body: JSON.stringify(data),
      }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["expertProfile"] });
      Alert.alert("저장 완료", "전문가 정보가 업데이트되었습니다.", [
        { text: "확인", onPress: () => router.back() },
      ]);
    },
    onError: () => Alert.alert("오류", "저장에 실패했습니다."),
  });

  const toggleSpecialty = (s: string) => {
    setSpecialties((prev) =>
      prev.includes(s) ? prev.filter((x) => x !== s) : [...prev, s]
    );
  };

  const handleSave = () => {
    const year = careerStartYear ? parseInt(careerStartYear) : null;
    if (year && (year < 1950 || year > new Date().getFullYear())) {
      Alert.alert("입력 오류", "올바른 연도를 입력해주세요.");
      return;
    }
    mutation.mutate({ bio: bio.trim(), careerStartYear: year, specialties });
  };

  return (
    <KeyboardAvoidingView
      style={styles.container}
      behavior={Platform.OS === "ios" ? "padding" : undefined}
    >
      <Header
        title="전문가 정보"
        onBack={() => router.back()}
        right={
          <Pressable onPress={handleSave} disabled={mutation.isPending}>
            {mutation.isPending ? (
              <ActivityIndicator size="small" color={C.primary} />
            ) : (
              <Text style={styles.saveBtn}>저장</Text>
            )}
          </Pressable>
        }
      />

      {isLoading ? (
        <ActivityIndicator style={{ flex: 1 }} color={C.primary} />
      ) : (
        <ScrollView
          contentContainerStyle={{ padding: 16, paddingBottom: 60 }}
        >
          {/* 프로필 영역 */}
          <View style={styles.profileSection}>
            <View style={styles.avatarCircle}>
              <Text style={styles.avatarText}>
                {(profile?.name ?? "전").charAt(0)}
              </Text>
            </View>
            <View style={styles.profileMeta}>
              <Text style={styles.profileName}>{profile?.name ?? "-"}</Text>
              <Text style={styles.profileEmail}>{profile?.email ?? "-"}</Text>
            </View>
          </View>

          {/* 소개글 */}
          <View style={styles.fieldCard}>
            <FieldLabel label="소개글" />
            <TextInput
              style={styles.textarea}
              value={bio}
              onChangeText={setBio}
              placeholder="자신을 소개해 주세요"
              placeholderTextColor={C.textTertiary}
              multiline
              numberOfLines={4}
              maxLength={300}
            />
            <Text style={styles.charCount}>{bio.length}/300</Text>
          </View>

          {/* 경력 시작 연도 */}
          <View style={styles.fieldCard}>
            <FieldLabel label="경력 시작 연도" />
            <TextInput
              style={styles.input}
              value={careerStartYear}
              onChangeText={setCareerStartYear}
              placeholder="예: 2010"
              placeholderTextColor={C.textTertiary}
              keyboardType="number-pad"
              maxLength={4}
            />
            {careerStartYear ? (
              <Text style={styles.fieldHint}>
                현재 경력 {new Date().getFullYear() - parseInt(careerStartYear)}년
              </Text>
            ) : null}
          </View>

          {/* 전문 분야 */}
          <View style={styles.fieldCard}>
            <FieldLabel label="전문 분야" />
            <Text style={styles.fieldHint}>관련된 항목을 모두 선택해주세요</Text>
            <View style={styles.chipGrid}>
              {SPECIALTY_OPTIONS.map((s) => {
                const selected = specialties.includes(s);
                return (
                  <Pressable
                    key={s}
                    style={[styles.chip, selected && styles.chipSelected]}
                    onPress={() => toggleSpecialty(s)}
                  >
                    <Text
                      style={[
                        styles.chipText,
                        selected && styles.chipTextSelected,
                      ]}
                    >
                      {s}
                    </Text>
                  </Pressable>
                );
              })}
            </View>
          </View>
        </ScrollView>
      )}
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: C.background },
  saveBtn: {
    fontSize: 15,
    fontFamily: "Inter_600SemiBold",
    color: C.primary,
  },

  profileSection: {
    flexDirection: "row",
    alignItems: "center",
    gap: 14,
    backgroundColor: "#fff",
    borderRadius: 14,
    borderWidth: 1,
    borderColor: C.border,
    padding: 16,
    marginBottom: 12,
  },
  avatarCircle: {
    width: 60,
    height: 60,
    borderRadius: 30,
    backgroundColor: C.primaryBg,
    alignItems: "center",
    justifyContent: "center",
  },
  avatarText: {
    fontSize: 24,
    fontFamily: "Inter_700Bold",
    color: C.primary,
  },
  profileMeta: { flex: 1 },
  profileName: {
    fontSize: 17,
    fontFamily: "Inter_700Bold",
    color: C.text,
    marginBottom: 2,
  },
  profileEmail: {
    fontSize: 13,
    fontFamily: "Inter_400Regular",
    color: C.textSecondary,
  },

  fieldCard: {
    backgroundColor: "#fff",
    borderRadius: 14,
    borderWidth: 1,
    borderColor: C.border,
    padding: 16,
    marginBottom: 12,
  },
  fieldLabel: {
    fontSize: 13,
    fontFamily: "Inter_600SemiBold",
    color: C.text,
    marginBottom: 10,
  },
  fieldHint: {
    fontSize: 12,
    fontFamily: "Inter_400Regular",
    color: C.textTertiary,
    marginBottom: 10,
  },
  input: {
    height: 46,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: C.border,
    paddingHorizontal: 14,
    fontSize: 15,
    fontFamily: "Inter_400Regular",
    color: C.text,
    backgroundColor: C.background,
  },
  textarea: {
    minHeight: 100,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: C.border,
    paddingHorizontal: 14,
    paddingVertical: 10,
    fontSize: 15,
    fontFamily: "Inter_400Regular",
    color: C.text,
    backgroundColor: C.background,
    textAlignVertical: "top",
  },
  charCount: {
    fontSize: 12,
    fontFamily: "Inter_400Regular",
    color: C.textTertiary,
    textAlign: "right",
    marginTop: 4,
  },

  chipGrid: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  chip: {
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: C.border,
    backgroundColor: "#fff",
  },
  chipSelected: {
    backgroundColor: C.primary,
    borderColor: C.primary,
  },
  chipText: {
    fontSize: 13,
    fontFamily: "Inter_500Medium",
    color: C.text,
  },
  chipTextSelected: { color: "#fff" },
});
