import React, { useCallback, useState } from "react";
import { useFocusEffect } from "expo-router";
import {
  ActivityIndicator,
  Image,
  Platform,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  useWindowDimensions,
  View,
} from "react-native";
import { ms, hs, vs } from "@/lib/scale";
import { router } from "expo-router";
import { Feather } from "@expo/vector-icons";
import { useLoginModal } from "@/contexts/LoginModalContext";
import { PngIcon } from "@/components/PngIcon";
import { TabHeader } from "@/components/TabHeader";
import { LoginGate } from "@/components/LoginGate";

import { useSafeAreaInsets } from "react-native-safe-area-context";
import { apiFetch } from "@/lib/api";
import { useAuth } from "@/contexts/AuthContext";
import { haversineKm, formatDistance } from "@/lib/distance";
import { useResponsive, CONTENT_MAX_WIDTH } from "@/lib/responsive";
import { DesktopShell } from "@/components/desktop/DesktopShell";
import { DesktopPageHeader } from "@/components/desktop/DesktopPageHeader";
import { D_TOKENS } from "@/lib/desktopStyles";

const PRIMARY = "#2DB25E";
import { getOrigin } from "@/lib/api";
const BASE_URL = getOrigin();
const EXPERT_PLACEHOLDER = require("../../assets/images/icon-profile-placeholder.png");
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
  const { isDesktop } = useResponsive();
  const { width: screenWidth } = useWindowDimensions();
  // 96 = container paddingHorizontal*2, 32 = grid gap*2 for 3 columns, 4 = safety buffer
  const favCardWidth = Math.floor((Math.min(screenWidth, CONTENT_MAX_WIDTH) - 96 - 32 - 4) / 3);
  const { openLoginModal } = useLoginModal();

  const [favorites, setFavorites] = useState<FavoriteShop[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [activeTab, setActiveTab] = useState<ServiceTab>("수선/수리");
  const [selectedCat, setSelectedCat] = useState<Category | null>(null);
  const [userLat, setUserLat] = useState<number | null>(null);
  const [userLng, setUserLng] = useState<number | null>(null);

  const [isFocused, setIsFocused] = useState(true);
  useFocusEffect(
    useCallback(() => {
      setIsFocused(true);
      return () => setIsFocused(false);
    }, [])
  );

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
      const data = await apiFetch<{ addresses: { address: string; lat: number | null; lng: number | null; isPrimary: boolean }[] }>("/my/addresses");
      const primary = (data.addresses || []).find((a) => a.isPrimary) || data.addresses?.[0] || null;
      if (primary) {
        if (primary.lat != null && primary.lng != null) {
          setUserLat(primary.lat);
          setUserLng(primary.lng);
        }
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
    return true;
  });

  if (isDesktop) {
    if (!token) {
      return (
        <DesktopShell isFocused={isFocused} backgroundColor="#F0F2F5" noPad scrollable={false}>
          <View style={dFavLogin.wrap}>
            <View style={dFavLogin.box}>
              <View style={dFavLogin.iconWrap}><Feather name="heart" size={28} color={PRIMARY} /></View>
              <Text style={dFavLogin.title}>{"찜한 수선집과\n전문가를 모아보세요"}</Text>
              <Text style={dFavLogin.sub}>{"마음에 드는 수선집과 전문가를\n로그인 후 저장할 수 있어요"}</Text>
              <Pressable style={dFavLogin.btn} onPress={openLoginModal}>
                <Text style={dFavLogin.btnTxt}>로그인하기</Text>
              </Pressable>
            </View>
          </View>
        </DesktopShell>
      );
    }

    return (
      <DesktopShell isFocused={isFocused} backgroundColor="#F0F2F5" noPad scrollable={false}>
        <ScrollView
          showsVerticalScrollIndicator={false}
          refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={PRIMARY} />}
          contentContainerStyle={{ paddingBottom: 60 }}
        >
          <View style={dFav.container}>
            {/* 페이지 헤더 */}
            <DesktopPageHeader
              icon="heart"
              title="찜 목록"
              subtitle="마음에 드는 수선집과 전문가를 저장하세요"
              right={
                (filtered.length + expertFavs.length) > 0 ? (
                  <View style={dFav.totalBadge}>
                    <Text style={dFav.totalBadgeTxt}>총 {filtered.length + expertFavs.length}개</Text>
                  </View>
                ) : undefined
              }
            />

            {/* 서비스 탭 + 카테고리 필터 */}
            <View style={dFav.filterBar}>
              <View style={dFav.tabRow}>
                {SERVICE_TABS.map((tab) => (
                  <Pressable
                    key={tab}
                    style={[dFav.tabBtn, activeTab === tab && dFav.tabBtnActive]}
                    onPress={() => { setActiveTab(tab); setSelectedCat(null); }}
                  >
                    <Text style={[dFav.tabBtnTxt, activeTab === tab && dFav.tabBtnTxtActive]}>{tab}</Text>
                  </Pressable>
                ))}
              </View>
              <View style={dFav.filterDivider} />
              <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={dFav.chipRow}>
                {CATEGORIES.map((cat) => {
                  const active = selectedCat === cat;
                  return (
                    <Pressable
                      key={cat}
                      style={[dFav.chip, active && dFav.chipActive]}
                      onPress={() => setSelectedCat((prev) => (prev === cat ? null : cat))}
                    >
                      <Text style={[dFav.chipTxt, active && dFav.chipTxtActive]}>{cat}</Text>
                    </Pressable>
                  );
                })}
              </ScrollView>
            </View>

            {loading ? (
              <ActivityIndicator color={PRIMARY} style={{ marginTop: 80 }} />
            ) : (filtered.length === 0 && expertFavs.length === 0) ? (
              <View style={dFav.emptyBox}>
                <View style={dFav.emptyIconWrap}>
                  <Feather name="heart" size={32} color="#D1D5DB" />
                </View>
                <Text style={dFav.emptyTitle}>아직 찜한 곳이 없어요</Text>
                <Text style={dFav.emptySub}>마음에 드는 수선집을 찜해보세요</Text>
              </View>
            ) : (
              <>
                {/* 수선집 그리드 */}
                {filtered.length > 0 && (
                  <>
                    <View style={dFav.sectionHeader}>
                      <Text style={dFav.sectionTitle}>찜한 수선집</Text>
                      <View style={dFav.sectionCountBadge}>
                        <Text style={dFav.sectionCount}>{filtered.length}</Text>
                      </View>
                    </View>
                    <View style={dFav.grid}>
                      {filtered.map((fav) => (
                        <DesktopShopCard
                          key={fav.id}
                          fav={fav}
                          onDelete={() => handleUnfavorite(fav.id)}
                          userLat={userLat}
                          userLng={userLng}
                          cardWidth={favCardWidth}
                        />
                      ))}
                    </View>
                  </>
                )}

                {/* 전문가 그리드 */}
                {expertFavs.length > 0 && (
                  <>
                    <View style={[dFav.sectionHeader, filtered.length > 0 && { marginTop: 36 }]}>
                      <Text style={dFav.sectionTitle}>찜한 전문가</Text>
                      <View style={dFav.sectionCountBadge}>
                        <Text style={dFav.sectionCount}>{expertFavs.length}</Text>
                      </View>
                    </View>
                    <View style={dFav.grid}>
                      {expertFavs.map((fav) => (
                        <DesktopExpertCard
                          key={fav.id}
                          fav={fav}
                          onDelete={() => handleUnfavorite(fav.id)}
                          cardWidth={favCardWidth}
                        />
                      ))}
                    </View>
                  </>
                )}
              </>
            )}
          </View>
        </ScrollView>
      </DesktopShell>
    );
  }

  if (!token) {
    return (
      <View style={[styles.root, { paddingTop: insets.top }]}>
        <TabHeader title="찜" />
        <LoginGate
          iconName="heart"
          title={"로그인하고 관심 업장을\n저장해보세요"}
          subtitle={"찜한 수선집과 전문가를 한 곳에서\n편리하게 모아볼 수 있어요"}
          features={[
            { icon: "heart", text: "수선집·전문가 찜 목록 관리" },
            { icon: "bell", text: "찜한 업장 업데이트 알림 수신" },
            { icon: "filter", text: "카테고리별 필터 검색" },
          ]}
        />
      </View>
    );
  }

  const isEmpty = filtered.length === 0 && expertFavs.length === 0;

  return (
    <View style={[styles.root, { paddingTop: insets.top }]}>
      <TabHeader title="찜" />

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
        contentContainerStyle={[styles.listContent, { paddingBottom: insets.bottom + 100 }]}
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

function DesktopShopCard({ fav, onDelete, userLat, userLng, cardWidth }: { fav: FavoriteShop; onDelete: () => void; userLat: number | null; userLng: number | null; cardWidth?: number }) {
  const shop = fav.shop!;
  const allImgs = [getImageUrl(shop.imageUrl), ...(shop.galleryImages ?? []).map(getImageUrl)].filter(Boolean) as string[];
  const mainImg = allImgs[0] ?? null;
  const distText =
    userLat != null && userLng != null && shop.lat != null && shop.lng != null
      ? formatDistance(haversineKm(userLat, userLng, shop.lat, shop.lng))
      : null;

  return (
    <Pressable style={[dFav.card, cardWidth ? { width: cardWidth } : undefined]} onPress={() => router.push(`/shop/${shop.id}`)}>
      <View style={dFav.cardImgWrap}>
        {mainImg ? (
          <Image source={{ uri: mainImg }} style={dFav.cardImg} resizeMode="cover" />
        ) : (
          <View style={[dFav.cardImg, { alignItems: "center", justifyContent: "center", backgroundColor: "#EBEBEB" }]}>
            <Feather name="home" size={28} color="#CCC" />
          </View>
        )}
        <Pressable
          style={dFav.heartOverlay}
          onPress={(e) => { e.stopPropagation?.(); onDelete(); }}
          hitSlop={8}
        >
          <PngIcon name="heart" size={18} color="#FF3B5C" />
        </Pressable>
      </View>
      <View style={dFav.cardBody}>
        <Text style={dFav.cardName} numberOfLines={1}>{shop.name}</Text>
        <View style={dFav.cardMeta}>
          <PngIcon name="star" size={11} color={PRIMARY} />
          <Text style={dFav.cardRating}> {shop.rating?.toFixed(1) ?? "0.0"}</Text>
          <Text style={dFav.cardReview}> ({shop.reviewCount ?? 0})</Text>
        </View>
        {(shop.region || shop.address) && (
          <View style={dFav.cardLocRow}>
            <PngIcon name="map-pin" size={10} color="#BBB" />
            <Text style={dFav.cardLoc} numberOfLines={1}>{shop.region ?? shop.address}</Text>
            {distText && <Text style={dFav.cardDist}> · {distText}</Text>}
          </View>
        )}
        {(shop.serviceTags ?? []).length > 0 && (
          <View style={dFav.tagRow}>
            {shop.serviceTags.slice(0, 2).map((t) => (
              <View key={t} style={dFav.tag}><Text style={dFav.tagTxt}>{t}</Text></View>
            ))}
          </View>
        )}
      </View>
    </Pressable>
  );
}

function DesktopExpertCard({ fav, onDelete, cardWidth }: { fav: FavoriteShop; onDelete: () => void; cardWidth?: number }) {
  const expert = fav.expert!;
  const imgSrc = expert.profileImageUrl ? { uri: expert.profileImageUrl } : null;
  return (
    <Pressable style={[dFav.card, cardWidth ? { width: cardWidth } : undefined]} onPress={() => router.push(`/expert/${expert.id}`)}>
      <View style={dFav.cardImgWrap}>
        <Image source={imgSrc ?? EXPERT_PLACEHOLDER} style={[dFav.cardImg, { borderRadius: 12 }]} resizeMode="cover" />
        <Pressable
          style={dFav.heartOverlay}
          onPress={(e) => { e.stopPropagation?.(); onDelete(); }}
          hitSlop={8}
        >
          <PngIcon name="heart" size={18} color={PRIMARY} />
        </Pressable>
      </View>
      <View style={dFav.cardBody}>
        <Text style={dFav.cardName}>{expert.name} 전문가</Text>
        {(expert.specialties ?? []).length > 0 && (
          <View style={dFav.tagRow}>
            {expert.specialties.slice(0, 3).map((s) => (
              <View key={s} style={dFav.tag}><Text style={dFav.tagTxt}>{s}</Text></View>
            ))}
          </View>
        )}
      </View>
    </Pressable>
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

const dFav = StyleSheet.create({
  container: {
    maxWidth: CONTENT_MAX_WIDTH,
    alignSelf: "center",
    width: "100%",
    paddingHorizontal: 48,
    paddingTop: 40,
  },

  /* ── 페이지 헤더 ── */
  pageHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: 24,
  },
  pageTitleRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 14,
  },
  pageTitleIcon: {
    width: 48,
    height: 48,
    borderRadius: 14,
    backgroundColor: D_TOKENS.iconBg,
    alignItems: "center",
    justifyContent: "center",
  },
  pageTitle: {
    fontSize: 24,
    fontWeight: "800",
    color: D_TOKENS.headline,
    letterSpacing: -0.5,
    marginBottom: 2,
  },
  pageSubtitle: {
    fontSize: 14,
    color: D_TOKENS.sub,
  },
  totalBadge: {
    backgroundColor: "#ECFDF5",
    paddingHorizontal: 14,
    paddingVertical: 7,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: "#BBF7D0",
  },
  totalBadgeTxt: {
    fontSize: 14,
    fontWeight: "600",
    color: PRIMARY,
  },

  /* ── 필터 바 ── */
  filterBar: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#fff",
    borderRadius: 16,
    borderWidth: 1,
    borderColor: "#E4E7EC",
    paddingHorizontal: 20,
    paddingVertical: 14,
    marginBottom: 28,
    gap: 16,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.04,
    shadowRadius: 4,
  },
  filterDivider: {
    width: 1,
    height: 24,
    backgroundColor: "#E4E7EC",
    flexShrink: 0,
  },
  tabRow: {
    flexDirection: "row",
    gap: 4,
    flexShrink: 0,
  },
  tabBtn: {
    paddingHorizontal: 16,
    paddingVertical: 7,
    borderRadius: 20,
    backgroundColor: "#F3F4F6",
  },
  tabBtnActive: { backgroundColor: PRIMARY },
  tabBtnTxt: { fontSize: 14, fontWeight: "500", color: "#6B7280" },
  tabBtnTxtActive: { color: "#fff", fontWeight: "700" },
  chipRow: {
    gap: 8,
    flexDirection: "row",
    alignItems: "center",
  },
  chip: {
    paddingHorizontal: 14,
    paddingVertical: 6,
    borderRadius: 20,
    backgroundColor: "#F3F4F6",
    borderWidth: 1,
    borderColor: "transparent",
  },
  chipActive: {
    backgroundColor: "#ECFDF5",
    borderColor: "#86EFAC",
  },
  chipTxt: { fontSize: 13, fontWeight: "500", color: "#6B7280" },
  chipTxtActive: { color: "#16A34A", fontWeight: "600" },

  /* ── 섹션 헤더 ── */
  sectionHeader: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    marginBottom: 16,
  },
  sectionTitle: {
    fontSize: 18,
    fontWeight: "700",
    color: "#111827",
    letterSpacing: -0.3,
  },
  sectionCountBadge: {
    backgroundColor: "#F3F4F6",
    paddingHorizontal: 10,
    paddingVertical: 3,
    borderRadius: 20,
  },
  sectionCount: { fontSize: 13, fontWeight: "600", color: "#6B7280" },

  /* ── 그리드 ── */
  grid: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 16,
  },

  /* ── 카드 ── */
  card: {
    width: Platform.OS === "web" ? ("calc(33.333% - 11px)" as string) : "33%",
    minWidth: 200,
    backgroundColor: D_TOKENS.cardBg,
    borderRadius: D_TOKENS.cardRadius,
    overflow: "hidden",
    borderWidth: 1,
    borderColor: D_TOKENS.cardBorder,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.05,
    shadowRadius: 8,
    elevation: 2,
  },
  cardImgWrap: {
    position: "relative",
  },
  cardImg: {
    width: "100%",
    height: 190,
    backgroundColor: "#F3F4F6",
  },
  heartOverlay: {
    position: "absolute",
    top: 12,
    right: 12,
    backgroundColor: "rgba(255,255,255,0.95)",
    width: 34,
    height: 34,
    borderRadius: 17,
    alignItems: "center",
    justifyContent: "center",
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.12,
    shadowRadius: 4,
  },
  cardBody: {
    padding: 16,
    gap: 7,
  },
  cardName: { fontSize: 15, fontWeight: "700", color: "#111827", letterSpacing: -0.2 },
  cardMeta: { flexDirection: "row", alignItems: "center" },
  cardRating: { fontSize: 13, fontWeight: "600", color: "#374151" },
  cardReview: { fontSize: 13, color: "#9CA3AF" },
  cardLocRow: { flexDirection: "row", alignItems: "center", gap: 3 },
  cardLoc: { fontSize: 12, color: "#9CA3AF", flex: 1 },
  cardDist: { fontSize: 12, color: PRIMARY, fontWeight: "600", flexShrink: 0 },
  tagRow: { flexDirection: "row", flexWrap: "wrap", gap: 5 },
  tag: {
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 10,
    backgroundColor: "#F0FDF4",
    borderWidth: 1,
    borderColor: "#D1FAE5",
  },
  tagTxt: { fontSize: 11, color: "#15803D", fontWeight: "500" },

  /* ── 빈 상태 ── */
  emptyBox: {
    alignItems: "center",
    justifyContent: "center",
    paddingVertical: 100,
    gap: 16,
  },
  emptyIconWrap: {
    width: 80,
    height: 80,
    borderRadius: 24,
    backgroundColor: "#F9FAFB",
    borderWidth: 1,
    borderColor: "#E5E7EB",
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 4,
  },
  emptyTitle: { fontSize: 18, fontWeight: "700", color: "#374151" },
  emptySub: { fontSize: 14, color: "#9CA3AF", textAlign: "center" },

  loginWrap: {
    flex: 1, alignItems: "center", justifyContent: "center", padding: 24,
  },
  loginBox: {
    alignItems: "center",
    gap: 14,
    backgroundColor: "#fff",
    borderRadius: 20,
    padding: 48,
    maxWidth: 480,
    width: "100%",
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.07,
    shadowRadius: 16,
  },
  loginTitle: { fontSize: 20, fontWeight: "700", color: "#1A1A1A", textAlign: "center", lineHeight: 30 },
  loginSub: { fontSize: 14, color: "#888", textAlign: "center", lineHeight: 22 },
  loginBtn: {
    backgroundColor: PRIMARY,
    paddingHorizontal: 48,
    paddingVertical: 13,
    borderRadius: 10,
    marginTop: 8,
  },
  loginBtnTxt: { color: "#fff", fontWeight: "700", fontSize: 15 },
});

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: "#fff" },

  /* Header */
  header: {
    flexDirection: "row",
    alignItems: "center",
    height: vs(52),
    paddingHorizontal: hs(16),
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: "#E8E8E8",
  },
  backBtn: { width: hs(32), alignItems: "flex-start" },
  searchBtn: { width: hs(32), alignItems: "flex-end" },
  headerTitle: {
    flex: 1,
    textAlign: "center",
    fontSize: ms(17),
    fontWeight: "700",
    color: "#1A1A1A",
  },
  searchBarInline: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#F5F6F8",
    borderRadius: hs(10),
    paddingHorizontal: hs(10),
    height: vs(36),
    gap: hs(6),
    marginHorizontal: hs(4),
  },
  searchInput: {
    flex: 1,
    fontSize: ms(14),
    color: "#1A1A1A",
    ...(Platform.OS === "web" ? { outlineStyle: "none" } : {}),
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
    paddingVertical: vs(12),
    position: "relative",
  },
  tabLabel: { fontSize: ms(14), fontWeight: "500", color: "#AAA" },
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
    paddingHorizontal: hs(16),
    paddingVertical: vs(10),
    gap: hs(8),
  },
  chip: {
    paddingHorizontal: hs(13),
    paddingVertical: vs(6),
    borderRadius: hs(20),
    backgroundColor: "#F0F1F3",
  },
  chipActive: { backgroundColor: PRIMARY },
  chipTxt: { fontSize: ms(13), fontWeight: "500", color: "#666" },
  chipTxtActive: { color: "#fff" },

  /* List */
  listContent: { paddingTop: vs(4) },

  /* Section header */
  sectionHeader: {
    flexDirection: "row",
    alignItems: "center",
    gap: hs(6),
    paddingHorizontal: hs(16),
    paddingTop: vs(16),
    paddingBottom: vs(8),
  },
  sectionDivider: {
    marginTop: vs(8),
    borderTopWidth: 6,
    borderTopColor: "#F5F6F8",
  },
  sectionTitle: { fontSize: ms(14), fontWeight: "700", color: "#1A1A1A" },
  sectionCount: { fontSize: ms(13), color: "#AAA", fontWeight: "500" },

  /* Card (수선집 & 전문가 공통) */
  card: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: hs(16),
    paddingVertical: vs(12),
    gap: hs(12),
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: "#F0F0F0",
  },

  /* 수선집 이미지 */
  cardImg: {
    width: hs(72),
    height: hs(72),
    borderRadius: hs(10),
    overflow: "hidden",
    backgroundColor: "#EBEBEB",
    flexShrink: 0,
  },
  cardImgInner: { width: "100%", height: "100%" },
  imgPlaceholder: { alignItems: "center", justifyContent: "center" },

  /* 전문가 아바타 */
  expertAvatarWrap: {
    width: hs(56),
    height: hs(56),
    borderRadius: hs(28),
    overflow: "hidden",
    backgroundColor: "#EBEBEB",
    flexShrink: 0,
  },
  expertAvatarImg: { width: "100%", height: "100%" },

  /* Card info */
  cardInfo: { flex: 1, gap: vs(4) },
  cardTop: {
    flexDirection: "row",
    alignItems: "center",
    gap: hs(6),
  },
  shopName: { fontSize: ms(14), fontWeight: "700", color: "#1A1A1A", flex: 1 },
  ratingBox: { flexDirection: "row", alignItems: "center", flexShrink: 0 },
  ratingTxt: { fontSize: ms(12), fontWeight: "600", color: "#333" },
  reviewTxt: { fontSize: ms(12), color: "#AAA" },

  regionRow: { flexDirection: "row", alignItems: "center", gap: hs(3), flexShrink: 1 },
  regionTxt: { fontSize: ms(12), color: "#AAA", flexShrink: 1 },
  distTxt: { fontSize: ms(12), color: "#2DB25E", fontWeight: "600", flexShrink: 0 },

  tagRow: { flexDirection: "row", flexWrap: "wrap", gap: hs(5) },
  tag: {
    paddingHorizontal: hs(8),
    paddingVertical: vs(3),
    borderRadius: hs(10),
    backgroundColor: "#F0F8F4",
  },
  tagTxt: { fontSize: ms(11), color: "#2DB25E", fontWeight: "500" },

  /* Heart button */
  heartBtn: {
    width: hs(32),
    height: hs(32),
    alignItems: "center",
    justifyContent: "center",
    flexShrink: 0,
  },

  /* Empty states */
  center: { flex: 1, alignItems: "center", justifyContent: "center", padding: hs(48), gap: vs(12), minHeight: vs(300) },
  emptyTitle: { fontSize: ms(16), fontWeight: "600", color: "#888" },
  emptySub: { fontSize: ms(14), color: "#BBB", textAlign: "center" },
  filterEmpty: {
    paddingHorizontal: hs(16),
    paddingVertical: vs(12),
    alignItems: "center",
  },
  filterEmptyTxt: { fontSize: ms(13), color: "#BBB" },
});

const dFavLogin = StyleSheet.create({
  wrap: { flex: 1, alignItems: "center", justifyContent: "center", padding: 24 },
  box: { alignItems: "center", gap: 14, backgroundColor: "#fff", borderRadius: 20, padding: 48, maxWidth: 480, width: "100%", shadowColor: "#000", shadowOffset: { width: 0, height: 4 }, shadowOpacity: 0.07, shadowRadius: 16 },
  iconWrap: { width: 64, height: 64, borderRadius: 20, backgroundColor: "#ECFDF5", alignItems: "center", justifyContent: "center" },
  title: { fontSize: 20, fontWeight: "700", color: "#1A1A1A", textAlign: "center", lineHeight: 30 },
  sub: { fontSize: 14, color: "#888", textAlign: "center", lineHeight: 22 },
  btn: { backgroundColor: "#2DB25E", paddingHorizontal: 48, paddingVertical: 13, borderRadius: 10, marginTop: 8 },
  btnTxt: { color: "#fff", fontWeight: "700", fontSize: 15 },
});
