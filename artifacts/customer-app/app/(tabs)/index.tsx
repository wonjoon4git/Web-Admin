import React, { useEffect, useState, useCallback, useRef } from "react";
import {
  View,
  Text,
  ScrollView,
  StyleSheet,
  Pressable,
  RefreshControl,
  ActivityIndicator,
  Image,
  Platform,
  useWindowDimensions,
} from "react-native";
import { ms, hs, vs } from "@/lib/scale";
import { useResponsive, CONTENT_MAX_WIDTH } from "@/lib/responsive";
import { DesktopShell } from "@/components/desktop/DesktopShell";
import { LinearGradient } from "expo-linear-gradient";
import { router, useFocusEffect } from "expo-router";
import { PngIcon } from "@/components/PngIcon";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { apiFetch } from "@/lib/api";
import { useAuth } from "@/contexts/AuthContext";
import { useNotification } from "@/contexts/NotificationContext";
import { useCart } from "@/contexts/CartContext";
import { getOrigin } from "@/lib/api";
import { Feather } from "@expo/vector-icons";

const PRIMARY = "#2DB25E";
const TEXT_DARK = "#131415";
const BG_GRAY = "#F3F3F4";
const HERO_BG = "#E1FFF2";
const GRAD_START = "#DBFFEF";

const BANNER_SLIDES = [
  {
    colors: ["#C8F9E0", "#E8FFF4"] as const,
    title: "내 소중한 물건,\n전문가에게 맡기세요",
    sub: "가방·시계·신발·의류 전문 수선 서비스",
    accent: "#0A3B22",
    subColor: "#2D7A50",
    ctaLabel: "어떤 수선이 필요하신가요?",
    ctaRoute: "/search",
    ctaBg: "#fff",
    ctaTextColor: "#BBBBBB",
    showChar: true,
  },
  {
    colors: ["#D0EBFF", "#EAF5FF"] as const,
    title: "당일 수선,\n빠른 픽업 서비스",
    sub: "집에서 편하게 예약하고\n전문가가 직접 방문합니다",
    accent: "#062545",
    subColor: "#2A5880",
    ctaLabel: "방문 예약하기",
    ctaRoute: "/search",
    ctaBg: "#1A6FBF",
    ctaTextColor: "#fff",
    showChar: false,
  },
  {
    colors: ["#FFF3D4", "#FFFAED"] as const,
    title: "5,000명의\n검증된 전문가",
    sub: "믿을 수 있는 전문가를\n직접 선택해보세요",
    accent: "#3A1F00",
    subColor: "#8A5000",
    ctaLabel: "전문가 찾기",
    ctaRoute: "/map",
    ctaBg: "#C97B00",
    ctaTextColor: "#fff",
    showChar: false,
  },
];

const REVIEW_CATEGORIES = ["가방", "시계", "신발", "의류", "안경", "주얼리", "리폼"];

