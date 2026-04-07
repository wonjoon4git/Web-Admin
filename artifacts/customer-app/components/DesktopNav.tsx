import React, { useState } from "react";
import { View, Text, Pressable, StyleSheet, TextInput } from "react-native";
import { router, useSegments } from "expo-router";
import { useAuth } from "@/contexts/AuthContext";
import { useNotification } from "@/contexts/NotificationContext";
import { useCart } from "@/contexts/CartContext";
import { PngIcon } from "@/components/PngIcon";
import { DESKTOP_NAV_HEIGHT } from "@/lib/responsive";
import { webStyle, marginLeftAuto, WebStyleMap } from "@/lib/webStyles";

const PRIMARY = "#2DB25E";
const TEXT_DARK = "#131415";

const NAV_LINKS = [
  { label: "홈", tab: "index", href: "/(tabs)" },
  { label: "지도", tab: "map", href: "/(tabs)/map" },
  { label: "찜", tab: "favorites", href: "/(tabs)/favorites" },
  { label: "마이수선", tab: "reservations", href: "/(tabs)/reservations" },
  { label: "MY", tab: "my", href: "/(tabs)/my" },
] as const;

const CATEGORY_LINKS = [
  { label: "가방", id: "bags" },
  { label: "시계", id: "watches" },
  { label: "신발", id: "shoes" },
  { label: "의류", id: "clothing" },
  { label: "안경", id: "glasses" },
  { label: "주얼리", id: "jewelry" },
  { label: "리폼", id: "reform" },
] as const;

/** Fixed-position wrapper so the nav stays at the top on web. */
const navFixed: WebStyleMap = webStyle({ position: "fixed", top: 0, left: 0, right: 0, zIndex: 1000 });

export function DesktopNav() {
  const segments = useSegments();
  const { token, user } = useAuth();
  const { unreadCount } = useNotification();
  const { itemCount } = useCart();
  const [searchQuery, setSearchQuery] = useState("");

  const activeTab = (segments[1] as string) || "index";

  const handleSearch = () => {
    if (!searchQuery.trim()) return;
    router.push({ pathname: "/search", params: { q: searchQuery.trim() } });
    setSearchQuery("");
  };

  return (
    <View style={[styles.navWrapper, navFixed as object]}>
      <View style={styles.nav}>
        <View style={styles.inner}>
          <Pressable style={styles.logo} onPress={() => router.navigate("/(tabs)" as never)}>
            <Text style={styles.logoText}>수선집</Text>
          </Pressable>

          <View style={styles.searchWrap}>
            <PngIcon name="search-gray" size={16} color="#AAA" />
            <TextInput
              style={styles.searchInput}
              placeholder="수선집, 서비스 검색"
              placeholderTextColor="#BBB"
              value={searchQuery}
              onChangeText={setSearchQuery}
              onSubmitEditing={handleSearch}
              returnKeyType="search"
            />
            {searchQuery.length > 0 && (
              <Pressable onPress={() => setSearchQuery("")} hitSlop={8}>
                <Text style={styles.searchClear}>✕</Text>
              </Pressable>
            )}
          </View>

          <View style={styles.links}>
            {NAV_LINKS.map((link) => {
              const isActive = activeTab === link.tab || (link.tab === "index" && activeTab === "(tabs)");
              return (
                <Pressable
                  key={link.tab}
                  style={styles.linkBtn}
                  onPress={() => router.navigate(link.href as never)}
                >
                  <Text style={[styles.linkText, isActive && styles.linkTextActive]}>
                    {link.label}
                  </Text>
                  {isActive && <View style={styles.linkUnderline} />}
                </Pressable>
              );
            })}
          </View>

          <View style={[styles.actions, marginLeftAuto() as object]}>
            <Pressable
              style={styles.iconBtn}
              onPress={() => router.push("/notifications" as never)}
            >
              <PngIcon name="bell" size={20} color={TEXT_DARK} />
              {unreadCount > 0 && (
                <View style={styles.badge}>
                  <Text style={styles.badgeTxt}>{unreadCount > 9 ? "9+" : unreadCount}</Text>
                </View>
              )}
            </Pressable>

            <Pressable
              style={styles.iconBtn}
              onPress={() => router.push("/cart" as never)}
            >
              <PngIcon name="cart" size={20} color={TEXT_DARK} />
              {itemCount > 0 && (
                <View style={styles.badge}>
                  <Text style={styles.badgeTxt}>{itemCount}</Text>
                </View>
              )}
            </Pressable>

            {token ? (
              <Pressable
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
                style={styles.loginBtn}
                onPress={() => router.push("/login" as never)}
              >
                <Text style={styles.loginBtnTxt}>로그인</Text>
              </Pressable>
            )}
          </View>
        </View>
      </View>

      <View style={styles.catBar}>
        <View style={styles.catBarInner}>
          {CATEGORY_LINKS.map((cat) => {
            const isActive = (segments as string[]).includes(cat.id);
            return (
              <Pressable
                key={cat.id}
                style={styles.catLink}
                onPress={() => router.push(`/category/${cat.id}` as never)}
              >
                <Text style={[styles.catLinkText, isActive && styles.catLinkTextActive]}>
                  {cat.label}
                </Text>
                {isActive && <View style={styles.catLinkUnderline} />}
              </Pressable>
            );
          })}
        </View>
      </View>
    </View>
  );
}

