import React, { useEffect, useState, useCallback } from "react";
import {
  View,
  Text,
  ScrollView,
  StyleSheet,
  Pressable,
  ActivityIndicator,
  Alert,
  Image,
} from "react-native";
import { router, useLocalSearchParams } from "expo-router";
import { Feather } from "@expo/vector-icons";
import { PngIcon } from "@/components/PngIcon";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { apiFetch } from "@/lib/api";
import { useAuth } from "@/contexts/AuthContext";
import Colors from "@/constants/colors";

const C = Colors.light;
const EXPERT_PLACEHOLDER = require("../../assets/images/icon-profile-placeholder.png");

interface Expert {
  id: number;
  name: string;
  specialty: string;
  rating: number;
  reviewCount: number;
  profileImageUrl?: string | null;
  specialties?: string[];
}

interface Review {
  id: number;
  rating: number;
  content: string | null;
  photos: string[];
  userName: string;
  createdAt: string;
}

interface Shop {
  id: number;
  name: string;
  description: string;
  address: string;
  phone: string;
  rating: number;
  reviewCount: number;
  favoriteCount: number;
  operatingHours: string;
  experts: Expert[];
  imageUrl: string | null;
  galleryImages: string[];
}

function getPhotoUrl(objectPath: string, baseUrl: string): string {
  return `${baseUrl}/api/app/storage${objectPath}`;
}

