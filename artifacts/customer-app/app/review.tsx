import React, { useState } from "react";
import {
  ActivityIndicator,
  Alert,
  Image,
  Pressable,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  TextInput,
  View,
  Platform,
} from "react-native";
import { ms, hs, vs } from "@/lib/scale";
import { router, useLocalSearchParams } from "expo-router";
import { Feather } from "@expo/vector-icons";
import { PngIcon } from "@/components/PngIcon";
import { AppHeader } from "@/components/AppHeader";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import * as ImagePicker from "expo-image-picker";
import { apiFetch } from "@/lib/api";
import { useResponsive, CONTENT_MAX_WIDTH } from "@/lib/responsive";

const PRIMARY = "#2DB25E";
const MIN_CHARS = 20;
const MAX_PHOTOS = 5;

async function uploadPhoto(uri: string, type: string, name: string): Promise<string> {
  const { uploadURL, objectPath } = await apiFetch<{ uploadURL: string; objectPath: string }>(
    "/storage/uploads/request-url",
    {
      method: "POST",
      body: JSON.stringify({ name, size: 0, contentType: type }),
    },
  );
  if (Platform.OS === "web") {
    const res = await fetch(uri);
    const blob = await res.blob();
    await fetch(uploadURL, { method: "PUT", headers: { "Content-Type": type }, body: blob });
  } else {
    const formData = new FormData();
    formData.append("file", { uri, name, type } as unknown as Blob);
    await fetch(uploadURL, { method: "PUT", headers: { "Content-Type": type }, body: formData });
  }
  return objectPath;
}

interface RatingCategory {
  key: string;
  label: string;
}

const RATING_CATS: RatingCategory[] = [
  { key: "repair", label: "수선" },
  { key: "price", label: "가격" },
  { key: "service", label: "서비스" },
];

