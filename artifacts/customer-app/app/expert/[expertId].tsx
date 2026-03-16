import React, { useEffect, useState, useRef } from "react";
import {
  View,
  Text,
  ScrollView,
  StyleSheet,
  Pressable,
  Image,
  ActivityIndicator,
  Dimensions,
  Animated,
} from "react-native";
import { router, useLocalSearchParams } from "expo-router";
import { Feather } from "@expo/vector-icons";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { apiFetch } from "@/lib/api";
import { useCart } from "@/contexts/CartContext";

const PRIMARY = "#2DB25E";
const SCREEN_W = Dimensions.get("window").width;
const HERO_H = 260;

type TabKey = "info" | "services" | "reviews";

interface Service {
  id: number;
  category: string;
  title: string;
  description: string | null;
  priceMin: number;
  priceMax: number;
  imageUrl: string | null;
  estimatedDuration: string | null;
}

interface Review {
  id: number;
  rating: number;
  content: string | null;
  userName: string;
  createdAt: string;
}

interface ExpertDetail {
  id: number;
  name: string;
  profileImageUrl: string | null;
  specialties: string[];
  serviceCategories: string[];
  shop: { id: number; name: string; address: string | null } | null;
  services: Service[];
  reviews: Review[];
  reviewCount: number;
  avgRating: number | null;
}

function StarRow({ rating, size = 13 }: { rating: number; size?: number }) {
  return (
    <View style={{ flexDirection: "row", gap: 2 }}>
      {[1, 2, 3, 4, 5].map((i) => (
        <Feather
          key={i}
          name="star"
          size={size}
          color={i <= Math.round(rating) ? PRIMARY : "#DDD"}
        />
      ))}
    </View>
  );
}

