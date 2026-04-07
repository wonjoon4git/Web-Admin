import React, { useCallback, useEffect, useState } from "react";
import {
  ActivityIndicator,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { Feather } from "@expo/vector-icons";
import { router } from "expo-router";
import { PngIcon } from "@/components/PngIcon";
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

export function NoticeListPanel() {
  const [notices, setNotices] = useState<Notice[]>([]);
  const [loading, setLoading] = useState(true);

  const fetchNotices = useCallback(async () => {
    try {
      const data = await apiFetch<{ notices: Notice[] }>("/notices");
      setNotices(data.notices || []);
    } catch { setNotices([]); } finally { setLoading(false); }
  }, []);

  useEffect(() => { fetchNotices(); }, [fetchNotices]);

  if (loading) {
    return (
      <View style={s.center}>
        <ActivityIndicator color={PRIMARY} />
      </View>
    );
  }

  if (notices.length === 0) {
    return (
      <View style={s.center}>
        <View style={s.emptyIconWrap}>
          <Feather name="volume-2" size={28} color="#CCC" />
        </View>
        <Text style={s.emptyTxt}>등록된 공지사항이 없습니다</Text>
      </View>
    );
  }

  return (
    <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingBottom: 24 }}>
      {notices.map((n, idx) => (
        <Pressable
          key={n.id}
          style={[s.row, idx === notices.length - 1 && { borderBottomWidth: 0 }]}
          onPress={() =>
            router.push({
              pathname: "/my/notice-detail",
              params: { id: n.id, title: n.title, content: n.content, createdAt: n.createdAt },
            })
          }
        >
          <View style={s.iconWrap}>
            <Feather name="volume-2" size={14} color={PRIMARY} />
          </View>
          <View style={s.rowInfo}>
            <Text style={s.rowTitle} numberOfLines={1}>{n.title}</Text>
            <Text style={s.rowDate}>{fmtDate(n.createdAt)}</Text>
          </View>
          <PngIcon name="chevron-right" size={14} color="#CCC" />
        </Pressable>
      ))}
    </ScrollView>
  );
}

const s = StyleSheet.create({
  center: { flex: 1, alignItems: "center", justifyContent: "center", gap: 12 },
  emptyIconWrap: {
    width: 64, height: 64, borderRadius: 32,
    backgroundColor: "#F5F6F8", alignItems: "center", justifyContent: "center",
  },
  emptyTxt: { fontSize: 14, color: "#BBB" },

  row: {
    flexDirection: "row",
    alignItems: "center",
    gap: 14,
    paddingHorizontal: 20,
    paddingVertical: 16,
    borderBottomWidth: 1,
    borderBottomColor: "#F2F3F5",
  },
  iconWrap: {
    width: 36, height: 36, borderRadius: 10,
    backgroundColor: "#E8F5EE",
    alignItems: "center", justifyContent: "center",
    flexShrink: 0,
  },
  rowInfo: { flex: 1, gap: 3 },
  rowTitle: { fontSize: 14, fontWeight: "600", color: "#1A1A1A" },
  rowDate: { fontSize: 12, color: "#999" },
});
