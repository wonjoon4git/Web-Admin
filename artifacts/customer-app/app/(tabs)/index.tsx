import React, { useEffect, useState, useCallback } from "react";
import {
  View,
  Text,
  ScrollView,
  StyleSheet,
  Pressable,
  RefreshControl,
  ActivityIndicator,
  Image,
  useWindowDimensions,
} from "react-native";
import { router } from "expo-router";
import { Feather } from "@expo/vector-icons";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { apiFetch } from "@/lib/api";
import { useCart } from "@/contexts/CartContext";
import Colors from "@/constants/colors";

const C = Colors.light;

const REVIEW_CATEGORIES = ["의류", "가방", "신발", "안경", "시계", "주얼리", "리폼"];

const REPAIR_CATEGORIES = [
  { id: "clothing", label: "의류", emoji: "👔", bg: "#EAF6EE" },
  { id: "bags", label: "가방", emoji: "👜", bg: "#FFF4EC" },
  { id: "shoes", label: "신발", emoji: "👞", bg: "#F0EDFF" },
  { id: "glasses", label: "안경", emoji: "👓", bg: "#EAF6EE" },
  { id: "watches", label: "시계", emoji: "⌚", bg: "#FFF4EC" },
  { id: "jewelry", label: "주얼리", emoji: "💍", bg: "#F0EDFF" },
  { id: "reform", label: "리폼", emoji: "✂️", bg: "#EAF6EE" },
];

const LAUNDRY_CATEGORIES = [
  { id: "express", label: "내일 보장", sub: "오후 6시 이전 접수 시", emoji: "🚚", bg: "#2DB25E", textColor: "#fff", large: true },
  { id: "daily", label: "생활세탁", emoji: "👕", bg: "#EAF6EE", textColor: "#1A1A1A", large: false },
  { id: "special", label: "특수세탁", emoji: "🧥", bg: "#F2F3F5", textColor: "#1A1A1A", large: false },
];

interface Review {
  id: number;
  rating: number;
  content: string | null;
  photos: string[];
  userName: string;
  shopName: string;
  createdAt: string;
  serviceTags?: string[];
}

function getPhotoUrl(objectPath: string): string {
  const domain = process.env.EXPO_PUBLIC_DOMAIN || "";
  return `https://${domain}/api/app/storage${objectPath}`;
}

function formatDate(iso: string): string {
  const d = new Date(iso);
  const yy = String(d.getFullYear()).slice(2);
  const mm = String(d.getMonth() + 1).padStart(2, "0");
  const dd = String(d.getDate()).padStart(2, "0");
  return `${yy}.${mm}.${dd}`;
}

