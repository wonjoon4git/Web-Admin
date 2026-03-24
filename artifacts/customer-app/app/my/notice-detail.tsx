import React from "react";
import { ScrollView, StyleSheet, Text, View } from "react-native";
import { router, useLocalSearchParams } from "expo-router";
import { AppHeader } from "@/components/AppHeader";
import { useSafeAreaInsets } from "react-native-safe-area-context";

function fmtDate(s: string): string {
  const d = new Date(s);
  return d.toLocaleDateString("ko-KR", { year: "numeric", month: "long", day: "numeric" });
}

export default function NoticeDetailScreen() {
  const insets = useSafeAreaInsets();
  const { title, content, createdAt } = useLocalSearchParams<{
    id: string;
    title: string;
    content: string;
    createdAt: string;
  }>();

  return (
    <View style={[styles.root, { paddingTop: insets.top }]}>
      <AppHeader title="공지사항 상세보기" onBack={() => router.back()} />

      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.content}>
        <Text style={styles.title}>{title ?? "—"}</Text>
        {createdAt && <Text style={styles.date}>{fmtDate(createdAt)}</Text>}
        <View style={styles.divider} />
        <Text style={styles.body}>{content ?? ""}</Text>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: "#fff" },
  content: { padding: 24 },
  title: { fontSize: 18, fontWeight: "700", color: "#1A1A1A", lineHeight: 26 },
  date: { fontSize: 13, color: "#888", marginTop: 6 },
  divider: { height: 1, backgroundColor: "#F0F1F3", marginVertical: 16 },
  body: { fontSize: 14, color: "#444", lineHeight: 24 },
});
