import React from "react";
import { View, Text, StyleSheet } from "react-native";
import { stickyTop } from "@/lib/webStyles";

interface Section {
  title?: string;
  content: React.ReactNode;
}

interface DesktopSidebarProps {
  sections: Section[];
  width?: number;
  sticky?: boolean;
}

export function DesktopSidebar({ sections, width = 240, sticky = true }: DesktopSidebarProps) {
  return (
    <View style={[styles.sidebar, { width }, sticky ? (stickyTop(0) as object) : undefined]}>
      {sections.map((section, i) => (
        <View key={i} style={[styles.section, i > 0 && styles.sectionBorder]}>
          {section.title ? (
            <Text style={styles.sectionTitle}>{section.title}</Text>
          ) : null}
          {section.content}
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  sidebar: {
    backgroundColor: "#fff",
    borderRadius: 16,
    borderWidth: 1,
    borderColor: "#EBEBEB",
    overflow: "hidden",
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.04,
    shadowRadius: 8,
    elevation: 2,
  },
  section: {
    padding: 20,
  },
  sectionBorder: {
    borderTopWidth: 1,
    borderTopColor: "#F0F1F3",
  },
  sectionTitle: {
    fontSize: 12,
    fontWeight: "700",
    color: "#999",
    textTransform: "uppercase",
    letterSpacing: 0.8,
    marginBottom: 14,
  },
});
