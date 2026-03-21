import React, { useEffect, useRef, useState } from "react";
import {
  ActivityIndicator,
  Image,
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
const TEXT_SUB = "#999999";
const BORDER = "#E0E2E6";
const BG_UPLOAD = "#F5F6F8";
const ERROR = "#E53935";

const ICON_CAMERA = require("../assets/images/icon-camera-plus.png");

const BASE_URL = `https://${process.env.EXPO_PUBLIC_DOMAIN}/api/app`;

export default function ServiceFormScreen() {
  const insets = useSafeAreaInsets();
  const { token } = useAuth();
  const { serviceId } = useLocalSearchParams<{ serviceId: string }>();
  const isEdit = !!serviceId;

  const [title, setTitle] = useState("");
  const [price, setPrice] = useState("");
  const [description, setDescription] = useState("");
  const [imageUrl, setImageUrl] = useState<string | null>(null);
  const [category, setCategory] = useState("기타");

  const [priceFocused, setPriceFocused] = useState(false);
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
          const data = await res.json() as {
            services: Array<{
              id: number; category: string; title: string;
              description: string | null; priceMin: number; priceMax: number;
              imageUrl: string | null;
            }>;
          };
          const svc = data.services.find((s) => String(s.id) === serviceId);
          if (svc) {
            setCategory(svc.category);
            setTitle(svc.title);
            setDescription(svc.description ?? "");
            setPrice(String(svc.priceMin));
            setImageUrl(svc.imageUrl);
          }
        }
      } finally {
        setLoadingEdit(false);
      }
    })();
  }, [isEdit, serviceId, token]);

  /* 가격 입력 — 숫자만, 천단위 콤마 자동 */
  const handlePriceChange = (text: string) => {
    const digits = text.replace(/[^0-9]/g, "");
    setPrice(digits ? Number(digits).toLocaleString("ko-KR") : "");
  };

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
      const reader = new FileReader();
      reader.onload = async (ev) => {
        try {
          const base64 = (ev.target?.result as string).split(",")[1];
          const res = await fetch(`${BASE_URL}/expert/upload`, {
            method: "POST",
            headers: {
              Authorization: `Bearer ${token}`,
              "Content-Type": "application/json",
            },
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
    };
    fileInputRef.current.click();
  };

  const handleSubmit = async () => {
    setErrorMsg("");
    if (!title.trim()) { setErrorMsg("서비스명을 입력해주세요."); return; }
    const priceNum = parseInt(price.replace(/,/g, ""), 10);
    if (!price || isNaN(priceNum) || priceNum < 0) {
      setErrorMsg("서비스 가격을 올바르게 입력해주세요.");
      return;
    }

    setSubmitting(true);
    try {
      const body = {
        category,
        title: title.trim(),
        description: description.trim() || null,
        priceMin: priceNum,
        priceMax: priceNum,
        imageUrl,
      };
      const url = isEdit
        ? `${BASE_URL}/expert/services/${serviceId}`
        : `${BASE_URL}/expert/services`;
      const res = await fetch(url, {
        method: isEdit ? "PATCH" : "POST",
        headers: {
          Authorization: `Bearer ${token}`,
          "Content-Type": "application/json",
        },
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
      {/* HEADER — expert-profile.tsx와 동일한 구조 */}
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
        {/* 섹션 제목 */}
        <Text style={styles.pageTitle}>서비스 정보를 입력해주세요</Text>

        {/* 서비스명 */}
        <Text style={styles.label}>서비스명</Text>
        <TextInput
          style={styles.input}
          placeholder="예: 부분 가죽 교체"
          placeholderTextColor="#BEBFC2"
          value={title}
          onChangeText={setTitle}
          maxLength={60}
        />

        {/* 서비스 가격 */}
        <Text style={[styles.label, { marginTop: 28 }]}>서비스 가격</Text>
        <View style={[styles.priceWrap, priceFocused && styles.priceWrapFocused]}>
          <TextInput
            style={styles.priceInput}
            placeholder="금액을 입력해주세요"
            placeholderTextColor="#BEBFC2"
            value={price}
            onChangeText={handlePriceChange}
            onFocus={() => setPriceFocused(true)}
            onBlur={() => setPriceFocused(false)}
            keyboardType="numeric"
          />
          {!!price && <Text style={styles.priceUnit}>원</Text>}
        </View>

        {/* 서비스 설명 */}
        <Text style={[styles.label, { marginTop: 28 }]}>서비스 설명</Text>
        <TextInput
          style={styles.multiInput}
          placeholder={"서비스 내용을 자세히 적어주세요\n(예: 작업 범위, 포함 항목 등)"}
          placeholderTextColor="#BEBFC2"
          value={description}
          onChangeText={setDescription}
          multiline
          maxLength={500}
          textAlignVertical="top"
        />

        {/* 서비스 사진 */}
        <Text style={[styles.label, { marginTop: 28 }]}>서비스 사진을 추가해주세요</Text>
        <View style={styles.photoRow}>
          {imageUrl ? (
            /* 선택된 사진 */
            <Pressable style={styles.photoSelected} onPress={openImagePicker} disabled={uploading}>
              <Image source={{ uri: imageUrl }} style={styles.photoPreview} resizeMode="cover" />
              <View style={styles.photoChangeBadge}>
                <Text style={styles.photoChangeBadgeText}>변경</Text>
              </View>
            </Pressable>
          ) : (
            /* 업로드 박스 */
            <Pressable style={styles.uploadBox} onPress={openImagePicker} disabled={uploading}>
              {uploading ? (
                <ActivityIndicator color={TEXT_SUB} />
              ) : (
                <>
                  <Image source={ICON_CAMERA} style={styles.cameraIcon} resizeMode="contain" />
                  <Text style={styles.uploadText}>사진 업로드</Text>
                </>
              )}
            </Pressable>
          )}
        </View>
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

  /* 헤더 — expert-profile.tsx와 동일 */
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

  pageTitle: {
    fontSize: 20,
    fontWeight: "700",
    color: TEXT_MAIN,
    marginBottom: 28,
    marginTop: 4,
  },

  label: {
    fontSize: 15,
    fontWeight: "700",
    color: TEXT_MAIN,
    marginBottom: 12,
  },

  /* 서비스명 */
  input: {
    borderWidth: 1,
    borderColor: BORDER,
    borderRadius: 12,
    paddingHorizontal: 16,
    paddingVertical: 15,
    fontSize: 15,
    color: TEXT_MAIN,
    outlineStyle: "none" as any,
  },

  /* 서비스 가격 */
  priceWrap: {
    flexDirection: "row",
    alignItems: "center",
    borderWidth: 1,
    borderColor: BORDER,
    borderRadius: 12,
    paddingHorizontal: 16,
    paddingVertical: 15,
  },
  priceWrapFocused: { borderColor: PRIMARY },
  priceInput: {
    flex: 1,
    fontSize: 15,
    color: TEXT_MAIN,
    padding: 0,
    margin: 0,
    outlineStyle: "none" as any,
  },
  priceUnit: { fontSize: 15, color: TEXT_MAIN, marginLeft: 4 },

  /* 서비스 설명 */
  multiInput: {
    borderWidth: 1,
    borderColor: BORDER,
    borderRadius: 12,
    padding: 16,
    fontSize: 14,
    color: TEXT_MAIN,
    lineHeight: 22,
    minHeight: 120,
    outlineStyle: "none" as any,
  },

  /* 사진 업로드 */
  photoRow: { flexDirection: "row", gap: 12 },
  uploadBox: {
    width: 90,
    height: 90,
    borderRadius: 12,
    backgroundColor: BG_UPLOAD,
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
  },
  cameraIcon: { width: 32, height: 32 },
  uploadText: { fontSize: 12, color: TEXT_SUB },

  photoSelected: {
    width: 90,
    height: 90,
    borderRadius: 12,
    overflow: "hidden",
  },
  photoPreview: { width: 90, height: 90 },
  photoChangeBadge: {
    position: "absolute",
    bottom: 4,
    right: 4,
    backgroundColor: "rgba(0,0,0,0.5)",
    borderRadius: 4,
    paddingHorizontal: 6,
    paddingVertical: 2,
  },
  photoChangeBadgeText: { fontSize: 10, color: "#fff" },

  /* FOOTER */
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
});
