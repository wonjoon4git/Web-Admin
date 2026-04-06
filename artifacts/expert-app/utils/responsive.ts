import { Dimensions } from "react-native";

const BASE_WIDTH = 390;
const BASE_HEIGHT = 844;

const { width: W, height: H } = Dimensions.get("window");

export const hs = (n: number): number => n * (W / BASE_WIDTH);

export const vs = (n: number): number => n * (H / BASE_HEIGHT);

export const ms = (n: number, factor = 0.5): number => n + (hs(n) - n) * factor;