const REPAIR_CATEGORIES = [
  { id: "bags", label: "가방", image: require("../../assets/images/cat-bag.png") },
  { id: "watches", label: "시계", image: require("../../assets/images/cat-watch.png") },
  { id: "shoes", label: "신발", image: require("../../assets/images/cat-shoes.png") },
  { id: "clothing", label: "의류", image: require("../../assets/images/cat-clothing.png") },
  { id: "glasses", label: "안경", image: require("../../assets/images/cat-glasses.png") },
  { id: "jewelry", label: "주얼리", image: require("../../assets/images/cat-jewelry.png") },
  { id: "reform", label: "리폼", image: require("../../assets/images/cat-reform.png") },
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

function getVpWidth(): number {
  if (Platform.OS === "web" && typeof window !== "undefined") return window.innerWidth;
  return 0;
}

export default function HomeScreen() {
  const insets = useSafeAreaInsets();
  const { token } = useAuth();
  const { itemCount } = useCart();
  const { unreadCount } = useNotification();
  const { isDesktop } = useResponsive();
  const { width: rawWidth } = useWindowDimensions();
  const [vpWidth, setVpWidth] = useState(() => getVpWidth() || rawWidth);

  useEffect(() => {
    if (Platform.OS !== "web") return;
    const update = () => setVpWidth(window.innerWidth);
    window.addEventListener("resize", update);
    return () => window.removeEventListener("resize", update);
  }, []);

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
        `/reviews/recent?limit=6&category=${encodeURIComponent(category)}`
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

  const [isFocused, setIsFocused] = useState(true);
  useFocusEffect(
    useCallback(() => {
      setIsFocused(true);
      return () => setIsFocused(false);
    }, [])
  );

  if (isDesktop) {
    return (
      <DesktopShell isFocused={isFocused} backgroundColor="#F8F8F8" noPad scrollable={false}>
        <DesktopHome
          reviews={reviews}
          reviewCat={reviewCat}
          setReviewCat={setReviewCat}
          reviewsLoading={reviewsLoading}
          serviceTab={serviceTab}
          setServiceTab={setServiceTab}
          primaryAddress={primaryAddress}
          unreadCount={unreadCount}
          itemCount={itemCount}
          refreshing={refreshing}
          onRefresh={onRefresh}
          screenWidth={vpWidth}
        />
      </DesktopShell>
    );
  }

  const pad = 16;
  const gap = 11;
  const innerW = rawWidth - pad * 2;
  const largeW = (innerW - gap) / 2;
  const smallW = largeW;
  const smallH = (largeW - gap) / 2;
  const largeH = smallH * 2 + gap;
  const iconItemW = Math.floor((innerW - gap * 3) / 4);

  return (
    <View style={[styles.container, { paddingTop: insets.top }]}>
      <LinearGradient
        colors={[GRAD_START, BG_GRAY]}
        locations={[0, 0.22]}
        style={[StyleSheet.absoluteFill, { height: 280, pointerEvents: "none" }]}
      />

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
        <View style={styles.heroSection}>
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
          <Image
            source={require("../../assets/images/hero-character.png")}
            style={styles.heroImage}
            resizeMode="contain"
          />
        </View>

        <View style={styles.searchBarWrapper}>
          <Pressable style={styles.searchBar} onPress={() => router.push("/search")}>
            <PngIcon name="search-gray" size={17} color="#AAAAAA" />
            <Text style={styles.searchPlaceholder}>어떤 내용을 찾으시나요?</Text>
          </Pressable>
        </View>

        <View style={styles.serviceTabRow}>
          <Pressable
            style={[styles.serviceTab, serviceTab === "repair" && styles.serviceTabActive]}
            onPress={() => setServiceTab("repair")}
          >
            <Text style={[styles.serviceTabText, serviceTab === "repair" && styles.serviceTabTextActive]}>수선/수리</Text>
          </Pressable>
          <Pressable
            style={[styles.serviceTab, serviceTab === "laundry" && styles.serviceTabLaundryActive]}
            onPress={() => setServiceTab("laundry")}
          >
            <Text style={[styles.serviceTabText, serviceTab === "laundry" && styles.serviceTabLaundryTextActive]}>세탁</Text>
          </Pressable>
        </View>

        {serviceTab === "laundry" ? (
          <View style={styles.laundryEmpty}>
            <Text style={styles.laundryEmptyText}>준비 중입니다</Text>
          </View>
        ) : (
          <View style={styles.catSection}>
            <View style={[styles.catTopRow, { gap }]}>
              <Pressable
                style={[styles.catLargeCard, { width: largeW, height: largeH }]}
                onPress={() => router.push(`/category/${REPAIR_CATEGORIES[0].id}`)}
              >
                <Text style={styles.catCardLabel}>{REPAIR_CATEGORIES[0].label}</Text>
                <Image
                  source={REPAIR_CATEGORIES[0].image}
                  style={{ position: "absolute", bottom: 0, left: 0, right: 0, height: Math.round(largeH * 0.72) }}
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
                          position: "absolute", bottom: 10, right: 13,
                          height: Math.round(smallH * 0.75 * 0.7), width: Math.round(smallW * 0.62 * 0.7),
                        } : {
                          position: "absolute", bottom: 0, right: 0,
                          height: Math.round(smallH * 0.75), width: Math.round(smallW * 0.62),
                        }}
                        resizeMode="contain"
                      />
                    </Pressable>
                  );
                })}
              </View>
            </View>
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

        <View style={styles.reviewSection}>
          <Text style={styles.sectionTitle}>수선집 고객들의 실제 리뷰</Text>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chipScroll}>
            {REVIEW_CATEGORIES.map((cat) => (
              <Pressable
                key={cat}
                style={[styles.chip, reviewCat === cat && styles.chipActive]}
                onPress={() => setReviewCat(cat)}
              >
                <Text style={[styles.chipText, reviewCat === cat && styles.chipTextActive]}>{cat}</Text>
              </Pressable>
            ))}
          </ScrollView>
          {reviewsLoading ? (
            <ActivityIndicator color={PRIMARY} style={{ marginTop: 16 }} />
          ) : reviews.length === 0 ? (
            <Text style={styles.emptyText}>리뷰가 없습니다.</Text>
          ) : (
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.reviewScroll}>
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
                    <Text style={styles.reviewContent} numberOfLines={3}>{review.content}</Text>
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

interface DesktopHomeProps {
  reviews: Review[];
  reviewCat: string;
  setReviewCat: (c: string) => void;
  reviewsLoading: boolean;
  serviceTab: "repair" | "laundry";
  setServiceTab: (t: "repair" | "laundry") => void;
  primaryAddress: PrimaryAddress | null;
  unreadCount: number;
  itemCount: number;
  refreshing: boolean;
  onRefresh: () => void;
  screenWidth: number;
}

function DesktopHome({
  reviews, reviewCat, setReviewCat, reviewsLoading,
  serviceTab, setServiceTab, refreshing, onRefresh, screenWidth,
}: DesktopHomeProps) {
  const contentWidth = Math.min(screenWidth, CONTENT_MAX_WIDTH);
  const innerWidth = contentWidth - 96;
  const reviewColWidth = Math.floor((innerWidth - 40) / 3);

  const [slideIdx, setSlideIdx] = useState(0);
  const sliderRef = useRef<ScrollView>(null);

  const goToSlide = useCallback((idx: number) => {
    sliderRef.current?.scrollTo({ x: idx * screenWidth, animated: true });
    setSlideIdx(idx);
  }, [screenWidth]);

  useEffect(() => {
    const timer = setInterval(() => {
      setSlideIdx((prev) => {
        const next = (prev + 1) % BANNER_SLIDES.length;
        sliderRef.current?.scrollTo({ x: next * screenWidth, animated: true });
        return next;
      });
    }, 4500);
    return () => clearInterval(timer);
  }, [screenWidth]);

  return (
    <View style={dStyles.root}>
      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={{ flexGrow: 1 }}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={PRIMARY} />}
      >
        {/* BANNER CAROUSEL */}
        <View style={dStyles.heroOuter}>
          <ScrollView
            ref={sliderRef}
            horizontal
            pagingEnabled
            scrollEnabled={false}
            showsHorizontalScrollIndicator={false}
            style={{ width: "100%" }}
          >
            {BANNER_SLIDES.map((sl, idx) => (
              <View key={idx} style={{ width: screenWidth, minHeight: 360, justifyContent: "center", overflow: "hidden" }}>
                <LinearGradient
                  colors={sl.colors}
                  start={{ x: 0, y: 0 }}
                  end={{ x: 1, y: 1 }}
                  style={StyleSheet.absoluteFill}
                />
                <View style={[dStyles.heroInner, { maxWidth: contentWidth }]}>
                  <View style={dStyles.heroLeft}>
                    <Text style={[dStyles.heroTitle, { color: sl.accent }]}>{sl.title}</Text>
                    <Text style={[dStyles.heroSub, { color: sl.subColor }]}>{sl.sub}</Text>
                    {sl.showChar ? (
                      <Pressable style={dStyles.heroSearch} onPress={() => router.push("/search")}>
                        <PngIcon name="search-gray" size={18} color="#AAA" />
                        <Text style={dStyles.heroSearchTxt}>{sl.ctaLabel}</Text>
                      </Pressable>
                    ) : (
                      <Pressable
                        style={[dStyles.heroCta, { backgroundColor: sl.ctaBg }]}
                        onPress={() => router.push(sl.ctaRoute as never)}
                      >
                        <Text style={[dStyles.heroCtaTxt, { color: sl.ctaTextColor }]}>{sl.ctaLabel}</Text>
                        <Feather name="arrow-right" size={16} color={sl.ctaTextColor} />
                      </Pressable>
                    )}
                  </View>
                  <View style={dStyles.heroRight}>
                    {sl.showChar ? (
                      <>
                        <View style={dStyles.heroBuildingsRow}>
                          {[{ w: 18, h: 42, op: 0.5 }, { w: 28, h: 68, op: 0.8 }, { w: 16, h: 36, op: 0.6 }].map((b, i) => (
                            <View key={i} style={[dStyles.heroBuilding, { width: b.w, height: b.h, opacity: b.op }]} />
                          ))}
                        </View>
                        <Image source={require("../../assets/images/hero-character.png")} style={dStyles.heroChar} resizeMode="contain" />
                        <View style={dStyles.heroBuildingsRow}>
                          {[{ w: 16, h: 36, op: 0.6 }, { w: 28, h: 68, op: 0.8 }, { w: 18, h: 42, op: 0.5 }].map((b, i) => (
                            <View key={i} style={[dStyles.heroBuilding, { width: b.w, height: b.h, opacity: b.op }]} />
                          ))}
                        </View>
                      </>
                    ) : idx === 1 ? (
                      /* Slide 2: Pickup service visual */
                      <View style={dStyles.slideIllust}>
                        <View style={dStyles.slideIllustBox}>
                          <Text style={[dStyles.slideIllustNum, { color: sl.accent }]}>24h</Text>
                          <Text style={[dStyles.slideIllustLabel, { color: sl.subColor }]}>당일 처리</Text>
                        </View>
                        <View style={[dStyles.slideIllustBox, { backgroundColor: "rgba(26,111,191,0.08)" }]}>
                          <Text style={[dStyles.slideIllustNum, { color: sl.accent, fontSize: 32 }]}>🚀</Text>
                          <Text style={[dStyles.slideIllustLabel, { color: sl.subColor }]}>빠른 픽업</Text>
                        </View>
                        <View style={[dStyles.slideIllustBox, { backgroundColor: "rgba(26,111,191,0.06)" }]}>
                          <Text style={[dStyles.slideIllustNum, { color: sl.accent, fontSize: 32 }]}>📍</Text>
                          <Text style={[dStyles.slideIllustLabel, { color: sl.subColor }]}>방문 수선</Text>
                        </View>
                      </View>
                    ) : (
                      /* Slide 3: Expert stat visual */
                      <View style={dStyles.slideIllust}>
                        <View style={[dStyles.slideIllustBox, { backgroundColor: "rgba(201,123,0,0.08)" }]}>
                          <Text style={[dStyles.slideIllustNum, { color: sl.accent }]}>5K+</Text>
                          <Text style={[dStyles.slideIllustLabel, { color: sl.subColor }]}>전문가</Text>
                        </View>
                        <View style={[dStyles.slideIllustBox, { backgroundColor: "rgba(201,123,0,0.06)" }]}>
                          <Text style={[dStyles.slideIllustNum, { color: sl.accent, fontSize: 32 }]}>⭐</Text>
                          <Text style={[dStyles.slideIllustLabel, { color: sl.subColor }]}>4.9 평점</Text>
                        </View>
                        <View style={[dStyles.slideIllustBox, { backgroundColor: "rgba(201,123,0,0.04)" }]}>
                          <Text style={[dStyles.slideIllustNum, { color: sl.accent, fontSize: 32 }]}>💬</Text>
                          <Text style={[dStyles.slideIllustLabel, { color: sl.subColor }]}>리뷰 10만+</Text>
                        </View>
                      </View>
                    )}
                  </View>
                </View>
              </View>
            ))}
          </ScrollView>

          {/* Left arrow */}
          <Pressable
            style={[dStyles.slideArrow, dStyles.slideArrowLeft]}
            onPress={() => goToSlide((slideIdx - 1 + BANNER_SLIDES.length) % BANNER_SLIDES.length)}
          >
            <Feather name="chevron-left" size={22} color="#444" />
          </Pressable>

          {/* Right arrow */}
          <Pressable
            style={[dStyles.slideArrow, dStyles.slideArrowRight]}
            onPress={() => goToSlide((slideIdx + 1) % BANNER_SLIDES.length)}
          >
            <Feather name="chevron-right" size={22} color="#444" />
          </Pressable>

          {/* Dot indicators */}
          <View style={dStyles.slideDots}>
            {BANNER_SLIDES.map((_, i) => (
              <Pressable key={i} onPress={() => goToSlide(i)} style={{ padding: 4 }}>
                <View style={[dStyles.slideDot, i === slideIdx && dStyles.slideDotActive]} />
              </Pressable>
            ))}
          </View>
        </View>

        {/* MAIN CONTENT */}
        <View style={[dStyles.content, { maxWidth: contentWidth }]}>

          {/* SERVICE TABS */}
          <View style={dStyles.serviceRow}>
            <Pressable
              style={[dStyles.serviceTab, serviceTab === "repair" && dStyles.serviceTabActive]}
              onPress={() => setServiceTab("repair")}
            >
              <Text style={[dStyles.serviceTabTxt, serviceTab === "repair" && dStyles.serviceTabTxtActive]}>수선/수리</Text>
            </Pressable>
            <Pressable
              style={[dStyles.serviceTab, serviceTab === "laundry" && dStyles.serviceTabLaundry]}
              onPress={() => setServiceTab("laundry")}
            >
              <Text style={[dStyles.serviceTabTxt, serviceTab === "laundry" && dStyles.serviceTabLaundryTxt]}>세탁</Text>
            </Pressable>
          </View>

          {/* CATEGORIES */}
          {serviceTab === "laundry" ? (
            <View style={dStyles.laundryEmpty}>
              <Text style={dStyles.laundryTxt}>준비 중입니다</Text>
            </View>
          ) : (
            <View style={dStyles.catGrid}>
              {REPAIR_CATEGORIES.map((cat) => (
                <Pressable
                  key={cat.id}
                  style={dStyles.catItem}
                  onPress={() => router.push(`/category/${cat.id}`)}
                >
                  <View style={dStyles.catImgBox}>
                    <Image source={cat.image} style={dStyles.catImg} resizeMode="contain" />
                  </View>
                  <Text style={dStyles.catLabel}>{cat.label}</Text>
                </Pressable>
              ))}
            </View>
          )}

          {/* REVIEW SECTION */}
          <View style={dStyles.reviewHeader}>
            <Text style={dStyles.reviewTitle}>수선집 고객들의 실제 리뷰</Text>
          </View>
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={dStyles.chipRow}
          >
            {REVIEW_CATEGORIES.map((cat) => (
              <Pressable
                key={cat}
                style={[dStyles.chip, reviewCat === cat && dStyles.chipActive]}
                onPress={() => setReviewCat(cat)}
              >
                <Text style={[dStyles.chipTxt, reviewCat === cat && dStyles.chipTxtActive]}>{cat}</Text>
              </Pressable>
            ))}
          </ScrollView>

          {reviewsLoading ? (
            <ActivityIndicator color={PRIMARY} style={{ marginVertical: 40 }} />
          ) : reviews.length === 0 ? (
            <Text style={dStyles.emptyTxt}>리뷰가 없습니다.</Text>
          ) : (
            <View style={dStyles.reviewGrid}>
              {reviews.map((r) => (
                <Pressable
                  key={r.id}
                  style={[dStyles.reviewCard, { width: reviewColWidth }]}
                  onPress={() => r.expertId && router.push(`/expert/${r.expertId}?tab=reviews` as any)}
                >
                  <View style={dStyles.reviewTopRow}>
                    <Text style={dStyles.reviewUser}>{r.userName}</Text>
                    <View style={dStyles.ratingRow}>
                      <Image
                        source={require("../../assets/images/icon-star.png")}
                        style={{ width: 13, height: 13, tintColor: PRIMARY } as any}
                        resizeMode="contain"
                      />
                      <Text style={dStyles.ratingTxt}>{r.rating.toFixed(1)}</Text>
                    </View>
                  </View>
                  <Text style={dStyles.reviewDate}>{formatDate(r.createdAt)}</Text>
                  {r.content && (
                    <Text style={dStyles.reviewContent} numberOfLines={4}>{r.content}</Text>
                  )}
                  {r.photos && r.photos.length > 0 && (
                    <Image
                      source={{ uri: getPhotoUrl(r.photos[0]) }}
                      style={dStyles.reviewPhoto}
                      resizeMode="cover"
                    />
                  )}
                  {r.serviceTags && r.serviceTags.length > 0 && (
                    <View style={dStyles.tagRow}>
                      {r.serviceTags.slice(0, 3).map((tag, i) => (
                        <View key={i} style={dStyles.tag}>
                          <Text style={dStyles.tagTxt}>{tag}</Text>
                        </View>
                      ))}
                    </View>
                  )}
                </Pressable>
              ))}
            </View>
          )}
        </View>

        <View style={{ height: 80 }} />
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
    position: "absolute", top: -4, right: -4,
    backgroundColor: "#FF3B30", borderRadius: hs(8),
    minWidth: hs(16), height: vs(16),
    alignItems: "center", justifyContent: "center", paddingHorizontal: hs(3),
  },
  bellBadgeTxt: { fontSize: ms(9), fontWeight: "700", color: "#fff" },
  badge: {
    position: "absolute", top: -4, right: -4,
    backgroundColor: "#FF3B30", borderRadius: hs(8),
    minWidth: hs(16), height: vs(16),
    alignItems: "center", justifyContent: "center", paddingHorizontal: hs(3),
  },
  badgeText: { color: "#fff", fontSize: ms(9), fontWeight: "700" },
  heroSection: {
    backgroundColor: HERO_BG, alignItems: "center", justifyContent: "center",
    paddingTop: vs(8), paddingBottom: vs(4), overflow: "hidden",
  },
  heroBuildingLeft: {
    position: "absolute", left: 0, bottom: vs(4),
    flexDirection: "row", alignItems: "flex-end", paddingLeft: hs(8),
  },
  heroBuildingRight: {
    position: "absolute", right: 0, bottom: vs(4),
    flexDirection: "row", alignItems: "flex-end", paddingRight: hs(8),
  },
  heroBuildingBlock: { backgroundColor: "#A8E3C8", borderRadius: hs(3) },
  heroImage: { width: hs(335), height: vs(76) },
  searchBarWrapper: { paddingHorizontal: hs(16), paddingTop: vs(12), paddingBottom: vs(6) },
  searchBar: {
    flexDirection: "row", alignItems: "center", gap: hs(10),
    backgroundColor: "#FFFFFF", borderRadius: hs(12),
    paddingHorizontal: hs(14), paddingVertical: vs(13),
    shadowColor: "#000", shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.07, shadowRadius: 6, elevation: 3,
  },
  searchPlaceholder: { fontSize: ms(14), color: "#AAAAAA" },
  serviceTabRow: {
    flexDirection: "row", gap: hs(8), paddingHorizontal: hs(16),
    paddingTop: vs(12), paddingBottom: vs(4), justifyContent: "center",
  },
  serviceTab: {
    paddingHorizontal: hs(20), paddingVertical: vs(8),
    borderRadius: hs(50), borderWidth: 1.5,
    borderColor: "#E0E0E0", backgroundColor: "#FFFFFF",
  },
  serviceTabActive: { backgroundColor: PRIMARY, borderColor: PRIMARY },
  serviceTabLaundryActive: { backgroundColor: "#FFFFFF", borderColor: "#888888", borderWidth: 2 },
  serviceTabText: { fontSize: ms(15), fontWeight: "600", color: "#777" },
  serviceTabTextActive: { color: "#FFFFFF" },
  serviceTabLaundryTextActive: { color: TEXT_DARK, fontWeight: "700" },
  laundryEmpty: { alignItems: "center", justifyContent: "center", paddingVertical: vs(48) },
  laundryEmptyText: { fontSize: ms(14), color: "#AAAAAA" },
  catSection: { paddingHorizontal: hs(16), paddingTop: vs(8), paddingBottom: vs(8) },
  catTopRow: { flexDirection: "row" },
  catLargeCard: {
    backgroundColor: "#FFFFFF", borderRadius: hs(12),
    padding: hs(14), justifyContent: "space-between", overflow: "hidden",
    shadowColor: "#000", shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.05, shadowRadius: 4, elevation: 2,
  },
  catSmallCard: {
    backgroundColor: "#FFFFFF", borderRadius: hs(12),
    padding: hs(12), justifyContent: "space-between", overflow: "hidden",
    shadowColor: "#000", shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.05, shadowRadius: 4, elevation: 2,
  },
  catCardLabel: { fontSize: ms(14), fontWeight: "700", color: TEXT_DARK },
  catIconRow: { flexDirection: "row" },
  catIconItem: { alignItems: "center", gap: vs(6) },
  catIconBox: {
    borderRadius: hs(12), backgroundColor: "#FFFFFF", alignItems: "center", justifyContent: "center",
    shadowColor: "#000", shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.05, shadowRadius: 4, elevation: 2,
  },
  catIconLabel: { fontSize: ms(12), fontWeight: "600", color: TEXT_DARK },
  reviewSection: { paddingHorizontal: hs(16), paddingTop: vs(16), paddingBottom: vs(8) },
  sectionTitle: { fontSize: ms(16), fontWeight: "700", color: TEXT_DARK, marginBottom: vs(12) },
  chipScroll: { gap: hs(8), paddingBottom: vs(12) },
  chip: {
    paddingHorizontal: hs(14), paddingVertical: vs(7),
    borderRadius: hs(20), borderWidth: 1, borderColor: "#E0E0E0", backgroundColor: "#fff",
  },
  chipActive: { backgroundColor: PRIMARY, borderColor: PRIMARY },
  chipText: { fontSize: ms(13), color: "#777" },
  chipTextActive: { color: "#fff", fontWeight: "600" },
  emptyText: { fontSize: ms(13), color: "#AAAAAA", paddingVertical: vs(16) },
  reviewScroll: { gap: hs(10), paddingBottom: vs(4) },
  reviewCard: {
    width: hs(220), backgroundColor: "#FFFFFF",
    borderRadius: hs(14), padding: hs(14),
    borderWidth: 1, borderColor: "#EBEBEB",
  },
  reviewTopRow: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", marginBottom: vs(2) },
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

const dStyles = StyleSheet.create({
  root: { flex: 1, backgroundColor: "#F8F8F8" },

  heroOuter: { width: "100%", overflow: "hidden", position: "relative" },
  heroInner: {
    alignSelf: "center", width: "100%",
    flexDirection: "row", alignItems: "center",
    paddingHorizontal: 48, paddingVertical: 48,
    justifyContent: "space-between",
    maxWidth: 1200,
  },
  heroLeft: { flex: 1, paddingRight: 48, maxWidth: 520 },
  heroTitle: { fontSize: 42, fontWeight: "800", color: "#0A3B22", lineHeight: 58, marginBottom: 12 },
  heroSub: { fontSize: 18, color: "#2D7A50", marginBottom: 32, lineHeight: 28 },
  heroSearch: {
    flexDirection: "row", alignItems: "center", gap: 12,
    backgroundColor: "#fff", borderRadius: 16,
    paddingHorizontal: 22, paddingVertical: 18,
    shadowColor: "#000", shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.10, shadowRadius: 16, elevation: 6,
    maxWidth: 480,
  },
  heroSearchTxt: { fontSize: 16, color: "#BBBBBB" },
  heroCta: {
    flexDirection: "row", alignItems: "center", gap: 10,
    borderRadius: 14, paddingHorizontal: 28, paddingVertical: 16,
    alignSelf: "flex-start", marginTop: 4,
    shadowColor: "#000", shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.12, shadowRadius: 12, elevation: 6,
  },
  heroCtaTxt: { fontSize: 16, fontWeight: "700" },
  heroRight: {
    flexDirection: "row", alignItems: "flex-end",
    gap: 12, paddingBottom: 0,
  },
  heroBuildingsRow: { flexDirection: "row", alignItems: "flex-end", gap: 6 },
  heroBuilding: { backgroundColor: "#5FCAA0", borderRadius: 6 },
  heroChar: { width: 268, height: 184 },

  /* Slide illustration blocks (slides 2 & 3) */
  slideIllust: { flexDirection: "row", gap: 16, alignItems: "center" },
  slideIllustBox: {
    alignItems: "center", justifyContent: "center",
    backgroundColor: "rgba(0,0,0,0.05)",
    borderRadius: 20, padding: 24, gap: 8, minWidth: 110,
  },
  slideIllustNum: { fontSize: 40, fontWeight: "800", lineHeight: 48 },
  slideIllustLabel: { fontSize: 14, fontWeight: "600" },

  /* Carousel controls */
  slideArrow: {
    position: "absolute",
    top: 158,
    width: 44, height: 44,
    borderRadius: 22,
    backgroundColor: "rgba(255,255,255,0.88)",
    alignItems: "center", justifyContent: "center",
    shadowColor: "#000", shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.12, shadowRadius: 8, elevation: 4,
  },
  slideArrowLeft: { left: 20 },
  slideArrowRight: { right: 20 },
  slideDots: {
    position: "absolute",
    bottom: 16,
    left: 0, right: 0,
    flexDirection: "row",
    justifyContent: "center",
    gap: 8,
  },
  slideDot: {
    width: 8, height: 8, borderRadius: 4,
    backgroundColor: "rgba(0,0,0,0.2)",
  },
  slideDotActive: {
    width: 24, height: 8, borderRadius: 4,
    backgroundColor: "rgba(0,0,0,0.5)",
  },

  content: {
    alignSelf: "center", width: "100%",
    paddingHorizontal: 48, paddingTop: 52, paddingBottom: 80,
  },

  serviceRow: { flexDirection: "row", gap: 8, marginBottom: 36, justifyContent: "center" },
  serviceTab: {
    paddingHorizontal: 24, paddingVertical: 10,
    borderRadius: 50, borderWidth: 1.5,
    borderColor: "#E0E0E0", backgroundColor: "#FFFFFF",
  },
  serviceTabActive: { backgroundColor: PRIMARY, borderColor: PRIMARY },
  serviceTabLaundry: { backgroundColor: "#FFFFFF", borderColor: "#888", borderWidth: 2 },
  serviceTabTxt: { fontSize: 15, fontWeight: "600", color: "#777" },
  serviceTabTxtActive: { color: "#fff" },
  serviceTabLaundryTxt: { color: TEXT_DARK, fontWeight: "700" },
  laundryEmpty: { alignItems: "center", paddingVertical: 60 },
  laundryTxt: { fontSize: 15, color: "#AAA" },

  catGrid: {
    flexDirection: "row",
    gap: 12,
    marginBottom: 60,
    justifyContent: "space-between",
  },
  catItem: { alignItems: "center", flex: 1 },
  catImgBox: {
    width: 104, height: 104, borderRadius: 28,
    backgroundColor: "#fff", alignItems: "center", justifyContent: "center",
    shadowColor: "#000", shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.08, shadowRadius: 12, elevation: 4,
    marginBottom: 12,
  },
  catImg: { width: 70, height: 70 },
  catLabel: { fontSize: 15, fontWeight: "700", color: TEXT_DARK, textAlign: "center" },

  reviewHeader: { marginBottom: 16 },
  reviewTitle: { fontSize: 26, fontWeight: "800", color: TEXT_DARK },
  chipRow: { gap: 8, paddingBottom: 20, flexDirection: "row" },
  chip: {
    paddingHorizontal: 16, paddingVertical: 8,
    borderRadius: 20, borderWidth: 1,
    borderColor: "#E0E0E0", backgroundColor: "#fff",
  },
  chipActive: { backgroundColor: PRIMARY, borderColor: PRIMARY },
  chipTxt: { fontSize: 14, color: "#777" },
  chipTxtActive: { color: "#fff", fontWeight: "600" },
  emptyTxt: { fontSize: 14, color: "#AAA", paddingVertical: 40 },

  reviewGrid: { flexDirection: "row", flexWrap: "wrap", gap: 20, marginBottom: 20 },
  reviewCard: {
    backgroundColor: "#fff", borderRadius: 18,
    padding: 22, borderWidth: 1, borderColor: "#F0F0F0",
    shadowColor: "#000", shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.05, shadowRadius: 10, elevation: 2,
  },
  reviewTopRow: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", marginBottom: 4 },
  reviewUser: { fontSize: 14, fontWeight: "700", color: TEXT_DARK },
  ratingRow: { flexDirection: "row", alignItems: "center", gap: 4 },
  ratingTxt: { fontSize: 13, fontWeight: "600", color: TEXT_DARK },
  reviewDate: { fontSize: 12, color: "#BBBBBB", marginBottom: 10 },
  reviewContent: { fontSize: 14, color: "#444", lineHeight: 22, marginBottom: 10 },
  reviewPhoto: { width: "100%", height: 150, borderRadius: 12, marginBottom: 10, backgroundColor: "#E5E7EB" },
  tagRow: { flexDirection: "row", gap: 6, flexWrap: "wrap" },
  tag: { paddingHorizontal: 10, paddingVertical: 4, borderRadius: 20, backgroundColor: "#EAF6EE" },
  tagTxt: { fontSize: 12, color: PRIMARY, fontWeight: "600" },
});
