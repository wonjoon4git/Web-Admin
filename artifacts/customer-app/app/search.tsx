import React, { useState, useCallback, useEffect } from "react";
import {
  View,
  Text,
  TextInput,
  ScrollView,
  StyleSheet,
  Pressable,
  ActivityIndicator,
  DimensionValue,
  Image,
  Platform,
} from "react-native";
import { ms, hs, vs } from "@/lib/scale";
import { router, useLocalSearchParams } from "expo-router";
import { Feather } from "@expo/vector-icons";
import { PngIcon } from "@/components/PngIcon";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { apiFetch } from "@/lib/api";
import Colors from "@/constants/colors";
import { useResponsive } from "@/lib/responsive";
import { getOrigin } from "@/lib/api";
import { DesktopShell } from "@/components/desktop/DesktopShell";
import { stickyTop, noOutline, calcWidth } from "@/lib/webStyles";

const C = Colors.light;
const PRIMARY = "#2DB25E";
const BASE_URL = getOrigin();

function getImageUrl(path: string | null | undefined): string | null {
  if (!path) return null;
  if (path.startsWith("http")) return path;
  return `${BASE_URL}/api/app/storage${path}`;
}

const ALL_CATEGORIES = [
  { id: "bags", label: "가방", icon: require("../assets/images/icon-cat-bag.png") },
  { id: "watches", label: "시계", icon: require("../assets/images/icon-cat-watch.png") },
  { id: "shoes", label: "신발", icon: require("../assets/images/icon-cat-shoes.png") },
  { id: "clothing", label: "의류", icon: require("../assets/images/icon-cat-clothing.png") },
  { id: "glasses", label: "안경", icon: require("../assets/images/icon-cat-glasses.png") },
  { id: "jewelry", label: "주얼리", icon: require("../assets/images/icon-cat-jewelry.png") },
  { id: "reform", label: "리폼", icon: require("../assets/images/icon-cat-reform.png") },
];

interface SearchResult {
  id: number;
  name: string;
  description: string;
  rating: number;
  reviewCount: number;
  address: string;
  imageUrl?: string | null;
  galleryImages?: string[];
  serviceTags?: string[];
  averageRating?: number;
}

const SORT_OPTIONS = [
  { value: "name_asc",    label: "이름순",     sortBy: "name",      sortDir: "asc"  },
  { value: "name_desc",   label: "이름 역순",  sortBy: "name",      sortDir: "desc" },
  { value: "rating_desc", label: "평점 높은순", sortBy: "avgRating", sortDir: "desc" },
  { value: "newest",      label: "최신순",     sortBy: "createdAt", sortDir: "desc" },
] as const;

const DISTANCE_OPTIONS = [
  { value: null,   label: "전체" },
  { value: "500",  label: "500m 이내" },
  { value: "1000", label: "1km 이내" },
  { value: "3000", label: "3km 이내" },
  { value: "5000", label: "5km 이내" },
] as const;

type SortValue = typeof SORT_OPTIONS[number]["value"];
type DistanceValue = typeof DISTANCE_OPTIONS[number]["value"];

