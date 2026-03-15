import React, { useEffect, useState, useCallback, useMemo } from "react";
import {
  View,
  Text,
  ScrollView,
  StyleSheet,
  Pressable,
  ActivityIndicator,
  FlatList,
} from "react-native";
import { router, useLocalSearchParams } from "expo-router";
import { Feather } from "@expo/vector-icons";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { apiFetch } from "@/lib/api";
import { CATEGORIES, CATEGORY_FILTER_OPTIONS } from "@/lib/constants";
import Colors from "@/constants/colors";

const C = Colors.light;

interface Shop {
  id: number;
  name: string;
  description: string;
  averageRating: number;
  reviewCount: number;
  address: string;
  categories: string[];
}

const SORT_OPTIONS = [
  { key: "default", label: "기본순" },
  { key: "rating", label: "평점순" },
  { key: "reviews", label: "리뷰많은순" },
  { key: "name", label: "이름순" },
] as const;

type SortKey = (typeof SORT_OPTIONS)[number]["key"];

export default function CategoryShopsScreen() {
  const insets = useSafeAreaInsets();
  const { categoryId } = useLocalSearchParams<{ categoryId: string }>();
  const [shops, setShops] = useState<Shop[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedFilters, setSelectedFilters] = useState<string[]>([]);
  const [sortKey, setSortKey] = useState<SortKey>("default");
  const [showSortMenu, setShowSortMenu] = useState(false);

  const cat = CATEGORIES.find((c) => c.id === categoryId);
  const categoryLabel = cat?.label || categoryId;
  const filterOptions = categoryId ? (CATEGORY_FILTER_OPTIONS[categoryId] || []) : [];

  const fetchShops = useCallback(async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams();
      params.set("category", categoryLabel);
      for (const svc of selectedFilters) {
        params.append("services", svc);
      }
      const data = await apiFetch<{ shops: Shop[] }>(`/shops?${params.toString()}`);
      setShops(data.shops || []);
    } catch {
      setShops([]);
    } finally {
      setLoading(false);
    }
  }, [categoryLabel, selectedFilters]);

  useEffect(() => {
    fetchShops();
  }, [fetchShops]);

  const toggleFilter = (filter: string) => {
    setSelectedFilters((prev) =>
      prev.includes(filter) ? prev.filter((f) => f !== filter) : [...prev, filter]
    );
  };

  const clearFilters = () => {
    setSelectedFilters([]);
  };

  const sortedShops = useMemo(() => {
    const sorted = [...shops];
    switch (sortKey) {
      case "rating":
        return sorted.sort((a, b) => (b.averageRating || 0) - (a.averageRating || 0));
      case "reviews":
        return sorted.sort((a, b) => (b.reviewCount || 0) - (a.reviewCount || 0));
      case "name":
        return sorted.sort((a, b) => a.name.localeCompare(b.name, "ko"));
      default:
        return sorted;
    }
  }, [shops, sortKey]);

  return (
    <View style={[styles.container, { paddingTop: insets.top }]}>
      <View style={styles.header}>
        <Pressable onPress={() => router.back()} style={styles.backBtn}>
          <Feather name="arrow-left" size={22} color={C.text} />
        </Pressable>
        <Text style={styles.headerTitle}>{cat?.icon} {categoryLabel}</Text>
        <Pressable onPress={() => setShowSortMenu(!showSortMenu)} style={styles.sortBtn}>
          <Feather name="sliders" size={18} color={C.textSecondary} />
        </Pressable>
      </View>

      {showSortMenu && (
        <View style={styles.sortMenu}>
          {SORT_OPTIONS.map((opt) => (
            <Pressable
              key={opt.key}
              style={[styles.sortOption, sortKey === opt.key && styles.sortOptionActive]}
              onPress={() => { setSortKey(opt.key); setShowSortMenu(false); }}
            >
              <Text style={[styles.sortOptionText, sortKey === opt.key && styles.sortOptionTextActive]}>
                {opt.label}
              </Text>
              {sortKey === opt.key && <Feather name="check" size={16} color={C.primary} />}
            </Pressable>
          ))}
        </View>
      )}

      {filterOptions.length > 0 && (
        <View style={styles.filterSection}>
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.filterScroll}
          >
            {selectedFilters.length > 0 && (
              <Pressable style={styles.clearChip} onPress={clearFilters}>
                <Feather name="x" size={14} color={C.danger} />
                <Text style={styles.clearChipText}>초기화</Text>
              </Pressable>
            )}
            {filterOptions.map((filter) => {
              const isActive = selectedFilters.includes(filter);
              return (
                <Pressable
                  key={filter}
                  style={[styles.filterChip, isActive && styles.filterChipActive]}
                  onPress={() => toggleFilter(filter)}
                >
                  <Text style={[styles.filterChipText, isActive && styles.filterChipTextActive]}>
                    {filter}
                  </Text>
                </Pressable>
              );
            })}
          </ScrollView>
        </View>
      )}

      <View style={styles.resultBar}>
        <Text style={styles.resultCount}>
          {loading ? "검색 중..." : `${sortedShops.length}개의 수선집`}
        </Text>
        <Pressable onPress={() => setShowSortMenu(!showSortMenu)} style={styles.sortLabel}>
          <Text style={styles.sortLabelText}>
            {SORT_OPTIONS.find((o) => o.key === sortKey)?.label}
          </Text>
          <Feather name="chevron-down" size={14} color={C.textSecondary} />
        </Pressable>
      </View>

      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.content}>
        {loading ? (
          <ActivityIndicator color={C.primary} style={{ marginTop: 40 }} />
        ) : sortedShops.length === 0 ? (
          <View style={styles.emptyContainer}>
            <Feather name="search" size={48} color={C.textTertiary} />
            <Text style={styles.emptyTitle}>해당 카테고리에 수선집이 없습니다</Text>
            {selectedFilters.length > 0 && (
              <Pressable style={styles.emptyResetBtn} onPress={clearFilters}>
                <Text style={styles.emptyResetText}>필터 초기화</Text>
              </Pressable>
            )}
          </View>
        ) : (
          sortedShops.map((shop) => (
            <Pressable
              key={shop.id}
              style={styles.card}
              onPress={() => router.push(`/shop/${shop.id}`)}
            >
              <View style={styles.cardHeader}>
                <Text style={styles.shopName}>{shop.name}</Text>
                <View style={styles.ratingBadge}>
                  <Feather name="star" size={12} color="#F59E0B" />
                  <Text style={styles.ratingText}>
                    {(shop.averageRating || 0).toFixed(1)}
                  </Text>
                </View>
              </View>
              <Text style={styles.shopDesc} numberOfLines={2}>{shop.description}</Text>
              <View style={styles.metaRow}>
                <Feather name="map-pin" size={12} color={C.textTertiary} />
                <Text style={styles.metaText}>{shop.address || "주소 미등록"}</Text>
                <Text style={styles.metaDot}>·</Text>
                <Text style={styles.metaText}>리뷰 {shop.reviewCount || 0}</Text>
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
  sortBtn: { padding: 6 },
  sortMenu: {
    backgroundColor: C.surface,
    borderBottomWidth: 1,
    borderBottomColor: C.border,
    paddingHorizontal: 16,
    paddingVertical: 4,
  },
  sortOption: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    paddingVertical: 10,
    paddingHorizontal: 4,
  },
  sortOptionActive: {},
  sortOptionText: { fontSize: 14, color: C.textSecondary },
  sortOptionTextActive: { color: C.primary, fontWeight: "600" },
  filterSection: {
    backgroundColor: C.surface,
    borderBottomWidth: 1,
    borderBottomColor: C.border,
    paddingVertical: 10,
  },
  filterScroll: { paddingHorizontal: 16, gap: 8 },
  filterChip: {
    paddingHorizontal: 14,
    paddingVertical: 7,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: C.border,
    backgroundColor: C.background,
  },
  filterChipActive: {
    backgroundColor: C.primary,
    borderColor: C.primary,
  },
  filterChipText: { fontSize: 13, color: C.textSecondary },
  filterChipTextActive: { color: "#fff", fontWeight: "600" },
  clearChip: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: C.danger,
    backgroundColor: "#FEF2F2",
  },
  clearChipText: { fontSize: 13, color: C.danger, fontWeight: "500" },
  resultBar: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    paddingHorizontal: 20,
    paddingVertical: 10,
  },
  resultCount: { fontSize: 13, color: C.textSecondary },
  sortLabel: { flexDirection: "row", alignItems: "center", gap: 4 },
  sortLabelText: { fontSize: 13, color: C.textSecondary },
  content: { paddingHorizontal: 20 },
  card: {
    backgroundColor: C.surface,
    borderRadius: 12,
    padding: 16,
    marginBottom: 12,
    borderWidth: 1,
    borderColor: C.border,
  },
  cardHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 6,
  },
  shopName: { fontSize: 16, fontWeight: "600", color: C.text, flex: 1 },
  ratingBadge: { flexDirection: "row", alignItems: "center", gap: 3 },
  ratingText: { fontSize: 13, fontWeight: "600", color: C.text },
  shopDesc: { fontSize: 14, color: C.textSecondary, marginBottom: 8, lineHeight: 20 },
  metaRow: { flexDirection: "row", alignItems: "center", gap: 4 },
  metaText: { fontSize: 12, color: C.textTertiary },
  metaDot: { fontSize: 12, color: C.textTertiary, marginHorizontal: 2 },
  emptyContainer: { alignItems: "center", justifyContent: "center", padding: 60, gap: 12 },
  emptyTitle: { fontSize: 15, color: C.textSecondary },
  emptyResetBtn: {
    marginTop: 8,
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: 20,
    backgroundColor: C.primary,
  },
  emptyResetText: { color: "#fff", fontSize: 13, fontWeight: "600" },
});
