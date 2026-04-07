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
import { ms, hs, vs } from "@/lib/scale";
import { router, useLocalSearchParams } from "expo-router";
import { PngIcon } from "@/components/PngIcon";
import { AppHeader } from "@/components/AppHeader";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { apiFetch } from "@/lib/api";
import { useResponsive } from "@/lib/responsive";

const PRIMARY = "#2DB25E";

export default function AddressRegisterScreen() {
  const insets = useSafeAreaInsets();
  const { isDesktop } = useResponsive();
  const { address, id, currentLabel, currentDetailAddress, lat, lng } = useLocalSearchParams<{
    address: string;
    id?: string;
    currentLabel?: string;
    currentDetailAddress?: string;
    lat?: string;
    lng?: string;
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
            lat: lat ? parseFloat(lat) : null,
            lng: lng ? parseFloat(lng) : null,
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

  const formContent = (
    <>
      <Text style={styles.pageTitle}>
        {isEditMode ? "주소 정보를 수정해주세요" : "선택한 주소의 정보를 입력해주세요"}
      </Text>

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

      <Text style={[styles.label, { marginTop: vs(20) }]}>상세 주소</Text>
      <TextInput
        style={styles.input}
        value={detailAddress}
        onChangeText={setDetailAddress}
        placeholder="동, 호수, 층 등 상세 주소 입력 (선택)"
        placeholderTextColor="#C0C2C6"
        returnKeyType="next"
      />

      <Text style={[styles.label, { marginTop: vs(20) }]}>주소명</Text>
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
    </>
  );

  if (isDesktop) {
    return (
      <View style={[styles.root, { paddingTop: insets.top }, styles.deskBg]}>
        <AppHeader title={isEditMode ? "주소 수정" : "주소 등록"} onBack={() => router.back()} />
        <ScrollView
          style={{ flex: 1 }}
          contentContainerStyle={styles.deskScrollContent}
          keyboardShouldPersistTaps="handled"
        >
          <View style={styles.deskCard}>
            <View style={styles.content}>
              {formContent}
              <View style={{ height: 24 }} />
              <Pressable style={styles.saveBtn} onPress={handleSave} disabled={saving}>
                {saving ? (
                  <ActivityIndicator color="#fff" size="small" />
                ) : (
                  <Text style={styles.saveBtnTxt}>{isEditMode ? "수정 완료" : "주소 등록"}</Text>
                )}
              </Pressable>
            </View>
          </View>
        </ScrollView>
      </View>
    );
  }

  return (
    <View style={[styles.root, { paddingTop: insets.top }]}>
      <AppHeader title={isEditMode ? "주소 수정" : "주소 등록"} onBack={() => router.back()} />
      <ScrollView
        style={{ flex: 1 }}
        contentContainerStyle={styles.content}
        keyboardShouldPersistTaps="handled"
      >
        {formContent}
      </ScrollView>
      <View style={[styles.footer, { paddingBottom: insets.bottom + 16 }]}>
        <Pressable style={styles.saveBtn} onPress={handleSave} disabled={saving}>
          {saving ? (
            <ActivityIndicator color="#fff" size="small" />
          ) : (
            <Text style={styles.saveBtnTxt}>{isEditMode ? "수정 완료" : "주소 등록"}</Text>
          )}
        </Pressable>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: "#fff" },
  deskBg: { backgroundColor: "#F0F2F5" },
  deskScrollContent: { alignItems: "center", paddingVertical: 32, paddingHorizontal: 24, flexGrow: 1 },
  deskCard: {
    width: "100%",
    maxWidth: 720,
    backgroundColor: "#fff",
    borderRadius: 16,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.06,
    shadowRadius: 8,
    elevation: 2,
    overflow: "hidden",
  },
  content: { paddingHorizontal: hs(24), paddingTop: vs(24), paddingBottom: vs(24) },
  pageTitle: { fontSize: ms(17), fontWeight: "700", color: "#1A1A1A", marginBottom: vs(24) },

  fieldRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: vs(8),
  },
  label: { fontSize: ms(14), fontWeight: "600", color: "#1A1A1A", marginBottom: vs(8) },
  resetBtn: {
    paddingHorizontal: hs(12),
    paddingVertical: vs(5),
    borderRadius: hs(8),
    borderWidth: 1,
    borderColor: "#D0D2D6",
  },
  resetBtnTxt: { fontSize: ms(12), color: "#555" },

  addrDisplay: {
    flexDirection: "row",
    alignItems: "center",
    gap: hs(8),
    backgroundColor: "#F5F6F8",
    borderRadius: hs(10),
    paddingHorizontal: hs(16),
    paddingVertical: vs(14),
  },
  addrTxt: { fontSize: ms(14), color: "#1A1A1A", flex: 1 },

  presetRow: {
    flexDirection: "row",
    gap: hs(8),
    marginBottom: vs(10),
    flexWrap: "wrap",
  },
  presetBtn: {
    paddingHorizontal: hs(16),
    paddingVertical: vs(8),
    borderRadius: hs(20),
    borderWidth: 1,
    borderColor: "#D0D2D6",
    backgroundColor: "#F5F6F8",
  },
  presetBtnActive: { borderColor: PRIMARY, backgroundColor: "#F2FBF6" },
  presetBtnTxt: { fontSize: ms(13), color: "#555" },
  presetBtnTxtActive: { color: PRIMARY, fontWeight: "600" },

  input: {
    height: vs(52),
    borderWidth: 1,
    borderColor: "#D0D2D6",
    borderRadius: hs(10),
    paddingHorizontal: hs(16),
    fontSize: ms(15),
    color: "#1A1A1A",
    outlineStyle: "none" as any,
  },

  footer: {
    paddingHorizontal: hs(20),
    paddingTop: vs(12),
    backgroundColor: "#fff",
    borderTopWidth: 1,
    borderTopColor: "#F0F1F3",
  },
  saveBtn: {
    backgroundColor: PRIMARY,
    borderRadius: hs(14),
    paddingVertical: vs(16),
    alignItems: "center",
  },
  saveBtnTxt: { fontSize: ms(16), fontWeight: "700", color: "#fff" },
});
