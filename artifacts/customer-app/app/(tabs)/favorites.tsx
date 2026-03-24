import React, { useCallback, useRef, useState } from "react";
import { useFocusEffect } from "expo-router";
import {
  ActivityIndicator,
  Animated,
  Image,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { router } from "expo-router";
import { Feather } from "@expo/vector-icons";
import { PngIcon } from "@/components/PngIcon";

import { useSafeAreaInsets } from "react-native-safe-area-context";
import { apiFetch } from "@/lib/api";
import { useAuth } from "@/contexts/AuthContext";
import { haversineKm, formatDistance } from "@/lib/distance";

const PRIMARY = "#2DB25E";
const BASE_URL = `https://${process.env.EXPO_PUBLIC_DOMAIN || ""}`;
const EXPERT_PLACEHOLDER = require("../../assets/images/icon-profile-placeholder.png");
const ICON_BACK = require("../../assets/images/icon-chevron-left.png");
function getImageUrl(path: string | null | undefined): string | null {
  if (!path) return null;
  if (path.startsWith("http")) return path;
  return `${BASE_URL}/api/app/storage${path}`;
}

const SERVICE_TABS = ["수선/수리", "세탁"] as const;
type ServiceTab = (typeof SERVICE_TABS)[number];

const CATEGORIES = ["의류", "가방", "신발", "안경", "시계", "주얼리", "리폼"] as const;
type Category = (typeof CATEGORIES)[number];

interface FavoriteShop {
  id: number;
  shopId: number | null;
  expertId: number | null;
  shop: {
    id: number;
    name: string;
    address: string | null;
    region: string | null;
    imageUrl: string | null;
    galleryImages: string[];
    categories: string[];
    lat: number | null;
    lng: number | null;
    rating: number;
    reviewCount: number;
    serviceTags: string[];
  } | null;
  expert: {
    id: number;
    name: string;
    profileImageUrl: string | null;
    specialties: string[];
  } | null;
}

export default function FavoritesScreen() {
  const insets = useSafeAreaInsets();
  const { token } = useAuth();

  const [favorites, setFavorites] = useState<FavoriteShop[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [activeTab, setActiveTab] = useState<ServiceTab>("수선/수리");
  const [selectedCat, setSelectedCat] = useState<Category | null>(null);
  const [searching, setSearching] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const searchAnim = useRef(new Animated.Value(0)).current;
  const [userLat, setUserLat] = useState<number | null>(null);
  const [userLng, setUserLng] = useState<number | null>(null);

  const fetchFavorites = useCallback(async () => {
    if (!token) { setFavorites([]); setLoading(false); return; }
    try {
      const data = await apiFetch<{ favorites: FavoriteShop[] }>("/my/favorites");
      setFavorites(data.favorites || []);
    } catch {
      setFavorites([]);
    } finally {
      setLoading(false);
    }
  }, [token]);

  const fetchUserLocation = useCallback(async () => {
    if (!token) return;
    try {
      const data = await apiFetch<{ addresses: { lat: number | null; lng: number | null; isPrimary: boolean }[] }>("/my/addresses");
      const primary = (data.addresses || []).find((a) => a.isPrimary);
      if (primary?.lat != null && primary?.lng != null) {
        setUserLat(primary.lat);
        setUserLng(primary.lng);
      }
    } catch {}
  }, [token]);

  useFocusEffect(useCallback(() => {
    fetchFavorites();
    fetchUserLocation();
  }, [fetchFavorites, fetchUserLocation]));

  const onRefresh = useCallback(async () => {
    setRefreshing(true);
    await fetchFavorites();
    setRefreshing(false);
  }, [fetchFavorites]);

  const handleUnfavorite = useCallback(async (favoriteId: number) => {
    setFavorites((prev) => prev.filter((f) => f.id !== favoriteId));
    try {
      await apiFetch(`/favorites/${favoriteId}`, { method: "DELETE" });
    } catch {
      fetchFavorites();
    }
  }, [fetchFavorites]);

  const openSearch = () => {
    setSearching(true);
    Animated.spring(searchAnim, { toValue: 1, useNativeDriver: false, tension: 80, friction: 10 }).start();
  };

  const closeSearch = () => {
    setSearchQuery("");
    Animated.spring(searchAnim, { toValue: 0, useNativeDriver: false, tension: 80, friction: 10 }).start(() =>
      setSearching(false),
    );
  };

  const shopFavs = favorites.filter((f) => f.shopId && f.shop);
  const expertFavs = favorites.filter((f) => f.expertId && f.expert);

  const filtered = shopFavs.filter((f) => {
    const shop = f.shop!;
    const cats = shop.categories ?? [];

    if (activeTab === "세탁") {
      if (!cats.some((c) => c === "세탁" || c === "빨래")) return false;
    } else {
      if (cats.some((c) => c === "세탁" || c === "빨래")) return false;
    }

    if (selectedCat && !cats.includes(selectedCat)) return false;

    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase();
      const nameMatch = shop.name.toLowerCase().includes(q);
      const tagMatch = (shop.serviceTags ?? []).some((t) => t.toLowerCase().includes(q));
      if (!nameMatch && !tagMatch) return false;
    }

    return true;
  });

  if (!token) {
    return (
      <View style={[styles.root, { paddingTop: insets.top }]}>
        <View style={styles.header}>
          <Text style={styles.headerTitle}>찜</Text>
        </View>
        <View style={styles.center}>
          <PngIcon name="heart-outline" size={48} color="#CCC" />
          <Text style={styles.emptyTitle}>로그인이 필요합니다</Text>
          <Pressable style={styles.loginBtn} onPress={() => router.push("/login")}>
            <Text style={styles.loginBtnTxt}>로그인</Text>
          </Pressable>
        </View>
      </View>
    );
  }

  const isEmpty = filtered.length === 0 && expertFavs.length === 0;

  return (
    <View style={[styles.root, { paddingTop: insets.top }]}>
      {/* HEADER */}
      <View style={styles.header}>
        <Pressable style={styles.backBtn} onPress={() => router.back()} hitSlop={12}>
          <Image source={ICON_BACK} style={{ width: 10, height: 18, tintColor: "#222" }} resizeMode="contain" />
        </Pressable>

        {searching ? (
          <Animated.View style={[styles.searchBarInline, { opacity: searchAnim }]}>
            <PngIcon name="search-gray" size={15} color="#AAA" />
            <TextInput
              autoFocus
              style={styles.searchInput}
              placeholder="검색"
              placeholderTextColor="#AAA"
              value={searchQuery}
              onChangeText={setSearchQuery}
            />
            <Pressable onPress={closeSearch} hitSlop={8}>
              <PngIcon name="x" size={16} color="#AAA" />
            </Pressable>
          </Animated.View>
        ) : (
          <Text style={styles.headerTitle}>찜</Text>
        )}

        <Pressable style={styles.searchBtn} onPress={openSearch} hitSlop={8}>
          <PngIcon name="search-gray" size={20} color="#1A1A1A" />
        </Pressable>
      </View>

      {/* SERVICE TABS */}
      <View style={styles.tabRow}>
        {SERVICE_TABS.map((tab) => (
          <Pressable
            key={tab}
            style={styles.tabItem}
            onPress={() => { setActiveTab(tab); setSelectedCat(null); }}
          >
            <Text style={[styles.tabLabel, activeTab === tab && styles.tabLabelActive]}>
              {tab}
            </Text>
            {activeTab === tab && <View style={styles.tabUnderline} />}
          </Pressable>
        ))}
      </View>

      {/* CATEGORY CHIPS */}
      <View style={styles.chipWrap}>
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.chipRow}
        >
          {CATEGORIES.map((cat) => {
            const active = selectedCat === cat;
            return (
              <Pressable
                key={cat}
                style={[styles.chip, active && styles.chipActive]}
                onPress={() => setSelectedCat((prev) => (prev === cat ? null : cat))}
              >
                <Text style={[styles.chipTxt, active && styles.chipTxtActive]}>{cat}</Text>
              </Pressable>
            );
          })}
        </ScrollView>
      </View>

      {/* LIST */}
      <ScrollView
        style={{ flex: 1 }}
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={PRIMARY} />
        }
        contentContainerStyle={[styles.listContent, { paddingBottom: insets.bottom + 60 }]}
      >
        {loading ? (
          <ActivityIndicator color={PRIMARY} style={{ marginTop: 60 }} />
        ) : isEmpty ? (
          <View style={styles.center}>
            <PngIcon name="heart-outline" size={44} color="#DDD" />
            <Text style={styles.emptyTitle}>아직 찜한 곳이 없어요</Text>
            <Text style={styles.emptySub}>마음에 드는 수선집을 찜해보세요</Text>
          </View>
        ) : (
          <>
            {/* 수선집 찜 */}
            {filtered.length > 0 && (
              <>
                <View style={styles.sectionHeader}>
                  <Text style={styles.sectionTitle}>찜한 수선집</Text>
                  <Text style={styles.sectionCount}>{filtered.length}</Text>
                </View>
                {filtered.map((fav) => (
                  <ShopCard key={fav.id} fav={fav} onDelete={() => handleUnfavorite(fav.id)} userLat={userLat} userLng={userLng} />
                ))}
              </>
            )}

            {/* 전문가 찜 */}
            {expertFavs.length > 0 && (
              <>
                <View style={[styles.sectionHeader, filtered.length > 0 && styles.sectionDivider]}>
                  <Text style={styles.sectionTitle}>찜한 전문가</Text>
                  <Text style={styles.sectionCount}>{expertFavs.length}</Text>
                </View>
                {expertFavs.map((fav) => (
                  <ExpertCard key={fav.id} fav={fav} onDelete={() => handleUnfavorite(fav.id)} />
                ))}
              </>
            )}

            {/* 카테고리 필터로 수선집 없을 때 */}
            {filtered.length === 0 && expertFavs.length > 0 && selectedCat && (
              <View style={styles.filterEmpty}>
                <Text style={styles.filterEmptyTxt}>
                  [{selectedCat}] 카테고리의 찜한 수선집이 없습니다
                </Text>
              </View>
            )}
          </>
        )}
      </ScrollView>
    </View>
  );
}

