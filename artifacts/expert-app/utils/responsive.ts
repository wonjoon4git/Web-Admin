import { Dimensions } from "react-native";

/**
 * 반응형 스케일링 유틸리티 (기준 너비: 390px)
 *
 * - hs(n): 수평 값 스케일 (paddingHorizontal, marginHorizontal, gap, width 등)
 * - vs(n): 수직 값 스케일 (paddingVertical, marginVertical, height 등)
 *          ※ 이 앱은 세로 고정 레이아웃이므로 vs도 너비 비율 기반으로 통일
 * - ms(n): 폰트 크기 스케일 (factor=0.5: 너비 변화의 50%만 반영)
 *
 * Dimensions.get("window")는 각 함수 호출 시 동적으로 읽어
 * 기기 회전 등 창 크기 변경에도 대응합니다.
 * (StyleSheet.create 내부에서 호출 시 생성 시점 기준으로 계산됩니다.)
 */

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