export default function ShopDetailScreen() {
  const insets = useSafeAreaInsets();
  const { shopId } = useLocalSearchParams<{ shopId: string }>();
  const { token } = useAuth();
  const [shop, setShop] = useState<Shop | null>(null);
  const [loading, setLoading] = useState(true);
  const [isFavorite, setIsFavorite] = useState(false);
  const [favoriteId, setFavoriteId] = useState<number | null>(null);
  const [reviews, setReviews] = useState<Review[]>([]);
  const [reviewsLoading, setReviewsLoading] = useState(false);

  const baseUrl = `https://${process.env.EXPO_PUBLIC_DOMAIN || ""}`;

  const fetchShop = useCallback(async () => {
    try {
      const data = await apiFetch<{ shop: Shop }>(`/shops/${shopId}`);
      setShop(data.shop);
    } catch {
      Alert.alert("오류", "수선집 정보를 불러올 수 없습니다.");
    } finally {
      setLoading(false);
    }
  }, [shopId]);

  const fetchReviews = useCallback(async () => {
    setReviewsLoading(true);
    try {
      const data = await apiFetch<{ reviews: Review[] }>(`/shops/${shopId}/reviews?limit=10`);
      setReviews(data.reviews || []);
    } catch {
      setReviews([]);
    } finally {
      setReviewsLoading(false);
    }
  }, [shopId]);

  useEffect(() => {
    fetchShop();
    fetchReviews();
    if (token) {
      apiFetch<{ isFavorite: boolean; favoriteId: number | null }>(`/favorites/check/shop/${shopId}`)
        .then((d) => { setIsFavorite(d.isFavorite); setFavoriteId(d.favoriteId); })
        .catch(() => {});
    }
  }, [fetchShop, fetchReviews, shopId, token]);

  const toggleFavorite = async () => {
    if (!token) {
      router.push("/login");
      return;
    }
    try {
      if (isFavorite && favoriteId) {
        await apiFetch(`/favorites/${favoriteId}`, { method: "DELETE" });
        setFavoriteId(null);
        setShop(s => s ? { ...s, favoriteCount: Math.max(0, (s.favoriteCount ?? 1) - 1) } : s);
      } else {
        const data = await apiFetch<{ id: number }>("/favorites", {
          method: "POST",
          body: JSON.stringify({ shopId: Number(shopId) }),
        });
        setFavoriteId(data.id);
        setShop(s => s ? { ...s, favoriteCount: (s.favoriteCount ?? 0) + 1 } : s);
      }
      setIsFavorite(!isFavorite);
    } catch {}
  };

  if (loading) {
    return (
      <View style={[styles.container, { paddingTop: insets.top }]}>
        <ActivityIndicator color={C.primary} style={{ marginTop: 100 }} />
      </View>
    );
  }

  if (!shop) {
    return (
      <View style={[styles.container, { paddingTop: insets.top }]}>
        <View style={styles.header}>
          <Pressable onPress={() => router.back()} style={styles.backBtn}>
            <PngIcon name="arrow-left" size={22} color={C.text} />
          </Pressable>
        </View>
        <View style={styles.emptyContainer}>
          <Text style={styles.emptyText}>수선집을 찾을 수 없습니다.</Text>
        </View>
      </View>
    );
  }

  return (
    <View style={[styles.container, { paddingTop: insets.top }]}>
      <View style={styles.header}>
        <Pressable onPress={() => router.back()} style={styles.backBtn}>
          <PngIcon name="arrow-left" size={22} color={C.text} />
        </Pressable>
        <Text style={styles.headerTitle} numberOfLines={1}>{shop.name}</Text>
        <Pressable onPress={toggleFavorite} style={styles.favBtn}>
          <PngIcon name={isFavorite ? "heart" : "heart-outline"} size={22} color={isFavorite ? "#FF3B5C" : "#BBBBBB"} />
        </Pressable>
      </View>

      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.content}>
        {/* Gallery images */}
        {(shop.galleryImages ?? []).length > 0 && (
          <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.galleryStrip} contentContainerStyle={styles.galleryStripContent}>
            {shop.galleryImages.map((img, i) => (
              <Image key={i} source={{ uri: getPhotoUrl(img, baseUrl) }} style={styles.galleryImg} />
            ))}
          </ScrollView>
        )}

        <View style={styles.infoCard}>
          <View style={styles.shopNameRow}>
            {shop.imageUrl ? (
              <Image source={{ uri: getPhotoUrl(shop.imageUrl, baseUrl) }} style={styles.shopProfileImg} />
            ) : null}
            <Text style={styles.shopName}>{shop.name}</Text>
          </View>
          <View style={styles.ratingRow}>
            <PngIcon name="star" size={16} color="#2DB25E" />
            <Text style={styles.ratingText}>{shop.rating > 0 ? shop.rating.toFixed(1) : "-"} ({shop.reviewCount || 0}개 리뷰)</Text>
            <View style={styles.ratingDivider} />
            <Pressable onPress={toggleFavorite} style={styles.heartPressRow} hitSlop={8}>
              <PngIcon name={isFavorite ? "heart" : "heart-outline"} size={15} color={isFavorite ? "#FF3B5C" : "#BBBBBB"} />
              <Text style={[styles.ratingText, isFavorite && { color: "#FF3B5C" }]}>{shop.favoriteCount || 0}</Text>
            </Pressable>
          </View>
          {shop.description ? <Text style={styles.description}>{shop.description}</Text> : null}
        </View>

        <View style={styles.detailCard}>
          <View style={styles.detailRow}>
            <PngIcon name="map-pin" size={16} color={C.textSecondary} />
            <Text style={styles.detailText}>{shop.address || "주소 미등록"}</Text>
          </View>
          {shop.phone ? (
            <View style={styles.detailRow}>
              <Feather name="phone" size={16} color={C.textSecondary} />
              <Text style={styles.detailText}>{shop.phone}</Text>
            </View>
          ) : null}
          {shop.operatingHours ? (
            <View style={styles.detailRow}>
              <Feather name="clock" size={16} color={C.textSecondary} />
              <Text style={styles.detailText}>{shop.operatingHours}</Text>
            </View>
          ) : null}
        </View>

        <View style={styles.section}>
          <Text style={styles.sectionTitle}>전문가</Text>
          {(!shop.experts || shop.experts.length === 0) ? (
            <Text style={styles.emptyText}>등록된 전문가가 없습니다.</Text>
          ) : (
            shop.experts.map((expert) => (
              <Pressable
                key={expert.id}
                style={styles.expertCard}
                onPress={() => router.push(`/expert/${expert.id}`)}
              >
                <Image
                  source={expert.profileImageUrl ? { uri: expert.profileImageUrl } : EXPERT_PLACEHOLDER}
                  style={styles.expertAvatar}
                  resizeMode="cover"
                />
                <View style={{ flex: 1 }}>
                  <Text style={styles.expertName}>{expert.name}</Text>
                  <Text style={styles.expertSpecialty}>{(expert.specialties as string[] | undefined)?.join(", ") || "수선 전문가"}</Text>
                </View>
                <PngIcon name="chevron-right" size={18} color={C.textTertiary} />
              </Pressable>
            ))
          )}
        </View>

        <View style={styles.section}>
          <Text style={styles.sectionTitle}>리뷰</Text>
          {reviewsLoading ? (
            <ActivityIndicator color={C.primary} style={{ marginTop: 16 }} />
          ) : reviews.length === 0 ? (
            <Text style={styles.emptyText}>아직 리뷰가 없습니다.</Text>
          ) : (
            reviews.map((review) => (
              <View key={review.id} style={styles.reviewCard}>
                <View style={styles.reviewHeader}>
                  <Text style={styles.reviewUser}>{review.userName}</Text>
                  <View style={styles.reviewStars}>
                    {Array.from({ length: 5 }).map((_, i) => (
                      <PngIcon key={i} name="star" size={12} color={i < review.rating ? "#2DB25E" : "#E0E0E0"} />
                    ))}
                  </View>
                </View>
                {review.content ? (
                  <Text style={styles.reviewContent} numberOfLines={4}>{review.content}</Text>
                ) : null}
                {review.photos && review.photos.length > 0 && (
                  <ScrollView
                    horizontal
                    showsHorizontalScrollIndicator={false}
                    contentContainerStyle={styles.reviewPhotos}
                  >
                    {review.photos.map((photo, i) => (
                      <Image
                        key={i}
                        source={{ uri: getPhotoUrl(photo, baseUrl) }}
                        style={styles.reviewPhoto}
                        resizeMode="cover"
                      />
                    ))}
                  </ScrollView>
                )}
                <Text style={styles.reviewDate}>
                  {new Date(review.createdAt).toLocaleDateString("ko-KR")}
                </Text>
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
    alignItems: "center",
    paddingHorizontal: 16,
    paddingVertical: 12,
    backgroundColor: C.surface,
    borderBottomWidth: 1,
    borderBottomColor: C.border,
    gap: 12,
  },
  backBtn: { padding: 4 },
  headerTitle: { flex: 1, fontSize: 17, fontWeight: "600", color: C.text },
  favBtn: { padding: 4 },
  content: { padding: 20 },
  galleryStrip: { marginBottom: 12 },
  galleryStripContent: { gap: 6, paddingHorizontal: 0 },
  galleryImg: { width: 180, height: 130, borderRadius: 12, backgroundColor: "#E8EAED" },
  infoCard: {
    backgroundColor: C.surface,
    borderRadius: 12,
    padding: 20,
    marginBottom: 12,
    borderWidth: 1,
    borderColor: C.border,
    gap: 8,
  },
  shopNameRow: { flexDirection: "row", alignItems: "center", gap: 10 },
  shopProfileImg: { width: 44, height: 44, borderRadius: 22 },
  shopName: { fontSize: 22, fontWeight: "700", color: C.text, flex: 1 },
  ratingRow: { flexDirection: "row", alignItems: "center", gap: 6 },
  ratingDivider: { width: 1, height: 12, backgroundColor: C.border },
  ratingText: { fontSize: 14, color: C.textSecondary },
  heartPressRow: { flexDirection: "row", alignItems: "center", gap: 3 },
  description: { fontSize: 14, color: C.textSecondary, lineHeight: 22 },
  detailCard: {
    backgroundColor: C.surface,
    borderRadius: 12,
    padding: 16,
    marginBottom: 12,
    borderWidth: 1,
    borderColor: C.border,
    gap: 12,
  },
  detailRow: { flexDirection: "row", alignItems: "center", gap: 10 },
  detailText: { fontSize: 14, color: C.text, flex: 1 },
  section: { marginTop: 8 },
  sectionTitle: { fontSize: 18, fontWeight: "700", color: C.text, marginBottom: 12 },
  expertCard: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: C.surface,
    borderRadius: 12,
    padding: 14,
    marginBottom: 10,
    borderWidth: 1,
    borderColor: C.border,
    gap: 12,
  },
  expertAvatar: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: C.primaryBg,
    alignItems: "center",
    justifyContent: "center",
  },
  expertName: { fontSize: 15, fontWeight: "600", color: C.text },
  expertSpecialty: { fontSize: 13, color: C.textSecondary, marginTop: 2 },
  expertRating: { flexDirection: "row", alignItems: "center", gap: 4, marginTop: 4 },
  expertRatingText: { fontSize: 12, color: C.textTertiary },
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
  reviewStars: { flexDirection: "row", gap: 2 },
  reviewContent: { fontSize: 14, color: C.textSecondary, lineHeight: 20, marginBottom: 8 },
  reviewPhotos: { gap: 8, marginBottom: 8 },
  reviewPhoto: { width: 100, height: 100, borderRadius: 8, backgroundColor: C.border },
  reviewDate: { fontSize: 12, color: C.textTertiary },
  emptyContainer: { flex: 1, alignItems: "center", justifyContent: "center", padding: 40 },
  emptyText: { fontSize: 14, color: C.textTertiary, textAlign: "center" },
});
