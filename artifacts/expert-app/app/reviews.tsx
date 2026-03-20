import React, { useState } from "react";
import {
  View, Text, StyleSheet, FlatList, Pressable,
  ActivityIndicator, RefreshControl, Modal, TextInput,
  Alert, Platform, ScrollView, KeyboardAvoidingView,
} from "react-native";
import { Feather } from "@expo/vector-icons";
import { router } from "expo-router";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import Colors from "@/constants/colors";
import { authFetch } from "@/lib/api";

const GREEN = Colors.light.primary;

interface Review {
  id: number;
  userId: number;
  userName: string | null;
  rating: number;
  content: string | null;
  photos: string[];
  createdAt: string;
  hasDispute: boolean;
  reservationId: number | null;
}

function StarRating({ rating }: { rating: number }) {
  return (
    <View style={{ flexDirection: "row", gap: 2 }}>
      {[1, 2, 3, 4, 5].map(i => (
        <Feather key={i} name="star" size={14} color={i <= rating ? "#F59E0B" : "#E5E7EB"} />
      ))}
    </View>
  );
}

function ReviewCard({ item, onDispute }: { item: Review; onDispute: () => void }) {
  const initial = (item.userName ?? "손님").charAt(0);
  const date = new Date(item.createdAt);
  const dateStr = `${date.getFullYear()}.${String(date.getMonth() + 1).padStart(2, "0")}.${String(date.getDate()).padStart(2, "0")}`;

  return (
    <View style={styles.reviewCard}>
      <View style={styles.reviewHeader}>
        <View style={styles.reviewAvatar}>
          <Text style={styles.reviewAvatarText}>{initial}</Text>
        </View>
        <View style={styles.reviewMeta}>
          <Text style={styles.reviewName}>{item.userName ?? "손님"}</Text>
          <Text style={styles.reviewDate}>{dateStr}</Text>
        </View>
        <StarRating rating={item.rating} />
      </View>
      {item.content && <Text style={styles.reviewContent}>{item.content}</Text>}
      {!item.hasDispute ? (
        <Pressable style={styles.disputeBtn} onPress={onDispute}>
          <Feather name="flag" size={13} color={Colors.light.textSecondary} />
          <Text style={styles.disputeBtnText}>검토 요청</Text>
        </Pressable>
      ) : (
        <View style={styles.disputedBadge}>
          <Feather name="check-circle" size={13} color="#6B7280" />
          <Text style={styles.disputedText}>검토 요청 접수됨</Text>
        </View>
      )}
    </View>
  );
}