export default function SearchScreen() {
  const insets = useSafeAreaInsets();
  const { isDesktop } = useResponsive();
  const params = useLocalSearchParams<{ q?: string }>();
  const [query, setQuery] = useState(params.q ?? "");
  const [results, setResults] = useState<SearchResult[]>([]);
  const [loading, setLoading] = useState(false);
  const [searched, setSearched] = useState(false);
  const [selectedCat, setSelectedCat] = useState<string | null>(null);
  const [sortValue, setSortValue] = useState<SortValue>("name_asc");
  const [distanceValue, setDistanceValue] = useState<DistanceValue>(null);

  const currentSort = SORT_OPTIONS.find((o) => o.value === sortValue) ?? SORT_OPTIONS[0];

  const handleSearch = useCallback(async (
    q?: string,
    cat?: string | null,
    sort?: SortValue,
    dist?: DistanceValue,
  ) => {
    const searchQ = (q ?? query).trim();
    const catToUse = cat !== undefined ? cat : selectedCat;
    const sortToUse = sort ?? sortValue;
    if (!searchQ && !catToUse) { setResults([]); setSearched(false); return; }
    setLoading(true);
    setSearched(true);
    try {
      const qs = new URLSearchParams();
      if (searchQ) qs.set("search", searchQ);
      if (catToUse) {
        const catLabel = catToUse === "bags" ? "가방" : catToUse === "watches" ? "시계" : catToUse === "shoes" ? "신발" : catToUse === "clothing" ? "의류" : catToUse === "glasses" ? "안경" : catToUse === "jewelry" ? "주얼리" : "리폼";
        qs.set("category", catLabel);
      }
      const sortOpt = SORT_OPTIONS.find((o) => o.value === sortToUse) ?? SORT_OPTIONS[0];
      qs.set("sortBy", sortOpt.sortBy);
      qs.set("sortDir", sortOpt.sortDir);
      const distToUse = dist !== undefined ? dist : distanceValue;
      if (distToUse) qs.set("radius", distToUse);
      qs.set("limit", "30");
      const data = await apiFetch<{ shops: SearchResult[] }>(`/shops?${qs}`);
      setResults(data.shops || []);
    } catch {
      setResults([]);
    } finally {
      setLoading(false);
    }
  }, [query, selectedCat, sortValue, distanceValue]);

  useEffect(() => {
    if (params.q) {
      setQuery(params.q);
      handleSearch(params.q, selectedCat);
    }
  }, [params.q]);

  const handleCatSelect = (catId: string | null) => {
    setSelectedCat(catId);
    handleSearch(query, catId, sortValue, distanceValue);
  };

  const handleSortChange = (sv: SortValue) => {
    setSortValue(sv);
    handleSearch(query, selectedCat, sv, distanceValue);
  };

  const handleDistanceChange = (dv: DistanceValue) => {
    setDistanceValue(dv);
    handleSearch(query, selectedCat, sortValue, dv);
  };

  /* ─── DESKTOP LAYOUT ─── */
  if (isDesktop) {
    return (
      <DesktopShell backgroundColor="#F5F6F8" noPad>
        <View style={dSearch.wrapper}>
          {/* LEFT SIDEBAR: category + sort + distance filters */}
          <View
            style={[
              dSearch.sidebar,
              stickyTop(24) as object,
            ]}
          >
            {/* Category */}
            <Text style={dSearch.sidebarTitle}>카테고리</Text>
            <Pressable
              style={[dSearch.catItem, selectedCat === null && dSearch.catItemActive]}
              onPress={() => handleCatSelect(null)}
            >
              <View style={dSearch.catIconWrap}>
                <Feather name="grid" size={15} color={selectedCat === null ? PRIMARY : "#999"} />
              </View>
              <Text style={[dSearch.catItemText, selectedCat === null && dSearch.catItemTextActive]}>전체</Text>
            </Pressable>
            {ALL_CATEGORIES.map((cat) => (
              <Pressable
                key={cat.id}
                style={[dSearch.catItem, selectedCat === cat.id && dSearch.catItemActive]}
                onPress={() => handleCatSelect(cat.id)}
              >
                <View style={dSearch.catIconWrap}>
                  <Image source={cat.icon} style={[dSearch.catIconImg, selectedCat !== cat.id && { opacity: 0.45 }]} resizeMode="contain" />
                </View>
                <Text style={[dSearch.catItemText, selectedCat === cat.id && dSearch.catItemTextActive]}>
                  {cat.label}
                </Text>
              </Pressable>
            ))}

            {/* Divider */}
            <View style={dSearch.divider} />

            {/* Sort */}
            <Text style={dSearch.sidebarTitle}>정렬</Text>
            {SORT_OPTIONS.map((opt) => (
              <Pressable
                key={opt.value}
                style={dSearch.filterRow}
                onPress={() => handleSortChange(opt.value)}
              >
                <View style={[dSearch.radio, sortValue === opt.value && dSearch.radioActive]}>
                  {sortValue === opt.value && <View style={dSearch.radioDot} />}
                </View>
                <Text style={[dSearch.filterLabel, sortValue === opt.value && dSearch.filterLabelActive]}>
                  {opt.label}
                </Text>
              </Pressable>
            ))}

            {/* Divider */}
            <View style={dSearch.divider} />

            {/* Distance */}
            <Text style={dSearch.sidebarTitle}>거리</Text>
            {DISTANCE_OPTIONS.map((opt) => (
              <Pressable
                key={String(opt.value)}
                style={dSearch.filterRow}
                onPress={() => handleDistanceChange(opt.value)}
              >
                <View style={[dSearch.radio, distanceValue === opt.value && dSearch.radioActive]}>
                  {distanceValue === opt.value && <View style={dSearch.radioDot} />}
                </View>
                <Text style={[dSearch.filterLabel, distanceValue === opt.value && dSearch.filterLabelActive]}>
                  {opt.label}
                </Text>
              </Pressable>
            ))}
          </View>

          {/* RIGHT: search results */}
          <View style={dSearch.main}>
            {/* Search bar */}
            <View style={dSearch.searchBar}>
              <PngIcon name="search-gray" size={18} color="#AAA" />
              <TextInput
                style={[dSearch.searchInput, noOutline() as object]}
                placeholder="수선집, 서비스 검색"
                placeholderTextColor="#AAA"
                value={query}
                onChangeText={setQuery}
                onSubmitEditing={() => handleSearch()}
                returnKeyType="search"
                autoFocus
              />
              {query.length > 0 && (
                <Pressable onPress={() => { setQuery(""); setResults([]); setSearched(false); }} hitSlop={8}>
                  <Feather name="x-circle" size={18} color="#CCC" />
                </Pressable>
              )}
              <Pressable style={dSearch.searchBtn} onPress={() => handleSearch()}>
                <Text style={dSearch.searchBtnText}>검색</Text>
              </Pressable>
            </View>

            {/* Results */}
            {loading ? (
              <ActivityIndicator color={PRIMARY} style={{ marginTop: 60 }} />
            ) : searched && results.length === 0 ? (
              <View style={dSearch.empty}>
                <Feather name="search" size={44} color="#DDD" />
                <Text style={dSearch.emptyTitle}>검색 결과가 없습니다</Text>
                <Text style={dSearch.emptySub}>다른 검색어나 카테고리를 시도해보세요</Text>
              </View>
            ) : results.length > 0 ? (
              <>
                <Text style={dSearch.resultCount}>{results.length}개 결과</Text>
                <View style={dSearch.grid}>
                  {results.map((shop) => (
                    <Pressable
                      key={shop.id}
                      style={[dSearch.card, calcWidth("calc(33.333% - 11px)") as object]}
                      onPress={() => router.push(`/shop/${shop.id}`)}
                    >
                      <View style={dSearch.cardImg}>
                        {getImageUrl(shop.imageUrl) ? (
                          <Image source={{ uri: getImageUrl(shop.imageUrl)! }} style={dSearch.cardImgInner} resizeMode="cover" />
                        ) : (
                          <View style={[dSearch.cardImgInner, { alignItems: "center", justifyContent: "center", backgroundColor: "#F0F1F3" }]}>
                            <Feather name="scissors" size={22} color="#CCC" />
                          </View>
                        )}
                      </View>
                      <View style={dSearch.cardInfo}>
                        <Text style={dSearch.cardName} numberOfLines={1}>{shop.name}</Text>
                        <View style={dSearch.cardMeta}>
                          <PngIcon name="star" size={11} color={PRIMARY} />
                          <Text style={dSearch.cardRating}>{(shop.averageRating ?? shop.rating ?? 0).toFixed(1)}</Text>
                          <Text style={dSearch.cardReview}> ({shop.reviewCount ?? 0})</Text>
                        </View>
                        {shop.address ? (
                          <View style={dSearch.cardLocRow}>
                            <PngIcon name="map-pin" size={10} color="#BBB" />
                            <Text style={dSearch.cardLoc} numberOfLines={1}>{shop.address}</Text>
                          </View>
                        ) : null}
                        {shop.description ? (
                          <Text style={dSearch.cardDesc} numberOfLines={2}>{shop.description}</Text>
                        ) : null}
                        {(shop.serviceTags ?? []).length > 0 && (
                          <View style={dSearch.tagRow}>
                            {shop.serviceTags!.slice(0, 2).map((t) => (
                              <View key={t} style={dSearch.tag}><Text style={dSearch.tagText}>{t}</Text></View>
                            ))}
                          </View>
                        )}
                      </View>
                    </Pressable>
                  ))}
                </View>
              </>
            ) : !searched ? (
              <View style={dSearch.empty}>
                <Feather name="search" size={44} color="#DDD" />
                <Text style={dSearch.emptyTitle}>수선집을 검색해보세요</Text>
                <Text style={dSearch.emptySub}>수선집 이름, 서비스, 카테고리 등으로 검색할 수 있어요</Text>
              </View>
            ) : null}
          </View>
        </View>
      </DesktopShell>
    );
  }

  /* ─── MOBILE LAYOUT ─── */
  return (
    <View style={[styles.container, { paddingTop: insets.top }]}>
      <View style={styles.header}>
        <Pressable onPress={() => router.back()} style={styles.backBtn}>
          <PngIcon name="arrow-left" size={22} color={C.text} />
        </Pressable>
        <View style={styles.searchBar}>
          <PngIcon name="search-gray" size={18} color={C.textTertiary} />
          <TextInput
            style={styles.searchInput}
            placeholder="수선집, 서비스 검색"
            placeholderTextColor={C.textTertiary}
            value={query}
            onChangeText={setQuery}
            onSubmitEditing={() => handleSearch()}
            returnKeyType="search"
            autoFocus
          />
          {query.length > 0 && (
            <Pressable onPress={() => { setQuery(""); setResults([]); setSearched(false); }}>
              <Feather name="x-circle" size={18} color={C.textTertiary} />
            </Pressable>
          )}
        </View>
      </View>

      <ScrollView
        contentContainerStyle={isDesktop ? styles.deskGrid : styles.content}
        showsVerticalScrollIndicator={false}
      >
        {loading ? (
          <ActivityIndicator color={C.primary} style={{ marginTop: 40 }} />
        ) : searched && results.length === 0 ? (
          <View style={styles.emptyContainer}>
            <PngIcon name="search-gray" size={48} color={C.textTertiary} />
            <Text style={styles.emptyText}>검색 결과가 없습니다</Text>
          </View>
        ) : (
          results.map((shop) => (
            <View key={shop.id} style={isDesktop ? styles.deskCardWrapper : undefined}>
              <Pressable
                style={styles.card}
                onPress={() => router.push(`/shop/${shop.id}`)}
              >
                <Text style={styles.shopName}>{shop.name}</Text>
                <Text style={styles.shopDesc} numberOfLines={2}>{shop.description}</Text>
                <View style={styles.metaRow}>
                  <PngIcon name="star" size={12} color="#2DB25E" />
                  <Text style={styles.metaText}>{(shop.averageRating ?? shop.rating)?.toFixed(1) || "0.0"} ({shop.reviewCount || 0})</Text>
                  <Text style={styles.metaDot}>·</Text>
                  <PngIcon name="map-pin" size={12} color={C.textTertiary} />
                  <Text style={styles.metaText}>{shop.address || "주소 미등록"}</Text>
                </View>
              </Pressable>
            </View>
          ))
        )}
      </ScrollView>
    </View>
  );
}

