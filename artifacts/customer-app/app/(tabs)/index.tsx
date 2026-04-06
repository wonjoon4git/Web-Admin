import React, { useEffect, useState, useCallback } from "react";
import {
  View,
  Text,
  ScrollView,
  StyleSheet,
  Pressable,
  RefreshControl,
  ActivityIndicator,
  Image,
  useWindowDimensions,
} from "react-native";
import { ms, hs, vs } from "@/lib/scale";
import { LinearGradient } from "expo-linear-gradient";
import { router, useFocusEffect } from "expo-router";
import { PngIcon } from "@/components/PngIcon";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { apiFetch } from "@/lib/api";
import { useAuth } from "@/contexts/AuthContext";
import { useNotification } from "@/contexts/NotificationContext";
import { useCart } from "@/contexts/CartContext";
import Colors from "@/constants/colors";
import { getOrigin } from "@/lib/api";

const C = Colors.light;

const PRIMARY = "#2DB25E";
const TEXT_DARK = "#131415";
const BG_GRAY = "#F3F3F4";
const HERO_BG = "#E1FFF2";
const GRAD_START = "#DBFFEF";

const REVIEW_CATEGORIES = ["가방", "시계", "신발", "의류", "안경", "주얼리", "리폼"];

const REPAIR_CATEGORIES = [
  {
    id: "bags",
    label: "가방",
    image: require("../../assets/images/cat-bag.png"),
  },
  {
    id: "watches",
    label: "시계",
    image: require("../../assets/images/cat-watch.png"),
  },
  {
    id: "shoes",
    label: "신발",
    image: require("../../assets/images/cat-shoes.png"),
  },
  {
    id: "clothing",
    label: "의류",
    image: require("../../assets/images/cat-clothing.png"),
  },
  {
    id: "glasses",
    label: "안경",
    image: require("../../assets/images/cat-glasses.png"),
  },
  {
    id: "jewelry",
    label: "주얼리",
    image: require("../../assets/images/cat-jewelry.png"),
  },
  {
    id: "reform",
    label: "리폼",
    image: require("../../assets/images/cat-reform.png"),
  },
];

interface Review {
  id: number;
  rating: number;
  content: string | null;
  photos: string[];
  userName: string;
  shopName: string;
  createdAt: string;
  serviceTags?: string[];
  expertId?: number | null;
}

interface PrimaryAddress {
  id: number;
  label: string;
  address: string;
  isPrimary: boolean;
}

function getPhotoUrl(objectPath: string): string {
  const domain = getOrigin();
  return `https://${domain}/api/app/storage${objectPath}`;
}

function formatDate(iso: string): string {
  const d = new Date(iso);
  const yy = String(d.getFullYear()).slice(2);
  const mm = String(d.getMonth() + 1).padStart(2, "0");
  const dd = String(d.getDate()).padStart(2, "0");
  return `${yy}.${mm}.${dd}`;
}

