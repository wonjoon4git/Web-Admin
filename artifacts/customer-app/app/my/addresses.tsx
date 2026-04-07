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
import { ms, hs, vs } from "@/lib/scale";
import { router } from "expo-router";
import { PngIcon } from "@/components/PngIcon";
import { AppHeader } from "@/components/AppHeader";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { apiFetch } from "@/lib/api";
import { useAuth } from "@/contexts/AuthContext";
import { Feather } from "@expo/vector-icons";
import { useResponsive, DESKTOP_NAV_HEIGHT } from "@/lib/responsive";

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
  const { isDesktop } = useResponsive();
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

  const addressListContent = (
    <>
      <Pressable
        style={styles.searchBar}
        onPress={() => router.push("/my/address-search")}
      >
        <PngIcon name="search-gray" size={16} color="#AAA" />
        <Text style={styles.searchPlaceholder}>지번, 도로명, 건물명으로 검색</Text>
      </Pressable>

      <Pressable style={styles.gpsBtn} onPress={() => {}}>
        <Image source={require("../../assets/images/icon-location-target.png")} style={{ width: 16, height: 16 }} resizeMode="contain" />
        <Text style={styles.gpsBtnTxt}>현재 위치로 찾기</Text>
      </Pressable>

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
          {addresses.map((addr) => (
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
                    <Image source={require("../../assets/images/icon-edit.png")} style={{ width: 16, height: 16 }} resizeMode="contain" />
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
                    <Text style={styles.setPrimaryTxt}>기본 주소로 설정</Text>
                  )}
                </Pressable>
              )}
            </View>
          ))}
        </View>
      )}
    </>
  );

  if (isDesktop) {
    return (
      <View style={[styles.root, { paddingTop: DESKTOP_NAV_HEIGHT }, styles.deskBg]}>
        <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.deskScrollContent}>
          <View style={styles.deskPageHeader}>
            <View style={styles.deskPageIconWrap}>
              <Feather name="map-pin" size={24} color={PRIMARY} />
            </View>
            <View style={styles.deskPageHeaderText}>
              <Text style={styles.deskPageTitle}>주소 관리</Text>
              <Text style={styles.deskPageSub}>배송 및 방문 수선에 사용할 주소를 관리하세요</Text>
            </View>
          </View>
          <View style={styles.deskCard}>
            <View style={styles.content}>
              {addressListContent}
              <View style={{ height: 24 }} />
              <Pressable style={styles.completeBtn} onPress={() => router.replace("/(tabs)")}>
                <Text style={styles.completeBtnTxt}>완료</Text>
              </Pressable>
            </View>
          </View>
        </ScrollView>
      </View>
    );
  }

  return (
    <View style={[styles.root, { paddingTop: insets.top }]}>
      <AppHeader title="주소 관리" onBack={() => router.back()} />
      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.content}>
        {addressListContent}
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
  deskBg: { backgroundColor: "#F0F2F5" },
  deskScrollContent: { alignItems: "center", paddingVertical: 32, paddingHorizontal: 24, flexGrow: 1 },

  deskPageHeader: {
    width: "100%",
    maxWidth: 720,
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
  deskPageTitle: { fontSize: 20, fontWeight: "700" as const, color: "#1A1A1A" },
  deskPageSub: { fontSize: 13, color: "#888" },

  deskCard: {
    width: "100%",
    maxWidth: 720,
    backgroundColor: "#fff",
    borderRadius: 16,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.06,
    shadowRadius: 8,
    elevation: 2,
    overflow: "hidden",
  },
  content: { padding: hs(20) },

  searchBar: {
    flexDirection: "row",
    alignItems: "center",
    gap: hs(10),
    backgroundColor: "#F5F6F8",
    borderRadius: hs(10),
    paddingHorizontal: hs(14),
    paddingVertical: vs(13),
    marginBottom: vs(10),
  },
  searchPlaceholder: { fontSize: ms(14), color: "#AAA" },

  gpsBtn: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: hs(8),
    borderWidth: 1,
    borderColor: "#D0D2D6",
    borderRadius: hs(10),
    paddingVertical: vs(13),
    marginBottom: vs(24),
  },
  gpsBtnTxt: { fontSize: ms(14), color: "#1A1A1A" },

  addrList: { gap: vs(10) },

  addrCard: {
    borderRadius: hs(12),
    borderWidth: 1,
    borderColor: "#EBEBEB",
    padding: hs(16),
    backgroundColor: "#FAFAFA",
  },
  addrCardPrimary: {
    borderColor: PRIMARY,
    backgroundColor: "#F2FBF6",
  },
  addrCardTop: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: hs(12),
  },
  addrPin: { width: hs(24), alignItems: "center", paddingTop: 1 },
  addrInfo: { flex: 1, gap: vs(4) },
  addrLabelRow: { flexDirection: "row", alignItems: "center", gap: hs(8) },
  addrLabel: { fontSize: ms(15), fontWeight: "600", color: "#555" },
  addrLabelPrimary: { color: "#1A1A1A" },
  addrText: { fontSize: ms(13), color: "#888", lineHeight: ms(19) },
  addrDetailText: { fontSize: ms(12), color: "#AAA", lineHeight: ms(18) },
  cardActions: { flexDirection: "row", alignItems: "center", gap: hs(4) },
  actionBtn: { padding: hs(4) },

  primaryBadge: {
    backgroundColor: PRIMARY,
    borderRadius: hs(4),
    paddingHorizontal: hs(6),
    paddingVertical: vs(2),
  },
  primaryBadgeTxt: { fontSize: ms(11), fontWeight: "700", color: "#fff" },

  setPrimaryBtn: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: hs(6),
    marginTop: vs(12),
    paddingTop: vs(12),
    borderTopWidth: 1,
    borderTopColor: "#EBEBEB",
  },
  setPrimaryTxt: { fontSize: ms(13), color: PRIMARY, fontWeight: "600" },

  empty: { alignItems: "center", paddingVertical: vs(48), gap: vs(8) },
  emptyTxt: { fontSize: ms(15), color: "#BBB", fontWeight: "600" },
  emptySubtxt: { fontSize: ms(13), color: "#CCC" },

  footer: {
    paddingHorizontal: hs(20),
    paddingTop: vs(12),
    backgroundColor: "#fff",
    borderTopWidth: 1,
    borderTopColor: "#F0F1F3",
  },
  completeBtn: {
    backgroundColor: PRIMARY,
    borderRadius: hs(14),
    paddingVertical: vs(16),
    alignItems: "center",
  },
  completeBtnTxt: { fontSize: ms(16), fontWeight: "700", color: "#fff" },
});
