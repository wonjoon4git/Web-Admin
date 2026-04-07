import React, { useEffect, useState, useCallback, useMemo, useRef } from "react";
import {
  View,
  Text,
  ScrollView,
  StyleSheet,
  Pressable,
  ActivityIndicator,
  Modal,
  Animated,
  Image,
  Platform,
  DimensionValue,
} from "react-native";
import { ms, hs, vs } from "@/lib/scale";
import { router, useLocalSearchParams, useFocusEffect } from "expo-router";
import { Feather } from "@expo/vector-icons";
import { PngIcon } from "@/components/PngIcon";
import { AppHeader } from "@/components/AppHeader";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { apiFetch } from "@/lib/api";
import { useCart } from "@/contexts/CartContext";
import { useAuth } from "@/contexts/AuthContext";
import { haversineKm, formatDistance } from "@/lib/distance";
import { CATEGORY_FILTER_OPTIONS } from "@/lib/constants";
import Colors from "@/constants/colors";
import ShopExpertsSheet from "@/components/ShopExpertsSheet";
import { getOrigin } from "@/lib/api";
import { useResponsive, CONTENT_MAX_WIDTH } from "@/lib/responsive";
import { DesktopShell } from "@/components/desktop/DesktopShell";

const C = Colors.light;
const PRIMARY = "#2DB25E";
const BASE_URL = getOrigin();
const ICON_BACK = require("../../assets/images/icon-chevron-left.png");
function getImageUrl(path: string | null | undefined): string | null {
  if (!path) return null;
  if (path.startsWith("http")) return path;
  return `${BASE_URL}/api/app/storage${path}`;
}

