import { Dimensions } from "react-native";

/**
 * 반응형 스케일링 유틸리티 (기준 너비: 390px)
 *
 * - hs(n): 수평 값 스케일 (paddingHorizontal, marginHorizontal, gap, width 등)
 * - vs(n): 수직 값 스케일 (paddingVertical, marginVertical, height 등)
 *          ※ 세로 고정 레이아웃이므로 vs도 너비 비율 기반으로 통일
 * - ms(n): 폰트 크기 스케일 (factor=0.5: 너비 변화의 50%만 반영)
 *
 * 웹(브라우저) 환경에서 창 너비가 모바일 범위를 초과할 경우,
 * 실제 모바일 기기 너비(320~430px)로 클램핑하여 레이아웃 깨짐을 방지합니다.
 */

const BASE_WIDTH = 390;
const MIN_WIDTH = 320;  // 소형 안드로이드
const MAX_WIDTH = 430;  // iPhone Pro Max

function getDeviceWidth(): number {
  const { width } = Dimensions.get("window");
  return Math.min(Math.max(width, MIN_WIDTH), MAX_WIDTH);
}

export const hs = (n: number): number => n * (getDeviceWidth() / BASE_WIDTH);

export const vs = (n: number): number => n * (getDeviceWidth() / BASE_WIDTH);

export const ms = (n: number, factor = 0.5): number => {
  const ratio = getDeviceWidth() / BASE_WIDTH;
  return n + (n * ratio - n) * factor;
};
