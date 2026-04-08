import React from "react";
import { View, Text, StyleSheet } from "react-native";
import { Feather } from "@expo/vector-icons";

type FeatherIconName = React.ComponentProps<typeof Feather>["name"];

const PRIMARY = "#2DB25E";

interface Props {
  icon: FeatherIconName;
  title: string;
  subtitle: string;
  right?: React.ReactNode;
  noMargin?: boolean;
}

export function DesktopPageHeader({ icon, title, subtitle, right, noMargin }: Props) {
  return (
    <View style={[s.row, noMargin && { marginBottom: 0 }]}>
      <View style={s.left}>
        <View style={s.iconWrap}>
          <Feather name={icon} size={20} color={PRIMARY} />
        </View>
        <View>
          <Text style={s.title}>{title}</Text>
          <Text style={s.subtitle}>{subtitle}</Text>
        </View>
      </View>
      {right != null && right}
    </View>
  );
}

const s = StyleSheet.create({
  row: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: 28,
  },
  left: {
    flexDirection: "row",
    alignItems: "center",
    gap: 16,
  },
  iconWrap: {
    width: 48,
    height: 48,
    borderRadius: 14,
    backgroundColor: "#ECFDF5",
    alignItems: "center",
    justifyContent: "center",
    flexShrink: 0,
  },
  title: {
    fontSize: 24,
    fontWeight: "800",
    color: "#111827",
    letterSpacing: -0.4,
  },
  subtitle: {
    fontSize: 14,
    color: "#6B7280",
    marginTop: 2,
  },
});
