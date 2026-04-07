import React, { useCallback, useEffect, useRef, useState } from "react";
import {
  ActivityIndicator,
  Animated,
  Image,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { ms, hs, vs } from "@/lib/scale";
import { router, useFocusEffect } from "expo-router";
import { Feather } from "@expo/vector-icons";
import { PngIcon } from "@/components/PngIcon";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useAuth } from "@/contexts/AuthContext";
import { apiFetch } from "@/lib/api";
import { TabHeader } from "@/components/TabHeader";
import { getOrigin } from "@/lib/api";
import { LoginGate } from "@/components/LoginGate";
import { useResponsive, CONTENT_MAX_WIDTH } from "@/lib/responsive";
import { DesktopShell } from "@/components/desktop/DesktopShell";
import { NotificationsPanel } from "@/components/panels/NotificationsPanel";
import { AddressesPanel } from "@/components/panels/AddressesPanel";
import { RecentExpertsPanel } from "@/components/panels/RecentExpertsPanel";
import { InquiryPanel } from "@/components/panels/InquiryPanel";
import { NoticeListPanel } from "@/components/panels/NoticeListPanel";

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

type PanelKey = "notifications" | "addresses" | "recent-experts" | "inquiry" | "notices";

const PANEL_META: Record<PanelKey, { label: string; icon: string; desc: string }> = {
  notifications: { label: "알림", icon: "bell", desc: "새로운 알림을 확인하세요" },
  addresses: { label: "주소 관리", icon: "map-pin", desc: "배송 및 방문 수선 주소" },
  "recent-experts": { label: "최근 본 전문가", icon: "clock", desc: "최근 방문한 전문가" },
  inquiry: { label: "1:1 문의", icon: "message-circle", desc: "평일 10:00–22:00" },
  notices: { label: "공지사항 및 이용약관", icon: "volume-2", desc: "서비스 공지 및 약관" },
};

function PanelContent({ panelKey }: { panelKey: PanelKey }) {
  switch (panelKey) {
    case "notifications": return <NotificationsPanel />;
    case "addresses": return <AddressesPanel />;
    case "recent-experts": return <RecentExpertsPanel />;
    case "inquiry": return <InquiryPanel />;
    case "notices": return <NoticeListPanel />;
  }
}

