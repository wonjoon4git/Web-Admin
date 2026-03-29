import React, { useEffect, useState } from "react";
import {
  View,
  Text,
  Image,
  ScrollView,
  Pressable,
  StyleSheet,
  ActivityIndicator,
  Alert,
} from "react-native";
import { router, useLocalSearchParams } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useAuth } from "@/contexts/AuthContext";

const PRIMARY = "#2DB25E";
const DAYS = ["일", "월", "화", "수", "목", "금", "토"];

interface ServiceItem {
  name: string;
  price: number;
}

interface ReservationDetail {
  id: number;
  customerName: string;
  serviceTitle: string;
  serviceItems: ServiceItem[] | null;
  totalPrice: number | null;
  scheduledAt: string | null;
  status: string;
  customerPhone: string | null;
}

function formatScheduledAt(iso: string | null): string {
  if (!iso) return "날짜 미정";
  const d = new Date(iso);
  const yy = String(d.getFullYear()).slice(2);
  const mm = String(d.getMonth() + 1).padStart(2, "0");
  const dd = String(d.getDate()).padStart(2, "0");
  const day = DAYS[d.getDay()];
  const h = d.getHours();
  const m = String(d.getMinutes()).padStart(2, "0");
  const isAm = h < 12;
  const h12 = h % 12 || 12;
  return `${yy}.${mm}.${dd}(${day}) ${isAm ? "오전" : "오후"} ${h12}:${m}`;
}

function formatPrice(price: number | null): string {
  if (price == null) return "금액 미정";
  return price.toLocaleString("ko-KR") + "원";
}

