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
import { DesktopLoginGate } from "@/components/desktop/DesktopLoginGate";
import { D_TOKENS } from "@/lib/desktopStyles";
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
  notifications:    { label: "알림",              icon: "bell",           desc: "새로운 알림을 확인하세요" },
  addresses:        { label: "주소 관리",           icon: "map-pin",        desc: "배송 및 방문 수선 주소" },
  "recent-experts": { label: "최근 본 전문가",      icon: "clock",          desc: "최근 방문한 전문가" },
  inquiry:          { label: "1:1 문의",            icon: "message-circle", desc: "평일 10:00–22:00" },
  notices:          { label: "공지사항 및 이용약관", icon: "volume-2",       desc: "서비스 공지 및 약관" },
};

// ─── Panel items (찜 제거) ───────────────────────────────────────────────────
const MENU_ITEMS: { key: PanelKey; label: string }[] = [
  { key: "notifications",    label: "알림" },
  { key: "addresses",        label: "주소관리" },
  { key: "recent-experts",   label: "최근 본 전문가" },
  { key: "inquiry",          label: "1:1 문의" },
  { key: "notices",          label: "공지사항 및 이용약관" },
];

function PanelContent({ panelKey }: { panelKey: PanelKey }) {
  switch (panelKey) {
    case "notifications":    return <NotificationsPanel />;
    case "addresses":        return <AddressesPanel />;
    case "recent-experts":   return <RecentExpertsPanel />;
    case "inquiry":          return <InquiryPanel />;
    case "notices":          return <NoticeListPanel />;
  }
}