const dSearch = StyleSheet.create({
  wrapper: {
    flexDirection: "row",
    maxWidth: 1200,
    alignSelf: "center",
    width: "100%",
    paddingHorizontal: 32,
    paddingTop: 32,
    paddingBottom: 80,
    gap: 24,
  },
  sidebar: {
    width: 220,
    backgroundColor: "#fff",
    borderRadius: 16,
    padding: 20,
    borderWidth: 1,
    borderColor: "#EBEBEB",
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.04,
    shadowRadius: 8,
    elevation: 2,
    gap: 2,
  },
  sidebarTitle: {
    fontSize: 11,
    fontWeight: "700",
    color: "#999",
    textTransform: "uppercase",
    letterSpacing: 0.8,
    marginBottom: 12,
  },
  catItem: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 10,
    paddingVertical: 8,
    borderRadius: 10,
    gap: 8,
  },
  catItemActive: {
    backgroundColor: "#EAF6EE",
  },
  catItemText: {
    fontSize: 14,
    color: "#555",
    fontWeight: "500",
    flex: 1,
  },
  catItemTextActive: {
    color: PRIMARY,
    fontWeight: "700",
  },
  catIconWrap: {
    width: 24,
    height: 24,
    alignItems: "center",
    justifyContent: "center",
  },
  catIconImg: {
    width: 20,
    height: 20,
  },
  main: {
    flex: 1,
  },
  searchBar: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    backgroundColor: "#fff",
    borderRadius: 14,
    paddingHorizontal: 16,
    height: 48,
    borderWidth: 1,
    borderColor: "#E5E7EB",
    marginBottom: 20,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.05,
    shadowRadius: 8,
    elevation: 2,
  },
  searchInput: {
    flex: 1,
    fontSize: 15,
    color: "#1A1A1A",
  },
  searchBtn: {
    paddingHorizontal: 16,
    paddingVertical: 8,
    backgroundColor: PRIMARY,
    borderRadius: 10,
  },
  searchBtnText: {
    fontSize: 13,
    fontWeight: "700",
    color: "#fff",
  },
  resultCount: {
    fontSize: 13,
    color: "#888",
    marginBottom: 12,
  },
  grid: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 16,
  },
  card: {
    backgroundColor: "#fff",
    borderRadius: 16,
    borderWidth: 1,
    borderColor: "#EBEBEB",
    overflow: "hidden",
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.05,
    shadowRadius: 8,
    elevation: 2,
  },
  cardImg: {
    height: 140,
  },
  cardImgInner: {
    width: "100%",
    height: "100%",
  },
  cardInfo: {
    padding: 16,
    gap: 6,
  },
  cardName: {
    fontSize: 15,
    fontWeight: "700",
    color: "#1A1A1A",
  },
  cardMeta: {
    flexDirection: "row",
    alignItems: "center",
    gap: 3,
  },
  cardRating: {
    fontSize: 13,
    fontWeight: "600",
    color: "#1A1A1A",
  },
  cardReview: {
    fontSize: 12,
    color: "#888",
  },
  cardLocRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
  },
  cardLoc: {
    fontSize: 12,
    color: "#888",
    flex: 1,
  },
  cardDesc: {
    fontSize: 13,
    color: "#666",
    lineHeight: 20,
  },
  tagRow: {
    flexDirection: "row",
    gap: 6,
    flexWrap: "wrap",
  },
  tag: {
    backgroundColor: "#EAF6EE",
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 20,
  },
  tagText: {
    fontSize: 11,
    color: PRIMARY,
    fontWeight: "600",
  },
  empty: {
    alignItems: "center",
    justifyContent: "center",
    paddingVertical: 80,
    gap: 12,
  },
  emptyTitle: {
    fontSize: 18,
    fontWeight: "700",
    color: "#555",
  },
  emptySub: {
    fontSize: 14,
    color: "#AAA",
    textAlign: "center",
  },
  divider: {
    height: 1,
    backgroundColor: "#F0F0F0",
    marginVertical: 16,
  },
  filterRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    paddingVertical: 6,
    paddingHorizontal: 4,
  },
  radio: {
    width: 16,
    height: 16,
    borderRadius: 8,
    borderWidth: 1.5,
    borderColor: "#CCC",
    alignItems: "center",
    justifyContent: "center",
  },
  radioActive: {
    borderColor: PRIMARY,
  },
  radioDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: PRIMARY,
  },
  filterLabel: {
    fontSize: 13,
    color: "#666",
    fontWeight: "500",
    flex: 1,
  },
  filterLabelActive: {
    color: PRIMARY,
    fontWeight: "700",
  },
});

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: C.background },
  header: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: hs(16),
    height: vs(52),
    backgroundColor: C.surface,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: C.border,
    gap: hs(10),
  },
  backBtn: { padding: hs(4) },
  searchBar: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: C.background,
    borderRadius: hs(10),
    paddingHorizontal: hs(12),
    height: vs(40),
    gap: hs(8),
  },
  searchInput: { flex: 1, fontSize: ms(15), color: C.text },
  content: { padding: hs(20) },
  card: {
    backgroundColor: C.surface,
    borderRadius: hs(12),
    padding: hs(16),
    marginBottom: vs(12),
    borderWidth: 1,
    borderColor: C.border,
  },
  shopName: { fontSize: ms(16), fontWeight: "600", color: C.text, marginBottom: vs(6) },
  shopDesc: { fontSize: ms(14), color: C.textSecondary, marginBottom: vs(8), lineHeight: ms(20) },
  metaRow: { flexDirection: "row", alignItems: "center", gap: hs(4) },
  metaText: { fontSize: ms(12), color: C.textTertiary },
  metaDot: { fontSize: ms(12), color: C.textTertiary, marginHorizontal: hs(2) },
  emptyContainer: { alignItems: "center", justifyContent: "center", padding: hs(60), gap: vs(12) },
  emptyText: { fontSize: ms(15), color: C.textSecondary },
  deskGrid: {
    flexDirection: "row" as const,
    flexWrap: "wrap" as const,
    padding: 24,
    alignItems: "flex-start" as const,
  },
  deskCardWrapper: { width: "50%" as DimensionValue, padding: 8 },
});
