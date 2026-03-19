import React from "react";
import { Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { router, useLocalSearchParams } from "expo-router";
import { Feather } from "@expo/vector-icons";
import { PngIcon } from "@/components/PngIcon";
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
      <View style={styles.header}>
        <Pressable onPress={() => router.back()} hitSlop={8}>
          <PngIcon name="chevron-left" size={22} color="#1A1A1A" />
        </Pressable>
        <Text style={styles.headerTitle}>공지사항 상세보기</Text>
        <View style={{ width: 22 }} />
      </View>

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
  header: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 16,
    paddingVertical: 14,
    borderBottomWidth: 1,
    borderBottomColor: "#F0F1F3",
  },
  headerTitle: { flex: 1, textAlign: "center", fontSize: 16, fontWeight: "700", color: "#1A1A1A" },
  content: { padding: 24 },
  title: { fontSize: 18, fontWeight: "700", color: "#1A1A1A", lineHeight: 26 },
  date: { fontSize: 13, color: "#888", marginTop: 6 },
  divider: { height: 1, backgroundColor: "#F0F1F3", marginVertical: 16 },
  body: { fontSize: 14, color: "#444", lineHeight: 24 },
});