export default function MyScreen() {
  const insets = useSafeAreaInsets();
  const { token, user, logout } = useAuth();
  const { isDesktop } = useResponsive();
  const [reviews, setReviews]     = useState<Review[]>([]);
  const [reviewTotal, setReviewTotal] = useState(0);
  const [loading, setLoading]     = useState(false);
  const [refreshing, setRefreshing] = useState(false);

  // Master-detail panel state
  const [panelKey, setPanelKey]         = useState<PanelKey | null>(null);
  const [isPanelMounted, setIsPanelMounted] = useState(false);
  const slideAnim = useRef(new Animated.Value(0)).current;

  const openPanel = useCallback((key: PanelKey) => {
    setPanelKey(key);
    setIsPanelMounted(true);
    slideAnim.setValue(0);
    Animated.spring(slideAnim, { toValue: 1, tension: 90, friction: 14, useNativeDriver: false }).start();
  }, [slideAnim]);

  const closePanel = useCallback(() => {
    Animated.timing(slideAnim, { toValue: 0, duration: 220, useNativeDriver: false }).start(() => {
      setIsPanelMounted(false);
      setPanelKey(null);
    });
  }, [slideAnim]);

  const [isFocused, setIsFocused] = useState(true);
  useFocusEffect(
    useCallback(() => {
      setIsFocused(true);
      return () => { setIsFocused(false); if (isPanelMounted) closePanel(); };
    }, [isPanelMounted, closePanel])
  );

  const fetchReviews = useCallback(async () => {
    if (!token) return;
    try {
      const data = await apiFetch<{ reviews: Review[]; total: number }>("/my/reviews");
      setReviews(data.reviews || []);
      setReviewTotal(data.total ?? data.reviews?.length ?? 0);
    } catch { setReviews([]); }
  }, [token]);

  useEffect(() => { setLoading(true); fetchReviews().finally(() => setLoading(false)); }, [fetchReviews]);

  const onRefresh = useCallback(async () => {
    setRefreshing(true);
    await fetchReviews();
    setRefreshing(false);
  }, [fetchReviews]);

  // ─── DESKTOP ─────────────────────────────────────────────────────────────
  if (isDesktop) {
    return (
      <DesktopShell isFocused={isFocused} backgroundColor="#F0F2F5" noPad scrollable={false}>
        {/* ── LOGGED OUT ─────────────────────────────────────────────────── */}
        {!token ? (
          <DesktopLoginGate
            iconName="user"
            title={"로그인하고 더 많은\n기능을 이용해보세요"}
            subtitle={"예약, 찜, 리뷰 등 다양한 서비스를\n로그인 후 이용할 수 있어요"}
            onLogin={() => router.push("/login")}
            features={[
              { icon: "scissors", title: "수선 예약 & 관리", desc: "예약 현황과 수선 진행 상태를 실시간 확인" },
              { icon: "heart", title: "찜 목록", desc: "마음에 드는 수선집·전문가를 저장하고 비교" },
              { icon: "star", title: "리뷰 관리", desc: "수선 완료 후 솔직한 리뷰를 남겨보세요" },
            ]}
          />
        ) : isPanelMounted ? (
          /* ── PANEL OPEN: flex layout (no outer scroll, panels scroll inside) ── */
          <View style={dMy.panelLayout}>
            <View style={dMy.panelLayoutInner}>
              {/* LEFT */}
              <View style={dMy.leftCol}>
                {/* Profile */}
                <View style={dMy.profileCard}>
                  <Image
                    source={user?.profileImageUrl ? { uri: getStorageUrl(user.profileImageUrl) } : PLACEHOLDER}
                    style={dMy.avatar}
                  />
                  <View style={dMy.profileInfo}>
                    <Text style={dMy.userName}>{user?.name ?? ""}</Text>
                    <Pressable style={dMy.editBtn} onPress={() => router.push("/my/profile")}>
                      <Text style={dMy.editBtnTxt}>프로필 수정</Text>
                    </Pressable>
                  </View>
                </View>

                {/* Compact menu: slides in when panel opens */}
                <Animated.View
                  style={{
                    opacity: slideAnim,
                    transform: [{ translateY: slideAnim.interpolate({ inputRange: [0, 1], outputRange: [-10, 0] }) }],
                  }}
                >
                  <View style={dMy.sideMenuCard}>
                    {MENU_ITEMS.map((item, i) => {
                      const isActive = panelKey === item.key;
                      return (
                        <Pressable
                          key={item.key}
                          style={[
                            dMy.sideMenuItem,
                            i < MENU_ITEMS.length - 1 && dMy.sideMenuItemBorder,
                            isActive && dMy.sideMenuItemActive,
                          ]}
                          onPress={() => openPanel(item.key)}
                        >
                          {isActive && <View style={dMy.sideActiveBar} />}
                          <Feather
                            name={PANEL_META[item.key].icon as any}
                            size={14}
                            color={isActive ? PRIMARY : "#AAA"}
                            style={{ marginRight: 8 }}
                          />
                          <Text style={[dMy.sideMenuLabel, isActive && dMy.sideMenuLabelActive]}>
                            {item.label}
                          </Text>
                          {isActive && <Feather name="chevron-right" size={12} color={PRIMARY} />}
                        </Pressable>
                      );
                    })}
                  </View>
                </Animated.View>

                <Pressable style={dMy.logoutBtn} onPress={logout}>
                  <Feather name="log-out" size={14} color="#EF4444" />
                  <Text style={dMy.logoutTxt}>로그아웃</Text>
                </Pressable>
              </View>

              {/* RIGHT: Panel (fills remaining height) */}
              {panelKey && (
                <Animated.View
                  style={[
                    dMy.panelCard,
                    {
                      opacity: slideAnim,
                      transform: [{ translateX: slideAnim.interpolate({ inputRange: [0, 1], outputRange: [48, 0] }) }],
                    },
                  ]}
                >
                  {/* Panel header */}
                  <View style={dMy.panelHeader}>
                    <View style={dMy.panelHeaderIconWrap}>
                      <Feather name={PANEL_META[panelKey].icon as any} size={18} color={PRIMARY} />
                    </View>
                    <View style={{ flex: 1 }}>
                      <Text style={dMy.panelTitle}>{PANEL_META[panelKey].label}</Text>
                      <Text style={dMy.panelDesc}>{PANEL_META[panelKey].desc}</Text>
                    </View>
                    <Pressable onPress={closePanel} hitSlop={12} style={dMy.panelCloseBtn}>
                      <Feather name="x" size={17} color="#888" />
                    </Pressable>
                  </View>
                  {/* Panel body: flex:1 fills remaining height */}
                  <View style={dMy.panelBody}>
                    <PanelContent panelKey={panelKey} />
                  </View>
                </Animated.View>
              )}
            </View>
          </View>
        ) : (
          /* ── DEFAULT: scrollable layout (menu + reviews) ── */
          <ScrollView
            showsVerticalScrollIndicator={false}
            refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={PRIMARY} />}
            contentContainerStyle={{ paddingBottom: 80 }}
          >
            <View style={dMy.scrollContainer}>
              <View style={dMy.pageHeader}>
                <View style={dMy.pageHeaderIcon}>
                  <Feather name="user" size={22} color={PRIMARY} />
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={dMy.pageTitle}>MY</Text>
                  <Text style={dMy.pageSubtitle}>프로필, 리뷰, 알림 등을 관리하세요</Text>
                </View>
              </View>
              <View style={dMy.defaultLayout}>
                {/* LEFT: Profile + Logout */}
                <View style={dMy.leftColDefault}>
                  <View style={dMy.profileCardLarge}>
                    <Image
                      source={user?.profileImageUrl ? { uri: getStorageUrl(user.profileImageUrl) } : PLACEHOLDER}
                      style={dMy.avatarLarge}
                    />
                    <Text style={dMy.userNameLarge}>{user?.name ?? ""}</Text>
                    <Pressable style={dMy.editBtnLarge} onPress={() => router.push("/my/profile")}>
                      <Text style={dMy.editBtnLargeTxt}>프로필 수정</Text>
                    </Pressable>
                  </View>
                  <Pressable style={dMy.logoutBtnDefault} onPress={logout}>
                    <Feather name="log-out" size={14} color="#EF4444" />
                    <Text style={dMy.logoutTxt}>로그아웃</Text>
                  </Pressable>
                </View>

                {/* RIGHT: Menu + Reviews */}
                <View style={dMy.rightColDefault}>
                  <View style={dMy.menuCard}>
                    {MENU_ITEMS.map((item, i) => (
                      <Pressable
                        key={item.key}
                        style={[dMy.menuItem, i < MENU_ITEMS.length - 1 && dMy.menuItemBorder]}
                        onPress={() => openPanel(item.key)}
                      >
                        <View style={dMy.menuItemIconWrap}>
                          <Feather name={PANEL_META[item.key].icon as any} size={15} color={PRIMARY} />
                        </View>
                        <Text style={dMy.menuLabel}>{item.label}</Text>
                        <Feather name="chevron-right" size={15} color="#CCC" style={{ marginLeft: "auto" as any }} />
                      </Pressable>
                    ))}
                  </View>

                  {/* Reviews */}
                  <View style={dMy.reviewsSection}>
                    <View style={dMy.reviewsHeader}>
                      <Text style={dMy.reviewsTitle}>내가 작성한 리뷰</Text>
                      <Text style={dMy.reviewsCount}>{reviewTotal}개</Text>
                    </View>
                    {loading ? (
                      <ActivityIndicator color={PRIMARY} style={{ marginTop: 32 }} />
                    ) : reviews.length === 0 ? (
                      <View style={dMy.emptyBox}>
                        <Feather name="star" size={32} color="#DDD" />
                        <Text style={dMy.emptyTxt}>아직 작성한 리뷰가 없습니다</Text>
                      </View>
                    ) : (
                      <View style={{ gap: 10 }}>
                        {reviews.map((r) => <ReviewCard key={r.id} review={r} />)}
                      </View>
                    )}
                  </View>
                </View>
              </View>
            </View>
          </ScrollView>
        )}
      </DesktopShell>
    );
  }

  // ─── MOBILE ───────────────────────────────────────────────────────────────
  if (!token) {
    return (
      <View style={[mob.root, { paddingTop: insets.top, backgroundColor: "#fff" }]}>
        <TabHeader title="MY" />
        <LoginGate
          iconName="user"
          title={"로그인하고 더 많은\n기능을 이용해보세요"}
          subtitle={"예약, 찜, 리뷰 등 다양한 서비스를\n로그인 후 이용할 수 있어요"}
          footer={
            <Pressable style={mob.noticesRow} onPress={() => router.push("/my/notices")}>
              <Text style={mob.noticesLabel}>공지사항 및 이용약관</Text>
              <PngIcon name="chevron-right" size={16} color="#CCC" />
            </Pressable>
          }
        />
      </View>
    );
  }

  return (
    <View style={[mob.root, { paddingTop: insets.top }]}>
      <TabHeader title="MY" />
      <ScrollView
        showsVerticalScrollIndicator={false}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={PRIMARY} />}
        contentContainerStyle={{ paddingBottom: 100 }}
      >
        <View style={mob.userSection}>
          <View style={mob.userRow}>
            <Image
              source={user?.profileImageUrl ? { uri: getStorageUrl(user.profileImageUrl) } : PLACEHOLDER}
              style={mob.userAvatar}
            />
            <Text style={mob.userName}>{user?.name ?? ""}</Text>
            <Pressable style={mob.editBtn} onPress={() => router.push("/my/profile")}>
              <Text style={mob.editBtnTxt}>수정</Text>
            </Pressable>
          </View>
        </View>

        <View style={mob.menuSection}>
          <MobMenuItem label="알림"            onPress={() => router.push("/notifications")} />
          <MobMenuItem label="주소관리"         onPress={() => router.push("/my/addresses")} />
          <MobMenuItem label="최근 본 전문가"   onPress={() => router.push("/my/recent-experts")} />
          <MobMenuItem label="1:1 문의"         onPress={() => router.push("/my/inquiry")} />
          <MobMenuItem label="공지사항 및 이용약관" onPress={() => router.push("/my/notices")} last />
        </View>

        <View style={mob.reviewsHeaderRow}>
          <Text style={mob.reviewsTitle}>내가 작성한 리뷰</Text>
          <Text style={mob.reviewsCount}>{reviewTotal}개</Text>
        </View>

        {loading ? (
          <ActivityIndicator color={PRIMARY} style={{ marginTop: 30 }} />
        ) : reviews.length === 0 ? (
          <View style={mob.emptyBox}>
            <PngIcon name="star" size={36} color="#DDD" />
            <Text style={mob.emptyTxt}>아직 작성한 리뷰가 없습니다</Text>
          </View>
        ) : (
          reviews.map((r) => <ReviewCard key={r.id} review={r} />)
        )}

        <Pressable style={mob.logoutBtn} onPress={logout}>
          <Text style={mob.logoutTxt}>로그아웃</Text>
        </Pressable>
      </ScrollView>
    </View>
  );
}