function ShopCard({ fav, onDelete, userLat, userLng }: { fav: FavoriteShop; onDelete: () => void; userLat: number | null; userLng: number | null }) {
  const shop = fav.shop!;
  const allImgs = [getImageUrl(shop.imageUrl), ...(shop.galleryImages ?? []).map(getImageUrl)].filter(Boolean) as string[];
  const mainImg = allImgs[0] ?? null;

  const distText =
    userLat != null && userLng != null && shop.lat != null && shop.lng != null
      ? formatDistance(haversineKm(userLat, userLng, shop.lat, shop.lng))
      : null;

  return (
    <Pressable style={styles.card} onPress={() => router.push(`/shop/${shop.id}`)}>
      {/* Thumbnail */}
      <View style={styles.cardImg}>
        {mainImg ? (
          <Image source={{ uri: mainImg }} style={styles.cardImgInner} resizeMode="cover" />
        ) : (
          <View style={[styles.cardImgInner, styles.imgPlaceholder]}>
            <Feather name="home" size={22} color="#CCC" />
          </View>
        )}
      </View>

      {/* Info */}
      <View style={styles.cardInfo}>
        <View style={styles.cardTop}>
          <Text style={styles.shopName} numberOfLines={1}>{shop.name}</Text>
          <View style={styles.ratingBox}>
            <PngIcon name="star" size={11} color={PRIMARY} />
            <Text style={styles.ratingTxt}> {shop.rating?.toFixed(1) ?? "0.0"}</Text>
            <Text style={styles.reviewTxt}> ({shop.reviewCount ?? 0})</Text>
          </View>
        </View>

        {(shop.region || shop.address) && (
          <View style={styles.regionRow}>
            <PngIcon name="map-pin" size={11} color="#BBB" />
            <Text style={styles.regionTxt} numberOfLines={1}>{shop.region ?? shop.address}</Text>
            {distText && <Text style={styles.distTxt}> · {distText}</Text>}
          </View>
        )}

        {(shop.serviceTags ?? []).length > 0 && (
          <View style={styles.tagRow}>
            {(shop.serviceTags ?? []).slice(0, 3).map((t) => (
              <View key={t} style={styles.tag}>
                <Text style={styles.tagTxt}>{t}</Text>
              </View>
            ))}
          </View>
        )}
      </View>

      {/* 찜 해제 버튼 */}
      <Pressable
        style={styles.heartBtn}
        onPress={(e) => { e.stopPropagation?.(); onDelete(); }}
        hitSlop={10}
      >
        <PngIcon name="heart" size={18} color="#FF3B5C" />
      </Pressable>
    </Pressable>
  );
}

