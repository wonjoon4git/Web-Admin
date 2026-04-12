import React, { useCallback, useEffect, useState } from "react";
import {
  ActivityIndicator,
  Image,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { router } from "expo-router";
import { useAuth } from "@/contexts/AuthContext";
import { getApiBaseUrl } from "@/utils/api";

const PRIMARY = "#2DB25E";
const TEXT_MAIN = "#111111";
const TEXT_SUB = "#888888";
const BORDER = "#E5E8EE";
const BASE_URL = getApiBaseUrl();

const ICON_STAR = require("../../assets/images/icon-star-filled.png");
const ICON_STAR_EMPTY = require("../../assets/images/icon-star-filled.png");

interface Review {
  id: number;
  rating: number;
  content: string | null;
  photos: string[] | null;
  createdAt: string;
  userName: string | null;
  serviceTitle: string | null;
  hasDispute: boolean;
  disputeStatus: string | null;
}

const DISPUTE_LABEL: Record<string, { text: string; color: string; bg: string }> = {
  PENDING:  { text: "검토 요청됨", color: "#888888", bg: "#F5F5F5" },
  REJECTED: { text: "반려됨",      color: "#E53935", bg: "#FFF0F0" },
  HIDDEN:   { text: "숨김처리됨",  color: "#2DB25E", bg: "#E8F7EE" },
};

function formatDate(iso: string): string {
  const d = new Date(iso);
  const yy = String(d.getFullYear()).slice(2);
  const mm = String(d.getMonth() + 1).padStart(2, "0");
  const dd = String(d.getDate()).padStart(2, "0");
  return `${yy}.${mm}.${dd}`;
}

function StarRow({ rating }: { rating: number }) {
  return (
    <View style={r.starRow}>
      {[1, 2, 3, 4, 5].map((i) => (
        <Image
          key={i}
          source={ICON_STAR}
          style={[r.star, { opacity: i <= Math.round(rating) ? 1 : 0.2 }]}
          resizeMode="contain"
        />
      ))}
      <Text style={r.ratingNum}>{Number(rating).toFixed(1)}</Text>
    </View>
  );
}

export function ReviewsPanel({ onBack }: { onBack: () => void }) {
  const { token } = useAuth();
  const [reviews, setReviews] = useState<Review[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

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
    } catch { /* ignore */ }
  }, [token]);

  useEffect(() => {
    setLoading(true);
    fetchReviews().finally(() => setLoading(false));
  }, [fetchReviews]);

  const onRefresh = async () => {
    setRefreshing(true);
    await fetchReviews();
    setRefreshing(false);
  };

  const avgRating = reviews.length > 0
    ? (reviews.reduce((s, rv) => s + Number(rv.rating), 0) / reviews.length)
    : null;

  return (
    <View style={r.root}>
      {/* Header */}
      <View style={r.header}>
        <Pressable onPress={onBack} style={r.backBtn}>
          <Text style={r.backText}>← 뒤로</Text>
        </Pressable>
        <Text style={r.title}>리뷰 관리</Text>
        {reviews.length > 0 && (
          <View style={r.countBadge}>
            <Text style={r.countBadgeTxt}>{reviews.length}개</Text>
          </View>
        )}
      </View>

      {loading ? (
        <View style={r.loading}>
          <ActivityIndicator color={PRIMARY} size="large" />
        </View>
      ) : (
        <>
          {/* 통계 요약 */}
          {reviews.length > 0 && avgRating !== null && (
            <View style={r.statsBar}>
              <View style={r.statItem}>
                <Text style={r.statNum}>{avgRating.toFixed(1)}</Text>
                <Text style={r.statLabel}>평균 평점</Text>
              </View>
              <View style={r.statDivider} />
              <View style={r.statItem}>
                <Text style={r.statNum}>{reviews.length}</Text>
                <Text style={r.statLabel}>총 리뷰</Text>
              </View>
              <View style={r.statDivider} />
              <View style={r.statItem}>
                <Text style={r.statNum}>{reviews.filter(rv => !rv.hasDispute).length}</Text>
                <Text style={r.statLabel}>정상 리뷰</Text>
              </View>
              {reviews.some(rv => rv.hasDispute) && (
                <>
                  <View style={r.statDivider} />
                  <View style={r.statItem}>
                    <Text style={[r.statNum, { color: "#E53935" }]}>
                      {reviews.filter(rv => rv.hasDispute).length}
                    </Text>
                    <Text style={r.statLabel}>검토 요청</Text>
                  </View>
                </>
              )}
              <View style={r.refreshBtn}>
                <Pressable onPress={onRefresh} disabled={refreshing} hitSlop={8}>
                  {refreshing
                    ? <ActivityIndicator size="small" color={PRIMARY} />
                    : <Text style={r.refreshTxt}>새로고침</Text>
                  }
                </Pressable>
              </View>
            </View>
          )}

          {reviews.length === 0 ? (
            <View style={r.empty}>
              <Ionicons name="star-outline" size={40} color="#D1D5DB" />
              <Text style={r.emptyTitle}>아직 리뷰가 없습니다</Text>
              <Text style={r.emptySub}>서비스를 완료하면 고객 리뷰가 여기에 표시됩니다</Text>
            </View>
          ) : (
            <ScrollView showsVerticalScrollIndicator={false} style={r.scroll}>
              <View style={r.grid}>
                {reviews.map((review) => {
                  const dispute = review.disputeStatus ? DISPUTE_LABEL[review.disputeStatus] : null;
                  return (
                    <View key={review.id} style={r.card}>
                      {/* Card header */}
                      <View style={r.cardTop}>
                        <View style={r.cardTopLeft}>
                          <StarRow rating={review.rating} />
                          <Text style={r.dateText}>{formatDate(review.createdAt)}</Text>
                        </View>
                        {review.hasDispute && dispute ? (
                          <View style={[r.disputePill, { backgroundColor: dispute.bg }]}>
                            <Text style={[r.disputePillTxt, { color: dispute.color }]}>{dispute.text}</Text>
                          </View>
                        ) : (
                          <Pressable
                            style={r.requestBtn}
                            onPress={() => router.push(`/review-dispute?reviewId=${review.id}`)}
                          >
                            <Text style={r.requestBtnTxt}>검토 요청</Text>
                          </Pressable>
                        )}
                      </View>

                      {/* Photos */}
                      {!!review.photos?.length && (
                        <ScrollView horizontal showsHorizontalScrollIndicator={false} style={r.photosRow}>
                          {review.photos.map((uri, i) => (
                            <Image key={i} source={{ uri }} style={r.photo} resizeMode="cover" />
                          ))}
                        </ScrollView>
                      )}

                      {/* Content */}
                      {!!review.content && (
                        <Text style={r.content}>{review.content}</Text>
                      )}

                      {/* Service tags */}
                      {!!review.serviceTitle && (
                        <View style={r.tagsRow}>
                          {review.serviceTitle.split(/[,，]/).map((tag, i) => (
                            <View key={i} style={r.tag}>
                              <Text style={r.tagTxt}>{tag.trim()}</Text>
                            </View>
                          ))}
                        </View>
                      )}

                      {/* User name */}
                      {!!review.userName && (
                        <Text style={r.userName}>{review.userName}</Text>
                      )}
                    </View>
                  );
                })}
              </View>
              <View style={{ height: 40 }} />
            </ScrollView>
          )}
        </>
      )}
    </View>
  );
}

