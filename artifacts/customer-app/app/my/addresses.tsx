import React, { useCallback, useEffect, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { router } from "expo-router";
import { Feather } from "@expo/vector-icons";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { apiFetch } from "@/lib/api";
import { useAuth } from "@/contexts/AuthContext";

const PRIMARY = "#2DB25E";

interface Address {
  id: number;
  label: string;
  address: string;
}

export default function AddressManagementScreen() {
  const insets = useSafeAreaInsets();
  const { token } = useAuth();
  const [addresses, setAddresses] = useState<Address[]>([]);
  const [loading, setLoading] = useState(true);

  const fetchAddresses = useCallback(async () => {
    if (!token) { setLoading(false); return; }
    try {
      const data = await apiFetch<{ addresses: Address[] }>("/my/addresses");
      setAddresses(data.addresses || []);
    } catch { setAddresses([]); } finally { setLoading(false); }
  }, [token]);

  useEffect(() => { fetchAddresses(); }, [fetchAddresses]);

  const handleDelete = (addr: Address) => {
    Alert.alert("삭제", `"${addr.label}" 주소를 삭제하시겠습니까?`, [
      { text: "취소", style: "cancel" },
      {
        text: "삭제",
        style: "destructive",
        onPress: async () => {
          try {
            await apiFetch(`/my/addresses/${addr.id}`, { method: "DELETE" });
            setAddresses((prev) => prev.filter((a) => a.id !== addr.id));
          } catch {
            Alert.alert("오류", "삭제에 실패했습니다.");
          }
        },
      },
    ]);
  };

  const handleComplete = () => router.back();

  return (
    <View style={[styles.root, { paddingTop: insets.top }]}>
      <View style={styles.header}>
        <Pressable onPress={() => router.back()} hitSlop={8}>
          <Feather name="chevron-left" size={22} color="#1A1A1A" />
        </Pressable>
        <Text style={styles.headerTitle}>주소 관리</Text>
        <View style={{ width: 22 }} />
      </View>

      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.content}>
        {/* SEARCH BAR */}
        <Pressable
          style={styles.searchBar}
          onPress={() => router.push("/my/address-search")}
        >
          <Feather name="search" size={16} color="#AAA" />
          <Text style={styles.searchPlaceholder}>지번, 도로명, 건물명으로 검색</Text>
        </Pressable>

        {/* GPS BUTTON */}
        <Pressable style={styles.gpsBtn} onPress={() => {}}>
          <Feather name="crosshair" size={16} color="#1A1A1A" />
          <Text style={styles.gpsBtnTxt}>현재 위치로 찾기</Text>
        </Pressable>

        {/* ADDRESSES LIST */}
        {loading ? (
          <ActivityIndicator color={PRIMARY} style={{ marginTop: 30 }} />
        ) : addresses.length === 0 ? (
          <View style={styles.empty}>
            <Feather name="map-pin" size={40} color="#DDD" />
            <Text style={styles.emptyTxt}>등록된 주소가 없습니다</Text>
          </View>
        ) : (
          addresses.map((addr, idx) => (
            <View key={addr.id} style={[styles.addrRow, idx < addresses.length - 1 && styles.addrRowDivider]}>
              <View style={styles.addrPin}>
                <Feather name="map-pin" size={18} color={PRIMARY} />
              </View>
              <View style={styles.addrInfo}>
                <Text style={styles.addrLabel}>{addr.label}</Text>
                <Text style={styles.addrText}>{addr.address}</Text>
              </View>
              <Pressable onPress={() => handleDelete(addr)} hitSlop={8}>
                <Feather name="x" size={18} color="#AAA" />
              </Pressable>
            </View>
          ))
        )}

        <View style={{ height: 40 }} />
      </ScrollView>

      <View style={[styles.footer, { paddingBottom: insets.bottom + 16 }]}>
        <Pressable style={styles.completeBtn} onPress={handleComplete}>
          <Text style={styles.completeBtnTxt}>수정 완료</Text>
        </Pressable>
      </View>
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
  content: { padding: 20 },

  searchBar: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    backgroundColor: "#F5F6F8",
    borderRadius: 10,
    paddingHorizontal: 14,
    paddingVertical: 13,
    marginBottom: 10,
  },
  searchPlaceholder: { fontSize: 14, color: "#AAA" },

  gpsBtn: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    borderWidth: 1,
    borderColor: "#D0D2D6",
    borderRadius: 10,
    paddingVertical: 13,
    marginBottom: 20,
  },
  gpsBtnTxt: { fontSize: 14, color: "#1A1A1A" },

  addrRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 14,
    paddingVertical: 16,
  },
  addrRowDivider: { borderBottomWidth: 1, borderBottomColor: "#F0F1F3" },
  addrPin: { width: 28, alignItems: "center" },
  addrInfo: { flex: 1, gap: 3 },
  addrLabel: { fontSize: 15, fontWeight: "600", color: "#1A1A1A" },
  addrText: { fontSize: 13, color: "#888" },

  empty: { alignItems: "center", paddingVertical: 48, gap: 10 },
  emptyTxt: { fontSize: 15, color: "#BBB" },

  footer: {
    paddingHorizontal: 20,
    paddingTop: 12,
    backgroundColor: "#fff",
    borderTopWidth: 1,
    borderTopColor: "#F0F1F3",
  },
  completeBtn: {
    backgroundColor: PRIMARY,
    borderRadius: 14,
    paddingVertical: 16,
    alignItems: "center",
  },
  completeBtnTxt: { fontSize: 16, fontWeight: "700", color: "#fff" },
});
