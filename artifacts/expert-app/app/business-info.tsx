import React, { useState, useEffect } from "react";
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  Pressable,
  ActivityIndicator,
  Alert,
  TextInput,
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

interface BusinessInfo {
  id: number;
  name: string;
  address: string;
  phone: string | null;
  description: string | null;
}

interface ExpertProfile {
  shop: BusinessInfo | null;
}

export default function BusinessInfoScreen() {
  const insets = useSafeAreaInsets();
  const qc = useQueryClient();

  const { data: profile, isLoading } = useQuery<ExpertProfile>({
    queryKey: ["expertProfile"],
    queryFn: () => authFetch("/api/app/expert/me"),
  });

  const shop = profile?.shop ?? null;
  const isRegistered = !!shop;

  const [editing, setEditing] = useState(false);
  const [name, setName] = useState("");
  const [address, setAddress] = useState("");
  const [phone, setPhone] = useState("");
  const [description, setDescription] = useState("");

  useEffect(() => {
    if (shop) {
      setName(shop.name);
      setAddress(shop.address);
      setPhone(shop.phone ?? "");
      setDescription(shop.description ?? "");
    }
  }, [shop]);

  const mutation = useMutation({
    mutationFn: (data: {
      name: string;
      address: string;
      phone?: string;
      description?: string;
    }) =>
      authFetch("/api/app/expert/shop", {
        method: isRegistered ? "PATCH" : "POST",
        body: JSON.stringify(data),
      }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["expertProfile"] });
      setEditing(false);
      Alert.alert(
        "저장 완료",
        isRegistered ? "영업 정보가 업데이트되었습니다." : "영업 정보가 등록되었습니다."
      );
    },
    onError: () => Alert.alert("오류", "저장에 실패했습니다."),
  });

  const handleSave = () => {
    if (!name.trim()) {
      Alert.alert("입력 오류", "수선집 이름을 입력해주세요.");
      return;
    }
    if (!address.trim()) {
      Alert.alert("입력 오류", "주소를 입력해주세요.");
      return;
    }
    mutation.mutate({
      name: name.trim(),
      address: address.trim(),
      phone: phone.trim() || undefined,
      description: description.trim() || undefined,
    });
  };

  return (
    <KeyboardAvoidingView
      style={styles.container}
      behavior={Platform.OS === "ios" ? "padding" : undefined}
    >
      <Header
        title="영업 정보"
        onBack={() => router.back()}
        right={
          isRegistered && !editing ? (
            <Pressable onPress={() => setEditing(true)}>
              <Text style={styles.headerBtn}>수정</Text>
            </Pressable>
          ) : editing ? (
            <Pressable
              onPress={handleSave}
              disabled={mutation.isPending}
            >
              {mutation.isPending ? (
                <ActivityIndicator size="small" color={C.primary} />
              ) : (
                <Text style={styles.headerBtn}>저장</Text>
              )}
            </Pressable>
          ) : null
        }
      />

      {isLoading ? (
        <ActivityIndicator style={{ flex: 1 }} color={C.primary} />
      ) : !isRegistered && !editing ? (
        /* 미등록 상태 */
        <View style={styles.emptyContainer}>
          <View style={styles.emptyIconWrap}>
            <Feather name="map-pin" size={40} color={C.primary} />
          </View>
          <Text style={styles.emptyTitle}>아직 영업 정보가 없어요</Text>
          <Text style={styles.emptyDesc}>
            수선집 위치와 정보를 등록하면{"\n"}이용자에게 더 잘 노출돼요
          </Text>
          <Pressable
            style={styles.registerBtn}
            onPress={() => setEditing(true)}
          >
            <Text style={styles.registerBtnText}>영업 정보 등록하기</Text>
          </Pressable>
        </View>
      ) : isRegistered && !editing ? (
        /* 등록 완료 상태 - 상세 보기 */
        <ScrollView contentContainerStyle={{ padding: 16, paddingBottom: 40 }}>
          <View style={styles.infoCard}>
            <View style={styles.infoRow}>
              <View style={styles.infoIconWrap}>
                <Feather name="home" size={16} color={C.primary} />
              </View>
              <View style={styles.infoContent}>
                <Text style={styles.infoLabel}>수선집 이름</Text>
                <Text style={styles.infoValue}>{shop!.name}</Text>
              </View>
            </View>
            <View style={styles.infoSep} />
            <View style={styles.infoRow}>
              <View style={styles.infoIconWrap}>
                <Feather name="map-pin" size={16} color={C.primary} />
              </View>
              <View style={styles.infoContent}>
                <Text style={styles.infoLabel}>주소</Text>
                <Text style={styles.infoValue}>{shop!.address}</Text>
              </View>
            </View>
            {shop!.phone ? (
              <>
                <View style={styles.infoSep} />
                <View style={styles.infoRow}>
                  <View style={styles.infoIconWrap}>
                    <Feather name="phone" size={16} color={C.primary} />
                  </View>
                  <View style={styles.infoContent}>
                    <Text style={styles.infoLabel}>전화번호</Text>
                    <Text style={styles.infoValue}>{shop!.phone}</Text>
                  </View>
                </View>
              </>
            ) : null}
            {shop!.description ? (
              <>
                <View style={styles.infoSep} />
                <View style={styles.infoRow}>
                  <View style={styles.infoIconWrap}>
                    <Feather name="file-text" size={16} color={C.primary} />
                  </View>
                  <View style={styles.infoContent}>
                    <Text style={styles.infoLabel}>소개</Text>
                    <Text style={styles.infoValue}>{shop!.description}</Text>
                  </View>
                </View>
              </>
            ) : null}
          </View>

          <Pressable
            style={styles.hoursBtn}
            onPress={() => router.push("/business-hours" as any)}
          >
            <Feather name="clock" size={18} color={C.primary} />
            <Text style={styles.hoursBtnText}>영업 시간 설정</Text>
            <Feather name="chevron-right" size={18} color={C.primary} />
          </Pressable>
        </ScrollView>
      ) : (
        /* 등록/수정 폼 */
        <ScrollView contentContainerStyle={{ padding: 16, paddingBottom: 60 }}>
          <View style={styles.fieldCard}>
            <Text style={styles.fieldLabel}>수선집 이름 *</Text>
            <TextInput
              style={styles.input}
              value={name}
              onChangeText={setName}
              placeholder="수선집 상호명"
              placeholderTextColor={C.textTertiary}
            />
          </View>

          <View style={styles.fieldCard}>
            <Text style={styles.fieldLabel}>주소 *</Text>
            <TextInput
              style={styles.input}
              value={address}
              onChangeText={setAddress}
              placeholder="도로명 또는 지번 주소"
              placeholderTextColor={C.textTertiary}
            />
          </View>

          <View style={styles.fieldCard}>
            <Text style={styles.fieldLabel}>전화번호</Text>
            <TextInput
              style={styles.input}
              value={phone}
              onChangeText={setPhone}
              placeholder="010-0000-0000"
              placeholderTextColor={C.textTertiary}
              keyboardType="phone-pad"
            />
          </View>

          <View style={styles.fieldCard}>
            <Text style={styles.fieldLabel}>수선집 소개</Text>
            <TextInput
              style={styles.textarea}
              value={description}
              onChangeText={setDescription}
              placeholder="수선집을 소개해주세요"
              placeholderTextColor={C.textTertiary}
              multiline
              numberOfLines={3}
              maxLength={200}
              textAlignVertical="top"
            />
          </View>

          {!isRegistered || editing ? (
            <Pressable
              style={[styles.saveBtn, mutation.isPending && { opacity: 0.6 }]}
              onPress={handleSave}
              disabled={mutation.isPending}
            >
              {mutation.isPending ? (
                <ActivityIndicator color="#fff" size="small" />
              ) : (
                <Text style={styles.saveBtnText}>
                  {isRegistered ? "저장하기" : "등록하기"}
                </Text>
              )}
            </Pressable>
          ) : null}
        </ScrollView>
      )}
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: C.background },
  headerBtn: {
    fontSize: 15,
    fontFamily: "Inter_600SemiBold",
    color: C.primary,
  },

  emptyContainer: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    padding: 32,
  },
  emptyIconWrap: {
    width: 80,
    height: 80,
    borderRadius: 40,
    backgroundColor: C.primaryBg,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 16,
  },
  emptyTitle: {
    fontSize: 18,
    fontFamily: "Inter_700Bold",
    color: C.text,
    marginBottom: 8,
  },
  emptyDesc: {
    fontSize: 14,
    fontFamily: "Inter_400Regular",
    color: C.textSecondary,
    textAlign: "center",
    lineHeight: 20,
    marginBottom: 24,
  },
  registerBtn: {
    height: 50,
    paddingHorizontal: 32,
    borderRadius: 12,
    backgroundColor: C.primary,
    alignItems: "center",
    justifyContent: "center",
  },
  registerBtnText: {
    fontSize: 15,
    fontFamily: "Inter_600SemiBold",
    color: "#fff",
  },

  infoCard: {
    backgroundColor: "#fff",
    borderRadius: 14,
    borderWidth: 1,
    borderColor: C.border,
    overflow: "hidden",
    marginBottom: 12,
  },
  infoRow: {
    flexDirection: "row",
    alignItems: "flex-start",
    padding: 16,
    gap: 12,
  },
  infoIconWrap: {
    width: 36,
    height: 36,
    borderRadius: 10,
    backgroundColor: C.primaryBg,
    alignItems: "center",
    justifyContent: "center",
  },
  infoContent: { flex: 1 },
  infoLabel: {
    fontSize: 12,
    fontFamily: "Inter_500Medium",
    color: C.textSecondary,
    marginBottom: 3,
  },
  infoValue: {
    fontSize: 15,
    fontFamily: "Inter_500Medium",
    color: C.text,
    lineHeight: 20,
  },
  infoSep: { height: 1, backgroundColor: C.borderLight },

  hoursBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    backgroundColor: "#fff",
    borderRadius: 14,
    borderWidth: 1,
    borderColor: C.border,
    padding: 16,
  },
  hoursBtnText: {
    flex: 1,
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
  saveBtn: {
    height: 50,
    borderRadius: 12,
    backgroundColor: C.primary,
    alignItems: "center",
    justifyContent: "center",
    marginTop: 4,
  },
  saveBtnText: {
    fontSize: 15,
    fontFamily: "Inter_600SemiBold",
    color: "#fff",
  },
});
