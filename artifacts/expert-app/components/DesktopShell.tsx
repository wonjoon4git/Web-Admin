import React from "react";
import { View, ScrollView, StyleSheet, Platform } from "react-native";
import { DesktopNav } from "./DesktopNav";
import { DESKTOP_NAV_HEIGHT, CONTENT_MAX_WIDTH } from "@/utils/responsive";

interface Props {
  children: React.ReactNode;
  scrollable?: boolean;
  backgroundColor?: string;
  maxWidth?: number;
  noPadding?: boolean;
  fullBleed?: boolean;
}

export function DesktopShell({
  children,
  scrollable = true,
  backgroundColor = "#F5F6F8",
  maxWidth = CONTENT_MAX_WIDTH,
  noPadding = false,
  fullBleed = false,
}: Props) {
  if (fullBleed) {
    return (
      <View style={[styles.root, { backgroundColor }]}>
        <DesktopNav />
        <View style={styles.below}>
          {children}
        </View>
      </View>
    );
  }

  const inner = (
    <View style={[
      styles.inner,
      { maxWidth },
      noPadding && { paddingHorizontal: 0, paddingTop: 0 },
    ]}>
      {children}
    </View>
  );

  return (
    <View style={[styles.root, { backgroundColor }]}>
      <DesktopNav />
      <View style={styles.below}>
        {scrollable ? (
          <ScrollView
            showsVerticalScrollIndicator={false}
            contentContainerStyle={{ flexGrow: 1 }}
          >
            {inner}
            <View style={{ height: 60 }} />
          </ScrollView>
        ) : (
          inner
        )}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    ...(Platform.OS === "web"
      ? ({ position: "fixed", top: 0, left: 0, right: 0, bottom: 0 } as object)
      : { flex: 1 }),
  },
  below: {
    flex: 1,
    marginTop: DESKTOP_NAV_HEIGHT,
  },
  inner: {
    alignSelf: "center",
    width: "100%",
    paddingHorizontal: 40,
    paddingTop: 32,
  },
});
