import React from "react";
import { View, Text, Pressable, StyleSheet, Platform } from "react-native";
import { ms, hs } from "@/lib/scale";
import { DESKTOP_NAV_HEIGHT, useResponsive } from "@/lib/responsive";
import { Feather } from "@expo/vector-icons";

interface AppHeaderProps {
  title: string;
  onBack?: () => void;
  right?: React.ReactNode;
  titleLeft?: boolean;
}

const APP_HEADER_HEIGHT = 52;

export const DESKTOP_APP_HEADER_HEIGHT = Platform.OS === "web" ? APP_HEADER_HEIGHT : 0;

export function AppHeader({ title, onBack, right, titleLeft }: AppHeaderProps) {
  const { isDesktop } = useResponsive();
  const topOffset = Platform.OS === "web" ? (isDesktop ? DESKTOP_NAV_HEIGHT : 0) : 0;

  return (
    <>
      <View
        style={[
          styles.header,
          Platform.OS === "web" && {
            position: "fixed" as any,
            top: topOffset,
            left: 0,
            right: 0,
            zIndex: 999,
          },
        ]}
      >
        <View style={styles.side}>
          {onBack ? (
            <Pressable onPress={onBack} hitSlop={12} style={styles.backBtn}>
              <Feather name="chevron-left" size={26} color="#1A1A1A" />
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
      {Platform.OS === "web" && <View style={styles.spacer} />}
    </>
  );
}

const styles = StyleSheet.create({
  header: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: hs(12),
    height: APP_HEADER_HEIGHT,
    backgroundColor: "#fff",
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: "#E8E8E8",
  },
  spacer: {
    height: APP_HEADER_HEIGHT,
  },
  side: {
    minWidth: hs(44),
    alignItems: "flex-start",
    justifyContent: "center",
  },
  rightSide: {
    alignItems: "flex-end",
  },
  backBtn: {
    padding: hs(4),
    marginLeft: -hs(4),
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
