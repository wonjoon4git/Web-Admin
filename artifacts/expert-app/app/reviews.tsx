import React, { useState } from "react";
import {
  View,
  Text,
  StyleSheet,
  FlatList,
  Pressable,
  ActivityIndicator,
  RefreshControl,
  Modal,
  TextInput,
  Alert,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
} from "react-native";
import { Feather } from "@expo/vector-icons";
import { router } from "expo-router";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import Colors from "@/constants/colors";
import { authFetch } from "@/lib/api";
import { Header } from "@/components/Header";

const C = Colors.light;

interface Review {
  id: number;
  rating: number;
  content: string;
  createdAt: string;
  hasDispute: boolean;
  customer: { name: string } | null;
  reservation: {
    service: { title: string } | null;
  } | null;
}

function StarRow({ rating }: { rating: number }) {
  return (
    <View style={styles.starRow}>
      {[1, 2, 3, 4, 5].map((i) => (
        <Feather
          key={i}
          name="star"
          size={14}
          color={i <= rating ? "#F59E0B" : C.border}
        />
      ))}
      <Text style={styles.ratingNum}>{rating}.0</Text>
    </View>
  );
}

function formatDate(dateStr: string): string {
  const d = new Date(dateStr);
  return `${d.getFullYear()}.${String(d.getMonth() + 1).padStart(2, "0")}.${String(d.getDate()).padStart(2, "0")}`;
}

function DisputeModal({
  visible,
  reviewId,
  onClose,
}: {
  visible: boolean;
  reviewId: number | null;
  onClose: () => void;
}) {
  const qc = useQueryClient();
  const [title, setTitle] = useState("");
  const [content, setContent] = useState("");

  const mutation = useMutation({
    mutationFn: (data: { title: string; content: string }) =>
      authFetch(`/api/app/expert/reviews/${reviewId}/dispute`, {
        method: "POST",
        body: JSON.stringify(data),
      }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["expertReviews"] });
      Alert.alert("검토 요청 완료", "검토 요청이 접수되었습니다.", [
        { text: "확인", onPress: onClose },
      ]);
      setTitle("");
      setContent("");
    },
    onError: () => Alert.alert("오류", "검토 요청에 실패했습니다."),
  });

  const handleSubmit = () => {
    if (!title.trim()) {
      Alert.alert("입력 오류", "제목을 입력해주세요.");
      return;
    }
    if (!content.trim()) {
      Alert.alert("입력 오류", "내용을 입력해주세요.");
      return;
    }
    mutation.mutate({ title: title.trim(), content: content.trim() });
  };

  return (
    <Modal
      visible={visible}
      transparent
      animationType="slide"
      onRequestClose={onClose}
    >
      <Pressable style={styles.modalBackdrop} onPress={onClose} />
      <KeyboardAvoidingView
        behavior={Platform.OS === "ios" ? "padding" : undefined}
        style={styles.modalSheet}
      >
        <View style={styles.modalHandle} />
        <Text style={styles.modalTitle}>검토 요청</Text>
        <Text style={styles.modalDesc}>
          부적절한 리뷰에 대해 검토를 요청합니다.{"\n"}운영팀이 확인 후 처리해 드립니다.
        </Text>

        <Text style={styles.inputLabel}>제목</Text>
        <TextInput
          style={styles.modalInput}
          value={title}
          onChangeText={setTitle}
          placeholder="검토 요청 제목"
          placeholderTextColor={C.textTertiary}
          maxLength={50}
        />

        <Text style={styles.inputLabel}>내용</Text>
        <TextInput
          style={styles.modalTextarea}
          value={content}
          onChangeText={setContent}
          placeholder="검토가 필요한 이유를 자세히 작성해주세요"
          placeholderTextColor={C.textTertiary}
          multiline
          numberOfLines={4}
          maxLength={300}
          textAlignVertical="top"
        />

        <Pressable
          style={[
            styles.submitBtn,
            mutation.isPending && { opacity: 0.6 },
          ]}
          onPress={handleSubmit}
          disabled={mutation.isPending}
        >
          {mutation.isPending ? (
            <ActivityIndicator color="#fff" size="small" />
          ) : (
            <Text style={styles.submitBtnText}>검토 요청 제출</Text>
          )}
        </Pressable>
      </KeyboardAvoidingView>
    </Modal>
  );
}

