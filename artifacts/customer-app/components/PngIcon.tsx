import React from "react";
import { Image, ImageStyle, StyleProp } from "react-native";

export type PngIconName =
  | "bell"
  | "cart"
  | "chevron-down"
  | "chevron-right"
  | "chevron-left"
  | "arrow-left"
  | "arrow-right"
  | "coupon"
  | "star"
  | "map-pin"
  | "x"
  | "heart"
  | "heart-outline"
  | "filter"
  | "shop"
  | "inquiry"
  | "search"
  | "clock"
  | "calendar"
  | "notification"
  | "my-location"
  | "search-gray"
  | "zap";

const ICON_SOURCES: Record<PngIconName, ReturnType<typeof require>> = {
  bell: require("../assets/images/icon-bell.png"),
  cart: require("../assets/images/icon-cart.png"),
  "chevron-down": require("../assets/images/icon-chevron-down.png"),
  "chevron-right": require("../assets/images/icon-chevron-right.png"),
  "chevron-left": require("../assets/images/icon-chevron-left.png"),
  "arrow-left": require("../assets/images/icon-arrow-left.png"),
  "arrow-right": require("../assets/images/icon-arrow-right.png"),
  coupon: require("../assets/images/icon-coupon.png"),
  star: require("../assets/images/icon-star.png"),
  "map-pin": require("../assets/images/icon-map-pin.png"),
  x: require("../assets/images/icon-x.png"),
  heart: require("../assets/images/icon-heart.png"),
  "heart-outline": require("../assets/images/icon-heart-outline.png"),
  filter: require("../assets/images/icon-filter.png"),
  shop: require("../assets/images/icon-shop.png"),
  inquiry: require("../assets/images/icon-inquiry.png"),
  search: require("../assets/images/icon-search.png"),
  clock: require("../assets/images/icon-clock.png"),
  calendar: require("../assets/images/icon-calendar.png"),
  notification: require("../assets/images/icon-notification.png"),
  "my-location": require("../assets/images/icon-my-location.png"),
  "search-gray": require("../assets/images/icon-search-gray.png"),
  zap: require("../assets/images/icon-zap.png"),
};

const ROTATION: Partial<Record<PngIconName, string>> = {
  "chevron-right": "-90deg",
  "chevron-left": "90deg",
  "arrow-left": "90deg",
  "arrow-right": "-90deg",
};

interface PngIconProps {
  name: PngIconName;
  size?: number;
  color?: string;
  style?: StyleProp<ImageStyle>;
}

export function PngIcon({ name, size = 20, color, style }: PngIconProps) {
  const rotation = ROTATION[name];
  return (
    <Image
      source={ICON_SOURCES[name]}
      tintColor={color}
      style={[
        { width: size, height: size },
        rotation ? { transform: [{ rotate: rotation }] } : undefined,
        style as ImageStyle,
      ]}
      resizeMode="contain"
    />
  );
}
