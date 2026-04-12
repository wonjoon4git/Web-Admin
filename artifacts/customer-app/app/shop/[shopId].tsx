import React, { useEffect, useState, useCallback } from "react";
import {
  View,
  Text,
  ScrollView,
  StyleSheet,
  Pressable,
  ActivityIndicator,
  Alert,
  Image,
  Modal,
  Platform,
  useWindowDimensions,
} from "react-native";

if (Platform.OS === "web" && typeof document !== "undefined") {
  const id = "__shop-hover-styles";
  if (!document.getElementById(id)) {
    const el = document.createElement("style");
    el.id = id;
    el.textContent = `
      .__shop-back-btn { cursor: pointer; transition: background 0.14s ease; }
      .__shop-back-btn:hover { background: rgba(255,255,255,0.35) !important; }
      .__shop-expert-card { cursor: pointer; transition: background 0.14s ease; }
      .__shop-expert-card:hover { background: rgba(45,178,94,0.04) !important; }
      .__shop-expert-card:focus-visible { outline: 2px solid #2DB25E; outline-offset: 2px; }
      .__shop-fav-btn { cursor: pointer; transition: opacity 0.14s ease; }
      .__shop-fav-btn:hover { opacity: 0.85; }
      .__shop-fav-btn:focus-visible { outline: 2px solid #FF3B5C; outline-offset: 2px; border-radius: 12px; }
      .__shop-gallery-cell { cursor: pointer; position: relative; }
      .__shop-gallery-cell .__shop-gallery-ov { opacity: 0; transition: opacity 0.18s ease; }
      .__shop-gallery-cell:hover .__shop-gallery-ov { opacity: 1 !important; }
      .__shop-lb-nav { cursor: pointer; transition: background 0.15s; }
      .__shop-lb-nav:hover { background: rgba(255,255,255,0.15) !important; }
    `;
    document.head.appendChild(el);
  }
}
import { ms, hs, vs } from "@/lib/scale";
import { router, useLocalSearchParams } from "expo-router";
import { Feather } from "@expo/vector-icons";
import { PngIcon } from "@/components/PngIcon";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { AppHeader } from "@/components/AppHeader";
import { apiFetch } from "@/lib/api";
import { useAuth } from "@/contexts/AuthContext";
import Colors from "@/constants/colors";
import { getOrigin } from "@/lib/api";
import { useResponsive } from "@/lib/responsive";
import { DesktopShell } from "@/components/desktop/DesktopShell";
import { stickyTop } from "@/lib/webStyles";

const C = Colors.light;
const PRIMARY = "#2DB25E";
const EXPERT_PLACEHOLDER = require("../../assets/images/icon-profile-placeholder.png");

interface Expert {
  id: number;
  name: string;
  specialty: string;
  rating: number;
  reviewCount: number;
  profileImageUrl?: string | null;
  specialties?: string[];
  bio?: string | null;
  careerYears?: number | null;
}

interface Review {
  id: number;
  rating: number;
  content: string | null;
  photos: string[];
  userName: string;
  createdAt: string;
}

interface Shop {
  id: number;
  name: string;
  description: string;
  address: string;
  phone: string;
  rating: number;
  reviewCount: number;
  favoriteCount: number;
  operatingHours: string;
  experts: Expert[];
  imageUrl: string | null;
  galleryImages: string[];
  categories?: string[];
  serviceTags?: string[];
}

function getPhotoUrl(objectPath: string, baseUrl: string): string {
  return `${baseUrl}/api/app/storage${objectPath}`;
}

function StarRow({ rating }: { rating: number }) {
  return (
    <View style={{ flexDirection: "row", gap: 2 }}>
      {Array.from({ length: 5 }).map((_, i) => (
        <PngIcon key={i} name="star" size={12} color={i < Math.round(rating) ? PRIMARY : "#E0E0E0"} />
      ))}
    </View>
  );
}

