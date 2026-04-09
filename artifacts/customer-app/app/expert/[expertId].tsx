import React, { useCallback, useState, useRef, useEffect } from "react";
import {
  View,
  Text,
  ScrollView,
  StyleSheet,
  Pressable,
  Image,
  Modal,
  ActivityIndicator,
  Dimensions,
  Animated,
  Platform,
  type DimensionValue,
} from "react-native";

if (Platform.OS === "web" && typeof document !== "undefined") {
  const id = "__expert-hover-styles";
  if (!document.getElementById(id)) {
    const el = document.createElement("style");
    el.id = id;
    el.textContent = `
      .__expert-shop-link { cursor: pointer; transition: opacity 0.12s ease; }
      .__expert-shop-link:hover { opacity: 0.75; }
      .__expert-chat-btn { cursor: pointer; transition: opacity 0.14s ease, transform 0.12s ease; }
      .__expert-chat-btn:not([disabled]):hover { opacity: 0.88; transform: translateY(-1px); }
      .__expert-chat-btn:focus-visible { outline: 2px solid #2DB25E; outline-offset: 2px; border-radius: 12px; }
      .__expert-svc-card { cursor: pointer; transition: background 0.14s ease; }
      .__expert-svc-card:hover { background: rgba(45,178,94,0.03) !important; }
    `;
    document.head.appendChild(el);
  }
}
import { ms, hs, vs } from "@/lib/scale";
import { router, useLocalSearchParams, useFocusEffect } from "expo-router";
import { Feather } from "@expo/vector-icons";
import { PngIcon } from "@/components/PngIcon";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { apiFetch } from "@/lib/api";
import { useCart } from "@/contexts/CartContext";
import { useAuth } from "@/contexts/AuthContext";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { getOrigin } from "@/lib/api";
import { useResponsive, CONTENT_MAX_WIDTH } from "@/lib/responsive";
import { AppHeader } from "@/components/AppHeader";
import { DesktopShell } from "@/components/desktop/DesktopShell";

const RECENT_KEY = "recently_viewed_experts";

async function saveRecentExpert(data: ExpertDetail) {
  try {
    const stored = await AsyncStorage.getItem(RECENT_KEY);
    const list: any[] = stored ? JSON.parse(stored) : [];
    const filtered = list.filter((e) => e.id !== data.id);
    const entry = {
      id: data.id,
      name: data.name,
      shopName: data.shop?.name ?? null,
      profileImageUrl: data.profileImageUrl,
      rating: data.avgRating ?? 0,
      reviewCount: data.reviewCount,
      careerYears: data.careerYears,
      serviceTags: data.specialties ?? [],
      viewedAt: new Date().toISOString(),
    };
    filtered.unshift(entry);
    await AsyncStorage.setItem(RECENT_KEY, JSON.stringify(filtered.slice(0, 20)));
  } catch {}
}

const PRIMARY = "#2DB25E";
const SCREEN_W = Dimensions.get("window").width;
const HERO_H = 260;

type TabKey = "info" | "services" | "reviews";

const DAYS = ["월요일", "화요일", "수요일", "목요일", "금요일", "토요일", "일요일"];
const DEFAULT_HOURS = [
  "오전 10:00 - 오후 5:30",
  "오전 10:00 - 오후 5:30",
  "오전 10:00 - 오후 5:30",
  "오전 10:00 - 오후 5:30",
  "오전 10:00 - 오후 5:30",
  "오전 10:00 - 오후 12:30",
  "휴무",
];

interface Shop {
  id: number;
  name: string;
  address: string | null;
  businessHours: string | null;
  lat: number | null;
  lng: number | null;
  imageUrl: string | null;
}

interface Service {
  id: number;
  category: string;
  title: string;
  description: string | null;
  priceMin: number;
  priceMax: number;
  priceType?: string;
  imageUrl: string | null;
  estimatedDuration: string | null;
  avgDays?: number | null;
  reservationCount?: number;
}

interface Review {
  id: number;
  rating: number;
  content: string | null;
  userName: string;
  createdAt: string;
  photos: string[] | null;
  paidAmount: number | null;
}

interface ExpertDetail {
  id: number;
  name: string;
  profileImageUrl: string | null;
  specialties: string[];
  serviceCategories: string[];
  careerYears: number | null;
  bio: string | null;
  businessHoursJson: Record<string, unknown> | null;
  schedulingInterval: number | null;
  shop: Shop | null;
  services: Service[];
  reviews: Review[];
  reviewCount: number;
  avgRating: number | null;
  favoriteCount: number;
  isFavorited: boolean;
}

function fmt12(t: string | null | undefined): string {
  if (!t) return "";
  const [h, m] = t.split(":").map(Number);
  const ampm = h < 12 ? "오전" : "오후";
  const h12 = h === 0 ? 12 : h > 12 ? h - 12 : h;
  return `${ampm} ${h12}:${String(m).padStart(2, "0")}`;
}

type DayHoursObj = { open?: string | null; close?: string | null; closed?: boolean };

function dayStr(dh: DayHoursObj | null | undefined, fallback?: string): string {
  if (!dh || dh.closed) return "휴무";
  if (!dh.open || !dh.close) return fallback ?? "휴무";
  return `${fmt12(dh.open)} - ${fmt12(dh.close)}`;
}

function parseHours(bh: Record<string, unknown> | null | undefined): string[] {
  if (!bh) return DEFAULT_HOURS;
  const mode = bh.weekdayMode as string | undefined;
  const weekdayRange = dayStr(bh.weekdays as DayHoursObj);
  if (mode === "different") {
    return [
      dayStr(bh.monday as DayHoursObj),
      dayStr(bh.tuesday as DayHoursObj),
      dayStr(bh.wednesday as DayHoursObj),
      dayStr(bh.thursday as DayHoursObj),
      dayStr(bh.friday as DayHoursObj),
      dayStr(bh.saturday as DayHoursObj),
      dayStr(bh.sunday as DayHoursObj),
    ];
  }
  return [
    weekdayRange, weekdayRange, weekdayRange, weekdayRange, weekdayRange,
    dayStr(bh.saturday as DayHoursObj),
    dayStr(bh.sunday as DayHoursObj),
  ];
}

/* ── 카카오맵 타입 선언 ── */
declare global {
  interface Window {
    kakao?: {
      maps: {
        load(cb: () => void): void;
        LatLng: new (lat: number, lng: number) => object;
        Map: new (container: HTMLElement, opts: { center: object; level: number }) => object;
        Marker: new (opts: { position: object; map: object }) => object;
      };
    };
  }
}

const KAKAO_APP_KEY = process.env.EXPO_PUBLIC_KAKAO_MAP_JS_KEY ?? "";

