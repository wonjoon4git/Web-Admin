import React, { useCallback, useEffect, useState } from "react";
import {
  ActivityIndicator,
  Image,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { router } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useAuth } from "@/contexts/AuthContext";

const PRIMARY = "#2DB25E";
const LATE_COLOR = "#E53935";

interface Reservation {
  id: number;
  customerName: string;
  serviceTitle: string;
  totalPrice: number | null;
  completionDate: string | null;
  updatedAt: string;
  status: string;
}

function toLocalDateKey(iso: string): string {
  const d = new Date(iso);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

function fmtGroupDate(iso: string): string {
  const d = new Date(iso);
  return `${d.getMonth() + 1}월 ${d.getDate()}일 완료`;
}

function fmtPrice(p: number | null | undefined): string {
  if (p == null) return "—";
  return p.toLocaleString("ko-KR") + "원";
}

function daysBetween(actualIso: string, plannedIso: string): number {
  const actual  = new Date(actualIso);
  const planned = new Date(plannedIso);
  actual.setHours(0, 0, 0, 0);
  planned.setHours(0, 0, 0, 0);
  return Math.round((actual.getTime() - planned.getTime()) / (1000 * 60 * 60 * 24));
}

function CompletionDiff({ updatedAt, completionDate }: { updatedAt: string; completionDate: string | null }) {
  if (!completionDate) return null;
  const diff = daysBetween(updatedAt, completionDate);
  if (diff === 0) {
    return (
      <View style={diff_.wrap}>
        <Text style={[diff_.txt, { color: "#888" }]}>예정일에 완료</Text>
      </View>
    );
  }
  if (diff < 0) {
    return (
      <View style={diff_.wrap}>
        <Text style={[diff_.txt, { color: PRIMARY }]}>예정보다 {Math.abs(diff)}일 빨리 완료</Text>
      </View>
    );
  }
  return (
    <View style={diff_.wrap}>
      <Text style={[diff_.txt, { color: LATE_COLOR }]}>예정보다 {diff}일 늦게 완료</Text>
    </View>
  );
}

function groupByActualDate(reservations: Reservation[]): { dateKey: string; label: string; items: Reservation[] }[] {
  const map = new Map<string, { label: string; items: Reservation[] }>();
  for (const r of reservations) {
    const key   = toLocalDateKey(r.updatedAt);
    const label = fmtGroupDate(r.updatedAt);
    if (!map.has(key)) map.set(key, { label, items: [] });
    map.get(key)!.items.push(r);
  }
  return Array.from(map.entries())
    .map(([dateKey, v]) => ({ dateKey, ...v }))
    .sort((a, b) => b.dateKey.localeCompare(a.dateKey));
}

export default function CompletedRepairsScreen() {
  const insets = useSafeAreaInsets();
  const { token } = useAuth();
  const [reservations, setReservations] = useState<Reservation[]>([]);
  const [loading, setLoading] = useState(true);

  const BASE_URL = `https://${process.env.EXPO_PUBLIC_DOMAIN}/api/app`;

  const fetchReservations = useCallback(async () => {
    if (!token) { setLoading(false); return; }
    try {
      const res = await fetch(`${BASE_URL}/expert/reservations?status=COMPLETED&limit=100`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (res.ok) {
        const data = await res.json() as { reservations: Reservation[] };
        setReservations(data.reservations || []);
      }
    } catch {
      // ignore
    } finally {
      setLoading(false);
    }
  }, [token]);

  useEffect(() => {
    if (token) fetchReservations();
  }, [token, fetchReservations]);

  const groups = groupByActualDate(reservations);

  return (
    <View style={[styles.container, { paddingTop: insets.top }]}>
      <View style={styles.header}>
        <Pressable
          onPress={() => router.canGoBack() ? router.back() : router.replace("/(tabs)")}
          hitSlop={12}
          style={styles.backBtn}
        >
          <Image
            source={require("../assets/images/expert-icon-chevron-left.png")}
            style={styles.backIcon}
            resizeMode="contain"
          />
        </Pressable>
        <Text style={styles.headerTitle}>완료한 수선내역</Text>
        <View style={styles.backBtn} />
      </View>

      {loading ? (
        <View style={styles.center}>
          <ActivityIndicator color={PRIMARY} />
        </View>
      ) : reservations.length === 0 ? (
        <View style={styles.center}>
          <Text style={styles.emptyText}>완료된 수선 내역이 없습니다.</Text>
        </View>
      ) : (
        <ScrollView
          showsVerticalScrollIndicator={false}
          contentContainerStyle={[styles.scroll, { paddingBottom: insets.bottom + 32 }]}
        >
          {groups.map((group) => (
            <View key={group.dateKey}>
              <Text style={styles.groupLabel}>{group.label}</Text>
              {group.items.map((r) => (
                <Pressable
                  key={r.id}
                  style={styles.card}
                  onPress={() => router.push(`/repair-result/${r.id}`)}
                >
                  <View style={styles.cardRow}>
                    <View style={styles.avatarWrap}>
                      <Image
                        source={require("../assets/images/icon-profile-placeholder.png")}
                        style={styles.avatar}
                        resizeMode="cover"
                      />
                    </View>

                    <View style={styles.cardInfo}>
                      <View style={styles.nameRow}>
                        <Text style={styles.customerName}>{r.customerName}</Text>
                        <Image
                          source={require("../assets/images/expert-icon-chevron-right.png")}
                          style={styles.chevron}
                          resizeMode="contain"
                        />
                      </View>
                      <View style={styles.detailRow}>
                        <Text style={styles.serviceTitle} numberOfLines={1}>{r.serviceTitle}</Text>
                        <Text style={styles.price}>{fmtPrice(r.totalPrice)}</Text>
                      </View>
                      <CompletionDiff updatedAt={r.updatedAt} completionDate={r.completionDate} />
                    </View>
                  </View>
                </Pressable>
              ))}
            </View>
          ))}
        </ScrollView>
      )}
    </View>
  );
}

const diff_ = StyleSheet.create({
  wrap: { marginTop: 6 },
  txt: { fontSize: 11, fontWeight: "600" },
});

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: "#fff" },

  header: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 16,
    paddingVertical: 14,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: "#EBEBEB",
  },
  backBtn: { width: 32 },
  backIcon: { width: 10, height: 18, tintColor: "#222" },
  headerTitle: { fontSize: 16, fontWeight: "600", color: "#111" },

  center: { flex: 1, alignItems: "center", justifyContent: "center" },
  emptyText: { fontSize: 15, color: "#999" },

  scroll: { paddingHorizontal: 20, paddingTop: 8 },

  groupLabel: {
    fontSize: 14,
    fontWeight: "700",
    color: PRIMARY,
    marginTop: 20,
    marginBottom: 10,
  },

  card: {
    borderWidth: 1,
    borderColor: "#EBEBEB",
    borderRadius: 14,
    padding: 16,
    marginBottom: 10,
    backgroundColor: "#fff",
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.04,
    shadowRadius: 4,
    elevation: 1,
  },
  cardRow: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 12,
  },
  avatarWrap: {
    width: 44,
    height: 44,
    borderRadius: 22,
    overflow: "hidden",
    backgroundColor: "#F0F0F0",
    flexShrink: 0,
    marginTop: 2,
  },
  avatar: { width: 44, height: 44 },

  cardInfo: { flex: 1 },
  nameRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: 4,
  },
  customerName: {
    fontSize: 15,
    fontWeight: "600",
    color: "#111",
  },
  chevron: { width: 7, height: 12, tintColor: "#CCCCCC" },

  detailRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  serviceTitle: {
    fontSize: 13,
    color: "#777",
    flex: 1,
    marginRight: 8,
  },
  price: {
    fontSize: 14,
    fontWeight: "600",
    color: "#111",
    flexShrink: 0,
  },
});