function MobMenuItem({ label, onPress, last = false }: { label: string; onPress: () => void; last?: boolean }) {
  return (
    <Pressable style={[mob.menuItem, last && mob.menuItemLast]} onPress={onPress}>
      <Text style={mob.menuLabel}>{label}</Text>
      <PngIcon name="chevron-right" size={18} color="#AAA" />
    </Pressable>
  );
}

function ReviewCard({ review }: { review: Review }) {
  const photos = (review.photos ?? []).filter(Boolean);
  return (
    <View style={mob.reviewCard}>
      <View style={mob.reviewTopRow}>
        <Text style={mob.reviewDate}>{fmtDate(review.createdAt)}</Text>
        <View style={mob.ratingPill}>
          <PngIcon name="star" size={13} color={PRIMARY} />
          <Text style={mob.ratingTxt}>{review.rating.toFixed(1)}</Text>
        </View>
      </View>
      {(review.shopName || review.expertName) && (
        <View style={mob.reviewShopRow}>
          {review.shopName && (
            <View style={mob.shopBadge}>
              <Image source={require("../../assets/images/icon-shop.png")} style={[{ width: 12, height: 12 }, { tintColor: "#fff" } as any]} resizeMode="contain" />
              <Text style={mob.shopBadgeTxt} numberOfLines={1}>{review.shopName}</Text>
            </View>
          )}
          {review.expertName && <Text style={mob.expertNameTxt}>{review.expertName} 전문가</Text>}
        </View>
      )}
      {photos.length > 0 && (
        <View style={mob.photoRow}>
          {photos.slice(0, 4).map((p, i) => (
            <Image key={i} source={{ uri: photoUrl(p) }} style={mob.photoThumb} resizeMode="cover" />
          ))}
        </View>
      )}
      {review.content ? <Text style={mob.reviewContent} numberOfLines={4}>{review.content}</Text> : null}
    </View>
  );
}

