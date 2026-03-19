import React, { useEffect, useState, useCallback, useMemo, useRef } from "react";
import {
  View,
  Text,
  ScrollView,
  Image,
  StyleSheet,
  Pressable,
  ActivityIndicator,
  Modal,
  Animated,
} from "react-native";
import { router, useLocalSearchParams, useFocusEffect } from "expo-router";
import { Feather } from "@expo/vector-icons";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { apiFetch } from "@/lib/api";
import { useCart } from "@/contexts/CartContext";
import { useAuth } from "@/contexts/AuthContext";
import { CATEGORY_FILTER_OPTIONS } from "@/lib/constants";
import ShopExpertsSheet from "@/components/ShopExpertsSheet";

const ICONS = {
  back: require("@/assets/images/ic-back.png"),
  coupon: require("@/assets/images/ic-coupon.png"),
  lightning: require("@/assets/images/ic-lightning.png"),
  filter: require("@/assets/images/ic-filter.png"),
  chevronDown: require("@/assets/images/ic-chevron-down.png"),
  star: require("@/assets/images/ic-star.png"),
  locationPin: require("@/assets/images/ic-location-pin.png"),
};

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
type DeliveryType = "방문" | "배달";

interface Shop {
  id: number;
  name: string;
  description: string | null;
  address: string | null;
  averageRating: number;
  reviewCount: number;
  serviceTags: string[];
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
            <Feather name="x" size={22} color="#1A1A1A" />
          </Pressable>
        </View>

        <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={filterStyles.content}>
          <Text style={filterStyles.headline}>
            필요한 서비스를{" "}
            <Text style={{ color: "#2DB25E", fontWeight: "700" }}>모두</Text>{" "}
            선택해주세요
          </Text>

