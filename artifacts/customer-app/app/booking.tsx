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
import { ms, hs, vs } from "@/lib/scale";
import { router } from "expo-router";
import { Feather } from "@expo/vector-icons";
import { PngIcon } from "@/components/PngIcon";
import { AppHeader } from "@/components/AppHeader";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { apiFetch } from "@/lib/api";
import { useCart } from "@/contexts/CartContext";
import Colors from "@/constants/colors";
import { useResponsive, CONTENT_MAX_WIDTH } from "@/lib/responsive";

const C = Colors.light;

const TIME_SLOTS = [
  "09:00", "09:30", "10:00", "10:30", "11:00", "11:30",
  "13:00", "13:30", "14:00", "14:30", "15:00", "15:30",
  "16:00", "16:30", "17:00", "17:30",
];

export default function BookingScreen() {
  const insets = useSafeAreaInsets();
  const { isDesktop } = useResponsive();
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

  const centeredStyle = isDesktop
    ? { flex: 1, alignSelf: "center" as const, width: "100%", maxWidth: CONTENT_MAX_WIDTH }
    : { flex: 1 };

  return (
    <View style={[styles.container, { paddingTop: isDesktop ? 0 : insets.top }]}>
      <View style={centeredStyle}>
      <AppHeader title="예약하기" onBack={() => router.back()} />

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
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: C.background },
  header: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: hs(16),
    paddingVertical: vs(12),
    backgroundColor: C.surface,
    borderBottomWidth: 1,
    borderBottomColor: C.border,
    gap: hs(12),
  },
  backBtn: { padding: hs(4) },
  headerTitle: { flex: 1, fontSize: ms(18), fontWeight: "700", color: C.text },
  content: { padding: hs(20) },
  section: { marginBottom: vs(24) },
  sectionTitle: { fontSize: ms(16), fontWeight: "700", color: C.text, marginBottom: vs(12) },
  itemRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    paddingVertical: vs(10),
    borderBottomWidth: 1,
    borderBottomColor: C.borderLight,
  },
  itemTitle: { fontSize: ms(14), fontWeight: "500", color: C.text },
  itemSub: { fontSize: ms(12), color: C.textTertiary, marginTop: vs(2) },
  itemPrice: { fontSize: ms(14), fontWeight: "600", color: C.text },
  input: {
    borderWidth: 1,
    borderColor: C.border,
    borderRadius: hs(10),
    paddingHorizontal: hs(16),
    height: vs(48),
    fontSize: ms(15),
    color: C.text,
    backgroundColor: C.surface,
  },
  textArea: { height: vs(80), textAlignVertical: "top", paddingTop: vs(12) },
  timeGrid: { flexDirection: "row", flexWrap: "wrap", gap: hs(8) },
  timeSlot: {
    paddingHorizontal: hs(14),
    paddingVertical: vs(10),
    borderRadius: hs(8),
    borderWidth: 1,
    borderColor: C.border,
    backgroundColor: C.surface,
  },
  timeSlotSelected: { backgroundColor: C.primary, borderColor: C.primary },
  timeText: { fontSize: ms(13), color: C.text },
  timeTextSelected: { color: "#fff", fontWeight: "600" },
  totalCard: {
    flexDirection: "row",
    justifyContent: "space-between",
    backgroundColor: C.surface,
    borderRadius: hs(12),
    padding: hs(16),
    marginBottom: vs(16),
    borderWidth: 1,
    borderColor: C.border,
  },
  totalLabel: { fontSize: ms(16), color: C.textSecondary },
  totalPrice: { fontSize: ms(20), fontWeight: "700", color: C.primary },
  submitBtn: {
    backgroundColor: C.primary,
    height: vs(52),
    borderRadius: hs(12),
    alignItems: "center",
    justifyContent: "center",
  },
  submitText: { color: "#fff", fontSize: ms(16), fontWeight: "700" },
});