const ALL_CATEGORIES = [
  { id: "bags", label: "가방" },
  { id: "watches", label: "시계" },
  { id: "shoes", label: "신발" },
  { id: "clothing", label: "의류" },
  { id: "glasses", label: "안경" },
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
type DeliveryType = "방문" | "배달";

interface Shop {
  id: number;
  name: string;
  description: string | null;
  address: string | null;
  lat: number | null;
  lng: number | null;
  averageRating: number;
  reviewCount: number;
  favoriteCount: number;
  serviceTags: string[];
  imageUrl: string | null;
  galleryImages: string[];
}

function CheckRow({
  label,
  checked,
  onToggle,
}: {
  label: string;
  checked: boolean;
  onToggle: () => void;
}) {
  return (
    <Pressable style={filterStyles.checkRow} onPress={onToggle}>
      <View style={[filterStyles.checkbox, checked && filterStyles.checkboxOn]}>
        {checked && <Feather name="check" size={11} color="#fff" />}
      </View>
      <Text style={filterStyles.checkLabel} numberOfLines={1}>{label}</Text>
    </Pressable>
  );
}

function FilterModal({
  visible,
  categoryId,
  selectedServices,
  selectedDelivery,
  onApply,
  onClose,
}: {
  visible: boolean;
  categoryId: string;
  selectedServices: string[];
  selectedDelivery: DeliveryType[];
  onApply: (services: string[], delivery: DeliveryType[]) => void;
  onClose: () => void;
}) {
  const insets = useSafeAreaInsets();
  const slideAnim = useRef(new Animated.Value(600)).current;

  const [localServices, setLocalServices] = useState<string[]>(selectedServices);
  const [localDelivery, setLocalDelivery] = useState<DeliveryType[]>(selectedDelivery);

  const serviceOptions = CATEGORY_FILTER_OPTIONS[categoryId] ?? [];

  useEffect(() => {
    if (visible) {
      setLocalServices(selectedServices);
      setLocalDelivery(selectedDelivery);
      Animated.spring(slideAnim, {
        toValue: 0,
        useNativeDriver: true,
        tension: 80,
        friction: 10,
      }).start();
    } else {
      Animated.timing(slideAnim, {
        toValue: 600,
        duration: 250,
        useNativeDriver: true,
      }).start();
    }
  }, [visible]);

  const toggleService = (svc: string) => {
    setLocalServices((prev) =>
      prev.includes(svc) ? prev.filter((s) => s !== svc) : [...prev, svc]
    );
  };

  const toggleDelivery = (d: DeliveryType) => {
    setLocalDelivery((prev) =>
      prev.includes(d) ? prev.filter((x) => x !== d) : [...prev, d]
    );
  };

  const clearAll = () => {
    setLocalServices([]);
    setLocalDelivery([]);
  };

  const apply = () => {
    onApply(localServices, localDelivery);
    onClose();
  };

  const left = serviceOptions.filter((_, i) => i % 2 === 0);
  const right = serviceOptions.filter((_, i) => i % 2 === 1);

  const isWeb = Platform.OS === "web";

  const filterScrollBody = (scrollStyle?: object) => (
    <ScrollView
      style={scrollStyle}
      showsVerticalScrollIndicator={false}
      contentContainerStyle={filterStyles.content}
    >
      <Text style={filterStyles.headline}>
        필요한 서비스를{" "}
        <Text style={{ color: PRIMARY, fontWeight: "700" }}>모두</Text>{" "}
        선택해주세요
      </Text>

      {serviceOptions.length > 0 && (
        <View style={filterStyles.section}>
          <Text style={filterStyles.sectionTitle}>제공서비스</Text>
          <View style={filterStyles.grid}>
            <View style={filterStyles.col}>
              {left.map((svc) => (
                <CheckRow
                  key={svc}
                  label={svc}
                  checked={localServices.includes(svc)}
                  onToggle={() => toggleService(svc)}
                />
              ))}
            </View>
            <View style={filterStyles.col}>
              {right.map((svc) => (
                <CheckRow
                  key={svc}
                  label={svc}
                  checked={localServices.includes(svc)}
                  onToggle={() => toggleService(svc)}
                />
              ))}
            </View>
          </View>
        </View>
      )}

      <View style={filterStyles.divider} />

      <View style={filterStyles.section}>
        <Text style={filterStyles.sectionTitle}>수령 방식</Text>
        <View style={filterStyles.grid}>
          <View style={filterStyles.col}>
            <CheckRow
              label="방문"
              checked={localDelivery.includes("방문")}
              onToggle={() => toggleDelivery("방문")}
            />
          </View>
          <View style={filterStyles.col}>
            <CheckRow
              label="배달"
              checked={localDelivery.includes("배달")}
              onToggle={() => toggleDelivery("배달")}
            />
          </View>
        </View>
      </View>
    </ScrollView>
  );

  const filterFooter = (
    <View style={filterStyles.footer}>
      <Pressable style={filterStyles.clearBtn} onPress={clearAll}>
        <Text style={filterStyles.clearBtnText}>전체 선택 해제</Text>
      </Pressable>
      <Pressable style={filterStyles.applyBtn} onPress={apply}>
        <Text style={filterStyles.applyBtnText}>적용하기</Text>
      </Pressable>
    </View>
  );

  if (isWeb) {
    return (
      <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
        <Pressable style={filterStyles.overlay} onPress={onClose} />
        <View style={filterDeskStyles.dialog}>
          <View style={filterDeskStyles.header}>
            <Text style={filterDeskStyles.title}>필터</Text>
            <Pressable onPress={onClose} style={filterDeskStyles.closeBtn}>
              <PngIcon name="x" size={20} color="#1A1A1A" />
            </Pressable>
          </View>
          {filterScrollBody({ flex: 1 })}
          {filterFooter}
        </View>
      </Modal>
    );
  }

  return (
    <Modal visible={visible} transparent animationType="none" onRequestClose={onClose}>
      <Pressable style={filterStyles.overlay} onPress={onClose} />

      <Animated.View
        style={[
          filterStyles.sheet,
          { paddingBottom: insets.bottom + 16, transform: [{ translateY: slideAnim }] },
        ]}
      >
        <View style={filterStyles.sheetHeader}>
          <Text style={filterStyles.sheetTitle}>필터</Text>
          <Pressable onPress={onClose} style={filterStyles.closeBtn}>
            <PngIcon name="x" size={22} color="#1A1A1A" />
          </Pressable>
        </View>
        {filterScrollBody()}
        {filterFooter}
      </Animated.View>
    </Modal>
  );
}

function ShopCard({
  shop,
  isFavorite,
  onToggleFavorite,
  onPress,
  userLat,
  userLng,
}: {
  shop: Shop;
  isFavorite: boolean;
  onToggleFavorite: () => void;
  onPress: () => void;
  userLat: number | null;
  userLng: number | null;
}) {
  const allImgs = [getImageUrl(shop.imageUrl), ...(shop.galleryImages ?? []).map(getImageUrl)].filter(Boolean) as string[];
  const mainImg = allImgs[0] ?? null;

  const distText =
    userLat != null && userLng != null && shop.lat != null && shop.lng != null
      ? formatDistance(haversineKm(userLat, userLng, shop.lat, shop.lng))
      : null;

  return (
    <Pressable style={styles.card} onPress={onPress}>
      <View style={styles.cardImg}>
        {mainImg ? (
          <Image source={{ uri: mainImg }} style={styles.cardImgInner} resizeMode="cover" />
        ) : (
          <View style={[styles.cardImgInner, styles.imgPlaceholder]}>
            <Feather name="scissors" size={20} color="#CCC" />
          </View>
        )}
      </View>

      <View style={styles.cardInfo}>
        <View style={styles.nameRow}>
          <Text style={styles.shopName} numberOfLines={1}>{shop.name}</Text>
        </View>
        <View style={styles.ratingRow}>
          <PngIcon name="star" size={12} color={C.primary} />
          <Text style={styles.ratingText}>{(shop.averageRating || 0).toFixed(1)}</Text>
          {shop.reviewCount > 0 && (
            <Text style={styles.reviewCount}> ({shop.reviewCount > 999 ? "999+" : shop.reviewCount})</Text>
          )}
        </View>
        {shop.address ? (
          <View style={styles.distanceRow}>
            <PngIcon name="map-pin" size={11} color="#BBB" />
            <Text style={styles.distanceText} numberOfLines={1}>
              {shop.address.split(" ").slice(0, 3).join(" ")}
            </Text>
            {distText && <Text style={styles.distTxt}> · {distText}</Text>}
          </View>
        ) : null}
        {shop.serviceTags.length > 0 && (
          <View style={styles.tagRow}>
            {shop.serviceTags.slice(0, 3).map((tag, i) => (
              <View key={i} style={styles.tag}>
                <Text style={styles.tagText}>{tag}</Text>
              </View>
            ))}
          </View>
        )}
      </View>

      <Pressable
        style={styles.heartBtn}
        onPress={(e) => { e.stopPropagation?.(); onToggleFavorite(); }}
        hitSlop={10}
      >
        <PngIcon name={isFavorite ? "heart" : "heart-outline"} size={20} color={isFavorite ? "#FF3B5C" : "#CCCCCC"} />
      </Pressable>
    </Pressable>
  );
}

export default function CategoryShopsScreen() {
  const insets = useSafeAreaInsets();
  const { isDesktop } = useResponsive();
  const { categoryId } = useLocalSearchParams<{ categoryId: string }>();
  const { itemCount } = useCart();
  const { token } = useAuth();
  const [primaryAddress, setPrimaryAddress] = useState<string | null>(null);
  const [userLat, setUserLat] = useState<number | null>(null);
  const [userLng, setUserLng] = useState<number | null>(null);

  const fetchPrimaryAddress = useCallback(async () => {
    if (!token) return;
    try {
      const data = await apiFetch<{ addresses: Array<{ address: string; isPrimary: boolean; lat: number | null; lng: number | null }> }>("/my/addresses");
      const primary = data.addresses.find((a) => a.isPrimary) || data.addresses[0];
      setPrimaryAddress(primary?.address ?? null);
      setUserLat(primary?.lat ?? null);
      setUserLng(primary?.lng ?? null);
    } catch {
      setPrimaryAddress(null);
    }
  }, [token]);

  useFocusEffect(useCallback(() => { fetchPrimaryAddress(); }, [fetchPrimaryAddress]));

  const [activeCat, setActiveCat] = useState(categoryId || "bags");
  const [shops, setShops] = useState<Shop[]>([]);
  const [loading, setLoading] = useState(true);
  const [sortKey, setSortKey] = useState<SortKey>("default");
  const [showSort, setShowSort] = useState(false);
  const [showFilter, setShowFilter] = useState(false);
  const [discountOnly, setDiscountOnly] = useState(false);
  const [appliedServices, setAppliedServices] = useState<string[]>([]);
  const [appliedDelivery, setAppliedDelivery] = useState<DeliveryType[]>([]);
  const [selectedShopId, setSelectedShopId] = useState<number | null>(null);
  const [showExpertsSheet, setShowExpertsSheet] = useState(false);

  type FavState = { isFavorite: boolean; favoriteId: number | null; loading: boolean };
  const [favMap, setFavMap] = useState<Record<number, FavState>>({});

  const loadFavMap = useCallback(async () => {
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

  useFocusEffect(useCallback(() => { loadFavMap(); }, [loadFavMap]));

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

  const fetchShops = useCallback(async (cat: string, services: string[]) => {
    setLoading(true);
    try {
      const params = new URLSearchParams();
      params.set("category", CAT_LABEL[cat] || cat);
      params.set("limit", "30");
      for (const svc of services) params.append("services", svc);
      const data = await apiFetch<{ shops: Shop[] }>(`/shops?${params.toString()}`);
      setShops(data.shops || []);
    } catch {
      setShops([]);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchShops(activeCat, appliedServices);
  }, [activeCat, appliedServices, fetchShops]);

  const handleApplyFilter = (services: string[], delivery: DeliveryType[]) => {
    setAppliedServices(services);
    setAppliedDelivery(delivery);
  };

  const activeFilterCount = appliedServices.length + appliedDelivery.length;

  const sortedShops = useMemo(() => {
    const list = [...shops];
    switch (sortKey) {
      case "rating":  return list.sort((a, b) => (b.averageRating ?? 0) - (a.averageRating ?? 0));
      case "reviews": return list.sort((a, b) => b.reviewCount - a.reviewCount);
      default:        return list;
    }
  }, [shops, sortKey]);

  const centeredStyle = isDesktop
    ? { flex: 1, alignSelf: "center" as const, width: "100%" as DimensionValue, maxWidth: CONTENT_MAX_WIDTH }
    : { flex: 1 };

  /* ─── DESKTOP: sidebar + 3-column grid ─── */
  if (isDesktop) {
    return (
      <DesktopShell noPad scrollable={false}>
        <View style={deskCatStyles.wrapper}>
          {/* LEFT SIDEBAR */}
          <View style={deskCatStyles.sidebar}>
            <Text style={deskCatStyles.sidebarHeading}>카테고리</Text>
            {ALL_CATEGORIES.map((cat) => (
              <Pressable
                key={cat.id}
                style={[deskCatStyles.catItem, activeCat === cat.id && deskCatStyles.catItemActive]}
                onPress={() => { setActiveCat(cat.id); setAppliedServices([]); setAppliedDelivery([]); }}
              >
                <Text style={[deskCatStyles.catItemText, activeCat === cat.id && deskCatStyles.catItemTextActive]}>
                  {cat.label}
                </Text>
              </Pressable>
            ))}
            <View style={deskCatStyles.sidebarDivider} />
            <Text style={deskCatStyles.sidebarHeading}>필터</Text>
            <Pressable
              style={deskCatStyles.discountToggle}
              onPress={() => setDiscountOnly(!discountOnly)}
            >
              <View style={[deskCatStyles.checkbox, discountOnly && deskCatStyles.checkboxActive]}>
                {discountOnly && <Feather name="check" size={10} color="#fff" />}
              </View>
              <View style={{ flexDirection: "row", alignItems: "center", gap: 3 }}>
                <PngIcon name="zap" size={13} color={PRIMARY} />
                <Text style={deskCatStyles.discountLabel}>즉시할인</Text>
              </View>
            </Pressable>
            <Pressable
              style={[deskCatStyles.filterBtn, activeFilterCount > 0 && deskCatStyles.filterBtnActive]}
              onPress={() => setShowFilter(true)}
            >
              <Text style={[deskCatStyles.filterBtnText, activeFilterCount > 0 && { color: "#fff" }]}>
                서비스 필터{activeFilterCount > 0 ? ` (${activeFilterCount})` : ""}
              </Text>
              <PngIcon name="filter" size={14} color={activeFilterCount > 0 ? "#fff" : "#555"} />
            </Pressable>
            {appliedServices.map((svc) => (
              <Pressable
                key={svc}
                style={deskCatStyles.activeChip}
                onPress={() => setAppliedServices((prev) => prev.filter((s) => s !== svc))}
              >
                <Text style={deskCatStyles.activeChipText}>{svc}</Text>
                <PngIcon name="x" size={12} color={PRIMARY} />
              </Pressable>
            ))}
          </View>

          {/* RIGHT CONTENT */}
          <View style={deskCatStyles.content}>
            <View style={deskCatStyles.sortBar}>
              <Text style={deskCatStyles.resultCount}>{sortedShops.length}개 업장</Text>
              <Pressable style={deskCatStyles.sortBtn} onPress={() => setShowSort(!showSort)}>
                <Text style={deskCatStyles.sortBtnText}>
                  {SORT_OPTIONS.find((o) => o.key === sortKey)?.label ?? "기본순"}
                </Text>
                <PngIcon name="chevron-down" size={13} color="#555" />
              </Pressable>
            </View>
            {showSort && (
              <View style={deskCatStyles.sortMenu}>
                {SORT_OPTIONS.map((opt) => (
                  <Pressable
                    key={opt.key}
                    style={deskCatStyles.sortMenuItem}
                    onPress={() => { setSortKey(opt.key); setShowSort(false); }}
                  >
                    <Text style={[deskCatStyles.sortMenuText, sortKey === opt.key && deskCatStyles.sortMenuTextActive]}>
                      {opt.label}
                    </Text>
                    {sortKey === opt.key && <Feather name="check" size={14} color={C.primary} />}
                  </Pressable>
                ))}
              </View>
            )}
            <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={deskCatStyles.grid}>
              {loading ? (
                <ActivityIndicator color={C.primary} style={{ marginTop: 60 }} />
              ) : sortedShops.length === 0 ? (
                <View style={styles.empty}>
                  <PngIcon name="search-gray" size={44} color="#CCC" />
                  <Text style={styles.emptyText}>
                    {CAT_LABEL[activeCat] ?? activeCat} 카테고리에 등록된 업장이 없습니다
                  </Text>
                  {appliedServices.length > 0 && (
                    <Pressable
                      style={styles.resetBtn}
                      onPress={() => { setAppliedServices([]); setAppliedDelivery([]); }}
                    >
                      <Text style={styles.resetBtnText}>필터 초기화</Text>
                    </Pressable>
                  )}
                </View>
              ) : (
                sortedShops.map((shop) => (
                  <View key={shop.id} style={deskCatStyles.gridItem}>
                    <ShopCard
                      shop={shop}
                      isFavorite={favMap[shop.id]?.isFavorite ?? false}
                      onToggleFavorite={() => handleToggleFavorite(shop.id)}
                      onPress={() => { setSelectedShopId(shop.id); setShowExpertsSheet(true); }}
                      userLat={userLat}
                      userLng={userLng}
                    />
                  </View>
                ))
              )}
              <View style={{ height: 40 }} />
            </ScrollView>
          </View>
        </View>

        <FilterModal
          visible={showFilter}
          categoryId={activeCat}
          selectedServices={appliedServices}
          selectedDelivery={appliedDelivery}
          onApply={handleApplyFilter}
          onClose={() => setShowFilter(false)}
        />
        <ShopExpertsSheet
          visible={showExpertsSheet}
          shopId={selectedShopId}
          onClose={() => setShowExpertsSheet(false)}
          onSelectExpert={(expertId) => router.push(`/expert/${expertId}`)}
        />
      </DesktopShell>
    );
  }

  return (
    <View style={[styles.container, { paddingTop: isDesktop ? 0 : insets.top }]}>
      <View style={centeredStyle}>
      {!isDesktop && (
      <View style={styles.header}>
        <View style={styles.headerLeft}>
          <Pressable onPress={() => router.back()} hitSlop={12}>
            <Image source={ICON_BACK} style={[{ width: 10, height: 18 }, { tintColor: "#222" }]} resizeMode="contain" />
          </Pressable>
          <Text style={styles.headerTitle}>수선/수리</Text>
        </View>
        <View style={styles.headerIcons}>
          <Pressable hitSlop={8}>
            <PngIcon name="bell" size={20} color="#1A1A1A" />
          </Pressable>
          <Pressable hitSlop={8} onPress={() => router.push("/cart")} style={styles.iconBtn}>
            <PngIcon name="cart" size={20} color="#1A1A1A" />
            {itemCount > 0 && (
              <View style={styles.badge}>
                <Text style={styles.badgeText}>{itemCount}</Text>
              </View>
            )}
          </Pressable>
        </View>
      </View>
      )}

      <Pressable style={styles.locationBar} onPress={() => router.push("/my/addresses")}>
        <PngIcon name="map-pin" size={13} color="#2DB25E" />
        <Text style={styles.locationText} numberOfLines={1}>
          {primaryAddress ?? "주소를 설정해주세요"}
        </Text>
        <PngIcon name="chevron-down" size={14} color="#1A1A1A" />
      </Pressable>

      <View style={styles.catTabsWrapper}>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.catTabs}>
          {ALL_CATEGORIES.map((cat) => (
            <Pressable
              key={cat.id}
              style={styles.catTabItem}
              onPress={() => { setActiveCat(cat.id); setAppliedServices([]); setAppliedDelivery([]); }}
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
          <View style={{ flexDirection: "row", alignItems: "center", gap: 3 }}>
            <PngIcon name="zap" size={13} color={PRIMARY} />
            <Text style={styles.discountLabel}>즉시할인</Text>
          </View>
        </Pressable>

        <View style={styles.filterRight}>
          <Pressable
            style={[styles.filterBtn, activeFilterCount > 0 && styles.filterBtnActive]}
            onPress={() => setShowFilter(true)}
          >
            <Text style={[styles.filterBtnText, activeFilterCount > 0 && { color: "#fff" }]}>
              필터{activeFilterCount > 0 ? ` ${activeFilterCount}` : ""}
            </Text>
            <PngIcon name="filter" size={14} color={activeFilterCount > 0 ? "#fff" : "#555"} />
          </Pressable>
          <Pressable style={styles.sortBtn} onPress={() => setShowSort(!showSort)}>
            <Text style={styles.sortBtnText}>
              {SORT_OPTIONS.find((o) => o.key === sortKey)?.label ?? "기본순"}
            </Text>
            <PngIcon name="chevron-down" size={13} color="#555" />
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

      {appliedServices.length > 0 && (
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.activeFilters}
        >
          {appliedServices.map((svc) => (
            <Pressable
              key={svc}
              style={styles.activeFilterChip}
              onPress={() => setAppliedServices((prev) => prev.filter((s) => s !== svc))}
            >
              <Text style={styles.activeFilterText}>{svc}</Text>
              <PngIcon name="x" size={12} color={C.primary} />
            </Pressable>
          ))}
        </ScrollView>
      )}

      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={isDesktop ? deskCatStyles.grid : styles.list}
        onScrollBeginDrag={() => setShowSort(false)}
      >
        {loading ? (
          <ActivityIndicator color={C.primary} style={{ marginTop: 60 }} />
        ) : sortedShops.length === 0 ? (
          <View style={styles.empty}>
            <PngIcon name="search-gray" size={44} color="#CCC" />
            <Text style={styles.emptyText}>
              {CAT_LABEL[activeCat] ?? activeCat} 카테고리에 등록된 업장이 없습니다
            </Text>
            {appliedServices.length > 0 && (
              <Pressable
                style={styles.resetBtn}
                onPress={() => { setAppliedServices([]); setAppliedDelivery([]); }}
              >
                <Text style={styles.resetBtnText}>필터 초기화</Text>
              </Pressable>
            )}
          </View>
        ) : (
          sortedShops.map((shop) => (
            isDesktop ? (
              <View key={shop.id} style={deskCatStyles.gridItem}>
                <ShopCard
                  shop={shop}
                  isFavorite={favMap[shop.id]?.isFavorite ?? false}
                  onToggleFavorite={() => handleToggleFavorite(shop.id)}
                  onPress={() => { setSelectedShopId(shop.id); setShowExpertsSheet(true); }}
                  userLat={userLat}
                  userLng={userLng}
                />
              </View>
            ) : (
              <ShopCard
                key={shop.id}
                shop={shop}
                isFavorite={favMap[shop.id]?.isFavorite ?? false}
                onToggleFavorite={() => handleToggleFavorite(shop.id)}
                onPress={() => {
                  setSelectedShopId(shop.id);
                  setShowExpertsSheet(true);
                }}
                userLat={userLat}
                userLng={userLng}
              />
            )
          ))
        )}
        <View style={{ height: 40 }} />
      </ScrollView>

      <FilterModal
        visible={showFilter}
        categoryId={activeCat}
        selectedServices={appliedServices}
        selectedDelivery={appliedDelivery}
        onApply={handleApplyFilter}
        onClose={() => setShowFilter(false)}
      />

      <ShopExpertsSheet
        visible={showExpertsSheet}
        shopId={selectedShopId}
        onClose={() => setShowExpertsSheet(false)}
        onSelectExpert={(expertId) => router.push(`/expert/${expertId}`)}
      />
      </View>
    </View>
  );
}

const filterStyles = StyleSheet.create({
  overlay: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: "rgba(0,0,0,0.4)",
  },
  sheet: {
    position: "absolute",
    bottom: 0,
    left: 0,
    right: 0,
    backgroundColor: "#fff",
    borderTopLeftRadius: hs(20),
    borderTopRightRadius: hs(20),
    maxHeight: "85%",
  },
  sheetHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    paddingVertical: vs(16),
    paddingHorizontal: hs(20),
    borderBottomWidth: 1,
    borderBottomColor: "#F2F3F5",
    position: "relative",
  },
  sheetTitle: { fontSize: ms(16), fontWeight: "700", color: "#1A1A1A" },
  closeBtn: { position: "absolute", right: hs(16), padding: hs(6) },
  content: { paddingHorizontal: hs(20), paddingTop: vs(20), paddingBottom: vs(16) },
  headline: {
    fontSize: ms(18),
    fontWeight: "600",
    color: "#1A1A1A",
    marginBottom: vs(20),
    lineHeight: ms(26),
  },
  section: { marginBottom: vs(8) },
  sectionTitle: {
    fontSize: ms(13),
    fontWeight: "600",
    color: "#888",
    marginBottom: vs(12),
    textTransform: "uppercase",
    letterSpacing: 0.3,
  },
  grid: { flexDirection: "row", gap: 0 },
  col: { flex: 1, gap: 0 },
  checkRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: hs(10),
    paddingVertical: vs(11),
  },
  checkbox: {
    width: hs(20),
    height: hs(20),
    borderRadius: hs(4),
    borderWidth: 1.5,
    borderColor: "#D0D0D0",
    backgroundColor: "#fff",
    alignItems: "center",
    justifyContent: "center",
    flexShrink: 0,
  },
  checkboxOn: { backgroundColor: PRIMARY, borderColor: PRIMARY },
  checkLabel: { fontSize: ms(14), color: "#1A1A1A", flex: 1 },
  divider: {
    height: 1,
    backgroundColor: "#F2F3F5",
    marginVertical: vs(16),
  },
  footer: {
    flexDirection: "row",
    gap: hs(10),
    paddingHorizontal: hs(20),
    paddingTop: vs(12),
    borderTopWidth: 1,
    borderTopColor: "#F2F3F5",
  },
  clearBtn: {
    flex: 1,
    height: vs(52),
    borderRadius: hs(12),
    borderWidth: 1.5,
    borderColor: "#D0D0D0",
    alignItems: "center",
    justifyContent: "center",
  },
  clearBtnText: { fontSize: ms(15), fontWeight: "600", color: "#555" },
  applyBtn: {
    flex: 1,
    height: vs(52),
    borderRadius: hs(12),
    backgroundColor: PRIMARY,
    alignItems: "center",
    justifyContent: "center",
  },
  applyBtnText: { fontSize: ms(15), fontWeight: "700", color: "#fff" },
});

const filterDeskStyles = StyleSheet.create({
  dialog: {
    position: "absolute",
    top: "50%" as any,
    left: "50%" as any,
    transform: [{ translateX: "-50%" as any }, { translateY: "-50%" as any }],
    width: 480,
    height: "80%" as any,
    backgroundColor: "#fff",
    borderRadius: 20,
    overflow: "hidden",
    flexDirection: "column",
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.18,
    shadowRadius: 24,
    elevation: 16,
  },
  header: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 24,
    paddingVertical: 18,
    borderBottomWidth: 1,
    borderBottomColor: "#F2F3F5",
    position: "relative",
  },
  title: { fontSize: 17, fontWeight: "700", color: "#1A1A1A" },
  closeBtn: {
    position: "absolute",
    right: 16,
    padding: 6,
    borderRadius: 8,
    backgroundColor: "#F5F5F5",
  },
});

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: "#fff" },
  header: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: hs(20),
    height: vs(52),
    backgroundColor: "#fff",
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: "#E0E0E0",
  },
  headerLeft: { flexDirection: "row", alignItems: "center", gap: hs(10) },
  headerTitle: { fontSize: ms(17), fontWeight: "700", color: "#1A1A1A" },
  headerIcons: { flexDirection: "row", gap: hs(18), alignItems: "center" },
  iconBtn: { position: "relative" },
  badge: {
    position: "absolute",
    top: -vs(4),
    right: -hs(4),
    backgroundColor: "#FF3B30",
    borderRadius: hs(8),
    minWidth: hs(16),
    height: vs(16),
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: hs(3),
  },
  badgeText: { color: "#fff", fontSize: ms(9), fontWeight: "700" },
  locationBar: {
    flexDirection: "row",
    alignItems: "center",
    gap: hs(4),
    paddingHorizontal: hs(16),
    paddingTop: vs(14),
    paddingBottom: vs(10),
  },
  locationText: { fontSize: ms(13), fontWeight: "600", color: "#1A1A1A", flex: 1 },
  catTabsWrapper: { borderBottomWidth: 1, borderBottomColor: "#EFEFEF" },
  catTabs: { paddingHorizontal: hs(16) },
  catTabItem: {
    paddingHorizontal: hs(12),
    paddingVertical: vs(10),
    position: "relative",
    alignItems: "center",
  },
  catTabText: { fontSize: ms(14), fontWeight: "500", color: "#999" },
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
    paddingHorizontal: hs(16),
    paddingVertical: vs(10),
    borderBottomWidth: 1,
    borderBottomColor: "#F2F3F5",
  },
  discountToggle: { flexDirection: "row", alignItems: "center", gap: hs(6) },
  checkbox: {
    width: hs(18),
    height: hs(18),
    borderRadius: hs(4),
    borderWidth: 1.5,
    borderColor: "#CCC",
    alignItems: "center",
    justifyContent: "center",
  },
  checkboxActive: { backgroundColor: C.primary, borderColor: C.primary },
  discountLabel: { fontSize: ms(13), fontWeight: "500", color: "#333" },
  filterRight: { flexDirection: "row", alignItems: "center", gap: hs(8) },
  filterBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: hs(4),
    paddingHorizontal: hs(10),
    paddingVertical: vs(6),
    borderRadius: hs(6),
    borderWidth: 1,
    borderColor: "#E0E0E0",
  },
  filterBtnActive: {
    backgroundColor: C.primary,
    borderColor: C.primary,
  },
  filterBtnText: { fontSize: ms(12), color: "#555" },
  sortBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: hs(4),
    paddingHorizontal: hs(10),
    paddingVertical: vs(6),
    borderRadius: hs(6),
    borderWidth: 1,
    borderColor: "#E0E0E0",
  },
  sortBtnText: { fontSize: ms(12), color: "#555" },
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
    paddingHorizontal: hs(20),
    paddingVertical: vs(12),
  },
  sortMenuText: { fontSize: ms(14), color: "#555" },
  sortMenuTextActive: { color: C.primary, fontWeight: "600" },
  activeFilters: {
    paddingHorizontal: hs(16),
    paddingVertical: vs(8),
    gap: hs(8),
  },
  activeFilterChip: {
    flexDirection: "row",
    alignItems: "center",
    gap: hs(5),
    paddingHorizontal: hs(12),
    paddingVertical: vs(6),
    borderRadius: hs(20),
    backgroundColor: "#EAF6EE",
    borderWidth: 1,
    borderColor: "#C3E8D0",
  },
  activeFilterText: { fontSize: ms(12), color: C.primary, fontWeight: "600" },
  list: { paddingTop: vs(4) },
  card: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: hs(16),
    paddingVertical: vs(12),
    gap: hs(12),
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: "#F0F0F0",
  },
  cardImg: {
    width: hs(80),
    height: hs(80),
    borderRadius: hs(10),
    overflow: "hidden",
    backgroundColor: "#EBEBEB",
    flexShrink: 0,
  },
  cardImgInner: { width: "100%", height: "100%" },
  imgPlaceholder: { alignItems: "center", justifyContent: "center" },
  cardInfo: { flex: 1, gap: vs(4) },
  nameRow: { flexDirection: "row", alignItems: "center" },
  shopName: { fontSize: ms(14), fontWeight: "700", color: "#1A1A1A", flex: 1 },
  ratingRow: { flexDirection: "row", alignItems: "center", gap: hs(3) },
  ratingText: { fontSize: ms(12), fontWeight: "600", color: "#333" },
  reviewCount: { fontSize: ms(12), color: "#AAA" },
  distanceRow: { flexDirection: "row", alignItems: "center", gap: hs(3), flexShrink: 1 },
  distanceText: { fontSize: ms(12), color: "#AAA", flexShrink: 1 },
  distTxt: { fontSize: ms(12), color: "#2DB25E", fontWeight: "600", flexShrink: 0 },
  tagRow: { flexDirection: "row", gap: hs(5), flexWrap: "wrap" },
  tag: { paddingHorizontal: hs(8), paddingVertical: vs(3), borderRadius: hs(10), backgroundColor: "#EAF6EE" },
  tagText: { fontSize: ms(11), color: C.primary, fontWeight: "500" },
  heartBtn: { width: hs(36), height: hs(36), alignItems: "center", justifyContent: "center", flexShrink: 0 },
  empty: { alignItems: "center", paddingTop: vs(80), gap: vs(12) },
  emptyText: { fontSize: ms(14), color: "#AAA", textAlign: "center" },
  resetBtn: {
    marginTop: vs(4),
    paddingHorizontal: hs(20),
    paddingVertical: vs(10),
    borderRadius: hs(20),
    backgroundColor: C.primary,
  },
  resetBtnText: { color: "#fff", fontSize: ms(13), fontWeight: "600" },

});

