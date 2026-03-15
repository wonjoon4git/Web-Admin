import React, { useState, useRef } from "react";
import {
  View,
  Text,
  StyleSheet,
  Pressable,
  TextInput,
  Alert,
  ActivityIndicator,
  ScrollView,
  Image,
  Platform,
} from "react-native";
import { router, useLocalSearchParams } from "expo-router";
import { Feather } from "@expo/vector-icons";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import * as ImagePicker from "expo-image-picker";
import { apiFetch } from "@/lib/api";
import Colors from "@/constants/colors";

const C = Colors.light;
const MAX_PHOTOS = 5;

async function uploadPhoto(uri: string, type: string, name: string): Promise<string> {
  const { uploadURL, objectPath } = await apiFetch<{ uploadURL: string; objectPath: string }>(
    "/storage/uploads/request-url",
    {
      method: "POST",
      body: JSON.stringify({ name, size: 0, contentType: type }),
    }
  );

  if (Platform.OS === "web") {
    const res = await fetch(uri);
    const blob = await res.blob();
    await fetch(uploadURL, {
      method: "PUT",
      headers: { "Content-Type": type },
      body: blob,
    });
  } else {
    const formData = new FormData();
    formData.append("file", { uri, name, type } as unknown as Blob);
    await fetch(uploadURL, {
      method: "PUT",
      headers: { "Content-Type": type },
      body: formData,
    });
  }

  return objectPath;
}