export default function HomeScreen() {
  const insets = useSafeAreaInsets();
  const { token } = useAuth();
  const { itemCount } = useCart();
  const { unreadCount } = useNotification();
  const { width: rawWidth } = useWindowDimensions();
  const width = Math.min(rawWidth, 393);
  const [refreshing, setRefreshing] = useState(false);
  const [reviewCat, setReviewCat] = useState("의류");
  const [reviews, setReviews] = useState<Review[]>([]);
  const [reviewsLoading, setReviewsLoading] = useState(false);
  const [primaryAddress, setPrimaryAddress] = useState<PrimaryAddress | null>(null);
  const [serviceTab, setServiceTab] = useState<"repair" | "laundry">("repair");

  const fetchPrimaryAddress = useCallback(async () => {
    if (!token) return;
    try {
      const data = await apiFetch<{ addresses: PrimaryAddress[] }>("/my/addresses");
      const primary = data.addresses.find((a) => a.isPrimary) || data.addresses[0] || null;
      setPrimaryAddress(primary);
    } catch {
      setPrimaryAddress(null);
    }
  }, [token]);

  useFocusEffect(
    useCallback(() => {
      fetchPrimaryAddress();
    }, [fetchPrimaryAddress])
  );

  const fetchReviews = useCallback(async (category: string) => {
    setReviewsLoading(true);
    try {
      const data = await apiFetch<{ reviews: Review[] }>(
        `/reviews/recent?limit=5&category=${encodeURIComponent(category)}`
      );
      setReviews(data.reviews || []);
    } catch {
      setReviews([]);
    } finally {
      setReviewsLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchReviews(reviewCat);
  }, [reviewCat, fetchReviews]);

  const onRefresh = useCallback(async () => {
    setRefreshing(true);
    await Promise.all([fetchReviews(reviewCat), fetchPrimaryAddress()]);
    setRefreshing(false);
  }, [fetchReviews, fetchPrimaryAddress, reviewCat]);

  const pad = 16;
  const gap = 11;
  const innerW = width - pad * 2;
  const largeW = (innerW - gap) / 2;
  const smallW = largeW;
  const smallH = (largeW - gap) / 2;
  const largeH = smallH * 2 + gap;
  const iconItemW = Math.floor((innerW - gap * 3) / 4);

  return (
    <View style={[styles.container, { paddingTop: insets.top }]}>
      {/* Gradient background layer — top area */}
      <LinearGradient
        colors={[GRAD_START, BG_GRAY]}
        locations={[0, 0.22]}
        style={[StyleSheet.absoluteFill, { height: 280, pointerEvents: "none" }]}
      />

      {/* Header */}
      <View style={styles.header}>
        <Pressable style={styles.addressRow} onPress={() => router.push("/my/addresses")}>
          <Text style={[styles.addressText, !primaryAddress && styles.addressTextPlaceholder]} numberOfLines={1}>
            {primaryAddress ? primaryAddress.address : "주소를 설정해주세요"}
          </Text>
          <Image
            source={require("../../assets/images/icon-chevron-down.png")}
            style={[{ width: 16, height: 16 }, { tintColor: TEXT_DARK }]}
            resizeMode="contain"
          />
        </Pressable>
        <View style={styles.headerRight}>
          <Pressable hitSlop={8} onPress={() => router.push("/notifications")} style={{ position: "relative" }}>
            <PngIcon name="bell" size={20} color={TEXT_DARK} />
            {unreadCount > 0 && (
              <View style={styles.bellBadge}>
                <Text style={styles.bellBadgeTxt}>{unreadCount > 9 ? "9+" : unreadCount}</Text>
              </View>
            )}
          </Pressable>
          <Pressable hitSlop={8} onPress={() => router.push("/cart")} style={styles.iconBtn}>
            <PngIcon name="cart" size={20} color={TEXT_DARK} />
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
        contentContainerStyle={{ paddingBottom: 100 }}
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={PRIMARY} />
        }
      >
        {/* Hero Section */}
        <View style={styles.heroSection}>
          {/* Building decorations — absolutely positioned behind character */}
          <View style={styles.heroBuildingLeft}>
            <View style={[styles.heroBuildingBlock, { width: 14, height: 32, opacity: 0.45 }]} />
            <View style={[styles.heroBuildingBlock, { width: 20, height: 52, marginLeft: 4 }]} />
            <View style={[styles.heroBuildingBlock, { width: 12, height: 30, marginLeft: 4, opacity: 0.65 }]} />
          </View>
          <View style={styles.heroBuildingRight}>
            <View style={[styles.heroBuildingBlock, { width: 12, height: 30, opacity: 0.65 }]} />
            <View style={[styles.heroBuildingBlock, { width: 20, height: 52, marginLeft: 4 }]} />
            <View style={[styles.heroBuildingBlock, { width: 14, height: 32, marginLeft: 4, opacity: 0.45 }]} />
          </View>

          {/* Character illustration */}
          <Image
            source={require("../../assets/images/hero-character.png")}
            style={styles.heroImage}
            resizeMode="contain"
          />
        </View>

        {/* Search Bar */}
        <View style={styles.searchBarWrapper}>
          <Pressable style={styles.searchBar} onPress={() => router.push("/search")}>
            <PngIcon name="search-gray" size={17} color="#AAAAAA" />
            <Text style={styles.searchPlaceholder}>어떤 내용을 찾으시나요?</Text>
          </Pressable>
        </View>

        {/* Service Tab Toggle */}
        <View style={styles.serviceTabRow}>
          <Pressable
            style={[styles.serviceTab, serviceTab === "repair" && styles.serviceTabActive]}
            onPress={() => setServiceTab("repair")}
          >
            <Text style={[styles.serviceTabText, serviceTab === "repair" && styles.serviceTabTextActive]}>
              수선/수리
            </Text>
          </Pressable>
          <Pressable
            style={[styles.serviceTab, serviceTab === "laundry" && styles.serviceTabLaundryActive]}
            onPress={() => setServiceTab("laundry")}
          >
            <Text style={[styles.serviceTabText, serviceTab === "laundry" && styles.serviceTabLaundryTextActive]}>
              세탁
            </Text>
          </Pressable>
        </View>

        {/* Category Section */}
        {serviceTab === "laundry" ? (
          <View style={styles.laundryEmpty}>
            <Text style={styles.laundryEmptyText}>준비 중입니다</Text>
          </View>
        ) : (
          <View style={styles.catSection}>
            {/* Top row: large + 2 stacked small */}
            <View style={[styles.catTopRow, { gap }]}>
              <Pressable
                style={[styles.catLargeCard, { width: largeW, height: largeH }]}
                onPress={() => router.push(`/category/${REPAIR_CATEGORIES[0].id}`)}
              >
                <Text style={styles.catCardLabel}>{REPAIR_CATEGORIES[0].label}</Text>
                <Image
                  source={REPAIR_CATEGORIES[0].image}
                  style={{
                    position: "absolute",
                    bottom: 0,
                    left: 0,
                    right: 0,
                    height: Math.round(largeH * 0.72),
                  }}
                  resizeMode="contain"
                />
              </Pressable>

              <View style={{ width: smallW, gap }}>
                {REPAIR_CATEGORIES.slice(1, 3).map((cat) => {
                  const isShoe = cat.id === "shoes";
                  return (
                  <Pressable
                    key={cat.id}
                    style={[styles.catSmallCard, { height: smallH }]}
                    onPress={() => router.push(`/category/${cat.id}`)}
                  >
                    <Text style={styles.catCardLabel}>{cat.label}</Text>
                    <Image
                      source={cat.image}
                      style={isShoe ? {
                        position: "absolute",
                        bottom: 10,
                        right: 13,
                        height: Math.round(smallH * 0.75 * 0.7),
                        width: Math.round(smallW * 0.62 * 0.7),
                      } : {
                        position: "absolute",
                        bottom: 0,
                        right: 0,
                        height: Math.round(smallH * 0.75),
                        width: Math.round(smallW * 0.62),
                      }}
                      resizeMode="contain"
                    />
                  </Pressable>
                  );
                })}
              </View>
            </View>

            {/* Bottom row: 4 icon items */}
            <View style={[styles.catIconRow, { gap, marginTop: gap }]}>
              {REPAIR_CATEGORIES.slice(3).map((cat) => (
                <Pressable
                  key={cat.id}
                  style={[styles.catIconItem, { width: iconItemW }]}
                  onPress={() => router.push(`/category/${cat.id}`)}
                >
                  <View style={[styles.catIconBox, { width: iconItemW, height: iconItemW }]}>
                    <Image
                      source={cat.image}
                      style={{ width: Math.round(iconItemW * 0.62), height: Math.round(iconItemW * 0.62) }}
                      resizeMode="contain"
                    />
                  </View>
                  <Text style={styles.catIconLabel}>{cat.label}</Text>
                </Pressable>
              ))}
            </View>
          </View>
        )}

        {/* Review Section */}
        <View style={styles.reviewSection}>
          <Text style={styles.sectionTitle}>수선집 고객들의 실제 리뷰</Text>

          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.chipScroll}
          >
            {REVIEW_CATEGORIES.map((cat) => (
              <Pressable
                key={cat}
                style={[styles.chip, reviewCat === cat && styles.chipActive]}
                onPress={() => setReviewCat(cat)}
              >
                <Text style={[styles.chipText, reviewCat === cat && styles.chipTextActive]}>
                  {cat}
                </Text>
              </Pressable>
            ))}
          </ScrollView>

          {reviewsLoading ? (
            <ActivityIndicator color={PRIMARY} style={{ marginTop: 16 }} />
          ) : reviews.length === 0 ? (
            <Text style={styles.emptyText}>리뷰가 없습니다.</Text>
          ) : (
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={styles.reviewScroll}
            >
              {reviews.map((review) => (
                <Pressable
                  key={review.id}
                  style={styles.reviewCard}
                  onPress={() => review.expertId && router.push(`/expert/${review.expertId}?tab=reviews` as any)}
                >
                  <View style={styles.reviewTopRow}>
                    <Text style={styles.reviewUser}>{review.userName}</Text>
                    <View style={styles.reviewRatingRow}>
                      <Image
                        source={require("../../assets/images/icon-star.png")}
                        style={[{ width: 12, height: 12 }, { tintColor: PRIMARY }]}
                        resizeMode="contain"
                      />
                      <Text style={styles.reviewRatingText}>{review.rating.toFixed(1)}</Text>
                    </View>
                  </View>
                  <Text style={styles.reviewDate}>{formatDate(review.createdAt)}</Text>
                  {review.content && (
                    <Text style={styles.reviewContent} numberOfLines={3}>
                      {review.content}
                    </Text>
                  )}
                  {review.photos && review.photos.length > 0 && (
                    <Image
                      source={{ uri: getPhotoUrl(review.photos[0]) }}
                      style={styles.reviewPhoto}
                      resizeMode="cover"
                    />
                  )}
                  {review.serviceTags && review.serviceTags.length > 0 && (
                    <View style={styles.tagRow}>
                      {review.serviceTags.slice(0, 2).map((tag, i) => (
                        <View key={i} style={styles.tag}>
                          <Text style={styles.tagText}>{tag}</Text>
                        </View>
                      ))}
                    </View>
                  )}
                </Pressable>
              ))}
            </ScrollView>
          )}
        </View>

        <View style={{ height: 40 }} />
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: BG_GRAY },

  header: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: hs(20),
    height: vs(52),
    backgroundColor: HERO_BG,
  },
  addressRow: { flexDirection: "row", alignItems: "center", gap: hs(4), maxWidth: hs(220) },
  addressText: { fontSize: ms(16), fontWeight: "500", color: TEXT_DARK, flex: 1 },
  addressTextPlaceholder: { color: "#AAA", fontWeight: "400" },
  headerRight: { flexDirection: "row", gap: hs(18), alignItems: "center" },
  iconBtn: { position: "relative" },
  bellBadge: {
    position: "absolute",
    top: -4,
    right: -4,
    backgroundColor: "#FF3B30",
    borderRadius: hs(8),
    minWidth: hs(16),
    height: vs(16),
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: hs(3),
  },
  bellBadgeTxt: { fontSize: ms(9), fontWeight: "700", color: "#fff" },
  badge: {
    position: "absolute",
    top: -4,
    right: -4,
    backgroundColor: "#FF3B30",
    borderRadius: hs(8),
    minWidth: hs(16),
    height: vs(16),
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: hs(3),
  },
  badgeText: { color: "#fff", fontSize: ms(9), fontWeight: "700" },

  heroSection: {
    backgroundColor: HERO_BG,
    alignItems: "center",
    justifyContent: "center",
    paddingTop: vs(8),
    paddingBottom: vs(4),
    overflow: "hidden",
  },
  heroBuildingLeft: {
    position: "absolute",
    left: 0,
    bottom: vs(4),
    flexDirection: "row",
    alignItems: "flex-end",
    paddingLeft: hs(8),
  },
  heroBuildingRight: {
    position: "absolute",
    right: 0,
    bottom: vs(4),
    flexDirection: "row",
    alignItems: "flex-end",
    paddingRight: hs(8),
  },
  heroBuildingBlock: {
    backgroundColor: "#A8E3C8",
    borderRadius: hs(3),
  },
  heroImage: {
    width: hs(335),
    height: vs(76),
  },

  searchBarWrapper: {
    paddingHorizontal: hs(16),
    paddingTop: vs(12),
    paddingBottom: vs(6),
  },
  searchBar: {
    flexDirection: "row",
    alignItems: "center",
    gap: hs(10),
    backgroundColor: "#FFFFFF",
    borderRadius: hs(12),
    paddingHorizontal: hs(14),
    paddingVertical: vs(13),
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.07,
    shadowRadius: 6,
    elevation: 3,
  },
  searchPlaceholder: { fontSize: ms(14), color: "#AAAAAA" },

  serviceTabRow: {
    flexDirection: "row",
    gap: hs(8),
    paddingHorizontal: hs(16),
    paddingTop: vs(12),
    paddingBottom: vs(4),
    justifyContent: "center",
  },
  serviceTab: {
    paddingHorizontal: hs(20),
    paddingVertical: vs(8),
    borderRadius: hs(50),
    borderWidth: 1.5,
    borderColor: "#E0E0E0",
    backgroundColor: "#FFFFFF",
  },
  serviceTabActive: {
    backgroundColor: PRIMARY,
    borderColor: PRIMARY,
  },
  serviceTabLaundryActive: {
    backgroundColor: "#FFFFFF",
    borderColor: "#888888",
    borderWidth: 2,
  },
  serviceTabText: {
    fontSize: ms(15),
    fontWeight: "600",
    color: "#777",
  },
  serviceTabTextActive: {
    color: "#FFFFFF",
  },
  serviceTabLaundryTextActive: {
    color: TEXT_DARK,
    fontWeight: "700",
  },

  laundryEmpty: {
    alignItems: "center",
    justifyContent: "center",
    paddingVertical: vs(48),
  },
  laundryEmptyText: { fontSize: ms(14), color: "#AAAAAA" },

  catSection: { paddingHorizontal: hs(16), paddingTop: vs(8), paddingBottom: vs(8) },
  catTopRow: { flexDirection: "row" },
  catLargeCard: {
    backgroundColor: "#FFFFFF",
    borderRadius: hs(12),
    padding: hs(14),
    justifyContent: "space-between",
    overflow: "hidden",
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.05,
    shadowRadius: 4,
    elevation: 2,
  },
  catSmallCard: {
    backgroundColor: "#FFFFFF",
    borderRadius: hs(12),
    padding: hs(12),
    justifyContent: "space-between",
    overflow: "hidden",
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.05,
    shadowRadius: 4,
    elevation: 2,
  },
  catCardLabel: { fontSize: ms(14), fontWeight: "700", color: TEXT_DARK },
  catLargeImage: {
    width: "100%",
    height: vs(90),
    alignSelf: "flex-end",
  },
  catSmallImage: {
    width: "100%",
    height: vs(55),
    alignSelf: "flex-end",
  },

  catIconRow: { flexDirection: "row" },
  catIconItem: { alignItems: "center", gap: vs(6) },
  catIconBox: {
    width: hs(60),
    height: hs(60),
    borderRadius: hs(12),
    backgroundColor: "#FFFFFF",
    alignItems: "center",
    justifyContent: "center",
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.05,
    shadowRadius: 4,
    elevation: 2,
  },
  catIconImage: { width: hs(44), height: hs(44) },
  catIconLabel: { fontSize: ms(12), fontWeight: "600", color: TEXT_DARK },

  reviewSection: { paddingHorizontal: hs(16), paddingTop: vs(16), paddingBottom: vs(8) },
  sectionTitle: { fontSize: ms(16), fontWeight: "700", color: TEXT_DARK, marginBottom: vs(12) },
  chipScroll: { gap: hs(8), paddingBottom: vs(12) },
  chip: {
    paddingHorizontal: hs(14),
    paddingVertical: vs(7),
    borderRadius: hs(20),
    borderWidth: 1,
    borderColor: "#E0E0E0",
    backgroundColor: "#fff",
  },
  chipActive: { backgroundColor: PRIMARY, borderColor: PRIMARY },
  chipText: { fontSize: ms(13), color: "#777" },
  chipTextActive: { color: "#fff", fontWeight: "600" },
  emptyText: { fontSize: ms(13), color: "#AAAAAA", paddingVertical: vs(16) },

  reviewScroll: { gap: hs(10), paddingBottom: vs(4) },
  reviewCard: {
    width: hs(220),
    backgroundColor: "#FFFFFF",
    borderRadius: hs(14),
    padding: hs(14),
    borderWidth: 1,
    borderColor: "#EBEBEB",
  },
  reviewTopRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: vs(2),
  },
  reviewUser: { fontSize: ms(13), fontWeight: "700", color: TEXT_DARK },
  reviewRatingRow: { flexDirection: "row", alignItems: "center", gap: hs(3) },
  reviewRatingText: { fontSize: ms(12), fontWeight: "600", color: TEXT_DARK },
  reviewDate: { fontSize: ms(11), color: "#AAAAAA", marginBottom: vs(8) },
  reviewContent: { fontSize: ms(13), color: "#444", lineHeight: ms(19), marginBottom: vs(8) },
  reviewPhoto: { width: "100%", height: vs(100), borderRadius: hs(8), marginBottom: vs(8), backgroundColor: "#E5E7EB" },
  tagRow: { flexDirection: "row", gap: hs(6), flexWrap: "wrap" },
  tag: { paddingHorizontal: hs(10), paddingVertical: vs(4), borderRadius: hs(20), backgroundColor: "#EAF6EE" },
  tagText: { fontSize: ms(11), color: PRIMARY, fontWeight: "600" },
});