// ─── DESKTOP STYLES ──────────────────────────────────────────────────────────
const dMy = StyleSheet.create({
  // ── Login (not authed) ──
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
    backgroundColor: PRIMARY, paddingHorizontal: 48, paddingVertical: 13,
    borderRadius: 10, marginTop: 8,
  },
  loginBtnTxt: { color: "#fff", fontWeight: "700", fontSize: 15 },
  noticesRow: {
    flexDirection: "row", alignItems: "center", gap: 6,
    paddingTop: 16, borderTopWidth: 1, borderTopColor: "#F0F1F3", marginTop: 4, width: "100%",
    justifyContent: "center",
  },
  noticesLabel: { fontSize: 13, color: "#888" },

  // ── Panel-open layout (flex, fills viewport height) ──
  panelLayout: {
    flex: 1,
    paddingHorizontal: 0,
  },
  panelLayoutInner: {
    flex: 1,
    flexDirection: "row",
    maxWidth: CONTENT_MAX_WIDTH,
    alignSelf: "center",
    width: "100%",
    paddingHorizontal: 48,
    paddingTop: 32,
    paddingBottom: 32,
    gap: 20,
  },

  // ── Left column (panel-open) ──
  leftCol: { width: 240, gap: 12, flexShrink: 0 },

  // Compact horizontal profile card
  profileCard: {
    backgroundColor: "#fff",
    borderRadius: 14,
    borderWidth: 1,
    borderColor: "#E4E7EC",
    padding: 16,
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.04,
    shadowRadius: 8,
  },
  avatar: { width: 44, height: 44, borderRadius: 22, backgroundColor: "#E8E9EC", flexShrink: 0 },
  profileInfo: { flex: 1, gap: 6 },
  userName: { fontSize: 15, fontWeight: "700", color: "#1A1A1A" },
  editBtn: {
    borderWidth: 1, borderColor: "#D8DADF", borderRadius: 6,
    paddingHorizontal: 10, paddingVertical: 4, alignSelf: "flex-start",
  },
  editBtnTxt: { fontSize: 11, fontWeight: "500", color: "#555" },

  // Side menu
  sideMenuCard: {
    backgroundColor: "#fff",
    borderRadius: 14,
    borderWidth: 1,
    borderColor: "#E4E7EC",
    overflow: "hidden",
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.04,
    shadowRadius: 8,
  },
  sideMenuItem: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 14,
    paddingVertical: 13,
    position: "relative",
  },
  sideMenuItemBorder: { borderBottomWidth: 1, borderBottomColor: "#F3F4F6" },
  sideMenuItemActive: { backgroundColor: "#F0FBF5" },
  sideActiveBar: {
    position: "absolute", left: 0, top: 6, bottom: 6,
    width: 3, backgroundColor: PRIMARY, borderRadius: 2,
  },
  sideMenuLabel: { flex: 1, fontSize: 13, color: "#444" },
  sideMenuLabelActive: { color: PRIMARY, fontWeight: "600" },

  logoutBtn: {
    flexDirection: "row", alignItems: "center", justifyContent: "center",
    gap: 6, paddingVertical: 11, borderRadius: 10,
    borderWidth: 1, borderColor: "#EDEDED", backgroundColor: "#fff",
  },
  logoutTxt: { fontSize: 13, color: "#EF4444", fontWeight: "500" },

  // ── Panel card (fills right column) ──
  panelCard: {
    flex: 1,
    backgroundColor: "#fff",
    borderRadius: 16,
    overflow: "hidden",
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.08,
    shadowRadius: 16,
  },
  panelHeader: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 20,
    paddingVertical: 16,
    borderBottomWidth: 1,
    borderBottomColor: "#F0F1F3",
    gap: 12,
    backgroundColor: "#FAFAFA",
  },
  panelHeaderIconWrap: {
    width: 38, height: 38, borderRadius: 10,
    backgroundColor: "#E8F5EE",
    alignItems: "center", justifyContent: "center", flexShrink: 0,
  },
  panelTitle: { fontSize: 16, fontWeight: "700", color: "#1A1A1A" },
  panelDesc: { fontSize: 11, color: "#AAA", marginTop: 1 },
  panelCloseBtn: {
    padding: 6, borderRadius: 8, backgroundColor: "#F3F4F6",
  },
  panelBody: { flex: 1 },

  // ── Default layout (no panel, scrollable) ──
  scrollContainer: {
    maxWidth: CONTENT_MAX_WIDTH,
    alignSelf: "center",
    width: "100%",
    paddingHorizontal: 48,
    paddingTop: 40,
  },
  pageHeader: {
    flexDirection: "row",
    alignItems: "center",
    gap: 16,
    marginBottom: 28,
  },
  pageHeaderIcon: {
    width: 48,
    height: 48,
    borderRadius: 14,
    backgroundColor: "#ECFDF5",
    alignItems: "center",
    justifyContent: "center",
    flexShrink: 0,
  },
  pageTitle: { fontSize: 24, fontWeight: "800", color: "#111827", letterSpacing: -0.4 },
  pageSubtitle: { fontSize: 14, color: "#6B7280", marginTop: 2 },
  defaultLayout: { flexDirection: "row", gap: 24, alignItems: "flex-start" },

  leftColDefault: { width: 240, gap: 14, flexShrink: 0 },
  profileCardLarge: {
    backgroundColor: "#fff",
    borderRadius: 16,
    borderWidth: 1,
    borderColor: "#E4E7EC",
    padding: 28,
    alignItems: "center",
    gap: 10,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.04,
    shadowRadius: 8,
  },
  avatarLarge: { width: 76, height: 76, borderRadius: 38, backgroundColor: "#E8E9EC" },
  userNameLarge: { fontSize: 17, fontWeight: "700", color: "#1A1A1A", textAlign: "center" },
  editBtnLarge: {
    borderWidth: 1, borderColor: "#D0D2D6", borderRadius: 20,
    paddingHorizontal: 18, paddingVertical: 7, marginTop: 2,
  },
  editBtnLargeTxt: { fontSize: 13, fontWeight: "500", color: "#333" },
  logoutBtnDefault: {
    flexDirection: "row", alignItems: "center", justifyContent: "center",
    gap: 6, paddingVertical: 12, borderRadius: 10,
    borderWidth: 1, borderColor: "#EDEDED", backgroundColor: "#fff",
  },

  rightColDefault: { flex: 1, gap: 0 },
  menuCard: {
    backgroundColor: "#fff",
    borderRadius: 14,
    borderWidth: 1,
    borderColor: "#E4E7EC",
    overflow: "hidden",
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.04,
    shadowRadius: 8,
  },
  menuItem: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 18,
    paddingVertical: 16,
    gap: 12,
  },
  menuItemBorder: { borderBottomWidth: 1, borderBottomColor: "#F3F4F6" },
  menuItemIconWrap: {
    width: 32, height: 32, borderRadius: 8,
    backgroundColor: "#E8F5EE",
    alignItems: "center", justifyContent: "center",
    flexShrink: 0,
  },
  menuLabel: { flex: 1, fontSize: 14, color: "#1A1A1A", fontWeight: "500" },

  reviewsSection: { marginTop: 28 },
  reviewsHeader: {
    flexDirection: "row", alignItems: "center", justifyContent: "space-between", marginBottom: 14,
  },
  reviewsTitle: { fontSize: 18, fontWeight: "700", color: "#1A1A1A" },
  reviewsCount: { fontSize: 13, color: "#999" },
  emptyBox: {
    alignItems: "center", justifyContent: "center", paddingVertical: 48, gap: 10,
    backgroundColor: "#fff", borderRadius: 14,
  },
  emptyTxt: { fontSize: 14, color: "#CCC" },
});