          {serviceOptions.length > 0 && (
            <View style={filterStyles.section}>
              <Text style={filterStyles.sectionTitle}>제공서비스</Text>
              <View style={filterStyles.grid}>
                <View style={filterStyles.col}>
                  {left.map((svc) => (
                    <CheckRow key={svc} label={svc} checked={localServices.includes(svc)} onToggle={() => toggleService(svc)} />
                  ))}
                </View>
                <View style={filterStyles.col}>
                  {right.map((svc) => (
                    <CheckRow key={svc} label={svc} checked={localServices.includes(svc)} onToggle={() => toggleService(svc)} />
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
                <CheckRow label="방문" checked={localDelivery.includes("방문")} onToggle={() => toggleDelivery("방문")} />
              </View>
              <View style={filterStyles.col}>
                <CheckRow label="배달" checked={localDelivery.includes("배달")} onToggle={() => toggleDelivery("배달")} />
              </View>
            </View>
          </View>
        </ScrollView>

        <View style={filterStyles.footer}>
          <Pressable style={filterStyles.clearBtn} onPress={clearAll}>
            <Text style={filterStyles.clearBtnText}>전체 선택 해제</Text>
          </Pressable>
          <Pressable style={filterStyles.applyBtn} onPress={apply}>
            <Text style={filterStyles.applyBtnText}>적용하기</Text>
          </Pressable>
        </View>
      </Animated.View>
    </Modal>
  );
}

function ShopCard({ shop, onPress }: { shop: Shop; onPress: () => void }) {
  const ratingCount = shop.reviewCount > 999 ? "999+" : shop.reviewCount > 0 ? `${shop.reviewCount}` : null;
  const addressShort = shop.address
    ? shop.address.split(" ").slice(0, 2).join(" ")
    : "위치 미등록";

  return (
    <Pressable onPress={onPress}>
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={cardStyles.photosRow}
        scrollEnabled={false}
      >
        {[0, 1, 2, 3].map((i) => (
          <View key={i} style={cardStyles.photoBox} />
        ))}
      </ScrollView>

      <View style={cardStyles.infoRow}>
        <View style={cardStyles.avatar} />
        <View style={cardStyles.details}>
          <View style={cardStyles.nameRatingRow}>
            <Text style={cardStyles.shopName} numberOfLines={1}>{shop.name}</Text>
            <View style={cardStyles.ratingContainer}>
              <Image source={ICONS.star} style={cardStyles.starIcon} resizeMode="contain" />
              <Text style={cardStyles.ratingValue}>
                {(shop.averageRating || 5.0).toFixed(1)}
              </Text>
              {ratingCount && (
                <Text style={cardStyles.ratingCount}>({ratingCount})</Text>
              )}
            </View>
          </View>

          <View style={cardStyles.locationRow}>
            <Image source={ICONS.locationPin} style={cardStyles.locationIcon} resizeMode="contain" />
            <Text style={cardStyles.locationText} numberOfLines={1}>{addressShort}</Text>
          </View>

          {shop.serviceTags.length > 0 && (
            <View style={cardStyles.tagsRow}>
              {shop.serviceTags.slice(0, 3).map((tag, i) => (
                <View key={i} style={cardStyles.tag}>
                  <Text style={cardStyles.tagText}>{tag}</Text>
                </View>
              ))}
            </View>
          )}
        </View>
      </View>

      <View style={cardStyles.divider} />
    </Pressable>
  );
}

export default function CategoryShopsScreen() {
  const insets = useSafeAreaInsets();
  const { categoryId } = useLocalSearchParams<{ categoryId: string }>();
  const { itemCount } = useCart();
  const { token } = useAuth();
  const [primaryAddress, setPrimaryAddress] = useState<string | null>(null);

  const fetchPrimaryAddress = useCallback(async () => {
    if (!token) return;
    try {
      const data = await apiFetch<{ addresses: Array<{ address: string; isPrimary: boolean }> }>("/my/addresses");
      const primary = data.addresses.find((a) => a.isPrimary) || data.addresses[0];
      setPrimaryAddress(primary?.address ?? null);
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

  const currentSortLabel = SORT_OPTIONS.find((o) => o.key === sortKey)?.label ?? "기본순";

  return (
    <View style={[styles.container, { paddingTop: insets.top }]}>
      <View style={styles.header}>
        <View style={styles.headerLeft}>
          <Pressable onPress={() => router.back()} style={styles.backBtn}>
            <Image source={ICONS.back} style={styles.backIcon} resizeMode="contain" />
          </Pressable>
          <Text style={styles.headerTitle}>수선/수리</Text>
        </View>
        <View style={styles.headerRight}>
          <Pressable style={styles.iconBtn}>
            <Image source={ICONS.coupon} style={styles.headerIcon} resizeMode="contain" />
          </Pressable>
          <Pressable style={styles.iconBtn} onPress={() => router.push("/search")}>
            <Feather name="search" size={22} color="#3D3E41" />
          </Pressable>
          <Pressable style={styles.iconBtn} onPress={() => router.push("/cart")}>
            <Feather name="shopping-cart" size={22} color="#3D3E41" />
            {itemCount > 0 && (
              <View style={styles.badge}>
                <Text style={styles.badgeText}>{itemCount}</Text>
              </View>
            )}
          </Pressable>
        </View>
      </View>

      <Pressable style={styles.locationBar} onPress={() => router.push("/my/addresses")}>
        <Feather name="map-pin" size={13} color="#2DB25E" />
        <Text style={styles.locationBarText} numberOfLines={1}>
          {primaryAddress ?? "주소를 설정해주세요"}
        </Text>
        <Image source={ICONS.chevronDown} style={styles.chevronDownIcon} resizeMode="contain" />
      </Pressable>

      <View style={styles.catTabsWrapper}>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.catTabs}>
          {ALL_CATEGORIES.map((cat) => {
            const active = activeCat === cat.id;
            return (
              <Pressable
                key={cat.id}
                style={[styles.catTabItem, active && styles.catTabItemActive]}
                onPress={() => { setActiveCat(cat.id); setAppliedServices([]); setAppliedDelivery([]); }}
              >
                <Text style={[styles.catTabText, active && styles.catTabTextActive]}>
                  {cat.label}
                </Text>
              </Pressable>
            );
          })}
        </ScrollView>
      </View>

      <View style={styles.filterBar}>
        <Pressable style={styles.discountToggle} onPress={() => setDiscountOnly(!discountOnly)}>
          <View style={[styles.discountCheckbox, discountOnly && styles.discountCheckboxOn]}>
            {discountOnly && <Feather name="check" size={10} color="#fff" />}
          </View>
          <Image source={ICONS.lightning} style={styles.lightningIcon} resizeMode="contain" />
          <Text style={styles.discountLabel}>즉시할인</Text>
        </Pressable>

        <View style={styles.filterSortGroup}>
          <Pressable
            style={[styles.filterPill, activeFilterCount > 0 && styles.filterPillActive]}
            onPress={() => setShowFilter(true)}
          >
            <Text style={[styles.filterPillText, activeFilterCount > 0 && styles.filterPillTextActive]}>
              필터{activeFilterCount > 0 ? ` ${activeFilterCount}` : ""}
            </Text>
            <Image
              source={ICONS.filter}
              style={styles.filterIcon}
              tintColor={activeFilterCount > 0 ? "#fff" : undefined}
              resizeMode="contain"
            />
          </Pressable>

          <Pressable style={styles.sortPill} onPress={() => setShowSort(!showSort)}>
            <Text style={styles.sortPillText}>{currentSortLabel}</Text>
            <Image source={ICONS.chevronDown} style={styles.sortChevronIcon} resizeMode="contain" />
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
              {sortKey === opt.key && <Feather name="check" size={14} color="#2DB25E" />}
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
              <Feather name="x" size={12} color="#2DB25E" />
            </Pressable>
          ))}
        </ScrollView>
      )}

      <ScrollView
        showsVerticalScrollIndicator={false}
        onScrollBeginDrag={() => setShowSort(false)}
      >
        {loading ? (
          <ActivityIndicator color="#2DB25E" style={{ marginTop: 60 }} />
        ) : sortedShops.length === 0 ? (
          <View style={styles.empty}>
            <Feather name="search" size={44} color="#CCC" />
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
            <ShopCard
              key={shop.id}
              shop={shop}
              onPress={() => {
                setSelectedShopId(shop.id);
                setShowExpertsSheet(true);
              }}
            />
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
  );
}

const cardStyles = StyleSheet.create({
  photosRow: {
    flexDirection: "row",
    paddingLeft: 20,
    gap: 10,
    paddingTop: 20,
  },
  photoBox: {
    width: 100,
    height: 100,
    borderRadius: 8,
    backgroundColor: "#E9E9E9",
  },
  infoRow: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 20,
    paddingTop: 12,
    paddingBottom: 20,
    gap: 16,
  },
  avatar: {
    width: 72,
    height: 72,
    borderRadius: 50,
    backgroundColor: "#EAEAEA",
    borderWidth: 1,
    borderColor: "#E9ECEF",
    flexShrink: 0,
  },
  details: {
    flex: 1,
    gap: 8,
  },
  nameRatingRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
  },
  shopName: {
    flex: 1,
    fontSize: 16,
    fontWeight: "600",
    color: "#3D3E41",
    letterSpacing: -0.16,
  },
  ratingContainer: {
    flexDirection: "row",
    alignItems: "center",
    gap: 3,
  },
  starIcon: {
    width: 16,
    height: 16,
  },
  ratingValue: {
    fontSize: 14,
    fontWeight: "600",
    color: "#3D3E41",
    letterSpacing: -0.14,
  },
  ratingCount: {
    fontSize: 14,
    fontWeight: "400",
    color: "#6F7277",
    letterSpacing: -0.14,
  },
  locationRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 2,
  },
  locationIcon: {
    width: 18,
    height: 18,
  },
  locationText: {
    fontSize: 14,
    fontWeight: "400",
    color: "#6F7277",
    letterSpacing: -0.14,
  },
  tagsRow: {
    flexDirection: "row",
    gap: 8,
    flexWrap: "wrap",
  },
  tag: {
    backgroundColor: "#EBFAF3",
    borderRadius: 4,
    paddingVertical: 5,
    paddingHorizontal: 6,
  },
  tagText: {
    fontSize: 11,
    fontWeight: "600",
    color: "#13A664",
    letterSpacing: -0.11,
  },
  divider: {
    height: 8,
    backgroundColor: "#F3F3F4",
  },
});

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
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    maxHeight: "85%",
  },
  sheetHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    paddingVertical: 16,
    paddingHorizontal: 20,
    borderBottomWidth: 1,
    borderBottomColor: "#F2F3F5",
    position: "relative",
  },
  sheetTitle: { fontSize: 16, fontWeight: "700", color: "#1A1A1A" },
  closeBtn: { position: "absolute", right: 16, padding: 6 },
  content: { paddingHorizontal: 20, paddingTop: 20, paddingBottom: 16 },
  headline: {
    fontSize: 18,
    fontWeight: "600",
    color: "#1A1A1A",
    marginBottom: 20,
    lineHeight: 26,
  },
  section: { marginBottom: 8 },
  sectionTitle: {
    fontSize: 13,
    fontWeight: "600",
    color: "#888",
    marginBottom: 12,
    textTransform: "uppercase",
    letterSpacing: 0.3,
  },
  grid: { flexDirection: "row", gap: 0 },
  col: { flex: 1, gap: 0 },
  checkRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    paddingVertical: 11,
  },
  checkbox: {
    width: 20,
    height: 20,
    borderRadius: 4,
    borderWidth: 1.5,
    borderColor: "#D0D0D0",
    backgroundColor: "#fff",
    alignItems: "center",
    justifyContent: "center",
    flexShrink: 0,
  },
  checkboxOn: { backgroundColor: "#2DB25E", borderColor: "#2DB25E" },
  checkLabel: { fontSize: 14, color: "#1A1A1A", flex: 1 },
  divider: { height: 1, backgroundColor: "#F2F3F5", marginVertical: 16 },
  footer: {
    flexDirection: "row",
    gap: 10,
    paddingHorizontal: 20,
    paddingTop: 12,
    borderTopWidth: 1,
    borderTopColor: "#F2F3F5",
  },
  clearBtn: {
    flex: 1,
    height: 52,
    borderRadius: 12,
    borderWidth: 1.5,
    borderColor: "#D0D0D0",
    alignItems: "center",
    justifyContent: "center",
  },
  clearBtnText: { fontSize: 15, fontWeight: "600", color: "#555" },
  applyBtn: {
    flex: 1,
    height: 52,
    borderRadius: 12,
    backgroundColor: "#2DB25E",
    alignItems: "center",
    justifyContent: "center",
  },
  applyBtnText: { fontSize: 15, fontWeight: "700", color: "#fff" },
});

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: "#fff" },

  header: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 20,
    height: 56,
  },
  headerLeft: {
    flexDirection: "row",
    alignItems: "center",
    gap: 16,
  },
  backBtn: {
    width: 24,
    height: 24,
    alignItems: "center",
    justifyContent: "center",
  },
  backIcon: { width: 24, height: 24 },
  headerTitle: {
    fontSize: 16,
    fontWeight: "600",
    color: "#2B2B2B",
    letterSpacing: -0.16,
  },
  headerRight: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
  },
  iconBtn: { position: "relative" },
  headerIcon: { width: 24, height: 24 },
  badge: {
    position: "absolute",
    top: -4,
    right: -4,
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
    paddingHorizontal: 20,
    height: 30,
  },
  locationBarText: {
    fontSize: 14,
    fontWeight: "600",
    color: "#131415",
    flex: 1,
  },
  chevronDownIcon: { width: 14, height: 14 },

  catTabsWrapper: {
    height: 46,
    borderBottomWidth: 1,
    borderBottomColor: "#D3D4D6",
  },
  catTabs: {
    paddingLeft: 20,
    height: 46,
  },
  catTabItem: {
    paddingHorizontal: 16,
    height: 46,
    justifyContent: "center",
    alignItems: "center",
    borderBottomWidth: 2,
    borderBottomColor: "transparent",
  },
  catTabItemActive: {
    borderBottomColor: "#13A664",
  },
  catTabText: {
    fontSize: 16,
    fontWeight: "500",
    color: "#3D3E41",
    letterSpacing: -0.16,
  },
  catTabTextActive: {
    fontWeight: "700",
    color: "#13A664",
  },

  filterBar: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 20,
    paddingVertical: 20,
    gap: 66,
  },
  discountToggle: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
  },
  discountCheckbox: {
    width: 20,
    height: 20,
    borderRadius: 2,
    borderWidth: 1,
    borderColor: "#BEBFC1",
    backgroundColor: "#fff",
    alignItems: "center",
    justifyContent: "center",
  },
  discountCheckboxOn: {
    backgroundColor: "#2DB25E",
    borderColor: "#2DB25E",
  },
  lightningIcon: { width: 20, height: 20 },
  discountLabel: {
    fontSize: 16,
    fontWeight: "600",
    color: "#3D3E41",
    letterSpacing: -0.16,
  },

  filterSortGroup: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    flex: 1,
    justifyContent: "flex-end",
  },
  filterPill: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    paddingVertical: 6,
    paddingHorizontal: 10,
    gap: 4,
    borderRadius: 24,
    borderWidth: 1,
    borderColor: "#E9E9EA",
    backgroundColor: "#fff",
    height: 34,
  },
  filterPillActive: {
    backgroundColor: "#2DB25E",
    borderColor: "#2DB25E",
  },
  filterPillText: {
    fontSize: 16,
    fontWeight: "500",
    color: "#6F7277",
    letterSpacing: -0.16,
  },
  filterPillTextActive: { color: "#fff" },
  filterIcon: { width: 20, height: 20 },

  sortPill: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    paddingVertical: 6,
    paddingHorizontal: 10,
    gap: 4,
    borderRadius: 24,
    borderWidth: 1,
    borderColor: "#E9E9EA",
    backgroundColor: "#fff",
    height: 34,
  },
  sortPillText: {
    fontSize: 16,
    fontWeight: "500",
    color: "#6F7277",
    letterSpacing: -0.16,
  },
  sortChevronIcon: { width: 16, height: 16 },

  sortMenu: {
    position: "absolute",
    right: 20,
    top: 56 + 30 + 46 + 74,
    backgroundColor: "#fff",
    borderRadius: 12,
    borderWidth: 1,
    borderColor: "#E9E9EA",
    zIndex: 100,
    boxShadow: "0px 2px 8px rgba(0,0,0,0.08)" as any,
    elevation: 4,
    minWidth: 130,
  },
  sortMenuItem: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 16,
    paddingVertical: 12,
  },
  sortMenuText: { fontSize: 15, color: "#555" },
  sortMenuTextActive: { color: "#2DB25E", fontWeight: "700" },

  activeFilters: {
    paddingHorizontal: 20,
    paddingBottom: 8,
    gap: 8,
    flexDirection: "row",
  },
  activeFilterChip: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 20,
    backgroundColor: "#F0FFF8",
    borderWidth: 1,
    borderColor: "#2DB25E",
  },
  activeFilterText: { fontSize: 13, color: "#2DB25E", fontWeight: "600" },

  empty: {
    alignItems: "center",
    paddingTop: 80,
    gap: 16,
    paddingHorizontal: 40,
  },
  emptyText: {
    fontSize: 15,
    color: "#999",
    textAlign: "center",
    lineHeight: 22,
  },
  resetBtn: {
    paddingHorizontal: 20,
    paddingVertical: 10,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: "#2DB25E",
  },
  resetBtnText: { fontSize: 14, color: "#2DB25E", fontWeight: "600" },
});