export default function ReviewsScreen() {
  const insets = useSafeAreaInsets();
  const [disputeReviewId, setDisputeReviewId] = useState<number | null>(null);

  const { data, isLoading, refetch, isRefetching } = useQuery<Review[]>({
    queryKey: ["expertReviews"],
    queryFn: () => authFetch("/api/app/expert/reviews"),
  });

  const avgRating =
    data && data.length > 0
      ? data.reduce((s, r) => s + r.rating, 0) / data.length
      : 0;

  return (
    <View style={styles.container}>
      <Header title="리뷰 관리" onBack={() => router.back()} />

      {isLoading ? (
        <ActivityIndicator style={{ flex: 1 }} color={C.primary} />
      ) : (
        <FlatList
          data={data}
          keyExtractor={(item) => String(item.id)}
          refreshControl={
            <RefreshControl refreshing={isRefetching} onRefresh={refetch} />
          }
          ListHeaderComponent={
            data && data.length > 0 ? (
              <View style={styles.summaryCard}>
                <View style={styles.summaryLeft}>
                  <Text style={styles.avgRating}>{avgRating.toFixed(1)}</Text>
                  <View style={styles.starRow}>
                    {[1, 2, 3, 4, 5].map((i) => (
                      <Feather
                        key={i}
                        name="star"
                        size={18}
                        color={i <= Math.round(avgRating) ? "#F59E0B" : C.border}
                      />
                    ))}
                  </View>
                </View>
                <View style={styles.summaryDivider} />
                <View style={styles.summaryRight}>
                  <Text style={styles.summaryCount}>{data.length}개</Text>
                  <Text style={styles.summaryLabel}>전체 리뷰</Text>
                </View>
              </View>
            ) : null
          }
          ListEmptyComponent={
            <View style={styles.emptyBox}>
              <Feather name="star" size={44} color={C.textTertiary} />
              <Text style={styles.emptyText}>아직 리뷰가 없어요</Text>
              <Text style={styles.emptySubText}>
                수선을 완료하면 리뷰가 쌓여요
              </Text>
            </View>
          }
          contentContainerStyle={{ padding: 16, gap: 12, paddingBottom: 40 }}
          renderItem={({ item }) => (
            <View style={styles.reviewCard}>
              <View style={styles.reviewTop}>
                <View style={styles.reviewLeft}>
                  <View style={styles.reviewAvatar}>
                    <Text style={styles.reviewAvatarText}>
                      {(item.customer?.name ?? "?").charAt(0)}
                    </Text>
                  </View>
                  <View>
                    <Text style={styles.reviewCustomer}>
                      {item.customer?.name ?? "고객"}
                    </Text>
                    <Text style={styles.reviewService}>
                      {item.reservation?.service?.title ?? "-"}
                    </Text>
                  </View>
                </View>
                <Text style={styles.reviewDate}>{formatDate(item.createdAt)}</Text>
              </View>

              <StarRow rating={item.rating} />

              <Text style={styles.reviewContent}>{item.content}</Text>

              {item.hasDispute ? (
                <View style={styles.disputedBadge}>
                  <Feather name="alert-circle" size={13} color={C.warning} />
                  <Text style={styles.disputedText}>검토 요청됨</Text>
                </View>
              ) : (
                <Pressable
                  style={styles.disputeBtn}
                  onPress={() => setDisputeReviewId(item.id)}
                >
                  <Text style={styles.disputeBtnText}>검토 요청</Text>
                </Pressable>
              )}
            </View>
          )}
        />
      )}

      <DisputeModal
        visible={disputeReviewId !== null}
        reviewId={disputeReviewId}
        onClose={() => setDisputeReviewId(null)}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: C.background },

  summaryCard: {
    flexDirection: "row",
    backgroundColor: "#fff",
    borderRadius: 14,
    borderWidth: 1,
    borderColor: C.border,
    padding: 16,
    marginBottom: 4,
    alignItems: "center",
  },
  summaryLeft: { flex: 1, alignItems: "center" },
  avgRating: {
    fontSize: 36,
    fontFamily: "Inter_700Bold",
    color: C.text,
    marginBottom: 4,
  },
  starRow: { flexDirection: "row", gap: 3, alignItems: "center" },
  ratingNum: {
    fontSize: 12,
    fontFamily: "Inter_500Medium",
    color: C.textSecondary,
    marginLeft: 4,
  },
  summaryDivider: {
    width: 1,
    height: 48,
    backgroundColor: C.borderLight,
    marginHorizontal: 16,
  },
  summaryRight: { flex: 1, alignItems: "center" },
  summaryCount: {
    fontSize: 28,
    fontFamily: "Inter_700Bold",
    color: C.text,
    marginBottom: 4,
  },
  summaryLabel: {
    fontSize: 13,
    fontFamily: "Inter_400Regular",
    color: C.textSecondary,
  },

  reviewCard: {
    backgroundColor: "#fff",
    borderRadius: 14,
    borderWidth: 1,
    borderColor: C.border,
    padding: 16,
    gap: 10,
  },
  reviewTop: {
    flexDirection: "row",
    alignItems: "flex-start",
    justifyContent: "space-between",
  },
  reviewLeft: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
  },
  reviewAvatar: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: C.primaryBg,
    alignItems: "center",
    justifyContent: "center",
  },
  reviewAvatarText: {
    fontSize: 15,
    fontFamily: "Inter_700Bold",
    color: C.primary,
  },
  reviewCustomer: {
    fontSize: 14,
    fontFamily: "Inter_600SemiBold",
    color: C.text,
    marginBottom: 1,
  },
  reviewService: {
    fontSize: 12,
    fontFamily: "Inter_400Regular",
    color: C.textSecondary,
  },
  reviewDate: {
    fontSize: 12,
    fontFamily: "Inter_400Regular",
    color: C.textTertiary,
  },
  reviewContent: {
    fontSize: 14,
    fontFamily: "Inter_400Regular",
    color: C.text,
    lineHeight: 20,
  },

  disputedBadge: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
    alignSelf: "flex-start",
  },
  disputedText: {
    fontSize: 13,
    fontFamily: "Inter_500Medium",
    color: C.warning,
  },
  disputeBtn: {
    alignSelf: "flex-end",
    paddingHorizontal: 14,
    paddingVertical: 7,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: C.border,
  },
  disputeBtnText: {
    fontSize: 13,
    fontFamily: "Inter_500Medium",
    color: C.textSecondary,
  },

  emptyBox: {
    alignItems: "center",
    justifyContent: "center",
    paddingTop: 80,
    gap: 8,
  },
  emptyText: {
    fontSize: 16,
    fontFamily: "Inter_600SemiBold",
    color: C.text,
    marginTop: 8,
  },
  emptySubText: {
    fontSize: 14,
    fontFamily: "Inter_400Regular",
    color: C.textSecondary,
  },

  modalBackdrop: {
    flex: 1,
    backgroundColor: "rgba(0,0,0,0.4)",
  },
  modalSheet: {
    backgroundColor: "#fff",
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    padding: 20,
    paddingBottom: 36,
  },
  modalHandle: {
    width: 36,
    height: 4,
    borderRadius: 2,
    backgroundColor: C.border,
    alignSelf: "center",
    marginBottom: 16,
  },
  modalTitle: {
    fontSize: 18,
    fontFamily: "Inter_700Bold",
    color: C.text,
    marginBottom: 6,
  },
  modalDesc: {
    fontSize: 13,
    fontFamily: "Inter_400Regular",
    color: C.textSecondary,
    lineHeight: 18,
    marginBottom: 16,
  },
  inputLabel: {
    fontSize: 13,
    fontFamily: "Inter_600SemiBold",
    color: C.text,
    marginBottom: 6,
    marginTop: 4,
  },
  modalInput: {
    height: 46,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: C.border,
    paddingHorizontal: 14,
    fontSize: 15,
    fontFamily: "Inter_400Regular",
    color: C.text,
    backgroundColor: C.background,
    marginBottom: 12,
  },
  modalTextarea: {
    minHeight: 96,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: C.border,
    paddingHorizontal: 14,
    paddingVertical: 10,
    fontSize: 15,
    fontFamily: "Inter_400Regular",
    color: C.text,
    backgroundColor: C.background,
    marginBottom: 16,
  },
  submitBtn: {
    height: 50,
    borderRadius: 12,
    backgroundColor: C.primary,
    alignItems: "center",
    justifyContent: "center",
  },
  submitBtnText: {
    fontSize: 15,
    fontFamily: "Inter_600SemiBold",
    color: "#fff",
  },
});
