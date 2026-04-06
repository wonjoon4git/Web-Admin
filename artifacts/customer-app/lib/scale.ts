import { Dimensions, Platform } from "react-native";

const BASE_WIDTH = 375;
const BASE_HEIGHT = 812;
const DESKTOP_BREAKPOINT = 768;

function getEffectiveWidth(): number {
  if (Platform.OS !== "web") {
    return Dimensions.get("window").width;
  }
  if (typeof window !== "undefined") {
    const vw = window.innerWidth;
    if (vw >= DESKTOP_BREAKPOINT) return BASE_WIDTH;
    return vw;
  }
  return Dimensions.get("window").width;
}

function getEffectiveHeight(): number {
  if (Platform.OS !== "web") {
    return Dimensions.get("window").height;
  }
  return BASE_HEIGHT;
}

export const hs = (size: number): number => {
  const w = getEffectiveWidth();
  return Math.round(size * (w / BASE_WIDTH));
};

export const vs = (size: number): number => {
  const h = getEffectiveHeight();
  return Math.round(size * (h / BASE_HEIGHT));
};

export const ms = (size: number, factor = 0.5): number => {
  const w = getEffectiveWidth();
  const ratio = w / BASE_WIDTH;
  return Math.round(size + (size * ratio - size) * factor);
};