/* ─── Desktop sidebar + grid styles ─── */
const deskCatStyles = StyleSheet.create({
  wrapper: {
    flex: 1, flexDirection: "row",
    alignSelf: "center" as const, width: "100%", maxWidth: CONTENT_MAX_WIDTH,
  },
  sidebar: {
    width: 220,
    paddingHorizontal: 16,
    paddingTop: 20,
    paddingBottom: 20,
    borderRightWidth: 1,
    borderRightColor: "#F0F0F0",
  },
  sidebarHeading: {
    fontSize: 11, fontWeight: "700" as const, color: "#999",
    letterSpacing: 0.8, textTransform: "uppercase" as const,
    marginBottom: 10, marginTop: 4,
  },
  catItem: {
    paddingVertical: 9, paddingHorizontal: 12, borderRadius: 8, marginBottom: 2,
  },
  catItemActive: { backgroundColor: "#EAF6EE" },
  catItemText: { fontSize: 14, color: "#555" },
  catItemTextActive: { color: PRIMARY, fontWeight: "700" as const },
  sidebarDivider: { height: 1, backgroundColor: "#F2F3F5", marginVertical: 16 },
  discountToggle: {
    flexDirection: "row" as const, alignItems: "center" as const,
    gap: 8, paddingVertical: 8, paddingHorizontal: 4,
  },
  checkbox: {
    width: 16, height: 16, borderRadius: 4,
    borderWidth: 1.5, borderColor: "#CCC",
    alignItems: "center" as const, justifyContent: "center" as const,
  },
  checkboxActive: { backgroundColor: PRIMARY, borderColor: PRIMARY },
  discountLabel: { fontSize: 13, color: "#444", fontWeight: "500" as const },
  filterBtn: {
    flexDirection: "row" as const, alignItems: "center" as const,
    justifyContent: "space-between" as const, gap: 6,
    paddingVertical: 8, paddingHorizontal: 12,
    borderRadius: 8, borderWidth: 1, borderColor: "#E0E0E0",
    marginTop: 8, marginBottom: 12,
  },
  filterBtnActive: { backgroundColor: PRIMARY, borderColor: PRIMARY },
  filterBtnText: { fontSize: 13, color: "#555" },
  activeChip: {
    flexDirection: "row" as const, alignItems: "center" as const,
    gap: 4, paddingHorizontal: 10, paddingVertical: 5,
    borderRadius: 20, backgroundColor: "#EAF6EE", marginBottom: 6,
  },
  activeChipText: { fontSize: 12, color: PRIMARY, fontWeight: "500" as const },
  content: { flex: 1, paddingLeft: 24, paddingTop: 16, position: "relative" as const },
  sortBar: {
    flexDirection: "row" as const, alignItems: "center" as const,
    justifyContent: "space-between" as const,
    paddingRight: 16, marginBottom: 12,
  },
  resultCount: { fontSize: 13, color: "#888" },
  sortBtn: {
    flexDirection: "row" as const, alignItems: "center" as const, gap: 4,
    paddingVertical: 6, paddingHorizontal: 12,
    borderRadius: 8, borderWidth: 1, borderColor: "#E0E0E0",
  },
  sortBtnText: { fontSize: 13, color: "#555" },
  sortMenu: {
    position: "absolute" as const, top: 44, right: 16, zIndex: 20,
    backgroundColor: "#fff", borderRadius: 10,
    shadowColor: "#000", shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.1, shadowRadius: 12, elevation: 8,
    padding: 4, minWidth: 140,
  },
  sortMenuItem: {
    paddingVertical: 10, paddingHorizontal: 14,
    flexDirection: "row" as const, alignItems: "center" as const,
    justifyContent: "space-between" as const,
  },
  sortMenuText: { fontSize: 14, color: "#333" },
  sortMenuTextActive: { color: PRIMARY, fontWeight: "700" as const },
  grid: {
    flexDirection: "row" as const, flexWrap: "wrap" as const, paddingBottom: 40,
  },
  gridItem: { width: "33.33%" as DimensionValue, padding: 8 },
});
