import React, { useCallback, useEffect, useState } from "react";
import {
  ActivityIndicator,
  Image,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { router } from "expo-router";
import { PngIcon } from "@/components/PngIcon";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useAuth } from "@/contexts/AuthContext";
import { useNotification } from "@/contexts/NotificationContext";
import { apiFetch } from "@/lib/api";

const LOGO = require("../../assets/images/icon-susunjip-logo.png");

const PLACEHOLDER = require("../../assets/images/icon-profile-placeholder.png");

function getStorageUrl(objectPath: string): string {
  const domain = process.env.EXPO_PUBLIC_DOMAIN;
  const base = domain ? `https://${domain}` : "";
  return `${base}/api/app/storage${objectPath}`;
}

const PRIMARY = "#2DB25E";

interface Review {
  id: number;
  rating: number;
  content: string | null;
  photos: string[] | null;
  createdAt: string;
  shopId: number | null;
  expertId: number | null;
  shopName: string | null;
  expertName: string | null;
  expertProfileImageUrl: string | null;
}

function fmtDate(s: string): string {
  const d = new Date(s);
  const yy = String(d.getFullYear()).slice(2);
  const mm = String(d.getMonth() + 1).padStart(2, "0");
  const dd = String(d.getDate()).padStart(2, "0");
  return `${yy}.${mm}.${dd}`;
}

function photoUrl(path: string): string {
  if (!path) return "";
  if (path.startsWith("http")) return path;
  return `/api/app/storage${path}`;
}

export default function MyScreen() {
  const insets = useSafeAreaInsets();
  const { token, user, logout } = useAuth();
  const { unreadCount } = useNotification();
  const [reviews, setReviews] = useState<Review[]>([]);
  const [reviewTotal, setReviewTotal] = useState(0);
  const [loading, setLoading] = useState(false);
  const [refreshing, setRefreshing] = useState(false);

  const fetchReviews = useCallback(async () => {
    if (!token) return;
    try {
      const data = await apiFetch<{ reviews: Review[]; total: number }>("/my/reviews");
      setReviews(data.reviews || []);
      setReviewTotal(data.total ?? data.reviews?.length ?? 0);
    } catch {
      setReviews([]);
    }
  }, [token]);

  useEffect(() => {
    setLoading(true);
    fetchReviews().finally(() => setLoading(false));
  }, [fetchReviews]);

  const onRefresh = useCallback(async () => {
    setRefreshing(true);
    await fetchReviews();
    setRefreshing(false);
  }, [fetchReviews]);

  return (
    <View style={[styles.root, { paddingTop: insets.top }]}>
      {/* HEADER */}
      <View style={styles.header}>
        <Image source={LOGO} style={styles.logo} resizeMode="contain" />
        <View style={styles.headerIcons}>
          <Pressable hitSlop={8} onPress={() => router.push("/search")}>
            <PngIcon name="search-gray" size={20} color="#1A1A1A" />
          </Pressable>
          <Pressable hitSlop={8} onPress={() => router.push("/chat/list")} style={{ position: "relative" }}>
            <PngIcon name="bell" size={20} color="#1A1A1A" />
            {unreadCount > 0 && (
              <View style={styles.bellBadge}>
                <Text style={styles.bellBadgeTxt}>{unreadCount > 9 ? "9+" : unreadCount}</Text>
              </View>
            )}
          </Pressable>
        </View>
      </View>

      <ScrollView
        showsVerticalScrollIndicator={false}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={PRIMARY} />}
        contentContainerStyle={{ paddingBottom: 100 }}
      >
        {/* USER ROW */}
        <View style={styles.userSection}>
          {token && user ? (
            <View style={styles.userRow}>
              <Image
                source={user.profileImageUrl ? { uri: getStorageUrl(user.profileImageUrl) } : PLACEHOLDER}
                style={styles.userAvatar}
              />
              <Text style={styles.userName}>{user.name}</Text>
              <Pressable style={styles.editBtn} onPress={() => router.push("/my/profile")}>
                <Text style={styles.editBtnTxt}>수정</Text>
              </Pressable>
            </View>
          ) : (
            <View style={styles.userRow}>
              <Image source={PLACEHOLDER} style={styles.userAvatar} />
              <Text style={styles.userName}>로그인이 필요합니다</Text>
              <Pressable style={styles.editBtn} onPress={() => router.push("/login")}>
                <Text style={styles.editBtnTxt}>로그인</Text>
              </Pressable>
            </View>
          )}
        </View>

        {/* MENU ITEMS */}
        <View style={styles.menuSection}>
          <MenuItem label="주소관리" onPress={() => token ? router.push("/my/addresses") : router.push("/login")} />
          <MenuItem label="찜" onPress={() => router.push("/(tabs)/favorites")} />
          <MenuItem label="최근 본 전문가" onPress={() => token ? router.push("/my/recent-experts") : router.push("/login")} />
          <MenuItem label="1:1 문의" onPress={() => token ? router.push("/my/inquiry") : router.push("/login")} />
          <MenuItem label="공지사항 및 이용약관" onPress={() => router.push("/my/notices")} last />
        </View>

        {/* REVIEWS SECTION */}
        <View style={styles.reviewsHeaderRow}>
          <Text style={styles.reviewsTitle}>내가 작성한 리뷰</Text>
          <Text style={styles.reviewsCount}>{reviewTotal}개</Text>
        </View>

        {loading ? (
          <ActivityIndicator color={PRIMARY} style={{ marginTop: 30 }} />
        ) : reviews.length === 0 ? (
          <View style={styles.emptyBox}>
            <PngIcon name="star" size={36} color="#DDD" />
            <Text style={styles.emptyTxt}>아직 작성한 리뷰가 없습니다</Text>
          </View>
        ) : (
          reviews.map((r) => <ReviewCard key={r.id} review={r} />)
        )}

        {/* LOGOUT */}
        {token && (
          <Pressable style={styles.logoutBtn} onPress={logout}>
            <Text style={styles.logoutTxt}>로그아웃</Text>
          </Pressable>
        )}
      </ScrollView>
    </View>
  );
}

