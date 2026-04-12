import React, {
  useCallback,
  useEffect,
  useRef,
  useState,
  useMemo,
} from "react";
import {
  View,
  Text,
  StyleSheet,
  Pressable,
  ScrollView,
  Image,
  ImageSourcePropType,
  Animated,
  PanResponder,
  Dimensions,
  TextInput,
  Platform,
  Alert,
} from "react-native";
import * as Location from "expo-location";
import { ms, hs, vs } from "@/lib/scale";
import { router, useFocusEffect } from "expo-router";
import { Feather } from "@expo/vector-icons";
import { PngIcon } from "@/components/PngIcon";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { apiFetch } from "@/lib/api";
import { useAuth } from "@/contexts/AuthContext";
import LeafletMap, { LeafletMapHandle, MapShop, MapBounds } from "@/components/LeafletMap";
import { haversineKm, formatDistance } from "@/lib/distance";
import { useResponsive } from "@/lib/responsive";
import { DesktopShell } from "@/components/desktop/DesktopShell";
import { TabHeader } from "@/components/TabHeader";

const PRIMARY = "#2DB25E";
const { height: SCREEN_H } = Dimensions.get("window");
import { getOrigin } from "@/lib/api";
const BASE_URL = getOrigin();
function getImageUrl(path: string | null | undefined): string | null {
  if (!path) return null;
  if (path.startsWith("http")) return path;
  return `${BASE_URL}/api/app/storage${path}`;
}

const SHEET_PEEK = 88;
const SHEET_LIST = SCREEN_H * 0.56;
const SHEET_PIN = 230;
const TAB_BAR_H = 49;

const CATEGORIES = ["의류", "가방", "신발", "안경", "시계", "주얼리", "리폼"] as const;
type Category = (typeof CATEGORIES)[number];

const CAT_IMG: Record<string, ReturnType<typeof require>> = {
  의류: require("../../assets/images/icon-cat-clothing.png"),
  가방: require("../../assets/images/icon-cat-bag.png"),
  신발: require("../../assets/images/icon-cat-shoes.png"),
  안경: require("../../assets/images/icon-cat-glasses.png"),
  시계: require("../../assets/images/icon-cat-watch.png"),
  주얼리: require("../../assets/images/icon-cat-jewelry.png"),
  리폼: require("../../assets/images/icon-cat-reform.png"),
};

const CAT_IMG_SELECTED: Record<string, ReturnType<typeof require>> = {
  의류: require("../../assets/images/icon-cat-clothing-selected.png"),
  가방: require("../../assets/images/icon-cat-bag-selected.png"),
  신발: require("../../assets/images/icon-cat-shoes-selected.png"),
  안경: require("../../assets/images/icon-cat-glasses-selected.png"),
  시계: require("../../assets/images/icon-cat-watch-selected.png"),
  주얼리: require("../../assets/images/icon-cat-jewelry-selected.png"),
  리폼: require("../../assets/images/icon-cat-reform-selected.png"),
};

const CAT_IMG_ICON: Record<string, ReturnType<typeof require>> = {
  의류: require("../../assets/images/cat-clothing.png"),
  가방: require("../../assets/images/cat-bag.png"),
  신발: require("../../assets/images/cat-shoes.png"),
  안경: require("../../assets/images/cat-glasses.png"),
  시계: require("../../assets/images/cat-watch.png"),
  주얼리: require("../../assets/images/cat-jewelry.png"),
  리폼: require("../../assets/images/cat-reform.png"),
};

interface Shop {
  id: number;
  name: string;
  lat: number | null;
  lng: number | null;
  categories: string[];
  region: string | null;
  address: string | null;
  averageRating: number;
  reviewCount: number;
  favoriteCount: number;
  imageUrl: string | null;
  galleryImages: string[];
  serviceTags: string[];
}

type FavState = { isFavorite: boolean; favoriteId: number | null; loading: boolean };

