import { Dimensions, Platform } from "react-native";

const { width: WINDOW_WIDTH, height: WINDOW_HEIGHT } = Dimensions.get("window");

const BASE_WIDTH = 375;
const BASE_HEIGHT = 812;
const DESKTOP_BREAKPOINT = 768;

const isWebDesktop = Platform.OS === "web" && WINDOW_WIDTH >= DESKTOP_BREAKPOINT;

const widthRatio =
  Platform.OS !== "web"
    ? WINDOW_WIDTH / BASE_WIDTH
    : isWebDesktop
    ? 1
    : WINDOW_WIDTH / BASE_WIDTH;

const heightRatio =
  Platform.OS !== "web"
    ? WINDOW_HEIGHT / BASE_HEIGHT
    : isWebDesktop
    ? 1
    : WINDOW_HEIGHT / BASE_HEIGHT;

export const hs = (size: number): number => Math.round(size * widthRatio);

export const vs = (size: number): number => Math.round(size * heightRatio);

export const ms = (size: number, factor = 0.5): number => {
  const scaled = Math.round(size * widthRatio);
  return Math.round(size + (scaled - size) * factor);
};