export default function ShopDetailScreen() {
  const insets = useSafeAreaInsets();
  const { isDesktop } = useResponsive();
  const { width: winW, height: winH } = useWindowDimensions();
  const { shopId } = useLocalSearchParams<{ shopId: string }>();
  const { token } = useAuth();
  const [shop, setShop] = useState<Shop | null>(null);
  const [loading, setLoading] = useState(true);
  const [isFavorite, setIsFavorite] = useState(false);
  const [favoriteId, setFavoriteId] = useState<number | null>(null);
  const [reviews, setReviews] = useState<Review[]>([]);
  const [reviewsLoading, setReviewsLoading] = useState(false);

  /* Lightbox */
  const [lbImages, setLbImages] = useState<string[]>([]);
  const [lbIdx, setLbIdx] = useState(0);
  const [lbOpen, setLbOpen] = useState(false);

  const openLightbox = useCallback((images: string[], idx: number) => {
    setLbImages(images);
    setLbIdx(idx);
    setLbOpen(true);
  }, []);

  useEffect(() => {
    if (Platform.OS !== "web" || !lbOpen) return;
    const handler = (e: KeyboardEvent) => {
      if (e.key === "Escape") setLbOpen(false);
      if (e.key === "ArrowLeft") setLbIdx(i => Math.max(0, i - 1));
      if (e.key === "ArrowRight") setLbIdx(i => Math.min(lbImages.length - 1, i + 1));
    };
    (window as Window).addEventListener("keydown", handler);
    return () => (window as Window).removeEventListener("keydown", handler);
  }, [lbOpen, lbImages.length]);

  const baseUrl = getOrigin();

  const fetchShop = useCallback(async () => {
    try {
      const data = await apiFetch<{ shop: Shop }>(`/shops/${shopId}`);
      setShop(data.shop);
    } catch {
      Alert.alert("오류", "수선집 정보를 불러올 수 없습니다.");
    } finally {
      setLoading(false);
    }
  }, [shopId]);

  const fetchReviews = useCallback(async () => {
    setReviewsLoading(true);
    try {
      const data = await apiFetch<{ reviews: Review[] }>(`/shops/${shopId}/reviews?limit=10`);
      setReviews(data.reviews || []);
    } catch {
      setReviews([]);
    } finally {
      setReviewsLoading(false);
    }
  }, [shopId]);

  useEffect(() => {
    fetchShop();
    fetchReviews();
    if (token) {
      apiFetch<{ isFavorite: boolean; favoriteId: number | null }>(`/favorites/check/shop/${shopId}`)
        .then((d) => { setIsFavorite(d.isFavorite); setFavoriteId(d.favoriteId); })
        .catch(() => {});
    }
  }, [fetchShop, fetchReviews, shopId, token]);

  const toggleFavorite = async () => {
    if (!token) {
      router.push("/login");
      return;
    }
    try {
      if (isFavorite && favoriteId) {
        await apiFetch(`/favorites/${favoriteId}`, { method: "DELETE" });
        setFavoriteId(null);
        setShop(s => s ? { ...s, favoriteCount: Math.max(0, (s.favoriteCount ?? 1) - 1) } : s);
      } else {
        const data = await apiFetch<{ id: number }>("/favorites", {
          method: "POST",
          body: JSON.stringify({ shopId: Number(shopId) }),
        });
        setFavoriteId(data.id);
        setShop(s => s ? { ...s, favoriteCount: (s.favoriteCount ?? 0) + 1 } : s);
      }
      setIsFavorite(!isFavorite);
    } catch {}
  };

  if (loading) {
    return (
      <View style={styles.container}>
        <View style={{ height: insets.top, backgroundColor: "#fff" }} />
        <ActivityIndicator color={C.primary} style={{ marginTop: 100 }} />
      </View>
    );
  }

  if (!shop) {
    return (
      <View style={styles.container}>
        <View style={{ height: insets.top, backgroundColor: "#fff" }} />
        <AppHeader onBack={() => router.back()} title="" />
        <View style={styles.emptyContainer}>
          <Text style={styles.emptyText}>수선집을 찾을 수 없습니다.</Text>
        </View>
      </View>
    );
  }

  /* ─── DESKTOP 2-column layout ─── */
  if (isDesktop) {
    const allImgs = [
      ...(shop.imageUrl ? [getPhotoUrl(shop.imageUrl, baseUrl)] : []),
      ...(shop.galleryImages ?? []).map(img => getPhotoUrl(img, baseUrl)),
    ];

    return (
      <DesktopShell backgroundColor="#F4F5F7" noPad scrollable={false}>
        <ScrollView showsVerticalScrollIndicator={false}>

          {/* ── Hero Banner ── */}
          <View style={dShop.hero}>
            {allImgs[0] ? (
              <Image source={{ uri: allImgs[0] }} style={StyleSheet.absoluteFillObject} resizeMode="cover" />
            ) : (
              <View style={[StyleSheet.absoluteFillObject, { backgroundColor: "#5A9E7C" }]} />
            )}
            {/* Dark gradient overlay — web-only linear gradient via inline style */}
            <View style={StyleSheet.absoluteFillObject}
              {...(Platform.OS === "web" ? { style: [StyleSheet.absoluteFillObject, { backgroundImage: "linear-gradient(to top, rgba(0,0,0,0.70) 0%, rgba(0,0,0,0.25) 55%, rgba(0,0,0,0.10) 100%)" } as any] } : { style: [StyleSheet.absoluteFillObject, { backgroundColor: "rgba(0,0,0,0.45)" }] })}
            />
            {/* Hero body: flex column, maxWidth centered */}
            <View style={dShop.heroBody}>
              {/* Back button top */}
              <Pressable className="__shop-back-btn" onPress={() => router.back()} style={dShop.backBtn}>
                <PngIcon name="chevron-left" size={20} color="#fff" />
              </Pressable>
              <View style={{ flex: 1 }} />
              {/* Shop info bottom */}
              <View style={dShop.heroBadgeRow}>
                {(shop.categories ?? []).slice(0, 3).map((c) => (
                  <View key={c} style={dShop.heroBadge}>
                    <Text style={dShop.heroBadgeText}>{c}</Text>
                  </View>
                ))}
              </View>
              <Text style={dShop.heroName}>{shop.name}</Text>
              <View style={dShop.heroMeta}>
                <View style={dShop.heroMetaItem}>
                  <PngIcon name="star" size={15} color="#FFD700" />
                  <Text style={dShop.heroMetaText}>
                    {shop.rating > 0 ? shop.rating.toFixed(1) : "—"}
                    <Text style={dShop.heroMetaSub}> ({shop.reviewCount}개 리뷰)</Text>
                  </Text>
                </View>
                {shop.address ? (
                  <View style={dShop.heroMetaItem}>
                    <PngIcon name="map-pin" size={13} color="rgba(255,255,255,0.75)" />
                    <Text style={dShop.heroMetaText} numberOfLines={1}>{shop.address}</Text>
                  </View>
                ) : null}
                {shop.operatingHours ? (
                  <View style={dShop.heroMetaItem}>
                    <Feather name="clock" size={13} color="rgba(255,255,255,0.75)" />
                    <Text style={dShop.heroMetaText}>{shop.operatingHours}</Text>
                  </View>
                ) : null}
              </View>
            </View>
          </View>

          {/* ── 2-column main ── */}
          <View style={dShop.twoCol}>

            {/* LEFT: main content */}
            <View style={dShop.mainCol}>

              {/* Gallery card */}
              {allImgs.length > 0 && (
                <View style={dShop.card}>
                  <View style={dShop.sectionTitleRow}>
                    <Text style={[dShop.sectionTitle, { marginBottom: 0 }]}>업장 사진</Text>
                    <Text style={dShop.galleryCount}>{allImgs.length}장</Text>
                  </View>
                  <View style={dShop.galleryGrid}>
                    {allImgs.reduce((rows: string[][], img, i) => {
                      if (i % 3 === 0) rows.push([]);
                      rows[rows.length - 1].push(img);
                      return rows;
                    }, []).map((row, rowIdx) => (
                      <View key={rowIdx} style={dShop.galleryRow}>
                        {row.map((img, colIdx) => {
                          const globalIdx = rowIdx * 3 + colIdx;
                          return (
                            <Pressable
                              key={colIdx}
                              className="__shop-gallery-cell"
                              style={dShop.galleryCell}
                              onPress={() => openLightbox(allImgs, globalIdx)}
                            >
                              <Image source={{ uri: img }} style={dShop.galleryImg} resizeMode="cover" />
                              <View className="__shop-gallery-ov" style={dShop.galleryCellOverlay}>
                                <Feather name="maximize-2" size={18} color="#fff" />
                              </View>
                            </Pressable>
                          );
                        })}
                        {row.length < 3 && Array.from({ length: 3 - row.length }).map((_, fi) => (
                          <View key={`fill-${fi}`} style={{ flex: 1 }} />
                        ))}
                      </View>
                    ))}
                  </View>
                </View>
              )}

              {/* Info card */}
              <View style={dShop.card}>
                <Text style={dShop.sectionTitle}>수선집 소개</Text>
                {shop.description ? (
                  <Text style={dShop.description}>{shop.description}</Text>
                ) : (
                  <Text style={dShop.descPlaceholder}>등록된 소개가 없습니다.</Text>
                )}
                <View style={dShop.detailsList}>
                  {shop.address ? (
                    <View style={dShop.detailRow}>
                      <PngIcon name="map-pin" size={15} color="#A0A0A0" />
                      <Text style={dShop.detailText}>{shop.address}</Text>
                    </View>
                  ) : null}
                  {shop.phone ? (
                    <View style={dShop.detailRow}>
                      <Feather name="phone" size={15} color="#A0A0A0" />
                      <Text style={dShop.detailText}>{shop.phone}</Text>
                    </View>
                  ) : null}
                  {shop.operatingHours ? (
                    <View style={dShop.detailRow}>
                      <Feather name="clock" size={15} color="#A0A0A0" />
                      <Text style={dShop.detailText}>{shop.operatingHours}</Text>
                    </View>
                  ) : null}
                </View>
                {(shop.serviceTags ?? []).length > 0 && (
                  <View style={dShop.tagRow}>
                    {shop.serviceTags!.map((t) => (
                      <View key={t} style={dShop.tag}><Text style={dShop.tagText}>{t}</Text></View>
                    ))}
                  </View>
                )}
              </View>

              {/* Reviews */}
              <View style={dShop.card}>
                <View style={dShop.sectionTitleRow}>
                  <Text style={[dShop.sectionTitle, { marginBottom: 0 }]}>고객 리뷰</Text>
                  {reviews.length > 0 && (
                    <View style={dShop.reviewCountBadge}>
                      <Text style={dShop.reviewCountBadgeText}>{reviews.length}건</Text>
                    </View>
                  )}
                </View>
                {reviewsLoading ? (
                  <ActivityIndicator color={PRIMARY} style={{ marginTop: 20 }} />
                ) : reviews.length === 0 ? (
                  <Text style={dShop.emptyText}>아직 리뷰가 없습니다.</Text>
                ) : (
                  <View style={dShop.reviewGrid}>
                    {reviews.map((review) => {
                      const reviewPhotoUrls = (review.photos ?? []).map(p => getPhotoUrl(p, baseUrl));
                      return (
                        <View key={review.id} style={dShop.reviewCard}>
                          <View style={dShop.reviewHeader}>
                            <View style={dShop.reviewUserRow}>
                              <View style={dShop.reviewAvatar}>
                                <Text style={dShop.reviewAvatarText}>{review.userName.charAt(0)}</Text>
                              </View>
                              <View>
                                <Text style={dShop.reviewUser}>{review.userName}</Text>
                                <Text style={dShop.reviewDate}>
                                  {new Date(review.createdAt).toLocaleDateString("ko-KR")}
                                </Text>
                              </View>
                            </View>
                            <StarRow rating={review.rating} />
                          </View>
                          {review.content ? (
                            <Text style={dShop.reviewContent} numberOfLines={4}>{review.content}</Text>
                          ) : null}
                          {reviewPhotoUrls.length > 0 && (
                            <View style={dShop.reviewPhotoRow}>
                              {reviewPhotoUrls.map((url, i) => (
                                <Pressable
                                  key={i}
                                  className="__shop-gallery-cell"
                                  onPress={() => openLightbox(reviewPhotoUrls, i)}
                                >
                                  <Image source={{ uri: url }} style={dShop.reviewPhoto} resizeMode="cover" />
                                  <View className="__shop-gallery-ov" style={dShop.galleryCellOverlay}>
                                    <Feather name="maximize-2" size={14} color="#fff" />
                                  </View>
                                </Pressable>
                              ))}
                            </View>
                          )}
                        </View>
                      );
                    })}
                  </View>
                )}
              </View>
            </View>

            {/* RIGHT: sticky sidebar */}
            <View style={[dShop.sidebarCol, stickyTop(24) as object]}>

              {/* Rating + Fav */}
              <View style={dShop.card}>
                <View style={dShop.ratingBig}>
                  <PngIcon name="star" size={24} color={PRIMARY} />
                  <Text style={dShop.ratingBigNum}>{shop.rating > 0 ? shop.rating.toFixed(1) : "—"}</Text>
                  <Text style={dShop.ratingBigSub}>/ 5.0</Text>
                </View>
                <Text style={dShop.ratingReviewCount}>리뷰 {shop.reviewCount}개</Text>
                <View style={dShop.divider} />
                <Pressable
                  className="__shop-fav-btn"
                  style={[dShop.favBtn, isFavorite && dShop.favBtnActive]}
                  onPress={toggleFavorite}
                >
                  <PngIcon
                    name={isFavorite ? "heart" : "heart-outline"}
                    size={16}
                    color={isFavorite ? "#fff" : "#FF3B5C"}
                  />
                  <Text style={[dShop.favBtnText, isFavorite && { color: "#fff" }]}>
                    {isFavorite ? "찜 완료" : "찜하기"} ({shop.favoriteCount})
                  </Text>
                </Pressable>
              </View>

              {/* Experts */}
              <View style={[dShop.card, { marginTop: 16 }]}>
                <Text style={dShop.sectionTitle}>소속 전문가</Text>
                {(!shop.experts || shop.experts.length === 0) ? (
                  <Text style={dShop.emptyText}>등록된 전문가가 없습니다.</Text>
                ) : (
                  shop.experts.map((expert) => (
                    <Pressable
                      key={expert.id}
                      className="__shop-expert-card"
                      style={dShop.expertCard}
                      onPress={() => router.push(`/expert/${expert.id}`)}
                    >
                      <Image
                        source={expert.profileImageUrl ? { uri: expert.profileImageUrl } : EXPERT_PLACEHOLDER}
                        style={dShop.expertAvatar}
                        resizeMode="cover"
                      />
                      <View style={{ flex: 1, gap: 4 }}>
                        {/* 이름 + 경력 */}
                        <View style={{ flexDirection: "row", alignItems: "center", gap: 6 }}>
                          <Text style={dShop.expertName}>{expert.name}</Text>
                          {expert.careerYears != null && expert.careerYears > 0 && (
                            <View style={dShop.careerBadge}>
                              <Text style={dShop.careerBadgeText}>경력 {expert.careerYears}년</Text>
                            </View>
                          )}
                        </View>
                        {/* 전문 분야 태그 */}
                        {(expert.specialties as string[] | undefined)?.length ? (
                          <View style={dShop.specialtyRow}>
                            {(expert.specialties as string[]).slice(0, 3).map((s, i) => (
                              <View key={i} style={dShop.specialtyTag}>
                                <Text style={dShop.specialtyTagText}>{s}</Text>
                              </View>
                            ))}
                          </View>
                        ) : null}
                        {/* 소개 */}
                        {expert.bio ? (
                          <Text style={dShop.expertBio} numberOfLines={2}>{expert.bio}</Text>
                        ) : null}
                        {/* 평점 */}
                        {expert.reviewCount > 0 && (
                          <View style={dShop.expertRating}>
                            <PngIcon name="star" size={10} color={PRIMARY} />
                            <Text style={dShop.expertRatingText}>{expert.rating.toFixed(1)} ({expert.reviewCount}개 리뷰)</Text>
                          </View>
                        )}
                      </View>
                      <PngIcon name="chevron-right" size={14} color="#CCC" />
                    </Pressable>
                  ))
                )}
              </View>
            </View>
          </View>

          <View style={{ height: 72 }} />
        </ScrollView>

        {/* ── Lightbox Modal ── */}
        <Modal
          visible={lbOpen}
          transparent
          animationType="fade"
          onRequestClose={() => setLbOpen(false)}
        >
          <Pressable style={lb.backdrop} onPress={() => setLbOpen(false)}>
            {/* Close button */}
            <Pressable style={lb.closeBtn} onPress={() => setLbOpen(false)}>
              <Feather name="x" size={22} color="#fff" />
            </Pressable>

            {/* Counter */}
            {lbImages.length > 1 && (
              <View style={lb.counterWrap}>
                <Text style={lb.counter}>{lbIdx + 1} / {lbImages.length}</Text>
              </View>
            )}

            {/* Image */}
            <Pressable onPress={(e) => e.stopPropagation()}>
              <Image
                source={{ uri: lbImages[lbIdx] }}
                style={[lb.image, { width: Math.min(winW * 0.85, 960), height: Math.min(winH * 0.75, 640) }]}
                resizeMode="contain"
              />
            </Pressable>

            {/* Prev */}
            {lbIdx > 0 && (
              <Pressable
                className="__shop-lb-nav"
                style={[lb.navBtn, lb.navLeft]}
                onPress={(e) => { e.stopPropagation(); setLbIdx(i => i - 1); }}
              >
                <PngIcon name="chevron-left" size={24} color="#fff" />
              </Pressable>
            )}

            {/* Next */}
            {lbIdx < lbImages.length - 1 && (
              <Pressable
                className="__shop-lb-nav"
                style={[lb.navBtn, lb.navRight]}
                onPress={(e) => { e.stopPropagation(); setLbIdx(i => i + 1); }}
              >
                <PngIcon name="chevron-right" size={24} color="#fff" />
              </Pressable>
            )}
          </Pressable>
        </Modal>
      </DesktopShell>
    );
  }

  /* ─── MOBILE layout ─── */
  const centeredStyle = { flex: 1 };

  return (
    <View style={styles.container}>
      <View style={{ height: insets.top, backgroundColor: "#fff" }} />
      <View style={centeredStyle}>
      <AppHeader
        title={shop.name}
        onBack={() => router.back()}
        right={
          <Pressable onPress={toggleFavorite} hitSlop={8}>
            <PngIcon name={isFavorite ? "heart" : "heart-outline"} size={22} color={isFavorite ? "#FF3B5C" : "#BBBBBB"} />
          </Pressable>
        }
      />

      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.content}>
        {(shop.galleryImages ?? []).length > 0 && (
          <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.galleryStrip} contentContainerStyle={styles.galleryStripContent}>
            {shop.galleryImages.map((img, i) => (
              <Image key={i} source={{ uri: getPhotoUrl(img, baseUrl) }} style={styles.galleryImg} />
            ))}
          </ScrollView>
        )}

        <View style={styles.infoCard}>
          <View style={styles.shopNameRow}>
            {shop.imageUrl ? (
              <Image source={{ uri: getPhotoUrl(shop.imageUrl, baseUrl) }} style={styles.shopProfileImg} />
            ) : null}
            <Text style={styles.shopName}>{shop.name}</Text>
          </View>
          <View style={styles.ratingRow}>
            <PngIcon name="star" size={16} color="#2DB25E" />
            <Text style={styles.ratingText}>{shop.rating > 0 ? shop.rating.toFixed(1) : "-"} ({shop.reviewCount || 0}개 리뷰)</Text>
            <View style={styles.ratingDivider} />
            <Pressable onPress={toggleFavorite} style={styles.heartPressRow} hitSlop={8}>
              <PngIcon name={isFavorite ? "heart" : "heart-outline"} size={15} color={isFavorite ? "#FF3B5C" : "#BBBBBB"} />
              <Text style={[styles.ratingText, isFavorite && { color: "#FF3B5C" }]}>{shop.favoriteCount || 0}</Text>
            </Pressable>
          </View>
          {shop.description ? <Text style={styles.description}>{shop.description}</Text> : null}
        </View>

        <View style={styles.detailCard}>
          <View style={styles.detailRow}>
            <PngIcon name="map-pin" size={16} color={C.textSecondary} />
            <Text style={styles.detailText}>{shop.address || "주소 미등록"}</Text>
          </View>
          {shop.phone ? (
            <View style={styles.detailRow}>
              <Feather name="phone" size={16} color={C.textSecondary} />
              <Text style={styles.detailText}>{shop.phone}</Text>
            </View>
          ) : null}
          {shop.operatingHours ? (
            <View style={styles.detailRow}>
              <Feather name="clock" size={16} color={C.textSecondary} />
              <Text style={styles.detailText}>{shop.operatingHours}</Text>
            </View>
          ) : null}
        </View>

        <View style={styles.section}>
          <Text style={styles.sectionTitle}>전문가</Text>
          {(!shop.experts || shop.experts.length === 0) ? (
            <Text style={styles.emptyText}>등록된 전문가가 없습니다.</Text>
          ) : (
            shop.experts.map((expert) => (
              <Pressable
                key={expert.id}
                style={styles.expertCard}
                onPress={() => router.push(`/expert/${expert.id}`)}
              >
                <Image
                  source={expert.profileImageUrl ? { uri: expert.profileImageUrl } : EXPERT_PLACEHOLDER}
                  style={styles.expertAvatar}
                  resizeMode="cover"
                />
                <View style={{ flex: 1, gap: hs(5) }}>
                  {/* 이름 + 경력 */}
                  <View style={{ flexDirection: "row", alignItems: "center", gap: hs(6) }}>
                    <Text style={styles.expertName}>{expert.name}</Text>
                    {expert.careerYears != null && expert.careerYears > 0 && (
                      <View style={styles.careerBadge}>
                        <Text style={styles.careerBadgeText}>경력 {expert.careerYears}년</Text>
                      </View>
                    )}
                  </View>
                  {/* 전문 분야 태그 */}
                  {(expert.specialties as string[] | undefined)?.length ? (
                    <View style={styles.specialtyRow}>
                      {(expert.specialties as string[]).slice(0, 4).map((s, i) => (
                        <View key={i} style={styles.specialtyTag}>
                          <Text style={styles.specialtyTagText}>{s}</Text>
                        </View>
                      ))}
                    </View>
                  ) : null}
                  {/* 소개 */}
                  {expert.bio ? (
                    <Text style={styles.expertBio} numberOfLines={2}>{expert.bio}</Text>
                  ) : null}
                  {/* 평점 */}
                  {expert.reviewCount > 0 && (
                    <View style={styles.expertRating}>
                      <PngIcon name="star" size={ms(12)} color={PRIMARY} />
                      <Text style={styles.expertRatingText}>{expert.rating.toFixed(1)} ({expert.reviewCount}개 리뷰)</Text>
                    </View>
                  )}
                </View>
                <PngIcon name="chevron-right" size={18} color={C.textTertiary} />
              </Pressable>
            ))
          )}
        </View>

        <View style={styles.section}>
          <Text style={styles.sectionTitle}>리뷰</Text>
          {reviewsLoading ? (
            <ActivityIndicator color={C.primary} style={{ marginTop: 16 }} />
          ) : reviews.length === 0 ? (
            <Text style={styles.emptyText}>아직 리뷰가 없습니다.</Text>
          ) : (
            reviews.map((review) => (
              <View key={review.id} style={styles.reviewCard}>
                <View style={styles.reviewHeader}>
                  <Text style={styles.reviewUser}>{review.userName}</Text>
                  <View style={styles.reviewStars}>
                    {Array.from({ length: 5 }).map((_, i) => (
                      <PngIcon key={i} name="star" size={12} color={i < review.rating ? "#2DB25E" : "#E0E0E0"} />
                    ))}
                  </View>
                </View>
                {review.content ? (
                  <Text style={styles.reviewContent} numberOfLines={4}>{review.content}</Text>
                ) : null}
                {review.photos && review.photos.length > 0 && (
                  <ScrollView
                    horizontal
                    showsHorizontalScrollIndicator={false}
                    contentContainerStyle={styles.reviewPhotos}
                  >
                    {review.photos.map((photo, i) => (
                      <Image
                        key={i}
                        source={{ uri: getPhotoUrl(photo, baseUrl) }}
                        style={styles.reviewPhoto}
                        resizeMode="cover"
                      />
                    ))}
                  </ScrollView>
                )}
                <Text style={styles.reviewDate}>
                  {new Date(review.createdAt).toLocaleDateString("ko-KR")}
                </Text>
              </View>
            ))
          )}
        </View>

        <View style={{ height: 40 }} />
      </ScrollView>
      </View>
    </View>
  );
}

