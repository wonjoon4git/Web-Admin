import React, { useRef, useState } from "react";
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
import { hs, vs, ms } from "@/utils/responsive";
import { getApiBaseUrl } from "@/utils/api";

const PRIMARY = "#2DB25E";
const TEXT_MAIN = "#111111";
const TEXT_SUB = "#888888";
const BORDER = "#E0E2E6";
const ERROR = "#E53935";
const MAX_PHOTOS = 10;

const ICON_CAMERA = require("../assets/images/icon-photo-upload.png");

const BASE_URL = getApiBaseUrl();

export default function ReviewDisputeScreen() {
  const insets = useSafeAreaInsets();
  const { token } = useAuth();
  const { reviewId } = useLocalSearchParams<{ reviewId: string }>();

  const [title, setTitle] = useState("");
  const [content, setContent] = useState("");
  const [photos, setPhotos] = useState<string[]>([]);
  const [uploading, setUploading] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState("");

  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const goBack = () => {
    if (router.canGoBack()) router.back();
    else router.replace("/reviews");
  };

  const openPhotoPicker = () => {
    if (Platform.OS !== "web") return;
    if (photos.length >= MAX_PHOTOS) return;
    if (!fileInputRef.current) {
      const el = document.createElement("input");
      el.type = "file";
      el.accept = "image/*";
      el.multiple = true;
      fileInputRef.current = el;
    }
    fileInputRef.current.value = "";
    fileInputRef.current.onchange = async (e) => {
      const files = Array.from((e.target as HTMLInputElement).files ?? []);
      if (!files.length) return;
      setUploading(true);
      try {
        const remaining = MAX_PHOTOS - photos.length;
        const toUpload = files.slice(0, remaining);
        const urls: string[] = [];
        for (const file of toUpload) {
          await new Promise<void>((resolve) => {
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
                  urls.push(url);
                }
              } finally {
                resolve();
              }
            };
            reader.readAsDataURL(file);
          });
        }
        setPhotos((prev) => [...prev, ...urls]);
      } finally {
        setUploading(false);
      }
    };
    fileInputRef.current.click();
  };

  const removePhoto = (index: number) => {
    setPhotos((prev) => prev.filter((_, i) => i !== index));
  };

  const handleSubmit = async () => {
    setErrorMsg("");
    if (!title.trim()) {
      setErrorMsg("요청 제목을 입력해주세요.");
      return;
    }
    if (!content.trim()) {
      setErrorMsg("상세 내용을 입력해주세요.");
      return;
    }
    if (!reviewId) return;
    setSubmitting(true);
    try {
      const res = await fetch(`${BASE_URL}/expert/reviews/${reviewId}/dispute`, {
        method: "POST",
        headers: {
          Authorization: `Bearer ${token}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ title: title.trim(), content: content.trim(), photos }),
      });
      if (!res.ok) {
        const err = await res.json().catch(() => ({})) as { error?: string };
        setErrorMsg(err.error || "요청에 실패했습니다.");
        return;
      }
      goBack();
    } catch {
      setErrorMsg("네트워크 오류가 발생했습니다.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <View style={[styles.container, { paddingTop: insets.top }]}>
      {/* HEADER — expert-profile.tsx와 동일한 구조 (X 버튼) */}
      <View style={styles.header}>
        <View style={styles.headerSide} />
        <Text style={styles.headerTitle}>검토 요청</Text>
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
        <Text style={styles.pageTitle}>검토가 필요한 내용을 작성해주세요</Text>

        {/* 요청 제목 */}
        <Text style={styles.label}>요청 제목</Text>
        <TextInput
          style={styles.singleInput}
          placeholder="어떤 부분을 검토 요청하시나요?"
          placeholderTextColor="#C0C2C6"
          value={title}
          onChangeText={setTitle}
          maxLength={100}
          returnKeyType="next"
        />

        {/* 상세 내용 */}
        <Text style={[styles.label, { marginTop: 24 }]}>상세 내용</Text>
        <TextInput
          style={styles.multiInput}
          placeholder={
            "검토가 필요한 이유를 자세히 적어주세요\n(예: 실제 작업 내용과 다른 리뷰, 사실과 다른 내용 등)"
          }
          placeholderTextColor="#C0C2C6"
          value={content}
          onChangeText={setContent}
          multiline
          maxLength={1000}
          textAlignVertical="top"
        />

        {/* 첨부파일 */}
        <Text style={[styles.label, { marginTop: 24 }]}>첨부파일을 추가해주세요</Text>
        <View style={styles.photosGrid}>
          {/* 업로드된 사진들 */}
          {photos.map((uri, i) => (
            <View key={i} style={styles.photoThumb}>
              <Image source={{ uri }} style={styles.thumbImg} resizeMode="cover" />
              <Pressable style={styles.removeBtn} onPress={() => removePhoto(i)} hitSlop={8}>
                <Text style={styles.removeText}>✕</Text>
              </Pressable>
            </View>
          ))}

          {/* 추가 버튼 */}
          {photos.length < MAX_PHOTOS && (
            <Pressable
              style={styles.uploadBtn}
              onPress={openPhotoPicker}
              disabled={uploading}
            >
              {uploading ? (
                <ActivityIndicator color={TEXT_SUB} />
              ) : (
                <>
                  <Image source={ICON_CAMERA} style={styles.cameraIcon} resizeMode="contain" />
                  <Text style={styles.uploadLabel}>사진 업로드</Text>
                  <Text style={styles.uploadCount}>{photos.length}/{MAX_PHOTOS}</Text>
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
            <Text style={styles.submitText}>요청하기</Text>
          )}
        </Pressable>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: "#fff" },

  /* 헤더 — expert-profile.tsx와 동일 */
  header: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: hs(16),
    paddingVertical: vs(14),
  },
  headerSide: { width: hs(32), alignItems: "flex-end" },
  headerTitle: { fontSize: ms(16), fontWeight: "600", color: TEXT_MAIN },
  closeText: { fontSize: ms(18), color: "#555" },

  scroll: { flex: 1 },

  pageTitle: {
    fontSize: ms(20),
    fontWeight: "700",
    color: TEXT_MAIN,
    marginBottom: vs(28),
    marginTop: vs(4),
  },
  label: {
    fontSize: ms(15),
    fontWeight: "700",
    color: TEXT_MAIN,
    marginBottom: vs(10),
  },

  singleInput: {
    borderWidth: 1,
    borderColor: BORDER,
    borderRadius: hs(12),
    paddingHorizontal: hs(14),
    paddingVertical: vs(14),
    fontSize: ms(14),
    color: TEXT_MAIN,
    outlineStyle: "none" as any,
  },

  multiInput: {
    borderWidth: 1,
    borderColor: BORDER,
    borderRadius: hs(12),
    padding: hs(14),
    fontSize: ms(14),
    color: TEXT_MAIN,
    lineHeight: ms(22),
    minHeight: vs(140),
    outlineStyle: "none" as any,
  },

  /* 사진 그리드 */
  photosGrid: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: hs(10),
  },
  uploadBtn: {
    width: hs(90),
    height: hs(90),
    borderRadius: hs(12),
    backgroundColor: "#F5F6F8",
    alignItems: "center",
    justifyContent: "center",
    gap: vs(4),
  },
  cameraIcon: { width: hs(28), height: hs(28) },
  uploadLabel: { fontSize: ms(12), color: TEXT_SUB },
  uploadCount: { fontSize: ms(11), color: "#AAAAAA" },

  photoThumb: {
    width: hs(90),
    height: hs(90),
    borderRadius: hs(12),
    overflow: "visible",
  },
  thumbImg: {
    width: hs(90),
    height: hs(90),
    borderRadius: hs(12),
    backgroundColor: "#E4E6EA",
  },
  removeBtn: {
    position: "absolute",
    top: -8,
    right: -8,
    width: hs(22),
    height: hs(22),
    borderRadius: hs(11),
    backgroundColor: "#555",
    alignItems: "center",
    justifyContent: "center",
  },
  removeText: { fontSize: ms(10), color: "#fff", lineHeight: ms(14) },

  /* FOOTER */
  footer: {
    paddingHorizontal: hs(20),
    paddingTop: vs(12),
    backgroundColor: "#fff",
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: "#EBEBEB",
  },
  errorText: {
    fontSize: ms(13),
    color: ERROR,
    marginBottom: vs(8),
    textAlign: "center",
  },
  submitBtn: {
    backgroundColor: PRIMARY,
    borderRadius: hs(14),
    paddingVertical: vs(16),
    alignItems: "center",
  },
  submitText: { fontSize: ms(16), fontWeight: "700", color: "#fff" },
});