function loadKakaoSdk(): Promise<void> {
  return new Promise((resolve, reject) => {
    if (typeof window === "undefined") return reject();
    if (window.kakao?.maps) { resolve(); return; }
    const existing = document.getElementById("__kakao-maps-sdk") as HTMLScriptElement | null;
    if (existing) {
      existing.addEventListener("load", () => window.kakao!.maps.load(resolve));
      existing.addEventListener("error", reject);
      return;
    }
    const s = document.createElement("script");
    s.id = "__kakao-maps-sdk";
    s.src = `//dapi.kakao.com/v2/maps/sdk.js?appkey=${KAKAO_APP_KEY}&autoload=false`;
    s.onload = () => window.kakao!.maps.load(resolve);
    s.onerror = reject;
    document.head.appendChild(s);
  });
}

function KakaoMapView({ lat, lng, shopName }: { lat: number; lng: number; shopName: string }) {
  const divRef = useRef<HTMLDivElement | null>(null);
  const [err, setErr] = useState(false);

  useEffect(() => {
    let cancelled = false;
    loadKakaoSdk()
      .then(() => {
        if (cancelled || !divRef.current || !window.kakao?.maps) return;
        const coords = new window.kakao.maps.LatLng(lat, lng);
        const map = new window.kakao.maps.Map(divRef.current, { center: coords, level: 4 });
        new window.kakao.maps.Marker({ position: coords, map });
      })
      .catch(() => { if (!cancelled) setErr(true); });
    return () => { cancelled = true; };
  }, [lat, lng]);

  if (err) {
    return (
      <View style={[mapStyles.container, mapStyles.placeholder]}>
        <Feather name="map" size={32} color="#CCC" />
        <Text style={mapStyles.placeholderText}>{shopName}</Text>
      </View>
    );
  }

  /* @ts-ignore – HTML div 직접 사용 (web 전용 코드 경로) */
  return <div ref={divRef} style={{ width: "100%", height: 180, borderRadius: 10, overflow: "hidden", marginBottom: 12 }} />;
}

function MapPlaceholder({
  lat,
  lng,
  shopName,
}: {
  lat: number | null;
  lng: number | null;
  shopName: string;
}) {
  if (Platform.OS === "web" && lat && lng) {
    return <KakaoMapView lat={lat} lng={lng} shopName={shopName} />;
  }
  return (
    <View style={[mapStyles.container, mapStyles.placeholder]}>
      <Feather name="map" size={32} color="#CCC" />
      <Text style={mapStyles.placeholderText}>지도 보기</Text>
    </View>
  );
}

const mapStyles = StyleSheet.create({
  container: { height: 180, borderRadius: 10, overflow: "hidden", marginBottom: 12 },
  placeholder: {
    backgroundColor: "#F2F3F5",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
  },
  placeholderText: { fontSize: 12, color: "#AAA" },
});

function getPhotoUrl(objectPath: string): string {
  return `${getOrigin()}/api/app/storage${objectPath}`;
}

function PhotoLightbox({
  photos,
  initialIndex,
  onClose,
}: {
  photos: string[];
  initialIndex: number;
  onClose: () => void;
}) {
  const [index, setIndex] = useState(initialIndex);
  const insets = useSafeAreaInsets();

  return (
    <Modal
      visible
      transparent
      animationType="fade"
      onRequestClose={onClose}
      statusBarTranslucent
    >
      <View style={lbStyles.overlay}>
        <Pressable style={StyleSheet.absoluteFill} onPress={onClose} />

        <Pressable
          style={[lbStyles.closeBtn, { top: insets.top + 12 }]}
          onPress={onClose}
          hitSlop={16}
        >
          <View style={lbStyles.closeBtnBg}>
            <Feather name="x" size={20} color="#fff" />
          </View>
        </Pressable>

        {photos.length > 1 && (
          <View style={[lbStyles.counter, { top: insets.top + 12 }]}>
            <Text style={lbStyles.counterText}>{index + 1} / {photos.length}</Text>
          </View>
        )}

        <View style={lbStyles.imgWrap} pointerEvents="none">
          <Image
            source={{ uri: photos[index] }}
            style={lbStyles.fullImg}
            resizeMode="contain"
          />
        </View>

        {photos.length > 1 && (
          <>
            {index > 0 && (
              <Pressable
                style={[lbStyles.navBtn, lbStyles.navLeft]}
                onPress={() => setIndex((i) => i - 1)}
                hitSlop={12}
              >
                <View style={lbStyles.navBtnBg}>
                  <Feather name="chevron-left" size={24} color="#fff" />
                </View>
              </Pressable>
            )}
            {index < photos.length - 1 && (
              <Pressable
                style={[lbStyles.navBtn, lbStyles.navRight]}
                onPress={() => setIndex((i) => i + 1)}
                hitSlop={12}
              >
                <View style={lbStyles.navBtnBg}>
                  <Feather name="chevron-right" size={24} color="#fff" />
                </View>
              </Pressable>
            )}
            <View style={lbStyles.dotsRow}>
              {photos.map((_, i) => (
                <View
                  key={i}
                  style={[lbStyles.dot, i === index && lbStyles.dotActive]}
                />
              ))}
            </View>
          </>
        )}
      </View>
    </Modal>
  );
}

function ReviewCard({
  review,
  serviceTags,
}: {
  review: Review;
  serviceTags: string[];
}) {
  const [lightboxIndex, setLightboxIndex] = useState<number | null>(null);
  const date = new Date(review.createdAt);
  const dateStr = `${String(date.getFullYear()).slice(2)}.${String(date.getMonth() + 1).padStart(2, "0")}.${String(date.getDate()).padStart(2, "0")}`;
  const photos = review.photos ?? [];

  return (
    <View style={revStyles.card}>
      <View style={revStyles.header}>
        <View>
          <Text style={revStyles.userName}>{review.userName} 님</Text>
          <Text style={revStyles.date}>{dateStr}</Text>
        </View>
        <View style={revStyles.ratingRight}>
          <PngIcon name="star" size={13} color={PRIMARY} />
          <Text style={revStyles.ratingText}>{review.rating.toFixed(1)}</Text>
        </View>
      </View>
      {review.paidAmount != null && (
        <View style={revStyles.paidRow}>
          <Feather name="tag" size={12} color="#888" />
          <Text style={revStyles.paidText}>결제금액 {review.paidAmount.toLocaleString()}원</Text>
        </View>
      )}
      {review.content ? (
        <Text style={revStyles.content}>{review.content}</Text>
      ) : null}
      {photos.length > 0 && (
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={revStyles.photoRow}
        >
          {photos.map((photo, i) => (
            <Pressable key={i} onPress={() => setLightboxIndex(i)}>
              <Image
                source={{ uri: getPhotoUrl(photo) }}
                style={revStyles.photo}
                resizeMode="cover"
              />
              {photos.length > 1 && i === 0 && (
                <View style={revStyles.photoCountBadge}>
                  <Feather name="image" size={10} color="#fff" />
                  <Text style={revStyles.photoCountText}>{photos.length}</Text>
                </View>
              )}
            </Pressable>
          ))}
        </ScrollView>
      )}
      {serviceTags.length > 0 && (
        <View style={revStyles.tagRow}>
          {serviceTags.slice(0, 3).map((tag, i) => (
            <View key={i} style={revStyles.tag}>
              <Text style={revStyles.tagText}>{tag}</Text>
            </View>
          ))}
        </View>
      )}

      {lightboxIndex !== null && (
        <PhotoLightbox
          photos={photos.map(getPhotoUrl)}
          initialIndex={lightboxIndex}
          onClose={() => setLightboxIndex(null)}
        />
      )}
    </View>
  );
}

