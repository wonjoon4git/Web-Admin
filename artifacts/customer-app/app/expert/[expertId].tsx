import React, { useEffect, useState, useCallback } from "react";
import {
  View,
  Text,
  ScrollView,
  StyleSheet,
  Pressable,
  ActivityIndicator,
  Alert,
} from "react-native";
import { router, useLocalSearchParams } from "expo-router";
import { Feather } from "@expo/vector-icons";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { apiFetch } from "@/lib/api";
import { useCart } from "@/contexts/CartContext";
import Colors from "@/constants/colors";

const C = Colors.light;

interface Service {
  id: number;
  title: string;
  description: string;
  price: number;
  category: string;
}

interface Review {
  id: number;
  rating: number;
  comment: string;
  createdAt: string;
  user?: { name: string };
}

interface ExpertDetail {
  id: number;
  name: string;
  specialty: string;
  bio: string;
  rating: number;
  reviewCount: number;
  shop?: { id: number; name: string };
  services: Service[];
  reviews: Review[];
}

export default function ExpertDetailScreen() {
  const insets = useSafeAreaInsets();
  const { expertId } = useLocalSearchParams<{ expertId: string }>();
  const { addItem, hasItem } = useCart();
  const [expert, setExpert] = useState<ExpertDetail | null>(null);
  const [loading, setLoading] = useState(true);

  const fetchExpert = useCallback(async () => {
    try {
      const data = await apiFetch<{ expert: ExpertDetail }>(`/experts/${expertId}`);
      setExpert(data.expert);
    } catch {
      Alert.alert("오류", "전문가 정보를 불러올 수 없습니다.");
    } finally {
      setLoading(false);
    }
  }, [expertId]);

  useEffect(() => {
    fetchExpert();
  }, [fetchExpert]);

  const handleAddToCart = (service: Service) => {
    if (!expert) return;
    if (hasItem(service.id)) {
      Alert.alert("알림", "이미 장바구니에 있습니다.");
      return;
    }
    addItem({
      serviceId: service.id,
      serviceTitle: service.title,
      price: service.price,
      expertId: expert.id,
      expertName: expert.name,
      shopId: expert.shop?.id ?? null,
      shopName: expert.shop?.name ?? null,
    });
    Alert.alert("장바구니", "서비스가 장바구니에 추가되었습니다.", [
      { text: "계속보기" },
      { text: "장바구니", onPress: () => router.push("/cart") },
    ]);
  };

  if (loading) {
    return (
      <View style={[styles.container, { paddingTop: insets.top }]}>
        <ActivityIndicator color={C.primary} style={{ marginTop: 100 }} />
      </View>
    );
  }

  if (!expert) {
    return (
      <View style={[styles.container, { paddingTop: insets.top }]}>
        <View style={styles.header}>
          <Pressable onPress={() => router.back()} style={styles.backBtn}>
            <Feather name="arrow-left" size={22} color={C.text} />
          </Pressable>
        </View>
        <View style={styles.emptyContainer}>
          <Text style={styles.emptyText}>전문가를 찾을 수 없습니다.</Text>
        </View>
      </View>
    );
  }

  return (
    <View style={[styles.container, { paddingTop: insets.top }]}>
      <View style={styles.header}>
        <Pressable onPress={() => router.back()} style={styles.backBtn}>
          <Feather name="arrow-left" size={22} color={C.text} />
        </Pressable>
        <Text style={styles.headerTitle} numberOfLines={1}>{expert.name}</Text>
        <Pressable onPress={() => router.push("/cart")} style={styles.cartBtn}>
          <Feather name="shopping-cart" size={20} color={C.text} />
        </Pressable>
      </View>

      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.content}>
        <View style={styles.profileCard}>
          <View style={styles.avatar}>
            <Feather name="user" size={36} color={C.primary} />
          </View>
          <Text style={styles.expertName}>{expert.name}</Text>
          <Text style={styles.specialty}>{expert.specialty || "수선 전문가"}</Text>
          <View style={styles.ratingRow}>
            <Feather name="star" size={16} color="#F59E0B" />
            <Text style={styles.ratingText}>{expert.rating?.toFixed(1) || "0.0"} ({expert.reviewCount || 0}개 리뷰)</Text>
          </View>
          {expert.shop && (
            <Pressable onPress={() => router.push(`/shop/${expert.shop!.id}`)} style={styles.shopLink}>
              <Feather name="home" size={14} color={C.primary} />
              <Text style={styles.shopLinkText}>{expert.shop.name}</Text>
            </Pressable>
          )}
          {expert.bio ? <Text style={styles.bio}>{expert.bio}</Text> : null}
        </View>

        <View style={styles.section}>
          <Text style={styles.sectionTitle}>서비스</Text>
          {(!expert.services || expert.services.length === 0) ? (
            <Text style={styles.emptyText}>등록된 서비스가 없습니다.</Text>
          ) : (
            expert.services.map((svc) => (
              <View key={svc.id} style={styles.serviceCard}>
                <View style={{ flex: 1 }}>
                  <Text style={styles.serviceTitle}>{svc.title}</Text>
                  {svc.description ? <Text style={styles.serviceDesc}>{svc.description}</Text> : null}
                  <Text style={styles.servicePrice}>{svc.price.toLocaleString()}원</Text>
                </View>
                <Pressable
                  style={[styles.addBtn, hasItem(svc.id) && styles.addBtnDisabled]}
                  onPress={() => handleAddToCart(svc)}
                  disabled={hasItem(svc.id)}
                >
                  <Feather name={hasItem(svc.id) ? "check" : "plus"} size={16} color={hasItem(svc.id) ? C.textTertiary : "#fff"} />
                </Pressable>
              </View>
            ))
          )}
        </View>

        <View style={styles.section}>
          <Text style={styles.sectionTitle}>리뷰</Text>
          {(!expert.reviews || expert.reviews.length === 0) ? (
            <Text style={styles.emptyText}>아직 리뷰가 없습니다.</Text>
          ) : (
            expert.reviews.slice(0, 5).map((review) => (
              <View key={review.id} style={styles.reviewCard}>
                <View style={styles.reviewHeader}>
                  <Text style={styles.reviewerName}>{review.user?.name || "이용자"}</Text>
                  <View style={styles.reviewStars}>
                    {Array.from({ length: 5 }).map((_, i) => (
                      <Feather key={i} name="star" size={12} color={i < review.rating ? "#F59E0B" : C.border} />
                    ))}
                  </View>
                </View>
                <Text style={styles.reviewComment}>{review.comment}</Text>
                <Text style={styles.reviewDate}>{new Date(review.createdAt).toLocaleDateString("ko-KR")}</Text>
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
  cartBtn: { padding: 4 },
  content: { padding: 20 },
  profileCard: {
    backgroundColor: C.surface,
    borderRadius: 12,
    padding: 24,
    alignItems: "center",
    marginBottom: 16,
    borderWidth: 1,
    borderColor: C.border,
    gap: 8,
  },
  avatar: {
    width: 72,
    height: 72,
    borderRadius: 36,
    backgroundColor: C.primaryBg,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 4,
  },
  expertName: { fontSize: 22, fontWeight: "700", color: C.text },
  specialty: { fontSize: 14, color: C.textSecondary },
  ratingRow: { flexDirection: "row", alignItems: "center", gap: 6 },
  ratingText: { fontSize: 14, color: C.textSecondary },
  shopLink: { flexDirection: "row", alignItems: "center", gap: 6, marginTop: 4 },
  shopLinkText: { fontSize: 14, color: C.primary, fontWeight: "500" },
  bio: { fontSize: 14, color: C.textSecondary, lineHeight: 22, textAlign: "center", marginTop: 4 },
  section: { marginBottom: 16 },
  sectionTitle: { fontSize: 18, fontWeight: "700", color: C.text, marginBottom: 12 },
  serviceCard: {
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
  serviceTitle: { fontSize: 15, fontWeight: "600", color: C.text },
  serviceDesc: { fontSize: 13, color: C.textSecondary, marginTop: 2 },
  servicePrice: { fontSize: 15, fontWeight: "700", color: C.primary, marginTop: 4 },
  addBtn: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: C.primary,
    alignItems: "center",
    justifyContent: "center",
  },
  addBtnDisabled: { backgroundColor: C.surfaceSecondary },
  reviewCard: {
    backgroundColor: C.surface,
    borderRadius: 12,
    padding: 14,
    marginBottom: 10,
    borderWidth: 1,
    borderColor: C.border,
  },
  reviewHeader: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", marginBottom: 6 },
  reviewerName: { fontSize: 14, fontWeight: "600", color: C.text },
  reviewStars: { flexDirection: "row", gap: 2 },
  reviewComment: { fontSize: 14, color: C.textSecondary, lineHeight: 20 },
  reviewDate: { fontSize: 12, color: C.textTertiary, marginTop: 6 },
  emptyContainer: { flex: 1, alignItems: "center", justifyContent: "center", padding: 40 },
  emptyText: { fontSize: 14, color: C.textTertiary, textAlign: "center" },
});