export default function ReviewScreen() {
  const insets = useSafeAreaInsets();
  const { reservationId } = useLocalSearchParams<{ reservationId: string }>();
  const [rating, setRating] = useState(5);
  const [comment, setComment] = useState("");
  const [photos, setPhotos] = useState<{ uri: string; objectPath?: string }[]>([]);
  const [uploading, setUploading] = useState(false);
  const [loading, setLoading] = useState(false);

  const pickPhoto = async () => {
    if (photos.length >= MAX_PHOTOS) {
      Alert.alert("알림", `사진은 최대 ${MAX_PHOTOS}장까지 첨부할 수 있습니다.`);
      return;
    }

    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ImagePicker.MediaTypeOptions.Images,
      quality: 0.8,
      allowsMultipleSelection: false,
    });

    if (result.canceled || !result.assets || result.assets.length === 0) return;

    const asset = result.assets[0];
    const uri = asset.uri;
    const mimeType = asset.mimeType || "image/jpeg";
    const fileName = asset.fileName || `photo_${Date.now()}.jpg`;

    setUploading(true);
    try {
      const objectPath = await uploadPhoto(uri, mimeType, fileName);
      setPhotos((prev) => [...prev, { uri, objectPath }]);
    } catch {
      Alert.alert("오류", "사진 업로드에 실패했습니다. 다시 시도해주세요.");
    } finally {
      setUploading(false);
    }
  };

  const removePhoto = (index: number) => {
    setPhotos((prev) => prev.filter((_, i) => i !== index));
  };

  const handleSubmit = async () => {
    setLoading(true);
    try {
      const photoPaths = photos.map((p) => p.objectPath).filter(Boolean) as string[];
      await apiFetch("/reviews", {
        method: "POST",
        body: JSON.stringify({
          reservationId: Number(reservationId),
          rating,
          content: comment.trim() || null,
          photos: photoPaths,
        }),
      });
      Alert.alert("완료", "리뷰가 등록되었습니다.", [
        { text: "확인", onPress: () => router.back() },
      ]);
    } catch (e: any) {
      Alert.alert("오류", e.message || "리뷰 등록에 실패했습니다.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <View style={[styles.container, { paddingTop: insets.top }]}>
      <View style={styles.header}>
        <Pressable onPress={() => router.back()} style={styles.backBtn}>
          <Feather name="arrow-left" size={22} color={C.text} />
        </Pressable>
        <Text style={styles.headerTitle}>리뷰 작성</Text>
      </View>

      <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        <Text style={styles.label}>별점</Text>
        <View style={styles.starsRow}>
          {[1, 2, 3, 4, 5].map((s) => (
            <Pressable key={s} onPress={() => setRating(s)} style={styles.starBtn}>
              <Feather name="star" size={32} color={s <= rating ? "#F59E0B" : C.border} />
            </Pressable>
          ))}
        </View>

        <Text style={styles.label}>리뷰</Text>
        <TextInput
          style={styles.textArea}
          placeholder="수선 서비스는 어떠셨나요? 솔직한 리뷰를 남겨주세요. (선택사항)"
          placeholderTextColor={C.textTertiary}
          value={comment}
          onChangeText={setComment}
          multiline
          numberOfLines={5}
          textAlignVertical="top"
        />

        <View style={styles.photoSection}>
          <View style={styles.photoLabelRow}>
            <Text style={styles.label}>사진 첨부</Text>
            <Text style={styles.photoCount}>{photos.length}/{MAX_PHOTOS}</Text>
          </View>
          <Text style={styles.photoHint}>수선 전/후 사진을 첨부하면 다른 이용자에게 도움이 됩니다.</Text>

          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.photoRow}>
            {photos.map((photo, index) => (
              <View key={index} style={styles.photoItem}>
                <Image source={{ uri: photo.uri }} style={styles.photoThumb} />
                <Pressable style={styles.photoRemoveBtn} onPress={() => removePhoto(index)}>
                  <Feather name="x" size={14} color="#fff" />
                </Pressable>
              </View>
            ))}
            {photos.length < MAX_PHOTOS && (
              <Pressable
                style={[styles.photoAddBtn, uploading && { opacity: 0.5 }]}
                onPress={pickPhoto}
                disabled={uploading}
              >
                {uploading ? (
                  <ActivityIndicator color={C.primary} size="small" />
                ) : (
                  <>
                    <Feather name="camera" size={24} color={C.textTertiary} />
                    <Text style={styles.photoAddText}>사진 추가</Text>
                  </>
                )}
              </Pressable>
            )}
          </ScrollView>
        </View>

        <Pressable
          style={[styles.submitBtn, (loading || uploading) && { opacity: 0.7 }]}
          onPress={handleSubmit}
          disabled={loading || uploading}
        >
          {loading ? (
            <ActivityIndicator color="#fff" />
          ) : (
            <Text style={styles.submitText}>리뷰 등록</Text>
          )}
        </Pressable>

        <View style={{ height: 40 }} />
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: C.background },
  header: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 16,
    paddingVertical: 12,
    backgroundColor: C.surface,
    borderBottomWidth: 1,
    borderBottomColor: C.border,
    gap: 12,
  },
  backBtn: { padding: 4 },
  headerTitle: { flex: 1, fontSize: 18, fontWeight: "700", color: C.text },
  content: { padding: 24, gap: 16 },
  label: { fontSize: 16, fontWeight: "600", color: C.text },
  starsRow: { flexDirection: "row", gap: 8 },
  starBtn: { padding: 4 },
  textArea: {
    borderWidth: 1,
    borderColor: C.border,
    borderRadius: 12,
    padding: 16,
    fontSize: 15,
    color: C.text,
    backgroundColor: C.surface,
    height: 140,
    lineHeight: 22,
  },
  photoSection: { gap: 8 },
  photoLabelRow: { flexDirection: "row", justifyContent: "space-between", alignItems: "center" },
  photoCount: { fontSize: 13, color: C.textTertiary },
  photoHint: { fontSize: 13, color: C.textTertiary, lineHeight: 18 },
  photoRow: { gap: 10, paddingVertical: 4 },
  photoItem: { position: "relative" },
  photoThumb: { width: 90, height: 90, borderRadius: 10, backgroundColor: C.border },
  photoRemoveBtn: {
    position: "absolute",
    top: 4,
    right: 4,
    backgroundColor: "rgba(0,0,0,0.6)",
    borderRadius: 10,
    width: 20,
    height: 20,
    alignItems: "center",
    justifyContent: "center",
  },
  photoAddBtn: {
    width: 90,
    height: 90,
    borderRadius: 10,
    borderWidth: 1.5,
    borderColor: C.border,
    borderStyle: "dashed",
    backgroundColor: C.surface,
    alignItems: "center",
    justifyContent: "center",
    gap: 4,
  },
  photoAddText: { fontSize: 11, color: C.textTertiary },
  submitBtn: {
    backgroundColor: C.primary,
    height: 52,
    borderRadius: 12,
    alignItems: "center",
    justifyContent: "center",
    marginTop: 8,
  },
  submitText: { color: "#fff", fontSize: 16, fontWeight: "700" },
});
