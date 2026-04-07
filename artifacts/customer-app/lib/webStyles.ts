/**
 * Web-only style helpers.
 *
 * React Native's StyleSheet type does not include web-only CSS properties
 * (position:fixed/sticky, overflowY, marginLeft:auto, outlineStyle, calc()).
 * Use these helpers instead of `as any` casts.  On native they return {}.
 */

import { Platform } from "react-native";

export type WebStyleMap = Record<string, unknown>;

export function webStyle(style: WebStyleMap): WebStyleMap {
  return Platform.OS === "web" ? style : {};
}

export const stickyTop = (top = 0): WebStyleMap =>
  webStyle({ position: "sticky", top, alignSelf: "flex-start" });

export const fixedFill = (top = 0, zIndex = 5): WebStyleMap =>
  webStyle({ position: "fixed", top, left: 0, right: 0, bottom: 0, zIndex });

export const scrollY = (): WebStyleMap =>
  webStyle({ overflowY: "auto" });

export const noOutline = (): WebStyleMap =>
  webStyle({ outlineStyle: "none" });

export const calcWidth = (expression: string): WebStyleMap =>
  webStyle({ width: expression });

export const marginLeftAuto = (): WebStyleMap =>
  webStyle({ marginLeft: "auto" });