export default function MyScreen() {
  const insets = useSafeAreaInsets();
  const { token, user, logout } = useAuth();
  const { isDesktop } = useResponsive();
  const [reviews, setReviews] = useState<Review[]>([]);
  const [reviewTotal, setReviewTotal] = useState(0);
  const [loading, setLoading] = useState(false);
  const [refreshing, setRefreshing] = useState(false);

  // Master-detail panel state
  const [panelKey, setPanelKey] = useState<PanelKey | null>(null);
  const [isPanelMounted, setIsPanelMounted] = useState(false);
  const slideAnim = useRef(new Animated.Value(0)).current;

  const openPanel = useCallback((key: PanelKey) => {
    setPanelKey(key);
    setIsPanelMounted(true);
    slideAnim.setValue(0);
    Animated.spring(slideAnim, {
      toValue: 1,
      tension: 90,
      friction: 14,
      useNativeDriver: false,
    }).start();
  }, [slideAnim]);

  const closePanel = useCallback(() => {
    Animated.timing(slideAnim, {
      toValue: 0,
      duration: 220,
      useNativeDriver: false,
    }).start(() => {
      setIsPanelMounted(false);
      setPanelKey(null);
    });
  }, [slideAnim]);

  const [isFocused, setIsFocused] = useState(true);
  useFocusEffect(
    useCallback(() => {
      setIsFocused(true);
      return () => {
        setIsFocused(false);
        // Close panel when tab loses focus
        if (isPanelMounted) closePanel();
      };
    }, [isPanelMounted, closePanel])
  );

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

  const MENU_ITEMS: { key: PanelKey | "favorites"; label: string }[] = [
    { key: "notifications", label: "알림" },
    { key: "addresses", label: "주소관리" },
    { key: "favorites", label: "찜" },
    { key: "recent-experts", label: "최근 본 전문가" },
    { key: "inquiry", label: "1:1 문의" },
    { key: "notices", label: "공지사항 및 이용약관" },
  ];

  const handleMenuPress = useCallback((key: PanelKey | "favorites") => {
    if (key === "favorites") {
      router.push("/(tabs)/favorites");
      return;
    }
    openPanel(key);
  }, [openPanel]);

  // ─── DESKTOP LAYOUT ───────────────────────────────────────────────────────
  if (isDesktop) {
    return (
      <DesktopShell isFocused={isFocused} backgroundColor="#F5F6F8" noPad scrollable={false}>
        <ScrollView
          showsVerticalScrollIndicator={false}
          refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={PRIMARY} />}
          contentContainerStyle={{ paddingBottom: 60 }}
        >
          <View style={dMy.container}>
            {token && <Text style={dMy.pageTitle}>MY</Text>}
            {!token ? (
              <View style={dMy.loginBox}>
                <Image source={PLACEHOLDER} style={{ width: 48, height: 48, opacity: 0.35 }} />
                <Text style={dMy.loginTitle}>{"로그인하고 더 많은\n기능을 이용해보세요"}</Text>
                <Text style={dMy.loginSub}>{"예약, 찜, 리뷰 등 다양한 서비스를\n로그인 후 이용할 수 있어요"}</Text>
                <Pressable style={dMy.loginBtn} onPress={() => router.push("/login")}>
                  <Text style={dMy.loginBtnTxt}>로그인</Text>
                </Pressable>
                <Pressable style={dMy.noticesRow} onPress={() => router.push("/my/notices")}>
                  <Text style={dMy.noticesLabel}>공지사항 및 이용약관</Text>
                  <PngIcon name="chevron-right" size={16} color="#CCC" />
                </Pressable>
              </View>
            ) : (
              <View style={dMy.masterDetail}>
                {/* ─────────────────────────────────────────────────────────
                    LEFT COLUMN
                    - Default: Profile card + Logout
                    - Panel open: Profile card + Compact menu + Logout
                ───────────────────────────────────────────────────────── */}
                <View style={dMy.leftCol}>
                  {/* Profile card */}
                  <View style={dMy.profileCard}>
                    <Image
                      source={user?.profileImageUrl ? { uri: getStorageUrl(user.profileImageUrl) } : PLACEHOLDER}
                      style={dMy.avatar}
                    />
                    <Text style={dMy.userName}>{user?.name ?? ""}</Text>
                    <Pressable style={dMy.editBtn} onPress={() => router.push("/my/profile")}>
                      <Text style={dMy.editBtnTxt}>프로필 수정</Text>
                    </Pressable>
                  </View>

                  {/* Compact menu: slides in to left column when panel opens */}
                  {isPanelMounted && (
                    <Animated.View
                      style={{
                        opacity: slideAnim,
                        transform: [
                          {
                            translateY: slideAnim.interpolate({
                              inputRange: [0, 1],
                              outputRange: [-12, 0],
                            }),
                          },
                        ],
                      }}
                    >
                      <View style={dMy.leftMenuCard}>
                        {MENU_ITEMS.map((item, i) => {
                          const isActive = panelKey === item.key;
                          return (
                            <Pressable
                              key={item.key}
                              style={[
                                dMy.leftMenuItem,
                                i < MENU_ITEMS.length - 1 && dMy.leftMenuItemBorder,
                                isActive && dMy.leftMenuItemActive,
                              ]}
                              onPress={() => handleMenuPress(item.key)}
                            >
                              {isActive && <View style={dMy.activeBar} />}
                              <Text style={[dMy.leftMenuLabel, isActive && dMy.leftMenuLabelActive]}>
                                {item.label}
                              </Text>
                              {item.key === "favorites" ? (
                                <Feather name="external-link" size={12} color="#C0C0C0" />
                              ) : (
                                <PngIcon name="chevron-right" size={13} color={isActive ? PRIMARY : "#CCC"} />
                              )}
                            </Pressable>
                          );
                        })}
                      </View>
                    </Animated.View>
                  )}

                  <Pressable style={dMy.logoutBtn} onPress={logout}>
                    <Text style={dMy.logoutTxt}>로그아웃</Text>
                  </Pressable>
                </View>

                {/* ─────────────────────────────────────────────────────────
                    RIGHT COLUMN
                    - Default: Full Menu card + Reviews
                    - Panel open: Panel content (slides in from right,
                                  menu card slides out to left)
                ───────────────────────────────────────────────────────── */}
                <View style={dMy.rightCol}>
                  {/* === DEFAULT: Menu card (fades + slides left when panel opens) === */}
                  {!isPanelMounted && (
                    <View>
                      <View style={dMy.menuCard}>
                        {MENU_ITEMS.map((item, i) => (
                          <Pressable
                            key={item.key}
                            style={[dMy.menuItem, i < MENU_ITEMS.length - 1 && dMy.menuItemBorder]}
                            onPress={() => handleMenuPress(item.key)}
                          >
                            <Text style={dMy.menuLabel}>{item.label}</Text>
                            {item.key === "favorites" ? (
                              <Feather name="external-link" size={14} color="#CCC" />
                            ) : (
                              <PngIcon name="chevron-right" size={16} color="#CCC" />
                            )}
                          </Pressable>
                        ))}
                      </View>

                      {/* Reviews */}
                      <View style={[dMy.reviewsHeader, { marginTop: 32 }]}>
                        <Text style={dMy.reviewsTitle}>내가 작성한 리뷰</Text>
                        <Text style={dMy.reviewsCount}>{reviewTotal}개</Text>
                      </View>
                      {loading ? (
                        <ActivityIndicator color={PRIMARY} style={{ marginTop: 40 }} />
                      ) : reviews.length === 0 ? (
                        <View style={dMy.emptyBox}>
                          <PngIcon name="star" size={36} color="#DDD" />
                          <Text style={dMy.emptyTxt}>아직 작성한 리뷰가 없습니다</Text>
                        </View>
                      ) : (
                        <View style={{ gap: 12 }}>
                          {reviews.map((r) => <ReviewCard key={r.id} review={r} />)}
                        </View>
                      )}
                    </View>
                  )}

                  {/* === PANEL: Slides in from right when menu item clicked === */}
                  {isPanelMounted && panelKey && (
                    <Animated.View
                      style={[
                        dMy.panelCard,
                        {
                          opacity: slideAnim,
                          transform: [
                            {
                              translateX: slideAnim.interpolate({
                                inputRange: [0, 1],
                                outputRange: [56, 0],
                              }),
                            },
                          ],
                        },
                      ]}
                    >
                      {/* Panel header */}
                      <View style={dMy.panelHeader}>
                        <View style={dMy.panelHeaderIconWrap}>
                          <Feather name={PANEL_META[panelKey].icon as any} size={20} color={PRIMARY} />
                        </View>
                        <View style={dMy.panelHeaderText}>
                          <Text style={dMy.panelTitle}>{PANEL_META[panelKey].label}</Text>
                          <Text style={dMy.panelDesc}>{PANEL_META[panelKey].desc}</Text>
                        </View>
                        <Pressable onPress={closePanel} hitSlop={12} style={dMy.panelCloseBtn}>
                          <Feather name="x" size={18} color="#999" />
                        </Pressable>
                      </View>
                      {/* Panel body */}
                      <View style={dMy.panelBody}>
                        <PanelContent panelKey={panelKey} />
                      </View>
                    </Animated.View>
                  )}
                </View>
              </View>
            )}
          </View>
        </ScrollView>
      </DesktopShell>
    );
  }

  // ─── MOBILE LAYOUT ────────────────────────────────────────────────────────
  if (!token) {
    return (
      <View style={[styles.root, { paddingTop: insets.top, backgroundColor: "#fff" }]}>
        <TabHeader title="MY" />
        <LoginGate
          iconName="user"
          title={"로그인하고 더 많은\n기능을 이용해보세요"}
          subtitle={"예약, 찜, 리뷰 등 다양한 서비스를\n로그인 후 이용할 수 있어요"}
          footer={
            <Pressable
              style={styles.noticesRow}
              onPress={() => router.push("/my/notices")}
            >
              <Text style={styles.noticesLabel}>공지사항 및 이용약관</Text>
              <PngIcon name="chevron-right" size={16} color="#CCC" />
            </Pressable>
          }
        />
      </View>
    );
  }

  return (
    <View style={[styles.root, { paddingTop: insets.top }]}>
      <TabHeader title="MY" />
      <ScrollView
        showsVerticalScrollIndicator={false}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={PRIMARY} />}
        contentContainerStyle={{ paddingBottom: 100 }}
      >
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

        <View style={styles.menuSection}>
          <MenuItem label="알림" onPress={() => router.push("/notifications")} />
          <MenuItem label="주소관리" onPress={() => router.push("/my/addresses")} />
          <MenuItem label="찜" onPress={() => router.push("/(tabs)/favorites")} />
          <MenuItem label="최근 본 전문가" onPress={() => router.push("/my/recent-experts")} />
          <MenuItem label="1:1 문의" onPress={() => router.push("/my/inquiry")} />
          <MenuItem label="공지사항 및 이용약관" onPress={() => router.push("/my/notices")} last />
        </View>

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
      <View style={styles.reviewTopRow}>
        <Text style={styles.reviewDate}>{fmtDate(review.createdAt)}</Text>
        <View style={styles.ratingPill}>
          <PngIcon name="star" size={13} color={PRIMARY} />
          <Text style={styles.ratingTxt}>{review.rating.toFixed(1)}</Text>
        </View>
      </View>
      {(review.shopName || review.expertName) && (
        <View style={styles.reviewShopRow}>
          {review.shopName && (
            <View style={styles.shopBadge}>
              <Image source={require("../../assets/images/icon-shop.png")} style={[{ width: 12, height: 12 }, { tintColor: "#fff" } as any]} resizeMode="contain" />
              <Text style={styles.shopBadgeTxt} numberOfLines={1}>{review.shopName}</Text>
            </View>
          )}
          {review.expertName && (
            <Text style={styles.expertNameTxt}>{review.expertName} 전문가</Text>
          )}
        </View>
      )}
      {photos.length > 0 && (
        <View style={styles.photoRow}>
          {photos.slice(0, 4).map((p, i) => (
            <Image key={i} source={{ uri: photoUrl(p) }} style={styles.photoThumb} resizeMode="cover" />
          ))}
        </View>
      )}
      {review.content ? (
        <Text style={styles.reviewContent} numberOfLines={4}>{review.content}</Text>
      ) : null}
    </View>
  );
}