/* ─── DESKTOP STYLES ─── */
const CONTENT_MAX_W = 1100;
const CONTENT_PAD = 48;

const dShop = StyleSheet.create({
  /* Hero */
  hero: {
    height: 420,
    overflow: "hidden",
  },
  heroBody: {
    flex: 1,
    maxWidth: CONTENT_MAX_W,
    width: "100%",
    alignSelf: "center",
    paddingHorizontal: CONTENT_PAD,
    paddingTop: 28,
    paddingBottom: 36,
  },
  backBtn: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: "rgba(255,255,255,0.18)",
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.35)",
    alignItems: "center",
    justifyContent: "center",
  },
  heroBadgeRow: {
    flexDirection: "row",
    gap: 8,
    marginBottom: 12,
  },
  heroBadge: {
    backgroundColor: "rgba(255,255,255,0.18)",
    paddingHorizontal: 12,
    paddingVertical: 4,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.35)",
  },
  heroBadgeText: {
    fontSize: 12,
    color: "#fff",
    fontWeight: "600",
    letterSpacing: 0.3,
  },
  heroName: {
    fontSize: 38,
    fontWeight: "800",
    color: "#fff",
    marginBottom: 14,
    letterSpacing: -0.5,
  },
  heroMeta: {
    flexDirection: "row",
    gap: 18,
    flexWrap: "wrap",
    alignItems: "center",
  },
  heroMetaItem: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
  },
  heroMetaText: {
    fontSize: 14,
    color: "rgba(255,255,255,0.95)",
    fontWeight: "500",
  },
  heroMetaSub: {
    fontSize: 13,
    color: "rgba(255,255,255,0.65)",
    fontWeight: "400",
  },

  /* Section title row (gallery + reviews) */
  sectionTitleRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    marginBottom: 16,
  },
  galleryCount: {
    fontSize: 13,
    color: "#999",
    fontWeight: "500",
  },

  /* Gallery grid */
  galleryGrid: {
    gap: 8,
  },
  galleryRow: {
    flexDirection: "row",
    gap: 8,
  },
  galleryCell: {
    flex: 1,
    borderRadius: 10,
    overflow: "hidden",
    position: "relative",
  },
  galleryImg: {
    width: "100%",
    height: 170,
    borderRadius: 10,
  },
  galleryCellOverlay: {
    position: "absolute",
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: "rgba(0,0,0,0.38)",
    alignItems: "center",
    justifyContent: "center",
    borderRadius: 10,
  },

  /* Two-column layout */
  twoCol: {
    flexDirection: "row",
    gap: 24,
    maxWidth: CONTENT_MAX_W,
    alignSelf: "center",
    width: "100%",
    paddingHorizontal: CONTENT_PAD,
    paddingTop: 32,
  },
  mainCol: {
    flex: 1,
    gap: 20,
    minWidth: 0,
  },
  sidebarCol: {
    width: 300,
    flexShrink: 0,
    gap: 16,
  },

  /* Card */
  card: {
    backgroundColor: "#fff",
    borderRadius: 18,
    padding: 28,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.06,
    shadowRadius: 10,
    elevation: 2,
    borderWidth: 1,
    borderColor: "rgba(0,0,0,0.05)",
  },
  sectionTitle: {
    fontSize: 18,
    fontWeight: "800",
    color: "#111",
    marginBottom: 16,
    letterSpacing: -0.2,
  },
  description: {
    fontSize: 15,
    color: "#555",
    lineHeight: 25,
    marginBottom: 18,
  },
  descPlaceholder: {
    fontSize: 14,
    color: "#C8C8C8",
    marginBottom: 16,
  },
  detailsList: {
    gap: 12,
    marginBottom: 16,
  },
  detailRow: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 10,
  },
  detailText: {
    fontSize: 14,
    color: "#444",
    flex: 1,
    lineHeight: 20,
  },
  tagRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 8,
    marginTop: 4,
  },
  tag: {
    backgroundColor: "#EAF6EE",
    paddingHorizontal: 12,
    paddingVertical: 5,
    borderRadius: 20,
  },
  tagText: {
    fontSize: 12,
    color: PRIMARY,
    fontWeight: "600",
  },
  divider: {
    height: 1,
    backgroundColor: "#F0F0F0",
    marginVertical: 16,
  },

  /* Rating sidebar */
  ratingBig: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    marginBottom: 4,
  },
  ratingBigNum: {
    fontSize: 32,
    fontWeight: "800",
    color: "#111",
    letterSpacing: -0.5,
  },
  ratingBigSub: {
    fontSize: 16,
    color: "#AAA",
    fontWeight: "400",
  },
  ratingReviewCount: {
    fontSize: 13,
    color: "#999",
    marginBottom: 2,
  },
  favBtn: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    paddingVertical: 13,
    borderRadius: 12,
    borderWidth: 1.5,
    borderColor: "#FF3B5C",
    backgroundColor: "#fff",
  },
  favBtnActive: {
    backgroundColor: "#FF3B5C",
    borderColor: "#FF3B5C",
  },
  favBtnText: {
    fontSize: 14,
    fontWeight: "700",
    color: "#FF3B5C",
  },

  /* Experts */
  expertCard: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 12,
    paddingVertical: 14,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: "#F0F0F0",
  },
  expertAvatar: {
    width: 56,
    height: 56,
    borderRadius: 28,
    backgroundColor: "#E8E9EC",
  },
  expertName: {
    fontSize: 15,
    fontWeight: "700",
    color: "#111",
  },
  careerBadge: {
    backgroundColor: "#E8F7EE",
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderRadius: 20,
  },
  careerBadgeText: {
    fontSize: 11,
    color: PRIMARY,
    fontWeight: "600",
  },
  specialtyRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 4,
  },
  specialtyTag: {
    backgroundColor: "#F5F5F5",
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderRadius: 4,
  },
  specialtyTagText: {
    fontSize: 11,
    color: "#555",
  },
  expertBio: {
    fontSize: 12,
    color: "#777",
    lineHeight: 17,
  },
  expertSpec: {
    fontSize: 12,
    color: "#888",
    marginTop: 2,
  },
  expertRating: {
    flexDirection: "row",
    alignItems: "center",
    gap: 3,
  },
  expertRatingText: {
    fontSize: 11,
    color: PRIMARY,
    fontWeight: "500",
  },

  /* Reviews */
  reviewCountBadge: {
    backgroundColor: "#F0F2F5",
    paddingHorizontal: 10,
    paddingVertical: 3,
    borderRadius: 20,
  },
  reviewCountBadgeText: {
    fontSize: 12,
    color: "#666",
    fontWeight: "600",
  },
  reviewGrid: {
    gap: 14,
  },
  reviewCard: {
    backgroundColor: "#FAFAFA",
    borderRadius: 14,
    padding: 18,
    borderWidth: 1,
    borderColor: "#EFEFEF",
  },
  reviewHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "flex-start",
    marginBottom: 10,
  },
  reviewUserRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
  },
  reviewAvatar: {
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: "#E3EEF7",
    alignItems: "center",
    justifyContent: "center",
  },
  reviewAvatarText: {
    fontSize: 14,
    fontWeight: "700",
    color: "#4A7FAA",
  },
  reviewUser: {
    fontSize: 14,
    fontWeight: "600",
    color: "#111",
  },
  reviewContent: {
    fontSize: 14,
    color: "#555",
    lineHeight: 22,
  },
  reviewPhotoRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 8,
    marginTop: 10,
  },
  reviewPhoto: {
    width: 86,
    height: 86,
    borderRadius: 10,
    backgroundColor: "#E5E7EB",
    overflow: "hidden",
  },
  reviewDate: {
    fontSize: 12,
    color: "#BBB",
    marginTop: 6,
  },
  emptyText: {
    fontSize: 14,
    color: "#CCC",
    textAlign: "center",
    paddingVertical: 20,
  },
});

