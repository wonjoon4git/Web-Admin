import React from "react";
import { Image, ImageSourcePropType, ImageStyle, StyleProp } from "react-native";

export type PngIconName =
  | "chevron-down"
  | "chevron-up"
  | "chevron-right"
  | "chevron-left"
  | "arrow-left"
  | "arrow-right"
  | "bell"
  | "calendar"
  | "clock"
  | "x"
  | "notification"
  | "search"
  | "search-gray";

const ICON_SOURCES: Record<PngIconName, ReturnType<typeof require>> = {
  "chevron-down": require("../assets/images/icon-chevron-down.png"),
  "chevron-up": require("../assets/images/icon-chevron-up.png"),
  "chevron-right": require("../assets/images/icon-chevron-right.png"),
  "chevron-left": require("../assets/images/icon-chevron-left.png"),
  "arrow-left": require("../assets/images/icon-arrow-left.png"),
  "arrow-right": require("../assets/images/icon-arrow-right.png"),
  bell: require("../assets/images/icon-bell.png"),
  calendar: require("../assets/images/icon-calendar.png"),
  clock: require("../assets/images/icon-clock.png"),
  x: require("../assets/images/icon-x.png"),
  notification: require("../assets/images/icon-notification.png"),
  search: require("../assets/images/icon-search.png"),
  "search-gray": require("../assets/images/icon-search-gray.png"),
};

interface PngIconProps {
  name: PngIconName;
  size?: number;
  color?: string;
  style?: StyleProp<ImageStyle>;
}

export function PngIcon({ name, size = 20, color, style }: PngIconProps) {
  return (
    <Image
      source={ICON_SOURCES[name] as ImageSourcePropType}
      style={[{ width: size, height: size }, color ? { tintColor: color } : undefined, style as ImageStyle]}
      resizeMode="contain"
    />
  );
}
