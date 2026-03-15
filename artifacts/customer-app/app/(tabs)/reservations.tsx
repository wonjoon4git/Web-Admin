import React, { useEffect, useState, useCallback } from "react";
import {
  View,
  Text,
  ScrollView,
  StyleSheet,
  Pressable,
  RefreshControl,
  ActivityIndicator,
} from "react-native";
import { router } from "expo-router";
import { Feather } from "@expo/vector-icons";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { apiFetch } from "@/lib/api";
import { useAuth } from "@/contexts/AuthContext";
import { RESERVATION_STATUS_LABELS, RESERVATION_STATUS_COLORS } from "@/lib/constants";
import Colors from "@/constants/colors";

const C = Colors.light;

interface Reservation {
  id: number;
  status: string;
  reservationDate: string;
  reservationTime: string;
  totalPrice: number;
  shop?: { id: number; name: string };
  expert?: { id: number; name: string };
  items?: { id: number; serviceTitle: string; price: number }[];
}

export default function ReservationsScreen() {
  const insets = useSafeAreaInsets();
  const { token } = useAuth();
  const [reservations, setReservations] = useState<Reservation[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const fetchReservations = useCallback(async () => {
    if (!token) {
      setReservations([]);
      setLoading(false);
      return;
    }
    try {
      const data = await apiFetch<{ reservations: Reservation[] }>("/reservations");
      setReservations(data.reservations || []);
    } catch {
      setReservations([]);
    } finally {
      setLoading(false);
    }
  }, [token]);

  useEffect(() => {
    fetchReservations();
  }, [fetchReservations]);

  const onRefresh = useCallback(async () => {
    setRefreshing(true);
    await fetchReservations();
    setRefreshing(false);
  }, [fetchReservations]);

  if (!token) {
    return (
      <View style={[styles.container, { paddingTop: insets.top }]}>
        <View style={styles.header}>
          <Text style={styles.headerTitle}>마이수선</Text>
        </View>
        <View style={styles.emptyContainer}>
          <Feather name="calendar" size={48} color={C.textTertiary} />
          <Text style={styles.emptyTitle}>로그인이 필요합니다</Text>
          <Pressable style={styles.loginBtn} onPress={() => router.push("/login")}>
            <Text style={styles.loginBtnText}>로그인</Text>
          </Pressable>
        </View>
      </View>
    );
  }

  return (
    <View style={[styles.container, { paddingTop: insets.top }]}>
      <View style={styles.header}>
        <Text style={styles.headerTitle}>마이수선</Text>
      </View>
      <ScrollView
        showsVerticalScrollIndicator={false}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={C.primary} />}
        contentContainerStyle={styles.listContent}
      >
        {loading ? (
          <ActivityIndicator color={C.primary} style={{ marginTop: 40 }} />
        ) : reservations.length === 0 ? (
          <View style={styles.emptyContainer}>
            <Feather name="calendar" size={48} color={C.textTertiary} />
            <Text style={styles.emptyTitle}>예약 내역이 없습니다</Text>
            <Text style={styles.emptySub}>수선 서비스를 예약해보세요</Text>
          </View>
        ) : (
          reservations.map((r) => {
            const sc = RESERVATION_STATUS_COLORS[r.status] || { bg: "#F3F4F6", text: "#4B5563" };
            return (
              <Pressable
                key={r.id}
                style={styles.card}
                onPress={() => router.push(`/reservation/${r.id}`)}
              >
                <View style={styles.cardTop}>
                  <Text style={styles.shopName}>{r.shop?.name || "수선집"}</Text>
                  <View style={[styles.statusBadge, { backgroundColor: sc.bg }]}>
                    <Text style={[styles.statusText, { color: sc.text }]}>
                      {RESERVATION_STATUS_LABELS[r.status] || r.status}
                    </Text>
                  </View>
                </View>
                <Text style={styles.dateText}>
                  {r.reservationDate} {r.reservationTime}
                </Text>
                {r.items && r.items.length > 0 && (
                  <Text style={styles.itemsText} numberOfLines={1}>
                    {r.items.map((item) => item.serviceTitle).join(", ")}
                  </Text>
                )}
                <Text style={styles.priceText}>
                  {(r.totalPrice || 0).toLocaleString()}원
                </Text>
              </Pressable>
            );
          })
        )}
        <View style={{ height: 40 }} />
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: C.background },
  header: {
    paddingHorizontal: 20,
    paddingVertical: 14,
    backgroundColor: C.surface,
    borderBottomWidth: 1,
    borderBottomColor: C.border,
  },
  headerTitle: { fontSize: 18, fontWeight: "700", color: C.text },
  listContent: { padding: 20 },
  card: {
    backgroundColor: C.surface,
    borderRadius: 12,
    padding: 16,
    marginBottom: 12,
    borderWidth: 1,
    borderColor: C.border,
  },
  cardTop: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", marginBottom: 8 },
  shopName: { fontSize: 16, fontWeight: "600", color: C.text, flex: 1 },
  statusBadge: { paddingHorizontal: 10, paddingVertical: 4, borderRadius: 12 },
  statusText: { fontSize: 12, fontWeight: "600" },
  dateText: { fontSize: 13, color: C.textSecondary, marginBottom: 4 },
  itemsText: { fontSize: 13, color: C.textTertiary, marginBottom: 6 },
  priceText: { fontSize: 15, fontWeight: "700", color: C.primary },
  emptyContainer: { flex: 1, alignItems: "center", justifyContent: "center", padding: 40, gap: 12, minHeight: 400 },
  emptyTitle: { fontSize: 16, fontWeight: "600", color: C.textSecondary },
  emptySub: { fontSize: 14, color: C.textTertiary },
  loginBtn: { backgroundColor: C.primary, paddingHorizontal: 32, paddingVertical: 12, borderRadius: 8, marginTop: 8 },
  loginBtnText: { color: "#fff", fontWeight: "600", fontSize: 15 },
});
