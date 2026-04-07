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
  Animated,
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
    gradColors: ["#C2E8D2", "#D8F2E6", "#EBF7F1"] as const,
    badge: "전문가 매칭 서비스",
    badgeColor: "#2DB25E",
    titleMain: "내 소중한 물건,",
    titleHighlight: "전문가",
    titleSuffix: "에게 맡기세요",
    accentColor: "#2DB25E",
    titleColor: "#0F1A12",
    descText: "가방·시계·신발·의류 전문 수선 서비스\n어디서 맡겨야 할지 몰라 미뤄뒀던 그 물건, 지금 바로!",
    descColor: "#4A6A52",
    ctaLabel: "수선집 시작하기",
    ctaRoute: "/search",
    ctaBg: "#2DB25E",
    ctaTextColor: "#fff",
    stats: [{ num: "5,000+", label: "검증된 전문가" }, { num: "4.9★", label: "평균 평점" }, { num: "24h", label: "당일 수선" }],
    showChar: true,
  },
  {
    gradColors: ["#D0EBFF", "#DDEFFF", "#EBF5FF"] as const,
    badge: "빠른 픽업 서비스",
    badgeColor: "#1A6FBF",
    titleMain: "당일 수선,",
    titleHighlight: "빠른 픽업",
    titleSuffix: " 서비스",
    accentColor: "#1A6FBF",
    titleColor: "#062545",
    descText: "집에서 편하게 예약하고\n전문가가 직접 방문해 수거해드립니다",
    descColor: "#2A5880",
    ctaLabel: "방문 예약하기",
    ctaRoute: "/search",
    ctaBg: "#1A6FBF",
    ctaTextColor: "#fff",
    stats: [{ num: "30분", label: "평균 응답 시간" }, { num: "당일", label: "수거 가능" }, { num: "무료", label: "픽업 상담" }],
    showChar: false,
    rightType: "pickup" as const,
  },
  {
    gradColors: ["#FFF0CC", "#FFF5DC", "#FFFBF0"] as const,
    badge: "검증된 전문가",
    badgeColor: "#C97B00",
    titleMain: "5,000명의",
    titleHighlight: "검증된",
    titleSuffix: " 전문가",
    accentColor: "#C97B00",
    titleColor: "#3A1F00",
    descText: "믿을 수 있는 전문가를 직접 선택하고\n리뷰와 포트폴리오로 꼼꼼히 비교하세요",
    descColor: "#7A4500",
    ctaLabel: "전문가 찾기",
    ctaRoute: "/map",
    ctaBg: "#C97B00",
    ctaTextColor: "#fff",
    stats: [{ num: "4.9", label: "평균 평점" }, { num: "10만+", label: "실제 리뷰" }, { num: "즉시", label: "예약 확정" }],
    showChar: false,
    rightType: "expert" as const,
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
  const [paused, setPaused] = useState(false);
  const fadeAnim = useRef(new Animated.Value(1)).current;

  const goToSlide = useCallback((nextIdx: number) => {
    Animated.timing(fadeAnim, { toValue: 0, duration: 250, useNativeDriver: true }).start(() => {
      setSlideIdx(nextIdx);
      Animated.timing(fadeAnim, { toValue: 1, duration: 280, useNativeDriver: true }).start();
    });
  }, [fadeAnim]);

  const prevSlide = useCallback(() => {
    goToSlide((slideIdx - 1 + BANNER_SLIDES.length) % BANNER_SLIDES.length);
  }, [slideIdx, goToSlide]);

  const nextSlide = useCallback(() => {
    goToSlide((slideIdx + 1) % BANNER_SLIDES.length);
  }, [slideIdx, goToSlide]);

  useEffect(() => {
    if (paused) return;
    const timer = setInterval(() => {
      setSlideIdx((prev) => {
        const next = (prev + 1) % BANNER_SLIDES.length;
        Animated.timing(fadeAnim, { toValue: 0, duration: 250, useNativeDriver: true }).start(() => {
          setSlideIdx(next);
          Animated.timing(fadeAnim, { toValue: 1, duration: 280, useNativeDriver: true }).start();
        });
        return prev;
      });
    }, 4800);
    return () => clearInterval(timer);
  }, [paused, fadeAnim]);

  const sl = BANNER_SLIDES[slideIdx];

  return (
    <View style={dStyles.root}>
      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={{ flexGrow: 1 }}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={PRIMARY} />}
      >
        {/* BANNER CAROUSEL */}
        <View style={dStyles.heroOuter}>
          <LinearGradient
            colors={sl.gradColors}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 1 }}
            style={StyleSheet.absoluteFill}
          />

          {/* Slide content with fade */}
          <Animated.View style={[dStyles.heroInner, { maxWidth: contentWidth, opacity: fadeAnim }]}>
            {/* LEFT: text block */}
            <View style={dStyles.heroLeft}>
              {/* Badge pill */}
              <View style={[dStyles.heroBadge, { backgroundColor: `${sl.badgeColor}18`, borderColor: `${sl.badgeColor}40` }]}>
                <View style={[dStyles.heroBadgeDot, { backgroundColor: sl.badgeColor }]} />
                <Text style={[dStyles.heroBadgeText, { color: sl.badgeColor }]}>{sl.badge}</Text>
              </View>

              {/* Title */}
              <Text style={[dStyles.heroTitle, { color: sl.titleColor }]}>
                {sl.titleMain}{"\n"}
                <Text style={{ color: sl.accentColor }}>{sl.titleHighlight}</Text>
                {sl.titleSuffix}
              </Text>

              {/* Description */}
              <Text style={[dStyles.heroDesc, { color: sl.descColor }]}>{sl.descText}</Text>

              {/* CTA button */}
              <Pressable
                style={[dStyles.heroCta, { backgroundColor: sl.ctaBg }]}
                onPress={() => router.push(sl.ctaRoute as never)}
              >
                <Text style={[dStyles.heroCtaTxt, { color: sl.ctaTextColor }]}>{sl.ctaLabel}</Text>
                <Feather name="arrow-right" size={16} color={sl.ctaTextColor} />
              </Pressable>

              {/* Stats row */}
              <View style={dStyles.heroStatsRow}>
                {sl.stats.map((st, i) => (
                  <View key={i} style={dStyles.heroStatItem}>
                    <Text style={[dStyles.heroStatNum, { color: sl.accentColor }]}>{st.num}</Text>
                    <Text style={[dStyles.heroStatLabel, { color: sl.descColor }]}>{st.label}</Text>
                  </View>
                ))}
              </View>
            </View>

            {/* RIGHT: visual */}
            <View style={dStyles.heroRight}>
              {sl.showChar ? (
                /* Slide 1: Character + buildings */
                <>
                  <View style={dStyles.heroBuildingsRow}>
                    {[{ w: 18, h: 52, op: 0.4 }, { w: 30, h: 80, op: 0.65 }, { w: 16, h: 44, op: 0.5 }].map((b, i) => (
                      <View key={i} style={[dStyles.heroBuilding, { width: b.w, height: b.h, opacity: b.op, backgroundColor: "#2DB25E" }]} />
                    ))}
                  </View>
                  <Image source={require("../../assets/images/hero-character.png")} style={dStyles.heroChar} resizeMode="contain" />
                  <View style={dStyles.heroBuildingsRow}>
                    {[{ w: 16, h: 44, op: 0.5 }, { w: 30, h: 80, op: 0.65 }, { w: 18, h: 52, op: 0.4 }].map((b, i) => (
                      <View key={i} style={[dStyles.heroBuilding, { width: b.w, height: b.h, opacity: b.op, backgroundColor: "#2DB25E" }]} />
                    ))}
                  </View>
                </>
              ) : sl.rightType === "pickup" ? (
                /* Slide 2: Pickup visual */
                <View style={dStyles.slideVisual}>
                  <View style={[dStyles.slideVisualCenter, { backgroundColor: "rgba(26,111,191,0.10)", borderColor: "rgba(26,111,191,0.18)" }]}>
                    <Text style={[dStyles.slideVisualBigNum, { color: "#1A6FBF" }]}>24h</Text>
                    <Text style={[dStyles.slideVisualBigLabel, { color: "#2A5880" }]}>당일 처리 보장</Text>
                  </View>
                  <View style={dStyles.slideVisualCards}>
                    <View style={[dStyles.slideVisualCard, { borderColor: "rgba(26,111,191,0.15)" }]}>
                      <Text style={dStyles.slideVisualCardIcon}>🚀</Text>
                      <Text style={[dStyles.slideVisualCardTxt, { color: "#062545" }]}>빠른 픽업</Text>
                    </View>
                    <View style={[dStyles.slideVisualCard, { borderColor: "rgba(26,111,191,0.15)" }]}>
                      <Text style={dStyles.slideVisualCardIcon}>📍</Text>
                      <Text style={[dStyles.slideVisualCardTxt, { color: "#062545" }]}>방문 수선</Text>
                    </View>
                    <View style={[dStyles.slideVisualCard, { borderColor: "rgba(26,111,191,0.15)" }]}>
                      <Text style={dStyles.slideVisualCardIcon}>✅</Text>
                      <Text style={[dStyles.slideVisualCardTxt, { color: "#062545" }]}>무료 상담</Text>
                    </View>
                  </View>
                </View>
              ) : (
                /* Slide 3: Expert visual */
                <View style={dStyles.slideVisual}>
                  <View style={[dStyles.slideVisualCenter, { backgroundColor: "rgba(201,123,0,0.09)", borderColor: "rgba(201,123,0,0.20)" }]}>
                    <Text style={[dStyles.slideVisualBigNum, { color: "#C97B00" }]}>4.9★</Text>
                    <Text style={[dStyles.slideVisualBigLabel, { color: "#7A4500" }]}>평균 평점</Text>
                  </View>
                  <View style={dStyles.slideVisualCards}>
                    <View style={[dStyles.slideVisualCard, { borderColor: "rgba(201,123,0,0.18)" }]}>
                      <Text style={dStyles.slideVisualCardIcon}>👩‍🔧</Text>
                      <Text style={[dStyles.slideVisualCardTxt, { color: "#3A1F00" }]}>5,000+ 전문가</Text>
                    </View>
                    <View style={[dStyles.slideVisualCard, { borderColor: "rgba(201,123,0,0.18)" }]}>
                      <Text style={dStyles.slideVisualCardIcon}>💬</Text>
                      <Text style={[dStyles.slideVisualCardTxt, { color: "#3A1F00" }]}>리뷰 10만+</Text>
                    </View>
                    <View style={[dStyles.slideVisualCard, { borderColor: "rgba(201,123,0,0.18)" }]}>
                      <Text style={dStyles.slideVisualCardIcon}>🏆</Text>
                      <Text style={[dStyles.slideVisualCardTxt, { color: "#3A1F00" }]}>즉시 예약</Text>
                    </View>
                  </View>
                </View>
              )}
            </View>
          </Animated.View>

          {/* Bottom control pill */}
          <View style={dStyles.slideCtrlWrap}>
            <View style={dStyles.slideCtrlPill}>
              {/* Prev */}
              <Pressable style={dStyles.slideCtrlBtn} onPress={prevSlide}>
                <Feather name="chevron-left" size={15} color="#3A4A3E" />
              </Pressable>

              {/* Dots */}
              <View style={dStyles.slideCtrlDots}>
                {BANNER_SLIDES.map((_, i) => (
                  <Pressable key={i} onPress={() => goToSlide(i)} hitSlop={6}>
                    <View style={[dStyles.slideCtrlDot, i === slideIdx && { width: 20, backgroundColor: sl.accentColor }]} />
                  </Pressable>
                ))}
              </View>

              {/* Separator */}
              <View style={dStyles.slideCtrlSep} />

              {/* Pause/Play */}
              <Pressable style={dStyles.slideCtrlBtn} onPress={() => setPaused(p => !p)}>
                <Feather name={paused ? "play" : "pause"} size={13} color="#3A4A3E" />
              </Pressable>

              {/* Next */}
              <Pressable style={dStyles.slideCtrlBtn} onPress={nextSlide}>
                <Feather name="chevron-right" size={15} color="#3A4A3E" />
              </Pressable>
            </View>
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

  heroOuter: { width: "100%", overflow: "hidden", position: "relative", paddingBottom: 40 },
  heroInner: {
    alignSelf: "center", width: "100%",
    flexDirection: "row", alignItems: "center",
    paddingHorizontal: 64, paddingTop: 60, paddingBottom: 52,
    justifyContent: "space-between",
    maxWidth: 1280,
  },

  /* Badge pill */
  heroBadge: {
    flexDirection: "row", alignItems: "center", gap: 7,
    alignSelf: "flex-start",
    borderRadius: 999, borderWidth: 1,
    paddingHorizontal: 14, paddingVertical: 7,
    marginBottom: 22,
  },
  heroBadgeDot: { width: 7, height: 7, borderRadius: 3.5 },
  heroBadgeText: { fontSize: 13, fontWeight: "700", letterSpacing: 0.5 },

  heroLeft: { flex: 1, paddingRight: 56, maxWidth: 540 },
  heroTitle: { fontSize: 46, fontWeight: "900", lineHeight: 62, marginBottom: 16, letterSpacing: -1.2 },
  heroDesc: { fontSize: 17, lineHeight: 28, marginBottom: 32 },
  heroCta: {
    flexDirection: "row", alignItems: "center", gap: 10,
    borderRadius: 14, paddingHorizontal: 28, paddingVertical: 16,
    alignSelf: "flex-start",
    shadowColor: "#000", shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.14, shadowRadius: 14, elevation: 6,
  },
  heroCtaTxt: { fontSize: 16, fontWeight: "700" },

  /* Stats row */
  heroStatsRow: { flexDirection: "row", gap: 32, marginTop: 36 },
  heroStatItem: { alignItems: "flex-start" },
  heroStatNum: { fontSize: 26, fontWeight: "800", letterSpacing: -0.5 },
  heroStatLabel: { fontSize: 12, marginTop: 2, fontWeight: "500" },

  heroRight: {
    flexDirection: "row", alignItems: "flex-end",
    gap: 12, paddingBottom: 0,
  },
  heroBuildingsRow: { flexDirection: "row", alignItems: "flex-end", gap: 6 },
  heroBuilding: { borderRadius: 6 },
  heroChar: { width: 268, height: 184 },

  /* Right-side visuals for slides 2 & 3 */
  slideVisual: { alignItems: "center", gap: 16, minWidth: 280 },
  slideVisualCenter: {
    alignItems: "center", justifyContent: "center",
    borderRadius: 28, borderWidth: 1.5,
    paddingHorizontal: 40, paddingVertical: 28,
    minWidth: 220,
  },
  slideVisualBigNum: { fontSize: 52, fontWeight: "900", letterSpacing: -1.5, lineHeight: 62 },
  slideVisualBigLabel: { fontSize: 14, fontWeight: "600", marginTop: 4 },
  slideVisualCards: { flexDirection: "row", gap: 12 },
  slideVisualCard: {
    alignItems: "center", gap: 6,
    backgroundColor: "rgba(255,255,255,0.7)",
    borderRadius: 16, borderWidth: 1,
    paddingHorizontal: 18, paddingVertical: 14,
    minWidth: 80,
  },
  slideVisualCardIcon: { fontSize: 26 },
  slideVisualCardTxt: { fontSize: 12, fontWeight: "700", textAlign: "center" },

  /* Control pill */
  slideCtrlWrap: { alignItems: "center", marginTop: 0, paddingBottom: 12 },
  slideCtrlPill: {
    flexDirection: "row", alignItems: "center", gap: 2,
    backgroundColor: "rgba(255,255,255,0.76)",
    borderRadius: 999, borderWidth: 1.5,
    borderColor: "rgba(0,0,0,0.07)",
    paddingHorizontal: 6, paddingVertical: 5,
    shadowColor: "#000", shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.09, shadowRadius: 14, elevation: 4,
  },
  slideCtrlBtn: {
    width: 30, height: 30, borderRadius: 15,
    alignItems: "center", justifyContent: "center",
  },
  slideCtrlDots: { flexDirection: "row", gap: 5, alignItems: "center", paddingHorizontal: 6 },
  slideCtrlDot: {
    width: 6, height: 6, borderRadius: 3,
    backgroundColor: "rgba(45,178,94,0.22)",
  },
  slideCtrlSep: {
    width: 1, height: 16, marginHorizontal: 3,
    backgroundColor: "rgba(0,0,0,0.10)",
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
