import React from "react";
import { View, Text, Pressable, Image, StyleSheet, Platform } from "react-native";
import { router, useSegments } from "expo-router";
import { useAuth } from "@/contexts/AuthContext";
import { useNotification } from "@/contexts/NotificationContext";
import { useCart } from "@/contexts/CartContext";
import { PngIcon } from "@/components/PngIcon";
import { DESKTOP_NAV_HEIGHT } from "@/lib/responsive";

const PRIMARY = "#2DB25E";
const TEXT_DARK = "#131415";

const NAV_LINKS = [
  { label: "홈", tab: "index", href: "/(tabs)" },
  { label: "지도", tab: "map", href: "/(tabs)/map" },
  { label: "찜", tab: "favorites", href: "/(tabs)/favorites" },
  { label: "마이수선", tab: "reservations", href: "/(tabs)/reservations" },
  { label: "MY", tab: "my", href: "/(tabs)/my" },
] as const;

export function DesktopNav() {
  const segments = useSegments();
  const { token } = useAuth();
  const { unreadCount } = useNotification();
  const { itemCount } = useCart();

  const activeTab = (segments[1] as string) || "index";

  return (
    <View style={styles.nav as any}>
      <View style={styles.inner}>
        <Pressable style={styles.logo} onPress={() => router.navigate("/(tabs)" as any)}>
          <Image
            source={require("@/assets/images/icon-susunjip-logo.png")}
            style={styles.logoImg}
            resizeMode="contain"
          />
          <Text style={styles.logoText}>수선집</Text>
        </Pressable>

        <View style={styles.links}>
          {NAV_LINKS.map((link) => {
            const isActive = activeTab === link.tab || (link.tab === "index" && activeTab === "(tabs)");
            return (
              <Pressable
                key={link.tab}
                style={styles.linkBtn}
                onPress={() => router.navigate(link.href as any)}
              >
                <Text style={[styles.linkText, isActive && styles.linkTextActive]}>
                  {link.label}
                </Text>
                {isActive && <View style={styles.linkUnderline} />}
              </Pressable>
            );
          })}
        </View>

        <View style={styles.actions}>
          <Pressable
            style={styles.iconBtn}
            onPress={() => router.push("/notifications")}
          >
            <PngIcon name="bell" size={22} color={TEXT_DARK} />
            {unreadCount > 0 && (
              <View style={styles.badge}>
                <Text style={styles.badgeTxt}>{unreadCount > 9 ? "9+" : unreadCount}</Text>
              </View>
            )}
          </Pressable>

          <Pressable
            style={styles.iconBtn}
            onPress={() => router.push("/cart")}
          >
            <PngIcon name="cart" size={22} color={TEXT_DARK} />
            {itemCount > 0 && (
              <View style={styles.badge}>
                <Text style={styles.badgeTxt}>{itemCount}</Text>
              </View>
            )}
          </Pressable>

          {token ? null : (
            <Pressable
              style={styles.loginBtn}
              onPress={() => router.push("/login")}
            >
              <Text style={styles.loginBtnTxt}>로그인</Text>
            </Pressable>
          )}
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  nav: {
    ...(Platform.OS === "web"
      ? ({ position: "fixed", top: 0, left: 0, right: 0, zIndex: 1000 } as object)
      : {}),
    height: DESKTOP_NAV_HEIGHT,
    backgroundColor: "#fff",
    borderBottomWidth: 1,
    borderBottomColor: "#E5E7EB",
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.06,
    shadowRadius: 4,
  },
  inner: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 40,
    maxWidth: 1400,
    alignSelf: "center",
    width: "100%",
  },
  logo: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    marginRight: 40,
  },
  logoImg: {
    width: 28,
    height: 28,
  },
  logoText: {
    fontSize: 20,
    fontWeight: "800",
    color: PRIMARY,
    letterSpacing: -0.5,
  },
  links: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
  },
  linkBtn: {
    paddingHorizontal: 16,
    paddingVertical: 8,
    position: "relative",
    alignItems: "center",
  },
  linkText: {
    fontSize: 15,
    fontWeight: "500",
    color: "#666",
  },
  linkTextActive: {
    color: TEXT_DARK,
    fontWeight: "700",
  },
  linkUnderline: {
    position: "absolute",
    bottom: 0,
    left: 16,
    right: 16,
    height: 2,
    backgroundColor: PRIMARY,
    borderRadius: 1,
  },
  actions: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
  },
  iconBtn: {
    position: "relative",
    padding: 6,
  },
  badge: {
    position: "absolute",
    top: 2,
    right: 2,
    backgroundColor: "#FF3B30",
    borderRadius: 8,
    minWidth: 16,
    height: 16,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 3,
  },
  badgeTxt: {
    fontSize: 9,
    fontWeight: "700",
    color: "#fff",
  },
  loginBtn: {
    paddingHorizontal: 20,
    paddingVertical: 9,
    backgroundColor: PRIMARY,
    borderRadius: 8,
    marginLeft: 4,
  },
  loginBtnTxt: {
    fontSize: 14,
    fontWeight: "700",
    color: "#fff",
  },
});
