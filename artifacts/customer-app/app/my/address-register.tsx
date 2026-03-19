import React, { useState } from "react";
import {
  ActivityIndicator,
  Alert,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { router, useLocalSearchParams } from "expo-router";
import { Feather } from "@expo/vector-icons";
import { PngIcon } from "@/components/PngIcon";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { apiFetch } from "@/lib/api";

const PRIMARY = "#2DB25E";

export default function AddressRegisterScreen() {
  const insets = useSafeAreaInsets();
  const { address, id, currentLabel, currentDetailAddress } = useLocalSearchParams<{
    address: string;
    id?: string;
    currentLabel?: string;
    currentDetailAddress?: string;
  }>();

  const isEditMode = !!id;
  const [label, setLabel] = useState(currentLabel ?? "");
  const [detailAddress, setDetailAddress] = useState(currentDetailAddress ?? "");
  const [saving, setSaving] = useState(false);

  const isValid = label.trim().length > 0;

  const handleSave = async () => {
    if (saving) return;
    if (!isValid) {
      if (Platform.OS === "web") {
        alert("주소명을 입력해주세요.");
      } else {
        Alert.alert("알림", "주소명을 입력해주세요.");
      }
      return;
    }
    setSaving(true);
    try {
      if (isEditMode) {
        await apiFetch(`/my/addresses/${id}`, {
          method: "PATCH",
          body: JSON.stringify({
            label: label.trim(),
            detailAddress: detailAddress.trim() || null,
          }),
        });
      } else {
        await apiFetch("/my/addresses", {
          method: "POST",
          body: JSON.stringify({
            label: label.trim(),
            address: address ?? "",
            detailAddress: detailAddress.trim() || null,
          }),
        });
      }
      router.replace("/my/addresses");
    } catch (e: any) {
      if (Platform.OS === "web") {
        alert(e.message || "주소 저장에 실패했습니다.");
      } else {
        Alert.alert("오류", e.message || "주소 저장에 실패했습니다.");
      }
    } finally {
      setSaving(false);
    }
  };

  return (
    <View style={[styles.root, { paddingTop: insets.top }]}>
      <View style={styles.header}>
        <Pressable onPress={() => router.back()} hitSlop={8}>
          <PngIcon name="chevron-left" size={22} color="#1A1A1A" />
        </Pressable>
        <Text style={styles.headerTitle}>
          {isEditMode ? "주소 수정" : "주소 등록"}
        </Text>
        <View style={{ width: 22 }} />
      </View>

      <ScrollView
        style={{ flex: 1 }}
        contentContainerStyle={styles.content}
        keyboardShouldPersistTaps="handled"
      >
        <Text style={styles.pageTitle}>
          {isEditMode ? "주소 정보를 수정해주세요" : "선택한 주소의 정보를 입력해주세요"}
        </Text>

        {/* 도로명 주소 */}
        <View style={styles.fieldRow}>
          <Text style={styles.label}>도로명 주소</Text>
          {!isEditMode && (
            <Pressable style={styles.resetBtn} onPress={() => router.back()}>
              <Text style={styles.resetBtnTxt}>주소 재설정</Text>
            </Pressable>
          )}
        </View>
        <View style={styles.addrDisplay}>
          <PngIcon name="map-pin" size={14} color={PRIMARY} />
          <Text style={styles.addrTxt}>{address ?? "주소가 없습니다"}</Text>
        </View>

        {/* 상세 주소 */}
        <Text style={[styles.label, { marginTop: 20 }]}>상세 주소</Text>
        <TextInput
          style={styles.input}
          value={detailAddress}
          onChangeText={setDetailAddress}
          placeholder="동, 호수, 층 등 상세 주소 입력 (선택)"
          placeholderTextColor="#C0C2C6"
          returnKeyType="next"
        />

        {/* 주소명 */}
        <Text style={[styles.label, { marginTop: 20 }]}>주소명</Text>
        <View style={styles.presetRow}>
          {["집", "회사", "학교", "기타"].map((preset) => (
            <Pressable
              key={preset}
              style={[styles.presetBtn, label === preset && styles.presetBtnActive]}
              onPress={() => setLabel(preset)}
            >
              <Text style={[styles.presetBtnTxt, label === preset && styles.presetBtnTxtActive]}>
                {preset}
              </Text>
            </Pressable>
          ))}
        </View>
        <TextInput
          style={styles.input}
          value={label}
          onChangeText={setLabel}
          placeholder="직접 입력 (예: 본가, 친구 집)"
          placeholderTextColor="#C0C2C6"
          returnKeyType="done"
          onSubmitEditing={handleSave}
        />
      </ScrollView>

      <View style={[styles.footer, { paddingBottom: insets.bottom + 16 }]}>
        <Pressable
          style={styles.saveBtn}
          onPress={handleSave}
          disabled={saving}
        >
          {saving ? (
            <ActivityIndicator color="#fff" size="small" />
          ) : (
            <Text style={styles.saveBtnTxt}>
              {isEditMode ? "수정 완료" : "주소 등록"}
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

  content: { paddingHorizontal: 24, paddingTop: 24, paddingBottom: 24 },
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
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    backgroundColor: "#F5F6F8",
    borderRadius: 10,
    paddingHorizontal: 16,
    paddingVertical: 14,
  },
  addrTxt: { fontSize: 14, color: "#1A1A1A", flex: 1 },

  presetRow: {
    flexDirection: "row",
    gap: 8,
    marginBottom: 10,
    flexWrap: "wrap",
  },
  presetBtn: {
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: "#D0D2D6",
    backgroundColor: "#F5F6F8",
  },
  presetBtnActive: { borderColor: PRIMARY, backgroundColor: "#F2FBF6" },
  presetBtnTxt: { fontSize: 13, color: "#555" },
  presetBtnTxtActive: { color: PRIMARY, fontWeight: "600" },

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
  saveBtn: {
    backgroundColor: PRIMARY,
    borderRadius: 14,
    paddingVertical: 16,
    alignItems: "center",
  },
  saveBtnTxt: { fontSize: 16, fontWeight: "700", color: "#fff" },
});
