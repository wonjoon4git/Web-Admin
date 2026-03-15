import React, { useState, useEffect, useCallback } from "react";
import {
  View,
  Text,
  ScrollView,
  StyleSheet,
  Pressable,
  TextInput,
  Alert,
} from "react-native";
import { router } from "expo-router";
import { Feather } from "@expo/vector-icons";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import AsyncStorage from "@react-native-async-storage/async-storage";
import Colors from "@/constants/colors";

const C = Colors.light;
const ADDRESSES_KEY = "customer_addresses";

interface Address {
  id: string;
  label: string;
  address: string;
}

export default function AddressManagementScreen() {
  const insets = useSafeAreaInsets();
  const [addresses, setAddresses] = useState<Address[]>([]);
  const [showForm, setShowForm] = useState(false);
  const [label, setLabel] = useState("");
  const [address, setAddress] = useState("");

  const loadAddresses = useCallback(async () => {
    try {
      const stored = await AsyncStorage.getItem(ADDRESSES_KEY);
      if (stored) setAddresses(JSON.parse(stored));
    } catch {}
  }, []);

  useEffect(() => {
    loadAddresses();
  }, [loadAddresses]);

  const saveAddresses = async (list: Address[]) => {
    setAddresses(list);
    await AsyncStorage.setItem(ADDRESSES_KEY, JSON.stringify(list));
  };

  const handleAdd = () => {
    if (!label.trim() || !address.trim()) {
      Alert.alert("알림", "주소 이름과 주소를 입력해주세요.");
      return;
    }
    const newAddr: Address = { id: Date.now().toString(), label: label.trim(), address: address.trim() };
    saveAddresses([...addresses, newAddr]);
    setLabel("");
    setAddress("");
    setShowForm(false);
  };

  const handleDelete = (id: string) => {
    Alert.alert("삭제", "이 주소를 삭제하시겠습니까?", [
      { text: "취소", style: "cancel" },
      { text: "삭제", style: "destructive", onPress: () => saveAddresses(addresses.filter((a) => a.id !== id)) },
    ]);
  };

  return (
    <View style={[styles.container, { paddingTop: insets.top }]}>
      <View style={styles.header}>
        <Pressable onPress={() => router.back()} style={styles.backBtn}>
          <Feather name="arrow-left" size={22} color={C.text} />
        </Pressable>
        <Text style={styles.headerTitle}>주소 관리</Text>
        <Pressable onPress={() => setShowForm(!showForm)}>
          <Feather name={showForm ? "x" : "plus"} size={22} color={C.primary} />
        </Pressable>
      </View>

      <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        {showForm && (
          <View style={styles.formCard}>
            <TextInput style={styles.input} placeholder="주소 이름 (예: 집, 회사)" placeholderTextColor={C.textTertiary} value={label} onChangeText={setLabel} />
            <TextInput style={styles.input} placeholder="주소를 입력하세요" placeholderTextColor={C.textTertiary} value={address} onChangeText={setAddress} />
            <Pressable style={styles.addBtn} onPress={handleAdd}>
              <Text style={styles.addBtnText}>추가</Text>
            </Pressable>
          </View>
        )}

        {addresses.length === 0 ? (
          <View style={styles.emptyContainer}>
            <Feather name="map-pin" size={48} color={C.textTertiary} />
            <Text style={styles.emptyTitle}>등록된 주소가 없습니다</Text>
            <Text style={styles.emptySub}>자주 사용하는 주소를 등록해보세요</Text>
          </View>
        ) : (
          addresses.map((addr) => (
            <View key={addr.id} style={styles.card}>
              <View style={{ flex: 1 }}>
                <Text style={styles.addrLabel}>{addr.label}</Text>
                <Text style={styles.addrText}>{addr.address}</Text>
              </View>
              <Pressable onPress={() => handleDelete(addr.id)} style={styles.deleteBtn}>
                <Feather name="trash-2" size={16} color={C.danger} />
              </Pressable>
            </View>
          ))
        )}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: C.background },
  header: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 16,
    paddingVertical: 12,
    backgroundColor: C.surface,
    borderBottomWidth: 1,
    borderBottomColor: C.border,
    gap: 12,
  },
  backBtn: { padding: 4 },
  headerTitle: { flex: 1, fontSize: 18, fontWeight: "700", color: C.text },
  content: { padding: 20 },
  formCard: {
    backgroundColor: C.surface,
    borderRadius: 12,
    padding: 16,
    marginBottom: 16,
    borderWidth: 1,
    borderColor: C.border,
    gap: 10,
  },
  input: {
    height: 44,
    borderWidth: 1,
    borderColor: C.border,
    borderRadius: 8,
    paddingHorizontal: 14,
    fontSize: 14,
    color: C.text,
    backgroundColor: C.background,
  },
  addBtn: {
    backgroundColor: C.primary,
    height: 44,
    borderRadius: 8,
    alignItems: "center",
    justifyContent: "center",
  },
  addBtnText: { color: "#fff", fontWeight: "600" },
  card: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: C.surface,
    borderRadius: 12,
    padding: 14,
    marginBottom: 10,
    borderWidth: 1,
    borderColor: C.border,
  },
  addrLabel: { fontSize: 15, fontWeight: "600", color: C.text },
  addrText: { fontSize: 13, color: C.textSecondary, marginTop: 4 },
  deleteBtn: { padding: 8 },
  emptyContainer: { alignItems: "center", justifyContent: "center", padding: 60, gap: 12 },
  emptyTitle: { fontSize: 16, fontWeight: "600", color: C.textSecondary },
  emptySub: { fontSize: 14, color: C.textTertiary },
});
