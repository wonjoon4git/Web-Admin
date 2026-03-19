import React, { useCallback, useEffect, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { router } from "expo-router";
import { Feather } from "@expo/vector-icons";
import { PngIcon } from "@/components/PngIcon";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { apiFetch } from "@/lib/api";
import { useAuth } from "@/contexts/AuthContext";

const PRIMARY = "#2DB25E";

interface Address {
  id: number;
  label: string;
  address: string;
  detailAddress: string | null;
  isPrimary: boolean;
}

export default function AddressManagementScreen() {
  const insets = useSafeAreaInsets();
  const { token } = useAuth();
  const [addresses, setAddresses] = useState<Address[]>([]);
  const [loading, setLoading] = useState(true);
  const [settingPrimary, setSettingPrimary] = useState<number | null>(null);

  const fetchAddresses = useCallback(async () => {
    if (!token) { setLoading(false); return; }
    try {
      const data = await apiFetch<{ addresses: Address[] }>("/my/addresses");
      setAddresses(data.addresses || []);
    } catch { setAddresses([]); } finally { setLoading(false); }
  }, [token]);

  useEffect(() => { fetchAddresses(); }, [fetchAddresses]);

  const handleSetPrimary = async (addr: Address) => {
    if (addr.isPrimary) return;
    setSettingPrimary(addr.id);
    try {
      await apiFetch(`/my/addresses/${addr.id}/primary`, { method: "PATCH" });
      setAddresses((prev) =>
        prev.map((a) => ({ ...a, isPrimary: a.id === addr.id }))
      );
    } catch {
      if (Platform.OS === "web") {
        alert("기본 주소 설정에 실패했습니다.");
      } else {
        Alert.alert("오류", "기본 주소 설정에 실패했습니다.");
      }
    } finally {
      setSettingPrimary(null);
    }
  };

  const handleDelete = (addr: Address) => {
    const doDelete = async () => {
      try {
        await apiFetch(`/my/addresses/${addr.id}`, { method: "DELETE" });
        setAddresses((prev) => {
          const remaining = prev.filter((a) => a.id !== addr.id);
          if (addr.isPrimary && remaining.length > 0) {
            apiFetch(`/my/addresses/${remaining[0].id}/primary`, { method: "PATCH" }).catch(() => {});
            return remaining.map((a, i) => ({ ...a, isPrimary: i === 0 }));
          }
          return remaining;
        });
      } catch {
        if (Platform.OS === "web") {
          alert("삭제에 실패했습니다.");
        } else {
          Alert.alert("오류", "삭제에 실패했습니다.");
        }
      }
    };

    if (Platform.OS === "web") {
      if (window.confirm(`"${addr.label}" 주소를 삭제하시겠습니까?`)) doDelete();
    } else {
      Alert.alert("삭제", `"${addr.label}" 주소를 삭제하시겠습니까?`, [
        { text: "취소", style: "cancel" },
        { text: "삭제", style: "destructive", onPress: doDelete },
      ]);
    }
  };

  return (
    <View style={[styles.root, { paddingTop: insets.top }]}>
      <View style={styles.header}>
        <Pressable onPress={() => router.back()} hitSlop={8}>
          <PngIcon name="chevron-left" size={22} color="#1A1A1A" />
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
          <PngIcon name="search-gray" size={16} color="#AAA" />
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
            <PngIcon name="map-pin" size={40} color="#DDD" />
            <Text style={styles.emptyTxt}>등록된 주소가 없습니다</Text>
            <Text style={styles.emptySubtxt}>주소를 추가하면 홈 화면에 표시됩니다</Text>
          </View>
        ) : (
          <View style={styles.addrList}>
            {addresses.map((addr, idx) => (
              <View key={addr.id} style={[styles.addrCard, addr.isPrimary && styles.addrCardPrimary]}>
                <View style={styles.addrCardTop}>
                  <View style={styles.addrPin}>
                    <PngIcon name="map-pin" size={18} color={addr.isPrimary ? PRIMARY : "#AAA"} />
                  </View>
                  <View style={styles.addrInfo}>
                    <View style={styles.addrLabelRow}>
                      <Text style={[styles.addrLabel, addr.isPrimary && styles.addrLabelPrimary]}>
                        {addr.label}
                      </Text>
                      {addr.isPrimary && (
                        <View style={styles.primaryBadge}>
                          <Text style={styles.primaryBadgeTxt}>기본</Text>
                        </View>
                      )}
                    </View>
                    <Text style={styles.addrText}>{addr.address}</Text>
                    {addr.detailAddress ? (
                      <Text style={styles.addrDetailText}>{addr.detailAddress}</Text>
                    ) : null}
                  </View>
                  <View style={styles.cardActions}>
                    <Pressable
                      onPress={() =>
                        router.push({
                          pathname: "/my/address-register",
                          params: {
                            id: addr.id.toString(),
                            address: addr.address,
                            currentLabel: addr.label,
                            currentDetailAddress: addr.detailAddress ?? "",
                          },
                        })
                      }
                      hitSlop={8}
                      style={styles.actionBtn}
                    >
                      <Feather name="edit-2" size={16} color="#888" />
                    </Pressable>
                    <Pressable onPress={() => handleDelete(addr)} hitSlop={8} style={styles.actionBtn}>
                      <PngIcon name="x" size={18} color="#AAA" />
                    </Pressable>
                  </View>
                </View>

                {!addr.isPrimary && (
                  <Pressable
                    style={styles.setPrimaryBtn}
                    onPress={() => handleSetPrimary(addr)}
                    disabled={settingPrimary === addr.id}
                  >
                    {settingPrimary === addr.id ? (
                      <ActivityIndicator size="small" color={PRIMARY} />
                    ) : (
                      <>
                        <Feather name="check-circle" size={14} color={PRIMARY} />
                        <Text style={styles.setPrimaryTxt}>기본 주소로 설정</Text>
                      </>
                    )}
                  </Pressable>
                )}
              </View>
            ))}
          </View>
        )}

        <View style={{ height: 40 }} />
      </ScrollView>

      <View style={[styles.footer, { paddingBottom: insets.bottom + 16 }]}>
        <Pressable style={styles.completeBtn} onPress={() => router.replace("/(tabs)")}>
          <Text style={styles.completeBtnTxt}>완료</Text>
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
    marginBottom: 24,
  },
  gpsBtnTxt: { fontSize: 14, color: "#1A1A1A" },

  addrList: { gap: 10 },

  addrCard: {
    borderRadius: 12,
    borderWidth: 1,
    borderColor: "#EBEBEB",
    padding: 16,
    backgroundColor: "#FAFAFA",
  },
  addrCardPrimary: {
    borderColor: PRIMARY,
    backgroundColor: "#F2FBF6",
  },
  addrCardTop: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 12,
  },
  addrPin: { width: 24, alignItems: "center", paddingTop: 1 },
  addrInfo: { flex: 1, gap: 4 },
  addrLabelRow: { flexDirection: "row", alignItems: "center", gap: 8 },
  addrLabel: { fontSize: 15, fontWeight: "600", color: "#555" },
  addrLabelPrimary: { color: "#1A1A1A" },
  addrText: { fontSize: 13, color: "#888", lineHeight: 19 },
  addrDetailText: { fontSize: 12, color: "#AAA", lineHeight: 18 },
  cardActions: { flexDirection: "row", alignItems: "center", gap: 4 },
  actionBtn: { padding: 4 },

  primaryBadge: {
    backgroundColor: PRIMARY,
    borderRadius: 4,
    paddingHorizontal: 6,
    paddingVertical: 2,
  },
  primaryBadgeTxt: { fontSize: 11, fontWeight: "700", color: "#fff" },

  setPrimaryBtn: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
    marginTop: 12,
    paddingTop: 12,
    borderTopWidth: 1,
    borderTopColor: "#EBEBEB",
  },
  setPrimaryTxt: { fontSize: 13, color: PRIMARY, fontWeight: "600" },

  empty: { alignItems: "center", paddingVertical: 48, gap: 8 },
  emptyTxt: { fontSize: 15, color: "#BBB", fontWeight: "600" },
  emptySubtxt: { fontSize: 13, color: "#CCC" },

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
