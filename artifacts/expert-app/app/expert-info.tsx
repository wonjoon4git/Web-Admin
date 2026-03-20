import React, { useState, useEffect } from "react";
import {
  View, Text, StyleSheet, ScrollView, Pressable,
  TextInput, ActivityIndicator, Alert, Platform, KeyboardAvoidingView,
} from "react-native";
import { Feather } from "@expo/vector-icons";
import { router } from "expo-router";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import Colors from "@/constants/colors";
import { authFetch } from "@/lib/api";

const GREEN = Colors.light.primary;

interface ExpertProfile {
  id: number;
  name: string;
  email: string;
  phone: string | null;
  careerStartYear: number | null;
  bio: string | null;
  specialties: string[];
  shop: { id: number; name: string; address: string } | null;
}

export default function ExpertInfoScreen() {
  const insets = useSafeAreaInsets();
  const webTopInset = Platform.OS === "web" ? 0 : 0;
  const qc = useQueryClient();
  const [careerStartYear, setCareerStartYear] = useState("");
  const [bio, setBio] = useState("");

  const { data: profile, isLoading } = useQuery<ExpertProfile>({
    queryKey: ["expertProfile"],
    queryFn: () => authFetch("/api/app/expert/me"),
  });

  useEffect(() => {
    if (profile) {
      setCareerStartYear(profile.careerStartYear ? String(profile.careerStartYear) : "");
      setBio(profile.bio ?? "");
    }
  }, [profile]);

  const mutation = useMutation({
    mutationFn: () =>
      authFetch("/api/app/expert/profile", {
        method: "PATCH",
        body: JSON.stringify({
          careerStartYear: careerStartYear ? Number(careerStartYear) : null,
          bio: bio.trim() || null,
        }),
      }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["expertProfile"] });
      Alert.alert("저장 완료", "전문가 정보가 업데이트되었습니다.", [{ text: "확인", onPress: () => router.back() }]);
    },
    onError: () => Alert.alert("오류", "저장에 실패했습니다. 다시 시도해주세요."),
  });

  if (isLoading) {
    return <View style={{ flex: 1, alignItems: "center", justifyContent: "center" }}><ActivityIndicator color={GREEN} /></View>;
  }

  return (
    <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === "ios" ? "padding" : undefined}>
      <View style={[styles.topBar, { paddingTop: insets.top + webTopInset }]}>
        <Pressable style={styles.backBtn} onPress={() => router.back()}>
          <Feather name="arrow-left" size={22} color={Colors.light.text} />
        </Pressable>
        <Text style={styles.topTitle}>전문가 정보</Text>
        <View style={{ width: 32 }} />
      </View>

      <ScrollView contentContainerStyle={{ padding: 20, paddingBottom: 100 }}>
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>기본 정보</Text>
          <View style={styles.infoRow}>
            <Text style={styles.infoLabel}>이름</Text>
            <Text style={styles.infoValue}>{profile?.name ?? "-"}</Text>
          </View>
          <View style={styles.infoRow}>
            <Text style={styles.infoLabel}>이메일</Text>
            <Text style={styles.infoValue}>{profile?.email ?? "-"}</Text>
          </View>
          {profile?.phone && (
            <View style={styles.infoRow}>
              <Text style={styles.infoLabel}>연락처</Text>
              <Text style={styles.infoValue}>{profile.phone}</Text>
            </View>
          )}
          {profile?.shop && (
            <View style={styles.infoRow}>
              <Text style={styles.infoLabel}>수선집</Text>
              <Text style={styles.infoValue}>{profile.shop.name}</Text>
            </View>
          )}
        </View>

        {profile?.specialties && profile.specialties.length > 0 && (
          <View style={styles.section}>
            <Text style={styles.sectionTitle}>전문 분야</Text>
            <View style={styles.chipRow}>
              {profile.specialties.map(s => (
                <View key={s} style={styles.chip}>
                  <Text style={styles.chipText}>{s}</Text>
                </View>
              ))}
            </View>
          </View>
        )}

        <View style={styles.section}>
          <Text style={styles.sectionTitle}>경력 정보</Text>
          <Text style={styles.fieldLabel}>수선 시작 연도</Text>
          <TextInput
            style={styles.input}
            value={careerStartYear}
            onChangeText={setCareerStartYear}
            placeholder="예: 2010"
            placeholderTextColor={Colors.light.textSecondary}
            keyboardType="numeric"
            maxLength={4}
          />
          {careerStartYear && Number(careerStartYear) > 0 && (
            <Text style={styles.careerHint}>경력 {new Date().getFullYear() - Number(careerStartYear)}년</Text>
          )}
        </View>

        <View style={styles.section}>
          <Text style={styles.sectionTitle}>소개글</Text>
          <TextInput
            style={[styles.input, styles.textArea]}
            value={bio}
            onChangeText={setBio}
            placeholder="자신을 소개해주세요. 고객에게 표시됩니다."
            placeholderTextColor={Colors.light.textSecondary}
            multiline
            numberOfLines={5}
            textAlignVertical="top"
          />
          <Text style={styles.charCount}>{bio.length}/300자</Text>
        </View>

        <Pressable
          style={[styles.saveBtn, mutation.isPending && styles.saveBtnDisabled]}
          onPress={() => mutation.mutate()}
          disabled={mutation.isPending}
        >
          {mutation.isPending ? <ActivityIndicator size="small" color="#fff" /> : <Text style={styles.saveBtnText}>저장</Text>}
        </Pressable>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  topBar: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", paddingHorizontal: 16, paddingVertical: 12, borderBottomWidth: 1, borderBottomColor: "#F3F4F6", backgroundColor: "#fff" },
  backBtn: { width: 32, height: 32, alignItems: "center", justifyContent: "center" },
  topTitle: { fontSize: 17, fontFamily: "Inter_700Bold", color: Colors.light.text },
  section: { marginBottom: 24 },
  sectionTitle: { fontSize: 14, fontFamily: "Inter_700Bold", color: Colors.light.text, marginBottom: 12 },
  infoRow: { flexDirection: "row", justifyContent: "space-between", paddingVertical: 10, borderBottomWidth: 1, borderBottomColor: "#F3F4F6" },
  infoLabel: { fontSize: 14, color: Colors.light.textSecondary, fontFamily: "Inter_400Regular" },
  infoValue: { fontSize: 14, color: Colors.light.text, fontFamily: "Inter_500Medium" },
  chipRow: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  chip: { backgroundColor: GREEN + "15", paddingHorizontal: 12, paddingVertical: 6, borderRadius: 20 },
  chipText: { fontSize: 13, color: GREEN, fontFamily: "Inter_500Medium" },
  fieldLabel: { fontSize: 13, color: Colors.light.textSecondary, fontFamily: "Inter_400Regular", marginBottom: 6 },
  input: { borderWidth: 1, borderColor: "#E5E7EB", borderRadius: 10, padding: 12, fontSize: 15, fontFamily: "Inter_400Regular", color: Colors.light.text, backgroundColor: "#fff" },
  textArea: { minHeight: 120 },
  charCount: { fontSize: 12, color: Colors.light.textSecondary, textAlign: "right", marginTop: 4, fontFamily: "Inter_400Regular" },
  careerHint: { fontSize: 13, color: GREEN, fontFamily: "Inter_500Medium", marginTop: 6 },
  saveBtn: { backgroundColor: GREEN, borderRadius: 12, paddingVertical: 16, alignItems: "center", marginTop: 8 },
  saveBtnDisabled: { opacity: 0.6 },
  saveBtnText: { fontSize: 16, fontFamily: "Inter_700Bold", color: "#fff" },
});
