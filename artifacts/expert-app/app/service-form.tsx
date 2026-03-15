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
  Switch,
  KeyboardAvoidingView,
  Platform,
} from "react-native";
import { Feather } from "@expo/vector-icons";
import { useLocalSearchParams, router } from "expo-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import * as Haptics from "expo-haptics";

import Colors from "@/constants/colors";
import { authFetch } from "@/lib/api";

interface ExpertService {
  id: number;
  category: string;
  title: string;
  description: string | null;
  priceMin: number;
  priceMax: number;
  estimatedDuration: string | null;
  isActive: boolean;
}

export default function ServiceFormScreen() {
  const { serviceId } = useLocalSearchParams<{ serviceId?: string }>();
  const isEdit = !!serviceId;
  const queryClient = useQueryClient();

  const [category, setCategory] = useState("");
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [priceMin, setPriceMin] = useState("");
  const [priceMax, setPriceMax] = useState("");
  const [estimatedDuration, setEstimatedDuration] = useState("");
  const [isActive, setIsActive] = useState(true);

  const { data: existingService, isLoading: loadingExisting } = useQuery({
    queryKey: ["serviceDetail", serviceId],
    queryFn: async () => {
      const res = await authFetch<{ services: ExpertService[] }>("/api/app/expert/services");
      const found = res.services.find((s) => s.id === Number(serviceId));
      if (!found) throw new Error("서비스를 찾을 수 없습니다.");
      return found;
    },
    enabled: isEdit,
    initialData: () => {
      const cached = queryClient.getQueryData<{ services: ExpertService[] }>(["expertServices"]);
      return cached?.services?.find((s) => s.id === Number(serviceId)) ?? undefined;
    },
  });

  useEffect(() => {
    if (existingService) {
      setCategory(existingService.category);
      setTitle(existingService.title);
      setDescription(existingService.description ?? "");
      setPriceMin(String(existingService.priceMin));
      setPriceMax(String(existingService.priceMax));
      setEstimatedDuration(existingService.estimatedDuration ?? "");
      setIsActive(existingService.isActive);
    }
  }, [existingService]);

  const saveMutation = useMutation({
    mutationFn: async () => {
      const minVal = parseInt(priceMin, 10);
      const maxVal = parseInt(priceMax, 10);
      if (!category.trim() || !title.trim()) throw new Error("카테고리와 서비스명은 필수입니다.");
      if (isNaN(minVal) || isNaN(maxVal)) throw new Error("가격을 올바르게 입력해주세요.");
      if (minVal > maxVal) throw new Error("최소 가격이 최대 가격보다 클 수 없습니다.");

      const body = {
        category: category.trim(),
        title: title.trim(),
        description: description.trim() || null,
        priceMin: minVal,
        priceMax: maxVal,
        estimatedDuration: estimatedDuration.trim() || null,
        isActive,
      };

      if (isEdit) {
        return authFetch(`/api/app/expert/services/${serviceId}`, {
          method: "PATCH",
          body: JSON.stringify(body),
        });
      }
      return authFetch("/api/app/expert/services", {
        method: "POST",
        body: JSON.stringify(body),
      });
    },
    onSuccess: () => {
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      queryClient.invalidateQueries({ queryKey: ["expertServices"] });
      router.back();
    },
    onError: (err: Error) => Alert.alert("오류", err.message),
  });

  if (isEdit && loadingExisting) {
    return (
      <View style={styles.loading}>
        <ActivityIndicator color={Colors.light.primary} size="large" />
      </View>
    );
  }

  return (
    <KeyboardAvoidingView
      style={{ flex: 1 }}
      behavior={Platform.OS === "ios" ? "padding" : "height"}
    >
      <ScrollView
        style={styles.container}
        contentContainerStyle={{ paddingBottom: 40 }}
        keyboardShouldPersistTaps="handled"
      >
        <View style={styles.form}>
          <FormField label="카테고리" required>
            <TextInput
              style={styles.input}
              value={category}
              onChangeText={setCategory}
              placeholder="예: 의류수선, 가죽수선"
              placeholderTextColor={Colors.light.textTertiary}
            />
          </FormField>

          <FormField label="서비스명" required>
            <TextInput
              style={styles.input}
              value={title}
              onChangeText={setTitle}
              placeholder="예: 바지 기장 수선"
              placeholderTextColor={Colors.light.textTertiary}
            />
          </FormField>

          <FormField label="설명">
            <TextInput
              style={[styles.input, styles.textarea]}
              value={description}
              onChangeText={setDescription}
              placeholder="서비스에 대한 설명을 입력해주세요"
              placeholderTextColor={Colors.light.textTertiary}
              multiline
              numberOfLines={3}
              textAlignVertical="top"
            />
          </FormField>

          <View style={styles.priceRow}>
            <FormField label="최소 가격" required style={{ flex: 1 }}>
              <TextInput
                style={styles.input}
                value={priceMin}
                onChangeText={setPriceMin}
                placeholder="10000"
                placeholderTextColor={Colors.light.textTertiary}
                keyboardType="number-pad"
              />
            </FormField>
            <Text style={styles.priceTilde}>~</Text>
            <FormField label="최대 가격" required style={{ flex: 1 }}>
              <TextInput
                style={styles.input}
                value={priceMax}
                onChangeText={setPriceMax}
                placeholder="50000"
                placeholderTextColor={Colors.light.textTertiary}
                keyboardType="number-pad"
              />
            </FormField>
          </View>

          <FormField label="예상 소요시간">
            <TextInput
              style={styles.input}
              value={estimatedDuration}
              onChangeText={setEstimatedDuration}
              placeholder="예: 30분, 1시간"
              placeholderTextColor={Colors.light.textTertiary}
            />
          </FormField>

          <View style={styles.switchRow}>
            <Text style={styles.switchLabel}>활성 상태</Text>
            <Switch
              value={isActive}
              onValueChange={setIsActive}
              trackColor={{ false: "#D1D5DB", true: Colors.light.primaryLight }}
              thumbColor={isActive ? Colors.light.primary : "#f4f3f4"}
            />
          </View>

          <Pressable
            style={({ pressed }) => [
              styles.saveBtn,
              pressed && { opacity: 0.9 },
              saveMutation.isPending && { opacity: 0.7 },
            ]}
            onPress={() => saveMutation.mutate()}
            disabled={saveMutation.isPending}
          >
            {saveMutation.isPending ? (
              <ActivityIndicator color="#fff" size="small" />
            ) : (
              <>
                <Feather name="check" size={18} color="#fff" />
                <Text style={styles.saveBtnText}>{isEdit ? "수정하기" : "추가하기"}</Text>
              </>
            )}
          </Pressable>
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

function FormField({
  label,
  required,
  children,
  style,
}: {
  label: string;
  required?: boolean;
  children: React.ReactNode;
  style?: object;
}) {
  return (
    <View style={[styles.field, style]}>
      <Text style={styles.label}>
        {label}
        {required && <Text style={{ color: Colors.light.danger }}> *</Text>}
      </Text>
      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: Colors.light.background,
  },
  loading: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    backgroundColor: Colors.light.background,
  },
  form: {
    padding: 20,
    gap: 16,
  },
  field: {
    gap: 6,
  },
  label: {
    fontSize: 14,
    fontFamily: "Inter_600SemiBold",
    color: Colors.light.text,
  },
  input: {
    backgroundColor: Colors.light.surface,
    borderWidth: 1,
    borderColor: Colors.light.border,
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: 12,
    fontSize: 15,
    fontFamily: "Inter_400Regular",
    color: Colors.light.text,
  },
  textarea: {
    minHeight: 80,
    textAlignVertical: "top",
  },
  priceRow: {
    flexDirection: "row",
    alignItems: "flex-end",
    gap: 8,
  },
  priceTilde: {
    fontSize: 18,
    fontFamily: "Inter_400Regular",
    color: Colors.light.textSecondary,
    paddingBottom: 12,
  },
  switchRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    backgroundColor: Colors.light.surface,
    borderRadius: 12,
    padding: 14,
    borderWidth: 1,
    borderColor: Colors.light.border,
  },
  switchLabel: {
    fontSize: 15,
    fontFamily: "Inter_600SemiBold",
    color: Colors.light.text,
  },
  saveBtn: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    backgroundColor: Colors.light.primary,
    paddingVertical: 16,
    borderRadius: 12,
    marginTop: 8,
  },
  saveBtnText: {
    fontSize: 16,
    fontFamily: "Inter_600SemiBold",
    color: "#fff",
  },
});
