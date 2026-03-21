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
import { useAuth } from "../../contexts/AuthContext";

const PRIMARY = "#2DB25E";
const GRAY_BG = "#F5F5F5";
const BORDER = "#E0E0E0";
const TEXT_MAIN = "#111111";
const TEXT_SUB = "#888888";

interface Reservation {
  id: number;
  serviceTitle: string;
  customerName: string;
  customerPhone?: string;
  repairContent?: string;
  repairImageUrls?: string[];
}

export default function RepairResultScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const { token } = useAuth();
  const BASE_URL = `https://${process.env.EXPO_PUBLIC_DOMAIN}/api/app`;

  const [reservation, setReservation] = useState<Reservation | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  const [serviceOpen, setServiceOpen] = useState(false);
  const [customerOpen, setCustomerOpen] = useState(false);

  const [content, setContent] = useState("");
  const [imageUrls, setImageUrls] = useState<string[]>([]);
  const [uploadingCount, setUploadingCount] = useState(0);

  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const fetchReservation = useCallback(async () => {
    if (!token) { setLoading(false); return; }
    try {
      const res = await fetch(`${BASE_URL}/expert/reservations/${id}`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (!res.ok) throw new Error("Not found");
      const data = await res.json();
      setReservation(data);
      setContent(data.repairContent ?? "");
      setImageUrls(data.repairImageUrls ?? []);
    } catch {
      Alert.alert("오류", "예약 정보를 불러올 수 없습니다.");
    } finally {
      setLoading(false);
    }
  }, [id, token, BASE_URL]);

  useEffect(() => { fetchReservation(); }, [fetchReservation]);

  const handlePickImage = () => {
    if (imageUrls.length + uploadingCount >= 10) {
      Alert.alert("알림", "최대 10장까지 첨부할 수 있습니다.");
      return;
    }
    if (Platform.OS === "web") {
      if (!fileInputRef.current) {
        const input = document.createElement("input");
        input.type = "file";
        input.accept = "image/*";
        input.multiple = true;
        input.onchange = (e) => {
          const files = Array.from((e.target as HTMLInputElement).files ?? []);
          const remaining = 10 - imageUrls.length - uploadingCount;
          const toUpload = files.slice(0, remaining);
          toUpload.forEach((file) => uploadFile(file));
        };
        fileInputRef.current = input;
      }
      fileInputRef.current.value = "";
      fileInputRef.current.onchange = (e) => {
        const files = Array.from((e.target as HTMLInputElement).files ?? []);
        const remaining = 10 - imageUrls.length - uploadingCount;
        const toUpload = files.slice(0, remaining);
        toUpload.forEach((file) => uploadFile(file));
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
      const mimeType = file.type;
      try {
        const res = await fetch(`${BASE_URL}/expert/upload`, {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${token}`,
          },
          body: JSON.stringify({ data: base64, mimeType }),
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
      Alert.alert("알림", "수선 내용을 입력해주세요.");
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
      Alert.alert("완료", "수선 결과가 저장되었습니다.", [
        { text: "확인", onPress: () => router.back() },
      ]);
    } catch {
      Alert.alert("오류", "저장에 실패했습니다. 다시 시도해주세요.");
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return (
      <View style={styles.center}>
        <ActivityIndicator size="large" color={PRIMARY} />
      </View>
    );
  }

  const totalImages = imageUrls.length + uploadingCount;

  return (
    <View style={styles.container}>
      <View style={styles.header}>
        <Pressable onPress={() => router.back()} hitSlop={8} style={styles.closeBtn}>
          <Text style={styles.closeText}>✕</Text>
        </Pressable>
        <Text style={styles.headerTitle}>수선 결과 입력</Text>
        <View style={{ width: 36 }} />
      </View>

      <ScrollView contentContainerStyle={styles.body} showsVerticalScrollIndicator={false}>
        <Text style={styles.pageTitle}>수선 결과를 입력해주세요</Text>

        <View style={styles.card}>
          <TouchableOpacity
            style={styles.sectionRow}
            onPress={() => setServiceOpen((o) => !o)}
            activeOpacity={0.7}
          >
            <View style={styles.sectionLeft}>
              <Image
                source={require("../../assets/images/expert-icon-service.png")}
                style={styles.sectionIcon}
                resizeMode="contain"
              />
              <Text style={styles.sectionTitle}>요청 서비스</Text>
            </View>
            <Text style={styles.chevron}>{serviceOpen ? "▲" : "▼"}</Text>
          </TouchableOpacity>
          {serviceOpen && (
            <View style={styles.sectionContent}>
              <Text style={styles.sectionValue}>{reservation?.serviceTitle ?? "-"}</Text>
            </View>
          )}
        </View>

        <View style={styles.card}>
          <TouchableOpacity
            style={styles.sectionRow}
            onPress={() => setCustomerOpen((o) => !o)}
            activeOpacity={0.7}
          >
            <View style={styles.sectionLeft}>
              <Image
                source={require("../../assets/images/expert-icon-person.png")}
                style={styles.sectionIcon}
                resizeMode="contain"
              />
              <Text style={styles.sectionTitle}>예약자 정보</Text>
            </View>
            <Text style={styles.chevron}>{customerOpen ? "▲" : "▼"}</Text>
          </TouchableOpacity>
          {customerOpen && (
            <View style={styles.sectionContent}>
              <View style={styles.infoRow}>
                <Text style={styles.infoLabel}>예약자</Text>
                <Text style={styles.infoValue}>{reservation?.customerName ?? "-"}</Text>
              </View>
              {reservation?.customerPhone ? (
                <View style={styles.infoRow}>
                  <Text style={styles.infoLabel}>연락처</Text>
                  <Text style={styles.infoValue}>{reservation.customerPhone}</Text>
                </View>
              ) : null}
            </View>
          )}
        </View>

        <View style={styles.card}>
          <View style={styles.sectionRow}>
            <View style={styles.sectionLeft}>
              <Image
                source={require("../../assets/images/expert-icon-scissors.png")}
                style={styles.sectionIcon}
                resizeMode="contain"
              />
              <Text style={styles.sectionTitle}>수선 내용</Text>
            </View>
          </View>
          <View style={styles.sectionContent}>
            <TextInput
              style={styles.textArea}
              multiline
              numberOfLines={5}
              placeholder="수선 내용을 입력해주세요"
              placeholderTextColor={TEXT_SUB}
              value={content}
              onChangeText={setContent}
              textAlignVertical="top"
            />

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
                <View key={`uploading-${i}`} style={[styles.imageCell, styles.uploadingCell]}>
                  <ActivityIndicator size="small" color={PRIMARY} />
                </View>
              ))}

              {totalImages < 10 && (
                <Pressable style={styles.addImageBtn} onPress={handlePickImage}>
                  <Text style={styles.addImagePlus}>+</Text>
                  <Text style={styles.addImageCount}>{totalImages}/10</Text>
                </Pressable>
              )}
            </View>
            {totalImages >= 10 && (
              <Text style={styles.maxReached}>최대 10장이 첨부되었습니다.</Text>
            )}
          </View>
        </View>

        <View style={{ height: 100 }} />
      </ScrollView>

      <View style={styles.footer}>
        <TouchableOpacity
          style={[styles.saveBtn, saving && styles.saveBtnDisabled]}
          onPress={handleSave}
          disabled={saving || uploadingCount > 0}
          activeOpacity={0.85}
        >
          {saving ? (
            <ActivityIndicator size="small" color="#fff" />
          ) : (
            <Text style={styles.saveBtnText}>완료</Text>
          )}
        </TouchableOpacity>
      </View>
    </View>
  );
}

const THUMB = 90;

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: "#fff" },
  center: { flex: 1, alignItems: "center", justifyContent: "center" },
  header: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 16,
    paddingTop: 52,
    paddingBottom: 14,
    borderBottomWidth: 1,
    borderBottomColor: BORDER,
    backgroundColor: "#fff",
  },
  closeBtn: { width: 36, height: 36, alignItems: "center", justifyContent: "center" },
  closeText: { fontSize: 18, color: TEXT_MAIN },
  headerTitle: { fontSize: 17, fontWeight: "700", color: TEXT_MAIN },
  body: { padding: 20, gap: 12 },
  pageTitle: { fontSize: 20, fontWeight: "700", color: TEXT_MAIN, marginBottom: 8 },
  card: {
    backgroundColor: "#fff",
    borderRadius: 12,
    borderWidth: 1,
    borderColor: BORDER,
    overflow: "hidden",
  },
  sectionRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 16,
    paddingVertical: 16,
  },
  sectionLeft: { flexDirection: "row", alignItems: "center", gap: 10 },
  sectionIcon: { width: 22, height: 22 },
  sectionTitle: { fontSize: 15, fontWeight: "600", color: TEXT_MAIN },
  chevron: { fontSize: 12, color: TEXT_SUB },
  sectionContent: {
    paddingHorizontal: 16,
    paddingBottom: 16,
    gap: 8,
    borderTopWidth: 1,
    borderTopColor: GRAY_BG,
  },
  sectionValue: { fontSize: 14, color: TEXT_MAIN, paddingTop: 4 },
  infoRow: { flexDirection: "row", alignItems: "center", gap: 12, paddingTop: 4 },
  infoLabel: { fontSize: 13, color: TEXT_SUB, width: 50 },
  infoValue: { fontSize: 14, color: TEXT_MAIN, flex: 1 },
  textArea: {
    backgroundColor: GRAY_BG,
    borderRadius: 8,
    padding: 12,
    fontSize: 14,
    color: TEXT_MAIN,
    minHeight: 120,
    marginTop: 4,
  },
  imageGrid: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 8,
    marginTop: 4,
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
  addImageBtn: {
    width: THUMB,
    height: THUMB,
    borderRadius: 8,
    borderWidth: 1.5,
    borderColor: BORDER,
    borderStyle: "dashed",
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: GRAY_BG,
  },
  addImagePlus: { fontSize: 24, color: TEXT_SUB, lineHeight: 28 },
  addImageCount: { fontSize: 12, color: TEXT_SUB, marginTop: 2 },
  maxReached: { fontSize: 12, color: TEXT_SUB, textAlign: "center" },
  footer: {
    position: "absolute",
    bottom: 0,
    left: 0,
    right: 0,
    backgroundColor: "#fff",
    borderTopWidth: 1,
    borderTopColor: BORDER,
    padding: 16,
    paddingBottom: 32,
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