export default function MapScreen() {
  const insets = useSafeAreaInsets();
  const tabsH = TAB_BAR_H + insets.bottom;
  const mapRef = useRef<LeafletMapHandle>(null);
  const searchBoundsRef = useRef<MapBounds | null>(null);
  const { token } = useAuth();
  const { isDesktop } = useResponsive();
  const [shops, setShops] = useState<Shop[]>([]);
  const [listShops, setListShops] = useState<Shop[]>([]);
  const [selectedCat, setSelectedCat] = useState<Category | null>(null);
  const [selectedShop, setSelectedShop] = useState<Shop | null>(null);
  const [search, setSearch] = useState("");
  const [regionLabel, setRegionLabel] = useState("서울 성수동");
  const [sheetMode, setSheetMode] = useState<"peek" | "list">("peek");
  const [favMap, setFavMap] = useState<Record<number, FavState>>({});
  const [userLat, setUserLat] = useState<number | null>(null);
  const [userLng, setUserLng] = useState<number | null>(null);

  const [isFocused, setIsFocused] = useState(true);
  useFocusEffect(
    useCallback(() => {
      setIsFocused(true);
      return () => setIsFocused(false);
    }, [])
  );

  const fetchUserFavorites = useCallback(async () => {
    if (!token) return;
    try {
      const data = await apiFetch<{ favorites: Array<{ id: number; shopId: number | null }> }>("/my/favorites");
      const next: Record<number, FavState> = {};
      for (const f of data.favorites ?? []) {
        if (f.shopId) next[f.shopId] = { isFavorite: true, favoriteId: f.id, loading: false };
      }
      setFavMap(next);
    } catch {}
  }, [token]);

  const fetchUserLocation = useCallback(async () => {
    if (!token) return;
    try {
      const data = await apiFetch<{ addresses: Array<{ isPrimary: boolean; lat: number | null; lng: number | null }> }>("/my/addresses");
      const primary = (data.addresses || []).find((a) => a.isPrimary);
      if (primary?.lat != null && primary?.lng != null) {
        setUserLat(primary.lat);
        setUserLng(primary.lng);
      }
    } catch {}
  }, [token]);

  useEffect(() => {
    if (typeof navigator === "undefined" || !navigator.geolocation) return;
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setUserLat(pos.coords.latitude);
        setUserLng(pos.coords.longitude);
      },
      () => {},
      { timeout: 8000, maximumAge: 120000 },
    );
  }, []);

  useFocusEffect(useCallback(() => {
    fetchUserFavorites();
    fetchUserLocation();
  }, [fetchUserFavorites, fetchUserLocation]));

  const handleToggleFavorite = useCallback(async (shopId: number) => {
    if (!token) { router.push("/login"); return; }
    const cur = favMap[shopId];
    setFavMap(prev => ({ ...prev, [shopId]: { ...(cur ?? { isFavorite: false, favoriteId: null }), loading: true } }));
    try {
      if (cur?.isFavorite && cur.favoriteId) {
        await apiFetch(`/favorites/${cur.favoriteId}`, { method: "DELETE" });
        setFavMap(prev => ({ ...prev, [shopId]: { isFavorite: false, favoriteId: null, loading: false } }));
        setShops(prev => prev.map(s => s.id === shopId ? { ...s, favoriteCount: Math.max(0, (s.favoriteCount ?? 1) - 1) } : s));
      } else {
        const res = await apiFetch<{ id: number }>("/favorites", { method: "POST", body: JSON.stringify({ shopId }) });
        setFavMap(prev => ({ ...prev, [shopId]: { isFavorite: true, favoriteId: res.id, loading: false } }));
        setShops(prev => prev.map(s => s.id === shopId ? { ...s, favoriteCount: (s.favoriteCount ?? 0) + 1 } : s));
      }
    } catch {
      setFavMap(prev => ({ ...prev, [shopId]: { ...(cur ?? { isFavorite: false, favoriteId: null }), loading: false } }));
    }
  }, [token, favMap]);

  const sheetAnim = useRef(new Animated.Value(SHEET_PEEK)).current;

  const fetchShops = useCallback(
    async (cat?: Category | null, q?: string) => {
      try {
        const params = new URLSearchParams({ limit: "100" });
        if (cat) params.set("category", cat);
        if (q?.trim()) params.set("search", q.trim());
        const data = await apiFetch<{ shops: Shop[]; total: number }>(
          `/shops?${params}`,
        );
        const fetched = data.shops || [];
        setShops(fetched);
        const b = searchBoundsRef.current;
        if (b) {
          setListShops(
            fetched.filter(
              (s) =>
                s.lat != null &&
                s.lng != null &&
                s.lat >= b.sw.lat &&
                s.lat <= b.ne.lat &&
                s.lng >= b.sw.lng &&
                s.lng <= b.ne.lng,
            ),
          );
        } else {
          setListShops(fetched);
        }
      } catch {
        setShops([]);
        setListShops([]);
      }
    },
    [],
  );

  useEffect(() => {
    fetchShops(selectedCat, search);
  }, [selectedCat]);

  const mapShops: MapShop[] = useMemo(
    () =>
      shops
        .filter((s) => s.lat && s.lng)
        .map((s) => ({
          id: s.id,
          name: s.name,
          lat: s.lat,
          lng: s.lng,
          categories: s.categories,
        })),
    [shops],
  );

  const sortedListShops = useMemo(() => {
    if (userLat == null || userLng == null) return listShops;
    return [...listShops].sort((a, b) => {
      const distA = a.lat != null && a.lng != null
        ? haversineKm(userLat, userLng, a.lat, a.lng)
        : Infinity;
      const distB = b.lat != null && b.lng != null
        ? haversineKm(userLat, userLng, b.lat, b.lng)
        : Infinity;
      return distA - distB;
    });
  }, [listShops, userLat, userLng]);

  const animateSheet = useCallback(
    (toValue: number, mode: "peek" | "list") => {
      setSheetMode(mode);
      Animated.spring(sheetAnim, {
        toValue,
        useNativeDriver: false,
        tension: 68,
        friction: 12,
      }).start();
    },
    [sheetAnim],
  );

  const dragStartY = useRef<number | null>(null);

  const panResponder = useRef(
    PanResponder.create({
      onStartShouldSetPanResponder: () => false,
      onMoveShouldSetPanResponder: (_, g) => Math.abs(g.dy) > 3,
      onPanResponderGrant: () => {
        dragStartY.current = (sheetAnim as any)._value;
      },
      onPanResponderMove: (_, g) => {
        const startVal = dragStartY.current ?? (sheetAnim as any)._value;
        const next = Math.max(SHEET_PEEK, Math.min(SHEET_LIST, startVal - g.dy));
        sheetAnim.setValue(next);
      },
      onPanResponderRelease: (_, g) => {
        dragStartY.current = null;
        const cur = (sheetAnim as any)._value;
        const mid = (SHEET_PEEK + SHEET_LIST) / 2;
        if (g.vy < -0.3 || cur > mid) {
          Animated.spring(sheetAnim, {
            toValue: SHEET_LIST,
            useNativeDriver: false,
            tension: 80,
            friction: 10,
          }).start(() => setSheetMode("list"));
        } else {
          Animated.spring(sheetAnim, {
            toValue: SHEET_PEEK,
            useNativeDriver: false,
            tension: 80,
            friction: 10,
          }).start(() => setSheetMode("peek"));
        }
      },
      onPanResponderTerminate: () => {
        dragStartY.current = null;
      },
    }),
  ).current;

  const handleShopPin = (shop: MapShop) => {
    const full = shops.find((s) => s.id === shop.id) ?? null;
    setSelectedShop(full);
    animateSheet(SHEET_LIST, "list");
  };

  const handleFlyToCurrentLocation = useCallback(async () => {
    if (Platform.OS === "web") {
      mapRef.current?.flyToCurrentLocation();
      return;
    }
    try {
      const { status } = await Location.requestForegroundPermissionsAsync();
      if (status !== "granted") {
        Alert.alert("위치 권한 필요", "설정에서 위치 권한을 허용해주세요.");
        return;
      }
      const pos = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Balanced });
      mapRef.current?.flyToCoords(pos.coords.latitude, pos.coords.longitude);
    } catch {
      mapRef.current?.flyToCurrentLocation();
    }
  }, []);

  const handleReSearch = () => {
    const center = mapRef.current?.getBoundsCenter();
    if (center) {
      setRegionLabel(
        `위도 ${center.lat.toFixed(3)}, 경도 ${center.lng.toFixed(3)}`,
      );
    }
    const bounds = mapRef.current?.getBounds();
    if (bounds) {
      searchBoundsRef.current = bounds;
      const filtered = shops.filter(
        (s) =>
          s.lat != null &&
          s.lng != null &&
          s.lat >= bounds.sw.lat &&
          s.lat <= bounds.ne.lat &&
          s.lng >= bounds.sw.lng &&
          s.lng <= bounds.ne.lng,
      );
      setListShops(filtered);
    } else {
      searchBoundsRef.current = null;
      fetchShops(selectedCat, search);
    }
  };

  if (isDesktop) {
    return (
      <DesktopShell isFocused={isFocused} noPad scrollable={false} flexRow>
        {/* LEFT: 지도 */}
        <View style={{ flex: 1, position: "relative" }}>
          <LeafletMap
            ref={mapRef}
            shops={mapShops}
            selectedShopId={selectedShop?.id ?? null}
            onShopSelect={(shop) => {
              const full = shops.find((s) => s.id === shop.id) ?? null;
              setSelectedShop(full);
            }}
          />
          {/* 지도 위 버튼 */}
          <View style={dMap.mapBtns} pointerEvents="box-none">
            <Pressable style={dMap.reSearchBtn} onPress={handleReSearch} pointerEvents="auto">
              <PngIcon name="map-refresh" size={14} color="#555" />
              <Text style={dMap.reSearchText}>이 지역 재검색</Text>
            </Pressable>
            <Pressable
              style={dMap.gpsBtn}
              onPress={handleFlyToCurrentLocation}
              pointerEvents="auto"
            >
              <PngIcon name="crosshair" size={20} color="#555" />
            </Pressable>
          </View>
        </View>

        {/* RIGHT: 사이드바 */}
        <View style={dMap.sidebar}>
          {/* 고정 상단: 검색 + 카테고리 */}
          <View style={dMap.sidebarTop}>
            <View style={dMap.searchBox}>
              <PngIcon name="search-gray" size={16} color="#AAA" />
              <TextInput
                style={dMap.searchInput}
                placeholder="어떤 내용을 찾으시나요?"
                placeholderTextColor="#AAA"
                value={search}
                onChangeText={setSearch}
                onSubmitEditing={() => fetchShops(selectedCat, search)}
                returnKeyType="search"
              />
              {search.length > 0 && (
                <Pressable onPress={() => { setSearch(""); fetchShops(selectedCat, ""); }} hitSlop={8}>
                  <PngIcon name="x" size={15} color="#AAA" />
                </Pressable>
              )}
            </View>

            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              style={dMap.catScrollView}
              contentContainerStyle={dMap.catRow}
            >
              {CATEGORIES.map((cat) => {
                const active = selectedCat === cat;
                return (
                  <Pressable
                    key={cat}
                    style={[dMap.catChip, active && dMap.catChipActive]}
                    onPress={() => setSelectedCat((prev) => (prev === cat ? null : cat))}
                  >
                    <Image
                      source={CAT_IMG_ICON[cat] as ImageSourcePropType}
                      style={dMap.catChipIcon}
                      resizeMode="contain"
                    />
                    <Text style={[dMap.catChipText, active && dMap.catChipTextActive]}>{cat}</Text>
                  </Pressable>
                );
              })}
            </ScrollView>
          </View>

          {/* 스크롤 바디: 지역라벨 + 선택매장 + 리스트 */}
          <View style={dMap.listSection}>
            <View style={dMap.regionRow}>
              <Text style={dMap.regionLabel}>{regionLabel}</Text>
              <Text style={dMap.regionCount}><Text style={{ color: PRIMARY }}>{sortedListShops.length}</Text>건</Text>
            </View>

            <ScrollView
              showsVerticalScrollIndicator={false}
              style={{ flex: 1 }}
              contentContainerStyle={{ paddingBottom: 20 }}
            >
              {sortedListShops.map((shop) => {
                const isSelected = selectedShop?.id === shop.id;
                return (
                <Pressable
                  key={shop.id}
                  style={[dMap.listItem, isSelected && dMap.listItemSelected]}
                  onPress={() => router.push(`/shop/${shop.id}`)}
                >
                  <ShopMeta
                    shop={shop}
                    isFavorite={favMap[shop.id]?.isFavorite ?? false}
                    onToggle={() => handleToggleFavorite(shop.id)}
                    userLat={userLat}
                    userLng={userLng}
                  />
                </Pressable>
                );
              })}
            </ScrollView>
          </View>
        </View>
      </DesktopShell>
    );
  }

  return (
    <View style={styles.root}>
      {/* HEADER (찜과 동일한 TabHeader) */}
      <View style={{ paddingTop: insets.top, backgroundColor: "#fff" }}>
        <TabHeader title="지도" />
      </View>

      {/* MAP 컨테이너 */}
      <View style={styles.mapContainer}>
        {/* MAP */}
        <View style={[styles.mapLayer, { bottom: tabsH }]}>
          <LeafletMap
            ref={mapRef}
            shops={mapShops}
            selectedShopId={selectedShop?.id ?? null}
            onShopSelect={handleShopPin}
          />
        </View>

        {/* TOP OVERLAY */}
        <View
          style={[styles.topOverlay, { top: vs(8) }]}
          pointerEvents="box-none"
        >
        <View style={styles.searchBar} pointerEvents="auto">
          <PngIcon name="search-gray" size={16} color="#AAA" />
          <TextInput
            style={styles.searchInput}
            placeholder="어떤 내용을 찾으시나요?"
            placeholderTextColor="#AAA"
            value={search}
            onChangeText={setSearch}
            onSubmitEditing={() => fetchShops(selectedCat, search)}
            returnKeyType="search"
          />
          {search.length > 0 && (
            <Pressable
              onPress={() => {
                setSearch("");
                fetchShops(selectedCat, "");
              }}
              hitSlop={8}
            >
              <PngIcon name="x" size={15} color="#AAA" />
            </Pressable>
          )}
        </View>

        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.catRow}
          pointerEvents="auto"
        >
          {CATEGORIES.map((cat) => {
            const active = selectedCat === cat;
            return (
              <Pressable
                key={cat}
                style={[styles.catChip, active && styles.catChipActive]}
                onPress={() =>
                  setSelectedCat((prev) => (prev === cat ? null : cat))
                }
              >
                <Image
                  source={CAT_IMG_ICON[cat] as ImageSourcePropType}
                  style={styles.catChipIcon}
                  resizeMode="contain"
                />
                <Text style={[styles.catChipText, active && styles.catChipTextActive]}>{cat}</Text>
              </Pressable>
            );
          })}
        </ScrollView>
        </View>

        {/* MAP ACTION BUTTONS */}
        <View
          style={[styles.mapActions, { bottom: SHEET_PEEK + tabsH + 14 }]}
          pointerEvents="box-none"
        >
          <Pressable
            style={styles.reSearchBtn}
            onPress={handleReSearch}
            pointerEvents="auto"
          >
            <PngIcon name="map-refresh" size={14} color="#555" />
            <Text style={styles.reSearchText}>이 지역 재검색</Text>
          </Pressable>
          <Pressable
            style={styles.gpsBtn}
            onPress={handleFlyToCurrentLocation}
            pointerEvents="auto"
          >
            <PngIcon name="crosshair" size={20} color="#555" />
          </Pressable>
        </View>

        {/* BOTTOM SHEET */}
        <Animated.View
          style={[styles.sheet, { height: sheetAnim, bottom: tabsH }]}
        >
        {/* Drag handle + region row — combined drag area */}
        <View {...panResponder.panHandlers}>
          <View style={styles.dragHandle}>
            <View style={styles.handleBar} />
          </View>
          <View style={styles.regionRow}>
            <Text style={styles.regionLabel}>{regionLabel}</Text>
            <Text style={styles.regionCount}>
              <Text style={{ color: PRIMARY }}>{sortedListShops.length}</Text>건
            </Text>
          </View>
        </View>

        {/* LIST — peek 모드에서는 panHandlers로 터치를 시트 드래그로 전달 */}
        <View
          style={{ flex: 1 }}
          {...(sheetMode === "peek" ? panResponder.panHandlers : {})}
        >
        <ScrollView
          showsVerticalScrollIndicator={false}
          contentContainerStyle={styles.listContent}
          scrollEnabled={sheetMode === "list"}
        >
          {sortedListShops.map((shop) => {
            const isSelected = selectedShop?.id === shop.id;
            return (
              <Pressable
                key={shop.id}
                style={[styles.listItem, isSelected && styles.listItemSelected]}
                onPress={() => router.push(`/shop/${shop.id}`)}
              >
                <ShopMeta
                  shop={shop}
                  isFavorite={favMap[shop.id]?.isFavorite ?? false}
                  onToggle={() => handleToggleFavorite(shop.id)}
                  userLat={userLat}
                  userLng={userLng}
                />
              </Pressable>
            );
          })}
        </ScrollView>
        </View>
        </Animated.View>
      </View>
    </View>
  );
}

