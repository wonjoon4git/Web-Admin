import React from "react";
import { View, Text, Pressable, StyleSheet, Image, Platform } from "react-native";
import { ms, hs, vs } from "@/lib/scale";
import { DESKTOP_NAV_HEIGHT } from "@/lib/responsive";

const ICON_BACK = require("../assets/images/icon-chevron-left.png");

interface AppHeaderProps {
  title: string;
  onBack?: () => void;
  right?: React.ReactNode;
  titleLeft?: boolean;
}

const APP_HEADER_HEIGHT = 52;

export const DESKTOP_APP_HEADER_HEIGHT = Platform.OS === "web" ? APP_HEADER_HEIGHT : 0;

export function AppHeader({ title, onBack, right, titleLeft }: AppHeaderProps) {
  return (
    <>
      <View style={styles.header as any}>
        <View style={styles.side}>
          {onBack && Platform.OS !== "web" ? (
            <Pressable onPress={onBack} hitSlop={12} style={styles.backBtn}>
              <Image source={ICON_BACK} style={[styles.backIcon, { tintColor: "#222" }]} resizeMode="contain" />
            </Pressable>
          ) : null}
        </View>
        <Text
          style={[styles.title, titleLeft && styles.titleLeft]}
          numberOfLines={1}
        >
          {title}
        </Text>
        <View style={[styles.side, styles.rightSide]}>{right ?? null}</View>
      </View>
      {/* Spacer to push content below the fixed header on web */}
      {Platform.OS === "web" && <View style={styles.spacer} />}
    </>
  );
}

const styles = StyleSheet.create({
  header: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: hs(16),
    height: APP_HEADER_HEIGHT,
    backgroundColor: "#fff",
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: "#E8E8E8",
    ...(Platform.OS === "web"
      ? ({
          position: "fixed",
          top: DESKTOP_NAV_HEIGHT,
          left: 0,
          right: 0,
          zIndex: 999,
        } as object)
      : {}),
  },
  spacer: {
    height: APP_HEADER_HEIGHT,
  },
  side: {
    minWidth: hs(40),
    alignItems: "flex-start",
    justifyContent: "center",
  },
  rightSide: {
    alignItems: "flex-end",
  },
  backBtn: {
    padding: hs(2),
  },
  backIcon: {
    width: hs(10),
    height: vs(18),
  },
  title: {
    flex: 1,
    fontSize: ms(16),
    fontWeight: "600",
    color: "#1A1A1A",
    textAlign: "center",
  },
  titleLeft: {
    textAlign: "left",
    paddingLeft: hs(4),
  },
});
