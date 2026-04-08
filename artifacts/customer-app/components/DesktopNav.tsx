import React, { useRef, useState } from "react";
import {
  Animated,
  Image,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { router, useSegments } from "expo-router";
import { useAuth } from "@/contexts/AuthContext";
import { useNotification } from "@/contexts/NotificationContext";
import { useCart } from "@/contexts/CartContext";
import { useLoginModal } from "@/contexts/LoginModalContext";
import { DESKTOP_NAV_HEIGHT } from "@/lib/responsive";
import { webStyle, marginLeftAuto, WebStyleMap } from "@/lib/webStyles";
import { Feather } from "@expo/vector-icons";

if (Platform.OS === "web" && typeof document !== "undefined") {
  const styleId = "__desktop-nav-hover-styles";
  if (!document.getElementById(styleId)) {
    const el = document.createElement("style");
    el.id = styleId;
    el.textContent = `
      .__nav-link-btn { cursor: pointer; }
      .__nav-link-btn:hover { background: rgba(45,178,94,0.06) !important; border-radius: 8px; }
      .__nav-link-btn:hover .__nav-link-text { color: #1A1A1A !important; }
      .__nav-link-btn:focus-visible { outline: 2px solid #2DB25E; outline-offset: 2px; border-radius: 8px; }
      .__icon-btn { cursor: pointer; }
      .__icon-btn:hover { background: rgba(0,0,0,0.05) !important; }
      .__icon-btn:focus-visible { outline: 2px solid #2DB25E; outline-offset: 2px; border-radius: 10px; }
      .__login-btn { cursor: pointer; }
      .__login-btn:hover { background: #24964F !important; }
      .__login-btn:focus-visible { outline: 2px solid #2DB25E; outline-offset: 3px; border-radius: 10px; }
      .__avatar-btn { cursor: pointer; }
      .__avatar-btn:hover { opacity: 0.82; }
      .__avatar-btn:focus-visible { outline: 2px solid #2DB25E; outline-offset: 2px; border-radius: 50%; }
      .__search-clear { cursor: pointer; }
      .__search-clear:hover { opacity: 0.7; }
      .__logo-wrap { cursor: pointer; }
      .__logo-wrap:hover { opacity: 0.82; }
    `;
    document.head.appendChild(el);
  }
}

const PRIMARY = "#2DB25E";
const PRIMARY_DARK = "#24964F";
const TEXT_DARK = "#131415";
const TEXT_MID = "#555";
const TEXT_MUTED = "#999";
const BG_INPUT = "#F3F4F6";

const NAV_LINKS = [
  { label: "홈", tab: "index", href: "/(tabs)" },
  { label: "지도", tab: "map", href: "/(tabs)/map" },
  { label: "찜", tab: "favorites", href: "/(tabs)/favorites" },
  { label: "마이수선", tab: "reservations", href: "/(tabs)/reservations" },
  { label: "MY", tab: "my", href: "/(tabs)/my" },
] as const;

const navFixed: WebStyleMap = webStyle({ position: "fixed", top: 0, left: 0, right: 0, zIndex: 1000 });

const NAV_TOP_H = 68;

export function DesktopNav() {
  const segments = useSegments();
  const { token, user } = useAuth();
  const { unreadCount } = useNotification();
  const { itemCount } = useCart();
  const { openLoginModal } = useLoginModal();
  const [searchQuery, setSearchQuery] = useState("");
  const [searchFocused, setSearchFocused] = useState(false);
  const searchBorderAnim = useRef(new Animated.Value(0)).current;

  const activeTab = (segments[1] as string) || "index";

  const onSearchFocus = () => {
    setSearchFocused(true);
    Animated.timing(searchBorderAnim, { toValue: 1, duration: 160, useNativeDriver: false }).start();
  };
  const onSearchBlur = () => {
    setSearchFocused(false);
    Animated.timing(searchBorderAnim, { toValue: 0, duration: 160, useNativeDriver: false }).start();
  };

  const handleSearch = () => {
    if (!searchQuery.trim()) return;
    router.push({ pathname: "/search", params: { q: searchQuery.trim() } });
    setSearchQuery("");
  };

  const borderColor = searchBorderAnim.interpolate({
    inputRange: [0, 1],
    outputRange: ["#E5E7EB", PRIMARY],
  });

  return (
    <View style={[styles.navWrapper, navFixed as object]}>
      {/* ── TOP NAV ROW ── */}
      <View style={styles.topBar}>
        <View style={styles.topBarInner}>
          {/* Logo */}
          <Pressable className="__logo-wrap" style={styles.logoWrap} onPress={() => router.navigate("/(tabs)" as never)}>
            <Text style={styles.logoText}>수선집</Text>
          </Pressable>

          {/* Search */}
          <Animated.View style={[styles.searchWrap, { borderColor }]}>
            <Feather name="search" size={16} color={searchFocused ? PRIMARY : TEXT_MUTED} />
            <TextInput
              style={styles.searchInput}
              placeholder="수선집, 서비스 검색"
              placeholderTextColor="#BABABA"
              value={searchQuery}
              onChangeText={setSearchQuery}
              onSubmitEditing={handleSearch}
              onFocus={onSearchFocus}
              onBlur={onSearchBlur}
              returnKeyType="search"
            />
            {searchQuery.length > 0 && (
              <Pressable className="__search-clear" onPress={() => setSearchQuery("")} hitSlop={8} style={styles.searchClearBtn}>
                <Feather name="x-circle" size={15} color={TEXT_MUTED} />
              </Pressable>
            )}
          </Animated.View>

          {/* Nav links */}
          <View style={styles.links}>
            {NAV_LINKS.map((link) => {
              const isActive =
                activeTab === link.tab ||
                (link.tab === "index" && activeTab === "(tabs)");
              return (
                <Pressable
                  key={link.tab}
                  className="__nav-link-btn"
                  style={styles.linkBtn}
                  onPress={() => router.navigate(link.href as never)}
                >
                  <Text className="__nav-link-text" style={[styles.linkText, isActive && styles.linkTextActive]}>
                    {link.label}
                  </Text>
                  {isActive && <View style={styles.linkUnderline} />}
                </Pressable>
              );
            })}
          </View>

          {/* Actions */}
          <View style={[styles.actions, marginLeftAuto() as object]}>
            {/* Bell */}
            <Pressable
              className="__icon-btn"
              style={styles.iconBtn}
              onPress={() => router.push("/notifications" as never)}
            >
              <Feather name="bell" size={21} color={TEXT_DARK} />
              {unreadCount > 0 && (
                <View style={styles.badge}>
                  <Text style={styles.badgeTxt}>{unreadCount > 9 ? "9+" : unreadCount}</Text>
                </View>
              )}
            </Pressable>

            {/* Cart */}
            <Pressable
              className="__icon-btn"
              style={styles.iconBtn}
              onPress={() => router.push("/cart" as never)}
            >
              <Feather name="shopping-bag" size={21} color={TEXT_DARK} />
              {itemCount > 0 && (
                <View style={styles.badge}>
                  <Text style={styles.badgeTxt}>{itemCount}</Text>
                </View>
              )}
            </Pressable>

            {/* Auth */}
            {token ? (
              <Pressable
                className="__avatar-btn"
                style={styles.avatarBtn}
                onPress={() => router.navigate("/(tabs)/my" as never)}
              >
                <View style={styles.avatarCircle}>
                  <Text style={styles.avatarInitial}>
                    {user?.name?.[0] ?? "M"}
                  </Text>
                </View>
              </Pressable>
            ) : (
              <Pressable
                className="__login-btn"
                style={styles.loginBtn}
                onPress={openLoginModal}
              >
                <Text style={styles.loginBtnTxt}>로그인</Text>
              </Pressable>
            )}
          </View>
        </View>
      </View>

    </View>
  );
}

const styles = StyleSheet.create({
  navWrapper: {
    height: NAV_TOP_H,
    backgroundColor: "#FFFFFF",
    borderBottomWidth: 1,
    borderBottomColor: "#EAECEF",
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.06,
    shadowRadius: 8,
  },

  // ── Top bar ──────────────────────────────────────────────────────────────
  topBar: {
    height: NAV_TOP_H,
    justifyContent: "center",
  },
  topBarInner: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 36,
    maxWidth: 1400,
    alignSelf: "center",
    width: "100%",
    gap: 20,
  },

  // Logo
  logoWrap: {
    flexDirection: "row",
    alignItems: "flex-end",
    marginRight: 4,
    flexShrink: 0,
    gap: 2,
  },
  logoText: {
    fontSize: 24,
    fontFamily: "YeongdoOTF-Heavy",
    color: PRIMARY,
    letterSpacing: -0.5,
  },
  logoDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: PRIMARY_DARK,
    marginBottom: 4,
  },

  // Search
  searchWrap: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: BG_INPUT,
    borderRadius: 12,
    paddingHorizontal: 14,
    height: 42,
    gap: 10,
    maxWidth: 400,
    borderWidth: 1.5,
    borderColor: "#E5E7EB",
  },
  searchInput: {
    flex: 1,
    fontSize: 14,
    color: TEXT_DARK,
    outlineStyle: "none" as any,
  },
  searchClearBtn: {
    padding: 2,
  },

  // Nav links
  links: {
    flexDirection: "row",
    alignItems: "center",
  },
  linkBtn: {
    paddingHorizontal: 14,
    paddingVertical: 8,
    position: "relative",
    alignItems: "center",
  },
  linkText: {
    fontSize: 15,
    fontWeight: "500",
    color: TEXT_MID,
  },
  linkTextActive: {
    color: TEXT_DARK,
    fontWeight: "700",
  },
  linkUnderline: {
    position: "absolute",
    bottom: -1,
    left: 14,
    right: 14,
    height: 2.5,
    backgroundColor: PRIMARY,
    borderRadius: 2,
  },

  // Actions
  actions: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    flexShrink: 0,
  },
  iconBtn: {
    position: "relative",
    padding: 8,
    borderRadius: 10,
  },
  badge: {
    position: "absolute",
    top: 4,
    right: 4,
    backgroundColor: "#FF3B30",
    borderRadius: 9,
    minWidth: 17,
    height: 17,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 3,
    borderWidth: 1.5,
    borderColor: "#fff",
  },
  badgeTxt: {
    fontSize: 9,
    fontWeight: "800",
    color: "#fff",
  },
  avatarBtn: {
    marginLeft: 4,
  },
  avatarCircle: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: PRIMARY,
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 2,
    borderColor: "#D4F0E1",
  },
  avatarInitial: {
    fontSize: 14,
    fontWeight: "800",
    color: "#fff",
  },
  loginBtn: {
    paddingHorizontal: 20,
    paddingVertical: 9,
    backgroundColor: PRIMARY,
    borderRadius: 10,
    marginLeft: 6,
    shadowColor: PRIMARY,
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.25,
    shadowRadius: 6,
  },
  loginBtnTxt: {
    fontSize: 14,
    fontWeight: "700",
    color: "#fff",
  },

});
