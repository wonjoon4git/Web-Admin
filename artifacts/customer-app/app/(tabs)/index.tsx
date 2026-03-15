import React, { useEffect, useState, useCallback } from "react";
import {
  View,
  Text,
  ScrollView,
  StyleSheet,
  Pressable,
  RefreshControl,
  ActivityIndicator,
} from "react-native";
import { router } from "expo-router";
import { Feather } from "@expo/vector-icons";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { apiFetch } from "@/lib/api";
import { CATEGORIES } from "@/lib/constants";
import { useCart } from "@/contexts/CartContext";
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

export default function HomeScreen() {
  const insets = useSafeAreaInsets();
  const { itemCount } = useCart();
  const [shops, setShops] = useState<Shop[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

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

  useEffect(() => {
    fetchShops();
  }, [fetchShops]);

  const onRefresh = useCallback(async () => {
    setRefreshing(true);
    await fetchShops();
    setRefreshing(false);
  }, [fetchShops]);

  return (
    <View style={[styles.container, { paddingTop: insets.top }]}>
      <View style={styles.header}>
        <Text style={styles.logo}>수선집</Text>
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
            shops.map((shop) => (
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
                      {shop.rating?.toFixed(1) || "0.0"} ({shop.reviewCount || 0})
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
});
