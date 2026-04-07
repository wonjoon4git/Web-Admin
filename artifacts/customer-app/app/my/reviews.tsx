import React, { useEffect, useState, useCallback } from "react";
import {
  View,
  Text,
  ScrollView,
  StyleSheet,
  RefreshControl,
  ActivityIndicator,
  Image,
} from "react-native";
import { ms, hs, vs } from "@/lib/scale";
import { router } from "expo-router";
import { PngIcon } from "@/components/PngIcon";
import { AppHeader } from "@/components/AppHeader";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { apiFetch } from "@/lib/api";
import Colors from "@/constants/colors";
import { getOrigin } from "@/lib/api";
import { useResponsive } from "@/lib/responsive";

const C = Colors.light;

interface Review {
  id: number;
  rating: number;
  content: string | null;
  photos: string[] | null;
  createdAt: string;
  expert?: { name: string };
  shop?: { name: string };
  shopName?: string;
}

function getPhotoUrl(objectPath: string): string {
  const domain = getOrigin();
  return `https://${domain}/api/app/storage${objectPath}`;
}

export default function MyReviewsScreen() {
  const insets = useSafeAreaInsets();
  const { isDesktop } = useResponsive();
  const [reviews, setReviews] = useState<Review[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const fetchReviews = useCallback(async () => {
    try {
      const data = await apiFetch<{ reviews: Review[] }>("/my/reviews");
      setReviews(data.reviews || []);
    } catch {
      setReviews([]);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchReviews();
  }, [fetchReviews]);

  const onRefresh = useCallback(async () => {
    setRefreshing(true);
    await fetchReviews();
    setRefreshing(false);
  }, [fetchReviews]);

  return (
    <View style={[styles.container, { paddingTop: insets.top }, isDesktop && styles.deskBg]}>
      <AppHeader title="내 리뷰" onBack={() => router.back()} />
      <ScrollView
        contentContainerStyle={[styles.content, isDesktop && styles.deskScrollContent]}
        showsVerticalScrollIndicator={false}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={C.primary} />}
      >
        <View style={isDesktop ? styles.deskCard : undefined}>
          {loading ? (
            <ActivityIndicator color={C.primary} style={{ marginTop: 40 }} />
          ) : reviews.length === 0 ? (
            <View style={styles.emptyContainer}>
              <PngIcon name="star" size={48} color={C.textTertiary} />
              <Text style={styles.emptyTitle}>작성한 리뷰가 없습니다</Text>
            </View>
          ) : (
            <View style={isDesktop ? { padding: 16 } : undefined}>
              {reviews.map((review) => {
                const photos = review.photos ?? [];
                return (
                  <View key={review.id} style={styles.card}>
                    <View style={styles.cardHeader}>
                      <Text style={styles.shopName}>
                        {review.shopName || review.expert?.name || review.shop?.name || ""}
                      </Text>
                      <View style={styles.starsRow}>
                        {Array.from({ length: 5 }).map((_, i) => (
                          <PngIcon key={i} name="star" size={12} color={i < review.rating ? "#2DB25E" : "#E0E0E0"} />
                        ))}
                      </View>
                    </View>
                    {review.content ? (
                      <Text style={styles.comment} numberOfLines={3}>{review.content}</Text>
                    ) : null}
                    {photos.length > 0 && (
                      <ScrollView
                        horizontal
                        showsHorizontalScrollIndicator={false}
                        contentContainerStyle={styles.photoRow}
                      >
                        {photos.map((photo, i) => (
                          <Image
                            key={i}
                            source={{ uri: getPhotoUrl(photo) }}
                            style={styles.photo}
                            resizeMode="cover"
                          />
                        ))}
                      </ScrollView>
                    )}
                    <Text style={styles.date}>{new Date(review.createdAt).toLocaleDateString("ko-KR")}</Text>
                  </View>
                );
              })}
            </View>
          )}
        </View>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: C.background },
  deskBg: { backgroundColor: "#F0F2F5" },
  content: { padding: hs(20) },
  deskScrollContent: { alignItems: "center", paddingVertical: 32, paddingHorizontal: 24, flexGrow: 1 },
  deskCard: {
    width: "100%",
    maxWidth: 720,
    backgroundColor: "#fff",
    borderRadius: 16,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.06,
    shadowRadius: 8,
    elevation: 2,
    overflow: "hidden",
  },
  card: {
    backgroundColor: C.surface,
    borderRadius: hs(12),
    padding: hs(16),
    marginBottom: vs(12),
    borderWidth: 1,
    borderColor: C.border,
  },
  cardHeader: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", marginBottom: vs(8) },
  shopName: { fontSize: ms(15), fontWeight: "600", color: C.text, flex: 1, marginRight: hs(8) },
  starsRow: { flexDirection: "row", gap: hs(2) },
  comment: { fontSize: ms(14), color: C.textSecondary, lineHeight: ms(20), marginBottom: vs(8) },
  photoRow: { gap: hs(8), marginBottom: vs(8) },
  photo: { width: hs(90), height: hs(90), borderRadius: hs(8), backgroundColor: C.border },
  date: { fontSize: ms(12), color: C.textTertiary, marginTop: vs(4) },
  emptyContainer: { alignItems: "center", justifyContent: "center", padding: hs(60), gap: vs(12) },
  emptyTitle: { fontSize: ms(16), fontWeight: "600", color: C.textSecondary },
});