function ExpertCard({ fav, onDelete }: { fav: FavoriteShop; onDelete: () => void }) {
  const expert = fav.expert!;
  const imgSrc = expert.profileImageUrl ? { uri: expert.profileImageUrl } : null;
  return (
    <Pressable style={styles.card} onPress={() => router.push(`/expert/${expert.id}`)}>
      {/* Avatar */}
      <View style={styles.expertAvatarWrap}>
        <Image
          source={imgSrc ?? EXPERT_PLACEHOLDER}
          style={styles.expertAvatarImg}
          resizeMode="cover"
        />
      </View>

      {/* Info */}
      <View style={styles.cardInfo}>
        <Text style={styles.shopName}>{expert.name} 전문가</Text>
        {(expert.specialties ?? []).length > 0 && (
          <View style={styles.tagRow}>
            {(expert.specialties ?? []).slice(0, 3).map((s) => (
              <View key={s} style={styles.tag}>
                <Text style={styles.tagTxt}>{s}</Text>
              </View>
            ))}
          </View>
        )}
      </View>

      {/* 찜 해제 버튼 */}
      <Pressable
        style={styles.heartBtn}
        onPress={(e) => { e.stopPropagation?.(); onDelete(); }}
        hitSlop={10}
      >
        <PngIcon name="heart" size={18} color={PRIMARY} />
      </Pressable>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: "#fff" },

  /* Header */
  header: {
    flexDirection: "row",
    alignItems: "center",
    height: 52,
    paddingHorizontal: 16,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: "#E8E8E8",
  },
  backBtn: { width: 32, alignItems: "flex-start" },
  searchBtn: { width: 32, alignItems: "flex-end" },
  headerTitle: {
    flex: 1,
    textAlign: "center",
    fontSize: 17,
    fontWeight: "700",
    color: "#1A1A1A",
  },
  searchBarInline: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#F5F6F8",
    borderRadius: 10,
    paddingHorizontal: 10,
    height: 36,
    gap: 6,
    marginHorizontal: 4,
  },
  searchInput: {
    flex: 1,
    fontSize: 14,
    color: "#1A1A1A",
    outlineStyle: "none" as any,
  },

  /* Tabs */
  tabRow: {
    flexDirection: "row",
    borderBottomWidth: 1,
    borderBottomColor: "#EBEBEB",
  },
  tabItem: {
    flex: 1,
    alignItems: "center",
    paddingVertical: 12,
    position: "relative",
  },
  tabLabel: { fontSize: 14, fontWeight: "500", color: "#AAA" },
  tabLabelActive: { color: "#1A1A1A", fontWeight: "700" },
  tabUnderline: {
    position: "absolute",
    bottom: 0,
    left: "10%",
    right: "10%",
    height: 2,
    borderRadius: 1,
    backgroundColor: PRIMARY,
  },

  /* Chips */
  chipWrap: { borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: "#EBEBEB" },
  chipRow: {
    paddingHorizontal: 16,
    paddingVertical: 10,
    gap: 8,
  },
  chip: {
    paddingHorizontal: 13,
    paddingVertical: 6,
    borderRadius: 20,
    backgroundColor: "#F0F1F3",
  },
  chipActive: { backgroundColor: PRIMARY },
  chipTxt: { fontSize: 13, fontWeight: "500", color: "#666" },
  chipTxtActive: { color: "#fff" },

  /* List */
  listContent: { paddingTop: 4 },

  /* Section header */
  sectionHeader: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    paddingHorizontal: 16,
    paddingTop: 16,
    paddingBottom: 8,
  },
  sectionDivider: {
    marginTop: 8,
    borderTopWidth: 6,
    borderTopColor: "#F5F6F8",
  },
  sectionTitle: { fontSize: 14, fontWeight: "700", color: "#1A1A1A" },
  sectionCount: { fontSize: 13, color: "#AAA", fontWeight: "500" },

  /* Card (수선집 & 전문가 공통) */
  card: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 16,
    paddingVertical: 12,
    gap: 12,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: "#F0F0F0",
  },

  /* 수선집 이미지 */
  cardImg: {
    width: 72,
    height: 72,
    borderRadius: 10,
    overflow: "hidden",
    backgroundColor: "#EBEBEB",
    flexShrink: 0,
  },
  cardImgInner: { width: "100%", height: "100%" },
  imgPlaceholder: { alignItems: "center", justifyContent: "center" },

  /* 전문가 아바타 */
  expertAvatarWrap: {
    width: 56,
    height: 56,
    borderRadius: 28,
    overflow: "hidden",
    backgroundColor: "#EBEBEB",
    flexShrink: 0,
  },
  expertAvatarImg: { width: "100%", height: "100%" },

  /* Card info */
  cardInfo: { flex: 1, gap: 4 },
  cardTop: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
  },
  shopName: { fontSize: 14, fontWeight: "700", color: "#1A1A1A", flex: 1 },
  ratingBox: { flexDirection: "row", alignItems: "center", flexShrink: 0 },
  ratingTxt: { fontSize: 12, fontWeight: "600", color: "#333" },
  reviewTxt: { fontSize: 12, color: "#AAA" },

  regionRow: { flexDirection: "row", alignItems: "center", gap: 3, flexShrink: 1 },
  regionTxt: { fontSize: 12, color: "#AAA", flexShrink: 1 },
  distTxt: { fontSize: 12, color: "#2DB25E", fontWeight: "600", flexShrink: 0 },

  tagRow: { flexDirection: "row", flexWrap: "wrap", gap: 5 },
  tag: {
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 10,
    backgroundColor: "#F0F8F4",
  },
  tagTxt: { fontSize: 11, color: "#2DB25E", fontWeight: "500" },

  /* Heart button */
  heartBtn: {
    width: 32,
    height: 32,
    alignItems: "center",
    justifyContent: "center",
    flexShrink: 0,
  },

  /* Empty states */
  center: { flex: 1, alignItems: "center", justifyContent: "center", padding: 48, gap: 12, minHeight: 300 },
  emptyTitle: { fontSize: 16, fontWeight: "600", color: "#888" },
  emptySub: { fontSize: 14, color: "#BBB", textAlign: "center" },
  filterEmpty: {
    paddingHorizontal: 16,
    paddingVertical: 12,
    alignItems: "center",
  },
  filterEmptyTxt: { fontSize: 13, color: "#BBB" },

  loginBtn: {
    backgroundColor: PRIMARY,
    paddingHorizontal: 32,
    paddingVertical: 12,
    borderRadius: 10,
    marginTop: 8,
  },
  loginBtnTxt: { color: "#fff", fontWeight: "600", fontSize: 15 },
});