export default function HomeScreen() {
  const insets = useSafeAreaInsets();
  const { itemCount } = useCart();
  const { width } = useWindowDimensions();
  const [loading, setLoading] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [activeTab, setActiveTab] = useState<"repair" | "laundry">("repair");
  const [reviewCat, setReviewCat] = useState("의류");
  const [reviews, setReviews] = useState<Review[]>([]);
  const [reviewsLoading, setReviewsLoading] = useState(false);

  const fetchReviews = useCallback(async (category: string) => {
    setReviewsLoading(true);
    try {
      const data = await apiFetch<{ reviews: Review[] }>(
        `/reviews/recent?limit=5&category=${encodeURIComponent(category)}`
      );
      setReviews(data.reviews || []);
    } catch {
      setReviews([]);
    } finally {
      setReviewsLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchReviews(reviewCat);
  }, [reviewCat, fetchReviews]);

  const onRefresh = useCallback(async () => {
    setRefreshing(true);
    await fetchReviews(reviewCat);
    setRefreshing(false);
  }, [fetchReviews, reviewCat]);

  const pad = 16;
  const gap = 8;
  const innerW = width - pad * 2;
  const largeW = (innerW - gap) * 0.54;
  const smallW = innerW - largeW - gap;
  const smallH = (largeW - gap) / 2;
  const largeH = smallH * 2 + gap;

  return (
    <View style={[styles.container, { paddingTop: insets.top }]}>
      <View style={styles.header}>
        <Pressable style={styles.addressRow}>
          <Text style={styles.addressText}>영등포구 은행로 54</Text>
          <Feather name="chevron-down" size={16} color={C.text} />
        </Pressable>
        <View style={styles.headerRight}>
          <Pressable style={styles.iconBtn}>
            <Feather name="mail" size={22} color={C.text} />
          </Pressable>
          <Pressable style={styles.iconBtn}>
            <Feather name="bell" size={22} color={C.text} />
          </Pressable>
          <Pressable onPress={() => router.push("/cart")} style={styles.iconBtn}>
            <Feather name="shopping-cart" size={22} color={C.text} />
            {itemCount > 0 && (
              <View style={styles.badge}>
                <Text style={styles.badgeText}>{itemCount}</Text>
              </View>
            )}
          </Pressable>
        </View>
      </View>

      <ScrollView
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={C.primary} />
        }
      >
        <View style={styles.heroBanner}>
          <View style={styles.heroCharacter}>
            <Text style={styles.heroEmoji}>🧑‍🔧</Text>
          </View>
          <View style={styles.heroDecor1}>
            <Text style={{ fontSize: 28 }}>☕</Text>
          </View>
          <View style={styles.heroDecor2}>
            <Text style={{ fontSize: 20 }}>✂️</Text>
          </View>
        </View>

        <View style={styles.searchBarWrapper}>
          <View style={styles.searchBar}>
            <Feather name="search" size={17} color={C.textTertiary} />
            <Pressable style={{ flex: 1 }} onPress={() => router.push("/search")}>
              <Text style={styles.searchPlaceholder}>어떤 내용을 찾으시나요?</Text>
            </Pressable>
          </View>
        </View>

        <View style={styles.tabRow}>
          <Pressable
            style={[styles.tabPill, activeTab === "repair" && styles.tabPillActive]}
            onPress={() => setActiveTab("repair")}
          >
            <Text style={[styles.tabPillText, activeTab === "repair" && styles.tabPillTextActive]}>
              수선/수리
            </Text>
          </Pressable>
          <Pressable
            style={[styles.tabPill, activeTab === "laundry" && styles.tabPillActive]}
            onPress={() => setActiveTab("laundry")}
          >
            <Text style={[styles.tabPillText, activeTab === "laundry" && styles.tabPillTextActive]}>
              세탁
            </Text>
          </Pressable>
        </View>

        <View style={styles.catSection}>
          {activeTab === "repair" ? (
            <>
              <View style={[styles.catTopRow, { gap }]}>
                <Pressable
                  style={[styles.catLargeCard, { width: largeW, height: largeH, backgroundColor: REPAIR_CATEGORIES[0].bg }]}
                  onPress={() => router.push(`/category/${REPAIR_CATEGORIES[0].id}`)}
                >
                  <Text style={styles.catCardLabel}>{REPAIR_CATEGORIES[0].label}</Text>
                  <Text style={styles.catCardEmojiBig}>{REPAIR_CATEGORIES[0].emoji}</Text>
                </Pressable>

                <View style={[styles.catSmallCol, { width: smallW, gap }]}>
                  {REPAIR_CATEGORIES.slice(1, 3).map((cat) => (
                    <Pressable
                      key={cat.id}
                      style={[styles.catSmallCard, { height: smallH, backgroundColor: cat.bg }]}
                      onPress={() => router.push(`/category/${cat.id}`)}
                    >
                      <Text style={styles.catCardLabel}>{cat.label}</Text>
                      <Text style={styles.catCardEmojiSmall}>{cat.emoji}</Text>
                    </Pressable>
                  ))}
                </View>
              </View>

              <View style={[styles.catIconRow, { gap }]}>
                {REPAIR_CATEGORIES.slice(3).map((cat) => (
                  <Pressable
                    key={cat.id}
                    style={styles.catIconItem}
                    onPress={() => router.push(`/category/${cat.id}`)}
                  >
                    <View style={[styles.catIconBox, { backgroundColor: cat.bg }]}>
                      <Text style={styles.catIconEmoji}>{cat.emoji}</Text>
                    </View>
                    <Text style={styles.catIconLabel}>{cat.label}</Text>
                  </Pressable>
                ))}
              </View>
            </>
          ) : (
            <View style={styles.laundryGrid}>
              <View style={[styles.laundryRow, { gap }]}>
                <Pressable
                  style={[styles.laundryLargeCard, { backgroundColor: LAUNDRY_CATEGORIES[0].bg }]}
                  onPress={() => router.push("/category/laundry-express")}
                >
                  <Text style={[styles.laundryCardLabel, { color: LAUNDRY_CATEGORIES[0].textColor }]}>
                    {LAUNDRY_CATEGORIES[0].label}
                  </Text>
                  {LAUNDRY_CATEGORIES[0].sub && (
                    <Text style={[styles.laundryCardSub, { color: LAUNDRY_CATEGORIES[0].textColor, opacity: 0.8 }]}>
                      {LAUNDRY_CATEGORIES[0].sub}
                    </Text>
                  )}
                  <Text style={styles.laundryLargeEmoji}>{LAUNDRY_CATEGORIES[0].emoji}</Text>
                </Pressable>

                <View style={[styles.laundrySmallCol, { gap }]}>
                  {LAUNDRY_CATEGORIES.slice(1).map((cat) => (
                    <Pressable
                      key={cat.id}
                      style={[styles.laundrySmallCard, { backgroundColor: cat.bg }]}
                      onPress={() => router.push(`/category/laundry-${cat.id}`)}
                    >
                      <Text style={[styles.laundryCardLabel, { color: cat.textColor }]}>{cat.label}</Text>
                      <Text style={styles.laundrySmallEmoji}>{cat.emoji}</Text>
                    </Pressable>
                  ))}
                </View>
              </View>
            </View>
          )}
        </View>

        <View style={styles.reviewSection}>
          <Text style={styles.sectionTitle}>수선집 고객들의 실제 리뷰</Text>

          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.chipScroll}
          >
            {REVIEW_CATEGORIES.map((cat) => (
              <Pressable
                key={cat}
                style={[styles.chip, reviewCat === cat && styles.chipActive]}
                onPress={() => setReviewCat(cat)}
              >
                <Text style={[styles.chipText, reviewCat === cat && styles.chipTextActive]}>
                  {cat}
                </Text>
              </Pressable>
            ))}
          </ScrollView>

          {reviewsLoading ? (
            <ActivityIndicator color={C.primary} style={{ marginTop: 16 }} />
          ) : reviews.length === 0 ? (
            <Text style={styles.emptyText}>리뷰가 없습니다.</Text>
          ) : (
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={styles.reviewScroll}
            >
              {reviews.map((review) => (
                <View key={review.id} style={styles.reviewCard}>
                  <View style={styles.reviewTopRow}>
                    <Text style={styles.reviewUser}>{review.userName}</Text>
                    <View style={styles.reviewRatingRow}>
                      <Feather name="star" size={12} color={C.primary} />
                      <Text style={styles.reviewRatingText}>{review.rating.toFixed(1)}</Text>
                    </View>
                  </View>
                  <Text style={styles.reviewDate}>{formatDate(review.createdAt)}</Text>
                  {review.content && (
                    <Text style={styles.reviewContent} numberOfLines={3}>
                      {review.content}
                    </Text>
                  )}
                  {review.photos && review.photos.length > 0 && (
                    <Image
                      source={{ uri: getPhotoUrl(review.photos[0]) }}
                      style={styles.reviewPhoto}
                      resizeMode="cover"
                    />
                  )}
                  {review.serviceTags && review.serviceTags.length > 0 && (
                    <View style={styles.tagRow}>
                      {review.serviceTags.slice(0, 2).map((tag, i) => (
                        <View key={i} style={styles.tag}>
                          <Text style={styles.tagText}>{tag}</Text>
                        </View>
                      ))}
                    </View>
                  )}
                </View>
              ))}
            </ScrollView>
          )}
        </View>

        <View style={{ height: 40 }} />
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: "#fff" },

  header: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    paddingHorizontal: 16,
    paddingVertical: 10,
    backgroundColor: "#fff",
  },
  addressRow: { flexDirection: "row", alignItems: "center", gap: 4 },
  addressText: { fontSize: 15, fontWeight: "700", color: "#1A1A1A" },
  headerRight: { flexDirection: "row", gap: 8 },
  iconBtn: { padding: 6, position: "relative" },
  badge: {
    position: "absolute",
    top: 2,
    right: 2,
    backgroundColor: "#FF3B30",
    borderRadius: 8,
    minWidth: 16,
    height: 16,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 3,
  },
  badgeText: { color: "#fff", fontSize: 9, fontWeight: "700" },

  heroBanner: {
    backgroundColor: "#D4F0E1",
    height: 140,
    marginHorizontal: 0,
    overflow: "hidden",
    alignItems: "center",
    justifyContent: "center",
    position: "relative",
  },
  heroCharacter: {
    position: "absolute",
    right: 60,
    bottom: 8,
  },
  heroEmoji: { fontSize: 80, lineHeight: 100 },
  heroDecor1: { position: "absolute", left: 30, top: 20 },
  heroDecor2: { position: "absolute", left: 130, bottom: 20 },

  searchBarWrapper: {
    paddingHorizontal: 16,
    paddingTop: 14,
    paddingBottom: 6,
    backgroundColor: "#fff",
  },
  searchBar: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    backgroundColor: "#F5F6F8",
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: 11,
  },
  searchPlaceholder: { fontSize: 14, color: "#AAAAAA" },

  tabRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    paddingHorizontal: 16,
    paddingVertical: 12,
  },
  tabPill: {
    paddingHorizontal: 20,
    paddingVertical: 8,
    borderRadius: 20,
    backgroundColor: "#F2F3F5",
  },
  tabPillActive: { backgroundColor: C.primary },
  tabPillText: { fontSize: 14, fontWeight: "600", color: "#888" },
  tabPillTextActive: { color: "#fff" },

  catSection: { paddingHorizontal: 16, paddingBottom: 8 },
  catTopRow: { flexDirection: "row" },
  catLargeCard: {
    borderRadius: 16,
    padding: 14,
    justifyContent: "space-between",
    overflow: "hidden",
  },
  catSmallCol: {},
  catSmallCard: {
    flex: 1,
    borderRadius: 16,
    padding: 12,
    justifyContent: "space-between",
    overflow: "hidden",
  },
  catCardLabel: { fontSize: 14, fontWeight: "700", color: "#1A1A1A" },
  catCardEmojiBig: { fontSize: 52, textAlign: "right", marginTop: 8 },
  catCardEmojiSmall: { fontSize: 34, textAlign: "right" },

  catIconRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    marginTop: 8,
  },
  catIconItem: { alignItems: "center", gap: 6, flex: 1 },
  catIconBox: {
    width: 56,
    height: 56,
    borderRadius: 16,
    alignItems: "center",
    justifyContent: "center",
  },
  catIconEmoji: { fontSize: 26 },
  catIconLabel: { fontSize: 12, fontWeight: "600", color: "#1A1A1A" },

  laundryGrid: {},
  laundryRow: { flexDirection: "row" },
  laundryLargeCard: {
    flex: 1,
    borderRadius: 16,
    padding: 16,
    minHeight: 140,
    justifyContent: "flex-start",
    overflow: "hidden",
  },
  laundrySmallCol: { width: 140 },
  laundrySmallCard: {
    flex: 1,
    borderRadius: 16,
    padding: 12,
    minHeight: 64,
    justifyContent: "space-between",
    flexDirection: "row",
    alignItems: "center",
    overflow: "hidden",
  },
  laundryCardLabel: { fontSize: 14, fontWeight: "700" },
  laundryCardSub: { fontSize: 11, marginTop: 2 },
  laundryLargeEmoji: { fontSize: 40, marginTop: 12 },
  laundrySmallEmoji: { fontSize: 28 },

  reviewSection: {
    paddingHorizontal: 16,
    paddingTop: 16,
    paddingBottom: 8,
  },
  sectionTitle: { fontSize: 16, fontWeight: "700", color: "#1A1A1A", marginBottom: 12 },
  chipScroll: { gap: 8, paddingBottom: 12 },
  chip: {
    paddingHorizontal: 14,
    paddingVertical: 7,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: "#E0E0E0",
    backgroundColor: "#fff",
  },
  chipActive: { backgroundColor: C.primary, borderColor: C.primary },
  chipText: { fontSize: 13, color: "#777" },
  chipTextActive: { color: "#fff", fontWeight: "600" },
  emptyText: { fontSize: 13, color: "#AAAAAA", paddingVertical: 16 },

  reviewScroll: { gap: 10, paddingBottom: 4 },
  reviewCard: {
    width: 220,
    backgroundColor: "#F9FAFB",
    borderRadius: 14,
    padding: 14,
    borderWidth: 1,
    borderColor: "#EBEBEB",
  },
  reviewTopRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 2,
  },
  reviewUser: { fontSize: 13, fontWeight: "700", color: "#1A1A1A" },
  reviewRatingRow: { flexDirection: "row", alignItems: "center", gap: 3 },
  reviewRatingText: { fontSize: 12, fontWeight: "600", color: "#1A1A1A" },
  reviewDate: { fontSize: 11, color: "#AAAAAA", marginBottom: 8 },
  reviewContent: { fontSize: 13, color: "#444", lineHeight: 19, marginBottom: 8 },
  reviewPhoto: { width: "100%", height: 100, borderRadius: 8, marginBottom: 8, backgroundColor: "#E5E7EB" },
  tagRow: { flexDirection: "row", gap: 6, flexWrap: "wrap" },
  tag: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 20,
    backgroundColor: "#EAF6EE",
  },
  tagText: { fontSize: 11, color: C.primary, fontWeight: "600" },
});
