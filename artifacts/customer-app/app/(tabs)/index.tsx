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
import { router, useFocusEffect } from "expo-router";
import { Feather } from "@expo/vector-icons";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { apiFetch } from "@/lib/api";
import { useCart } from "@/contexts/CartContext";
import { useAuth } from "@/contexts/AuthContext";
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

interface Review {
  id: number;
  rating: number;
  content: string | null;
  photos: string[];
  userName: string;
  shopName: string;
  createdAt: string;
  serviceTags?: string[];
  expertId?: number | null;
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

interface PrimaryAddress {
  id: number;
  label: string;
  address: string;
  isPrimary: boolean;
}

export default function HomeScreen() {
  const insets = useSafeAreaInsets();
  const { itemCount } = useCart();
  const { token } = useAuth();
  const { width } = useWindowDimensions();
  const [refreshing, setRefreshing] = useState(false);
  const [reviewCat, setReviewCat] = useState("의류");
  const [reviews, setReviews] = useState<Review[]>([]);
  const [reviewsLoading, setReviewsLoading] = useState(false);
  const [primaryAddress, setPrimaryAddress] = useState<PrimaryAddress | null>(null);

  const fetchPrimaryAddress = useCallback(async () => {
    if (!token) return;
    try {
      const data = await apiFetch<{ addresses: PrimaryAddress[] }>("/my/addresses");
      const primary = data.addresses.find((a) => a.isPrimary) || data.addresses[0] || null;
      setPrimaryAddress(primary);
    } catch {
      setPrimaryAddress(null);
    }
  }, [token]);

  useFocusEffect(
    useCallback(() => {
      fetchPrimaryAddress();
    }, [fetchPrimaryAddress])
  );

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
    await Promise.all([fetchReviews(reviewCat), fetchPrimaryAddress()]);
    setRefreshing(false);
  }, [fetchReviews, fetchPrimaryAddress, reviewCat]);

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
        <Pressable style={styles.addressRow} onPress={() => router.push("/my/addresses")}>
          <Feather name="map-pin" size={14} color="#2DB25E" />
          <Text style={[styles.addressText, !primaryAddress && styles.addressTextPlaceholder]}>
            {primaryAddress ? primaryAddress.address : "주소를 설정해주세요"}
          </Text>
          <Feather name="chevron-down" size={16} color="#1A1A1A" />
        </Pressable>
        <View style={styles.headerRight}>
          <Pressable style={styles.iconBtn}>
            <Feather name="mail" size={22} color="#1A1A1A" />
          </Pressable>
          <Pressable style={styles.iconBtn}>
            <Feather name="bell" size={22} color="#1A1A1A" />
          </Pressable>
          <Pressable onPress={() => router.push("/cart")} style={styles.iconBtn}>
            <Feather name="shopping-cart" size={22} color="#1A1A1A" />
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
          <View style={styles.heroLeft}>
            <Text style={styles.heroTitle}>내 주변{"\n"}수선집 찾기</Text>
            <Pressable style={styles.heroBtn} onPress={() => router.push("/search")}>
              <Text style={styles.heroBtnText}>지금 찾아보기</Text>
            </Pressable>
          </View>
          <View style={styles.heroRight}>
            <Text style={styles.heroEmoji}>🧑‍🔧</Text>
          </View>
          <View style={styles.heroDecor1}><Text style={{ fontSize: 22 }}>☕</Text></View>
          <View style={styles.heroDecor2}><Text style={{ fontSize: 18 }}>✂️</Text></View>
        </View>

        <View style={styles.searchBarWrapper}>
          <Pressable style={styles.searchBar} onPress={() => router.push("/search")}>
            <Feather name="search" size={17} color="#AAAAAA" />
            <Text style={styles.searchPlaceholder}>어떤 내용을 찾으시나요?</Text>
          </Pressable>
        </View>

        <View style={styles.catSection}>
          <View style={[styles.catTopRow, { gap }]}>
            <Pressable
              style={[
                styles.catLargeCard,
                { width: largeW, height: largeH, backgroundColor: REPAIR_CATEGORIES[0].bg },
              ]}
              onPress={() => router.push(`/category/${REPAIR_CATEGORIES[0].id}`)}
            >
              <Text style={styles.catCardLabel}>{REPAIR_CATEGORIES[0].label}</Text>
              <Text style={styles.catCardEmojiBig}>{REPAIR_CATEGORIES[0].emoji}</Text>
            </Pressable>

            <View style={{ width: smallW, gap }}>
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

          <View style={[styles.catIconRow, { gap, marginTop: gap }]}>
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
                <Pressable
                  key={review.id}
                  style={styles.reviewCard}
                  onPress={() => review.expertId && router.push(`/expert/${review.expertId}?tab=reviews` as any)}
                >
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
                </Pressable>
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
  addressRow: { flexDirection: "row", alignItems: "center", gap: 4, maxWidth: 220 },
  addressText: { fontSize: 14, fontWeight: "700", color: "#1A1A1A", flex: 1 },
  addressTextPlaceholder: { color: "#AAA", fontWeight: "400" },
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
    overflow: "hidden",
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 20,
  },
  heroLeft: { flex: 1 },
  heroTitle: { fontSize: 18, fontWeight: "800", color: "#1A4A2E", lineHeight: 26, marginBottom: 12 },
  heroBtn: {
    backgroundColor: C.primary,
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: 20,
    alignSelf: "flex-start",
  },
  heroBtnText: { color: "#fff", fontSize: 13, fontWeight: "700" },
  heroRight: { alignItems: "center", justifyContent: "flex-end" },
  heroEmoji: { fontSize: 72, lineHeight: 90 },
  heroDecor1: { position: "absolute", right: 100, top: 12 },
  heroDecor2: { position: "absolute", right: 20, top: 16 },

  searchBarWrapper: {
    paddingHorizontal: 16,
    paddingTop: 14,
    paddingBottom: 6,
  },
  searchBar: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    backgroundColor: "#F5F6F8",
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: 12,
  },
  searchPlaceholder: { fontSize: 14, color: "#AAAAAA" },

  catSection: { paddingHorizontal: 16, paddingTop: 12, paddingBottom: 8 },
  catTopRow: { flexDirection: "row" },
  catLargeCard: {
    borderRadius: 16,
    padding: 14,
    justifyContent: "space-between",
    overflow: "hidden",
  },
  catSmallCard: {
    borderRadius: 16,
    padding: 12,
    justifyContent: "space-between",
    overflow: "hidden",
  },
  catCardLabel: { fontSize: 14, fontWeight: "700", color: "#1A1A1A" },
  catCardEmojiBig: { fontSize: 52, textAlign: "right" },
  catCardEmojiSmall: { fontSize: 34, textAlign: "right" },

  catIconRow: { flexDirection: "row", justifyContent: "space-between" },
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

  reviewSection: { paddingHorizontal: 16, paddingTop: 16, paddingBottom: 8 },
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
  tag: { paddingHorizontal: 10, paddingVertical: 4, borderRadius: 20, backgroundColor: "#EAF6EE" },
  tagText: { fontSize: 11, color: C.primary, fontWeight: "600" },
});