export default function ReservationDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const insets = useSafeAreaInsets();
  const { token } = useAuth();
  const [reservation, setReservation] = useState<ReservationDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [actionLoading, setActionLoading] = useState(false);

  const BASE_URL = `https://${process.env.EXPO_PUBLIC_DOMAIN}/api/app`;

  useEffect(() => {
    if (!id || !token) return;
    (async () => {
      try {
        const res = await fetch(`${BASE_URL}/expert/reservations/${id}`, {
          headers: { Authorization: `Bearer ${token}` },
        });
        if (res.ok) {
          const data = await res.json() as ReservationDetail;
          setReservation(data);
        }
      } catch {
        // ignore
      } finally {
        setLoading(false);
      }
    })();
  }, [id, token]);

  const handleStatus = async (newStatus: "CONFIRMED" | "CANCELLED") => {
    if (!reservation || actionLoading) return;
    setActionLoading(true);
    try {
      const res = await fetch(`${BASE_URL}/expert/reservations/${reservation.id}/status`, {
        method: "PATCH",
        headers: {
          Authorization: `Bearer ${token}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ status: newStatus }),
      });
      if (res.ok) {
        router.canGoBack() ? router.back() : router.replace("/pending-reservations" as never);
      } else {
        Alert.alert("오류", "처리 중 오류가 발생했습니다.");
      }
    } catch {
      Alert.alert("오류", "네트워크 오류가 발생했습니다.");
    } finally {
      setActionLoading(false);
    }
  };

  const isPending = reservation?.status === "PENDING";

  return (
    <View style={[styles.container, { paddingTop: insets.top }]}>
      <View style={styles.header}>
        <View style={styles.headerSide} />
        <Text style={styles.headerTitle}>예약 내역</Text>
        <Pressable
          onPress={() => router.canGoBack() ? router.back() : router.replace("/pending-reservations" as never)}
          hitSlop={12}
          style={styles.headerSide}
        >
          <Image
            source={require("../../assets/images/icon-x.png")}
            style={styles.closeIcon}
            tintColor="#222"
            resizeMode="contain"
          />
        </Pressable>
      </View>

      {loading ? (
        <View style={styles.center}>
          <ActivityIndicator color={PRIMARY} />
        </View>
      ) : !reservation ? (
        <View style={styles.center}>
          <Text style={styles.errorText}>예약 정보를 불러올 수 없습니다.</Text>
        </View>
      ) : (
        <>
          <ScrollView
            showsVerticalScrollIndicator={false}
            contentContainerStyle={[
              styles.scroll,
              { paddingBottom: insets.bottom + (isPending ? 100 : 40) },
            ]}
          >
            <Text style={styles.mainTitle}>예약내역을 확인해주세요</Text>

            <View style={styles.section}>
              <View style={styles.sectionHeader}>
                <Image
                  source={require("../../assets/images/expert-icon-calendar.png")}
                  style={styles.sectionIcon}
                  resizeMode="contain"
                />
                <Text style={styles.sectionTitle}>희망 예약일</Text>
              </View>
              <Text style={styles.dateText}>{formatScheduledAt(reservation.scheduledAt)}</Text>
            </View>

            <View style={styles.section}>
              <View style={styles.sectionHeader}>
                <Image
                  source={require("../../assets/images/expert-icon-service.png")}
                  style={styles.sectionIcon}
                  resizeMode="contain"
                />
                <Text style={styles.sectionTitle}>요청 서비스</Text>
              </View>
              {(reservation.serviceItems && reservation.serviceItems.length > 0
                ? reservation.serviceItems
                : reservation.serviceTitle.split(", ").filter(Boolean).map((n) => ({ name: n, price: null as number | null }))
              ).map((item, i) => (
                <View key={i} style={styles.serviceItemRow}>
                  <View style={styles.serviceDot} />
                  <Text style={styles.serviceLabel}>{item.name}</Text>
                  {item.price != null && (
                    <Text style={styles.serviceItemPrice}>{formatPrice(item.price)}</Text>
                  )}
                </View>
              ))}
              <View style={styles.divider} />
              <View style={styles.serviceRow}>
                <Text style={styles.totalLabel}>합계</Text>
                <Text style={styles.totalPrice}>{formatPrice(reservation.totalPrice)}</Text>
              </View>
            </View>

            <View style={styles.section}>
              <View style={styles.sectionHeader}>
                <Image
                  source={require("../../assets/images/expert-icon-person.png")}
                  style={styles.sectionIcon}
                  resizeMode="contain"
                />
                <Text style={styles.sectionTitle}>예약자 정보</Text>
              </View>
              <View style={styles.infoRow}>
                <Text style={styles.infoLabel}>예약자</Text>
                <Text style={styles.infoValue}>{reservation.customerName}</Text>
              </View>
              <View style={styles.infoRow}>
                <Text style={styles.infoLabel}>연락처</Text>
                <Text style={styles.infoValue}>{reservation.customerPhone ?? "정보 없음"}</Text>
              </View>
            </View>
          </ScrollView>

          {isPending && (
            <View style={[styles.bottomBar, { paddingBottom: insets.bottom + 12 }]}>
              <Pressable
                style={styles.rejectBtn}
                onPress={() => handleStatus("CANCELLED")}
                disabled={actionLoading}
              >
                <Text style={styles.rejectText}>거절</Text>
              </Pressable>
              <Pressable
                style={[styles.confirmBtn, actionLoading && { opacity: 0.6 }]}
                onPress={() => handleStatus("CONFIRMED")}
                disabled={actionLoading}
              >
                {actionLoading ? (
                  <ActivityIndicator color="#fff" />
                ) : (
                  <Text style={styles.confirmText}>예약 확정</Text>
                )}
              </Pressable>
            </View>
          )}
        </>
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
    paddingHorizontal: 20,
    paddingVertical: 14,
  },
  headerSide: { width: 28, alignItems: "flex-end" },
  headerTitle: { fontSize: 16, fontWeight: "600", color: "#111" },
  closeIcon: { width: 18, height: 18 },

  center: { flex: 1, alignItems: "center", justifyContent: "center" },
  errorText: { fontSize: 15, color: "#999" },

  scroll: { paddingHorizontal: 20, paddingTop: 4 },
  mainTitle: { fontSize: 22, fontWeight: "700", color: "#111", marginBottom: 24 },

  section: {
    borderWidth: 1,
    borderColor: "#E5E5E5",
    borderRadius: 12,
    padding: 18,
    marginBottom: 12,
  },
  sectionHeader: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    marginBottom: 12,
  },
  sectionIcon: { width: 22, height: 22 },
  sectionTitle: { fontSize: 15, fontWeight: "700", color: "#111" },

  dateText: { fontSize: 14, color: "#555" },

  serviceRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 8,
  },
  serviceItemRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    paddingVertical: 6,
  },
  serviceDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: "#2DB25E",
    flexShrink: 0,
  },
  serviceLabel: { fontSize: 14, color: "#333", flex: 1 },
  serviceItemPrice: { fontSize: 14, fontWeight: "600", color: "#111" },
  divider: { height: 1, backgroundColor: "#F0F0F0", marginVertical: 10 },
  totalLabel: { fontSize: 14, fontWeight: "600", color: "#111" },
  totalPrice: { fontSize: 15, fontWeight: "700", color: "#111" },

  infoRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 8,
  },
  infoLabel: { fontSize: 14, color: "#666" },
  infoValue: { fontSize: 14, color: "#333" },

  bottomBar: {
    position: "absolute",
    bottom: 0,
    left: 0,
    right: 0,
    flexDirection: "row",
    gap: 12,
    paddingHorizontal: 20,
    paddingTop: 12,
    backgroundColor: "#fff",
    borderTopWidth: 1,
    borderTopColor: "#F0F0F0",
  },
  rejectBtn: {
    flex: 1,
    height: 52,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: "#BDBDBD",
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "#fff",
  },
  rejectText: { fontSize: 16, fontWeight: "600", color: "#555" },
  confirmBtn: {
    flex: 2,
    height: 52,
    borderRadius: 10,
    backgroundColor: PRIMARY,
    alignItems: "center",
    justifyContent: "center",
  },
  confirmText: { fontSize: 16, fontWeight: "700", color: "#fff" },
});
