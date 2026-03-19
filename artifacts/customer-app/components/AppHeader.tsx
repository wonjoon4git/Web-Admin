import React from "react";
import { View, Text, Pressable, StyleSheet } from "react-native";
import { PngIcon } from "./PngIcon";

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
          <Pressable onPress={onBack} hitSlop={10} style={styles.backBtn}>
            <PngIcon name="arrow-left" size={22} color="#1A1A1A" />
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
    height: 52,
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 12,
    backgroundColor: "#fff",
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: "#E8E8E8",
  },
  side: {
    width: 40,
    alignItems: "flex-start",
    justifyContent: "center",
  },
  rightSide: {
    alignItems: "flex-end",
  },
  backBtn: {
    padding: 4,
  },
  title: {
    flex: 1,
    fontSize: 17,
    fontWeight: "700",
    color: "#1A1A1A",
    textAlign: "center",
  },
  titleLeft: {
    textAlign: "left",
  },
});