function ShopMeta({ shop, isFavorite, onToggle, userLat, userLng }: {
  shop: Shop; isFavorite: boolean; onToggle: () => void;
  userLat: number | null; userLng: number | null;
}) {
  const allImgs = [getImageUrl(shop.imageUrl), ...(shop.galleryImages ?? []).map(getImageUrl)].filter(Boolean) as string[];
  const mainImg = allImgs[0] ?? null;
  return (
    <View style={styles.metaRow}>
      <View style={styles.metaImg}>
        {mainImg ? (
          <Image source={{ uri: mainImg }} style={styles.metaImgInner} resizeMode="cover" />
        ) : (
          <View style={[styles.metaImgInner, styles.metaImgPlaceholder]}>
            <Feather name="home" size={18} color="#CCC" />
          </View>
        )}
      </View>
      <View style={styles.metaInfo}>
        <Text style={styles.shopName} numberOfLines={1}>{shop.name}</Text>
        <View style={styles.starRow}>
          <PngIcon name="star" size={12} color="#2DB25E" />
          <Text style={styles.starText}>
            {shop.averageRating > 0 ? shop.averageRating.toFixed(1) : "-"}
          </Text>
          {shop.reviewCount > 0 && (
            <Text style={styles.reviewCount}> ({shop.reviewCount})</Text>
          )}
          {shop.region ? (
            <>
              <View style={styles.starDivider} />
              <PngIcon name="map-pin" size={10} color="#BBB" />
              <Text style={styles.distText}>{shop.region}</Text>
            </>
          ) : null}
          {userLat != null && userLng != null && shop.lat != null && shop.lng != null ? (
            <>
              <View style={styles.starDivider} />
              <Text style={styles.userDistText}>
                {formatDistance(haversineKm(userLat, userLng, shop.lat, shop.lng))}
              </Text>
            </>
          ) : null}
        </View>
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
      <Pressable
        style={styles.heartBtn}
        onPress={(e) => { e.stopPropagation?.(); onToggle(); }}
        hitSlop={10}
      >
        <PngIcon name={isFavorite ? "heart" : "heart-outline"} size={20} color={isFavorite ? "#FF3B5C" : "#CCCCCC"} />
      </Pressable>
    </View>
  );
}

