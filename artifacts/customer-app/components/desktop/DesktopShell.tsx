import React from "react";
import { View, ScrollView, StyleSheet } from "react-native";
import { CONTENT_MAX_WIDTH, DESKTOP_NAV_HEIGHT } from "@/lib/responsive";
import { fixedFill, webStyle, WebStyleMap } from "@/lib/webStyles";

const webFixed: WebStyleMap = {
  ...fixedFill(DESKTOP_NAV_HEIGHT, 5),
  ...webStyle({ overflowY: "hidden" }),
};

interface DesktopShellProps {
  children: React.ReactNode;
  isFocused?: boolean;
  /**
   * When true (default) DesktopShell provides its own ScrollView.
   * Set false when the child already owns a scroll container or is full-bleed (map).
   */
  scrollable?: boolean;
  backgroundColor?: string;
  noPad?: boolean;
  flexRow?: boolean;
}

export function DesktopShell({
  children,
  isFocused = true,
  scrollable = true,
  backgroundColor = "#F5F6F8",
  noPad = false,
  flexRow = false,
}: DesktopShellProps) {
  const displayStyle: WebStyleMap = webStyle({ display: isFocused ? "flex" : "none" });
  const rowStyle = flexRow ? { flexDirection: "row" as const } : undefined;

  const rootStyle = [
    styles.root,
    webFixed as object,
    displayStyle as object,
    { backgroundColor },
    rowStyle,
  ];

  const content = noPad ? children : <View style={styles.content}>{children}</View>;

  if (scrollable) {
    return (
      <View style={rootStyle}>
        <ScrollView showsVerticalScrollIndicator={false}>
          {content}
        </ScrollView>
      </View>
    );
  }

  return (
    <View style={rootStyle}>
      {content}
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
  },
  content: {
    maxWidth: CONTENT_MAX_WIDTH,
    alignSelf: "center",
    width: "100%",
    paddingHorizontal: 48,
    paddingTop: 40,
    paddingBottom: 80,
  },
});