const NAV_TOP_H = 56;
const CAT_BAR_H = 36;

export const DESKTOP_TOTAL_NAV_HEIGHT = NAV_TOP_H + CAT_BAR_H;

const styles = StyleSheet.create({
  navWrapper: {
    height: DESKTOP_NAV_HEIGHT,
    backgroundColor: "#fff",
    borderBottomWidth: 1,
    borderBottomColor: "#E5E7EB",
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.06,
    shadowRadius: 4,
  },
  nav: {
    height: NAV_TOP_H,
    justifyContent: "center",
  },
  inner: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 28,
    maxWidth: 1400,
    alignSelf: "center",
    width: "100%",
    gap: 16,
  },
  logo: {
    flexDirection: "row",
    alignItems: "center",
    marginRight: 8,
    flexShrink: 0,
  },
  logoText: {
    fontSize: 20,
    fontFamily: "YeongdoOTF-Heavy",
    color: PRIMARY,
  },
  searchWrap: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#F5F6F8",
    borderRadius: 10,
    paddingHorizontal: 12,
    height: 36,
    gap: 8,
    maxWidth: 340,
    borderWidth: 1,
    borderColor: "#EBEBEB",
  },
  searchInput: {
    flex: 1,
    fontSize: 13,
    color: TEXT_DARK,
  },
  searchClear: {
    fontSize: 13,
    color: "#BBB",
  },
  links: {
    flexDirection: "row",
    alignItems: "center",
    gap: 0,
  },
  linkBtn: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    position: "relative",
    alignItems: "center",
  },
  linkText: {
    fontSize: 14,
    fontWeight: "500",
    color: "#777",
  },
  linkTextActive: {
    color: TEXT_DARK,
    fontWeight: "700",
  },
  linkUnderline: {
    position: "absolute",
    bottom: -1,
    left: 12,
    right: 12,
    height: 2,
    backgroundColor: PRIMARY,
    borderRadius: 1,
  },
  actions: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    flexShrink: 0,
  },
  iconBtn: {
    position: "relative",
    padding: 6,
    borderRadius: 8,
  },
  badge: {
    position: "absolute",
    top: 2,
    right: 2,
    backgroundColor: "#FF3B30",
    borderRadius: 8,
    minWidth: 15,
    height: 15,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 2,
  },
  badgeTxt: {
    fontSize: 8,
    fontWeight: "700",
    color: "#fff",
  },
  avatarBtn: {
    marginLeft: 4,
  },
  avatarCircle: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: PRIMARY,
    alignItems: "center",
    justifyContent: "center",
  },
  avatarInitial: {
    fontSize: 13,
    fontWeight: "700",
    color: "#fff",
  },
  loginBtn: {
    paddingHorizontal: 16,
    paddingVertical: 7,
    backgroundColor: PRIMARY,
    borderRadius: 8,
    marginLeft: 4,
  },
  loginBtnTxt: {
    fontSize: 13,
    fontWeight: "700",
    color: "#fff",
  },
  catBar: {
    height: CAT_BAR_H,
    borderTopWidth: 1,
    borderTopColor: "#F0F1F3",
    backgroundColor: "#FAFAFA",
    justifyContent: "center",
  },
  catBarInner: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 28,
    maxWidth: 1400,
    alignSelf: "center",
    width: "100%",
    height: "100%",
    gap: 4,
  },
  catLink: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    position: "relative",
    height: "100%",
    alignItems: "center",
    justifyContent: "center",
  },
  catLinkText: {
    fontSize: 13,
    color: "#666",
    fontWeight: "500",
  },
  catLinkTextActive: {
    color: PRIMARY,
    fontWeight: "700",
  },
  catLinkUnderline: {
    position: "absolute",
    bottom: 0,
    left: 12,
    right: 12,
    height: 2,
    backgroundColor: PRIMARY,
    borderRadius: 1,
  },
});