function ServiceCard({ svc, onPress }: { svc: Service; onPress: () => void }) {
  const isQuote = svc.priceType === "QUOTE";
  const rangeText = svc.priceMin === svc.priceMax
    ? `${svc.priceMin.toLocaleString()}원`
    : `${svc.priceMin.toLocaleString()}원~${svc.priceMax.toLocaleString()}원`;

  return (
    <Pressable className="__expert-svc-card" style={svcStyles.card} onPress={onPress}>
      <View style={svcStyles.left}>
        <View style={svcStyles.titleRow}>
          <Text style={svcStyles.title} numberOfLines={2}>{svc.title}</Text>
        </View>
        <View style={svcStyles.priceBadgeRow}>
          {isQuote ? (
            <View style={svcStyles.quoteBadge}>
              <Text style={svcStyles.quoteBadgeTxt}>견적요청</Text>
            </View>
          ) : (
            <View style={svcStyles.fixedBadge}>
              <Text style={svcStyles.fixedBadgeTxt}>정찰제</Text>
            </View>
          )}
          <Text style={svcStyles.price}>{rangeText}</Text>
          {isQuote && <Text style={svcStyles.priceQuote}>견적 후 확정</Text>}
        </View>
        {svc.description ? (
          <Text style={svcStyles.desc} numberOfLines={3}>
            {svc.description}
          </Text>
        ) : null}
        {svc.avgDays != null ? (
          <View style={svcStyles.durationRow}>
            <Feather name="clock" size={11} color="#AAA" />
            <Text style={svcStyles.durationText}>평균 {svc.avgDays}일 소요</Text>
          </View>
        ) : null}
        <Text style={svcStyles.reviewHint}>예약 {svc.reservationCount ?? 0}건</Text>
      </View>
      <View style={svcStyles.thumb}>
        {svc.imageUrl ? (
          <Image source={{ uri: svc.imageUrl }} style={svcStyles.thumbImg} />
        ) : (
          <View style={[svcStyles.thumbImg, svcStyles.thumbPlaceholder]} />
        )}
      </View>
    </Pressable>
  );
}

