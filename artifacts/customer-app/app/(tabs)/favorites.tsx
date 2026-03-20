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

const PRIMARY = "#2DB25E";
const BASE_URL = `https://${process.env.EXPO_PUBLIC_DOMAIN || ""}`;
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

  useFocusEffect(useCallback(() => { fetchFavorites(); }, [fetchFavorites]));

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

  return (
    <View style={[styles.root, { paddingTop: insets.top }]}>
      {/* HEADER */}
      <View style={styles.header}>
        <Pressable style={styles.backBtn} onPress={() => router.back()} hitSlop={8}>
          <PngIcon name="chevron-left" size={22} color="#1A1A1A" />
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
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.chipRow}
        style={styles.chipScroll}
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

      {/* LIST */}
      <ScrollView
        style={{ flex: 1 }}
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={onRefresh}
            tintColor={PRIMARY}
          />
        }
        contentContainerStyle={[styles.listContent, { paddingBottom: insets.bottom + 80 }]}
      >
        {loading ? (
          <ActivityIndicator color={PRIMARY} style={{ marginTop: 60 }} />
        ) : (
          <>
            {/* 수선집 찜 */}
            {filtered.length === 0 ? (
              expertFavs.length > 0 ? (
                // 전문가 찜이 있을 때는 작은 빈 상태
                <View style={styles.shopEmptyCompact}>
                  <Text style={styles.emptySub}>해당 카테고리의 찜한 수선집이 없습니다</Text>
                </View>
              ) : (
                // 아무것도 없을 때만 큰 빈 상태
                <View style={styles.center}>
                  <PngIcon name="heart-outline" size={44} color="#DDD" />
                  <Text style={styles.emptyTitle}>찜한 수선집이 없습니다</Text>
                  <Text style={styles.emptySub}>마음에 드는 수선집을 찜해보세요</Text>
                </View>
              )
            ) : (
              filtered.map((fav) => <ShopCard key={fav.id} fav={fav} onDelete={() => handleUnfavorite(fav.id)} />)
            )}

            {/* 전문가 찜 */}
            {expertFavs.length > 0 && (
              <>
                <View style={styles.sectionHeader}>
                  <Text style={styles.sectionTitle}>찜한 전문가</Text>
                </View>
                {expertFavs.map((fav) => (
                  <ExpertCard key={fav.id} fav={fav} onDelete={() => handleUnfavorite(fav.id)} />
                ))}
              </>
            )}
          </>
        )}
      </ScrollView>
    </View>
  );
}

function ShopCard({ fav, onDelete }: { fav: FavoriteShop; onDelete: () => void }) {
  const shop = fav.shop!;
  const allImgs = [getImageUrl(shop.imageUrl), ...(shop.galleryImages ?? []).map(getImageUrl)].filter(Boolean) as string[];
  const avatarUrl = allImgs[0] ?? null;

  return (
    <Pressable style={styles.card} onPress={() => router.push(`/shop/${shop.id}`)}>
      {/* 4 photo thumbnails */}
      <View style={styles.thumbRow}>
        {[0, 1, 2, 3].map((i) => (
          <View key={i} style={styles.thumb}>
            {allImgs[i] ? (
              <Image source={{ uri: allImgs[i] }} style={styles.thumbImg} resizeMode="cover" />
            ) : null}
          </View>
        ))}
        {/* 찜 삭제 버튼 */}
        <Pressable
          style={styles.deleteBtn}
          onPress={(e) => { e.stopPropagation?.(); onDelete(); }}
          hitSlop={8}
        >
          <PngIcon name="heart" size={20} color="#FF3B5C" />
        </Pressable>
      </View>

      {/* Meta row */}
      <View style={styles.metaRow}>
        {/* Avatar */}
        <View style={styles.avatar}>
          {avatarUrl ? (
            <Image source={{ uri: avatarUrl }} style={styles.avatarImg} resizeMode="cover" />
          ) : (
            <View style={[styles.avatarImg, styles.avatarPlaceholder]}>
              <Feather name="home" size={14} color="#CCC" />
            </View>
          )}
        </View>

        {/* Info */}
        <View style={styles.info}>
          <View style={styles.infoTop}>
            <Text style={styles.shopName} numberOfLines={1}>
              {shop.name}
            </Text>
            <View style={styles.ratingBox}>
              <PngIcon name="star" size={12} color="#2DB25E" />
              <Text style={styles.ratingTxt}>
                {" "}{shop.rating?.toFixed(1) ?? "0.0"} ({shop.reviewCount ?? 0})
              </Text>
            </View>
          </View>

          <View style={styles.distRow}>
            <PngIcon name="map-pin" size={11} color="#AAA" />
            <Text style={styles.distTxt}>{shop.region ?? shop.address ?? "—"}</Text>
          </View>

          <View style={styles.tagRow}>
            {(shop.serviceTags ?? []).map((t) => (
              <View key={t} style={styles.tag}>
                <Text style={styles.tagTxt}>{t}</Text>
              </View>
            ))}
          </View>
        </View>
      </View>
    </Pressable>
  );
}

