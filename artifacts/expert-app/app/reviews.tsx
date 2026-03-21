import React, { useCallback, useState } from "react";
import {
  ActivityIndicator,
  Image,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { router, useFocusEffect } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useAuth } from "@/contexts/AuthContext";

const PRIMARY = "#2DB25E";
const TEXT_MAIN = "#111111";
const TEXT_SUB = "#999999";
const BORDER = "#EBEBEB";

const ICON_BACK = require("../assets/images/expert-icon-chevron-left.png");
const ICON_STAR = require("../assets/images/icon-star-filled.png");

const BASE_URL = `https://${process.env.EXPO_PUBLIC_DOMAIN}/api/app`;

interface Review {
  id: number;
  rating: number;
  content: string | null;
  photos: string[] | null;
  createdAt: string;
  userName: string | null;
  serviceTitle: string | null;
  hasDispute: boolean;
}

function formatDate(iso: string): string {
  const d = new Date(iso);
  const yy = String(d.getFullYear()).slice(2);
  const mm = String(d.getMonth() + 1).padStart(2, "0");
  const dd = String(d.getDate()).padStart(2, "0");
  return `${yy}.${mm}.${dd}`;
}

export default function ReviewsScreen() {
  const insets = useSafeAreaInsets();
  const { token } = useAuth();

  const [reviews, setReviews] = useState<Review[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [disputing, setDisputing] = useState<number | null>(null);

  const fetchReviews = useCallback(async () => {
    if (!token) return;
    try {
      const res = await fetch(`${BASE_URL}/expert/reviews`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (res.ok) {
        const data = await res.json() as { reviews: Review[] };
        setReviews(data.reviews ?? []);
      }
    } catch {
      // ignore
    }
  }, [token]);

  useFocusEffect(
    useCallback(() => {
      async function load() {
        setLoading(true);
        await fetchReviews();
        setLoading(false);
      }
      load();
    }, [fetchReviews])
  );

  const onRefresh = useCallback(async () => {
    setRefreshing(true);
    await fetchReviews();
    setRefreshing(false);
  }, [fetchReviews]);

  const handleDispute = async (reviewId: number) => {
    if (!token) return;
    setDisputing(reviewId);
    try {
      const res = await fetch(`${BASE_URL}/expert/reviews/${reviewId}/dispute`, {
        method: "POST",
        headers: {
          Authorization: `Bearer ${token}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          title: "리뷰 검토 요청",
          content: "해당 리뷰에 대한 검토를 요청합니다.",
        }),
      });
      if (res.ok || res.status === 409) {
        setReviews((prev) =>
          prev.map((r) => (r.id === reviewId ? { ...r, hasDispute: true } : r))
        );
      }
    } catch {
      // ignore
    } finally {
      setDisputing(null);
    }
  };

  return (
    <View style={[styles.container, { paddingTop: insets.top }]}>
      {/* HEADER — expert-profile.tsx와 동일한 구조 */}
      <View style={styles.header}>
        <Pressable
          style={styles.headerSide}
          hitSlop={12}
          onPress={() => {
            if (router.canGoBack()) router.back();
            else router.replace("/(tabs)/my");
          }}
        >
          <Image source={ICON_BACK} style={styles.backIcon} resizeMode="contain" />
        </Pressable>
        <Text style={styles.headerTitle}>리뷰 관리</Text>
        <View style={styles.headerSide} />
      </View>

      {loading ? (
        <View style={styles.center}>
          <ActivityIndicator color={PRIMARY} />
        </View>
      ) : (
        <ScrollView
          showsVerticalScrollIndicator={false}
          contentContainerStyle={{ paddingBottom: insets.bottom + 24 }}
          refreshControl={
            <RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={PRIMARY} />
          }
        >
          {/* 리뷰 헤더 행 */}
          <View style={styles.listHeader}>
            <Text style={styles.listHeaderTitle}>리뷰</Text>
            <Text style={styles.listHeaderCount}>{reviews.length}개</Text>
          </View>

          {reviews.length === 0 ? (
            <View style={styles.empty}>
              <Text style={styles.emptyText}>아직 리뷰가 없습니다</Text>
            </View>
          ) : (
            reviews.map((review, index) => (
              <View key={review.id}>
                <View style={styles.reviewItem}>
                  {/* 날짜 + 별점 + 검토 요청 버튼 */}
                  <View style={styles.reviewTopRow}>
                    <View style={styles.reviewMeta}>
                      <Text style={styles.reviewDate}>{formatDate(review.createdAt)}</Text>
                      <Image source={ICON_STAR} style={styles.starIcon} resizeMode="contain" />
                      <Text style={styles.ratingText}>{Number(review.rating).toFixed(1)}</Text>
                    </View>
                    <Pressable
                      style={[
                        styles.disputeBtn,
                        review.hasDispute && styles.disputeBtnDone,
                      ]}
                      onPress={() => !review.hasDispute && handleDispute(review.id)}
                      disabled={review.hasDispute || disputing === review.id}
                    >
                      {disputing === review.id ? (
                        <ActivityIndicator color={PRIMARY} size="small" />
                      ) : (
                        <Text
                          style={[
                            styles.disputeBtnText,
                            review.hasDispute && styles.disputeBtnTextDone,
                          ]}
                        >
                          {review.hasDispute ? "검토 요청됨" : "검토 요청하기"}
                        </Text>
                      )}
                    </Pressable>
                  </View>

                  {/* 사진 */}
                  {!!review.photos?.length && (
                    <ScrollView
                      horizontal
                      showsHorizontalScrollIndicator={false}
                      style={styles.photosRow}
                    >
                      {review.photos.map((uri, i) => (
                        <Image
                          key={i}
                          source={{ uri }}
                          style={styles.photo}
                          resizeMode="cover"
                        />
                      ))}
                    </ScrollView>
                  )}

                  {/* 내용 */}
                  {!!review.content && (
                    <Text style={styles.reviewContent}>{review.content}</Text>
                  )}

                  {/* 서비스 태그 */}
                  {!!review.serviceTitle && (
                    <View style={styles.tagsRow}>
                      {review.serviceTitle.split(/[,，]/).map((tag, i) => (
                        <View key={i} style={styles.tag}>
                          <Text style={styles.tagText}>{tag.trim()}</Text>
                        </View>
                      ))}
                    </View>
                  )}
                </View>

                {index < reviews.length - 1 && <View style={styles.divider} />}
              </View>
            ))
          )}
        </ScrollView>
      )}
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
    paddingHorizontal: 16,
    paddingVertical: 14,
  },
  headerSide: { width: 32 },
  backIcon: { width: 10, height: 18, tintColor: "#222" },
  headerTitle: { fontSize: 16, fontWeight: "600", color: TEXT_MAIN },

  center: { flex: 1, alignItems: "center", justifyContent: "center" },
  empty: { paddingTop: 80, alignItems: "center" },
  emptyText: { fontSize: 15, color: TEXT_SUB },

  /* 리뷰 목록 헤더 행 */
  listHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 20,
    paddingVertical: 16,
  },
  listHeaderTitle: { fontSize: 17, fontWeight: "700", color: TEXT_MAIN },
  listHeaderCount: { fontSize: 15, fontWeight: "700", color: PRIMARY },

  /* 리뷰 아이템 */
  reviewItem: {
    paddingHorizontal: 20,
    paddingVertical: 16,
    gap: 10,
  },
  reviewTopRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  reviewMeta: { flexDirection: "row", alignItems: "center", gap: 6 },
  reviewDate: { fontSize: 13, color: TEXT_SUB },
  starIcon: { width: 14, height: 14 },
  ratingText: { fontSize: 14, fontWeight: "600", color: TEXT_MAIN },

  disputeBtn: {
    borderWidth: 1,
    borderColor: PRIMARY,
    borderRadius: 6,
    paddingHorizontal: 12,
    paddingVertical: 5,
    minWidth: 80,
    alignItems: "center",
  },
  disputeBtnDone: { borderColor: "#CCCCCC" },
  disputeBtnText: { fontSize: 13, fontWeight: "600", color: PRIMARY },
  disputeBtnTextDone: { color: "#AAAAAA" },

  photosRow: { marginTop: 4 },
  photo: {
    width: 80,
    height: 80,
    borderRadius: 8,
    marginRight: 8,
    backgroundColor: "#E4E6EA",
  },

  reviewContent: { fontSize: 14, color: TEXT_MAIN, lineHeight: 22 },

  tagsRow: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  tag: {
    borderWidth: 1,
    borderColor: PRIMARY,
    borderRadius: 20,
    paddingHorizontal: 12,
    paddingVertical: 4,
  },
  tagText: { fontSize: 13, color: PRIMARY },

  divider: { height: StyleSheet.hairlineWidth, backgroundColor: BORDER, marginHorizontal: 0 },
});
