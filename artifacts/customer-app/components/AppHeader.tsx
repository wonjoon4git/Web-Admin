import React from "react";
import { View, Text, Pressable, StyleSheet, Image } from "react-native";

const ICON_BACK = require("../assets/images/icon-chevron-left.png");

interface AppHeaderProps {
  title: string;
  onBack?: () => void;
  right?: React.ReactNode;
  titleLeft?: boolean;
}

export function AppHeader({ title, onBack, right, titleLeft }: AppHeaderProps) {
  return (
    <View style={styles.header}>
      <View style={styles.side}>
        {onBack ? (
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
  );
}

const styles = StyleSheet.create({
  header: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 16,
    height: 52,
    backgroundColor: "#fff",
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: "#E8E8E8",
  },
  side: {
    minWidth: 40,
    alignItems: "flex-start",
    justifyContent: "center",
  },
  rightSide: {
    alignItems: "flex-end",
  },
  backBtn: {
    padding: 2,
  },
  backIcon: {
    width: 10,
    height: 18,
  },
  title: {
    flex: 1,
    fontSize: 16,
    fontWeight: "600",
    color: "#1A1A1A",
    textAlign: "center",
  },
  titleLeft: {
    textAlign: "left",
    paddingLeft: 4,
  },
});