export default function ReviewScreen() {
  const insets = useSafeAreaInsets();
  const { isDesktop } = useResponsive();
  const {
    reservationId,
    expertId,
    expertName,
    expertProfileImageUrl,
    shopName,
    totalPrice,
  } = useLocalSearchParams<{
    reservationId?: string;
    expertId?: string;
    expertName?: string;
    expertProfileImageUrl?: string;
    shopName?: string;
    totalPrice?: string;
  }>();

  const parsedTotalPrice = totalPrice ? Number(totalPrice) : null;
  const hasTotalPrice = parsedTotalPrice != null && !isNaN(parsedTotalPrice) && parsedTotalPrice > 0;

  const [ratings, setRatings] = useState<Record<string, number>>({
    repair: 0,
    price: 0,
    service: 0,
  });
  const [comment, setComment] = useState("");
  const [photos, setPhotos] = useState<{ uri: string; objectPath?: string }[]>([]);
  const [showPrice, setShowPrice] = useState(true);
  const [submitting, setSubmitting] = useState(false);

  const setRating = (key: string, val: number) =>
    setRatings((prev) => ({ ...prev, [key]: val }));

  const avgRating = Math.round(
    Object.values(ratings).reduce((a, b) => a + b, 0) / RATING_CATS.length,
  );

  const allRated = Object.values(ratings).every((v) => v > 0);
  const isValid = allRated && comment.trim().length >= MIN_CHARS;

  const pickPhoto = async () => {
    if (photos.length >= MAX_PHOTOS) return;
    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: "images",
      quality: 0.8,
    });
    if (!result.canceled && result.assets?.[0]) {
      setPhotos((prev) => [...prev, { uri: result.assets[0].uri }]);
    }
  };

  const removePhoto = (idx: number) => {
    setPhotos((prev) => prev.filter((_, i) => i !== idx));
  };

  const goBack = () => {
    if (router.canGoBack()) {
      router.back();
    } else {
      router.replace("/(tabs)/reservations" as any);
    }
  };

  const handleSubmit = async () => {
    if (submitting) return;
    if (!allRated) {
      Alert.alert("별점 미입력", "수선, 가격, 서비스 항목의 별점을 모두 선택해주세요.");
      return;
    }
    if (comment.trim().length < MIN_CHARS) {
      Alert.alert("내용 부족", `후기는 최소 ${MIN_CHARS}자 이상 작성해주세요.`);
      return;
    }
    setSubmitting(true);
    try {
      const uploadedPaths: string[] = [];
      for (const photo of photos) {
        if (photo.objectPath) {
          uploadedPaths.push(photo.objectPath);
        } else {
          const ext = photo.uri.split(".").pop() ?? "jpg";
          const type = `image/${ext === "jpg" ? "jpeg" : ext}`;
          const path = await uploadPhoto(photo.uri, type, `review-${Date.now()}.${ext}`);
          uploadedPaths.push(path);
        }
      }

      await apiFetch("/reviews", {
        method: "POST",
        body: JSON.stringify({
          reservationId: reservationId ? Number(reservationId) : undefined,
          expertId: expertId ? Number(expertId) : undefined,
          rating: avgRating || 5,
          content: comment.trim(),
          photos: uploadedPaths,
          ratingRepair: ratings.repair,
          ratingPrice: ratings.price,
          ratingService: ratings.service,
          paidAmount: hasTotalPrice && showPrice ? parsedTotalPrice : undefined,
        }),
      });

      if (Platform.OS === "web") {
        window.alert("리뷰가 등록되었습니다!");
        goBack();
      } else {
        Alert.alert("완료", "리뷰가 등록되었습니다!", [{ text: "확인", onPress: goBack }]);
      }
    } catch (e: any) {
      const msg = e?.message || "리뷰 등록에 실패했습니다.";
      if (Platform.OS === "web") {
        window.alert(msg);
      } else {
        Alert.alert("오류", msg);
      }
    } finally {
      setSubmitting(false);
    }
  };

  const centeredStyle = isDesktop
    ? { flex: 1, alignSelf: "center" as const, width: "100%", maxWidth: CONTENT_MAX_WIDTH }
    : { flex: 1 };

  return (
    <View style={[styles.root, { paddingTop: isDesktop ? 0 : insets.top }]}>
      <View style={centeredStyle}>
      <AppHeader
        title="리뷰 작성"
        right={
          <Pressable onPress={goBack} hitSlop={10}>
            <PngIcon name="x" size={20} color="#1A1A1A" />
          </Pressable>
        }
      />

      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.content}>
        {/* EXPERT CARD */}
        <View style={styles.expertCard}>
          <View style={styles.expertAvatar}>
            {expertProfileImageUrl ? (
              <Image source={{ uri: expertProfileImageUrl }} style={styles.expertAvatarImg} />
            ) : (
              <View style={[styles.expertAvatarImg, styles.avatarPlaceholder]}>
                <Feather name="user" size={22} color="#CCC" />
              </View>
            )}
          </View>
          <View style={styles.expertInfo}>
            <Text style={styles.shopName}>{shopName ?? "수선집"}</Text>
            <Text style={styles.expertName}>{expertName ?? "전문가"} 전문가</Text>
          </View>
        </View>

        {/* RATINGS */}
        <View style={styles.section}>
          <View style={styles.sectionTitleRow}>
            <Text style={styles.sectionTitle}>전문가님의 서비스는 어떠셨나요?</Text>
            <Text style={styles.required}>(필수)</Text>
          </View>
          {RATING_CATS.map(({ key, label }) => (
            <View key={key} style={styles.ratingRow}>
              <Text style={styles.ratingLabel}>{label}</Text>
              <View style={styles.starRow}>
                {[1, 2, 3, 4, 5].map((star) => (
                  <Pressable key={star} onPress={() => setRating(key, star)} hitSlop={6}>
                    <Feather
                      name="star"
                      size={28}
                      color={ratings[key] >= star ? PRIMARY : "#E0E2E6"}
                      style={styles.starIcon}
                    />
                  </Pressable>
                ))}
              </View>
            </View>
          ))}
        </View>

        {/* COMMENT */}
        <View style={styles.section}>
          <View style={styles.sectionTitleRow}>
            <Text style={styles.sectionTitle}>자세한 후기를 작성해주세요</Text>
            <Text style={styles.required}>(필수)</Text>
          </View>
          <TextInput
            style={styles.commentInput}
            placeholder="최소 20자 이상 작성해주세요"
            placeholderTextColor="#C0C2C6"
            value={comment}
            onChangeText={setComment}
            multiline
            maxLength={500}
          />
          <Text style={styles.charCount}>
            <Text style={{ color: comment.length >= MIN_CHARS ? PRIMARY : "#AAA" }}>
              {comment.length}
            </Text>
            /500
          </Text>
        </View>

        {/* PAID AMOUNT TOGGLE */}
        {hasTotalPrice && (
          <View style={styles.section}>
            <View style={styles.priceToggleCard}>
              <View style={styles.priceToggleLeft}>
                <Feather name="tag" size={15} color="#555" />
                <View>
                  <Text style={styles.priceToggleLabel}>결제금액</Text>
                  <Text style={styles.priceToggleAmount}>
                    {parsedTotalPrice!.toLocaleString()}원
                  </Text>
                </View>
              </View>
              <View style={styles.priceToggleRight}>
                <Text style={styles.priceToggleHint}>{showPrice ? "공개" : "비공개"}</Text>
                <Switch
                  value={showPrice}
                  onValueChange={setShowPrice}
                  trackColor={{ false: "#E0E2E6", true: "#A8E6C1" }}
                  thumbColor={showPrice ? PRIMARY : "#fff"}
                />
              </View>
            </View>
          </View>
        )}

        {/* PHOTOS */}
        <View style={styles.section}>
          <View style={styles.sectionTitleRow}>
            <Text style={styles.sectionTitle}>사진을 첨부해주세요</Text>
            <Text style={styles.optional}>(선택)</Text>
          </View>
          <View style={styles.photoRow}>
            {photos.map((p, idx) => (
              <View key={idx} style={styles.photoThumb}>
                <Image source={{ uri: p.uri }} style={styles.photoThumbImg} resizeMode="cover" />
                <Pressable style={styles.photoRemove} onPress={() => removePhoto(idx)}>
                  <PngIcon name="x" size={12} color="#fff" />
                </Pressable>
              </View>
            ))}
            {photos.length < MAX_PHOTOS && (
              <Pressable style={styles.addPhotoBtn} onPress={pickPhoto}>
                <Feather name="plus" size={22} color="#999" />
                <Text style={styles.addPhotoTxt}>사진 업로드</Text>
              </Pressable>
            )}
          </View>
        </View>

        <View style={{ height: 24 }} />
      </ScrollView>

      {/* SUBMIT BUTTON */}
      <View style={[styles.footer, { paddingBottom: insets.bottom + 12 }]}>
        <Pressable
          style={[styles.submitBtn, isValid && !submitting && styles.submitBtnActive]}
          onPress={handleSubmit}
          disabled={submitting}
        >
          {submitting ? (
            <ActivityIndicator color="#fff" size="small" />
          ) : (
            <Text style={[styles.submitBtnTxt, isValid && styles.submitBtnTxtActive]}>
              작성완료
            </Text>
          )}
        </Pressable>
      </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: "#fff" },
  header: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: hs(16),
    paddingVertical: vs(14),
    borderBottomWidth: 1,
    borderBottomColor: "#F0F1F3",
  },
  headerTitle: { fontSize: ms(16), fontWeight: "700", color: "#1A1A1A" },
  closeBtn: { position: "absolute", right: hs(16) },

  content: { padding: hs(20), gap: vs(6) },

  expertCard: {
    flexDirection: "row",
    alignItems: "center",
    gap: hs(14),
    paddingBottom: vs(20),
    borderBottomWidth: 1,
    borderBottomColor: "#F0F1F3",
    marginBottom: vs(10),
  },
  expertAvatar: {},
  expertAvatarImg: { width: hs(52), height: hs(52), borderRadius: hs(26), backgroundColor: "#E4E6EA" },
  avatarPlaceholder: { alignItems: "center", justifyContent: "center" },
  expertInfo: { flex: 1, gap: vs(3) },
  shopName: { fontSize: ms(12), color: "#999" },
  expertName: { fontSize: ms(16), fontWeight: "700", color: "#1A1A1A" },

  section: { marginBottom: vs(24) },
  sectionTitleRow: { flexDirection: "row", alignItems: "center", gap: hs(4), marginBottom: vs(14) },
  sectionTitle: { fontSize: ms(15), fontWeight: "700", color: "#1A1A1A" },
  required: { fontSize: ms(13), color: "#F59E0B" },
  optional: { fontSize: ms(13), color: "#AAA" },

  ratingRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingVertical: vs(6),
  },
  ratingLabel: { fontSize: ms(14), fontWeight: "500", color: "#1A1A1A", width: hs(48) },
  starRow: { flexDirection: "row", gap: hs(4) },
  starIcon: {},

  commentInput: {
    borderWidth: 1,
    borderColor: "#E0E2E6",
    borderRadius: hs(12),
    padding: hs(14),
    minHeight: vs(110),
    fontSize: ms(14),
    color: "#1A1A1A",
    lineHeight: ms(22),
    textAlignVertical: "top",
    outlineStyle: "none" as any,
  },
  charCount: { fontSize: ms(12), color: "#AAA", textAlign: "right", marginTop: vs(6) },

  priceToggleCard: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    backgroundColor: "#F8FAF9",
    borderRadius: hs(12),
    paddingHorizontal: hs(16),
    paddingVertical: vs(14),
    borderWidth: 1,
    borderColor: "#E8EDE9",
  },
  priceToggleLeft: { flexDirection: "row", alignItems: "center", gap: hs(10) },
  priceToggleLabel: { fontSize: ms(12), color: "#888", marginBottom: vs(2) },
  priceToggleAmount: { fontSize: ms(16), fontWeight: "700", color: "#1A1A1A" },
  priceToggleRight: { flexDirection: "row", alignItems: "center", gap: hs(8) },
  priceToggleHint: { fontSize: ms(13), color: "#888" },

  photoRow: { flexDirection: "row", flexWrap: "wrap", gap: hs(10) },
  photoThumb: { width: hs(80), height: hs(80), borderRadius: hs(10), overflow: "visible" },
  photoThumbImg: { width: hs(80), height: hs(80), borderRadius: hs(10) },
  photoRemove: {
    position: "absolute",
    top: -6,
    right: -6,
    width: hs(20),
    height: hs(20),
    borderRadius: hs(10),
    backgroundColor: "#333",
    alignItems: "center",
    justifyContent: "center",
    zIndex: 1,
  },
  addPhotoBtn: {
    width: hs(80),
    height: hs(80),
    borderRadius: hs(10),
    borderWidth: 1.5,
    borderColor: "#D0D2D6",
    borderStyle: "dashed",
    alignItems: "center",
    justifyContent: "center",
    gap: vs(4),
    backgroundColor: "#F8F9FA",
  },
  addPhotoTxt: { fontSize: ms(11), color: "#999" },

  footer: {
    paddingHorizontal: hs(20),
    paddingTop: vs(12),
    backgroundColor: "#fff",
    borderTopWidth: 1,
    borderTopColor: "#F0F1F3",
  },
  submitBtn: {
    backgroundColor: "#E0E2E6",
    borderRadius: hs(14),
    paddingVertical: vs(16),
    alignItems: "center",
  },
  submitBtnActive: { backgroundColor: PRIMARY },
  submitBtnTxt: { fontSize: ms(16), fontWeight: "700", color: "#999" },
  submitBtnTxtActive: { color: "#fff" },
});
