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
import { useResponsive } from "@/lib/responsive";
import { DesktopShell } from "@/components/desktop/DesktopShell";
import { stickyTop, noOutline } from "@/lib/webStyles";

const C = Colors.light;
const PRIMARY = "#2DB25E";

const TIME_SLOTS = [
  "09:00", "09:30", "10:00", "10:30", "11:00", "11:30",
  "13:00", "13:30", "14:00", "14:30", "15:00", "15:30",
  "16:00", "16:30", "17:00", "17:30",
];

function getKstNow() {
  const now = new Date();
  const kstOffset = 9 * 60;
  return new Date(now.getTime() + kstOffset * 60000);
}

function kstTodayStr() {
  const k = getKstNow();
  const y = k.getUTCFullYear();
  const m = String(k.getUTCMonth() + 1).padStart(2, "0");
  const d = String(k.getUTCDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

function isTimeSlotDisabled(dateStr: string, slot: string): boolean {
  if (!dateStr || !/^\d{4}-\d{2}-\d{2}$/.test(dateStr)) return false;
  const today = kstTodayStr();
  if (dateStr < today) return true;
  if (dateStr > today) return false;
  const kst = getKstNow();
  const [h, min] = slot.split(":").map(Number);
  const slotMins = h * 60 + min;
  const nowMins = kst.getUTCHours() * 60 + kst.getUTCMinutes();
  return slotMins <= nowMins;
}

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

  /* ─── DESKTOP 2-column layout ─── */
  if (isDesktop) {
    return (
      <DesktopShell backgroundColor="#F5F6F8" noPad scrollable={false}>
        <ScrollView showsVerticalScrollIndicator={false}>
          <View style={dBook.outer}>
            {/* Page header */}
            <View style={dBook.pageHeader}>
              <Pressable onPress={() => router.back()} style={dBook.backBtn}>
                <PngIcon name="chevron-left" size={18} color="#555" />
              </Pressable>
              <Text style={dBook.pageTitle}>예약하기</Text>
            </View>

            {/* 2-column layout */}
            <View style={dBook.twoCol}>
              {/* LEFT: Date/Time/Note picker */}
              <View style={dBook.mainCol}>
                <View style={dBook.card}>
                  <Text style={dBook.cardTitle}>예약 날짜</Text>
                  <Text style={dBook.cardSub}>예약하실 날짜를 입력해주세요</Text>
                  <View style={dBook.inputWrap}>
                    <Feather name="calendar" size={16} color="#AAA" />
                    <TextInput
                      style={[dBook.input, noOutline() as object]}
                      placeholder="YYYY-MM-DD (예: 2025-01-15)"
                      placeholderTextColor="#BBB"
                      value={date}
                      onChangeText={setDate}
                      keyboardType={Platform.OS === "ios" ? "numbers-and-punctuation" : "default"}
                    />
                  </View>
                </View>

                <View style={dBook.card}>
                  <Text style={dBook.cardTitle}>예약 시간</Text>
                  <Text style={dBook.cardSub}>원하시는 시간대를 선택해주세요</Text>
                  <View style={dBook.timeGrid}>
                    {TIME_SLOTS.map((t) => {
                      const disabled = isTimeSlotDisabled(date, t);
                      return (
                      <Pressable
                        key={t}
                        style={[dBook.timeSlot, time === t && dBook.timeSlotActive, disabled && dBook.timeSlotDisabled]}
                        onPress={() => !disabled && setTime(t)}
                        disabled={disabled}
                      >
                        <Text style={[dBook.timeText, time === t && dBook.timeTextActive, disabled && dBook.timeTextDisabled]}>{t}</Text>
                      </Pressable>
                      );
                    })}
                  </View>
                </View>

                <View style={dBook.card}>
                  <Text style={dBook.cardTitle}>요청사항</Text>
                  <Text style={dBook.cardSub}>전문가에게 전달할 내용을 입력해주세요 (선택)</Text>
                  <TextInput
                    style={[dBook.noteInput, noOutline() as object]}
                    placeholder="요청사항을 입력해주세요..."
                    placeholderTextColor="#BBB"
                    value={note}
                    onChangeText={setNote}
                    multiline
                    numberOfLines={4}
                    textAlignVertical="top"
                  />
                </View>
              </View>

              {/* RIGHT: summary sidebar */}
              <View
                style={[
                  dBook.sidebar,
                  stickyTop(24) as object,
                ]}
              >
                <View style={dBook.sideCard}>
                  <Text style={dBook.sideSectionTitle}>예약 서비스</Text>
                  {items.length === 0 ? (
                    <Text style={dBook.sideEmpty}>장바구니가 비어있습니다</Text>
                  ) : (
                    items.map((item) => (
                      <View key={item.serviceId} style={dBook.itemRow}>
                        <View style={{ flex: 1 }}>
                          <Text style={dBook.itemTitle} numberOfLines={2}>{item.serviceTitle}</Text>
                          <Text style={dBook.itemSub}>{item.expertName}</Text>
                        </View>
                        <Text style={dBook.itemPrice}>{item.price.toLocaleString()}원</Text>
                      </View>
                    ))
                  )}
                  <View style={dBook.divider} />
                  <View style={dBook.totalRow}>
                    <Text style={dBook.totalLabel}>총 금액</Text>
                    <Text style={dBook.totalPrice}>{total.toLocaleString()}원</Text>
                  </View>
                </View>

                <View style={[dBook.sideCard, { marginTop: 16 }]}>
                  <Text style={dBook.sideSectionTitle}>예약 확인</Text>
                  <View style={dBook.summaryRow}>
                    <Feather name="calendar" size={14} color="#888" />
                    <Text style={dBook.summaryLabel}>날짜</Text>
                    <Text style={dBook.summaryValue}>{date || "—"}</Text>
                  </View>
                  <View style={dBook.summaryRow}>
                    <Feather name="clock" size={14} color="#888" />
                    <Text style={dBook.summaryLabel}>시간</Text>
                    <Text style={dBook.summaryValue}>{time || "—"}</Text>
                  </View>

                  <Pressable
                    style={[dBook.submitBtn, (loading || !date.trim() || !time) && dBook.submitBtnDisabled]}
                    onPress={handleSubmit}
                    disabled={loading || !date.trim() || !time}
                  >
                    {loading ? (
                      <ActivityIndicator color="#fff" />
                    ) : (
                      <>
                        <Feather name="check-circle" size={16} color="#fff" />
                        <Text style={dBook.submitText}>예약 확정</Text>
                      </>
                    )}
                  </Pressable>
                </View>
              </View>
            </View>
          </View>
        </ScrollView>
      </DesktopShell>
    );
  }

  /* ─── MOBILE layout ─── */
  return (
    <View style={[styles.container, { paddingTop: insets.top }]}>
      <View style={{ flex: 1 }}>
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
            {TIME_SLOTS.map((t) => {
              const disabled = isTimeSlotDisabled(date, t);
              return (
              <Pressable
                key={t}
                style={[styles.timeSlot, time === t && styles.timeSlotSelected, disabled && styles.timeSlotDisabled]}
                onPress={() => !disabled && setTime(t)}
                disabled={disabled}
              >
                <Text style={[styles.timeText, time === t && styles.timeTextSelected, disabled && styles.timeTextDisabled]}>{t}</Text>
              </Pressable>
              );
            })}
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

/* ─── DESKTOP STYLES ─── */
const dBook = StyleSheet.create({
  outer: {
    maxWidth: 1200,
    alignSelf: "center",
    width: "100%",
    paddingHorizontal: 48,
    paddingTop: 40,
    paddingBottom: 80,
  },
  pageHeader: {
    flexDirection: "row",
    alignItems: "center",
    gap: 16,
    marginBottom: 32,
  },
  backBtn: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: "#fff",
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 1,
    borderColor: "#E5E7EB",
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.06,
    shadowRadius: 4,
  },
  pageTitle: {
    fontSize: 28,
    fontWeight: "800",
    color: "#1A1A1A",
    letterSpacing: -0.5,
  },
  twoCol: {
    flexDirection: "row",
    gap: 24,
    alignItems: "flex-start",
  },
  mainCol: {
    flex: 1,
    gap: 18,
  },
  card: {
    backgroundColor: "#fff",
    borderRadius: 18,
    padding: 26,
    borderWidth: 1,
    borderColor: "rgba(0,0,0,0.05)",
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.06,
    shadowRadius: 12,
    elevation: 3,
  },
  cardTitle: {
    fontSize: 16,
    fontWeight: "700",
    color: "#1A1A1A",
    marginBottom: 4,
    letterSpacing: -0.2,
  },
  cardSub: {
    fontSize: 13,
    color: "#AAA",
    marginBottom: 16,
  },
  inputWrap: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    borderWidth: 1,
    borderColor: "#E5E7EB",
    borderRadius: 12,
    paddingHorizontal: 14,
    height: 48,
    backgroundColor: "#FAFAFA",
  },
  input: {
    flex: 1,
    fontSize: 15,
    color: "#1A1A1A",
    outlineStyle: "none",
  },
  timeGrid: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 10,
  },
  timeSlot: {
    paddingHorizontal: 18,
    paddingVertical: 10,
    borderRadius: 10,
    borderWidth: 1.5,
    borderColor: "#E5E7EB",
    backgroundColor: "#fff",
  },
  timeSlotActive: {
    backgroundColor: PRIMARY,
    borderColor: PRIMARY,
  },
  timeText: {
    fontSize: 14,
    color: "#555",
    fontWeight: "500",
  },
  timeTextActive: {
    color: "#fff",
    fontWeight: "700",
  },
  timeSlotDisabled: { backgroundColor: "#F2F2F2", borderColor: "#E0E0E0" },
  timeTextDisabled: { color: "#C5C5C5" },
  noteInput: {
    borderWidth: 1,
    borderColor: "#E5E7EB",
    borderRadius: 12,
    padding: 14,
    fontSize: 14,
    color: "#1A1A1A",
    backgroundColor: "#FAFAFA",
    minHeight: 100,
    outlineStyle: "none",
  },
  sidebar: {
    width: 340,
    flexShrink: 0,
  },
  sideCard: {
    backgroundColor: "#fff",
    borderRadius: 20,
    padding: 28,
    borderWidth: 1,
    borderColor: "rgba(0,0,0,0.05)",
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.07,
    shadowRadius: 16,
    elevation: 4,
  },
  sideSectionTitle: {
    fontSize: 12,
    fontWeight: "700",
    color: "#AAA",
    textTransform: "uppercase",
    letterSpacing: 1,
    marginBottom: 18,
  },
  sideEmpty: {
    fontSize: 14,
    color: "#CCC",
    textAlign: "center",
    paddingVertical: 20,
  },
  itemRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: "#F5F6F8",
    gap: 12,
  },
  itemTitle: {
    fontSize: 14,
    fontWeight: "600",
    color: "#1A1A1A",
  },
  itemSub: {
    fontSize: 12,
    color: "#AAA",
    marginTop: 2,
  },
  itemPrice: {
    fontSize: 14,
    fontWeight: "600",
    color: "#1A1A1A",
    flexShrink: 0,
  },
  divider: {
    height: 1,
    backgroundColor: "#F0F1F3",
    marginVertical: 16,
  },
  totalRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 4,
  },
  totalLabel: {
    fontSize: 14,
    color: "#555",
  },
  totalPrice: {
    fontSize: 22,
    fontWeight: "800",
    color: PRIMARY,
  },
  summaryRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    marginBottom: 12,
  },
  summaryLabel: {
    fontSize: 13,
    color: "#888",
    width: 36,
  },
  summaryValue: {
    fontSize: 14,
    fontWeight: "600",
    color: "#1A1A1A",
    flex: 1,
  },
  submitBtn: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    backgroundColor: PRIMARY,
    borderRadius: 14,
    height: 52,
    marginTop: 16,
    shadowColor: PRIMARY,
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 12,
    elevation: 4,
  },
  submitBtnDisabled: {
    backgroundColor: "#CCC",
    shadowOpacity: 0,
  },
  submitText: {
    color: "#fff",
    fontSize: 15,
    fontWeight: "700",
  },
});

/* ─── MOBILE STYLES ─── */
const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: C.background },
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
  timeSlotDisabled: { backgroundColor: "#F2F2F2", borderColor: "#E0E0E0" },
  timeText: { fontSize: ms(13), color: C.text },
  timeTextSelected: { color: "#fff", fontWeight: "600" },
  timeTextDisabled: { color: "#C5C5C5" },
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
