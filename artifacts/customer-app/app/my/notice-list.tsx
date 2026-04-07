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
import { useResponsive, DESKTOP_NAV_HEIGHT } from "@/lib/responsive";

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
  const { isDesktop } = useResponsive();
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
    <View style={[styles.root, { paddingTop: isDesktop ? DESKTOP_NAV_HEIGHT : insets.top }, isDesktop && styles.deskBg]}>
      {!isDesktop && <AppHeader title="공지사항" onBack={() => router.back()} />}

      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={[styles.content, isDesktop && styles.deskScrollContent]}
      >
        {isDesktop && (
          <View style={styles.deskPageHeader}>
            <View style={styles.deskPageIconWrap}>
              <Feather name="volume-2" size={24} color={PRIMARY} />
            </View>
            <View style={styles.deskPageHeaderText}>
              <Text style={styles.deskPageTitle}>공지사항</Text>
              <Text style={styles.deskPageSub}>수선집 서비스 관련 새로운 소식을 확인하세요</Text>
            </View>
          </View>
        )}

        <View style={isDesktop ? styles.deskCard : undefined}>
          {loading ? (
            <ActivityIndicator color={PRIMARY} style={{ marginTop: 40 }} />
          ) : notices.length === 0 ? (
            <View style={styles.empty}>
              <View style={styles.emptyIconWrap}>
                <Feather name="volume-2" size={32} color="#CCC" />
              </View>
              <Text style={styles.emptyTxt}>등록된 공지사항이 없습니다</Text>
            </View>
          ) : (
            notices.map((n, idx) => (
              <Pressable
                key={n.id}
                style={[styles.row, idx === notices.length - 1 && { borderBottomWidth: 0 }]}
                onPress={() => router.push({ pathname: "/my/notice-detail", params: { id: n.id, title: n.title, content: n.content, createdAt: n.createdAt } })}
              >
                <View style={styles.megaphoneIcon}>
                  <Feather name="volume-2" size={15} color={PRIMARY} />
                </View>
                <View style={styles.rowInfo}>
                  <Text style={styles.rowTitle} numberOfLines={1}>{n.title}</Text>
                  <Text style={styles.rowDate}>{fmtDate(n.createdAt)}</Text>
                </View>
                <PngIcon name="chevron-right" size={15} color="#C0C0C0" />
              </Pressable>
            ))
          )}
        </View>
        <View style={{ height: 40 }} />
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: "#fff" },
  deskBg: { backgroundColor: "#F0F2F5" },
  content: { paddingTop: vs(4) },
  deskScrollContent: { alignItems: "center", paddingVertical: 32, paddingHorizontal: 24, flexGrow: 1 },

  deskPageHeader: {
    width: "100%",
    maxWidth: 600,
    flexDirection: "row",
    alignItems: "center",
    gap: 16,
    marginBottom: 20,
    paddingHorizontal: 4,
  },
  deskPageIconWrap: {
    width: 52,
    height: 52,
    borderRadius: 14,
    backgroundColor: "#E8F5EE",
    alignItems: "center",
    justifyContent: "center",
  },
  deskPageHeaderText: { gap: 3 },
  deskPageTitle: { fontSize: 20, fontWeight: "700", color: "#1A1A1A" },
  deskPageSub: { fontSize: 13, color: "#888" },

  deskCard: {
    width: "100%",
    maxWidth: 600,
    backgroundColor: "#fff",
    borderRadius: 16,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.07,
    shadowRadius: 12,
    elevation: 3,
    overflow: "hidden",
  },

  row: {
    flexDirection: "row",
    alignItems: "center",
    gap: hs(14),
    paddingHorizontal: hs(20),
    paddingVertical: vs(16),
    borderBottomWidth: 1,
    borderBottomColor: "#F2F3F5",
  },
  megaphoneIcon: {
    width: hs(38),
    height: hs(38),
    borderRadius: hs(10),
    backgroundColor: "#E8F5EE",
    alignItems: "center",
    justifyContent: "center",
  },
  rowInfo: { flex: 1, gap: vs(3) },
  rowTitle: { fontSize: ms(14), fontWeight: "600", color: "#1A1A1A" },
  rowDate: { fontSize: ms(12), color: "#999" },

  empty: { alignItems: "center", paddingVertical: vs(64), gap: vs(14) },
  emptyIconWrap: {
    width: 72,
    height: 72,
    borderRadius: 36,
    backgroundColor: "#F5F6F8",
    alignItems: "center",
    justifyContent: "center",
  },
  emptyTxt: { fontSize: ms(14), color: "#BBB" },
});