const r = StyleSheet.create({
  root: { flex: 1 },
  header: { flexDirection: "row", alignItems: "center", gap: 12, marginBottom: 20 },
  backBtn: { paddingVertical: 6, paddingRight: 4 },
  backText: { fontSize: 15, fontWeight: "600", color: PRIMARY },
  title: { fontSize: 22, fontWeight: "800", color: TEXT_MAIN },
  countBadge: {
    backgroundColor: "#E8F7EE", borderRadius: 20,
    paddingHorizontal: 12, paddingVertical: 4,
  },
  countBadgeTxt: { fontSize: 14, fontWeight: "700", color: PRIMARY },

  loading: { flex: 1, alignItems: "center", justifyContent: "center", paddingVertical: 80 },

  statsBar: {
    flexDirection: "row", alignItems: "center",
    backgroundColor: "#fff",
    borderRadius: 16, borderWidth: 1, borderColor: "#E9ECF2",
    paddingVertical: 18, paddingHorizontal: 24,
    marginBottom: 20, gap: 0,
    shadowColor: "#000", shadowOffset: { width: 0, height: 2 }, shadowOpacity: 0.05, shadowRadius: 8,
  },
  statItem: { flex: 1, alignItems: "center", gap: 4 },
  statNum: { fontSize: 22, fontWeight: "800", color: TEXT_MAIN },
  statLabel: { fontSize: 12, color: TEXT_SUB },
  statDivider: { width: 1, height: 36, backgroundColor: "#EAEAEA", marginHorizontal: 4 },
  refreshBtn: { marginLeft: 16 },
  refreshTxt: { fontSize: 13, color: PRIMARY, fontWeight: "600" },

  empty: { flex: 1, alignItems: "center", justifyContent: "center", paddingVertical: 80, gap: 8 },
  emptyEmoji: { fontSize: 40, marginBottom: 8 },
  emptyTitle: { fontSize: 18, fontWeight: "700", color: TEXT_MAIN },
  emptySub: { fontSize: 14, color: TEXT_SUB, textAlign: "center", lineHeight: 22 },

  scroll: { flex: 1 },
  grid: {
    flexDirection: "row", flexWrap: "wrap", gap: 16,
  },
  card: {
    backgroundColor: "#fff",
    borderRadius: 16, borderWidth: 1, borderColor: BORDER,
    padding: 20, gap: 12,
    width: "calc(50% - 8px)" as any,
    shadowColor: "#000", shadowOffset: { width: 0, height: 2 }, shadowOpacity: 0.04, shadowRadius: 6,
  },
  cardTop: { flexDirection: "row", alignItems: "flex-start", justifyContent: "space-between", gap: 8 },
  cardTopLeft: { gap: 4 },
  starRow: { flexDirection: "row", alignItems: "center", gap: 3 },
  star: { width: 14, height: 14 },
  ratingNum: { fontSize: 14, fontWeight: "700", color: TEXT_MAIN, marginLeft: 4 },
  dateText: { fontSize: 12, color: TEXT_SUB },

  disputePill: {
    paddingHorizontal: 10, paddingVertical: 4,
    borderRadius: 20,
  },
  disputePillTxt: { fontSize: 12, fontWeight: "600" },
  requestBtn: {
    borderWidth: 1, borderColor: PRIMARY, borderRadius: 8,
    paddingHorizontal: 10, paddingVertical: 4,
  },
  requestBtnTxt: { fontSize: 12, fontWeight: "600", color: PRIMARY },

  photosRow: { marginHorizontal: -4 },
  photo: { width: 72, height: 72, borderRadius: 8, marginRight: 8, backgroundColor: "#E4E6EA" },

  content: { fontSize: 14, color: TEXT_MAIN, lineHeight: 22 },

  tagsRow: { flexDirection: "row", flexWrap: "wrap", gap: 6 },
  tag: { borderWidth: 1, borderColor: PRIMARY, borderRadius: 20, paddingHorizontal: 10, paddingVertical: 3 },
  tagTxt: { fontSize: 12, color: PRIMARY },

  userName: { fontSize: 12, color: TEXT_SUB, marginTop: 2 },
});
