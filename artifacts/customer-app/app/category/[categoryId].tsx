import React, { useEffect, useState, useCallback, useMemo } from "react";
import {
  View,
  Text,
  ScrollView,
  StyleSheet,
  Pressable,
  ActivityIndicator,
  useWindowDimensions,
} from "react-native";
import { router, useLocalSearchParams } from "expo-router";
import { Feather } from "@expo/vector-icons";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { apiFetch } from "@/lib/api";
import { useCart } from "@/contexts/CartContext";
import Colors from "@/constants/colors";

const C = Colors.light;

const ALL_CATEGORIES = [
  { id: "bags", label: "가방" },
  { id: "clothing", label: "의류" },
  { id: "shoes", label: "신발" },
  { id: "glasses", label: "안경" },
  { id: "watches", label: "시계" },
  { id: "jewelry", label: "주얼리" },
  { id: "reform", label: "리폼" },
];

const CAT_LABEL: Record<string, string> = {
  bags: "가방", clothing: "의류", shoes: "신발",
  glasses: "안경", watches: "시계", jewelry: "주얼리", reform: "리폼",
};

const SORT_OPTIONS = [
  { key: "default", label: "기본순" },
  { key: "rating", label: "평점순" },
  { key: "reviews", label: "리뷰많은순" },
] as const;

type SortKey = (typeof SORT_OPTIONS)[number]["key"];

interface Expert {
  id: number;
  name: string;
  specialties: string[] | null;
  serviceCategories: string[] | null;
  profileImageUrl: string | null;
  shop: { id: number; name: string; address: string | null } | null;
  avgRating: number | null;
  reviewCount: number;
  serviceTags: string[];
}

function getPhotoUrl(path: string): string {
  const domain = process.env.EXPO_PUBLIC_DOMAIN || "";
  return `https://${domain}/api/app/storage${path}`;
}

function ExpertCard({ expert, onPress }: { expert: Expert; onPress: () => void }) {
  const { width } = useWindowDimensions();
  const photoW = (width - 32 - 8) / 3;

  return (
    <Pressable style={styles.card} onPress={onPress}>
      <View style={styles.photoRow}>
        {[0, 1, 2].map((i) => (
          <View key={i} style={[styles.photoBox, { width: photoW, height: photoW * 0.72 }]} />
        ))}
      </View>

      <View style={styles.cardBody}>
        <View style={styles.cardMeta}>
          <View style={styles.avatarCircle}>
            {expert.profileImageUrl ? (
              <Text style={{ fontSize: 20 }}>👤</Text>
            ) : (
              <Feather name="user" size={20} color="#AAA" />
            )}
          </View>
          <View style={styles.cardInfo}>
            <View style={styles.nameRow}>
              <Text style={styles.shopName} numberOfLines={1}>
                {expert.shop?.name ?? expert.name}
              </Text>
              <View style={styles.ratingBadge}>
                <Feather name="star" size={12} color={C.primary} />
                <Text style={styles.ratingText}>
                  {expert.avgRating != null ? expert.avgRating.toFixed(1) : "0.0"}
                  {expert.reviewCount > 0 && (
                    <Text style={styles.reviewCount}>
                      {" "}({expert.reviewCount > 999 ? "999+" : expert.reviewCount})
                    </Text>
                  )}
                </Text>
              </View>
            </View>
            <View style={styles.distanceRow}>
              <Feather name="map-pin" size={12} color="#999" />
              <Text style={styles.distanceText} numberOfLines={1}>
                {expert.shop?.address
                  ? expert.shop.address.split(" ").slice(0, 2).join(" ")
                  : "위치 미등록"}
              </Text>
            </View>
          </View>
        </View>

        {expert.serviceTags.length > 0 && (
          <View style={styles.tagRow}>
            {expert.serviceTags.slice(0, 3).map((tag, i) => (
              <View key={i} style={styles.tag}>
                <Text style={styles.tagText}>{tag}</Text>
              </View>
            ))}
          </View>
        )}
      </View>
    </Pressable>
  );
}

