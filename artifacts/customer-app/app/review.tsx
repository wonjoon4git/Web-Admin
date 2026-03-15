import React, { useState } from "react";
import {
  View,
  Text,
  StyleSheet,
  Pressable,
  TextInput,
  Alert,
  ActivityIndicator,
} from "react-native";
import { router, useLocalSearchParams } from "expo-router";
import { Feather } from "@expo/vector-icons";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { apiFetch } from "@/lib/api";
import Colors from "@/constants/colors";

const C = Colors.light;

export default function ReviewScreen() {
  const insets = useSafeAreaInsets();
  const { reservationId } = useLocalSearchParams<{ reservationId: string }>();
  const [rating, setRating] = useState(5);
  const [comment, setComment] = useState("");
  const [loading, setLoading] = useState(false);

  const handleSubmit = async () => {
    if (!comment.trim()) {
      Alert.alert("알림", "리뷰 내용을 입력해주세요.");
      return;
    }
    setLoading(true);
    try {
      await apiFetch("/reviews", {
        method: "POST",
        body: JSON.stringify({
          reservationId: Number(reservationId),
          rating,
          comment: comment.trim(),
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

      <View style={styles.content}>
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
          placeholder="수선 서비스는 어떠셨나요? 솔직한 리뷰를 남겨주세요."
          placeholderTextColor={C.textTertiary}
          value={comment}
          onChangeText={setComment}
          multiline
          numberOfLines={5}
          textAlignVertical="top"
        />

        <Pressable
          style={[styles.submitBtn, loading && { opacity: 0.7 }]}
          onPress={handleSubmit}
          disabled={loading}
        >
          {loading ? <ActivityIndicator color="#fff" /> : <Text style={styles.submitText}>리뷰 등록</Text>}
        </Pressable>
      </View>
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
