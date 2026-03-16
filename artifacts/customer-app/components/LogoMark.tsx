import React from "react";
import { View, Text, StyleSheet } from "react-native";
import Svg, { Polygon, Text as SvgText } from "react-native-svg";

interface Props {
  size?: "sm" | "md" | "lg" | "xl";
  inverted?: boolean;
}

const SIZES = {
  sm: { icon: 28, text: 18, gap: 6 },
  md: { icon: 36, text: 24, gap: 8 },
  lg: { icon: 48, text: 32, gap: 10 },
  xl: { icon: 64, text: 42, gap: 14 },
};

export function LogoMark({ size = "md", inverted = false }: Props) {
  const s = SIZES[size];
  const iconColor = inverted ? "#FFFFFF" : "#2DB25E";
  const textColor = inverted ? "#FFFFFF" : "#111827";
  const bgColor = inverted ? "rgba(255,255,255,0.2)" : "#2DB25E";

  const vb = 32;
  const cx = 16, cy = 15, r = 13.5;
  const pentagonPoints = Array.from({ length: 5 }, (_, i) => {
    const angle = ((i * 72) - 90) * Math.PI / 180;
    return `${(cx + r * Math.cos(angle)).toFixed(2)},${(cy + r * Math.sin(angle)).toFixed(2)}`;
  }).join(" ");

  return (
    <View style={styles.row}>
      <Svg width={s.icon} height={s.icon} viewBox={`0 0 ${vb} ${vb}`}>
        <Polygon
          points={pentagonPoints}
          fill={bgColor}
        />
        <SvgText
          x={cx}
          y={cy + 5.5}
          fontSize={13}
          fontWeight="bold"
          fill={inverted ? "#2DB25E" : "#FFFFFF"}
          textAnchor="middle"
        >
          ✂
        </SvgText>
      </Svg>
      <Text style={[styles.text, { fontSize: s.text, color: textColor, marginLeft: s.gap }]}>
        수선집
      </Text>
    </View>
  );
}

export function LogoVertical({ size = "md", inverted = false }: Props) {
  const s = SIZES[size];
  const textColor = inverted ? "#FFFFFF" : "#111827";
  const bgColor = inverted ? "rgba(255,255,255,0.2)" : "#2DB25E";

  const vb = 32;
  const cx = 16, cy = 15, r = 13.5;
  const pentagonPoints = Array.from({ length: 5 }, (_, i) => {
    const angle = ((i * 72) - 90) * Math.PI / 180;
    return `${(cx + r * Math.cos(angle)).toFixed(2)},${(cy + r * Math.sin(angle)).toFixed(2)}`;
  }).join(" ");

  return (
    <View style={styles.col}>
      <Svg width={s.icon} height={s.icon} viewBox={`0 0 ${vb} ${vb}`}>
        <Polygon points={pentagonPoints} fill={bgColor} />
        <SvgText
          x={cx} y={cy + 5.5}
          fontSize={13} fontWeight="bold"
          fill={inverted ? "#2DB25E" : "#FFFFFF"}
          textAnchor="middle"
        >
          ✂
        </SvgText>
      </Svg>
      <Text style={[styles.text, { fontSize: s.text, color: textColor, marginTop: 8 }]}>
        수선집
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: "row", alignItems: "center" },
  col: { alignItems: "center" },
  text: { fontWeight: "800", letterSpacing: -0.5 },
});
