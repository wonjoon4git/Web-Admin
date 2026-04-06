import { Dimensions } from "react-native";

const BASE_WIDTH = 390;

export const hs = (n: number): number => {
  const { width } = Dimensions.get("window");
  return n * (width / BASE_WIDTH);
};

export const vs = (n: number): number => {
  const { width } = Dimensions.get("window");
  return n * (width / BASE_WIDTH);
};

export const ms = (n: number, factor = 0.5): number => {
  const { width } = Dimensions.get("window");
  const ratio = width / BASE_WIDTH;
  return n + (n * ratio - n) * factor;
};