function ExpertCard({ fav, onDelete }: { fav: FavoriteShop; onDelete: () => void }) {
  const expert = fav.expert!;
  const imgSrc = expert.profileImageUrl ? { uri: expert.profileImageUrl } : null;
  return (
    <Pressable style={styles.expertCard} onPress={() => router.push(`/expert/${expert.id}`)}>
      {imgSrc ? (
        <Image source={imgSrc} style={styles.expertAvatar} resizeMode="cover" />
      ) : (
        <View style={[styles.expertAvatar, styles.expertAvatarPlaceholder]}>
          <Feather name="user" size={24} color="#CCC" />
        </View>
      )}
      <View style={styles.expertInfo}>
        <Text style={styles.expertName}>{expert.name} 전문가</Text>
        <View style={styles.tagRow}>
          {(expert.specialties ?? []).slice(0, 3).map((s) => (
            <View key={s} style={styles.tag}>
              <Text style={styles.tagTxt}>{s}</Text>
            </View>
          ))}
        </View>
      </View>
      <Pressable
        style={styles.expertDeleteBtn}
        onPress={(e) => { e.stopPropagation?.(); onDelete(); }}
        hitSlop={8}
      >
        <PngIcon name="heart" size={18} color={PRIMARY} />
      </Pressable>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: "#fff" },

  header: {
    flexDirection: "row",
    alignItems: "center",
    height: 52,
    paddingHorizontal: 16,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: "#E0E0E0",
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

  tabRow: {
    flexDirection: "row",
    borderBottomWidth: 1,
    borderBottomColor: "#EBEBEB",
  },
  tabItem: {
    flex: 1,
    alignItems: "center",
    paddingVertical: 13,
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

  chipScroll: { flexShrink: 0 },
  chipRow: {
    paddingHorizontal: 16,
    paddingVertical: 10,
    gap: 8,
    alignItems: "center",
  },
  chip: {
    paddingHorizontal: 14,
    paddingVertical: 6,
    borderRadius: 20,
    backgroundColor: "#F0F1F3",
  },
  chipActive: { backgroundColor: PRIMARY },
  chipTxt: { fontSize: 13, fontWeight: "500", color: "#555" },
  chipTxtActive: { color: "#fff" },

  listContent: { paddingTop: 6, paddingBottom: 20 },

  card: {
    paddingHorizontal: 16,
    paddingTop: 14,
    paddingBottom: 16,
    borderBottomWidth: 1,
    borderBottomColor: "#F2F3F5",
  },
  thumbRow: {
    flexDirection: "row",
    gap: 5,
    marginBottom: 12,
    position: "relative",
  },
  thumb: {
    flex: 1,
    aspectRatio: 1,
    borderRadius: 10,
    backgroundColor: "#E4E6EA",
    overflow: "hidden",
  },
  thumbImg: { width: "100%", height: "100%" },
  deleteBtn: {
    position: "absolute",
    top: 8,
    right: 8,
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: "rgba(0,0,0,0.45)",
    alignItems: "center",
    justifyContent: "center",
  },
  expertDeleteBtn: {
    width: 36,
    height: 36,
    alignItems: "center",
    justifyContent: "center",
  },

  metaRow: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 12,
  },
  avatar: {},
  avatarImg: {
    width: 46,
    height: 46,
    borderRadius: 23,
    backgroundColor: "#E4E6EA",
  },
  avatarPlaceholder: { alignItems: "center", justifyContent: "center" },
  info: { flex: 1, gap: 4 },
  infoTop: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 6,
  },
  shopName: { fontSize: 15, fontWeight: "700", color: "#1A1A1A", flex: 1 },
  ratingBox: { flexDirection: "row", alignItems: "center" },
  ratingTxt: { fontSize: 13, color: "#555" },
  distRow: { flexDirection: "row", alignItems: "center", gap: 4 },
  distTxt: { fontSize: 13, color: "#999" },
  tagRow: { flexDirection: "row", flexWrap: "wrap", gap: 6, marginTop: 2 },
  tag: {
    paddingHorizontal: 9,
    paddingVertical: 4,
    borderRadius: 12,
    backgroundColor: "#EBF3FF",
  },
  tagTxt: { fontSize: 12, color: "#555" },

  center: { flex: 1, alignItems: "center", justifyContent: "center", padding: 48, gap: 12, minHeight: 300 },
  shopEmptyCompact: { paddingVertical: 20, paddingHorizontal: 16, alignItems: "center" },
  emptyTitle: { fontSize: 16, fontWeight: "600", color: "#888" },
  emptySub: { fontSize: 14, color: "#BBB" },
  loginBtn: {
    backgroundColor: PRIMARY,
    paddingHorizontal: 32,
    paddingVertical: 12,
    borderRadius: 10,
    marginTop: 8,
  },
  loginBtnTxt: { color: "#fff", fontWeight: "600", fontSize: 15 },

  sectionHeader: {
    paddingHorizontal: 16,
    paddingTop: 20,
    paddingBottom: 10,
    borderTopWidth: 6,
    borderTopColor: "#F5F6F8",
    marginTop: 8,
  },
  sectionTitle: { fontSize: 15, fontWeight: "700", color: "#1A1A1A" },

  expertCard: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 16,
    paddingVertical: 14,
    borderBottomWidth: 1,
    borderBottomColor: "#F2F3F5",
    gap: 12,
  },
  expertAvatar: { width: 52, height: 52, borderRadius: 26, backgroundColor: "#E4E6EA" },
  expertAvatarPlaceholder: { alignItems: "center", justifyContent: "center" },
  expertInfo: { flex: 1, gap: 6 },
  expertName: { fontSize: 15, fontWeight: "700", color: "#1A1A1A" },
});