/* ─── LIGHTBOX STYLES ─── */
const lb = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: "rgba(0,0,0,0.92)",
    alignItems: "center",
    justifyContent: "center",
  },
  image: {
    borderRadius: 8,
  },
  closeBtn: {
    position: "absolute",
    top: 24,
    right: 28,
    width: 42,
    height: 42,
    borderRadius: 21,
    backgroundColor: "rgba(255,255,255,0.12)",
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.25)",
    alignItems: "center",
    justifyContent: "center",
    zIndex: 10,
  },
  counterWrap: {
    position: "absolute",
    top: 32,
    left: 0,
    right: 0,
    alignItems: "center",
    zIndex: 5,
  },
  counter: {
    color: "rgba(255,255,255,0.7)",
    fontSize: 14,
    fontWeight: "500",
  },
  navBtn: {
    position: "absolute",
    top: "50%",
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: "rgba(255,255,255,0.10)",
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.2)",
    alignItems: "center",
    justifyContent: "center",
    marginTop: -24,
    zIndex: 10,
  },
  navLeft: { left: 28 },
  navRight: { right: 28 },
});

/* ─── MOBILE STYLES ─── */
const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: C.background },
  content: { padding: hs(20) },
  galleryStrip: { marginBottom: vs(12) },
  galleryStripContent: { gap: hs(6), paddingHorizontal: 0 },
  galleryImg: { width: hs(180), height: vs(130), borderRadius: hs(12), backgroundColor: "#E8EAED" },
  infoCard: {
    backgroundColor: C.surface,
    borderRadius: hs(12),
    padding: hs(20),
    marginBottom: vs(12),
    borderWidth: 1,
    borderColor: C.border,
    gap: vs(8),
  },
  shopNameRow: { flexDirection: "row", alignItems: "center", gap: hs(10) },
  shopProfileImg: { width: hs(44), height: hs(44), borderRadius: hs(22) },
  shopName: { fontSize: ms(22), fontWeight: "700", color: C.text, flex: 1 },
  ratingRow: { flexDirection: "row", alignItems: "center", gap: hs(6) },
  ratingDivider: { width: 1, height: vs(12), backgroundColor: C.border },
  ratingText: { fontSize: ms(14), color: C.textSecondary },
  heartPressRow: { flexDirection: "row", alignItems: "center", gap: hs(3) },
  description: { fontSize: ms(14), color: C.textSecondary, lineHeight: ms(22) },
  detailCard: {
    backgroundColor: C.surface,
    borderRadius: hs(12),
    padding: hs(16),
    marginBottom: vs(12),
    borderWidth: 1,
    borderColor: C.border,
    gap: vs(12),
  },
  detailRow: { flexDirection: "row", alignItems: "center", gap: hs(10) },
  detailText: { fontSize: ms(14), color: C.text, flex: 1 },
  section: { marginTop: vs(8) },
  sectionTitle: { fontSize: ms(18), fontWeight: "700", color: C.text, marginBottom: vs(12) },
  expertCard: {
    flexDirection: "row",
    alignItems: "flex-start",
    backgroundColor: C.surface,
    borderRadius: hs(12),
    padding: hs(14),
    marginBottom: vs(10),
    borderWidth: 1,
    borderColor: C.border,
    gap: hs(14),
  },
  expertAvatar: {
    width: hs(58),
    height: hs(58),
    borderRadius: hs(29),
    backgroundColor: C.primaryBg,
  },
  expertName: { fontSize: ms(15), fontWeight: "700", color: C.text },
  expertSpecialty: { fontSize: ms(13), color: C.textSecondary, marginTop: vs(2) },
  careerBadge: {
    backgroundColor: "#E8F7EE",
    paddingHorizontal: hs(8),
    paddingVertical: vs(2),
    borderRadius: hs(20),
  },
  careerBadgeText: {
    fontSize: ms(11),
    color: PRIMARY,
    fontWeight: "600",
  },
  specialtyRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: hs(4),
  },
  specialtyTag: {
    backgroundColor: "#F5F5F5",
    paddingHorizontal: hs(8),
    paddingVertical: vs(2),
    borderRadius: hs(4),
  },
  specialtyTagText: {
    fontSize: ms(11),
    color: "#555",
  },
  expertBio: {
    fontSize: ms(12),
    color: C.textSecondary,
    lineHeight: ms(18),
  },
  expertRating: {
    flexDirection: "row",
    alignItems: "center",
    gap: hs(4),
  },
  expertRatingText: {
    fontSize: ms(12),
    color: PRIMARY,
    fontWeight: "500",
  },
  reviewCard: {
    backgroundColor: C.surface,
    borderRadius: hs(12),
    padding: hs(14),
    marginBottom: vs(10),
    borderWidth: 1,
    borderColor: C.border,
  },
  reviewHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: vs(6),
  },
  reviewUser: { fontSize: ms(14), fontWeight: "600", color: C.text },
  reviewStars: { flexDirection: "row", gap: hs(2) },
  reviewContent: { fontSize: ms(14), color: C.textSecondary, lineHeight: ms(20), marginBottom: vs(8) },
  reviewPhotos: { gap: hs(8), marginBottom: vs(8) },
  reviewPhoto: { width: hs(100), height: hs(100), borderRadius: hs(8), backgroundColor: C.border },
  reviewDate: { fontSize: ms(12), color: C.textTertiary },
  emptyContainer: { flex: 1, alignItems: "center", justifyContent: "center", padding: hs(40) },
  emptyText: { fontSize: ms(14), color: C.textTertiary, textAlign: "center" },
});
