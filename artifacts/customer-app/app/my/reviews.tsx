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
import { PngIcon } from "@/components/PngIcon";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { apiFetch } from "@/lib/api";
import Colors from "@/constants/colors";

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
  const domain = process.env.EXPO_PUBLIC_DOMAIN || "";
  return `https://${domain}/api/app/storage${objectPath}`;
}

export default function MyReviewsScreen() {
  const insets = useSafeAreaInsets();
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
    <View style={[styles.container, { paddingTop: insets.top }]}>
      <View style={styles.header}>
        <Pressable onPress={() => router.back()} style={styles.backBtn}>
          <PngIcon name="arrow-left" size={22} color={C.text} />
        </Pressable>
        <Text style={styles.headerTitle}>내 리뷰</Text>
      </View>
      <ScrollView
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={C.primary} />}
      >
        {loading ? (
          <ActivityIndicator color={C.primary} style={{ marginTop: 40 }} />
        ) : reviews.length === 0 ? (
          <View style={styles.emptyContainer}>
            <PngIcon name="star" size={48} color={C.textTertiary} />
            <Text style={styles.emptyTitle}>작성한 리뷰가 없습니다</Text>
          </View>
        ) : (
          reviews.map((review) => {
            const photos = review.photos ?? [];
            return (
              <View key={review.id} style={styles.card}>
                <View style={styles.cardHeader}>
                  <Text style={styles.shopName}>
                    {review.shopName || review.expert?.name || review.shop?.name || ""}
                  </Text>
                  <View style={styles.starsRow}>
                    {Array.from({ length: 5 }).map((_, i) => (
                      <Feather key={i} name="star" size={12} color={i < review.rating ? "#F59E0B" : C.border} />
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
          })
        )}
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
  headerTitle: { flex: 1, fontSize: 18, fontWeight: "700", color: C.text },
  content: { padding: 20 },
  card: {
    backgroundColor: C.surface,
    borderRadius: 12,
    padding: 16,
    marginBottom: 12,
    borderWidth: 1,
    borderColor: C.border,
  },
  cardHeader: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", marginBottom: 8 },
  shopName: { fontSize: 15, fontWeight: "600", color: C.text, flex: 1, marginRight: 8 },
  starsRow: { flexDirection: "row", gap: 2 },
  comment: { fontSize: 14, color: C.textSecondary, lineHeight: 20, marginBottom: 8 },
  photoRow: { gap: 8, marginBottom: 8 },
  photo: { width: 90, height: 90, borderRadius: 8, backgroundColor: C.border },
  date: { fontSize: 12, color: C.textTertiary, marginTop: 4 },
  emptyContainer: { alignItems: "center", justifyContent: "center", padding: 60, gap: 12 },
  emptyTitle: { fontSize: 16, fontWeight: "600", color: C.textSecondary },
});