// ─── MOBILE STYLES ────────────────────────────────────────────────────────────
const mob = StyleSheet.create({
  root: { flex: 1, backgroundColor: "#F5F6F8" },

  userSection: { backgroundColor: "#fff", paddingHorizontal: hs(20), paddingVertical: vs(18) },
  userRow: { flexDirection: "row", alignItems: "center", gap: hs(14) },
  userAvatar: { width: hs(52), height: hs(52), borderRadius: hs(26), backgroundColor: "#E8E9EC" },
  userName: { flex: 1, fontSize: ms(17), fontWeight: "700", color: "#1A1A1A" },
  editBtn: {
    borderWidth: 1, borderColor: "#D0D2D6", borderRadius: hs(20),
    paddingHorizontal: hs(18), paddingVertical: vs(7),
  },
  editBtnTxt: { fontSize: ms(13), fontWeight: "500", color: "#333" },

  menuSection: {
    backgroundColor: "#fff", marginTop: vs(8),
    borderTopWidth: 1, borderBottomWidth: 1, borderColor: "#EBEBEB",
  },
  menuItem: {
    flexDirection: "row", alignItems: "center", justifyContent: "space-between",
    paddingHorizontal: hs(20), paddingVertical: vs(17),
    borderBottomWidth: 1, borderBottomColor: "#F5F6F8",
  },
  menuItemLast: { borderBottomWidth: 0 },
  menuLabel: { fontSize: ms(15), color: "#1A1A1A" },

  reviewsHeaderRow: {
    flexDirection: "row", justifyContent: "space-between", alignItems: "center",
    paddingHorizontal: hs(20), paddingTop: vs(22), paddingBottom: vs(4),
  },
  reviewsTitle: { fontSize: ms(16), fontWeight: "700", color: "#1A1A1A" },
  reviewsCount: { fontSize: ms(14), color: "#888" },

  reviewCard: {
    backgroundColor: "#fff", paddingHorizontal: hs(20), paddingVertical: vs(16),
    borderBottomWidth: 1, borderBottomColor: "#F0F1F3", gap: vs(8),
  },
  reviewTopRow: { flexDirection: "row", justifyContent: "space-between", alignItems: "center" },
  reviewDate: { fontSize: ms(13), color: "#888" },
  ratingPill: { flexDirection: "row", alignItems: "center", gap: hs(4) },
  ratingTxt: { fontSize: ms(14), fontWeight: "700", color: PRIMARY },
  reviewShopRow: { flexDirection: "row", alignItems: "center", gap: hs(8), flexWrap: "wrap" },
  shopBadge: {
    flexDirection: "row", alignItems: "center", gap: hs(3),
    backgroundColor: PRIMARY, borderRadius: hs(10), paddingHorizontal: hs(8), paddingVertical: vs(3),
  },
  shopBadgeTxt: { fontSize: ms(11), fontWeight: "600", color: "#fff", maxWidth: hs(100) },
  expertNameTxt: { fontSize: ms(13), color: "#555" },
  photoRow: { flexDirection: "row", gap: hs(8), marginTop: vs(2) },
  photoThumb: { width: hs(76), height: hs(76), borderRadius: hs(8), backgroundColor: "#E4E6EA" },
  reviewContent: { fontSize: ms(14), color: "#444", lineHeight: ms(21) },

  emptyBox: { alignItems: "center", paddingVertical: vs(48), gap: vs(10) },
  emptyTxt: { fontSize: ms(15), color: "#BBB" },

  logoutBtn: {
    marginHorizontal: hs(20), marginTop: vs(28), paddingVertical: vs(14),
    alignItems: "center", borderRadius: hs(10), borderWidth: 1,
    borderColor: "#E0E2E6", backgroundColor: "#fff",
  },
  logoutTxt: { fontSize: ms(14), color: "#EF4444", fontWeight: "500" },

  noticesRow: {
    flexDirection: "row", alignItems: "center", justifyContent: "space-between",
    paddingHorizontal: hs(20), paddingVertical: vs(18),
    borderTopWidth: 1, borderTopColor: "#F0F1F3", backgroundColor: "#fff",
  },
  noticesLabel: { fontSize: ms(15), color: "#444" },
});
