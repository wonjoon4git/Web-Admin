import React from "react";
import { Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { ms, hs, vs } from "@/lib/scale";
import { router } from "expo-router";
import { AppHeader } from "@/components/AppHeader";
import { PngIcon } from "@/components/PngIcon";
import { Feather } from "@expo/vector-icons";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useResponsive } from "@/lib/responsive";

const APP_VERSION = "1.0.0";
const PRIMARY = "#2DB25E";

const MENU_ITEMS = [
  { label: "공지사항", icon: "volume-2" as const, onPress: () => router.push("/my/notice-list") },
  { label: "약관 및 정책", icon: "file-text" as const, onPress: () => {} },
];

export default function NoticesMenuScreen() {
  const insets = useSafeAreaInsets();
  const { isDesktop } = useResponsive();

  return (
    <View style={[styles.root, isDesktop && styles.deskBg]}>
      {!isDesktop && <View style={{ height: insets.top, backgroundColor: "#fff" }} />}
      {!isDesktop && <AppHeader title="공지사항 및 이용약관" onBack={() => router.back()} />}

      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={isDesktop ? styles.deskScrollContent : styles.mobileContent}
      >
        {isDesktop && (
          <View style={styles.deskPageHeader}>
            <View style={styles.deskPageIconWrap}>
              <Feather name="file-text" size={26} color={PRIMARY} />
            </View>
            <View style={styles.deskPageHeaderText}>
              <Text style={styles.deskPageTitle}>공지사항 및 이용약관</Text>
              <Text style={styles.deskPageSub}>서비스 관련 공지 및 정책을 확인하세요</Text>
            </View>
          </View>
        )}

        <View style={[styles.card, isDesktop && styles.deskCard]}>
          {MENU_ITEMS.map((item, idx) => (
            <Pressable
              key={item.label}
              style={[styles.menuItem, idx < MENU_ITEMS.length - 1 && styles.menuItemBorder]}
              onPress={item.onPress}
            >
              {isDesktop && (
                <View style={styles.menuIconWrap}>
                  <Feather name={item.icon} size={16} color={PRIMARY} />
                </View>
              )}
              <Text style={styles.menuLabel}>{item.label}</Text>
              <PngIcon name="chevron-right" size={16} color="#C0C0C0" />
            </Pressable>
          ))}

          <View style={styles.menuItem}>
            {isDesktop && (
              <View style={styles.menuIconWrap}>
                <Feather name="info" size={16} color="#AAA" />
              </View>
            )}
            <Text style={styles.menuLabel}>버전 정보</Text>
            <Text style={styles.versionTxt}>{APP_VERSION}</Text>
          </View>
        </View>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: "#F5F6F8" },
  deskBg: { backgroundColor: "#F0F2F5" },
  mobileContent: { paddingTop: vs(8) },
  deskScrollContent: { alignItems: "center", paddingVertical: 32, paddingHorizontal: 24, flexGrow: 1 },

  deskPageHeader: {
    width: "100%",
    maxWidth: 600,
    flexDirection: "row",
    alignItems: "center",
    gap: 16,
    marginBottom: 20,
    paddingHorizontal: 4,
  },
  deskPageIconWrap: {
    width: 52,
    height: 52,
    borderRadius: 14,
    backgroundColor: "#E8F5EE",
    alignItems: "center",
    justifyContent: "center",
  },
  deskPageHeaderText: { gap: 3 },
  deskPageTitle: { fontSize: 20, fontWeight: "700", color: "#1A1A1A" },
  deskPageSub: { fontSize: 13, color: "#888" },

  card: {
    backgroundColor: "#fff",
    marginTop: vs(12),
    borderTopWidth: 1,
    borderBottomWidth: 1,
    borderColor: "#EBEBEB",
  },
  deskCard: {
    width: "100%",
    maxWidth: 600,
    borderRadius: 16,
    borderWidth: 0,
    borderTopWidth: 0,
    borderBottomWidth: 0,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.07,
    shadowRadius: 12,
    elevation: 3,
    overflow: "hidden",
  },
  menuItem: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: hs(20),
    paddingVertical: vs(18),
    gap: hs(12),
  },
  menuItemBorder: {
    borderBottomWidth: 1,
    borderBottomColor: "#F2F3F5",
  },
  menuIconWrap: {
    width: 36,
    height: 36,
    borderRadius: 10,
    backgroundColor: "#F5F6F8",
    alignItems: "center",
    justifyContent: "center",
  },
  menuLabel: { fontSize: ms(15), color: "#1A1A1A", flex: 1 },
  versionTxt: { fontSize: ms(14), color: "#AAA" },
});
