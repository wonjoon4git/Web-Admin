import React, { useEffect, useState, useCallback } from "react";
import {
  View,
  Text,
  ScrollView,
  StyleSheet,
  Pressable,
  RefreshControl,
  ActivityIndicator,
  TextInput,
} from "react-native";
import { router } from "expo-router";
import { Feather } from "@expo/vector-icons";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { apiFetch } from "@/lib/api";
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

export default function MapScreen() {
  const insets = useSafeAreaInsets();
  const [shops, setShops] = useState<Shop[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [search, setSearch] = useState("");

  const fetchShops = useCallback(async () => {
    try {
      const query = search.trim() ? `?search=${encodeURIComponent(search.trim())}` : "";
      const data = await apiFetch<{ shops: Shop[] }>(`/shops${query}`);
      setShops(data.shops || []);
    } catch {
      setShops([]);
    } finally {
      setLoading(false);
    }
  }, [search]);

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
        <Text style={styles.headerTitle}>내 주변 수선집</Text>
      </View>

      <View style={styles.mapPlaceholder}>
        <Feather name="map" size={32} color={C.textTertiary} />
        <Text style={styles.mapPlaceholderText}>지도 기능 준비 중</Text>
      </View>

      <View style={styles.searchBar}>
        <Feather name="search" size={16} color={C.textTertiary} />
        <TextInput
          style={styles.searchInput}
          placeholder="수선집 검색"
          placeholderTextColor={C.textTertiary}
          value={search}
          onChangeText={setSearch}
          onSubmitEditing={fetchShops}
          returnKeyType="search"
        />
        {search.length > 0 && (
          <Pressable onPress={() => { setSearch(""); }}>
            <Feather name="x-circle" size={16} color={C.textTertiary} />
          </Pressable>
        )}
      </View>

      <View style={styles.listHeader}>
        <Text style={styles.listTitle}>수선집 목록</Text>
        <Text style={styles.listCount}>{shops.length}개</Text>
      </View>

      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={styles.listContent}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={C.primary} />}
      >
        {loading ? (
          <ActivityIndicator color={C.primary} style={{ marginTop: 20 }} />
        ) : shops.length === 0 ? (
          <View style={styles.emptyContainer}>
            <Feather name="map-pin" size={36} color={C.textTertiary} />
            <Text style={styles.emptyText}>검색 결과가 없습니다</Text>
          </View>
        ) : (
          shops.map((shop) => (
            <Pressable
              key={shop.id}
              style={styles.shopCard}
              onPress={() => router.push(`/shop/${shop.id}`)}
            >
              <View style={styles.shopCardLeft}>
                <View style={styles.shopIcon}>
                  <Feather name="home" size={16} color={C.primary} />
                </View>
              </View>
              <View style={styles.shopCardRight}>
                <Text style={styles.shopName}>{shop.name}</Text>
                <View style={styles.ratingRow}>
                  <Feather name="star" size={12} color="#F59E0B" />
                  <Text style={styles.ratingText}>
                    {shop.rating?.toFixed(1) || "0.0"} ({shop.reviewCount || 0})
                  </Text>
                </View>
                <View style={styles.addressRow}>
                  <Feather name="map-pin" size={11} color={C.textTertiary} />
                  <Text style={styles.addressText} numberOfLines={1}>
                    {shop.address || "주소 미등록"}
                  </Text>
                </View>
              </View>
              <Feather name="chevron-right" size={16} color={C.textTertiary} />
            </Pressable>
          ))
        )}
        <View style={{ height: 100 }} />
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: C.background },
  header: {
    paddingHorizontal: 20,
    paddingVertical: 14,
    backgroundColor: C.surface,
    borderBottomWidth: 1,
    borderBottomColor: C.border,
  },
  headerTitle: { fontSize: 18, fontWeight: "700", color: C.text },
  mapPlaceholder: {
    height: 160,
    backgroundColor: C.surfaceSecondary,
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    borderBottomWidth: 1,
    borderBottomColor: C.border,
  },
  mapPlaceholderText: { fontSize: 13, color: C.textTertiary },
  searchBar: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: C.surface,
    marginHorizontal: 16,
    marginTop: 12,
    borderRadius: 10,
    paddingHorizontal: 12,
    height: 40,
    gap: 8,
    borderWidth: 1,
    borderColor: C.border,
  },
  searchInput: { flex: 1, fontSize: 14, color: C.text },
  listHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    paddingHorizontal: 20,
    paddingTop: 16,
    paddingBottom: 8,
  },
  listTitle: { fontSize: 16, fontWeight: "700", color: C.text },
  listCount: { fontSize: 13, color: C.textTertiary },
  listContent: { paddingHorizontal: 16 },
  shopCard: {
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
  shopCardLeft: {},
  shopIcon: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: C.primaryBg,
    alignItems: "center",
    justifyContent: "center",
  },
  shopCardRight: { flex: 1, gap: 2 },
  shopName: { fontSize: 15, fontWeight: "600", color: C.text },
  ratingRow: { flexDirection: "row", alignItems: "center", gap: 4 },
  ratingText: { fontSize: 12, color: C.textSecondary },
  addressRow: { flexDirection: "row", alignItems: "center", gap: 4 },
  addressText: { fontSize: 12, color: C.textTertiary, flex: 1 },
  emptyContainer: { alignItems: "center", justifyContent: "center", padding: 40, gap: 10 },
  emptyText: { fontSize: 14, color: C.textTertiary },
});