export default function ExpertDetailScreen() {
  const insets = useSafeAreaInsets();
  const { isDesktop } = useResponsive();
  const { expertId, tab } = useLocalSearchParams<{ expertId: string; tab?: string }>();
  const { itemCount } = useCart();

  const { token } = useAuth();
  const [expert, setExpert] = useState<ExpertDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState<TabKey>(
    tab === "reviews" ? "reviews" : tab === "info" ? "info" : "services"
  );
  const [liked, setLiked] = useState(false);
  const [favoriteCount, setFavoriteCount] = useState(0);
  const [favoriteLoading, setFavoriteLoading] = useState(false);
  const scrollY = useRef(new Animated.Value(0)).current;

  useFocusEffect(
    useCallback(() => {
      if (!expertId) return;
      setLoading(true);
      apiFetch<ExpertDetail>(`/experts/${expertId}`)
        .then((data) => {
          setExpert(data);
          setLiked(data.isFavorited ?? false);
          setFavoriteCount(data.favoriteCount ?? 0);
          saveRecentExpert(data);
        })
        .catch(() => {})
        .finally(() => setLoading(false));
    }, [expertId])
  );

  const handleToggleFavorite = async () => {
    if (!token) { router.push("/login"); return; }
    if (favoriteLoading) return;
    setFavoriteLoading(true);
    try {
      const res = await apiFetch<{ isFavorited: boolean; favoriteCount: number }>(
        `/experts/${expertId}/favorite`,
        { method: "POST" }
      );
      setLiked(res.isFavorited);
      setFavoriteCount(res.favoriteCount);
    } catch {}
    finally { setFavoriteLoading(false); }
  };

  const [chatLoading, setChatLoading] = useState(false);
  const handleStartChat = async () => {
    if (!token) { router.push("/login"); return; }
    if (!expert || chatLoading) return;
    setChatLoading(true);
    try {
      const room = await apiFetch<{ id: number }>(
        "/chat/rooms",
        { method: "POST", body: JSON.stringify({ expertId: expert.id }) }
      );
      if (isDesktop) {
        router.push({ pathname: "/(tabs)/reservations", params: { tab: "문의", chatRoomId: String(room.id) } } as never);
      } else {
        router.push(`/chat/${room.id}`);
      }
    } catch {}
    finally { setChatLoading(false); }
  };

  const headerOpacity = scrollY.interpolate({
    inputRange: [HERO_H - 80, HERO_H - 20],
    outputRange: [0, 1],
    extrapolate: "clamp",
  });

  if (loading) {
    return (
      <View style={styles.loadingContainer}>
        <ActivityIndicator color={PRIMARY} size="large" />
      </View>
    );
  }

  if (!expert) {
    return (
      <View style={styles.loadingContainer}>
        <Text style={{ color: "#AAA" }}>전문가를 찾을 수 없습니다</Text>
        <Pressable onPress={() => router.back()} style={{ marginTop: 16 }}>
          <Text style={{ color: PRIMARY }}>뒤로 가기</Text>
        </Pressable>
      </View>
    );
  }

  const careerYears = expert.careerYears ?? 1;
  const businessHours = parseHours(expert.businessHoursJson ?? null);

  const tabs: { key: TabKey; label: string }[] = [
    { key: "info", label: "전문가 정보" },
    { key: "services", label: "제공 서비스" },
    {
      key: "reviews",
      label: `리뷰${expert.reviewCount > 0 ? `(${expert.reviewCount > 999 ? "999+" : expert.reviewCount})` : ""}`,
    },
  ];

  const reviewServiceTags = expert.services.slice(0, 2).map((s) => s.title);

  const centeredStyle = isDesktop
    ? { flex: 1, alignSelf: "center" as const, width: "100%" as DimensionValue, maxWidth: CONTENT_MAX_WIDTH }
    : { flex: 1 };

  /* ─── DESKTOP 2-column layout ─── */
  if (isDesktop) {
    return (
      <DesktopShell noPad scrollable={false} backgroundColor="#F0F2F5">
        <View style={expertDeskStyles.outer}>
          {/* LEFT: Profile panel */}
          <ScrollView
            style={expertDeskStyles.left}
            showsVerticalScrollIndicator={false}
            contentContainerStyle={{ paddingBottom: 40 }}
          >
            {/* Green hero banner */}
            <View style={expertDeskStyles.heroBanner}>
              <View style={expertDeskStyles.heroDots} />
            </View>

            {/* Avatar overlapping banner */}
            <View style={expertDeskStyles.avatarWrap}>
              <View style={expertDeskStyles.avatarRing}>
                {expert.profileImageUrl ? (
                  <Image source={{ uri: expert.profileImageUrl }} style={expertDeskStyles.avatar} resizeMode="cover" />
                ) : (
                  <View style={[expertDeskStyles.avatar, expertDeskStyles.avatarPlaceholder]}>
                    <Feather name="user" size={44} color="#CCC" />
                  </View>
                )}
              </View>
            </View>

            {/* Body (padded) */}
            <View style={expertDeskStyles.profileBody}>
              {/* Name + shop */}
              <Text style={expertDeskStyles.name}>{expert.name} 전문가</Text>
              {expert.shop && (
                <Pressable
                  className="__expert-shop-link"
                  style={expertDeskStyles.shopRow}
                  onPress={() => expert.shop?.id && router.push(`/shop/${expert.shop.id}`)}
                >
                  <PngIcon name="shop" size={12} color={PRIMARY} />
                  <Text style={expertDeskStyles.shopName} numberOfLines={1}>{expert.shop.name}</Text>
                </Pressable>
              )}

              {/* Stats row */}
              <View style={expertDeskStyles.statsRow}>
                <View style={expertDeskStyles.statItem}>
                  <Text style={expertDeskStyles.statVal}>{careerYears}년</Text>
                  <Text style={expertDeskStyles.statLabel}>경력</Text>
                </View>
                <View style={expertDeskStyles.statDivider} />
                <View style={expertDeskStyles.statItem}>
                  <Text style={expertDeskStyles.statVal}>
                    {expert.avgRating != null ? expert.avgRating.toFixed(1) : "-"}
                  </Text>
                  <Text style={expertDeskStyles.statLabel}>평점</Text>
                </View>
                <View style={expertDeskStyles.statDivider} />
                <View style={expertDeskStyles.statItem}>
                  <Text style={expertDeskStyles.statVal}>
                    {expert.reviewCount > 999 ? "999+" : expert.reviewCount}
                  </Text>
                  <Text style={expertDeskStyles.statLabel}>리뷰</Text>
                </View>
              </View>

              {/* Action buttons: 문의 + 찜 */}
              <View style={expertDeskStyles.actionRow}>
                <Pressable
                  className="__expert-chat-btn"
                  style={[expertDeskStyles.chatBtn, chatLoading && { opacity: 0.6 }]}
                  onPress={handleStartChat}
                  disabled={chatLoading}
                >
                  <PngIcon name="inquiry" size={16} color="#fff" />
                  <Text style={expertDeskStyles.chatBtnText}>{chatLoading ? "연결 중..." : "문의하기"}</Text>
                </Pressable>
                <Pressable
                  style={[expertDeskStyles.favBtn, liked && expertDeskStyles.favBtnActive, favoriteLoading && { opacity: 0.5 }]}
                  onPress={handleToggleFavorite}
                  disabled={favoriteLoading}
                >
                  <PngIcon name={liked ? "heart" : "heart-outline"} size={20} color={liked ? "#FF3B5C" : "#999"} />
                  <Text style={[expertDeskStyles.favBtnText, liked && { color: "#FF3B5C" }]}>{favoriteCount}</Text>
                </Pressable>
              </View>

              {/* Bio */}
              {expert.bio ? (
                <View style={expertDeskStyles.section}>
                  <View style={expertDeskStyles.sectionTitleRow}>
                    <View style={expertDeskStyles.sectionAccent} />
                    <Text style={expertDeskStyles.sectionTitle}>전문가 소개</Text>
                  </View>
                  <Text style={expertDeskStyles.bioText}>{expert.bio}</Text>
                </View>
              ) : null}

              {/* Specialties */}
              {expert.specialties.length > 0 && (
                <View style={expertDeskStyles.tagRow}>
                  {expert.specialties.map((s, i) => (
                    <View key={i} style={expertDeskStyles.tag}>
                      <Text style={expertDeskStyles.tagText}>{s}</Text>
                    </View>
                  ))}
                </View>
              )}

              {/* Location */}
              {expert.shop && (
                <View style={expertDeskStyles.section}>
                  <View style={expertDeskStyles.sectionTitleRow}>
                    <View style={expertDeskStyles.sectionAccent} />
                    <Text style={expertDeskStyles.sectionTitle}>위치</Text>
                  </View>
                  <MapPlaceholder
                    lat={expert.shop.lat ?? null}
                    lng={expert.shop.lng ?? null}
                    shopName={expert.shop.name ?? ""}
                  />
                  <View style={expertDeskStyles.locationNameRow}>
                    <PngIcon name="shop" size={12} color={PRIMARY} />
                    <Text style={expertDeskStyles.locationName}>{expert.shop.name}</Text>
                  </View>
                  {expert.shop.address ? (
                    <Text style={expertDeskStyles.locationAddress}>{expert.shop.address}</Text>
                  ) : null}
                </View>
              )}

              {/* Business hours */}
              <View style={expertDeskStyles.section}>
                <View style={expertDeskStyles.sectionTitleRow}>
                  <View style={expertDeskStyles.sectionAccent} />
                  <Text style={expertDeskStyles.sectionTitle}>영업시간</Text>
                </View>
                <View style={styles.hoursTable}>
                  {DAYS.map((day, i) => (
                    <View key={day} style={styles.hoursRow}>
                      <Text style={styles.hoursDay}>{day}</Text>
                      <Text style={[styles.hoursTime, businessHours[i] === "휴무" && styles.hoursOff]}>
                        {businessHours[i]}
                      </Text>
                    </View>
                  ))}
                </View>
              </View>
            </View>
          </ScrollView>

          {/* RIGHT: Services + Reviews */}
          <ScrollView
            style={expertDeskStyles.right}
            showsVerticalScrollIndicator={false}
            contentContainerStyle={{ paddingHorizontal: 28, paddingTop: 28, paddingBottom: 40 }}
          >
            {/* Services header */}
            <View style={expertDeskStyles.rightSectionHeader}>
              <View style={expertDeskStyles.rightSectionAccent} />
              <Text style={expertDeskStyles.rightSectionTitle}>제공 서비스</Text>
              {expert.services.length > 0 && (
                <View style={expertDeskStyles.rightSectionBadge}>
                  <Text style={expertDeskStyles.rightSectionBadgeTxt}>{expert.services.length}</Text>
                </View>
              )}
            </View>
            {expert.services.length === 0 ? (
              <View style={styles.emptyBox}>
                <Feather name="tool" size={36} color="#CCC" />
                <Text style={styles.emptyText}>등록된 서비스가 없습니다</Text>
              </View>
            ) : (
              <View style={styles.serviceList}>
                {expert.services.map((svc) => (
                  <ServiceCard
                    key={svc.id}
                    svc={svc}
                    onPress={() => router.push(`/service/${svc.id}?expertId=${expert.id}`)}
                  />
                ))}
              </View>
            )}

            <View style={expertDeskStyles.rightSectionDivider} />

            {/* Reviews header */}
            <View style={expertDeskStyles.rightSectionHeader}>
              <View style={expertDeskStyles.rightSectionAccent} />
              <Text style={expertDeskStyles.rightSectionTitle}>리뷰</Text>
              {expert.reviewCount > 0 && (
                <View style={expertDeskStyles.rightSectionBadge}>
                  <Text style={expertDeskStyles.rightSectionBadgeTxt}>
                    {expert.reviewCount > 999 ? "999+" : expert.reviewCount}
                  </Text>
                </View>
              )}
            </View>
            {expert.reviews.length === 0 ? (
              <View style={styles.emptyBox}>
                <Feather name="message-square" size={36} color="#CCC" />
                <Text style={styles.emptyText}>아직 리뷰가 없습니다</Text>
              </View>
            ) : (
              <View style={styles.reviewList}>
                {expert.reviews.map((r) => (
                  <ReviewCard key={r.id} review={r} serviceTags={reviewServiceTags} />
                ))}
              </View>
            )}
          </ScrollView>
        </View>
      </DesktopShell>
    );
  }

  /* ─── MOBILE layout ─── */
  return (
    <View style={styles.container}>
      <View style={centeredStyle}>
      <Animated.View
        style={[styles.stickyHeader, { paddingTop: insets.top, opacity: headerOpacity }]}
        pointerEvents="none"
      >
        <Text style={styles.stickyTitle} numberOfLines={1}>
          {expert.name} 전문가
        </Text>
      </Animated.View>

      <View style={[styles.overlayButtons, { top: insets.top + 8 }]}>
        <Pressable onPress={() => router.back()} style={styles.overlayBtn}>
          <PngIcon name="chevron-left" size={24} color="#fff" />
        </Pressable>
        <View style={styles.overlayRight}>
          <Pressable style={styles.overlayBtn}>
            <PngIcon name="search" size={20} color="#fff" />
          </Pressable>
          <Pressable style={styles.overlayBtn} onPress={handleToggleFavorite} disabled={favoriteLoading}>
            <PngIcon name={liked ? "heart" : "heart-outline"} size={20} color={liked ? "#FF3B5C" : "#fff"} />
          </Pressable>
          <Pressable style={styles.overlayBtn} onPress={() => router.push("/cart")}>
            <PngIcon name="cart" size={20} color="#fff" />
            {itemCount > 0 && (
              <View style={styles.badge}>
                <Text style={styles.badgeText}>{itemCount}</Text>
              </View>
            )}
          </Pressable>
        </View>
      </View>

      <Animated.ScrollView
        showsVerticalScrollIndicator={false}
        onScroll={Animated.event(
          [{ nativeEvent: { contentOffset: { y: scrollY } } }],
          { useNativeDriver: false }
        )}
        scrollEventThrottle={16}
      >
        <View style={styles.hero}>
          {expert.profileImageUrl ? (
            <Image source={{ uri: expert.profileImageUrl }} style={styles.heroImg} resizeMode="cover" />
          ) : (
            <View style={[styles.heroImg, styles.heroPlaceholder]}>
              <Feather name="user" size={64} color="#CCC" />
            </View>
          )}
        </View>

        <View style={styles.contentCard}>
          <View style={styles.shopRow}>
            <Pressable
              style={styles.shopLeft}
              onPress={() => expert.shop?.id && router.push(`/shop/${expert.shop.id}`)}
              disabled={!expert.shop?.id}
            >
              <PngIcon name="shop" size={13} color={PRIMARY} />
              <Text style={[styles.shopName, !!expert.shop?.id && styles.shopNameLink]} numberOfLines={1}>
                {expert.shop?.name ?? "독립 전문가"}
              </Text>
              {expert.shop?.id && <Feather name="chevron-right" size={13} color={PRIMARY} />}
            </Pressable>
            <View style={styles.distanceRow}>
              <PngIcon name="map-pin" size={12} color="#888" />
              <Text style={styles.distanceText}>1.3km</Text>
            </View>
          </View>

          <View style={styles.expertRow}>
            <View style={{ flex: 1 }}>
              <Text style={styles.expertName}>{expert.name} 전문가</Text>
              <View style={styles.metaRow}>
                <Text style={styles.metaText}>총 경력 {careerYears}년</Text>
                <Text style={styles.metaDot}>·</Text>
                <PngIcon name="star" size={13} color={PRIMARY} />
                <Text style={styles.metaText}>
                  {expert.avgRating != null ? expert.avgRating.toFixed(1) : "신규"}
                  {expert.reviewCount > 0 && (
                    <Text style={styles.metaGray}>
                      {" "}({expert.reviewCount > 999 ? "999+" : expert.reviewCount})
                    </Text>
                  )}
                </Text>
                <Text style={styles.metaDot}>·</Text>
                <Pressable
                  style={styles.heartRow}
                  onPress={handleToggleFavorite}
                  disabled={favoriteLoading}
                >
                  <PngIcon name={liked ? "heart" : "heart-outline"} size={13} color={liked ? "#FF3B5C" : "#CCC"} />
                  <Text style={[styles.metaText, liked && { color: "#FF3B5C" }]}>{favoriteCount}</Text>
                </Pressable>
              </View>
            </View>
            <Pressable
              style={[styles.inquiryBtn, chatLoading && { opacity: 0.6 }]}
              onPress={handleStartChat}
              disabled={chatLoading}
            >
              <Text style={styles.inquiryText}>{chatLoading ? "연결 중..." : "문의"}</Text>
              <PngIcon name="inquiry" size={14} color="#fff" />
            </Pressable>
          </View>

          <View style={styles.tabBar}>
            {tabs.map((tab) => (
              <Pressable key={tab.key} style={styles.tabItem} onPress={() => setActiveTab(tab.key)}>
                <Text style={[styles.tabLabel, activeTab === tab.key && styles.tabLabelActive]}>
                  {tab.label}
                </Text>
                {activeTab === tab.key && <View style={styles.tabUnderline} />}
              </Pressable>
            ))}
          </View>
        </View>

        <View style={styles.tabContent}>

          {activeTab === "info" && (
            <View style={styles.infoContainer}>
              <View style={styles.infoSection}>
                <Text style={styles.infoSectionTitle}>전문가 소개</Text>
                {expert.bio ? (
                  <Text style={styles.bioText}>{expert.bio}</Text>
                ) : (
                  <Text style={styles.emptyText}>소개가 없습니다</Text>
                )}
                {expert.specialties.length > 1 && (
                  <View style={styles.tagRow}>
                    {expert.specialties.map((s, i) => (
                      <View key={i} style={styles.tag}>
                        <Text style={styles.tagText}>{s}</Text>
                      </View>
                    ))}
                  </View>
                )}
              </View>

              <View style={styles.divider} />

              <View style={styles.infoSection}>
                <Text style={styles.infoSectionTitle}>위치</Text>
                <MapPlaceholder
                  lat={expert.shop?.lat ?? null}
                  lng={expert.shop?.lng ?? null}
                  shopName={expert.shop?.name ?? ""}
                />
                {expert.shop && (
                  <>
                    <View style={styles.locationNameRow}>
                      <PngIcon name="shop" size={14} color={PRIMARY} />
                      <Text style={styles.locationName}>{expert.shop.name}</Text>
                    </View>
                    {expert.shop.address ? (
                      <Text style={styles.locationAddress}>{expert.shop.address}</Text>
                    ) : null}
                  </>
                )}
              </View>

              <View style={styles.divider} />

              <View style={styles.infoSection}>
                <Text style={styles.infoSectionTitle}>영업시간</Text>
                <View style={styles.hoursTable}>
                  {DAYS.map((day, i) => (
                    <View key={day} style={styles.hoursRow}>
                      <Text style={styles.hoursDay}>{day}</Text>
                      <Text
                        style={[
                          styles.hoursTime,
                          businessHours[i] === "휴무" && styles.hoursOff,
                        ]}
                      >
                        {businessHours[i]}
                      </Text>
                    </View>
                  ))}
                </View>
              </View>
            </View>
          )}

          {activeTab === "services" && (
            <View style={styles.serviceList}>
              {expert.services.length === 0 ? (
                <View style={styles.emptyBox}>
                  <Feather name="tool" size={36} color="#CCC" />
                  <Text style={styles.emptyText}>등록된 서비스가 없습니다</Text>
                </View>
              ) : (
                expert.services.map((svc) => (
                  <ServiceCard
                    key={svc.id}
                    svc={svc}
                    onPress={() => router.push(`/service/${svc.id}?expertId=${expert.id}`)}
                  />
                ))
              )}
            </View>
          )}

          {activeTab === "reviews" && (
            <View style={styles.reviewList}>
              {expert.reviews.length === 0 ? (
                <View style={styles.emptyBox}>
                  <Feather name="message-square" size={36} color="#CCC" />
                  <Text style={styles.emptyText}>아직 리뷰가 없습니다</Text>
                </View>
              ) : (
                expert.reviews.map((r) => (
                  <ReviewCard key={r.id} review={r} serviceTags={reviewServiceTags} />
                ))
              )}
            </View>
          )}
        </View>

        <View style={{ height: 60 }} />
      </Animated.ScrollView>
      </View>
    </View>
  );
}