export default function CategoryExpertsScreen() {
  const insets = useSafeAreaInsets();
  const { categoryId } = useLocalSearchParams<{ categoryId: string }>();
  const { itemCount } = useCart();

  const [activeCat, setActiveCat] = useState(categoryId || "bags");
  const [experts, setExperts] = useState<Expert[]>([]);
  const [loading, setLoading] = useState(true);
  const [sortKey, setSortKey] = useState<SortKey>("default");
  const [showSort, setShowSort] = useState(false);
  const [discountOnly, setDiscountOnly] = useState(false);

  const categoryLabel = CAT_LABEL[activeCat] || activeCat;

  const fetchExperts = useCallback(async (cat: string) => {
    setLoading(true);
    try {
      const data = await apiFetch<{ experts: Expert[] }>(
        `/experts?category=${encodeURIComponent(CAT_LABEL[cat] || cat)}&limit=30`
      );
      setExperts(data.experts || []);
    } catch {
      setExperts([]);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchExperts(activeCat);
  }, [activeCat, fetchExperts]);

  const sortedExperts = useMemo(() => {
    const list = [...experts];
    switch (sortKey) {
      case "rating":
        return list.sort((a, b) => (b.avgRating ?? 0) - (a.avgRating ?? 0));
      case "reviews":
        return list.sort((a, b) => b.reviewCount - a.reviewCount);
      default:
        return list;
    }
  }, [experts, sortKey]);

  return (
    <View style={[styles.container, { paddingTop: insets.top }]}>
      <View style={styles.header}>
        <Pressable onPress={() => router.back()} style={styles.backBtn}>
          <Feather name="chevron-left" size={24} color="#1A1A1A" />
        </Pressable>
        <Text style={styles.headerTitle}>수선/수리</Text>
        <View style={styles.headerRight}>
          <Pressable style={styles.iconBtn}>
            <Feather name="mail" size={22} color="#1A1A1A" />
          </Pressable>
          <Pressable style={styles.iconBtn} onPress={() => router.push("/search")}>
            <Feather name="search" size={22} color="#1A1A1A" />
          </Pressable>
          <Pressable style={styles.iconBtn} onPress={() => router.push("/cart")}>
            <Feather name="shopping-cart" size={22} color="#1A1A1A" />
            {itemCount > 0 && (
              <View style={styles.badge}>
                <Text style={styles.badgeText}>{itemCount}</Text>
              </View>
            )}
          </Pressable>
        </View>
      </View>

      <View style={styles.locationBar}>
        <Text style={styles.locationText}>영등포구 은행로 54</Text>
        <Feather name="chevron-down" size={14} color="#1A1A1A" />
      </View>

      <View style={styles.catTabsWrapper}>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.catTabs}>
          {ALL_CATEGORIES.map((cat) => (
            <Pressable
              key={cat.id}
              style={styles.catTabItem}
              onPress={() => setActiveCat(cat.id)}
            >
              <Text style={[styles.catTabText, activeCat === cat.id && styles.catTabTextActive]}>
                {cat.label}
              </Text>
              {activeCat === cat.id && <View style={styles.catTabUnderline} />}
            </Pressable>
          ))}
        </ScrollView>
      </View>

      <View style={styles.filterBar}>
        <Pressable
          style={styles.discountToggle}
          onPress={() => setDiscountOnly(!discountOnly)}
        >
          <View style={[styles.checkbox, discountOnly && styles.checkboxActive]}>
            {discountOnly && <Feather name="check" size={10} color="#fff" />}
          </View>
          <Text style={styles.discountLabel}>
            <Text style={{ color: C.primary }}>⚡</Text> 즉시할인
          </Text>
        </Pressable>

        <View style={styles.filterRight}>
          <Pressable style={styles.filterBtn}>
            <Feather name="sliders" size={14} color="#555" />
            <Text style={styles.filterBtnText}>필터</Text>
          </Pressable>

          <Pressable style={styles.sortBtn} onPress={() => setShowSort(!showSort)}>
            <Text style={styles.sortBtnText}>
              {SORT_OPTIONS.find((o) => o.key === sortKey)?.label ?? "기본순"}
            </Text>
            <Feather name="chevron-down" size={13} color="#555" />
          </Pressable>
        </View>
      </View>

      {showSort && (
        <View style={styles.sortMenu}>
          {SORT_OPTIONS.map((opt) => (
            <Pressable
              key={opt.key}
              style={styles.sortMenuItem}
              onPress={() => { setSortKey(opt.key); setShowSort(false); }}
            >
              <Text style={[styles.sortMenuText, sortKey === opt.key && styles.sortMenuTextActive]}>
                {opt.label}
              </Text>
              {sortKey === opt.key && <Feather name="check" size={14} color={C.primary} />}
            </Pressable>
          ))}
        </View>
      )}

      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={styles.list}
        onScrollBeginDrag={() => setShowSort(false)}
      >
        {loading ? (
          <ActivityIndicator color={C.primary} style={{ marginTop: 60 }} />
        ) : sortedExperts.length === 0 ? (
          <View style={styles.empty}>
            <Feather name="search" size={44} color="#CCC" />
            <Text style={styles.emptyText}>{categoryLabel} 카테고리에 등록된 전문가가 없습니다</Text>
          </View>
        ) : (
          sortedExperts.map((expert) => (
            <ExpertCard
              key={expert.id}
              expert={expert}
              onPress={() => router.push(`/expert/${expert.id}`)}
            />
          ))
        )}
        <View style={{ height: 40 }} />
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: "#fff" },

  header: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 8,
    paddingVertical: 8,
    backgroundColor: "#fff",
  },
  backBtn: { padding: 8 },
  headerTitle: { flex: 1, fontSize: 16, fontWeight: "700", color: "#1A1A1A", marginLeft: 4 },
  headerRight: { flexDirection: "row", gap: 4 },
  iconBtn: { padding: 8, position: "relative" },
  badge: {
    position: "absolute",
    top: 4,
    right: 4,
    backgroundColor: "#FF3B30",
    borderRadius: 8,
    minWidth: 15,
    height: 15,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 3,
  },
  badgeText: { color: "#fff", fontSize: 9, fontWeight: "700" },

  locationBar: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    paddingHorizontal: 16,
    paddingBottom: 8,
  },
  locationText: { fontSize: 13, fontWeight: "600", color: "#1A1A1A" },

  catTabsWrapper: {
    borderBottomWidth: 1,
    borderBottomColor: "#EFEFEF",
  },
  catTabs: {
    paddingHorizontal: 16,
    gap: 0,
  },
  catTabItem: {
    paddingHorizontal: 12,
    paddingVertical: 10,
    position: "relative",
    alignItems: "center",
  },
  catTabText: { fontSize: 14, fontWeight: "500", color: "#999" },
  catTabTextActive: { color: C.primary, fontWeight: "700" },
  catTabUnderline: {
    position: "absolute",
    bottom: 0,
    left: 0,
    right: 0,
    height: 2,
    backgroundColor: C.primary,
    borderRadius: 1,
  },

  filterBar: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderBottomWidth: 1,
    borderBottomColor: "#F2F3F5",
  },
  discountToggle: { flexDirection: "row", alignItems: "center", gap: 6 },
  checkbox: {
    width: 18,
    height: 18,
    borderRadius: 4,
    borderWidth: 1.5,
    borderColor: "#CCC",
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "#fff",
  },
  checkboxActive: { backgroundColor: C.primary, borderColor: C.primary },
  discountLabel: { fontSize: 13, fontWeight: "500", color: "#333" },
  filterRight: { flexDirection: "row", alignItems: "center", gap: 8 },
  filterBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 6,
    borderWidth: 1,
    borderColor: "#E0E0E0",
  },
  filterBtnText: { fontSize: 12, color: "#555" },
  sortBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 6,
    borderWidth: 1,
    borderColor: "#E0E0E0",
  },
  sortBtnText: { fontSize: 12, color: "#555" },

  sortMenu: {
    backgroundColor: "#fff",
    borderBottomWidth: 1,
    borderBottomColor: "#F2F3F5",
    shadowColor: "#000",
    shadowOpacity: 0.06,
    shadowRadius: 4,
    shadowOffset: { width: 0, height: 2 },
    elevation: 2,
  },
  sortMenuItem: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    paddingHorizontal: 20,
    paddingVertical: 12,
  },
  sortMenuText: { fontSize: 14, color: "#555" },
  sortMenuTextActive: { color: C.primary, fontWeight: "600" },

  list: { paddingHorizontal: 16, paddingTop: 8 },

  card: {
    backgroundColor: "#fff",
    marginBottom: 20,
  },
  photoRow: {
    flexDirection: "row",
    gap: 4,
    marginBottom: 12,
  },
  photoBox: {
    flex: 1,
    backgroundColor: "#E8EAED",
    borderRadius: 8,
  },
  cardBody: { gap: 10 },
  cardMeta: { flexDirection: "row", alignItems: "center", gap: 10 },
  avatarCircle: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: "#F0F0F0",
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 1,
    borderColor: "#E8E8E8",
  },
  cardInfo: { flex: 1, gap: 3 },
  nameRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 8,
  },
  shopName: { fontSize: 15, fontWeight: "700", color: "#1A1A1A", flex: 1 },
  ratingBadge: { flexDirection: "row", alignItems: "center", gap: 3 },
  ratingText: { fontSize: 13, fontWeight: "600", color: "#1A1A1A" },
  reviewCount: { fontSize: 12, fontWeight: "400", color: "#888" },
  distanceRow: { flexDirection: "row", alignItems: "center", gap: 3 },
  distanceText: { fontSize: 12, color: "#888", flex: 1 },
  tagRow: { flexDirection: "row", gap: 6, flexWrap: "wrap" },
  tag: {
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 20,
    backgroundColor: "#EAF6EE",
  },
  tagText: { fontSize: 12, color: C.primary, fontWeight: "500" },
  empty: { alignItems: "center", paddingTop: 80, gap: 12 },
  emptyText: { fontSize: 14, color: "#AAA", textAlign: "center" },
});
