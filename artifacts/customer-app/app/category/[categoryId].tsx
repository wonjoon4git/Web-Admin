import React, { useEffect, useState, useCallback } from "react";
import {
  View,
  Text,
  ScrollView,
  StyleSheet,
  Pressable,
  ActivityIndicator,
} from "react-native";
import { router, useLocalSearchParams } from "expo-router";
import { Feather } from "@expo/vector-icons";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { apiFetch } from "@/lib/api";
import { CATEGORIES } from "@/lib/constants";
import Colors from "@/constants/colors";

const C = Colors.light;

interface Shop {
  id: number;
  name: string;
  description: string;
  rating: number;
  reviewCount: number;
  address: string;
}

export default function CategoryShopsScreen() {
  const insets = useSafeAreaInsets();
  const { categoryId } = useLocalSearchParams<{ categoryId: string }>();
  const [shops, setShops] = useState<Shop[]>([]);
  const [loading, setLoading] = useState(true);

  const cat = CATEGORIES.find((c) => c.id === categoryId);

  const fetchShops = useCallback(async () => {
    try {
      const data = await apiFetch<{ shops: Shop[] }>(`/shops?category=${categoryId}`);
      setShops(data.shops || []);
    } catch {
      setShops([]);
    } finally {
      setLoading(false);
    }
  }, [categoryId]);

  useEffect(() => {
    fetchShops();
  }, [fetchShops]);

  return (
    <View style={[styles.container, { paddingTop: insets.top }]}>
      <View style={styles.header}>
        <Pressable onPress={() => router.back()} style={styles.backBtn}>
          <Feather name="arrow-left" size={22} color={C.text} />
        </Pressable>
        <Text style={styles.headerTitle}>{cat?.icon} {cat?.label || categoryId}</Text>
      </View>

      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.content}>
        {loading ? (
          <ActivityIndicator color={C.primary} style={{ marginTop: 40 }} />
        ) : shops.length === 0 ? (
          <View style={styles.emptyContainer}>
            <Feather name="search" size={48} color={C.textTertiary} />
            <Text style={styles.emptyTitle}>해당 카테고리에 수선집이 없습니다</Text>
          </View>
        ) : (
          shops.map((shop) => (
            <Pressable
              key={shop.id}
              style={styles.card}
              onPress={() => router.push(`/shop/${shop.id}`)}
            >
              <Text style={styles.shopName}>{shop.name}</Text>
              <Text style={styles.shopDesc} numberOfLines={2}>{shop.description}</Text>
              <View style={styles.metaRow}>
                <Feather name="star" size={12} color="#F59E0B" />
                <Text style={styles.metaText}>{shop.rating?.toFixed(1) || "0.0"} ({shop.reviewCount || 0})</Text>
                <Text style={styles.metaDot}>·</Text>
                <Feather name="map-pin" size={12} color={C.textTertiary} />
                <Text style={styles.metaText}>{shop.address || "주소 미등록"}</Text>
              </View>
            </Pressable>
          ))
        )}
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
  shopName: { fontSize: 16, fontWeight: "600", color: C.text, marginBottom: 6 },
  shopDesc: { fontSize: 14, color: C.textSecondary, marginBottom: 8, lineHeight: 20 },
  metaRow: { flexDirection: "row", alignItems: "center", gap: 4 },
  metaText: { fontSize: 12, color: C.textTertiary },
  metaDot: { fontSize: 12, color: C.textTertiary, marginHorizontal: 2 },
  emptyContainer: { alignItems: "center", justifyContent: "center", padding: 60, gap: 12 },
  emptyTitle: { fontSize: 15, color: C.textSecondary },
});