const svcStyles = StyleSheet.create({
  card: {
    flexDirection: "row",
    gap: hs(12),
    paddingVertical: vs(16),
    borderBottomWidth: 1,
    borderBottomColor: "#F2F3F5",
  },
  left: { flex: 1, gap: vs(4) },
  titleRow: { flexDirection: "row", alignItems: "center" },
  title: { fontSize: ms(15), fontWeight: "700", color: "#1A1A1A", flex: 1 },
  priceBadgeRow: { flexDirection: "row", alignItems: "center", gap: hs(6), marginTop: vs(2) },
  quoteBadge: { backgroundColor: "#E8F0FE", paddingHorizontal: hs(7), paddingVertical: vs(2), borderRadius: hs(6) },
  quoteBadgeTxt: { fontSize: ms(11), fontWeight: "700", color: "#1565C0" },
  fixedBadge: { backgroundColor: "#E8F7EE", paddingHorizontal: hs(7), paddingVertical: vs(2), borderRadius: hs(6) },
  fixedBadgeTxt: { fontSize: ms(11), fontWeight: "700", color: "#2DB25E" },
  price: { fontSize: ms(14), fontWeight: "600", color: "#1A1A1A" },
  priceQuote: { fontSize: ms(12), color: "#1565C0", fontWeight: "500" },
  desc: { fontSize: ms(13), color: "#777", lineHeight: ms(19) },
  durationRow: { flexDirection: "row", alignItems: "center", gap: hs(4) },
  durationText: { fontSize: ms(12), color: "#AAA" },
  reviewHint: { fontSize: ms(12), color: "#AAA", marginTop: vs(2) },
  thumb: { width: hs(80), justifyContent: "flex-start", paddingTop: vs(2) },
  thumbImg: { width: hs(80), height: hs(80), borderRadius: hs(8) },
  thumbPlaceholder: { backgroundColor: "#E8EAED" },
});