// ─── DESKTOP STYLES ─────────────────────────────────────────────────────────
const dMy = StyleSheet.create({
  container: {
    maxWidth: CONTENT_MAX_WIDTH,
    alignSelf: "center",
    width: "100%",
    paddingHorizontal: 48,
    paddingTop: 40,
  },
  pageTitle: {
    fontSize: 28,
    fontWeight: "800",
    color: "#1A1A1A",
    marginBottom: 28,
  },
  loginBox: {
    alignItems: "center",
    justifyContent: "center",
    paddingVertical: 64,
    gap: 14,
    backgroundColor: "#fff",
    borderRadius: 20,
    padding: 48,
    maxWidth: 520,
    alignSelf: "center",
    width: "100%",
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.06,
    shadowRadius: 12,
    elevation: 2,
  },
  loginTitle: {
    fontSize: 20,
    fontWeight: "700",
    color: "#1A1A1A",
    textAlign: "center",
    lineHeight: 30,
  },
  loginSub: {
    fontSize: 14,
    color: "#888",
    textAlign: "center",
    lineHeight: 22,
  },
  loginBtn: {
    backgroundColor: PRIMARY,
    paddingHorizontal: 48,
    paddingVertical: 14,
    borderRadius: 10,
    marginTop: 8,
  },
  loginBtnTxt: { color: "#fff", fontWeight: "700", fontSize: 15 },
  noticesRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 20,
    paddingVertical: 16,
    borderTopWidth: 1,
    borderTopColor: "#F0F1F3",
    marginTop: 8,
    gap: 8,
  },
  noticesLabel: { fontSize: 14, color: "#666" },

  // Master-detail layout
  masterDetail: {
    flexDirection: "row",
    gap: 24,
    alignItems: "flex-start",
  },
  leftCol: {
    width: 260,
    gap: 14,
    flexShrink: 0,
  },
  rightCol: {
    flex: 1,
    minHeight: 480,
  },

  // Profile card (same as before)
  profileCard: {
    backgroundColor: "#fff",
    borderRadius: 16,
    padding: 24,
    alignItems: "center",
    gap: 12,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.05,
    shadowRadius: 6,
    elevation: 1,
  },
  avatar: {
    width: 72,
    height: 72,
    borderRadius: 36,
    backgroundColor: "#E8E9EC",
  },
  userName: {
    fontSize: 17,
    fontWeight: "700",
    color: "#1A1A1A",
    textAlign: "center",
  },
  editBtn: {
    borderWidth: 1,
    borderColor: "#D0D2D6",
    borderRadius: 20,
    paddingHorizontal: 18,
    paddingVertical: 7,
    marginTop: 2,
  },
  editBtnTxt: { fontSize: 13, fontWeight: "500", color: "#333" },

  // Left column menu (compact, always visible on left)
  leftMenuCard: {
    backgroundColor: "#fff",
    borderRadius: 14,
    overflow: "hidden",
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.05,
    shadowRadius: 6,
    elevation: 1,
  },
  leftMenuItem: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 16,
    paddingVertical: 14,
    gap: 8,
    position: "relative",
  },
  leftMenuItemBorder: {
    borderBottomWidth: 1,
    borderBottomColor: "#F5F6F8",
  },
  leftMenuItemActive: {
    backgroundColor: "#F0FBF5",
  },
  activeBar: {
    position: "absolute",
    left: 0,
    top: 8,
    bottom: 8,
    width: 3,
    backgroundColor: PRIMARY,
    borderRadius: 2,
  },
  leftMenuLabel: {
    flex: 1,
    fontSize: 13,
    color: "#1A1A1A",
  },
  leftMenuLabelActive: {
    color: PRIMARY,
    fontWeight: "600",
  },

  logoutBtn: {
    paddingVertical: 12,
    alignItems: "center",
    borderRadius: 12,
    borderWidth: 1,
    borderColor: "#E0E2E6",
    backgroundColor: "#fff",
  },
  logoutTxt: { fontSize: 14, color: "#EF4444", fontWeight: "500" },

  // Panel card (slides in from right)
  panelCard: {
    backgroundColor: "#fff",
    borderRadius: 18,
    overflow: "hidden",
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.08,
    shadowRadius: 16,
    elevation: 4,
    minHeight: 480,
    flex: 1,
  },
  panelHeader: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 20,
    paddingVertical: 18,
    borderBottomWidth: 1,
    borderBottomColor: "#F0F1F3",
    gap: 14,
  },
  panelHeaderIconWrap: {
    width: 42,
    height: 42,
    borderRadius: 12,
    backgroundColor: "#E8F5EE",
    alignItems: "center",
    justifyContent: "center",
    flexShrink: 0,
  },
  panelHeaderText: { flex: 1, gap: 2 },
  panelTitle: { fontSize: 17, fontWeight: "700", color: "#1A1A1A" },
  panelDesc: { fontSize: 12, color: "#999" },
  panelCloseBtn: {
    padding: 6,
    borderRadius: 8,
    backgroundColor: "#F5F6F8",
  },
  panelBody: { flex: 1 },

  // Reviews section (default right col content)
  reviewsHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: 16,
  },
  reviewsTitle: { fontSize: 20, fontWeight: "700", color: "#1A1A1A" },
  reviewsCount: { fontSize: 14, color: "#888" },
  emptyBox: {
    alignItems: "center",
    justifyContent: "center",
    paddingVertical: 60,
    gap: 12,
    backgroundColor: "#fff",
    borderRadius: 16,
  },
  emptyTxt: { fontSize: 15, color: "#BBB" },
});

