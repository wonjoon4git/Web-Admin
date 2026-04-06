import React from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { ms, hs, vs } from "@/lib/scale";
import { router } from "expo-router";
import { AppHeader } from "@/components/AppHeader";
import { PngIcon } from "@/components/PngIcon";
import { useSafeAreaInsets } from "react-native-safe-area-context";

const APP_VERSION = "1.0.0";

export default function NoticesMenuScreen() {
  const insets = useSafeAreaInsets();

  return (
    <View style={[styles.root, { paddingTop: insets.top }]}>
      <AppHeader title="공지사항 및 이용약관" onBack={() => router.back()} />

      <View style={styles.menu}>
        <Pressable style={styles.menuItem} onPress={() => router.push("/my/notice-list")}>
          <Text style={styles.menuLabel}>공지사항</Text>
          <PngIcon name="chevron-right" size={18} color="#AAA" />
        </Pressable>
        <Pressable style={styles.menuItem} onPress={() => {}}>
          <Text style={styles.menuLabel}>약관 및 정책</Text>
          <PngIcon name="chevron-right" size={18} color="#AAA" />
        </Pressable>
        <View style={[styles.menuItem, { borderBottomWidth: 0 }]}>
          <Text style={styles.menuLabel}>버전 정보</Text>
          <Text style={styles.versionTxt}>{APP_VERSION}</Text>
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: "#F5F6F8" },
  menu: {
    backgroundColor: "#fff",
    marginTop: vs(12),
    borderTopWidth: 1,
    borderBottomWidth: 1,
    borderColor: "#EBEBEB",
  },
  menuItem: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: hs(20),
    paddingVertical: vs(18),
    borderBottomWidth: 1,
    borderBottomColor: "#F5F6F8",
  },
  menuLabel: { fontSize: ms(15), color: "#1A1A1A" },
  versionTxt: { fontSize: ms(14), color: "#888" },
});
