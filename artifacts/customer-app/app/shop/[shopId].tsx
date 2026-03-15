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
import { useAuth } from "@/contexts/AuthContext";
import Colors from "@/constants/colors";

const C = Colors.light;

interface Expert {
  id: number;
  name: string;
  specialty: string;
  rating: number;
  reviewCount: number;
}

interface Shop {
  id: number;
  name: string;
  description: string;
  address: string;
  phone: string;
  rating: number;
  reviewCount: number;
  operatingHours: string;
  experts: Expert[];
}

export default function ShopDetailScreen() {
  const insets = useSafeAreaInsets();
  const { shopId } = useLocalSearchParams<{ shopId: string }>();
  const { token } = useAuth();
  const [shop, setShop] = useState<Shop | null>(null);
  const [loading, setLoading] = useState(true);
  const [isFavorite, setIsFavorite] = useState(false);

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

  useEffect(() => {
    fetchShop();
    if (token) {
      apiFetch<{ isFavorite: boolean }>(`/favorites/check/${shopId}`)
        .then((d) => setIsFavorite(d.isFavorite))
        .catch(() => {});
    }
  }, [fetchShop, shopId, token]);

  const toggleFavorite = async () => {
    if (!token) {
      router.push("/login");
      return;
    }
    try {
      if (isFavorite) {
        await apiFetch(`/favorites/${shopId}`, { method: "DELETE" });
      } else {
        await apiFetch("/favorites", { method: "POST", body: JSON.stringify({ shopId: Number(shopId) }) });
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
            <Feather name="arrow-left" size={22} color={C.text} />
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
          <Feather name="arrow-left" size={22} color={C.text} />
        </Pressable>
        <Text style={styles.headerTitle} numberOfLines={1}>{shop.name}</Text>
        <Pressable onPress={toggleFavorite} style={styles.favBtn}>
          <Feather name="heart" size={22} color={isFavorite ? C.danger : C.textTertiary} />
        </Pressable>
      </View>

      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.content}>
        <View style={styles.infoCard}>
          <Text style={styles.shopName}>{shop.name}</Text>
          <View style={styles.ratingRow}>
            <Feather name="star" size={16} color="#F59E0B" />
            <Text style={styles.ratingText}>{shop.rating?.toFixed(1) || "0.0"} ({shop.reviewCount || 0}개 리뷰)</Text>
          </View>
          {shop.description ? <Text style={styles.description}>{shop.description}</Text> : null}
        </View>

        <View style={styles.detailCard}>
          <View style={styles.detailRow}>
            <Feather name="map-pin" size={16} color={C.textSecondary} />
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
                <View style={styles.expertAvatar}>
                  <Feather name="user" size={20} color={C.primary} />
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={styles.expertName}>{expert.name}</Text>
                  <Text style={styles.expertSpecialty}>{expert.specialty || "수선 전문가"}</Text>
                  <View style={styles.expertRating}>
                    <Feather name="star" size={12} color="#F59E0B" />
                    <Text style={styles.expertRatingText}>{expert.rating?.toFixed(1) || "0.0"} ({expert.reviewCount || 0})</Text>
                  </View>
                </View>
                <Feather name="chevron-right" size={18} color={C.textTertiary} />
              </Pressable>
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
  infoCard: {
    backgroundColor: C.surface,
    borderRadius: 12,
    padding: 20,
    marginBottom: 12,
    borderWidth: 1,
    borderColor: C.border,
    gap: 8,
  },
  shopName: { fontSize: 22, fontWeight: "700", color: C.text },
  ratingRow: { flexDirection: "row", alignItems: "center", gap: 6 },
  ratingText: { fontSize: 14, color: C.textSecondary },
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
  emptyContainer: { flex: 1, alignItems: "center", justifyContent: "center", padding: 40 },
  emptyText: { fontSize: 14, color: C.textTertiary, textAlign: "center" },
});