// ─── MOBILE STYLES ──────────────────────────────────────────────────────────
const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: "#F5F6F8" },

  userSection: {
    backgroundColor: "#fff",
    paddingHorizontal: hs(20),
    paddingVertical: vs(18),
  },
  userRow: { flexDirection: "row", alignItems: "center", gap: hs(14) },
  userAvatar: {
    width: hs(52),
    height: hs(52),
    borderRadius: hs(26),
    backgroundColor: "#E8E9EC",
  },
  userName: { flex: 1, fontSize: ms(17), fontWeight: "700", color: "#1A1A1A" },
  editBtn: {
    borderWidth: 1,
    borderColor: "#D0D2D6",
    borderRadius: hs(20),
    paddingHorizontal: hs(18),
    paddingVertical: vs(7),
  },
  editBtnTxt: { fontSize: ms(13), fontWeight: "500", color: "#333" },

  menuSection: {
    backgroundColor: "#fff",
    marginTop: vs(8),
    borderTopWidth: 1,
    borderBottomWidth: 1,
    borderColor: "#EBEBEB",
  },
  menuItem: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: hs(20),
    paddingVertical: vs(17),
    borderBottomWidth: 1,
    borderBottomColor: "#F5F6F8",
  },
  menuItemLast: { borderBottomWidth: 0 },
  menuLabel: { fontSize: ms(15), color: "#1A1A1A" },

  reviewsHeaderRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    paddingHorizontal: hs(20),
    paddingTop: vs(22),
    paddingBottom: vs(4),
  },
  reviewsTitle: { fontSize: ms(16), fontWeight: "700", color: "#1A1A1A" },
  reviewsCount: { fontSize: ms(14), color: "#888" },

  reviewCard: {
    backgroundColor: "#fff",
    paddingHorizontal: hs(20),
    paddingVertical: vs(16),
    borderBottomWidth: 1,
    borderBottomColor: "#F0F1F3",
    gap: vs(8),
  },
  reviewTopRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },
  reviewDate: { fontSize: ms(13), color: "#888" },
  ratingPill: { flexDirection: "row", alignItems: "center", gap: hs(4) },
  ratingTxt: { fontSize: ms(14), fontWeight: "700", color: PRIMARY },
  reviewShopRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: hs(8),
    flexWrap: "wrap",
  },
  shopBadge: {
    flexDirection: "row",
    alignItems: "center",
    gap: hs(3),
    backgroundColor: PRIMARY,
    borderRadius: hs(10),
    paddingHorizontal: hs(8),
    paddingVertical: vs(3),
  },
  shopBadgeTxt: { fontSize: ms(11), fontWeight: "600", color: "#fff", maxWidth: hs(100) },
  expertNameTxt: { fontSize: ms(13), color: "#555" },
  photoRow: { flexDirection: "row", gap: hs(8), marginTop: vs(2) },
  photoThumb: {
    width: hs(76),
    height: hs(76),
    borderRadius: hs(8),
    backgroundColor: "#E4E6EA",
  },
  reviewContent: {
    fontSize: ms(14),
    color: "#444",
    lineHeight: ms(21),
  },

  emptyBox: {
    alignItems: "center",
    paddingVertical: vs(48),
    gap: vs(10),
  },
  emptyTxt: { fontSize: ms(15), color: "#BBB" },

  logoutBtn: {
    marginHorizontal: hs(20),
    marginTop: vs(28),
    paddingVertical: vs(14),
    alignItems: "center",
    borderRadius: hs(10),
    borderWidth: 1,
    borderColor: "#E0E2E6",
    backgroundColor: "#fff",
  },
  logoutTxt: { fontSize: ms(14), color: "#EF4444", fontWeight: "500" },

  noticesRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: hs(20),
    paddingVertical: vs(18),
    borderTopWidth: 1,
    borderTopColor: "#F0F1F3",
    backgroundColor: "#fff",
  },
  noticesLabel: {
    fontSize: ms(15),
    color: "#444",
  },
});
