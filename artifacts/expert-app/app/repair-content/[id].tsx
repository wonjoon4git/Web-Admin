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
import { hs, vs, ms, useResponsive } from "@/utils/responsive";
import { DesktopShell } from "@/components/DesktopShell";
import { getApiBaseUrl } from "@/utils/api";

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
  const BASE_URL = getApiBaseUrl();
  const { isDesktop } = useResponsive();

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

  const formBody = (
    <>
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
                <Pressable style={styles.removeBtn} onPress={() => removeImage(idx)} hitSlop={4}>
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
          <TouchableOpacity style={styles.uploadBtn} onPress={handlePickImage} activeOpacity={0.75}>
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
    </>
  );

  if (isDesktop) {
    return (
      <DesktopShell>
        <View style={dStyles.pageHeader}>
          <Pressable style={dStyles.backBtn} onPress={() => router.back()}>
            <Text style={dStyles.backText}>← 뒤로</Text>
          </Pressable>
          <Text style={dStyles.pageTitle}>수선 내용 작성</Text>
        </View>
        <View style={dStyles.card}>
          <Text style={dStyles.sectionHeading}>수선 내용을 입력해주세요</Text>
          {formBody}
          <TouchableOpacity
            style={[dStyles.submitBtn, (saving || uploadingCount > 0) && { opacity: 0.55 }]}
            onPress={handleSave}
            disabled={saving || uploadingCount > 0}
            activeOpacity={0.85}
          >
            {saving
              ? <ActivityIndicator size="small" color="#fff" />
              : <Text style={dStyles.submitBtnText}>입력완료</Text>
            }
          </TouchableOpacity>
        </View>
      </DesktopShell>
    );
  }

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
    paddingHorizontal: hs(20),
    paddingVertical: vs(14),
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: BORDER,
  },
  headerSide: { width: hs(28), alignItems: "flex-end" },
  headerTitle: { fontSize: ms(16), fontWeight: "600", color: "#111" },
  closeText: { fontSize: ms(16), color: TEXT_MAIN },
  body: { padding: hs(20) },
  pageTitle: { fontSize: ms(20), fontWeight: "700", color: TEXT_MAIN, marginBottom: vs(24) },
  section: { marginBottom: vs(28) },
  sectionLabel: { fontSize: ms(15), fontWeight: "600", color: TEXT_MAIN, marginBottom: vs(12) },
  textArea: {
    borderWidth: 1,
    borderColor: "#E0E0E0",
    borderRadius: hs(10),
    padding: hs(14),
    fontSize: ms(14),
    color: TEXT_MAIN,
    minHeight: vs(140),
    lineHeight: ms(22),
  },
  imageGrid: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: hs(8),
    marginBottom: vs(12),
  },
  imageCell: {
    width: THUMB,
    height: THUMB,
    borderRadius: hs(8),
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
    top: vs(4),
    right: hs(4),
    width: hs(22),
    height: hs(22),
    borderRadius: hs(11),
    backgroundColor: "rgba(0,0,0,0.55)",
    alignItems: "center",
    justifyContent: "center",
  },
  removeBtnText: { color: "#fff", fontSize: ms(11), fontWeight: "700" },
  uploadBtn: {
    width: hs(110),
    height: vs(100),
    borderRadius: hs(10),
    backgroundColor: GRAY_BG,
    alignItems: "center",
    justifyContent: "center",
    gap: vs(4),
  },
  uploadIconCircle: {
    width: hs(32),
    height: hs(32),
    borderRadius: hs(16),
    backgroundColor: "#C8EDD8",
    alignItems: "center",
    justifyContent: "center",
  },
  uploadIconPlus: { fontSize: ms(20), color: PRIMARY, lineHeight: ms(24) },
  uploadBtnLabel: { fontSize: ms(13), color: TEXT_SUB, marginTop: vs(2) },
  uploadBtnCount: { fontSize: ms(12), color: TEXT_SUB },
  maxReached: { fontSize: ms(13), color: TEXT_SUB, marginTop: vs(4) },
  footer: {
    position: "absolute",
    bottom: 0,
    left: 0,
    right: 0,
    backgroundColor: "#fff",
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: BORDER,
    paddingTop: vs(12),
    paddingHorizontal: hs(16),
  },
  saveBtn: {
    backgroundColor: PRIMARY,
    borderRadius: hs(12),
    paddingVertical: vs(16),
    alignItems: "center",
  },
  saveBtnDisabled: { backgroundColor: "#A8DFC0" },
  saveBtnText: { color: "#fff", fontSize: ms(16), fontWeight: "700" },
});

const dStyles = StyleSheet.create({
  pageHeader: { flexDirection: "row", alignItems: "center", gap: 16, marginBottom: 28 },
  backBtn: { padding: 4 },
  backText: { fontSize: 15, color: PRIMARY, fontWeight: "600" },
  pageTitle: { fontSize: 26, fontWeight: "800", color: "#111", flex: 1 },
  card: {
    backgroundColor: "#fff",
    borderRadius: 20,
    borderWidth: 1,
    borderColor: "#E0E2E6",
    padding: 36,
    maxWidth: 600,
    alignSelf: "stretch" as any,
  },
  sectionHeading: { fontSize: 20, fontWeight: "700", color: "#111", marginBottom: 20 },
  submitBtn: {
    backgroundColor: PRIMARY,
    borderRadius: 12,
    paddingVertical: 16,
    alignItems: "center",
    marginTop: 24,
  },
  submitBtnText: { color: "#fff", fontSize: 16, fontWeight: "700" },
});