const dMap = StyleSheet.create({
  sidebar: {
    width: 380,
    backgroundColor: "#fff",
    borderLeftWidth: 1,
    borderLeftColor: "#E8EAED",
    position: "relative",
    overflow: "hidden",
  },
  sidebarTop: {
    position: "absolute",
    top: 0,
    left: 0,
    right: 0,
    zIndex: 2,
    backgroundColor: "#fff",
  },
  searchBox: {
    flexDirection: "row",
    alignItems: "center",
    margin: 16,
    paddingHorizontal: 14,
    height: 44,
    backgroundColor: "#F5F6F8",
    borderRadius: 12,
    gap: 8,
  },
  searchInput: {
    flex: 1,
    fontSize: 14,
    color: "#1A1A1A",
    outlineStyle: "none" as any,
  },
  catRow: {
    paddingHorizontal: 8,
    paddingBottom: 8,
    gap: 0,
    alignItems: "center",
  },
  catScrollView: {
    height: 54,
    flexShrink: 0,
  },
  listSection: {
    position: "absolute",
    top: 130,
    left: 0,
    right: 0,
    bottom: 0,
  },
  catChip: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#fff",
    borderRadius: 20,
    paddingHorizontal: 12,
    paddingVertical: 7,
    marginHorizontal: 3,
    gap: 6,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.10,
    shadowRadius: 4,
    elevation: 3,
    borderWidth: 1.5,
    borderColor: "#EEEEEE",
  },
  catChipActive: {
    backgroundColor: "#2DB25E",
    borderColor: "#2DB25E",
  },
  catChipIcon: { width: 22, height: 22 },
  catChipText: { fontSize: 13, fontWeight: "600" as const, color: "#333" },
  catChipTextActive: { color: "#fff" },
  regionRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderTopWidth: 1,
    borderTopColor: "#F0F0F0",
    borderBottomWidth: 1,
    borderBottomColor: "#F0F0F0",
  },
  regionLabel: { fontSize: 14, fontWeight: "700", color: "#1A1A1A" },
  regionCount: { fontSize: 13, color: "#555" },
  pinCard: {
    marginHorizontal: 12,
    marginVertical: 8,
    borderRadius: 12,
    backgroundColor: "#F8FFF9",
    borderWidth: 1,
    borderColor: "#C8EDD4",
    overflow: "hidden",
  },
  listItem: {
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: "#F0F0F0",
  },
  listItemSelected: {
    backgroundColor: "#F0FAF4",
    borderLeftWidth: 3,
    borderLeftColor: "#2DB25E",
  },
  mapBtns: {
    position: "absolute",
    bottom: 20,
    left: 0,
    right: 0,
    flexDirection: "row",
    justifyContent: "center",
    alignItems: "center",
    gap: 10,
    zIndex: 20,
  },
  reSearchBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    backgroundColor: "#fff",
    borderRadius: 20,
    paddingHorizontal: 14,
    paddingVertical: 9,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.12,
    shadowRadius: 4,
    elevation: 3,
  },
  reSearchText: { fontSize: 13, fontWeight: "500", color: "#444" },
  gpsBtn: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: "#fff",
    alignItems: "center",
    justifyContent: "center",
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.12,
    shadowRadius: 4,
    elevation: 3,
  },
});

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: "#fff" },
  mapContainer: { flex: 1 },
  mapLayer: { position: "absolute", top: 0, left: 0, right: 0 },
  mapFallback: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
  },
  mapFallbackText: { color: "#AAA", marginTop: vs(8), fontSize: ms(14) },

  topOverlay: {
    position: "absolute",
    left: 0,
    right: 0,
    paddingHorizontal: hs(12),
    gap: vs(8),
    zIndex: 20,
  },
  searchBar: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#fff",
    borderRadius: hs(12),
    paddingHorizontal: hs(14),
    height: vs(44),
    gap: hs(8),
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.12,
    shadowRadius: 6,
    elevation: 4,
  },
  searchInput: {
    flex: 1,
    fontSize: ms(14),
    color: "#1A1A1A",
    outlineStyle: "none" as any,
  },

  catRow: { paddingHorizontal: hs(4), gap: 0, paddingVertical: vs(2) },
  catChip: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#fff",
    borderRadius: hs(20),
    paddingHorizontal: hs(12),
    paddingVertical: vs(7),
    marginHorizontal: hs(3),
    gap: hs(6),
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.10,
    shadowRadius: 4,
    elevation: 3,
    borderWidth: 1.5,
    borderColor: "#EEEEEE",
  },
  catChipActive: {
    backgroundColor: PRIMARY,
    borderColor: PRIMARY,
  },
  catChipIcon: { width: hs(22), height: hs(22) },
  catChipText: { fontSize: ms(13), fontWeight: "600", color: "#333" },
  catChipTextActive: { color: "#fff" },

  mapActions: {
    position: "absolute",
    left: 0,
    right: 0,
    flexDirection: "row",
    justifyContent: "center",
    alignItems: "center",
    gap: hs(10),
    zIndex: 20,
  },
  reSearchBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: hs(6),
    backgroundColor: "#fff",
    borderRadius: hs(20),
    paddingHorizontal: hs(14),
    paddingVertical: vs(9),
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.12,
    shadowRadius: 4,
    elevation: 3,
  },
  reSearchText: { fontSize: ms(13), fontWeight: "500", color: "#444" },
  gpsBtn: {
    width: hs(40),
    height: hs(40),
    borderRadius: hs(20),
    backgroundColor: "#fff",
    alignItems: "center",
    justifyContent: "center",
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.12,
    shadowRadius: 4,
    elevation: 3,
  },

  sheet: {
    position: "absolute",
    left: 0,
    right: 0,
    backgroundColor: "#fff",
    borderTopLeftRadius: hs(18),
    borderTopRightRadius: hs(18),
    shadowColor: "#000",
    shadowOffset: { width: 0, height: -3 },
    shadowOpacity: 0.1,
    shadowRadius: 8,
    elevation: 12,
    zIndex: 30,
    overflow: "hidden",
  },
  dragHandle: {
    alignItems: "center",
    paddingVertical: vs(10),
    cursor: "grab" as any,
  },
  handleBar: {
    width: hs(36),
    height: vs(4),
    borderRadius: hs(2),
    backgroundColor: "#D0D2D6",
  },

  regionRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    paddingHorizontal: hs(20),
    paddingBottom: vs(10),
  },
  regionLabel: { fontSize: ms(15), fontWeight: "700", color: "#1A1A1A" },
  regionCount: { fontSize: ms(14), color: "#555" },

  pinCard: {
    marginHorizontal: hs(16),
    borderRadius: hs(12),
    backgroundColor: "#fff",
    overflow: "hidden",
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: "#EBEBEB",
  },

  listContent: { paddingHorizontal: 0, paddingBottom: vs(16) },
  listItem: {
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: "#F0F0F0",
  },
  listItemSelected: {
    backgroundColor: "#F0FAF4",
    borderLeftWidth: 3,
    borderLeftColor: "#2DB25E",
  },

  metaRow: {
    flexDirection: "row",
    gap: hs(12),
    paddingHorizontal: hs(14),
    paddingVertical: vs(12),
    alignItems: "center",
  },
  metaImg: {
    width: hs(72),
    height: hs(72),
    borderRadius: hs(10),
    overflow: "hidden",
    backgroundColor: "#E8EAED",
    flexShrink: 0,
  },
  metaImgInner: { width: "100%", height: "100%" },
  metaImgPlaceholder: { alignItems: "center", justifyContent: "center" },
  metaInfo: { flex: 1, gap: vs(4) },
  shopName: { fontSize: ms(14), fontWeight: "700", color: "#1A1A1A" },
  distText: { fontSize: ms(12), color: "#AAA" },
  userDistText: { fontSize: ms(12), color: "#2DB25E", fontWeight: "600" },
  starRow: { flexDirection: "row", alignItems: "center", gap: hs(3) },
  starDivider: { width: 1, height: vs(10), backgroundColor: "#DDD", marginHorizontal: hs(2) },
  starText: { fontSize: ms(12), fontWeight: "600", color: "#333" },
  reviewCount: { fontSize: ms(12), color: "#AAA" },
  heartBtn: { width: hs(36), height: hs(36), alignItems: "center", justifyContent: "center", flexShrink: 0 },
  tagRow: { flexDirection: "row", flexWrap: "wrap", gap: hs(5) },
  tag: {
    backgroundColor: "#EEF9F3",
    borderRadius: hs(10),
    paddingHorizontal: hs(8),
    paddingVertical: vs(3),
  },
  tagTxt: { fontSize: ms(11), color: "#555" },
});
