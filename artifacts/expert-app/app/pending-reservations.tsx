import React, { useCallback, useState } from "react";
import {
  View,
  Text,
  Image,
  ScrollView,
  Pressable,
  StyleSheet,
  ActivityIndicator,
} from "react-native";
import { router, useFocusEffect } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useAuth } from "@/contexts/AuthContext";
import { hs, vs, ms } from "@/utils/responsive";
import { getApiBaseUrl } from "@/utils/api";

const PRIMARY = "#2DB25E";
const DAYS = ["일", "월", "화", "수", "목", "금", "토"];

interface Reservation {
  id: number;
  customerName: string;
  serviceTitle: string;
  totalPrice: number | null;
  scheduledAt: string | null;
  createdAt: string;
  status: string;
}

function formatScheduledAt(iso: string | null): string {
  if (!iso) return "날짜 미정";
  const d = new Date(iso);
  const mm = String(d.getMonth() + 1).padStart(2, "0");
  const dd = String(d.getDate()).padStart(2, "0");
  const day = DAYS[d.getDay()];
  const h = d.getHours();
  const m = String(d.getMinutes()).padStart(2, "0");
  const isAm = h < 12;
  const h12 = h % 12 || 12;
  return `${mm}.${dd}(${day}) ${isAm ? "오전" : "오후"} ${h12}:${m}`;
}

function formatGroupDate(iso: string): string {
  const d = new Date(iso);
  return `${d.getMonth() + 1}월 ${d.getDate()}일 요청`;
}

function formatPrice(price: number | null): string {
  if (price == null) return "금액 미정";
  return price.toLocaleString("ko-KR") + "원";
}

function groupByDate(reservations: Reservation[]): { dateKey: string; label: string; items: Reservation[] }[] {
  const map = new Map<string, Reservation[]>();
  for (const r of reservations) {
    const d = new Date(r.createdAt);
    const key = `${d.getFullYear()}-${d.getMonth()}-${d.getDate()}`;
    if (!map.has(key)) map.set(key, []);
    map.get(key)!.push(r);
  }
  return Array.from(map.entries()).map(([, items]) => ({
    dateKey: items[0].createdAt,
    label: formatGroupDate(items[0].createdAt),
    items,
  }));
}

