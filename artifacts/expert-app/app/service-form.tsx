import React, { useEffect, useRef, useState } from "react";
import {
  ActivityIndicator,
  Image,
  Modal,
  Platform,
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
const TEXT_SUB = "#888888";
const BORDER = "#E0E2E6";
const ERROR = "#E53935";

const CATEGORIES = ["의류", "가방", "신발", "시계", "안경", "주얼리", "리폼", "기타"];

const ICON_BACK = require("../assets/images/expert-icon-chevron-left.png");
const ICON_CAMERA = require("../assets/images/icon-photo-upload.png");

const BASE_URL = `https://${process.env.EXPO_PUBLIC_DOMAIN}/api/app`;

export default function ServiceFormScreen() {
  const insets = useSafeAreaInsets();
  const { token } = useAuth();
  const { serviceId } = useLocalSearchParams<{ serviceId: string }>();
  const isEdit = !!serviceId;

  const [category, setCategory] = useState("의류");
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [priceMin, setPriceMin] = useState("");
  const [priceMax, setPriceMax] = useState("");
  const [imageUrl, setImageUrl] = useState<string | null>(null);

  const [catPickerVisible, setCatPickerVisible] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [loadingEdit, setLoadingEdit] = useState(isEdit);
  const [errorMsg, setErrorMsg] = useState("");

  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const goBack = () => {
    if (router.canGoBack()) router.back();
    else router.replace("/services");
  };

  /* 수정 모드: 기존 데이터 로드 */
  useEffect(() => {
    if (!isEdit || !token) return;
    (async () => {
      try {
        const res = await fetch(`${BASE_URL}/expert/services`, {
          headers: { Authorization: `Bearer ${token}` },
        });
        if (res.ok) {
          const data = await res.json() as { services: Array<{
            id: number; category: string; title: string; description: string | null;
            priceMin: number; priceMax: number; imageUrl: string | null;
          }> };
          const svc = data.services.find((s) => String(s.id) === serviceId);
          if (svc) {
            setCategory(svc.category);
            setTitle(svc.title);
            setDescription(svc.description ?? "");
            setPriceMin(String(svc.priceMin));
            setPriceMax(String(svc.priceMax));
            setImageUrl(svc.imageUrl);
          }
        }
      } finally {
        setLoadingEdit(false);
      }
    })();
  }, [isEdit, serviceId, token]);

  const openImagePicker = () => {
    if (Platform.OS !== "web") return;
    if (!fileInputRef.current) {
      const el = document.createElement("input");
      el.type = "file";
      el.accept = "image/*";
      fileInputRef.current = el;
    }
    fileInputRef.current.value = "";
    fileInputRef.current.onchange = async (e) => {
      const file = (e.target as HTMLInputElement).files?.[0];
      if (!file) return;
      setUploading(true);
      try {
        const reader = new FileReader();
        reader.onload = async (ev) => {
          try {
            const base64 = (ev.target?.result as string).split(",")[1];
            const res = await fetch(`${BASE_URL}/expert/upload`, {
              method: "POST",
              headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
              body: JSON.stringify({ data: base64, mimeType: file.type }),
            });
            if (res.ok) {
              const { url } = await res.json() as { url: string };
              setImageUrl(url);
            }
          } finally {
            setUploading(false);
          }
        };
        reader.readAsDataURL(file);
      } catch {
        setUploading(false);
      }
    };
    fileInputRef.current.click();
  };

  const handleSubmit = async () => {
    setErrorMsg("");
    if (!title.trim()) { setErrorMsg("서비스명을 입력해주세요."); return; }
    const min = parseInt(priceMin.replace(/,/g, ""), 10);
    const max = parseInt(priceMax.replace(/,/g, ""), 10);
    if (isNaN(min) || min < 0) { setErrorMsg("최소 가격을 올바르게 입력해주세요."); return; }
    if (isNaN(max) || max < 0) { setErrorMsg("최대 가격을 올바르게 입력해주세요."); return; }
    if (min > max) { setErrorMsg("최소 가격이 최대 가격보다 클 수 없습니다."); return; }

    setSubmitting(true);
    try {
      const body = {
        category,
        title: title.trim(),
        description: description.trim() || null,
        priceMin: min,
        priceMax: max,
        imageUrl,
      };
      const url = isEdit
        ? `${BASE_URL}/expert/services/${serviceId}`
        : `${BASE_URL}/expert/services`;
      const res = await fetch(url, {
        method: isEdit ? "PATCH" : "POST",
        headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
        body: JSON.stringify(body),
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
      {/* HEADER */}
      <View style={styles.header}>
        <View style={styles.headerSide} />
        <Text style={styles.headerTitle}>{isEdit ? "서비스 수정" : "서비스 추가"}</Text>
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
        {/* 카테고리 */}
        <Text style={styles.label}>카테고리</Text>
        <Pressable style={styles.selectInput} onPress={() => setCatPickerVisible(true)}>
          <Text style={styles.selectText}>{category}</Text>
          <Image
            source={require("../assets/images/expert-icon-chevron-right.png")}
            style={styles.chevronIcon}
            resizeMode="contain"
          />
        </Pressable>

        {/* 서비스명 */}
        <Text style={[styles.label, { marginTop: 20 }]}>서비스명</Text>
        <TextInput
          style={styles.input}
          placeholder="서비스명을 입력해주세요"
          placeholderTextColor="#C0C2C6"
          value={title}
          onChangeText={setTitle}
          maxLength={60}
        />

        {/* 서비스 설명 */}
        <Text style={[styles.label, { marginTop: 20 }]}>서비스 설명</Text>
        <TextInput
          style={styles.multiInput}
          placeholder="서비스 상세 설명을 입력해주세요"
          placeholderTextColor="#C0C2C6"
          value={description}
          onChangeText={setDescription}
          multiline
          maxLength={300}
          textAlignVertical="top"
        />

        {/* 가격 */}
        <Text style={[styles.label, { marginTop: 20 }]}>가격</Text>
        <View style={styles.priceRow}>
          <View style={styles.priceField}>
            <TextInput
              style={styles.input}
              placeholder="최소"
              placeholderTextColor="#C0C2C6"
              value={priceMin}
              onChangeText={setPriceMin}
              keyboardType="numeric"
            />
          </View>
          <Text style={styles.priceSep}>~</Text>
          <View style={styles.priceField}>
            <TextInput
              style={styles.input}
              placeholder="최대"
              placeholderTextColor="#C0C2C6"
              value={priceMax}
              onChangeText={setPriceMax}
              keyboardType="numeric"
            />
          </View>
          <Text style={styles.priceUnit}>원</Text>
        </View>
        <Text style={styles.hint}>동일 가격이면 최소/최대를 같게 입력해주세요</Text>

        {/* 대표 사진 */}
        <Text style={[styles.label, { marginTop: 20 }]}>대표 사진</Text>
        <Pressable style={styles.imageBox} onPress={openImagePicker} disabled={uploading}>
          {imageUrl ? (
            <>
              <Image source={{ uri: imageUrl }} style={styles.previewImg} resizeMode="cover" />
              <Pressable
                style={styles.changeLabel}
                onPress={openImagePicker}
                disabled={uploading}
              >
                <Text style={styles.changeLabelText}>사진 변경</Text>
              </Pressable>
            </>
          ) : (
            <>
              {uploading ? (
                <ActivityIndicator color={TEXT_SUB} />
              ) : (
                <>
                  <Image source={ICON_CAMERA} style={styles.cameraIcon} resizeMode="contain" />
                  <Text style={styles.imageBoxText}>사진 업로드</Text>
                </>
              )}
            </>
          )}
        </Pressable>
      </ScrollView>

      {/* FOOTER */}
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
            <Text style={styles.submitText}>저장하기</Text>
          )}
        </Pressable>
      </View>

      {/* 카테고리 모달 */}
      <Modal
        visible={catPickerVisible}
        transparent
        animationType="slide"
        onRequestClose={() => setCatPickerVisible(false)}
      >
        <Pressable style={styles.modalOverlay} onPress={() => setCatPickerVisible(false)}>
          <View style={styles.pickerSheet}>
            <View style={styles.pickerHeader}>
              <Text style={styles.pickerTitle}>카테고리 선택</Text>
              <Pressable onPress={() => setCatPickerVisible(false)} hitSlop={12}>
                <Text style={styles.pickerClose}>✕</Text>
              </Pressable>
            </View>
            <ScrollView showsVerticalScrollIndicator={false} style={{ maxHeight: 300 }}>
              {CATEGORIES.map((cat) => (
                <Pressable
                  key={cat}
                  style={[styles.catRow, category === cat && styles.catRowSelected]}
                  onPress={() => {
                    setCategory(cat);
                    setCatPickerVisible(false);
                  }}
                >
                  <Text style={[styles.catText, category === cat && styles.catTextSelected]}>
                    {cat}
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

  label: { fontSize: 15, fontWeight: "700", color: TEXT_MAIN, marginBottom: 10 },
  hint: { fontSize: 12, color: TEXT_SUB, marginTop: 6 },

  selectInput: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    borderWidth: 1,
    borderColor: BORDER,
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: 14,
  },
  selectText: { fontSize: 15, color: TEXT_MAIN },
  chevronIcon: { width: 7, height: 12, tintColor: "#999" },

  input: {
    borderWidth: 1,
    borderColor: BORDER,
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: 14,
    fontSize: 14,
    color: TEXT_MAIN,
    outlineStyle: "none" as any,
  },
  multiInput: {
    borderWidth: 1,
    borderColor: BORDER,
    borderRadius: 12,
    padding: 14,
    fontSize: 14,
    color: TEXT_MAIN,
    lineHeight: 22,
    minHeight: 100,
    outlineStyle: "none" as any,
  },

  priceRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  priceField: { flex: 1 },
  priceSep: { fontSize: 16, color: TEXT_SUB },
  priceUnit: { fontSize: 14, color: TEXT_MAIN, flexShrink: 0 },

  imageBox: {
    borderWidth: 1,
    borderColor: BORDER,
    borderRadius: 12,
    height: 140,
    alignItems: "center",
    justifyContent: "center",
    overflow: "hidden",
    gap: 8,
  },
  previewImg: { width: "100%" as any, height: 140 },
  changeLabel: {
    position: "absolute",
    bottom: 8,
    right: 8,
    backgroundColor: "rgba(0,0,0,0.45)",
    borderRadius: 6,
    paddingHorizontal: 10,
    paddingVertical: 4,
  },
  changeLabelText: { fontSize: 12, color: "#fff" },
  cameraIcon: { width: 28, height: 28 },
  imageBoxText: { fontSize: 13, color: TEXT_SUB },

  footer: {
    paddingHorizontal: 20,
    paddingTop: 12,
    backgroundColor: "#fff",
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: "#EBEBEB",
  },
  errorText: { fontSize: 13, color: ERROR, marginBottom: 8, textAlign: "center" },
  submitBtn: {
    backgroundColor: PRIMARY,
    borderRadius: 14,
    paddingVertical: 16,
    alignItems: "center",
  },
  submitText: { fontSize: 16, fontWeight: "700", color: "#fff" },

  modalOverlay: { flex: 1, backgroundColor: "rgba(0,0,0,0.35)", justifyContent: "flex-end" },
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
  catRow: {
    paddingVertical: 14,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: "#EBEBEB",
  },
  catRowSelected: { backgroundColor: "#E8F7EE" },
  catText: { fontSize: 15, color: TEXT_MAIN },
  catTextSelected: { color: PRIMARY, fontWeight: "700" },
});
