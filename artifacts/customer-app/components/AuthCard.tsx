/**
 * AuthCard – auth flow screens wrapper
 *
 * Mobile : full-screen white layout (unchanged UX)
 * Desktop: gray background + centered white card with shadow
 *          scrollable body + pinned footer inside the card
 */
import React from "react";
import {
  View, ScrollView, StyleSheet, KeyboardAvoidingView,
  Platform, type ViewStyle,
} from "react-native";
import { useResponsive } from "@/lib/responsive";
import { webStyle } from "@/lib/webStyles";
import Colors from "@/constants/colors";

const C = Colors.light;

interface AuthCardProps {
  /** Rendered above scrollable body (back button, progress bar …) */
  header?: React.ReactNode;
  /** Scrollable main content */
  children: React.ReactNode;
  /** Pinned to the bottom – inside the card on desktop, fixed on mobile */
  footer?: React.ReactNode;
  /** Extra style on the inner white card (desktop only) */
  cardStyle?: ViewStyle;
}

export function AuthCard({ header, children, footer, cardStyle }: AuthCardProps) {
  const { isDesktop } = useResponsive();

  if (isDesktop) {
    return (
      <View style={styles.desktopBg}>
        <View style={[styles.card, cardStyle, webStyle({ boxShadow: "0 4px 32px rgba(0,0,0,0.10)" }) as object]}>
          {header && <View style={styles.cardHeader}>{header}</View>}
          <ScrollView
            style={styles.cardScroll}
            contentContainerStyle={styles.cardScrollContent}
            showsVerticalScrollIndicator={false}
            keyboardShouldPersistTaps="handled"
          >
            {children}
          </ScrollView>
          {footer && <View style={styles.cardFooter}>{footer}</View>}
        </View>
      </View>
    );
  }

  /* ── Mobile: full-screen layout ── */
  return (
    <KeyboardAvoidingView
      style={styles.mobile}
      behavior={Platform.OS === "ios" ? "padding" : undefined}
    >
      {header && <View style={styles.mobileHeader}>{header}</View>}
      <ScrollView
        style={styles.mobileScroll}
        contentContainerStyle={styles.mobileScrollContent}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
      >
        {children}
      </ScrollView>
      {footer && <View style={styles.mobileFooter}>{footer}</View>}
    </KeyboardAvoidingView>
  );
}

const CARD_WIDTH = 480;

const styles = StyleSheet.create({
  /* ── Desktop ── */
  desktopBg: {
    flex: 1,
    backgroundColor: "#F0F2F5",
    alignItems: "center",
    justifyContent: "center",
    paddingVertical: 48,
  },
  card: {
    width: CARD_WIDTH,
    maxHeight: "80%" as unknown as number,
    backgroundColor: "#FFFFFF",
    borderRadius: 20,
    overflow: "hidden",
  },
  cardHeader: {
    paddingHorizontal: 32,
    paddingTop: 32,
    paddingBottom: 0,
  },
  cardScroll: {
    flex: 1,
  },
  cardScrollContent: {
    paddingHorizontal: 32,
    paddingTop: 24,
    paddingBottom: 24,
  },
  cardFooter: {
    paddingHorizontal: 32,
    paddingBottom: 32,
    paddingTop: 16,
    borderTopWidth: 1,
    borderTopColor: "#F0F0F0",
    backgroundColor: "#FFFFFF",
  },

  /* ── Mobile ── */
  mobile: {
    flex: 1,
    backgroundColor: "#FFFFFF",
  },
  mobileHeader: {
    paddingHorizontal: 20,
  },
  mobileScroll: {
    flex: 1,
  },
  mobileScrollContent: {
    paddingHorizontal: 24,
    paddingTop: 16,
    paddingBottom: 24,
  },
  mobileFooter: {
    paddingHorizontal: 24,
    paddingBottom: 40,
    paddingTop: 12,
    backgroundColor: "#FFFFFF",
  },
});
