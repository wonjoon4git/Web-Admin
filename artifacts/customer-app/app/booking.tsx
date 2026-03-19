import React, { useState } from "react";
import {
  View,
  Text,
  ScrollView,
  StyleSheet,
  Pressable,
  TextInput,
  Alert,
  ActivityIndicator,
  Platform,
} from "react-native";
import { router } from "expo-router";
import { Feather } from "@expo/vector-icons";
import { PngIcon } from "@/components/PngIcon";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { apiFetch } from "@/lib/api";
import { useCart } from "@/contexts/CartContext";
import Colors from "@/constants/colors";

const C = Colors.light;

const TIME_SLOTS = [
  "09:00", "09:30", "10:00", "10:30", "11:00", "11:30",
  "13:00", "13:30", "14:00", "14:30", "15:00", "15:30",
  "16:00", "16:30", "17:00", "17:30",
];

export default function BookingScreen() {
  const insets = useSafeAreaInsets();
  const { items, clearCart } = useCart();
  const [date, setDate] = useState("");
  const [time, setTime] = useState("");
  const [note, setNote] = useState("");
  const [loading, setLoading] = useState(false);

  const total = items.reduce((sum, i) => sum + i.price, 0);

  const handleSubmit = async () => {
    if (!date.trim()) {
      Alert.alert("알림", "예약 날짜를 입력해주세요. (예: 2025-01-15)");
      return;
    }
    if (!time) {
      Alert.alert("알림", "예약 시간을 선택해주세요.");
      return;
    }
    setLoading(true);
    try {
      const firstItem = items[0];
      await apiFetch("/reservations", {
        method: "POST",
        body: JSON.stringify({
          expertId: firstItem.expertId,
          shopId: firstItem.shopId,
          reservationDate: date.trim(),
          reservationTime: time,
          note: note.trim(),
          items: items.map((i) => ({ serviceId: i.serviceId, serviceTitle: i.serviceTitle, price: i.price })),
          totalPrice: total,
        }),
      });
      clearCart();
      Alert.alert("예약 완료", "예약이 성공적으로 접수되었습니다.", [
        { text: "확인", onPress: () => router.replace("/(tabs)/reservations") },
      ]);
    } catch (e: any) {
      Alert.alert("예약 실패", e.message || "다시 시도해주세요.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <View style={[styles.container, { paddingTop: insets.top }]}>
      <View style={styles.header}>
        <Pressable onPress={() => router.back()} style={styles.backBtn}>
          <PngIcon name="arrow-left" size={22} color={C.text} />
        </Pressable>
        <Text style={styles.headerTitle}>예약하기</Text>
      </View>

      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.content}>
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>예약 서비스</Text>
          {items.map((item) => (
            <View key={item.serviceId} style={styles.itemRow}>
              <View style={{ flex: 1 }}>
                <Text style={styles.itemTitle}>{item.serviceTitle}</Text>
                <Text style={styles.itemSub}>{item.expertName}</Text>
              </View>
              <Text style={styles.itemPrice}>{item.price.toLocaleString()}원</Text>
            </View>
          ))}
        </View>

        <View style={styles.section}>
          <Text style={styles.sectionTitle}>예약 날짜</Text>
          <TextInput
            style={styles.input}
            placeholder="YYYY-MM-DD"
            placeholderTextColor={C.textTertiary}
            value={date}
            onChangeText={setDate}
            keyboardType={Platform.OS === "ios" ? "numbers-and-punctuation" : "default"}
          />
        </View>

        <View style={styles.section}>
          <Text style={styles.sectionTitle}>예약 시간</Text>
          <View style={styles.timeGrid}>
            {TIME_SLOTS.map((t) => (
              <Pressable
                key={t}
                style={[styles.timeSlot, time === t && styles.timeSlotSelected]}
                onPress={() => setTime(t)}
              >
                <Text style={[styles.timeText, time === t && styles.timeTextSelected]}>{t}</Text>
              </Pressable>
            ))}
          </View>
        </View>

        <View style={styles.section}>
          <Text style={styles.sectionTitle}>요청사항</Text>
          <TextInput
            style={[styles.input, styles.textArea]}
            placeholder="요청사항을 입력해주세요 (선택)"
            placeholderTextColor={C.textTertiary}
            value={note}
            onChangeText={setNote}
            multiline
            numberOfLines={3}
          />
        </View>

        <View style={styles.totalCard}>
          <Text style={styles.totalLabel}>총 금액</Text>
          <Text style={styles.totalPrice}>{total.toLocaleString()}원</Text>
        </View>

        <Pressable
          style={[styles.submitBtn, loading && { opacity: 0.7 }]}
          onPress={handleSubmit}
          disabled={loading}
        >
          {loading ? <ActivityIndicator color="#fff" /> : <Text style={styles.submitText}>예약 확정</Text>}
        </Pressable>
        <View style={{ height: 40 }} />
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
  section: { marginBottom: 24 },
  sectionTitle: { fontSize: 16, fontWeight: "700", color: C.text, marginBottom: 12 },
  itemRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    paddingVertical: 10,
    borderBottomWidth: 1,
    borderBottomColor: C.borderLight,
  },
  itemTitle: { fontSize: 14, fontWeight: "500", color: C.text },
  itemSub: { fontSize: 12, color: C.textTertiary, marginTop: 2 },
  itemPrice: { fontSize: 14, fontWeight: "600", color: C.text },
  input: {
    borderWidth: 1,
    borderColor: C.border,
    borderRadius: 10,
    paddingHorizontal: 16,
    height: 48,
    fontSize: 15,
    color: C.text,
    backgroundColor: C.surface,
  },
  textArea: { height: 80, textAlignVertical: "top", paddingTop: 12 },
  timeGrid: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  timeSlot: {
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: C.border,
    backgroundColor: C.surface,
  },
  timeSlotSelected: { backgroundColor: C.primary, borderColor: C.primary },
  timeText: { fontSize: 13, color: C.text },
  timeTextSelected: { color: "#fff", fontWeight: "600" },
  totalCard: {
    flexDirection: "row",
    justifyContent: "space-between",
    backgroundColor: C.surface,
    borderRadius: 12,
    padding: 16,
    marginBottom: 16,
    borderWidth: 1,
    borderColor: C.border,
  },
  totalLabel: { fontSize: 16, color: C.textSecondary },
  totalPrice: { fontSize: 20, fontWeight: "700", color: C.primary },
  submitBtn: {
    backgroundColor: C.primary,
    height: 52,
    borderRadius: 12,
    alignItems: "center",
    justifyContent: "center",
  },
  submitText: { color: "#fff", fontSize: 16, fontWeight: "700" },
});
