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
import { apiFetch } from "@/lib/api";
import { TabHeader } from "@/components/TabHeader";
import { getOrigin } from "@/lib/api";

const PLACEHOLDER = require("../../assets/images/icon-profile-placeholder.png");

function getStorageUrl(objectPath: string): string {
  const domain = getOrigin();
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

  if (!token) {
    return (
      <View style={[styles.root, { paddingTop: insets.top }]}>
        <TabHeader title="MY" />
        <View style={styles.loginGate}>
          <Image source={PLACEHOLDER} style={styles.loginGateAvatar} />
          <Text style={styles.loginGateTitle}>로그인하고 더 많은{"\n"}기능을 이용해보세요</Text>
          <Text style={styles.loginGateSub}>예약, 찜, 리뷰 등 다양한 서비스를{"\n"}로그인 후 이용할 수 있어요</Text>
          <Pressable style={styles.loginGateBtn} onPress={() => router.push("/login")}>
            <Text style={styles.loginGateBtnTxt}>로그인</Text>
          </Pressable>
          <View style={styles.loginGateMenu}>
            <MenuItem label="공지사항 및 이용약관" onPress={() => router.push("/my/notices")} last />
          </View>
        </View>
      </View>
    );
  }

  return (
    <View style={[styles.root, { paddingTop: insets.top }]}>
      {/* HEADER */}
      <TabHeader title="MY" />

      <ScrollView
        showsVerticalScrollIndicator={false}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={PRIMARY} />}
        contentContainerStyle={{ paddingBottom: 100 }}
      >
        {/* USER ROW */}
        <View style={styles.userSection}>
          <View style={styles.userRow}>
            <Image
              source={user?.profileImageUrl ? { uri: getStorageUrl(user.profileImageUrl) } : PLACEHOLDER}
              style={styles.userAvatar}
            />
            <Text style={styles.userName}>{user?.name ?? ""}</Text>
            <Pressable style={styles.editBtn} onPress={() => router.push("/my/profile")}>
              <Text style={styles.editBtnTxt}>수정</Text>
            </Pressable>
          </View>
        </View>

        {/* MENU ITEMS */}
        <View style={styles.menuSection}>
          <MenuItem label="알림" onPress={() => router.push("/notifications")} />
          <MenuItem label="주소관리" onPress={() => router.push("/my/addresses")} />
          <MenuItem label="찜" onPress={() => router.push("/(tabs)/favorites")} />
          <MenuItem label="최근 본 전문가" onPress={() => router.push("/my/recent-experts")} />
          <MenuItem label="1:1 문의" onPress={() => router.push("/my/inquiry")} />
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
        <Pressable style={styles.logoutBtn} onPress={logout}>
          <Text style={styles.logoutTxt}>로그아웃</Text>
        </Pressable>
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
              <Image source={require("../../assets/images/icon-shop.png")} style={[{ width: 12, height: 12 }, { tintColor: "#fff" }]} resizeMode="contain" />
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
    height: 52,
    backgroundColor: "#fff",
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: "#E0E0E0",
  },
  logo: { width: 90, height: 28 },
  headerIcons: { flexDirection: "row", gap: 18, alignItems: "center" },
  bellBadge: {
    position: "absolute",
    top: -4,
    right: -4,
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

  loginGate: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 32,
    gap: 0,
  },
  loginGateAvatar: {
    width: 80,
    height: 80,
    borderRadius: 40,
    backgroundColor: "#E8E9EC",
    marginBottom: 20,
  },
  loginGateTitle: {
    fontSize: 18,
    fontWeight: "700",
    color: "#1A1A1A",
    textAlign: "center",
    lineHeight: 26,
    marginBottom: 10,
  },
  loginGateSub: {
    fontSize: 14,
    color: "#888",
    textAlign: "center",
    lineHeight: 21,
    marginBottom: 24,
  },
  loginGateBtn: {
    backgroundColor: PRIMARY,
    paddingHorizontal: 48,
    paddingVertical: 14,
    borderRadius: 12,
    marginBottom: 32,
  },
  loginGateBtnTxt: { color: "#fff", fontSize: 16, fontWeight: "700" },
  loginGateMenu: {
    alignSelf: "stretch",
    borderTopWidth: 1,
    borderTopColor: "#F0F0F0",
    marginTop: 8,
  },
});
