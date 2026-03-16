import React, { useEffect, useRef } from "react";
import { View, Text, StyleSheet, Animated } from "react-native";
import Svg, { Polygon, Text as SvgText } from "react-native-svg";

const PRIMARY = "#2DB25E";

function PentagonLogo() {
  const size = 72;
  const vb = 32;
  const cx = 16, cy = 15, r = 13.5;
  const pts = Array.from({ length: 5 }, (_, i) => {
    const a = ((i * 72) - 90) * Math.PI / 180;
    return `${(cx + r * Math.cos(a)).toFixed(2)},${(cy + r * Math.sin(a)).toFixed(2)}`;
  }).join(" ");

  return (
    <View style={{ flexDirection: "row", alignItems: "center", gap: 12 }}>
      <Svg width={size} height={size} viewBox={`0 0 ${vb} ${vb}`}>
        <Polygon points={pts} fill="rgba(255,255,255,0.25)" />
        <SvgText x={cx} y={cy + 5.5} fontSize={13} fontWeight="bold" fill="#fff" textAnchor="middle">
          ✂
        </SvgText>
      </Svg>
      <Text style={styles.logoText}>수선집</Text>
    </View>
  );
}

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
      <PentagonLogo />
      <Text style={styles.tagline}>고쳐쓰는 생활의 기준</Text>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  container: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: PRIMARY,
    alignItems: "center",
    justifyContent: "center",
    gap: 16,
    zIndex: 999,
  },
  logoText: {
    fontSize: 42,
    fontWeight: "800",
    color: "#FFFFFF",
    letterSpacing: -1,
  },
  tagline: {
    fontSize: 15,
    color: "rgba(255,255,255,0.85)",
    fontWeight: "500",
    letterSpacing: 0.5,
  },
});
