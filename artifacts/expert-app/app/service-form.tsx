import React, { useState, useEffect } from "react";
import {
  View,
  Text,
  TextInput,
  StyleSheet,
  ScrollView,
  Pressable,
  Alert,
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
} from "react-native";
import { router, useLocalSearchParams } from "expo-router";
import { Feather } from "@expo/vector-icons";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";

import Colors from "@/constants/colors";
import { authFetch } from "@/lib/api";
import { Header } from "@/components/Header";

const C = Colors.light;

const CATEGORIES = [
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
  "기타",
];

interface ServiceForm {
  title: string;
  category: string;
  description: string;
  minPrice: string;
  maxPrice: string;
  durationMinutes: string;
}

interface Service {
  id: number;
  title: string;
  category: string;
  description: string | null;
  minPrice: number | null;
  maxPrice: number | null;
  durationMinutes: number | null;
  isActive: boolean;
}

export default function ServiceFormScreen() {
  const { id } = useLocalSearchParams<{ id?: string }>();
  const isEdit = !!id;
  const qc = useQueryClient();

  const [form, setForm] = useState<ServiceForm>({
    title: "",
    category: "",
    description: "",
    minPrice: "",
    maxPrice: "",
    durationMinutes: "",
  });

  const { data: existing, isLoading } = useQuery<Service>({
    queryKey: ["expertService", id],
    queryFn: () => authFetch(`/api/app/expert/services/${id}`),
    enabled: isEdit,
  });

  useEffect(() => {
    if (existing) {
      setForm({
        title: existing.title,
        category: existing.category,
        description: existing.description ?? "",
        minPrice: existing.minPrice != null ? String(existing.minPrice) : "",
        maxPrice: existing.maxPrice != null ? String(existing.maxPrice) : "",
        durationMinutes:
          existing.durationMinutes != null
            ? String(existing.durationMinutes)
            : "",
      });
    }
  }, [existing]);

  const setField = (key: keyof ServiceForm, value: string) =>
    setForm((prev) => ({ ...prev, [key]: value }));

  const mutation = useMutation({
    mutationFn: (data: object) =>
      isEdit
        ? authFetch(`/api/app/expert/services/${id}`, {
            method: "PATCH",
            body: JSON.stringify(data),
          })
        : authFetch("/api/app/expert/services", {
            method: "POST",
            body: JSON.stringify(data),
          }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["expertServices"] });
      Alert.alert("저장 완료", isEdit ? "서비스가 수정되었습니다." : "서비스가 등록되었습니다.", [
        { text: "확인", onPress: () => router.back() },
      ]);
    },
    onError: () => Alert.alert("오류", "저장에 실패했습니다."),
  });

  const handleSave = () => {
    if (!form.title.trim()) {
      Alert.alert("입력 오류", "서비스 이름을 입력해주세요.");
      return;
    }
    if (!form.category) {
      Alert.alert("입력 오류", "카테고리를 선택해주세요.");
      return;
    }

    mutation.mutate({
      title: form.title.trim(),
      category: form.category,
      description: form.description.trim() || null,
      minPrice: form.minPrice ? parseInt(form.minPrice) : null,
      maxPrice: form.maxPrice ? parseInt(form.maxPrice) : null,
      durationMinutes: form.durationMinutes ? parseInt(form.durationMinutes) : null,
    });
  };

  if (isLoading) {
    return (
      <View style={styles.container}>
        <Header title={isEdit ? "서비스 수정" : "서비스 추가"} onBack={() => router.back()} />
        <ActivityIndicator style={{ flex: 1 }} color={C.primary} />
      </View>
    );
  }

  return (
    <KeyboardAvoidingView
      style={styles.container}
      behavior={Platform.OS === "ios" ? "padding" : undefined}
    >
      <Header
        title={isEdit ? "서비스 수정" : "서비스 추가"}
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

      <ScrollView contentContainerStyle={{ padding: 16, paddingBottom: 60 }}>
        {/* 카테고리 */}
        <View style={styles.fieldCard}>
          <Text style={styles.fieldLabel}>카테고리 *</Text>
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.categoryRow}
          >
            {CATEGORIES.map((cat) => {
              const selected = form.category === cat;
              return (
                <Pressable
                  key={cat}
                  style={[styles.catChip, selected && styles.catChipSelected]}
                  onPress={() => setField("category", cat)}
                >
                  <Text
                    style={[
                      styles.catChipText,
                      selected && styles.catChipTextSelected,
                    ]}
                  >
                    {cat}
                  </Text>
                </Pressable>
              );
            })}
          </ScrollView>
        </View>

        {/* 서비스 이름 */}
        <View style={styles.fieldCard}>
          <Text style={styles.fieldLabel}>서비스 이름 *</Text>
          <TextInput
            style={styles.input}
            value={form.title}
            onChangeText={(v) => setField("title", v)}
            placeholder="예: 청바지 밑단 수선"
            placeholderTextColor={C.textTertiary}
            maxLength={50}
          />
        </View>

        {/* 서비스 설명 */}
        <View style={styles.fieldCard}>
          <Text style={styles.fieldLabel}>서비스 설명</Text>
          <TextInput
            style={styles.textarea}
            value={form.description}
            onChangeText={(v) => setField("description", v)}
            placeholder="서비스에 대해 자세히 설명해주세요"
            placeholderTextColor={C.textTertiary}
            multiline
            numberOfLines={3}
            maxLength={200}
            textAlignVertical="top"
          />
        </View>

        {/* 가격 */}
        <View style={styles.fieldCard}>
          <Text style={styles.fieldLabel}>가격 범위</Text>
          <View style={styles.priceRow}>
            <View style={styles.priceInputWrap}>
              <TextInput
                style={styles.priceInput}
                value={form.minPrice}
                onChangeText={(v) => setField("minPrice", v.replace(/[^0-9]/g, ""))}
                placeholder="최소"
                placeholderTextColor={C.textTertiary}
                keyboardType="number-pad"
              />
              <Text style={styles.priceUnit}>원</Text>
            </View>
            <Text style={styles.priceTilde}>~</Text>
            <View style={styles.priceInputWrap}>
              <TextInput
                style={styles.priceInput}
                value={form.maxPrice}
                onChangeText={(v) => setField("maxPrice", v.replace(/[^0-9]/g, ""))}
                placeholder="최대"
                placeholderTextColor={C.textTertiary}
                keyboardType="number-pad"
              />
              <Text style={styles.priceUnit}>원</Text>
            </View>
          </View>
        </View>

        {/* 소요 시간 */}
        <View style={styles.fieldCard}>
          <Text style={styles.fieldLabel}>예상 소요 시간</Text>
          <View style={styles.durationRow}>
            <TextInput
              style={styles.durationInput}
              value={form.durationMinutes}
              onChangeText={(v) => setField("durationMinutes", v.replace(/[^0-9]/g, ""))}
              placeholder="0"
              placeholderTextColor={C.textTertiary}
              keyboardType="number-pad"
            />
            <Text style={styles.durationUnit}>분</Text>
          </View>
          {form.durationMinutes ? (
            <Text style={styles.durationHint}>
              ≈{" "}
              {parseInt(form.durationMinutes) >= 60
                ? `${Math.floor(parseInt(form.durationMinutes) / 60)}시간${parseInt(form.durationMinutes) % 60 > 0 ? ` ${parseInt(form.durationMinutes) % 60}분` : ""}`
                : `${form.durationMinutes}분`}
            </Text>
          ) : null}
        </View>

        <Pressable
          style={[styles.submitBtn, mutation.isPending && { opacity: 0.6 }]}
          onPress={handleSave}
          disabled={mutation.isPending}
        >
          {mutation.isPending ? (
            <ActivityIndicator color="#fff" size="small" />
          ) : (
            <Text style={styles.submitBtnText}>
              {isEdit ? "수정하기" : "서비스 등록"}
            </Text>
          )}
        </Pressable>
      </ScrollView>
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

  categoryRow: { gap: 8, paddingBottom: 4 },
  catChip: {
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: C.border,
    backgroundColor: "#fff",
  },
  catChipSelected: { backgroundColor: C.primary, borderColor: C.primary },
  catChipText: {
    fontSize: 13,
    fontFamily: "Inter_500Medium",
    color: C.text,
  },
  catChipTextSelected: { color: "#fff" },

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
    minHeight: 80,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: C.border,
    paddingHorizontal: 14,
    paddingVertical: 10,
    fontSize: 15,
    fontFamily: "Inter_400Regular",
    color: C.text,
    backgroundColor: C.background,
  },

  priceRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  priceInputWrap: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    borderRadius: 10,
    borderWidth: 1,
    borderColor: C.border,
    backgroundColor: C.background,
    paddingHorizontal: 14,
    height: 46,
    gap: 4,
  },
  priceInput: {
    flex: 1,
    fontSize: 15,
    fontFamily: "Inter_400Regular",
    color: C.text,
  },
  priceUnit: {
    fontSize: 14,
    fontFamily: "Inter_400Regular",
    color: C.textSecondary,
  },
  priceTilde: {
    fontSize: 18,
    fontFamily: "Inter_400Regular",
    color: C.textSecondary,
  },

  durationRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  durationInput: {
    width: 100,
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
  durationUnit: {
    fontSize: 14,
    fontFamily: "Inter_400Regular",
    color: C.text,
  },
  durationHint: {
    fontSize: 12,
    fontFamily: "Inter_400Regular",
    color: C.textTertiary,
    marginTop: 6,
  },

  submitBtn: {
    height: 54,
    borderRadius: 14,
    backgroundColor: C.primary,
    alignItems: "center",
    justifyContent: "center",
    marginTop: 8,
  },
  submitBtnText: {
    fontSize: 16,
    fontFamily: "Inter_700Bold",
    color: "#fff",
  },
});
