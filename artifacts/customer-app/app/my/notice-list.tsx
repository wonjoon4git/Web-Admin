import React, { useCallback, useEffect, useState } from "react";
import {
  ActivityIndicator,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { ms, hs, vs } from "@/lib/scale";
import { router } from "expo-router";
import { Feather } from "@expo/vector-icons";
import { PngIcon } from "@/components/PngIcon";
import { AppHeader } from "@/components/AppHeader";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { apiFetch } from "@/lib/api";

const PRIMARY = "#2DB25E";

interface Notice {
  id: number;
  title: string;
  content: string;
  createdAt: string;
}

function fmtDate(s: string): string {
  const d = new Date(s);
  return d.toLocaleDateString("ko-KR", { year: "numeric", month: "long", day: "numeric" });
}

export default function NoticeListScreen() {
  const insets = useSafeAreaInsets();
  const [notices, setNotices] = useState<Notice[]>([]);
  const [loading, setLoading] = useState(true);

  const fetchNotices = useCallback(async () => {
    try {
      const data = await apiFetch<{ notices: Notice[] }>("/notices");
      setNotices(data.notices || []);
    } catch { setNotices([]); } finally { setLoading(false); }
  }, []);

  useEffect(() => { fetchNotices(); }, [fetchNotices]);

  return (
    <View style={[styles.root, { paddingTop: insets.top }]}>
      <AppHeader title="공지사항" onBack={() => router.back()} />

      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.content}>
        {loading ? (
          <ActivityIndicator color={PRIMARY} style={{ marginTop: 40 }} />
        ) : notices.length === 0 ? (
          <View style={styles.empty}>
            <PngIcon name="bell" size={40} color="#DDD" />
            <Text style={styles.emptyTxt}>공지사항이 없습니다</Text>
          </View>
        ) : (
          notices.map((n) => (
            <Pressable
              key={n.id}
              style={styles.row}
              onPress={() => router.push({ pathname: "/my/notice-detail", params: { id: n.id, title: n.title, content: n.content, createdAt: n.createdAt } })}
            >
              <View style={styles.megaphoneIcon}>
                <Feather name="volume-2" size={16} color={PRIMARY} />
              </View>
              <View style={styles.rowInfo}>
                <Text style={styles.rowTitle} numberOfLines={1}>{n.title}</Text>
                <Text style={styles.rowDate}>{fmtDate(n.createdAt)}</Text>
              </View>
              <PngIcon name="chevron-right" size={16} color="#AAA" />
            </Pressable>
          ))
        )}
        <View style={{ height: 40 }} />
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: "#fff" },
  header: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: hs(16),
    paddingVertical: vs(14),
    borderBottomWidth: 1,
    borderBottomColor: "#F0F1F3",
  },
  headerTitle: { flex: 1, textAlign: "center", fontSize: ms(16), fontWeight: "700", color: "#1A1A1A" },
  content: { paddingTop: vs(4) },

  row: {
    flexDirection: "row",
    alignItems: "center",
    gap: hs(14),
    paddingHorizontal: hs(20),
    paddingVertical: vs(16),
    borderBottomWidth: 1,
    borderBottomColor: "#F0F1F3",
  },
  megaphoneIcon: {
    width: hs(36),
    height: hs(36),
    borderRadius: hs(18),
    backgroundColor: "#E8F5EE",
    alignItems: "center",
    justifyContent: "center",
  },
  rowInfo: { flex: 1, gap: vs(3) },
  rowTitle: { fontSize: ms(14), fontWeight: "600", color: "#1A1A1A" },
  rowDate: { fontSize: ms(12), color: "#888" },

  empty: { alignItems: "center", paddingVertical: vs(80), gap: vs(12) },
  emptyTxt: { fontSize: ms(15), color: "#BBB" },
});
