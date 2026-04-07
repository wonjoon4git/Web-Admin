import React, { useCallback, useEffect, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  Image,
  Platform,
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
import { useAuth } from "@/contexts/AuthContext";

const PRIMARY = "#2DB25E";

interface Address {
  id: number;
  label: string;
  address: string;
  detailAddress: string | null;
  isPrimary: boolean;
}

export function AddressesPanel() {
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
      setAddresses((prev) => prev.map((a) => ({ ...a, isPrimary: a.id === addr.id })));
    } catch {
      if (Platform.OS === "web") alert("기본 주소 설정에 실패했습니다.");
      else Alert.alert("오류", "기본 주소 설정에 실패했습니다.");
    } finally { setSettingPrimary(null); }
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
        if (Platform.OS === "web") alert("삭제에 실패했습니다.");
        else Alert.alert("오류", "삭제에 실패했습니다.");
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
    <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={s.scroll}>
      {/* Add address button */}
      <Pressable style={s.addBtn} onPress={() => router.push("/my/address-search")}>
        <Feather name="plus" size={16} color={PRIMARY} />
        <Text style={s.addBtnTxt}>새 주소 추가</Text>
      </Pressable>

      {loading ? (
        <ActivityIndicator color={PRIMARY} style={{ marginTop: 30 }} />
      ) : addresses.length === 0 ? (
        <View style={s.empty}>
          <PngIcon name="map-pin" size={36} color="#DDD" />
          <Text style={s.emptyTxt}>등록된 주소가 없습니다</Text>
          <Text style={s.emptySubtxt}>주소를 추가하면 홈 화면에 표시됩니다</Text>
        </View>
      ) : (
        <View style={s.addrList}>
          {addresses.map((addr) => (
            <View key={addr.id} style={[s.addrCard, addr.isPrimary && s.addrCardPrimary]}>
              <View style={s.addrCardTop}>
                <View style={s.addrPin}>
                  <PngIcon name="map-pin" size={16} color={addr.isPrimary ? PRIMARY : "#AAA"} />
                </View>
                <View style={s.addrInfo}>
                  <View style={s.addrLabelRow}>
                    <Text style={[s.addrLabel, addr.isPrimary && s.addrLabelPrimary]}>
                      {addr.label}
                    </Text>
                    {addr.isPrimary && (
                      <View style={s.primaryBadge}>
                        <Text style={s.primaryBadgeTxt}>기본</Text>
                      </View>
                    )}
                  </View>
                  <Text style={s.addrText}>{addr.address}</Text>
                  {addr.detailAddress ? (
                    <Text style={s.addrDetailText}>{addr.detailAddress}</Text>
                  ) : null}
                </View>
                <View style={s.cardActions}>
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
                    style={s.actionBtn}
                  >
                    <Image
                      source={require("../../assets/images/icon-edit.png")}
                      style={{ width: 15, height: 15 }}
                      resizeMode="contain"
                    />
                  </Pressable>
                  <Pressable onPress={() => handleDelete(addr)} hitSlop={8} style={s.actionBtn}>
                    <PngIcon name="x" size={16} color="#AAA" />
                  </Pressable>
                </View>
              </View>

              {!addr.isPrimary && (
                <Pressable
                  style={s.setPrimaryBtn}
                  onPress={() => handleSetPrimary(addr)}
                  disabled={settingPrimary === addr.id}
                >
                  {settingPrimary === addr.id ? (
                    <ActivityIndicator size="small" color={PRIMARY} />
                  ) : (
                    <Text style={s.setPrimaryTxt}>기본 주소로 설정</Text>
                  )}
                </Pressable>
              )}
            </View>
          ))}
        </View>
      )}
      <View style={{ height: 24 }} />
    </ScrollView>
  );
}

const s = StyleSheet.create({
  scroll: { padding: 16, gap: 0 },

  addBtn: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    borderWidth: 1.5,
    borderColor: PRIMARY,
    borderStyle: "dashed",
    borderRadius: 12,
    paddingVertical: 12,
    marginBottom: 16,
  },
  addBtnTxt: { fontSize: 14, fontWeight: "600", color: PRIMARY },

  empty: { alignItems: "center", paddingVertical: 48, gap: 10 },
  emptyTxt: { fontSize: 15, color: "#BBB" },
  emptySubtxt: { fontSize: 13, color: "#CCC", textAlign: "center" },

  addrList: { gap: 10 },
  addrCard: {
    borderWidth: 1,
    borderColor: "#E8E9EC",
    borderRadius: 12,
    backgroundColor: "#fff",
    overflow: "hidden",
  },
  addrCardPrimary: { borderColor: PRIMARY },
  addrCardTop: { flexDirection: "row", alignItems: "flex-start", padding: 14, gap: 10 },
  addrPin: { marginTop: 2 },
  addrInfo: { flex: 1 },
  addrLabelRow: { flexDirection: "row", alignItems: "center", gap: 6, marginBottom: 4 },
  addrLabel: { fontSize: 14, fontWeight: "600", color: "#333" },
  addrLabelPrimary: { color: PRIMARY },
  primaryBadge: {
    backgroundColor: PRIMARY + "18",
    borderRadius: 6,
    paddingHorizontal: 6,
    paddingVertical: 2,
  },
  primaryBadgeTxt: { fontSize: 11, fontWeight: "600", color: PRIMARY },
  addrText: { fontSize: 13, color: "#555" },
  addrDetailText: { fontSize: 12, color: "#888", marginTop: 2 },
  cardActions: { flexDirection: "row", gap: 4 },
  actionBtn: { padding: 4 },

  setPrimaryBtn: {
    borderTopWidth: 1,
    borderTopColor: "#F0F1F3",
    paddingVertical: 10,
    alignItems: "center",
  },
  setPrimaryTxt: { fontSize: 13, color: "#555", fontWeight: "500" },
});
