import React from "react";
import { View, Text, Pressable, Image, StyleSheet, Platform } from "react-native";
import { router, useSegments } from "expo-router";
import { useNotifications } from "@/contexts/NotificationContext";
import { useUnreadCount } from "@/contexts/UnreadCountContext";
import { DESKTOP_NAV_HEIGHT } from "@/utils/responsive";

const PRIMARY = "#2DB25E";
const TEXT_DARK = "#131415";

const NAV_LINKS = [
  { label: "예약관리", tab: "index", href: "/(tabs)" },
  { label: "채팅", tab: "chat", href: "/(tabs)/chat" },
  { label: "MY", tab: "my", href: "/(tabs)/my" },
] as const;

export function DesktopNav() {
  const segments = useSegments();
  const { unreadCount } = useNotifications();
  const { totalUnread } = useUnreadCount();

  const activeTab = (segments[1] as string) || "index";

  return (
    <View style={styles.nav as any}>
      <View style={styles.inner}>
        <Pressable style={styles.logo} onPress={() => router.navigate("/(tabs)" as any)}>
          <Image
            source={require("@/assets/images/expert-logo.png")}
            style={styles.logoImg}
            resizeMode="contain"
          />
          <Text style={styles.logoText}>수선집 전문가</Text>
        </Pressable>

        <View style={styles.links}>
          {NAV_LINKS.map((link) => {
            const isActive =
              activeTab === link.tab ||
              (link.tab === "index" && (activeTab === "(tabs)" || activeTab === undefined));
            return (
              <Pressable
                key={link.tab}
                style={styles.linkBtn}
                onPress={() => router.navigate(link.href as any)}
              >
                <Text style={[styles.linkText, isActive && styles.linkTextActive]}>
                  {link.label}
                  {link.tab === "chat" && totalUnread > 0 && (
                    <Text style={styles.badge}> {totalUnread > 99 ? "99+" : totalUnread}</Text>
                  )}
                </Text>
                {isActive && <View style={styles.linkUnderline} />}
              </Pressable>
            );
          })}
        </View>

        <View style={styles.actions}>
          <Pressable
            style={styles.iconBtn}
            onPress={() => router.push("/notifications" as never)}
          >
            <Image
              source={require("@/assets/images/expert-icon-bell.png")}
              style={{ width: 22, height: 22, tintColor: TEXT_DARK } as any}
              resizeMode="contain"
            />
            {unreadCount > 0 && (
              <View style={styles.notifBadge}>
                <Text style={styles.notifBadgeTxt}>{unreadCount > 9 ? "9+" : unreadCount}</Text>
              </View>
            )}
          </Pressable>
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
    maxWidth: 1200,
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
    fontSize: 18,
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
  badge: {
    color: "#E53935",
    fontWeight: "700",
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
  notifBadge: {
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
  notifBadgeTxt: {
    fontSize: 9,
    fontWeight: "700",
    color: "#fff",
  },
});
