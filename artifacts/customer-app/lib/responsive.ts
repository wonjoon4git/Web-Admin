import { useWindowDimensions, Platform } from "react-native";

export const DESKTOP_BREAKPOINT = 768;
export const CONTENT_MAX_WIDTH = 1400;
export const DESKTOP_NAV_HEIGHT = 112;

function getViewportWidth(): number {
  if (Platform.OS === "web" && typeof window !== "undefined") {
    return window.innerWidth;
  }
  return 0;
}

export function useResponsive() {
  const { width: rnWidth, height } = useWindowDimensions();
  const vpWidth = Platform.OS === "web" ? getViewportWidth() : rnWidth;
  const isDesktop = Platform.OS === "web" && vpWidth >= DESKTOP_BREAKPOINT;
  const isMobileWeb = Platform.OS === "web" && vpWidth < DESKTOP_BREAKPOINT;
  const isNative = Platform.OS !== "web";
  return { width: vpWidth || rnWidth, height, isDesktop, isMobileWeb, isNative };
}
