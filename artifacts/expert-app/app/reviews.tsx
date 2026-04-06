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
import { hs, vs, ms, useResponsive } from "@/utils/responsive";
import { getApiBaseUrl } from "@/utils/api";
import { DesktopShell } from "@/components/DesktopShell";

const PRIMARY = "#2DB25E";
const TEXT_MAIN = "#111111";
const TEXT_SUB = "#999999";
const BORDER = "#EBEBEB";

const ICON_BACK = require("../assets/images/expert-icon-chevron-left.png");
const ICON_STAR = require("../assets/images/icon-star-filled.png");

const BASE_URL = getApiBaseUrl();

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

const DISPUTE_LABEL: Record<string, { text: string; color: string; border: string }> = {
  PENDING:  { text: "검토 요청됨",  color: "#888888", border: "#CCCCCC" },
  REJECTED: { text: "반려됨",       color: "#E53935", border: "#E53935" },
  HIDDEN:   { text: "숨김처리됨",   color: "#2DB25E", border: "#2DB25E" },
};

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
  const { isDesktop } = useResponsive();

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

  const goBack = () => { if (router.canGoBack()) router.back(); else router.replace("/(tabs)/my"); };

  const ReviewList = () => (
    <>
      {reviews.length === 0 ? (
        <View style={styles.empty}>
          <Text style={styles.emptyText}>아직 리뷰가 없습니다</Text>
        </View>
      ) : (
        reviews.map((review, index) => (
          <View key={review.id}>
            <View style={styles.reviewItem}>
              <View style={styles.reviewTopRow}>
                <View style={styles.reviewMeta}>
                  <Text style={styles.reviewDate}>{formatDate(review.createdAt)}</Text>
                  <Image source={ICON_STAR} style={styles.starIcon} resizeMode="contain" />
                  <Text style={styles.ratingText}>{Number(review.rating).toFixed(1)}</Text>
                </View>
                {review.hasDispute && review.disputeStatus ? (
                  <View style={[styles.disputeBtn, { borderColor: DISPUTE_LABEL[review.disputeStatus]?.border ?? "#CCCCCC" }]}>
                    <Text style={[styles.disputeBtnText, { color: DISPUTE_LABEL[review.disputeStatus]?.color ?? "#888888" }]}>
                      {DISPUTE_LABEL[review.disputeStatus]?.text ?? "검토 요청됨"}
                    </Text>
                  </View>
                ) : (
                  <Pressable style={styles.disputeBtn} onPress={() => router.push(`/review-dispute?reviewId=${review.id}`)}>
                    <Text style={styles.disputeBtnText}>검토 요청하기</Text>
                  </Pressable>
                )}
              </View>
              {!!review.photos?.length && (
                <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.photosRow}>
                  {review.photos.map((uri, i) => (
                    <Image key={i} source={{ uri }} style={styles.photo} resizeMode="cover" />
                  ))}
                </ScrollView>
              )}
              {!!review.content && <Text style={styles.reviewContent}>{review.content}</Text>}
              {!!review.serviceTitle && (
                <View style={styles.tagsRow}>
                  {review.serviceTitle.split(/[,，]/).map((tag, i) => (
                    <View key={i} style={styles.tag}><Text style={styles.tagText}>{tag.trim()}</Text></View>
                  ))}
                </View>
              )}
            </View>
            {index < reviews.length - 1 && <View style={styles.divider} />}
          </View>
        ))
      )}
    </>
  );

  if (isDesktop) {
    return (
      <DesktopShell maxWidth={760}>
        <View style={dStyles.pageHeader}>
          <Pressable onPress={goBack} hitSlop={12} style={dStyles.backBtn}>
            <Image source={ICON_BACK} style={[dStyles.backIcon, { tintColor: "#222" }]} resizeMode="contain" />
          </Pressable>
          <Text style={dStyles.pageTitle}>리뷰 관리</Text>
          <Text style={dStyles.countBadge}>{reviews.length}개</Text>
        </View>
        {loading ? (
          <View style={styles.center}><ActivityIndicator color={PRIMARY} size="large" /></View>
        ) : (
          <ScrollView
            showsVerticalScrollIndicator={false}
            contentContainerStyle={{ paddingBottom: 40 }}
            refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={PRIMARY} />}
          >
            <View style={dStyles.card}>
              <ReviewList />
            </View>
          </ScrollView>
        )}
      </DesktopShell>
    );
  }

  return (
    <View style={[styles.container, { paddingTop: insets.top }]}>
      {/* HEADER — expert-profile.tsx와 동일한 구조 */}
      <View style={styles.header}>
        <Pressable style={styles.headerSide} hitSlop={12} onPress={goBack}>
          <Image source={ICON_BACK} style={[styles.backIcon, { tintColor: "#222" }]} resizeMode="contain" />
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
          refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={PRIMARY} />}
        >
          <View style={styles.listHeader}>
            <Text style={styles.listHeaderTitle}>리뷰</Text>
            <Text style={styles.listHeaderCount}>{reviews.length}개</Text>
          </View>
          <ReviewList />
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
    paddingHorizontal: hs(16),
    paddingVertical: vs(14),
  },
  headerSide: { width: hs(32) },
  backIcon: { width: hs(10), height: vs(18) },
  headerTitle: { fontSize: ms(16), fontWeight: "600", color: TEXT_MAIN },

  center: { flex: 1, alignItems: "center", justifyContent: "center" },
  empty: { paddingTop: vs(80), alignItems: "center" },
  emptyText: { fontSize: ms(15), color: TEXT_SUB },

  /* 리뷰 목록 헤더 행 */
  listHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: hs(20),
    paddingVertical: vs(16),
  },
  listHeaderTitle: { fontSize: ms(17), fontWeight: "700", color: TEXT_MAIN },
  listHeaderCount: { fontSize: ms(15), fontWeight: "700", color: PRIMARY },

  /* 리뷰 아이템 */
  reviewItem: {
    paddingHorizontal: hs(20),
    paddingVertical: vs(16),
    gap: vs(10),
  },
  reviewTopRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  reviewMeta: { flexDirection: "row", alignItems: "center", gap: hs(6) },
  reviewDate: { fontSize: ms(13), color: TEXT_SUB },
  starIcon: { width: hs(14), height: hs(14) },
  ratingText: { fontSize: ms(14), fontWeight: "600", color: TEXT_MAIN },

  disputeBtn: {
    borderWidth: 1,
    borderColor: PRIMARY,
    borderRadius: hs(6),
    paddingHorizontal: hs(12),
    paddingVertical: vs(5),
    minWidth: hs(80),
    alignItems: "center",
  },
  disputeBtnDone: { borderColor: "#CCCCCC" },
  disputeBtnText: { fontSize: ms(13), fontWeight: "600", color: PRIMARY },
  disputeBtnTextDone: { color: "#AAAAAA" },

  photosRow: { marginTop: vs(4) },
  photo: {
    width: hs(80),
    height: hs(80),
    borderRadius: hs(8),
    marginRight: hs(8),
    backgroundColor: "#E4E6EA",
  },

  reviewContent: { fontSize: ms(14), color: TEXT_MAIN, lineHeight: ms(22) },

  tagsRow: { flexDirection: "row", flexWrap: "wrap", gap: hs(8) },
  tag: {
    borderWidth: 1,
    borderColor: PRIMARY,
    borderRadius: hs(20),
    paddingHorizontal: hs(12),
    paddingVertical: vs(4),
  },
  tagText: { fontSize: ms(13), color: PRIMARY },

  divider: { height: StyleSheet.hairlineWidth, backgroundColor: BORDER, marginHorizontal: 0 },
});

const dStyles = StyleSheet.create({
  pageHeader: { flexDirection: "row", alignItems: "center", gap: 12, marginBottom: 28 },
  backBtn: { padding: 8 },
  backIcon: { width: 10, height: 18 },
  pageTitle: { fontSize: 26, fontWeight: "800", color: TEXT_MAIN },
  countBadge: { fontSize: 17, fontWeight: "700", color: PRIMARY, marginLeft: 4 },
  card: {
    backgroundColor: "#fff",
    borderRadius: 20,
    borderWidth: 1,
    borderColor: BORDER,
    overflow: "hidden",
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.05,
    shadowRadius: 8,
  },
});
