import React from "react";
import { View, Text, Pressable, StyleSheet } from "react-native";
import { Feather } from "@expo/vector-icons";
import { router } from "expo-router";

interface HeaderProps {
  title: string;
  onBack?: () => void;
  right?: React.ReactNode;
  titleLeft?: boolean;
}

export function Header({ title, onBack, right, titleLeft }: HeaderProps) {
  return (
    <View style={styles.header}>
      <View style={styles.side}>
        {onBack !== undefined ? (
          <Pressable
            onPress={onBack ?? (() => router.back())}
            hitSlop={10}
            style={styles.backBtn}
          >
            <Feather name="arrow-left" size={22} color="#1A1A1A" />
          </Pressable>
        ) : null}
      </View>
      <Text style={[styles.title, titleLeft && styles.titleLeft]} numberOfLines={1}>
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
    width: 44,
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
    fontFamily: "Inter_700Bold",
  },
  titleLeft: {
    textAlign: "left",
  },
});
