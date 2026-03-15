import React from "react";
import {
  View,
  Text,
  ScrollView,
  StyleSheet,
  Pressable,
  Alert,
} from "react-native";
import { router } from "expo-router";
import { Feather } from "@expo/vector-icons";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useCart } from "@/contexts/CartContext";
import { useAuth } from "@/contexts/AuthContext";
import Colors from "@/constants/colors";

const C = Colors.light;

export default function CartScreen() {
  const insets = useSafeAreaInsets();
  const { items, removeItem, clearCart } = useCart();
  const { token } = useAuth();

  const total = items.reduce((sum, i) => sum + i.price, 0);

  const handleBooking = () => {
    if (!token) {
      Alert.alert("알림", "로그인이 필요합니다.", [
        { text: "취소", style: "cancel" },
        { text: "로그인", onPress: () => router.push("/login") },
      ]);
      return;
    }
    if (items.length === 0) {
      Alert.alert("알림", "장바구니가 비어있습니다.");
      return;
    }
    router.push("/booking");
  };

  return (
    <View style={[styles.container, { paddingTop: insets.top }]}>
      <View style={styles.header}>
        <Pressable onPress={() => router.back()} style={styles.backBtn}>
          <Feather name="arrow-left" size={22} color={C.text} />
        </Pressable>
        <Text style={styles.headerTitle}>장바구니</Text>
        {items.length > 0 && (
          <Pressable onPress={() => Alert.alert("전체 삭제", "장바구니를 비우시겠습니까?", [
            { text: "취소", style: "cancel" },
            { text: "삭제", style: "destructive", onPress: clearCart },
          ])}>
            <Text style={styles.clearText}>전체삭제</Text>
          </Pressable>
        )}
      </View>

      {items.length === 0 ? (
        <View style={styles.emptyContainer}>
          <Feather name="shopping-cart" size={48} color={C.textTertiary} />
          <Text style={styles.emptyTitle}>장바구니가 비어있습니다</Text>
          <Text style={styles.emptySub}>수선 서비스를 추가해보세요</Text>
        </View>
      ) : (
        <>
          <ScrollView contentContainerStyle={styles.list} showsVerticalScrollIndicator={false}>
            {items.map((item) => (
              <View key={item.serviceId} style={styles.card}>
                <View style={styles.cardContent}>
                  <Text style={styles.serviceTitle}>{item.serviceTitle}</Text>
                  <Text style={styles.expertName}>{item.expertName}</Text>
                  {item.shopName && (
                    <Text style={styles.shopName}>{item.shopName}</Text>
                  )}
                  <Text style={styles.price}>{item.price.toLocaleString()}원</Text>
                </View>
                <Pressable onPress={() => removeItem(item.serviceId)} style={styles.removeBtn}>
                  <Feather name="trash-2" size={18} color={C.danger} />
                </Pressable>
              </View>
            ))}
            <View style={{ height: 100 }} />
          </ScrollView>

          <View style={[styles.footer, { paddingBottom: insets.bottom + 16 }]}>
            <View style={styles.totalRow}>
              <Text style={styles.totalLabel}>총 금액</Text>
              <Text style={styles.totalPrice}>{total.toLocaleString()}원</Text>
            </View>
            <Pressable style={styles.bookingBtn} onPress={handleBooking}>
              <Text style={styles.bookingBtnText}>예약하기</Text>
            </Pressable>
          </View>
        </>
      )}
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
  clearText: { fontSize: 14, color: C.danger },
  list: { padding: 20 },
  card: {
    flexDirection: "row",
    backgroundColor: C.surface,
    borderRadius: 12,
    padding: 16,
    marginBottom: 12,
    borderWidth: 1,
    borderColor: C.border,
  },
  cardContent: { flex: 1, gap: 4 },
  serviceTitle: { fontSize: 15, fontWeight: "600", color: C.text },
  expertName: { fontSize: 13, color: C.textSecondary },
  shopName: { fontSize: 12, color: C.textTertiary },
  price: { fontSize: 15, fontWeight: "700", color: C.primary, marginTop: 4 },
  removeBtn: { padding: 8, alignSelf: "center" },
  footer: {
    position: "absolute",
    bottom: 0,
    left: 0,
    right: 0,
    backgroundColor: C.surface,
    borderTopWidth: 1,
    borderTopColor: C.border,
    paddingHorizontal: 20,
    paddingTop: 16,
  },
  totalRow: { flexDirection: "row", justifyContent: "space-between", marginBottom: 12 },
  totalLabel: { fontSize: 15, color: C.textSecondary },
  totalPrice: { fontSize: 20, fontWeight: "700", color: C.text },
  bookingBtn: {
    backgroundColor: C.primary,
    height: 52,
    borderRadius: 12,
    alignItems: "center",
    justifyContent: "center",
  },
  bookingBtnText: { color: "#fff", fontSize: 16, fontWeight: "700" },
  emptyContainer: { flex: 1, alignItems: "center", justifyContent: "center", gap: 12 },
  emptyTitle: { fontSize: 16, fontWeight: "600", color: C.textSecondary },
  emptySub: { fontSize: 14, color: C.textTertiary },
});
