import React, { useState } from "react";
import {
  ActivityIndicator,
  Alert,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { router, useLocalSearchParams } from "expo-router";
import { Feather } from "@expo/vector-icons";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { apiFetch } from "@/lib/api";

const PRIMARY = "#2DB25E";

export default function AddressRegisterScreen() {
  const insets = useSafeAreaInsets();
  const { address } = useLocalSearchParams<{ address: string }>();
  const [label, setLabel] = useState("");
  const [saving, setSaving] = useState(false);

  const isValid = label.trim().length > 0;

  const handleRegister = async () => {
    if (!isValid || saving) return;
    setSaving(true);
    try {
      await apiFetch("/my/addresses", {
        method: "POST",
        body: JSON.stringify({ label: label.trim(), address: address ?? "" }),
      });
      router.replace("/my/addresses");
    } catch (e: any) {
      if (Platform.OS === "web") {
        alert(e.message || "주소 등록에 실패했습니다.");
      } else {
        Alert.alert("오류", e.message || "주소 등록에 실패했습니다.");
      }
    } finally {
      setSaving(false);
    }
  };

  return (
    <View style={[styles.root, { paddingTop: insets.top }]}>
      <View style={styles.header}>
        <Pressable onPress={() => router.back()} hitSlop={8}>
          <Feather name="chevron-left" size={22} color="#1A1A1A" />
        </Pressable>
        <Text style={styles.headerTitle}>주소 등록</Text>
        <View style={{ width: 22 }} />
      </View>

      <View style={styles.content}>
        <Text style={styles.pageTitle}>선택한 주소의 이름을 설정해주세요</Text>

        <View style={styles.fieldRow}>
          <Text style={styles.label}>주소</Text>
          <Pressable style={styles.resetBtn} onPress={() => router.back()}>
            <Text style={styles.resetBtnTxt}>주소 재설정</Text>
          </Pressable>
        </View>
        <View style={styles.addrDisplay}>
          <Text style={styles.addrTxt}>{address ?? "주소가 없습니다"}</Text>
        </View>

        <Text style={[styles.label, { marginTop: 20 }]}>주소명</Text>
        <TextInput
          style={styles.input}
          value={label}
          onChangeText={setLabel}
          placeholder="주소명 입력"
          placeholderTextColor="#C0C2C6"
          returnKeyType="done"
          onSubmitEditing={handleRegister}
        />
      </View>

      <View style={[styles.footer, { paddingBottom: insets.bottom + 16 }]}>
        <Pressable
          style={[styles.registerBtn, !isValid && styles.registerBtnDisabled]}
          onPress={handleRegister}
          disabled={!isValid || saving}
        >
          {saving ? (
            <ActivityIndicator color="#fff" size="small" />
          ) : (
            <Text style={[styles.registerBtnTxt, !isValid && styles.registerBtnTxtDisabled]}>
              주소 등록
            </Text>
          )}
        </Pressable>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: "#fff" },
  header: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 16,
    paddingVertical: 14,
    borderBottomWidth: 1,
    borderBottomColor: "#F0F1F3",
  },
  headerTitle: { flex: 1, textAlign: "center", fontSize: 16, fontWeight: "700", color: "#1A1A1A" },

  content: { flex: 1, paddingHorizontal: 24, paddingTop: 24 },
  pageTitle: { fontSize: 17, fontWeight: "700", color: "#1A1A1A", marginBottom: 24 },

  fieldRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 8,
  },
  label: { fontSize: 14, fontWeight: "600", color: "#1A1A1A", marginBottom: 8 },
  resetBtn: {
    paddingHorizontal: 12,
    paddingVertical: 5,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: "#D0D2D6",
  },
  resetBtnTxt: { fontSize: 12, color: "#555" },

  addrDisplay: {
    backgroundColor: "#F5F6F8",
    borderRadius: 10,
    paddingHorizontal: 16,
    paddingVertical: 14,
    marginBottom: 4,
  },
  addrTxt: { fontSize: 14, color: "#1A1A1A" },

  input: {
    height: 52,
    borderWidth: 1,
    borderColor: "#D0D2D6",
    borderRadius: 10,
    paddingHorizontal: 16,
    fontSize: 15,
    color: "#1A1A1A",
    outlineStyle: "none" as any,
  },

  footer: {
    paddingHorizontal: 20,
    paddingTop: 12,
    backgroundColor: "#fff",
    borderTopWidth: 1,
    borderTopColor: "#F0F1F3",
  },
  registerBtn: {
    backgroundColor: "#C0C2C6",
    borderRadius: 14,
    paddingVertical: 16,
    alignItems: "center",
  },
  registerBtnDisabled: { backgroundColor: "#C0C2C6" },
  registerBtnTxt: { fontSize: 16, fontWeight: "700", color: "#fff" },
  registerBtnTxtDisabled: { color: "#888" },
});