const revStyles = StyleSheet.create({
  card: {
    paddingVertical: vs(16),
    borderBottomWidth: 1,
    borderBottomColor: "#F2F3F5",
    gap: vs(8),
  },
  header: {
    flexDirection: "row",
    alignItems: "flex-start",
    justifyContent: "space-between",
  },
  userName: { fontSize: ms(14), fontWeight: "600", color: "#1A1A1A" },
  date: { fontSize: ms(12), color: "#AAA", marginTop: vs(2) },
  ratingRight: { flexDirection: "row", alignItems: "center", gap: hs(3) },
  ratingText: { fontSize: ms(13), fontWeight: "700", color: "#1A1A1A" },
  content: { fontSize: ms(14), color: "#555", lineHeight: ms(20) },
  tagRow: { flexDirection: "row", flexWrap: "wrap", gap: hs(6), marginTop: vs(4) },
  tag: {
    paddingHorizontal: hs(10),
    paddingVertical: vs(5),
    borderRadius: hs(20),
    backgroundColor: "#EAF6EE",
  },
  tagText: { fontSize: ms(12), color: PRIMARY, fontWeight: "500" },
  paidRow: { flexDirection: "row", alignItems: "center", gap: hs(4) },
  paidText: { fontSize: ms(12), color: "#888" },
  photoRow: { gap: hs(8) },
  photo: { width: hs(90), height: hs(90), borderRadius: hs(8), backgroundColor: "#E4E6EA" },
  photoCountBadge: {
    position: "absolute",
    bottom: vs(6),
    right: hs(6),
    flexDirection: "row",
    alignItems: "center",
    gap: hs(3),
    backgroundColor: "rgba(0,0,0,0.55)",
    borderRadius: hs(10),
    paddingHorizontal: hs(6),
    paddingVertical: vs(2),
  },
  photoCountText: { fontSize: ms(11), color: "#fff", fontWeight: "600" },
});

