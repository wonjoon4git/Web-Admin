import { useWindowDimensions, Platform, Dimensions } from "react-native";

export const DESKTOP_BREAKPOINT = 768;
export const CONTENT_MAX_WIDTH = 960;
export const DESKTOP_NAV_HEIGHT = 64;

const BASE_WIDTH = 390;

function getDeviceWidth(): number {
  if (Platform.OS === "web" && typeof window !== "undefined") {
    const vw = window.innerWidth;
    if (vw >= DESKTOP_BREAKPOINT) return BASE_WIDTH;
    return vw;
  }
  const { width } = Dimensions.get("window");
  return width;
}

export const hs = (n: number): number => n * (getDeviceWidth() / BASE_WIDTH);

export const vs = (n: number): number => n * (getDeviceWidth() / BASE_WIDTH);

export const ms = (n: number, factor = 0.5): number => {
  const ratio = getDeviceWidth() / BASE_WIDTH;
  return n + (n * ratio - n) * factor;
};

function getVpWidth(): number {
  if (Platform.OS === "web" && typeof window !== "undefined") return window.innerWidth;
  return 0;
}

export function useResponsive() {
  const { width: rnWidth, height } = useWindowDimensions();
  const vpWidth = Platform.OS === "web" ? getVpWidth() : rnWidth;
  const isDesktop = Platform.OS === "web" && vpWidth >= DESKTOP_BREAKPOINT;
  const isMobileWeb = Platform.OS === "web" && vpWidth < DESKTOP_BREAKPOINT;
  const isNative = Platform.OS !== "web";
  return { width: vpWidth || rnWidth, height, isDesktop, isMobileWeb, isNative };
}