export default function PendingReservationsScreen() {
  const insets = useSafeAreaInsets();
  const { token } = useAuth();
  const [reservations, setReservations] = useState<Reservation[]>([]);
  const [loading, setLoading] = useState(true);

  const BASE_URL = getApiBaseUrl();

  useFocusEffect(
    useCallback(() => {
      let cancelled = false;
      setLoading(true);
      (async () => {
        try {
          const res = await fetch(`${BASE_URL}/expert/reservations?status=PENDING&limit=100`, {
            headers: { Authorization: `Bearer ${token}` },
          });
          if (res.ok && !cancelled) {
            const data = await res.json() as { reservations: Reservation[] };
            setReservations(data.reservations);
          }
        } catch {
          // ignore
        } finally {
          if (!cancelled) setLoading(false);
        }
      })();
      return () => { cancelled = true; };
    }, [token])
  );

  const groups = groupByDate(reservations);

  return (
    <View style={[styles.container, { paddingTop: insets.top }]}>
      <View style={styles.header}>
        <Pressable
          onPress={() => (router.canGoBack() ? router.back() : router.replace("/(tabs)"))}
          hitSlop={12}
          style={styles.backBtn}
        >
          <Image
            source={require("../assets/images/expert-icon-chevron-left.png")}
            style={[styles.backIcon, { tintColor: "#222" }]}
            resizeMode="contain"
          />
        </Pressable>
        <Text style={styles.headerTitle}>예약 확정 대기</Text>
        <View style={styles.backBtn} />
      </View>

      {loading ? (
        <View style={styles.center}>
          <ActivityIndicator color={PRIMARY} />
        </View>
      ) : (
        <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.scroll}>
          <Text style={styles.mainTitle}>
            <Text style={{ color: PRIMARY }}>{reservations.length}건</Text>의 예약을 확정해주세요
          </Text>

          {reservations.length === 0 ? (
            <View style={styles.empty}>
              <Text style={styles.emptyText}>대기 중인 예약이 없습니다.</Text>
            </View>
          ) : (
            groups.map((group) => (
              <View key={group.dateKey}>
                <Text style={styles.dateLabel}>{group.label}</Text>
                {group.items.map((r) => (
                  <Pressable
                    key={r.id}
                    style={styles.card}
                    onPress={() => router.push(`/reservation/${r.id}` as never)}
                  >
                    <View style={styles.cardTop}>
                      <View style={styles.avatarRow}>
                        <View style={styles.avatarWrap}>
                          <Image
                            source={require("../assets/images/icon-profile-placeholder.png")}
                            style={styles.avatar}
                            resizeMode="cover"
                          />
                        </View>
                        <Text style={styles.customerName}>{r.customerName}</Text>
                      </View>
                      <Image
                        source={require("../assets/images/expert-icon-chevron-right.png")}
                        style={[styles.chevron, { tintColor: "#BDBDBD" }]}
                        resizeMode="contain"
                      />
                    </View>

                    <View style={styles.cardDivider} />

                    <View style={styles.infoRow}>
                      <Text style={styles.infoLabel}>희망 예약일</Text>
                      <Text style={styles.infoValue}>{formatScheduledAt(r.scheduledAt)}</Text>
                    </View>
                    <View style={styles.serviceSection}>
                      <Text style={styles.infoLabel}>요청 서비스</Text>
                      <View style={styles.serviceTagsRow}>
                        {r.serviceTitle.split(", ").filter(Boolean).map((s, i) => (
                          <View key={i} style={styles.serviceTag}>
                            <Text style={styles.serviceTagText}>{s}</Text>
                          </View>
                        ))}
                      </View>
                    </View>
                    <View style={[styles.infoRow, { marginTop: 4 }]}>
                      <Text style={styles.totalLabel}>합계</Text>
                      <Text style={styles.infoPrice}>{formatPrice(r.totalPrice)}</Text>
                    </View>
                  </Pressable>
                ))}
              </View>
            ))
          )}
        </ScrollView>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: "#fff" },

  header: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: hs(16),
    paddingVertical: vs(14),
    borderBottomWidth: 0,
  },
  backBtn: { width: hs(32) },
  backIcon: { width: hs(10), height: vs(18) },
  headerTitle: { fontSize: ms(16), fontWeight: "600", color: "#111" },

  scroll: { paddingHorizontal: hs(20), paddingBottom: vs(40) },
  center: { flex: 1, alignItems: "center", justifyContent: "center" },

  mainTitle: {
    fontSize: ms(22),
    fontWeight: "700",
    color: "#111",
    marginTop: vs(8),
    marginBottom: vs(20),
  },

  dateLabel: {
    fontSize: ms(14),
    fontWeight: "600",
    color: PRIMARY,
    marginBottom: vs(10),
    marginTop: vs(8),
  },

  card: {
    borderWidth: 1,
    borderColor: "#E5E5E5",
    borderRadius: hs(12),
    padding: hs(16),
    marginBottom: vs(12),
    backgroundColor: "#fff",
  },
  cardTop: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: vs(12),
  },
  avatarRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: hs(10),
  },
  avatarWrap: {
    width: hs(40),
    height: hs(40),
    borderRadius: hs(20),
    overflow: "hidden",
    backgroundColor: "#F0F0F0",
  },
  avatar: { width: hs(40), height: hs(40) },
  customerName: { fontSize: ms(16), fontWeight: "600", color: "#111" },
  chevron: { width: hs(7), height: vs(13) },

  cardDivider: { height: 1, backgroundColor: "#F0F0F0", marginBottom: vs(12) },

  infoRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: vs(6),
  },
  infoLabel: { fontSize: ms(13), color: "#666" },
  infoValue: { fontSize: ms(13), color: "#333" },
  infoPrice: { fontSize: ms(13), fontWeight: "700", color: "#111" },
  totalLabel: { fontSize: ms(13), fontWeight: "600", color: "#555" },

  serviceSection: { marginBottom: vs(8) },
  serviceTagsRow: { flexDirection: "row", flexWrap: "wrap", gap: hs(6), marginTop: vs(6) },
  serviceTag: {
    backgroundColor: "#F3F4F6",
    borderRadius: hs(6),
    paddingHorizontal: hs(10),
    paddingVertical: vs(4),
  },
  serviceTagText: { fontSize: ms(12), fontWeight: "500", color: "#333" },

  empty: { paddingTop: vs(60), alignItems: "center" },
  emptyText: { fontSize: ms(15), color: "#999" },
});
