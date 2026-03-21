import React, { useEffect, useState } from "react";
import {
  ActivityIndicator,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { router, useLocalSearchParams } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useAuth } from "@/contexts/AuthContext";

const PRIMARY = "#2DB25E";
const TEXT_MAIN = "#111111";
const TEXT_SUB = "#999999";
const BORDER = "#E0E2E6";
const ERROR = "#E53935";

const BASE_URL = `https://${process.env.EXPO_PUBLIC_DOMAIN}/api/app`;

export default function ShopInfoFormScreen() {
  const insets = useSafeAreaInsets();
  const { token } = useAuth();
  const { shopId } = useLocalSearchParams<{ shopId: string }>();
  const isEdit = !!shopId;

  const [name, setName] = useState("");
  const [address, setAddress] = useState("");
  const [nameFocused, setNameFocused] = useState(false);
  const [addressFocused, setAddressFocused] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [loadingEdit, setLoadingEdit] = useState(isEdit);
  const [errorMsg, setErrorMsg] = useState("");

  const goBack = () => {
    if (router.canGoBack()) router.back();
    else router.replace("/business-info");
  };

  useEffect(() => {
    if (!isEdit || !token) return;
    (async () => {
      try {
        const res = await fetch(`${BASE_URL}/expert/business-hours`, {
          headers: { Authorization: `Bearer ${token}` },
        });
        if (res.ok) {
          const data = await res.json() as { shop: { name: string; address: string } | null };
          if (data.shop) {
            setName(data.shop.name);
            setAddress(data.shop.address);
          }
        }
      } finally {
        setLoadingEdit(false);
      }
    })();
  }, [isEdit, token]);

  const handleSubmit = async () => {
    setErrorMsg("");
    if (!name.trim()) { setErrorMsg("가게 이름을 입력해주세요."); return; }
    if (!address.trim()) { setErrorMsg("주소를 입력해주세요."); return; }
    setSubmitting(true);
    try {
      const res = await fetch(`${BASE_URL}/expert/shop`, {
        method: "PATCH",
        headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
        body: JSON.stringify({ name: name.trim(), address: address.trim() }),
      });
      if (!res.ok) {
        const err = await res.json().catch(() => ({})) as { error?: string };
        setErrorMsg(err.error || "저장에 실패했습니다.");
        return;
      }
      goBack();
    } catch {
      setErrorMsg("네트워크 오류가 발생했습니다.");
    } finally {
      setSubmitting(false);
    }
  };

  if (loadingEdit) {
    return (
      <View style={[styles.container, { paddingTop: insets.top }]}>
        <View style={styles.center}>
          <ActivityIndicator color={PRIMARY} />
        </View>
      </View>
    );
  }

  return (
    <View style={[styles.container, { paddingTop: insets.top }]}>
      {/* HEADER — expert-profile.tsx와 동일한 구조 */}
      <View style={styles.header}>
        <View style={styles.headerSide} />
        <Text style={styles.headerTitle}>가게 정보</Text>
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
        <Text style={styles.pageTitle}>가게 정보를 입력해주세요</Text>

        <Text style={styles.label}>가게 이름</Text>
        <TextInput
          style={[styles.input, nameFocused && styles.inputFocused]}
          placeholder="예: 명품케어랩"
          placeholderTextColor="#BEBFC2"
          value={name}
          onChangeText={setName}
          onFocus={() => setNameFocused(true)}
          onBlur={() => setNameFocused(false)}
          maxLength={50}
        />

        <Text style={[styles.label, { marginTop: 24 }]}>주소</Text>
        <TextInput
          style={[styles.multiInput, addressFocused && styles.inputFocused]}
          placeholder="예: 서울 강남구 언주로172길 545 1층"
          placeholderTextColor="#BEBFC2"
          value={address}
          onChangeText={setAddress}
          onFocus={() => setAddressFocused(true)}
          onBlur={() => setAddressFocused(false)}
          multiline
          maxLength={200}
          textAlignVertical="top"
        />
      </ScrollView>

      <View style={[styles.footer, { paddingBottom: Math.max(insets.bottom, 16) }]}>
        {!!errorMsg && <Text style={styles.errorText}>{errorMsg}</Text>}
        <Pressable
          style={[styles.submitBtn, submitting && { opacity: 0.6 }]}
          onPress={handleSubmit}
          disabled={submitting}
        >
          {submitting ? (
            <ActivityIndicator color="#fff" />
          ) : (
            <Text style={styles.submitText}>{isEdit ? "수정하기" : "등록하기"}</Text>
          )}
        </Pressable>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: "#fff" },
  center: { flex: 1, alignItems: "center", justifyContent: "center" },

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

  scroll: { flex: 1 },
  pageTitle: { fontSize: 20, fontWeight: "700", color: TEXT_MAIN, marginBottom: 28, marginTop: 4 },
  label: { fontSize: 15, fontWeight: "700", color: TEXT_MAIN, marginBottom: 12 },

  input: {
    borderWidth: 1, borderColor: BORDER, borderRadius: 12,
    paddingHorizontal: 16, paddingVertical: 15,
    fontSize: 15, color: TEXT_MAIN, outlineStyle: "none" as any,
  },
  multiInput: {
    borderWidth: 1, borderColor: BORDER, borderRadius: 12,
    padding: 16, fontSize: 15, color: TEXT_MAIN,
    lineHeight: 22, minHeight: 90, outlineStyle: "none" as any,
  },
  inputFocused: { borderColor: PRIMARY },

  footer: {
    paddingHorizontal: 20, paddingTop: 12, backgroundColor: "#fff",
    borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: "#EBEBEB",
  },
  errorText: { fontSize: 13, color: ERROR, marginBottom: 8, textAlign: "center" },
  submitBtn: { backgroundColor: PRIMARY, borderRadius: 14, paddingVertical: 16, alignItems: "center" },
  submitText: { fontSize: 16, fontWeight: "700", color: "#fff" },
});