export default function ReviewsScreen() {
  const insets = useSafeAreaInsets();
  const webTopInset = Platform.OS === "web" ? 0 : 0;
  const qc = useQueryClient();
  const [selectedReview, setSelectedReview] = useState<Review | null>(null);
  const [disputeTitle, setDisputeTitle] = useState("");
  const [disputeContent, setDisputeContent] = useState("");

  const { data, isLoading, refetch, isRefetching } = useQuery<{ reviews: Review[] }>({
    queryKey: ["expertReviews"],
    queryFn: () => authFetch("/api/app/expert/reviews"),
  });

  const disputeMutation = useMutation({
    mutationFn: ({ reviewId, title, content }: { reviewId: number; title: string; content: string }) =>
      authFetch(`/api/app/expert/reviews/${reviewId}/dispute`, {
        method: "POST",
        body: JSON.stringify({ title, content }),
      }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["expertReviews"] });
      setSelectedReview(null);
      setDisputeTitle("");
      setDisputeContent("");
      Alert.alert("접수 완료", "검토 요청이 접수되었습니다.");
    },
    onError: (e: any) => Alert.alert("오류", e?.message ?? "다시 시도해주세요."),
  });

  const reviews = data?.reviews ?? [];
  const avgRating = reviews.length > 0
    ? (reviews.reduce((s, r) => s + r.rating, 0) / reviews.length).toFixed(1)
    : null;

  return (
    <View style={[styles.container, { paddingTop: insets.top + webTopInset }]}>
      <View style={styles.topBar}>
        <Pressable style={styles.backBtn} onPress={() => router.back()}>
          <Feather name="arrow-left" size={22} color={Colors.light.text} />
        </Pressable>
        <Text style={styles.topTitle}>리뷰 관리</Text>
        <View style={{ width: 32 }} />
      </View>

      {avgRating && (
        <View style={styles.avgCard}>
          <Text style={styles.avgNum}>{avgRating}</Text>
          <StarRating rating={Math.round(Number(avgRating))} />
          <Text style={styles.avgCount}>({reviews.length}개의 리뷰)</Text>
        </View>
      )}

      {isLoading ? (
        <ActivityIndicator style={{ margin: 40 }} color={GREEN} />
      ) : reviews.length === 0 ? (
        <View style={styles.empty}>
          <Feather name="star" size={48} color="#D1D5DB" />
          <Text style={styles.emptyText}>아직 리뷰가 없습니다</Text>
        </View>
      ) : (
        <FlatList
          data={reviews}
          keyExtractor={item => String(item.id)}
          contentContainerStyle={{ padding: 16, paddingBottom: 100 }}
          refreshControl={<RefreshControl refreshing={isRefetching} onRefresh={refetch} />}
          renderItem={({ item }) => (
            <ReviewCard item={item} onDispute={() => {
              setSelectedReview(item);
              setDisputeTitle("");
              setDisputeContent("");
            }} />
          )}
          ItemSeparatorComponent={() => <View style={{ height: 12 }} />}
        />
      )}

      <Modal visible={!!selectedReview} transparent animationType="slide">
        <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === "ios" ? "padding" : undefined}>
          <Pressable style={styles.modalBg} onPress={() => setSelectedReview(null)}>
            <View style={styles.modalSheet}>
              <Text style={styles.modalTitle}>리뷰 검토 요청</Text>
              <Text style={styles.modalSubtitle}>부적절하거나 사실과 다른 리뷰에 대해 검토를 요청할 수 있습니다.</Text>
              <Text style={styles.fieldLabel}>제목</Text>
              <TextInput
                style={styles.input}
                value={disputeTitle}
                onChangeText={setDisputeTitle}
                placeholder="검토 요청 제목"
                placeholderTextColor={Colors.light.textSecondary}
              />
              <Text style={[styles.fieldLabel, { marginTop: 12 }]}>내용</Text>
              <TextInput
                style={[styles.input, styles.textArea]}
                value={disputeContent}
                onChangeText={setDisputeContent}
                placeholder="구체적인 사유를 입력해주세요"
                placeholderTextColor={Colors.light.textSecondary}
                multiline
                numberOfLines={4}
                textAlignVertical="top"
              />
              <View style={styles.modalActions}>
                <Pressable style={styles.cancelBtn} onPress={() => setSelectedReview(null)}>
                  <Text style={styles.cancelBtnText}>취소</Text>
                </Pressable>
                <Pressable
                  style={[styles.submitBtn, disputeMutation.isPending && { opacity: 0.6 }]}
                  onPress={() => {
                    if (!disputeTitle.trim() || !disputeContent.trim()) {
                      Alert.alert("입력 필요", "제목과 내용을 모두 입력해주세요.");
                      return;
                    }
                    if (selectedReview) {
                      disputeMutation.mutate({ reviewId: selectedReview.id, title: disputeTitle, content: disputeContent });
                    }
                  }}
                  disabled={disputeMutation.isPending}
                >
                  {disputeMutation.isPending ? <ActivityIndicator size="small" color="#fff" /> : <Text style={styles.submitBtnText}>요청 접수</Text>}
                </Pressable>
              </View>
            </View>
          </Pressable>
        </KeyboardAvoidingView>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: "#fff" },
  topBar: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", paddingHorizontal: 16, paddingVertical: 12, borderBottomWidth: 1, borderBottomColor: "#F3F4F6" },
  backBtn: { width: 32, height: 32, alignItems: "center", justifyContent: "center" },
  topTitle: { fontSize: 17, fontFamily: "Inter_700Bold", color: Colors.light.text },
  avgCard: { flexDirection: "row", alignItems: "center", gap: 8, paddingHorizontal: 20, paddingVertical: 14, borderBottomWidth: 1, borderBottomColor: "#F3F4F6", backgroundColor: "#F9FAFB" },
  avgNum: { fontSize: 22, fontFamily: "Inter_700Bold", color: Colors.light.text },
  avgCount: { fontSize: 13, color: Colors.light.textSecondary, fontFamily: "Inter_400Regular" },
  reviewCard: { backgroundColor: "#fff", borderRadius: 12, borderWidth: 1, borderColor: "#E5E7EB", padding: 14 },
  reviewHeader: { flexDirection: "row", alignItems: "center", gap: 10, marginBottom: 10 },
  reviewAvatar: { width: 38, height: 38, borderRadius: 19, backgroundColor: GREEN + "20", alignItems: "center", justifyContent: "center" },
  reviewAvatarText: { fontSize: 15, fontFamily: "Inter_700Bold", color: GREEN },
  reviewMeta: { flex: 1 },
  reviewName: { fontSize: 14, fontFamily: "Inter_600SemiBold", color: Colors.light.text },
  reviewDate: { fontSize: 12, color: Colors.light.textSecondary, fontFamily: "Inter_400Regular" },
  reviewContent: { fontSize: 14, color: Colors.light.text, fontFamily: "Inter_400Regular", lineHeight: 20, marginBottom: 10 },
  disputeBtn: { flexDirection: "row", alignItems: "center", gap: 4, alignSelf: "flex-start" },
  disputeBtnText: { fontSize: 13, color: Colors.light.textSecondary, fontFamily: "Inter_400Regular", textDecorationLine: "underline" },
  disputedBadge: { flexDirection: "row", alignItems: "center", gap: 4, alignSelf: "flex-start" },
  disputedText: { fontSize: 12, color: "#6B7280", fontFamily: "Inter_400Regular" },
  empty: { flex: 1, alignItems: "center", justifyContent: "center", gap: 12, paddingBottom: 80 },
  emptyText: { fontSize: 15, color: Colors.light.textSecondary, fontFamily: "Inter_400Regular" },
  modalBg: { flex: 1, backgroundColor: "rgba(0,0,0,0.4)", justifyContent: "flex-end" },
  modalSheet: { backgroundColor: "#fff", borderTopLeftRadius: 20, borderTopRightRadius: 20, padding: 24, paddingBottom: 40 },
  modalTitle: { fontSize: 17, fontFamily: "Inter_700Bold", color: Colors.light.text, marginBottom: 4 },
  modalSubtitle: { fontSize: 13, color: Colors.light.textSecondary, fontFamily: "Inter_400Regular", marginBottom: 16 },
  fieldLabel: { fontSize: 13, color: Colors.light.textSecondary, fontFamily: "Inter_400Regular", marginBottom: 6 },
  input: { borderWidth: 1, borderColor: "#E5E7EB", borderRadius: 10, padding: 12, fontSize: 14, fontFamily: "Inter_400Regular", color: Colors.light.text },
  textArea: { minHeight: 100 },
  modalActions: { flexDirection: "row", gap: 10, marginTop: 16 },
  cancelBtn: { flex: 1, paddingVertical: 14, borderRadius: 12, borderWidth: 1, borderColor: "#E5E7EB", alignItems: "center" },
  cancelBtnText: { fontSize: 14, fontFamily: "Inter_600SemiBold", color: Colors.light.textSecondary },
  submitBtn: { flex: 1, paddingVertical: 14, borderRadius: 12, backgroundColor: GREEN, alignItems: "center", justifyContent: "center" },
  submitBtnText: { fontSize: 14, fontFamily: "Inter_600SemiBold", color: "#fff" },
});
