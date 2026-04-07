import React from "react";
import { ScrollView, StyleSheet, Text, View } from "react-native";
import { ms, hs, vs } from "@/lib/scale";
import { router, useLocalSearchParams } from "expo-router";
import { AppHeader } from "@/components/AppHeader";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useResponsive } from "@/lib/responsive";

function fmtDate(s: string): string {
  const d = new Date(s);
  return d.toLocaleDateString("ko-KR", { year: "numeric", month: "long", day: "numeric" });
}

export default function NoticeDetailScreen() {
  const insets = useSafeAreaInsets();
  const { isDesktop } = useResponsive();
  const { title, content, createdAt } = useLocalSearchParams<{
    id: string;
    title: string;
    content: string;
    createdAt: string;
  }>();

  return (
    <View style={[styles.root, { paddingTop: insets.top }, isDesktop && styles.deskBg]}>
      <AppHeader title="공지사항 상세보기" onBack={() => router.back()} />

      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={isDesktop ? styles.deskScrollContent : styles.content}
      >
        <View style={isDesktop ? styles.deskCard : undefined}>
          <Text style={styles.title}>{title ?? "—"}</Text>
          {createdAt && <Text style={styles.date}>{fmtDate(createdAt)}</Text>}
          <View style={styles.divider} />
          <Text style={styles.body}>{content ?? ""}</Text>
        </View>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: "#fff" },
  deskBg: { backgroundColor: "#F0F2F5" },
  content: { padding: hs(24) },
  deskScrollContent: { alignItems: "center", paddingVertical: 32, paddingHorizontal: 24, flexGrow: 1 },
  deskCard: {
    width: "100%",
    maxWidth: 720,
    backgroundColor: "#fff",
    borderRadius: 16,
    padding: 28,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.06,
    shadowRadius: 8,
    elevation: 2,
  },
  title: { fontSize: ms(18), fontWeight: "700", color: "#1A1A1A", lineHeight: ms(26) },
  date: { fontSize: ms(13), color: "#888", marginTop: vs(6) },
  divider: { height: 1, backgroundColor: "#F0F1F3", marginVertical: vs(16) },
  body: { fontSize: ms(14), color: "#444", lineHeight: ms(24) },
});