const lbStyles = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: "rgba(0,0,0,0.92)",
    justifyContent: "center",
    alignItems: "center",
  },
  closeBtn: {
    position: "absolute",
    right: hs(16),
    zIndex: 10,
  },
  closeBtnBg: {
    width: hs(36),
    height: hs(36),
    borderRadius: hs(18),
    backgroundColor: "rgba(255,255,255,0.18)",
    alignItems: "center",
    justifyContent: "center",
  },
  counter: {
    position: "absolute",
    alignSelf: "center",
    zIndex: 10,
  },
  counterText: {
    color: "rgba(255,255,255,0.8)",
    fontSize: ms(13),
    fontWeight: "500",
  },
  imgWrap: {
    width: "100%",
    height: "70%",
    justifyContent: "center",
    alignItems: "center",
  },
  fullImg: {
    width: "100%",
    height: "100%",
  },
  navBtn: {
    position: "absolute",
    top: "50%",
    zIndex: 10,
    marginTop: -vs(24),
  },
  navLeft: { left: hs(12) },
  navRight: { right: hs(12) },
  navBtnBg: {
    width: hs(44),
    height: hs(44),
    borderRadius: hs(22),
    backgroundColor: "rgba(255,255,255,0.18)",
    alignItems: "center",
    justifyContent: "center",
  },
  dotsRow: {
    position: "absolute",
    bottom: vs(36),
    flexDirection: "row",
    gap: hs(6),
    alignSelf: "center",
  },
  dot: {
    width: hs(6),
    height: hs(6),
    borderRadius: hs(3),
    backgroundColor: "rgba(255,255,255,0.35)",
  },
  dotActive: {
    backgroundColor: "#fff",
    width: hs(18),
  },
});

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: "#fff" },
  loadingContainer: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "#fff",
  },
  stickyHeader: {
    position: "absolute",
    top: 0,
    left: 0,
    right: 0,
    backgroundColor: "#fff",
    zIndex: 20,
    alignItems: "center",
    paddingBottom: vs(12),
    borderBottomWidth: 1,
    borderBottomColor: "#F2F3F5",
  },
  stickyTitle: { fontSize: ms(16), fontWeight: "700", color: "#1A1A1A" },
  overlayButtons: {
    position: "absolute",
    left: 0,
    right: 0,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: hs(8),
    zIndex: 30,
  },
  overlayBtn: {
    width: hs(38),
    height: hs(38),
    borderRadius: hs(19),
    backgroundColor: "rgba(0,0,0,0.28)",
    alignItems: "center",
    justifyContent: "center",
    position: "relative",
  },
  overlayRight: { flexDirection: "row", gap: hs(8) },
  badge: {
    position: "absolute",
    top: vs(2),
    right: hs(2),
    backgroundColor: "#FF3B30",
    borderRadius: hs(6),
    minWidth: hs(13),
    height: vs(13),
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: hs(2),
  },
  badgeText: { color: "#fff", fontSize: ms(8), fontWeight: "700" },
  hero: { width: SCREEN_W, height: HERO_H, backgroundColor: "#E8EAED" },
  heroImg: { width: "100%", height: "100%" },
  heroPlaceholder: { alignItems: "center", justifyContent: "center" },
  contentCard: {
    backgroundColor: "#fff",
    marginTop: -vs(16),
    borderTopLeftRadius: hs(20),
    borderTopRightRadius: hs(20),
    paddingTop: vs(20),
    paddingHorizontal: hs(20),
  },
  shopRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: vs(8),
  },
  shopLeft: { flexDirection: "row", alignItems: "center", gap: hs(5) },
  shopName: { fontSize: ms(13), fontWeight: "600", color: PRIMARY },
  shopNameLink: { textDecorationLine: "underline" },
  distanceRow: { flexDirection: "row", alignItems: "center", gap: hs(3) },
  distanceText: { fontSize: ms(12), color: "#888" },
  expertRow: {
    flexDirection: "row",
    alignItems: "flex-start",
    justifyContent: "space-between",
    gap: hs(12),
    marginBottom: vs(14),
  },
  expertName: { fontSize: ms(22), fontWeight: "800", color: "#1A1A1A", marginBottom: vs(6) },
  metaRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: hs(5),
    flexWrap: "wrap",
  },
  metaText: { fontSize: ms(13), fontWeight: "500", color: "#1A1A1A" },
  metaGray: { fontSize: ms(13), color: "#888" },
  metaDot: { fontSize: ms(13), color: "#CCC" },
  heartRow: { flexDirection: "row", alignItems: "center", gap: hs(3) },
  inquiryBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: hs(5),
    backgroundColor: PRIMARY,
    paddingHorizontal: hs(14),
    paddingVertical: vs(9),
    borderRadius: hs(8),
    marginTop: vs(4),
  },
  inquiryText: { color: "#fff", fontSize: ms(14), fontWeight: "600" },
  tabBar: {
    flexDirection: "row",
    borderBottomWidth: 1,
    borderBottomColor: "#EFEFEF",
    marginHorizontal: -hs(20),
    paddingHorizontal: hs(20),
  },
  tabItem: {
    paddingHorizontal: hs(8),
    paddingVertical: vs(12),
    marginRight: hs(16),
    position: "relative",
    alignItems: "center",
  },
  tabLabel: { fontSize: ms(14), fontWeight: "500", color: "#AAA" },
  tabLabelActive: { color: PRIMARY, fontWeight: "700" },
  tabUnderline: {
    position: "absolute",
    bottom: 0,
    left: 0,
    right: 0,
    height: 2,
    backgroundColor: PRIMARY,
    borderRadius: 1,
  },
  tabContent: { paddingHorizontal: hs(20) },
  serviceList: {},
  reviewList: {},

  infoContainer: { paddingTop: vs(8) },
  infoSection: { paddingVertical: vs(16), gap: vs(10) },
  infoSectionTitle: {
    fontSize: ms(15),
    fontWeight: "700",
    color: "#1A1A1A",
    marginBottom: vs(4),
  },
  bioText: {
    fontSize: ms(14),
    color: "#555",
    lineHeight: ms(22),
  },
  divider: { height: 1, backgroundColor: "#F2F3F5" },
  locationNameRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: hs(6),
    marginBottom: vs(4),
  },
  locationName: { fontSize: ms(14), fontWeight: "700", color: "#1A1A1A" },
  locationAddress: { fontSize: ms(13), color: "#777", lineHeight: ms(18) },
  hoursTable: { gap: vs(8) },
  hoursRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  hoursDay: { fontSize: ms(14), color: "#1A1A1A", width: hs(70) },
  hoursTime: { fontSize: ms(14), color: "#555", flex: 1, textAlign: "right" },
  hoursOff: { color: "#AAA", fontStyle: "italic" },

  tagRow: { flexDirection: "row", flexWrap: "wrap", gap: hs(8), marginTop: vs(4) },
  tag: {
    paddingHorizontal: hs(12),
    paddingVertical: vs(6),
    borderRadius: hs(20),
    backgroundColor: "#EAF6EE",
  },
  tagText: { fontSize: ms(13), color: PRIMARY, fontWeight: "500" },
  emptyBox: { alignItems: "center", paddingVertical: vs(60), gap: vs(12) },
  emptyText: { fontSize: ms(14), color: "#AAA", textAlign: "center" },
});