function ServiceCard({ svc, onPress }: { svc: Service; onPress: () => void }) {
  const priceText =
    svc.priceMin === svc.priceMax
      ? `${svc.priceMin.toLocaleString()}원`
      : `${svc.priceMin.toLocaleString()}원~`;

  return (
    <Pressable style={svcStyles.card} onPress={onPress}>
      <View style={svcStyles.left}>
        <Text style={svcStyles.title}>{svc.title}</Text>
        <Text style={svcStyles.price}>{priceText}</Text>
        {svc.description ? (
          <Text style={svcStyles.desc} numberOfLines={3}>
            {svc.description}
          </Text>
        ) : null}
        {svc.estimatedDuration ? (
          <View style={svcStyles.durationRow}>
            <Feather name="clock" size={11} color="#AAA" />
            <Text style={svcStyles.durationText}>{svc.estimatedDuration}</Text>
          </View>
        ) : null}
        <Text style={svcStyles.reviewHint}>리뷰 999+개</Text>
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

function ReviewCard({ review }: { review: Review }) {
  const date = new Date(review.createdAt).toLocaleDateString("ko-KR", {
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  });
  return (
    <View style={revStyles.card}>
      <View style={revStyles.top}>
        <View style={revStyles.avatarCircle}>
          <Feather name="user" size={14} color="#AAA" />
        </View>
        <View style={{ flex: 1 }}>
          <Text style={revStyles.userName}>{review.userName}</Text>
          <View style={{ flexDirection: "row", alignItems: "center", gap: 6, marginTop: 2 }}>
            <StarRow rating={review.rating} size={11} />
            <Text style={revStyles.date}>{date}</Text>
          </View>
        </View>
      </View>
      {review.content ? (
        <Text style={revStyles.content}>{review.content}</Text>
      ) : null}
    </View>
  );
}

export default function ExpertDetailScreen() {
  const insets = useSafeAreaInsets();
  const { expertId } = useLocalSearchParams<{ expertId: string }>();
  const { itemCount } = useCart();

  const [expert, setExpert] = useState<ExpertDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState<TabKey>("services");
  const [liked, setLiked] = useState(false);
  const scrollY = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    if (!expertId) return;
    apiFetch<ExpertDetail>(`/experts/${expertId}`)
      .then((data) => setExpert(data))
      .catch(() => {})
      .finally(() => setLoading(false));
  }, [expertId]);

  const headerOpacity = scrollY.interpolate({
    inputRange: [HERO_H - 80, HERO_H - 20],
    outputRange: [0, 1],
    extrapolate: "clamp",
  });

  const CAREER_YEARS = 16;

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

  const tabs: { key: TabKey; label: string }[] = [
    { key: "info", label: "전문가 정보" },
    { key: "services", label: "제공 서비스" },
    {
      key: "reviews",
      label: `리뷰${expert.reviewCount > 0 ? `(${expert.reviewCount > 999 ? "999+" : expert.reviewCount})` : ""}`,
    },
  ];

  return (
    <View style={styles.container}>
      <Animated.View
        style={[
          styles.stickyHeader,
          { paddingTop: insets.top, opacity: headerOpacity },
        ]}
        pointerEvents="none"
      >
        <Text style={styles.stickyTitle} numberOfLines={1}>
          {expert.name} 전문가
        </Text>
      </Animated.View>

      <View style={[styles.overlayButtons, { top: insets.top + 8 }]}>
        <Pressable onPress={() => router.back()} style={styles.overlayBtn}>
          <Feather name="chevron-left" size={24} color="#fff" />
        </Pressable>
        <View style={styles.overlayRight}>
          <Pressable style={styles.overlayBtn}>
            <Feather name="search" size={20} color="#fff" />
          </Pressable>
          <Pressable style={styles.overlayBtn} onPress={() => setLiked(!liked)}>
            <Feather name="heart" size={20} color={liked ? "#FF3B5C" : "#fff"} />
          </Pressable>
          <Pressable style={styles.overlayBtn} onPress={() => router.push("/cart")}>
            <Feather name="shopping-cart" size={20} color="#fff" />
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
            <Image
              source={{ uri: expert.profileImageUrl }}
              style={styles.heroImg}
              resizeMode="cover"
            />
          ) : (
            <View style={[styles.heroImg, styles.heroPlaceholder]}>
              <Feather name="user" size={64} color="#CCC" />
            </View>
          )}
        </View>

        <View style={styles.contentCard}>
          <View style={styles.shopRow}>
            <View style={styles.shopLeft}>
              <Feather name="shopping-bag" size={13} color={PRIMARY} />
              <Text style={styles.shopName} numberOfLines={1}>
                {expert.shop?.name ?? "독립 전문가"}
              </Text>
            </View>
            <View style={styles.distanceRow}>
              <Feather name="map-pin" size={12} color="#888" />
              <Text style={styles.distanceText}>1.3km</Text>
            </View>
          </View>

          <View style={styles.expertRow}>
            <View style={{ flex: 1 }}>
              <Text style={styles.expertName}>{expert.name} 전문가</Text>
              <View style={styles.metaRow}>
                <Text style={styles.metaText}>총 경력 {CAREER_YEARS}년</Text>
                <Text style={styles.metaDot}>·</Text>
                <Feather name="star" size={13} color={PRIMARY} />
                <Text style={styles.metaText}>
                  {expert.avgRating != null ? expert.avgRating.toFixed(1) : "신규"}
                  {expert.reviewCount > 0 && (
                    <Text style={styles.metaGray}>
                      {" "}({expert.reviewCount > 999 ? "999+" : expert.reviewCount})
                    </Text>
                  )}
                </Text>
                <Text style={styles.metaDot}>·</Text>
                <Feather name="heart" size={13} color="#FF3B5C" />
                <Text style={styles.metaText}>{liked ? 1 : 38}</Text>
              </View>
            </View>
            <Pressable style={styles.inquiryBtn}>
              <Feather name="message-circle" size={14} color="#fff" />
              <Text style={styles.inquiryText}>문의</Text>
            </Pressable>
          </View>

          <View style={styles.tabBar}>
            {tabs.map((tab) => (
              <Pressable
                key={tab.key}
                style={styles.tabItem}
                onPress={() => setActiveTab(tab.key)}
              >
                <Text
                  style={[
                    styles.tabLabel,
                    activeTab === tab.key && styles.tabLabelActive,
                  ]}
                >
                  {tab.label}
                </Text>
                {activeTab === tab.key && <View style={styles.tabUnderline} />}
              </Pressable>
            ))}
          </View>
        </View>

        <View style={styles.tabContent}>
          {activeTab === "info" && (
            <View style={styles.infoSection}>
              {expert.specialties.length > 0 ? (
                <>
                  <Text style={styles.infoLabel}>전문 분야</Text>
                  <View style={styles.tagRow}>
                    {expert.specialties.map((s, i) => (
                      <View key={i} style={styles.tag}>
                        <Text style={styles.tagText}>{s}</Text>
                      </View>
                    ))}
                  </View>
                </>
              ) : null}
              {expert.serviceCategories.length > 0 ? (
                <>
                  <Text style={[styles.infoLabel, { marginTop: 16 }]}>서비스 카테고리</Text>
                  <View style={styles.tagRow}>
                    {expert.serviceCategories.map((c, i) => (
                      <View key={i} style={[styles.tag, { backgroundColor: "#F2F3F5" }]}>
                        <Text style={[styles.tagText, { color: "#555" }]}>{c}</Text>
                      </View>
                    ))}
                  </View>
                </>
              ) : null}
              {expert.shop?.address ? (
                <>
                  <Text style={[styles.infoLabel, { marginTop: 16 }]}>위치</Text>
                  <Text style={styles.infoValue}>{expert.shop.address}</Text>
                </>
              ) : null}
              {expert.specialties.length === 0 &&
                expert.serviceCategories.length === 0 &&
                !expert.shop?.address && (
                  <Text style={styles.emptyText}>전문가 정보가 없습니다</Text>
                )}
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
                    onPress={() =>
                      router.push(`/service/${svc.id}?expertId=${expert.id}`)
                    }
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
                <>
                  <View style={styles.ratingOverview}>
                    <Text style={styles.ratingBig}>
                      {expert.avgRating != null ? expert.avgRating.toFixed(1) : "-"}
                    </Text>
                    <View style={{ gap: 4 }}>
                      {expert.avgRating != null && (
                        <StarRow rating={expert.avgRating} size={15} />
                      )}
                      <Text style={styles.ratingCount}>
                        리뷰 {expert.reviewCount}개
                      </Text>
                    </View>
                  </View>
                  {expert.reviews.map((r) => (
                    <ReviewCard key={r.id} review={r} />
                  ))}
                </>
              )}
            </View>
          )}
        </View>

        <View style={{ height: 60 }} />
      </Animated.ScrollView>
    </View>
  );
}

