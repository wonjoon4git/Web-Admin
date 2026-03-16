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
} from "react-native";
import { router } from "expo-router";
import { Feather } from "@expo/vector-icons";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { apiFetch } from "@/lib/api";
import { CATEGORIES } from "@/lib/constants";
import { useCart } from "@/contexts/CartContext";
import Colors from "@/constants/colors";
import { LogoMark } from "@/components/LogoMark";

const C = Colors.light;

const REVIEW_CATEGORIES = ["의류", "가방", "신발", "안경", "시계", "주얼리", "리폼"];

interface Shop {
  id: number;
  name: string;
  description: string;
  averageRating: number;
  reviewCount: number;
  address: string;
}

interface Review {
  id: number;
  rating: number;
  content: string | null;
  photos: string[];
  userName: string;
  shopName: string;
  createdAt: string;
}

function getPhotoUrl(objectPath: string): string {
  const domain = process.env.EXPO_PUBLIC_DOMAIN || "";
  return `https://${domain}/api/app/storage${objectPath}`;
}

export default function HomeScreen() {
  const insets = useSafeAreaInsets();
  const { itemCount } = useCart();
  const [shops, setShops] = useState<Shop[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [activeTab, setActiveTab] = useState<"repair" | "laundry">("repair");
  const [reviewCat, setReviewCat] = useState("의류");
  const [reviews, setReviews] = useState<Review[]>([]);
  const [reviewsLoading, setReviewsLoading] = useState(false);

  const fetchShops = useCallback(async () => {
    try {
      const data = await apiFetch<{ shops: Shop[] }>("/shops?limit=10");
      setShops(data.shops || []);
    } catch {
      setShops([]);
    } finally {
      setLoading(false);
    }
  }, []);

  const fetchReviews = useCallback(async (category: string) => {
    setReviewsLoading(true);
    try {
      const data = await apiFetch<{ reviews: Review[] }>(`/reviews/recent?limit=5&category=${encodeURIComponent(category)}`);
      setReviews(data.reviews || []);
    } catch {
      setReviews([]);
    } finally {
      setReviewsLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchShops();
  }, [fetchShops]);

  useEffect(() => {
    fetchReviews(reviewCat);
  }, [reviewCat, fetchReviews]);

  const onRefresh = useCallback(async () => {
    setRefreshing(true);
    await Promise.all([fetchShops(), fetchReviews(reviewCat)]);
    setRefreshing(false);
  }, [fetchShops, fetchReviews, reviewCat]);

  return (
    <View style={[styles.container, { paddingTop: insets.top }]}>
      <View style={styles.header}>
        <LogoMark size="sm" />
        <View style={styles.headerRight}>
          <Pressable onPress={() => router.push("/search")} style={styles.iconBtn}>
            <Feather name="search" size={22} color={C.text} />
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

      <View style={styles.tabRow}>
        <Pressable
          style={[styles.tab, activeTab === "repair" && styles.tabActive]}
          onPress={() => setActiveTab("repair")}
        >
          <Text style={[styles.tabText, activeTab === "repair" && styles.tabTextActive]}>
            수선/수리
          </Text>
        </Pressable>
        <Pressable
          style={[styles.tab, activeTab === "laundry" && styles.tabActive]}
          onPress={() => setActiveTab("laundry")}
        >
          <Text style={[styles.tabText, activeTab === "laundry" && styles.tabTextActive]}>
            세탁
          </Text>
        </Pressable>
      </View>

      <ScrollView
        showsVerticalScrollIndicator={false}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={C.primary} />}
      >
        <View style={styles.categorySection}>
          <Text style={styles.sectionTitle}>카테고리</Text>
          <View style={styles.categoryGrid}>
            {CATEGORIES.map((cat) => (
              <Pressable
                key={cat.id}
                style={styles.categoryItem}
                onPress={() => router.push(`/category/${cat.id}`)}
              >
                <View style={styles.categoryIcon}>
                  <Text style={styles.categoryEmoji}>{cat.icon}</Text>
                </View>
                <Text style={styles.categoryLabel}>{cat.label}</Text>
              </Pressable>
            ))}
          </View>
        </View>

        <View style={styles.section}>
          <Text style={styles.sectionTitle}>추천 수선집</Text>
          {loading ? (
            <ActivityIndicator color={C.primary} style={{ marginTop: 20 }} />
          ) : shops.length === 0 ? (
            <Text style={styles.emptyText}>등록된 수선집이 없습니다.</Text>
          ) : (
            shops.slice(0, 5).map((shop) => (
              <Pressable
                key={shop.id}
                style={styles.shopCard}
                onPress={() => router.push(`/shop/${shop.id}`)}
              >
                <View style={styles.shopHeader}>
                  <Text style={styles.shopName}>{shop.name}</Text>
                  <View style={styles.ratingRow}>
                    <Feather name="star" size={14} color="#F59E0B" />
                    <Text style={styles.ratingText}>
                      {(shop.averageRating || 0).toFixed(1)} ({shop.reviewCount || 0})
                    </Text>
                  </View>
                </View>
                <Text style={styles.shopDesc} numberOfLines={2}>
                  {shop.description || ""}
                </Text>
                <View style={styles.addressRow}>
                  <Feather name="map-pin" size={12} color={C.textTertiary} />
                  <Text style={styles.addressText} numberOfLines={1}>
                    {shop.address || "주소 미등록"}
                  </Text>
                </View>
              </Pressable>
            ))
          )}
        </View>

        <View style={styles.section}>
          <Text style={styles.sectionTitle}>수선집 고객들의 실제 리뷰</Text>
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.reviewCatScroll}
          >
            {REVIEW_CATEGORIES.map((cat) => (
              <Pressable
                key={cat}
                style={[styles.reviewCatChip, reviewCat === cat && styles.reviewCatChipActive]}
                onPress={() => setReviewCat(cat)}
              >
                <Text style={[styles.reviewCatText, reviewCat === cat && styles.reviewCatTextActive]}>
                  {cat}
                </Text>
              </Pressable>
            ))}
          </ScrollView>

          {reviewsLoading ? (
            <ActivityIndicator color={C.primary} style={{ marginTop: 16 }} />
          ) : reviews.length === 0 ? (
            <Text style={styles.noReviewText}>리뷰가 없습니다.</Text>
          ) : (
            reviews.map((review) => (
              <View key={review.id} style={styles.reviewCard}>
                <View style={styles.reviewHeader}>
                  <Text style={styles.reviewUser}>{review.userName}</Text>
                  <View style={styles.reviewRating}>
                    <Feather name="star" size={13} color={C.primary} />
                    <Text style={styles.reviewRatingText}>{review.rating.toFixed(1)}</Text>
                  </View>
                </View>
                {review.content && (
                  <Text style={styles.reviewContent} numberOfLines={3}>
                    {review.content}
                  </Text>
                )}
                {review.photos && review.photos.length > 0 && (
                  <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.reviewPhotoRow}>
                    {review.photos.map((photo, i) => (
                      <Image key={i} source={{ uri: getPhotoUrl(photo) }} style={styles.reviewPhoto} resizeMode="cover" />
                    ))}
                  </ScrollView>
                )}
                <Text style={styles.reviewShop}>{review.shopName}</Text>
              </View>
            ))
          )}
        </View>
        <View style={{ height: 40 }} />
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: C.background },
  header: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    paddingHorizontal: 20,
    paddingVertical: 12,
    backgroundColor: C.surface,
    borderBottomWidth: 1,
    borderBottomColor: C.border,
  },
  logo: { fontSize: 22, fontWeight: "700", color: C.primary },
  headerRight: { flexDirection: "row", gap: 12 },
  iconBtn: { padding: 4, position: "relative" },
  badge: {
    position: "absolute",
    top: -2,
    right: -4,
    backgroundColor: C.danger,
    borderRadius: 8,
    minWidth: 16,
    height: 16,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 4,
  },
  badgeText: { color: "#fff", fontSize: 10, fontWeight: "700" },
  tabRow: {
    flexDirection: "row",
    justifyContent: "center",
    gap: 8,
    paddingVertical: 10,
    backgroundColor: C.surface,
    borderBottomWidth: 1,
    borderBottomColor: C.border,
  },
  tab: {
    paddingHorizontal: 24,
    paddingVertical: 8,
    borderRadius: 20,
  },
  tabActive: {
    backgroundColor: C.primary,
  },
  tabText: {
    fontSize: 14,
    fontWeight: "600",
    color: C.textTertiary,
  },
  tabTextActive: {
    color: "#fff",
  },
  categorySection: { padding: 20 },
  sectionTitle: { fontSize: 18, fontWeight: "700", color: C.text, marginBottom: 16 },
  categoryGrid: { flexDirection: "row", flexWrap: "wrap", gap: 12 },
  categoryItem: { width: "22%", alignItems: "center", gap: 6 },
  categoryIcon: {
    width: 52,
    height: 52,
    borderRadius: 16,
    backgroundColor: C.primaryBg,
    alignItems: "center",
    justifyContent: "center",
  },
  categoryEmoji: { fontSize: 24 },
  categoryLabel: { fontSize: 12, color: C.text, fontWeight: "500" },
  section: { paddingHorizontal: 20, paddingBottom: 20 },
  shopCard: {
    backgroundColor: C.surface,
    borderRadius: 12,
    padding: 16,
    marginBottom: 12,
    borderWidth: 1,
    borderColor: C.border,
  },
  shopHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 8,
  },
  shopName: { fontSize: 16, fontWeight: "600", color: C.text, flex: 1 },
  ratingRow: { flexDirection: "row", alignItems: "center", gap: 4 },
  ratingText: { fontSize: 13, color: C.textSecondary },
  shopDesc: { fontSize: 14, color: C.textSecondary, marginBottom: 8, lineHeight: 20 },
  addressRow: { flexDirection: "row", alignItems: "center", gap: 4 },
  addressText: { fontSize: 12, color: C.textTertiary, flex: 1 },
  emptyText: { fontSize: 14, color: C.textTertiary, textAlign: "center", marginTop: 20 },
  reviewCatScroll: { gap: 8, paddingBottom: 12, marginTop: 4 },
  reviewCatChip: {
    paddingHorizontal: 16,
    paddingVertical: 7,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: C.border,
    backgroundColor: C.surface,
  },
  reviewCatChipActive: {
    backgroundColor: C.primary,
    borderColor: C.primary,
  },
  reviewCatText: { fontSize: 13, color: C.textSecondary },
  reviewCatTextActive: { color: "#fff", fontWeight: "600" },
  noReviewText: { fontSize: 13, color: C.textTertiary, paddingVertical: 16 },
  reviewCard: {
    backgroundColor: C.surface,
    borderRadius: 12,
    padding: 14,
    marginBottom: 10,
    borderWidth: 1,
    borderColor: C.border,
  },
  reviewHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 6,
  },
  reviewUser: { fontSize: 14, fontWeight: "600", color: C.text },
  reviewRating: { flexDirection: "row", alignItems: "center", gap: 3 },
  reviewRatingText: { fontSize: 13, fontWeight: "600", color: C.text },
  reviewContent: { fontSize: 13, color: C.textSecondary, lineHeight: 19, marginBottom: 6 },
  reviewPhotoRow: { gap: 6, marginBottom: 8 },
  reviewPhoto: { width: 80, height: 80, borderRadius: 8, backgroundColor: "#e5e7eb" },
  reviewShop: { fontSize: 12, color: C.textTertiary },
});