/* ─── Desktop-only styles ─── */
const expertDeskStyles = StyleSheet.create({
  outer: {
    flex: 1, flexDirection: "row",
    alignSelf: "center" as const, width: "100%", maxWidth: CONTENT_MAX_WIDTH,
    paddingHorizontal: 40, paddingTop: 32, paddingBottom: 40, gap: 24,
  },
  left: {
    width: 320,
    backgroundColor: "#fff",
    borderRadius: 24,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.08,
    shadowRadius: 20,
    elevation: 4,
    overflow: "hidden" as const,
    borderWidth: 1,
    borderColor: "rgba(0,0,0,0.04)",
  },
  right: {
    flex: 1,
    backgroundColor: "#fff",
    borderRadius: 24,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.08,
    shadowRadius: 20,
    elevation: 4,
    overflow: "hidden" as const,
    borderWidth: 1,
    borderColor: "rgba(0,0,0,0.04)",
  },

  /* Hero banner */
  heroBanner: {
    height: 90,
    backgroundColor: PRIMARY,
    position: "relative" as const,
  },
  heroDots: {
    position: "absolute" as const,
    right: 0, top: 0, bottom: 0,
    width: 120,
    opacity: 0.12,
    backgroundColor: "#fff",
    borderRadius: 60,
    transform: [{ scaleX: 2 }, { translateX: 40 }],
  },

  /* Avatar */
  avatarWrap: { alignItems: "center", marginTop: -44, marginBottom: 8 },
  avatarRing: {
    width: 92, height: 92, borderRadius: 46,
    backgroundColor: "#fff",
    alignItems: "center", justifyContent: "center",
    shadowColor: "#000", shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.12, shadowRadius: 8, elevation: 3,
  },
  avatar: { width: 82, height: 82, borderRadius: 41, backgroundColor: "#E8EAED" },
  avatarPlaceholder: { alignItems: "center", justifyContent: "center" },

  /* Profile body (padded) */
  profileBody: { paddingHorizontal: 20, paddingBottom: 8 },
  name: { fontSize: 22, fontWeight: "800" as const, color: "#1A1A1A", textAlign: "center", marginBottom: 4, letterSpacing: -0.4 },
  shopRow: { flexDirection: "row", alignItems: "center", gap: 5, justifyContent: "center", marginBottom: 16 },
  shopName: { fontSize: 13, color: PRIMARY, fontWeight: "600" as const },

  statsRow: {
    flexDirection: "row", alignItems: "center",
    backgroundColor: "#F4FBF7", borderRadius: 14,
    paddingVertical: 14, marginBottom: 16,
  },
  statItem: { flex: 1, alignItems: "center", gap: 3 },
  statVal: { fontSize: 17, fontWeight: "800" as const, color: PRIMARY },
  statLabel: { fontSize: 11, color: "#888", fontWeight: "500" as const },
  statDivider: { width: 1, height: 28, backgroundColor: "#D6EEE3" },

  actionRow: {
    flexDirection: "row", alignItems: "center", gap: 10, marginBottom: 20,
  },
  chatBtn: {
    flex: 1, flexDirection: "row", alignItems: "center", justifyContent: "center",
    gap: 8, backgroundColor: PRIMARY, borderRadius: 14, height: 50,
    shadowColor: PRIMARY, shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.32, shadowRadius: 10, elevation: 3,
  },
  chatBtnText: { color: "#fff", fontSize: 15, fontWeight: "700" as const, letterSpacing: -0.2 },
  favBtn: {
    width: 56, height: 50, borderRadius: 14, borderWidth: 1.5,
    borderColor: "#E2E2E2", backgroundColor: "#FAFAFA",
    alignItems: "center", justifyContent: "center", gap: 2,
  },
  favBtnActive: { borderColor: "#FFCDD2", backgroundColor: "#FFF5F6" },
  favBtnText: { fontSize: 11, color: "#999", fontWeight: "600" as const },

  section: { marginTop: 18, marginBottom: 6 },
  sectionTitleRow: { flexDirection: "row", alignItems: "center", gap: 8, marginBottom: 10 },
  sectionAccent: { width: 3, height: 16, backgroundColor: PRIMARY, borderRadius: 2 },
  sectionTitle: { fontSize: 14, fontWeight: "700" as const, color: "#1A1A1A" },
  bioText: { fontSize: 13, color: "#555", lineHeight: 21 },
  tagRow: { flexDirection: "row", flexWrap: "wrap", gap: 6, marginBottom: 16, marginTop: 4 },
  tag: { paddingHorizontal: 10, paddingVertical: 5, borderRadius: 20, backgroundColor: "#EAF6EE", borderWidth: 1, borderColor: "#C8EDD8" },
  tagText: { fontSize: 12, color: PRIMARY, fontWeight: "600" as const },
  locationNameRow: { flexDirection: "row", alignItems: "center", gap: 5, marginTop: 10, marginBottom: 3 },
  locationName: { fontSize: 13, fontWeight: "700" as const, color: "#1A1A1A" },
  locationAddress: { fontSize: 12, color: "#888", lineHeight: 18 },

  /* Right panel */
  rightSectionHeader: {
    flexDirection: "row", alignItems: "center",
    gap: 10, marginBottom: 18,
  },
  rightSectionAccent: { width: 4, height: 20, backgroundColor: PRIMARY, borderRadius: 2 },
  rightSectionTitle: { fontSize: 18, fontWeight: "800" as const, color: "#1A1A1A", flex: 1, letterSpacing: -0.3 },
  rightSectionBadge: {
    paddingHorizontal: 9, paddingVertical: 3,
    borderRadius: 20, backgroundColor: "#EAF6EE",
  },
  rightSectionBadgeTxt: { fontSize: 12, fontWeight: "700" as const, color: PRIMARY },
  rightSectionDivider: { height: 1, backgroundColor: "#F2F3F5", marginVertical: 28 },
});
