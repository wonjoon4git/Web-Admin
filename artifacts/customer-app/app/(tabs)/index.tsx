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
  Linking,
} from "react-native";

if (Platform.OS === "web" && typeof document !== "undefined") {
  const id = "__home-hover-styles";
  if (!document.getElementById(id)) {
    const el = document.createElement("style");
    el.id = id;
    el.textContent = `
      .__cat-item { transition: transform 0.18s ease; cursor: pointer; }
      .__cat-item:hover { transform: translateY(-4px); }
      .__cat-item:hover .__cat-img-box { box-shadow: 0 8px 24px rgba(45,178,94,0.18); }
      .__review-card { transition: transform 0.18s ease, box-shadow 0.18s ease; cursor: pointer; }
      .__review-card:hover { transform: translateY(-3px); box-shadow: 0 8px 28px rgba(0,0,0,0.10) !important; }
      .__chip-btn { transition: background 0.14s ease; cursor: pointer; }
      .__hero-cta { transition: opacity 0.14s ease; cursor: pointer; }
      .__hero-cta:hover { opacity: 0.88; }
    `;
    document.head.appendChild(el);
  }
}
import { ms, hs, vs } from "@/lib/scale";
import { useResponsive, CONTENT_MAX_WIDTH } from "@/lib/responsive";
import { DesktopShell } from "@/components/desktop/DesktopShell";
import { D_TOKENS } from "@/lib/desktopStyles";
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
    badge: "이용자 서비스 안내",
    badgeColor: "#2DB25E",
    titleMain: "수선이 이렇게",
    titleHighlight: "쉬울 줄 몰랐어요",
    titleSuffix: "",
    accentColor: "#2DB25E",
    titleColor: "#0F1A12",
    descText: "어디서 맡겨야 할지 몰라 미뤄뒀던 그 물건,\n지금 바로 가까운 전문가에게 맡겨보세요",
    descColor: "#4A6A52",
    ctaLabel: "수선 시작하기",
    ctaRoute: "/search",
    ctaBg: "#2DB25E",
    ctaTextColor: "#fff",
    stats: [{ num: "내 주변", label: "전문가 연결" }, { num: "1:1", label: "맞춤 채팅" }, { num: "간편", label: "수선 접수" }],
    showChar: true,
    isDark: false,
  },
  {
    gradColors: ["#1A3A26", "#0F2A1A", "#0A1F14"] as const,
    badge: "전문가 입점 안내",
    badgeColor: "#7EDBA4",
    titleMain: "내 가게를 더 많은",
    titleHighlight: "고객에게",
    titleSuffix: " 알리세요",
    accentColor: "#7EDBA4",
    titleColor: "#FFFFFF",
    descText: "수선집에 입점하면 주변 고객과 바로 연결됩니다.\n별도 마케팅 없이도 꾸준한 예약을 받아보세요.",
    descColor: "rgba(255,255,255,0.70)",
    ctaLabel: "전문가 앱 받기",
    ctaRoute: "/",
    ctaBg: "#7EDBA4",
    ctaTextColor: "#0A1F14",
    stats: [{ num: "자동 노출", label: "주변 고객에게" }, { num: "바로 연결", label: "예약 · 문의" }, { num: "0원", label: "초기 입점비" }],
    showChar: false,
    rightType: "expertDark" as const,
    isDark: true,
  },
  {
    gradColors: ["#1C0B36", "#35113C", "#1A0A2E"] as const,
    badge: "인스타그램",
    badgeColor: "#E1306C",
    titleMain: "수선집 일상은",
    titleHighlight: "인스타에서도",
    titleSuffix: "",
    accentColor: "#E1306C",
    titleColor: "#FFFFFF",
    descText: "수선 스토리, 전문가 소식, 꿀팁까지\n팔로우하고 가장 먼저 확인하세요",
    descColor: "rgba(255,255,255,0.70)",
    ctaLabel: "팔로우하기",
    ctaRoute: "/",
    ctaExternal: "https://www.instagram.com/suseonzip/",
    ctaBg: "#E1306C",
    ctaTextColor: "#fff",
    stats: [],
    showChar: false,
    rightType: "instagram" as const,
    isDark: true,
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

  const pad = hs(16);
  const gap = 10;
  const innerW = rawWidth - pad * 2;
  const iconItemW = Math.floor((innerW - gap * 3) / 4);
  const largeW = Math.floor((innerW - gap) / 2);
  const largeH = hs(148);
  const smallH = Math.round((largeH - gap) / 2);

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
            <Feather name="bell" size={22} color={TEXT_DARK} />
            {unreadCount > 0 && (
              <View style={styles.bellBadge}>
                <Text style={styles.bellBadgeTxt}>{unreadCount > 9 ? "9+" : unreadCount}</Text>
              </View>
            )}
          </Pressable>
          <Pressable hitSlop={8} onPress={() => router.push("/cart")} style={styles.iconBtn}>
            <Feather name="shopping-bag" size={22} color={TEXT_DARK} />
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
            {/* 상단 Bento: 가방(크게) + 시계/신발(세로 2개) */}
            <View style={[styles.catTopRow, { gap, marginBottom: gap }]}>
              {/* 가방 — 큰 카드 */}
              <Pressable
                style={[styles.catLargeCard, { width: largeW, height: largeH }]}
                onPress={() => router.push(`/category/${REPAIR_CATEGORIES[0].id}`)}
              >
                <Text style={styles.catCardLabel}>{REPAIR_CATEGORIES[0].label}</Text>
                <View style={{ flex: 1, alignItems: "center", justifyContent: "center" }}>
                  <Image
                    source={REPAIR_CATEGORIES[0].image}
                    style={{ width: hs(80), height: hs(80) }}
                    resizeMode="contain"
                  />
                </View>
              </Pressable>
              {/* 시계 + 신발 — 작은 카드 2개 세로 */}
              <View style={{ flex: 1, gap }}>
                <Pressable
                  style={[styles.catSmallCard, { height: smallH }]}
                  onPress={() => router.push(`/category/${REPAIR_CATEGORIES[1].id}`)}
                >
                  <Text style={styles.catCardLabel}>{REPAIR_CATEGORIES[1].label}</Text>
                  <View style={{ flex: 1, alignItems: "center", justifyContent: "center" }}>
                    <Image
                      source={REPAIR_CATEGORIES[1].image}
                      style={{ width: hs(40), height: hs(40) }}
                      resizeMode="contain"
                    />
                  </View>
                </Pressable>
                <Pressable
                  style={[styles.catSmallCard, { height: smallH }]}
                  onPress={() => router.push(`/category/${REPAIR_CATEGORIES[2].id}`)}
                >
                  <Text style={styles.catCardLabel}>{REPAIR_CATEGORIES[2].label}</Text>
                  <View style={{ flex: 1, alignItems: "center", justifyContent: "center" }}>
                    <Image
                      source={REPAIR_CATEGORIES[2].image}
                      style={{ width: hs(40), height: hs(40) }}
                      resizeMode="contain"
                    />
                  </View>
                </Pressable>
              </View>
            </View>
            {/* 하단 아이콘 그리드: 의류/안경/주얼리/리폼 */}
            <View style={[styles.catIconRow, { gap }]}>
              {REPAIR_CATEGORIES.slice(3).map((cat) => (
                <Pressable
                  key={cat.id}
                  style={[styles.catIconItem, { width: iconItemW }]}
                  onPress={() => router.push(`/category/${cat.id}`)}
                >
                  <View style={[styles.catIconBox, { width: iconItemW, height: iconItemW }]}>
                    <Image
                      source={cat.image}
                      style={{ width: Math.round(iconItemW * 0.65), height: Math.round(iconItemW * 0.65) }}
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
  // 96 = content paddingHorizontal*2, 56 = sectionCard padding*2, 32 = reviewGrid gap*2
  const innerWidth = contentWidth - 96 - 56;
  const reviewColWidth = Math.floor((innerWidth - 32) / 3);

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
                className="__hero-cta"
                style={[dStyles.heroCta, { backgroundColor: sl.ctaBg }]}
                onPress={() => {
                  if ((sl as any).ctaExternal) {
                    Linking.openURL((sl as any).ctaExternal);
                  } else {
                    router.push(sl.ctaRoute as never);
                  }
                }}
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
                    {[{ w: 26, h: 76, op: 0.4 }, { w: 42, h: 116, op: 0.65 }, { w: 22, h: 64, op: 0.5 }].map((b, i) => (
                      <View key={i} style={[dStyles.heroBuilding, { width: b.w, height: b.h, opacity: b.op, backgroundColor: "#2DB25E" }]} />
                    ))}
                  </View>
                  <Image source={require("../../assets/images/hero-character.png")} style={dStyles.heroChar} resizeMode="contain" />
                  <View style={dStyles.heroBuildingsRow}>
                    {[{ w: 22, h: 64, op: 0.5 }, { w: 42, h: 116, op: 0.65 }, { w: 26, h: 76, op: 0.4 }].map((b, i) => (
                      <View key={i} style={[dStyles.heroBuilding, { width: b.w, height: b.h, opacity: b.op, backgroundColor: "#2DB25E" }]} />
                    ))}
                  </View>
                </>
              ) : (sl as any).rightType === "expertDark" ? (
                /* Slide 2: 전문가 비주얼 (dark green) */
                <View style={dStyles.slideVisual}>
                  <View style={[dStyles.slideVisualCenter, { backgroundColor: "rgba(126,219,164,0.12)", borderColor: "rgba(126,219,164,0.25)" }]}>
                    <Text style={[dStyles.slideVisualBigNum, { color: "#7EDBA4" }]}>0원</Text>
                    <Text style={[dStyles.slideVisualBigLabel, { color: "rgba(255,255,255,0.70)" }]}>초기 입점비</Text>
                  </View>
                  <View style={dStyles.slideVisualCards}>
                    {[
                      { icon: "📣", txt: "자동 노출" },
                      { icon: "📅", txt: "즉시 예약" },
                      { icon: "💰", txt: "투명 정산" },
                    ].map((c, i) => (
                      <View key={i} style={[dStyles.slideVisualCard, { backgroundColor: "rgba(255,255,255,0.07)", borderColor: "rgba(126,219,164,0.20)" }]}>
                        <Text style={dStyles.slideVisualCardIcon}>{c.icon}</Text>
                        <Text style={[dStyles.slideVisualCardTxt, { color: "rgba(255,255,255,0.85)" }]}>{c.txt}</Text>
                      </View>
                    ))}
                  </View>
                </View>
              ) : (
                /* Slide 3: 인스타그램 비주얼 */
                <View style={dStyles.slideVisual}>
                  <LinearGradient
                    colors={["#f9ce34", "#ee2a7b", "#6228d7"]}
                    start={{ x: 0, y: 0 }}
                    end={{ x: 1, y: 1 }}
                    style={dStyles.igCircle}
                  >
                    <Feather name="instagram" size={72} color="white" />
                    <Text style={dStyles.igHandle}>@suseonzip</Text>
                  </LinearGradient>
                  <View style={dStyles.slideVisualCards}>
                    {[
                      { icon: "✨", txt: "수선 스토리" },
                      { icon: "📸", txt: "전문가 소식" },
                      { icon: "💡", txt: "꿀팁 공유" },
                    ].map((c, i) => (
                      <View key={i} style={[dStyles.slideVisualCard, { backgroundColor: "rgba(255,255,255,0.07)", borderColor: "rgba(225,48,108,0.30)" }]}>
                        <Text style={dStyles.slideVisualCardIcon}>{c.icon}</Text>
                        <Text style={[dStyles.slideVisualCardTxt, { color: "rgba(255,255,255,0.85)" }]}>{c.txt}</Text>
                      </View>
                    ))}
                  </View>
                </View>
              )}
            </View>
          </Animated.View>

          {/* Bottom control pill */}
          {(() => {
            const isDark = (sl as any).isDark ?? false;
            const pillBg = isDark ? "rgba(255,255,255,0.10)" : "rgba(255,255,255,0.76)";
            const pillBorder = isDark ? "rgba(255,255,255,0.16)" : "rgba(0,0,0,0.07)";
            const iconColor = isDark ? "rgba(255,255,255,0.85)" : "#3A4A3E";
            const dotInactive = isDark ? "rgba(255,255,255,0.25)" : "rgba(45,178,94,0.22)";
            const sepColor = isDark ? "rgba(255,255,255,0.15)" : "rgba(0,0,0,0.10)";
            return (
              <View style={dStyles.slideCtrlWrap}>
                <View style={[dStyles.slideCtrlPill, { backgroundColor: pillBg, borderColor: pillBorder }]}>
                  <Pressable style={dStyles.slideCtrlBtn} onPress={prevSlide}>
                    <Feather name="chevron-left" size={15} color={iconColor} />
                  </Pressable>
                  <View style={dStyles.slideCtrlDots}>
                    {BANNER_SLIDES.map((_, i) => (
                      <Pressable key={i} onPress={() => goToSlide(i)} hitSlop={6}>
                        <View style={[dStyles.slideCtrlDot, { backgroundColor: dotInactive }, i === slideIdx && { width: 20, backgroundColor: sl.accentColor }]} />
                      </Pressable>
                    ))}
                  </View>
                  <View style={[dStyles.slideCtrlSep, { backgroundColor: sepColor }]} />
                  <Pressable style={dStyles.slideCtrlBtn} onPress={() => setPaused(p => !p)}>
                    <Feather name={paused ? "play" : "pause"} size={13} color={iconColor} />
                  </Pressable>
                  <Pressable style={dStyles.slideCtrlBtn} onPress={nextSlide}>
                    <Feather name="chevron-right" size={15} color={iconColor} />
                  </Pressable>
                </View>
              </View>
            );
          })()}
        </View>

        {/* MAIN CONTENT */}
        <View style={[dStyles.content, { maxWidth: contentWidth }]}>

          {/* CATEGORY SECTION CARD */}
          <View style={dStyles.sectionCard}>
            <View style={dStyles.sectionHeader}>
              <Text style={dStyles.sectionHeading}>카테고리</Text>
              <View style={dStyles.sectionHeaderRight}>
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
                <Pressable onPress={() => router.push("/search")}>
                  <Text style={dStyles.sectionLink}>전체 보기</Text>
                </Pressable>
              </View>
            </View>
            {serviceTab === "laundry" ? (
              <View style={dStyles.laundryEmpty}>
                <Text style={dStyles.laundryTxt}>준비 중입니다</Text>
              </View>
            ) : (
              <View style={dStyles.catGrid}>
                {REPAIR_CATEGORIES.map((cat) => (
                  <Pressable
                    key={cat.id}
                    className="__cat-item"
                    style={dStyles.catItem}
                    onPress={() => router.push(`/category/${cat.id}`)}
                  >
                    <View className="__cat-img-box" style={dStyles.catImgBox}>
                      <Image source={cat.image} style={dStyles.catImg} resizeMode="contain" />
                    </View>
                    <Text style={dStyles.catLabel}>{cat.label}</Text>
                  </Pressable>
                ))}
              </View>
            )}
          </View>

          {/* REVIEW SECTION CARD */}
          <View style={dStyles.sectionCard}>
            <View style={dStyles.sectionHeader}>
              <Text style={dStyles.sectionHeading}>수선집 고객들의 실제 리뷰</Text>
            </View>
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={dStyles.chipRow}
            >
              {REVIEW_CATEGORIES.map((cat) => (
                <Pressable
                  key={cat}
                  className="__chip-btn"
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
                    className="__review-card"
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
        </View>

        <View style={{ height: 60 }} />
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
  root: { flex: 1, backgroundColor: "#F0F2F5" },

  /* ── Banner ── */
  heroOuter: { width: "100%", overflow: "hidden", position: "relative" },
  heroInner: {
    alignSelf: "center", width: "100%",
    flexDirection: "row", alignItems: "flex-start",
    paddingHorizontal: 60, paddingTop: 60, paddingBottom: 60,
    maxWidth: 1400,
    gap: 48,
    minHeight: 460,
  },

  /* Badge pill */
  heroBadge: {
    flexDirection: "row", alignItems: "center", gap: 6,
    alignSelf: "flex-start",
    borderRadius: 999, borderWidth: 1,
    paddingHorizontal: 12, paddingVertical: 6,
    marginBottom: 16,
  },
  heroBadgeDot: { width: 6, height: 6, borderRadius: 3 },
  heroBadgeText: { fontSize: 12, fontWeight: "700", letterSpacing: 0.4 },

  heroLeft: { width: 440, flexShrink: 0, minHeight: 330 },
  heroTitle: { fontSize: 44, fontWeight: "900", lineHeight: 58, marginBottom: 16, letterSpacing: -1.5 },
  heroDesc: { fontSize: 15.5, lineHeight: 27, marginBottom: 28, opacity: 0.9 },
  heroCta: {
    flexDirection: "row", alignItems: "center", gap: 8,
    borderRadius: 14, paddingHorizontal: 26, paddingVertical: 14,
    alignSelf: "flex-start",
    shadowColor: "#000", shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.16, shadowRadius: 12, elevation: 6,
  },
  heroCtaTxt: { fontSize: 15, fontWeight: "700", letterSpacing: 0.2 },

  /* Stats row */
  heroStatsRow: { flexDirection: "row", gap: 28, marginTop: 28, minHeight: 56 },
  heroStatItem: { alignItems: "flex-start" },
  heroStatNum: { fontSize: 21, fontWeight: "800", letterSpacing: -0.5 },
  heroStatLabel: { fontSize: 11.5, marginTop: 3, fontWeight: "500" },

  heroRight: {
    flex: 1, alignItems: "center", justifyContent: "center",
    flexDirection: "row", gap: 12,
  },
  heroBuildingsRow: { flexDirection: "row", alignItems: "flex-end", gap: 5 },
  heroBuilding: { borderRadius: 5 },
  heroChar: { width: 260, height: 182 },

  /* Right-side visuals for slides 2 & 3 */
  slideVisual: { alignItems: "center", gap: 14, flex: 1, justifyContent: "center" },
  slideVisualCenter: {
    alignItems: "center", justifyContent: "center",
    borderRadius: 24, borderWidth: 1.5,
    paddingHorizontal: 36, paddingVertical: 24,
    minWidth: 190,
  },
  slideVisualBigNum: { fontSize: 42, fontWeight: "900", letterSpacing: -1.2, lineHeight: 52 },
  slideVisualBigLabel: { fontSize: 13, fontWeight: "600", marginTop: 4 },
  slideVisualCards: { flexDirection: "row", gap: 10 },
  slideVisualCard: {
    alignItems: "center", gap: 5,
    borderRadius: 14, borderWidth: 1,
    paddingHorizontal: 16, paddingVertical: 12,
    minWidth: 76,
  },
  slideVisualCardIcon: { fontSize: 22 },
  slideVisualCardTxt: { fontSize: 11, fontWeight: "700", textAlign: "center" },

  /* Instagram visual */
  igCircle: {
    width: 170, height: 170, borderRadius: 40,
    alignItems: "center", justifyContent: "center", gap: 8,
  },
  igHandle: { color: "white", fontWeight: "800", fontSize: 14, letterSpacing: -0.4 },

  /* Control pill */
  slideCtrlWrap: { alignItems: "center", paddingVertical: 14 },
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
    width: 28, height: 28, borderRadius: 14,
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
    paddingHorizontal: 48, paddingTop: 28, paddingBottom: 60,
    gap: 20,
  },

  /* ── Section Cards ── */
  sectionCard: {
    backgroundColor: "#FFFFFF",
    borderRadius: 20,
    padding: 28,
    borderWidth: 1,
    borderColor: "#E8EAED",
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.05,
    shadowRadius: 12,
    elevation: 2,
  },

  sectionHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: 22,
  },
  sectionHeaderRight: {
    flexDirection: "row",
    alignItems: "center",
    gap: 16,
  },
  sectionHeading: {
    fontSize: 20,
    fontWeight: "800",
    color: TEXT_DARK,
    letterSpacing: -0.4,
  },
  sectionLink: {
    fontSize: 14,
    color: PRIMARY,
    fontWeight: "600",
  },

  serviceRow: { flexDirection: "row", gap: 6 },
  serviceTab: {
    paddingHorizontal: 18, paddingVertical: 7,
    borderRadius: 50, borderWidth: 1.5,
    borderColor: "#E0E0E0", backgroundColor: "#F8F9FA",
  },
  serviceTabActive: { backgroundColor: PRIMARY, borderColor: PRIMARY },
  serviceTabLaundry: { backgroundColor: "#F8F9FA", borderColor: "#888", borderWidth: 1.5 },
  serviceTabTxt: { fontSize: 13, fontWeight: "600", color: "#888" },
  serviceTabTxtActive: { color: "#fff" },
  serviceTabLaundryTxt: { color: TEXT_DARK, fontWeight: "700" },
  laundryEmpty: { alignItems: "center", paddingVertical: 48 },
  laundryTxt: { fontSize: 15, color: "#AAA" },

  catGrid: {
    flexDirection: "row",
    gap: 8,
    justifyContent: "space-between",
  },
  catItem: { alignItems: "center", flex: 1 },
  catImgBox: {
    width: 100, height: 100, borderRadius: 26,
    backgroundColor: "#F8FDF9", alignItems: "center", justifyContent: "center",
    borderWidth: 1, borderColor: "#D1FAE5",
    shadowColor: "#2DB25E", shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.10, shadowRadius: 12, elevation: 3,
    marginBottom: 10,
  },
  catImg: { width: 66, height: 66 },
  catLabel: { fontSize: 14, fontWeight: "700", color: TEXT_DARK, textAlign: "center" },

  chipRow: { gap: 8, paddingBottom: 20, flexDirection: "row" },
  chip: {
    paddingHorizontal: 16, paddingVertical: 8,
    borderRadius: 20, borderWidth: 1,
    borderColor: "#E0E0E0", backgroundColor: "#F8F9FA",
  },
  chipActive: { backgroundColor: PRIMARY, borderColor: PRIMARY },
  chipTxt: { fontSize: 14, color: "#777" },
  chipTxtActive: { color: "#fff", fontWeight: "600" },
  emptyTxt: { fontSize: 14, color: "#AAA", paddingVertical: 40 },

  reviewGrid: { flexDirection: "row", flexWrap: "wrap", gap: 16 },
  reviewCard: {
    backgroundColor: "#FAFAFA", borderRadius: 16,
    padding: 20, borderWidth: 1, borderColor: "#EEEEEE",
    shadowColor: "#000", shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.04, shadowRadius: 6, elevation: 1,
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