function MenuItem({
  label,
  onPress,
  last = false,
}: {
  label: string;
  onPress: () => void;
  last?: boolean;
}) {
  return (
    <Pressable
      style={[styles.menuItem, last && styles.menuItemLast]}
      onPress={onPress}
    >
      <Text style={styles.menuLabel}>{label}</Text>
      <PngIcon name="chevron-right" size={18} color="#AAA" />
    </Pressable>
  );
}

function ReviewCard({ review }: { review: Review }) {
  const photos = (review.photos ?? []).filter(Boolean);

  return (
    <View style={styles.reviewCard}>
      {/* Date + rating */}
      <View style={styles.reviewTopRow}>
        <Text style={styles.reviewDate}>{fmtDate(review.createdAt)}</Text>
        <View style={styles.ratingPill}>
          <PngIcon name="star" size={13} color={PRIMARY} />
          <Text style={styles.ratingTxt}>{review.rating.toFixed(1)}</Text>
        </View>
      </View>

      {/* Shop badge + expert name */}
      {(review.shopName || review.expertName) && (
        <View style={styles.reviewShopRow}>
          {review.shopName && (
            <View style={styles.shopBadge}>
              <Image source={require("../../assets/images/icon-shop.png")} style={{ width: 12, height: 12 }} resizeMode="contain" tintColor="#fff" />
              <Text style={styles.shopBadgeTxt} numberOfLines={1}>{review.shopName}</Text>
            </View>
          )}
          {review.expertName && (
            <Text style={styles.expertNameTxt}>{review.expertName} 전문가</Text>
          )}
        </View>
      )}

      {/* Photos */}
      {photos.length > 0 && (
        <View style={styles.photoRow}>
          {photos.slice(0, 4).map((p, i) => (
            <Image
              key={i}
              source={{ uri: photoUrl(p) }}
              style={styles.photoThumb}
              resizeMode="cover"
            />
          ))}
        </View>
      )}

      {/* Content */}
      {review.content ? (
        <Text style={styles.reviewContent} numberOfLines={4}>{review.content}</Text>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: "#F5F6F8" },

  header: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 16,
    paddingVertical: 12,
    backgroundColor: "#fff",
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: "#E0E0E0",
  },
  logo: { width: 90, height: 28 },
  headerIcons: { flexDirection: "row", gap: 18, alignItems: "center" },
  bellBadge: {
    position: "absolute",
    top: -4,
    right: -5,
    backgroundColor: "#FF3B30",
    borderRadius: 8,
    minWidth: 16,
    height: 16,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 3,
  },
  bellBadgeTxt: { fontSize: 9, fontWeight: "700", color: "#fff" },

  userSection: {
    backgroundColor: "#fff",
    paddingHorizontal: 20,
    paddingVertical: 18,
  },
  userRow: { flexDirection: "row", alignItems: "center", gap: 14 },
  userAvatar: {
    width: 52,
    height: 52,
    borderRadius: 26,
    backgroundColor: "#E8E9EC",
  },
  userName: { flex: 1, fontSize: 17, fontWeight: "700", color: "#1A1A1A" },
  editBtn: {
    borderWidth: 1,
    borderColor: "#D0D2D6",
    borderRadius: 20,
    paddingHorizontal: 18,
    paddingVertical: 7,
  },
  editBtnTxt: { fontSize: 13, fontWeight: "500", color: "#333" },

  menuSection: {
    backgroundColor: "#fff",
    marginTop: 8,
    borderTopWidth: 1,
    borderBottomWidth: 1,
    borderColor: "#EBEBEB",
  },
  menuItem: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 20,
    paddingVertical: 17,
    borderBottomWidth: 1,
    borderBottomColor: "#F5F6F8",
  },
  menuItemLast: { borderBottomWidth: 0 },
  menuLabel: { fontSize: 15, color: "#1A1A1A" },

  reviewsHeaderRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    paddingHorizontal: 20,
    paddingTop: 22,
    paddingBottom: 4,
  },
  reviewsTitle: { fontSize: 16, fontWeight: "700", color: "#1A1A1A" },
  reviewsCount: { fontSize: 14, color: "#888" },

  reviewCard: {
    backgroundColor: "#fff",
    paddingHorizontal: 20,
    paddingVertical: 16,
    borderBottomWidth: 1,
    borderBottomColor: "#F0F1F3",
    gap: 8,
  },
  reviewTopRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },
  reviewDate: { fontSize: 13, color: "#888" },
  ratingPill: { flexDirection: "row", alignItems: "center", gap: 4 },
  ratingTxt: { fontSize: 14, fontWeight: "700", color: PRIMARY },

  reviewShopRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    flexWrap: "wrap",
  },
  shopBadge: {
    flexDirection: "row",
    alignItems: "center",
    gap: 3,
    backgroundColor: PRIMARY,
    borderRadius: 10,
    paddingHorizontal: 8,
    paddingVertical: 3,
  },
  shopBadgeTxt: { fontSize: 11, fontWeight: "600", color: "#fff", maxWidth: 100 },
  expertNameTxt: { fontSize: 13, color: "#555" },

  photoRow: { flexDirection: "row", gap: 8, marginTop: 2 },
  photoThumb: {
    width: 76,
    height: 76,
    borderRadius: 8,
    backgroundColor: "#E4E6EA",
  },
  reviewContent: {
    fontSize: 14,
    color: "#444",
    lineHeight: 21,
  },

  emptyBox: {
    alignItems: "center",
    paddingVertical: 48,
    gap: 10,
  },
  emptyTxt: { fontSize: 15, color: "#BBB" },

  logoutBtn: {
    marginHorizontal: 20,
    marginTop: 28,
    paddingVertical: 14,
    alignItems: "center",
    borderRadius: 10,
    borderWidth: 1,
    borderColor: "#E0E2E6",
    backgroundColor: "#fff",
  },
  logoutTxt: { fontSize: 14, color: "#EF4444", fontWeight: "500" },
});