const svcStyles = StyleSheet.create({
  card: {
    flexDirection: "row",
    gap: 12,
    paddingVertical: 16,
    borderBottomWidth: 1,
    borderBottomColor: "#F2F3F5",
  },
  left: { flex: 1, gap: 4 },
  title: { fontSize: 15, fontWeight: "700", color: "#1A1A1A" },
  price: { fontSize: 15, fontWeight: "600", color: "#1A1A1A" },
  desc: { fontSize: 13, color: "#777", lineHeight: 19 },
  durationRow: { flexDirection: "row", alignItems: "center", gap: 4 },
  durationText: { fontSize: 12, color: "#AAA" },
  reviewHint: { fontSize: 12, color: "#AAA", marginTop: 2 },
  thumb: { width: 80, justifyContent: "flex-start", paddingTop: 2 },
  thumbImg: { width: 80, height: 80, borderRadius: 8 },
  thumbPlaceholder: { backgroundColor: "#E8EAED" },
});

const revStyles = StyleSheet.create({
  card: {
    paddingVertical: 16,
    borderBottomWidth: 1,
    borderBottomColor: "#F2F3F5",
    gap: 10,
  },
  top: { flexDirection: "row", gap: 10 },
  avatarCircle: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: "#F2F3F5",
    alignItems: "center",
    justifyContent: "center",
  },
  userName: { fontSize: 14, fontWeight: "600", color: "#1A1A1A" },
  date: { fontSize: 12, color: "#AAA" },
  content: { fontSize: 14, color: "#555", lineHeight: 20 },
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
    paddingBottom: 12,
    borderBottomWidth: 1,
    borderBottomColor: "#F2F3F5",
  },
  stickyTitle: { fontSize: 16, fontWeight: "700", color: "#1A1A1A" },

  overlayButtons: {
    position: "absolute",
    left: 0,
    right: 0,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 8,
    zIndex: 30,
  },
  overlayBtn: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: "rgba(0,0,0,0.28)",
    alignItems: "center",
    justifyContent: "center",
    position: "relative",
  },
  overlayRight: { flexDirection: "row", gap: 8 },
  badge: {
    position: "absolute",
    top: 2,
    right: 2,
    backgroundColor: "#FF3B30",
    borderRadius: 6,
    minWidth: 13,
    height: 13,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 2,
  },
  badgeText: { color: "#fff", fontSize: 8, fontWeight: "700" },

  hero: { width: SCREEN_W, height: HERO_H, backgroundColor: "#E8EAED" },
  heroImg: { width: "100%", height: "100%" },
  heroPlaceholder: { alignItems: "center", justifyContent: "center" },

  contentCard: {
    backgroundColor: "#fff",
    marginTop: -16,
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    paddingTop: 20,
    paddingHorizontal: 20,
  },

  shopRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: 8,
  },
  shopLeft: { flexDirection: "row", alignItems: "center", gap: 5 },
  shopName: { fontSize: 13, fontWeight: "600", color: PRIMARY },
  distanceRow: { flexDirection: "row", alignItems: "center", gap: 3 },
  distanceText: { fontSize: 12, color: "#888" },

  expertRow: {
    flexDirection: "row",
    alignItems: "flex-start",
    justifyContent: "space-between",
    gap: 12,
    marginBottom: 14,
  },
  expertName: { fontSize: 22, fontWeight: "800", color: "#1A1A1A", marginBottom: 6 },
  metaRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
    flexWrap: "wrap",
  },
  metaText: { fontSize: 13, fontWeight: "500", color: "#1A1A1A" },
  metaGray: { fontSize: 13, color: "#888" },
  metaDot: { fontSize: 13, color: "#CCC" },

  inquiryBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
    backgroundColor: PRIMARY,
    paddingHorizontal: 14,
    paddingVertical: 9,
    borderRadius: 8,
    marginTop: 4,
  },
  inquiryText: { color: "#fff", fontSize: 14, fontWeight: "600" },

  tabBar: {
    flexDirection: "row",
    borderBottomWidth: 1,
    borderBottomColor: "#EFEFEF",
    marginHorizontal: -20,
    paddingHorizontal: 20,
  },
  tabItem: {
    paddingHorizontal: 8,
    paddingVertical: 12,
    marginRight: 16,
    position: "relative",
    alignItems: "center",
  },
  tabLabel: { fontSize: 14, fontWeight: "500", color: "#AAA" },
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

  tabContent: { paddingHorizontal: 20 },
  serviceList: {},
  reviewList: {},

  ratingOverview: {
    flexDirection: "row",
    alignItems: "center",
    gap: 16,
    paddingVertical: 20,
    borderBottomWidth: 1,
    borderBottomColor: "#F2F3F5",
    marginBottom: 8,
  },
  ratingBig: { fontSize: 44, fontWeight: "800", color: "#1A1A1A" },
  ratingCount: { fontSize: 13, color: "#888" },

  infoSection: { paddingVertical: 20, gap: 8 },
  infoLabel: { fontSize: 13, fontWeight: "600", color: "#888" },
  infoValue: { fontSize: 14, color: "#333", lineHeight: 20 },
  tagRow: { flexDirection: "row", flexWrap: "wrap", gap: 8, marginTop: 6 },
  tag: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 20,
    backgroundColor: "#EAF6EE",
  },
  tagText: { fontSize: 13, color: PRIMARY, fontWeight: "500" },

  emptyBox: { alignItems: "center", paddingVertical: 60, gap: 12 },
  emptyText: { fontSize: 14, color: "#AAA", textAlign: "center" },
});
