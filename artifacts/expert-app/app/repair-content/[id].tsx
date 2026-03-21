import React, { useCallback, useEffect, useRef, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  Image,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from "react-native";
import { useLocalSearchParams, useRouter } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useAuth } from "../../contexts/AuthContext";

const PRIMARY = "#2DB25E";
const GRAY_BG = "#F5F5F5";
const BORDER = "#EBEBEB";
const TEXT_MAIN = "#111111";
const TEXT_SUB = "#888888";

export default function RepairContentScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { token } = useAuth();
  const BASE_URL = `https://${process.env.EXPO_PUBLIC_DOMAIN}/api/app`;

  const [initialLoading, setInitialLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [content, setContent] = useState("");
  const [imageUrls, setImageUrls] = useState<string[]>([]);
  const [uploadingCount, setUploadingCount] = useState(0);

  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const fetchReservation = useCallback(async () => {
    if (!token) { setInitialLoading(false); return; }
    try {
      const res = await fetch(`${BASE_URL}/expert/reservations/${id}`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (!res.ok) throw new Error("Not found");
      const data = await res.json();
      setContent(data.repairContent ?? "");
      setImageUrls(data.repairImageUrls ?? []);
    } catch {
      Alert.alert("오류", "예약 정보를 불러올 수 없습니다.");
    } finally {
      setInitialLoading(false);
    }
  }, [id, token, BASE_URL]);

  useEffect(() => { fetchReservation(); }, [fetchReservation]);

  const handlePickImage = () => {
    const total = imageUrls.length + uploadingCount;
    if (total >= 10) {
      Alert.alert("알림", "최대 10장까지 첨부할 수 있습니다.");
      return;
    }
    if (Platform.OS === "web") {
      if (!fileInputRef.current) {
        const input = document.createElement("input");
        input.type = "file";
        input.accept = "image/*";
        input.multiple = true;
        fileInputRef.current = input;
      }
      fileInputRef.current.value = "";
      fileInputRef.current.onchange = (e) => {
        const files = Array.from((e.target as HTMLInputElement).files ?? []);
        const remaining = 10 - imageUrls.length - uploadingCount;
        files.slice(0, remaining).forEach((file) => uploadFile(file));
      };
      fileInputRef.current.click();
    } else {
      Alert.alert("알림", "모바일 이미지 업로드는 준비 중입니다.");
    }
  };

  const uploadFile = (file: File) => {
    setUploadingCount((prev) => prev + 1);
    const reader = new FileReader();
    reader.onload = async (evt) => {
      const dataUrl = evt.target?.result as string;
      const base64 = dataUrl.split(",")[1];
      try {
        const res = await fetch(`${BASE_URL}/expert/upload`, {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${token}`,
          },
          body: JSON.stringify({ data: base64, mimeType: file.type }),
        });
        if (!res.ok) throw new Error("upload failed");
        const { url } = await res.json();
        setImageUrls((prev) => [...prev, url]);
      } catch {
        Alert.alert("오류", "이미지 업로드에 실패했습니다.");
      } finally {
        setUploadingCount((prev) => prev - 1);
      }
    };
    reader.readAsDataURL(file);
  };

  const removeImage = (index: number) => {
    setImageUrls((prev) => prev.filter((_, i) => i !== index));
  };

  const handleSave = async () => {
    if (!content.trim()) {
      Alert.alert("알림", "작업 내용을 입력해주세요.");
      return;
    }
    if (uploadingCount > 0) {
      Alert.alert("알림", "사진 업로드 중입니다. 잠시 후 다시 시도해주세요.");
      return;
    }
    setSaving(true);
    try {
      const res = await fetch(`${BASE_URL}/expert/reservations/${id}/repair-result`, {
        method: "PUT",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ content: content.trim(), imageUrls }),
      });
      if (!res.ok) throw new Error("save failed");
      router.back();
    } catch {
      Alert.alert("오류", "저장에 실패했습니다. 다시 시도해주세요.");
    } finally {
      setSaving(false);
    }
  };

  if (initialLoading) {
    return (
      <View style={styles.center}>
        <ActivityIndicator size="large" color={PRIMARY} />
      </View>
    );
  }

  const totalImages = imageUrls.length + uploadingCount;

  return (
    <View style={[styles.container, { paddingTop: insets.top }]}>
      <View style={styles.header}>
        <View style={styles.headerSide} />
        <Text style={styles.headerTitle}>수선 내용 작성</Text>
        <Pressable onPress={() => router.back()} hitSlop={12} style={styles.headerSide}>
          <Text style={styles.closeText}>✕</Text>
        </Pressable>
      </View>

      <ScrollView
        contentContainerStyle={styles.body}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
      >
        <Text style={styles.pageTitle}>수선 내용을 입력해주세요</Text>

        <View style={styles.section}>
          <Text style={styles.sectionLabel}>작업 내용을 입력해주세요</Text>
          <TextInput
            style={styles.textArea}
            multiline
            placeholder={"어떤 작업을 진행했는지 간단히 작성해주세요\n(예: 기장 수선, 박음질 보강 등)"}
            placeholderTextColor="#CCCCCC"
            value={content}
            onChangeText={setContent}
            textAlignVertical="top"
          />
        </View>

        <View style={styles.section}>
          <Text style={styles.sectionLabel}>작업 사진을 추가해주세요</Text>

          {imageUrls.length > 0 && (
            <View style={styles.imageGrid}>
              {imageUrls.map((url, idx) => (
                <View key={url + idx} style={styles.imageCell}>
                  <Image source={{ uri: url }} style={styles.thumbImage} resizeMode="cover" />
                  <Pressable
                    style={styles.removeBtn}
                    onPress={() => removeImage(idx)}
                    hitSlop={4}
                  >
                    <Text style={styles.removeBtnText}>✕</Text>
                  </Pressable>
                </View>
              ))}
              {Array.from({ length: uploadingCount }).map((_, i) => (
                <View key={`up-${i}`} style={[styles.imageCell, styles.uploadingCell]}>
                  <ActivityIndicator size="small" color={PRIMARY} />
                </View>
              ))}
            </View>
          )}

          {totalImages < 10 ? (
            <TouchableOpacity
              style={styles.uploadBtn}
              onPress={handlePickImage}
              activeOpacity={0.75}
            >
              <View style={styles.uploadIconCircle}>
                <Text style={styles.uploadIconPlus}>+</Text>
              </View>
              <Text style={styles.uploadBtnLabel}>사진 업로드</Text>
              <Text style={styles.uploadBtnCount}>{totalImages}/10</Text>
            </TouchableOpacity>
          ) : (
            <Text style={styles.maxReached}>최대 10장이 첨부되었습니다.</Text>
          )}
        </View>

        <View style={{ height: 120 }} />
      </ScrollView>

      <View style={[styles.footer, { paddingBottom: Math.max(insets.bottom, 16) }]}>
        <TouchableOpacity
          style={[styles.saveBtn, (saving || uploadingCount > 0) && styles.saveBtnDisabled]}
          onPress={handleSave}
          disabled={saving || uploadingCount > 0}
          activeOpacity={0.85}
        >
          {saving ? (
            <ActivityIndicator size="small" color="#fff" />
          ) : (
            <Text style={styles.saveBtnText}>입력완료</Text>
          )}
        </TouchableOpacity>
      </View>
    </View>
  );
}

const THUMB = 88;

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: "#fff" },
  center: { flex: 1, alignItems: "center", justifyContent: "center" },
  header: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 20,
    paddingVertical: 14,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: BORDER,
  },
  headerSide: { width: 28, alignItems: "flex-end" },
  headerTitle: { fontSize: 16, fontWeight: "600", color: "#111" },
  closeText: { fontSize: 16, color: TEXT_MAIN },
  body: { padding: 20 },
  pageTitle: { fontSize: 20, fontWeight: "700", color: TEXT_MAIN, marginBottom: 24 },
  section: { marginBottom: 28 },
  sectionLabel: { fontSize: 15, fontWeight: "600", color: TEXT_MAIN, marginBottom: 12 },
  textArea: {
    borderWidth: 1,
    borderColor: "#E0E0E0",
    borderRadius: 10,
    padding: 14,
    fontSize: 14,
    color: TEXT_MAIN,
    minHeight: 140,
    lineHeight: 22,
  },
  imageGrid: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 8,
    marginBottom: 12,
  },
  imageCell: {
    width: THUMB,
    height: THUMB,
    borderRadius: 8,
    overflow: "hidden",
    position: "relative",
  },
  thumbImage: { width: "100%", height: "100%" },
  uploadingCell: {
    backgroundColor: GRAY_BG,
    alignItems: "center",
    justifyContent: "center",
  },
  removeBtn: {
    position: "absolute",
    top: 4,
    right: 4,
    width: 22,
    height: 22,
    borderRadius: 11,
    backgroundColor: "rgba(0,0,0,0.55)",
    alignItems: "center",
    justifyContent: "center",
  },
  removeBtnText: { color: "#fff", fontSize: 11, fontWeight: "700" },
  uploadBtn: {
    width: 110,
    height: 100,
    borderRadius: 10,
    backgroundColor: GRAY_BG,
    alignItems: "center",
    justifyContent: "center",
    gap: 4,
  },
  uploadIconCircle: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: "#C8EDD8",
    alignItems: "center",
    justifyContent: "center",
  },
  uploadIconPlus: { fontSize: 20, color: PRIMARY, lineHeight: 24 },
  uploadBtnLabel: { fontSize: 13, color: TEXT_SUB, marginTop: 2 },
  uploadBtnCount: { fontSize: 12, color: TEXT_SUB },
  maxReached: { fontSize: 13, color: TEXT_SUB, marginTop: 4 },
  footer: {
    position: "absolute",
    bottom: 0,
    left: 0,
    right: 0,
    backgroundColor: "#fff",
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: BORDER,
    paddingTop: 12,
    paddingHorizontal: 16,
  },
  saveBtn: {
    backgroundColor: PRIMARY,
    borderRadius: 12,
    paddingVertical: 16,
    alignItems: "center",
  },
  saveBtnDisabled: { backgroundColor: "#A8DFC0" },
  saveBtnText: { color: "#fff", fontSize: 16, fontWeight: "700" },
});
