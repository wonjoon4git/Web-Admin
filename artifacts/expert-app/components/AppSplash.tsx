import React, { useEffect, useRef } from "react";
import { View, Image, StyleSheet, Animated, Platform } from "react-native";

const IMG = {
  logoIcon: require("@/assets/images/splash-logo-icon.png"),
  logoText: require("@/assets/images/splash-logo-text.png"),
  tagline: require("@/assets/images/splash-tagline.png"),
};

export function AppSplash({ onDone }: { onDone: () => void }) {
  const opacity = useRef(new Animated.Value(1)).current;

  useEffect(() => {
    const t = setTimeout(() => {
      Animated.timing(opacity, {
        toValue: 0,
        duration: 400,
        useNativeDriver: true,
      }).start(() => onDone());
    }, 1400);
    return () => clearTimeout(t);
  }, []);

  return (
    <Animated.View style={[styles.container, { opacity }]}>
      <View style={styles.content}>
        <View style={styles.logoRow}>
          <Image source={IMG.logoIcon} style={styles.logoIcon} resizeMode="contain" />
          <Image source={IMG.logoText} style={styles.logoText} resizeMode="contain" />
        </View>
        <Image source={IMG.tagline} style={styles.tagline} resizeMode="contain" />
      </View>
    </Animated.View>
  );
}

const containerBase =
  Platform.OS === "web"
    ? ({ position: "fixed", top: 0, left: 0, right: 0, bottom: 0 } as object)
    : StyleSheet.absoluteFillObject;

const styles = StyleSheet.create({
  container: {
    ...containerBase,
    backgroundColor: "#13A664",
    zIndex: 9999,
    alignItems: "center",
    justifyContent: "center",
  },
  content: {
    alignItems: "center",
    gap: 16,
  },
  logoRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  logoIcon: {
    width: 56,
    height: 56,
  },
  logoText: {
    width: 123,
    height: 53,
  },
  tagline: {
    width: 335,
    height: 22,
  },
});
