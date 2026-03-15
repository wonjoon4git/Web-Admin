import React, { useEffect, useState, useCallback } from "react";
import {
  View,
  Text,
  ScrollView,
  StyleSheet,
  Pressable,
  ActivityIndicator,
} from "react-native";
import { router } from "expo-router";
import { Feather } from "@expo/vector-icons";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { apiFetch } from "@/lib/api";
import Colors from "@/constants/colors";

const C = Colors.light;

interface Notice {
  id: number;
  title: string;
  content: string;
  createdAt: string;
}

export default function NoticesScreen() {
  const insets = useSafeAreaInsets();
  const [notices, setNotices] = useState<Notice[]>([]);
  const [loading, setLoading] = useState(true);
  const [expanded, setExpanded] = useState<number | null>(null);

  const fetchNotices = useCallback(async () => {
    try {
      const data = await apiFetch<{ notices: Notice[] }>("/notices");
      setNotices(data.notices || []);
    } catch {
      setNotices([]);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchNotices();
  }, [fetchNotices]);

  return (
    <View style={[styles.container, { paddingTop: insets.top }]}>
      <View style={styles.header}>
        <Pressable onPress={() => router.back()} style={styles.backBtn}>
          <Feather name="arrow-left" size={22} color={C.text} />
        </Pressable>
        <Text style={styles.headerTitle}>공지사항</Text>
      </View>
      <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        {loading ? (
          <ActivityIndicator color={C.primary} style={{ marginTop: 40 }} />
        ) : notices.length === 0 ? (
          <View style={styles.emptyContainer}>
            <Feather name="bell" size={48} color={C.textTertiary} />
            <Text style={styles.emptyTitle}>공지사항이 없습니다</Text>
          </View>
        ) : (
          notices.map((n) => (
            <Pressable
              key={n.id}
              style={styles.card}
              onPress={() => setExpanded(expanded === n.id ? null : n.id)}
            >
              <View style={styles.cardHeader}>
                <Text style={styles.noticeTitle}>{n.title}</Text>
                <Feather name={expanded === n.id ? "chevron-up" : "chevron-down"} size={18} color={C.textTertiary} />
              </View>
              <Text style={styles.date}>{new Date(n.createdAt).toLocaleDateString("ko-KR")}</Text>
              {expanded === n.id && (
                <Text style={styles.noticeContent}>{n.content}</Text>
              )}
            </Pressable>
          ))
        )}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: C.background },
  header: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 16,
    paddingVertical: 12,
    backgroundColor: C.surface,
    borderBottomWidth: 1,
    borderBottomColor: C.border,
    gap: 12,
  },
  backBtn: { padding: 4 },
  headerTitle: { flex: 1, fontSize: 18, fontWeight: "700", color: C.text },
  content: { padding: 20 },
  card: {
    backgroundColor: C.surface,
    borderRadius: 12,
    padding: 16,
    marginBottom: 10,
    borderWidth: 1,
    borderColor: C.border,
  },
  cardHeader: { flexDirection: "row", justifyContent: "space-between", alignItems: "center" },
  noticeTitle: { fontSize: 15, fontWeight: "600", color: C.text, flex: 1, marginRight: 8 },
  date: { fontSize: 12, color: C.textTertiary, marginTop: 4 },
  noticeContent: { fontSize: 14, color: C.textSecondary, lineHeight: 22, marginTop: 12 },
  emptyContainer: { alignItems: "center", justifyContent: "center", padding: 60, gap: 12 },
  emptyTitle: { fontSize: 16, fontWeight: "600", color: C.textSecondary },
});
