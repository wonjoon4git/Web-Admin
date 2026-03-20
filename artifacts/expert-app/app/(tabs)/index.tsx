import React, { useState, useCallback } from "react";
import {
  View, Text, StyleSheet, ScrollView, Pressable,
  ActivityIndicator, RefreshControl, Platform, Switch, Alert,
} from "react-native";
import { Feather } from "@expo/vector-icons";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { router } from "expo-router";

import Colors from "@/constants/colors";
import { authFetch } from "@/lib/api";

interface DashboardStats {
  pendingCount: number;
  inProgressCount: number;
  completedCount: number;
}

interface ScheduleData {
  date: string;
  isHoliday: boolean;
  availableSlots: string[] | null;
  defaultConfig?: { schedulingInterval: number; businessHoursJson: unknown };
}

const GREEN = Colors.light.primary;
const DAYS_KR = ["일", "월", "화", "수", "목", "금", "토"];

function generateTimeSlots(interval = 60): string[] {
  const slots: string[] = [];
  for (let h = 9; h <= 18; h++) {
    for (let m = 0; m < 60; m += interval) {
      if (h === 18 && m > 0) break;
      const hh = h < 10 ? `0${h}` : `${h}`;
      const mm = m === 0 ? "00" : `${m}`;
      slots.push(`${hh}:${mm}`);
    }
  }
  return slots;
}

function formatSlotLabel(slot: string): string {
  const [h, m] = slot.split(":").map(Number);
  const period = h < 12 ? "" : "";
  const displayH = h > 12 ? h - 12 : h;
  return `${displayH}:${m === 0 ? "00" : m}`;
}

function toDateStr(d: Date): string {
  const y = d.getFullYear();
  const mo = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${mo}-${day}`;
}

export default function HomeScreen() {
  const insets = useSafeAreaInsets();
  const qc = useQueryClient();
  const webTopInset = Platform.OS === "web" ? 67 : 0;

  const today = new Date();
  const [selectedDate, setSelectedDate] = useState(today);
  const [calendarMonth, setCalendarMonth] = useState(new Date(today.getFullYear(), today.getMonth(), 1));

  const selectedDateStr = toDateStr(selectedDate);

  const { data: stats, isLoading: statsLoading, refetch: refetchStats, isRefetching } = useQuery({
    queryKey: ["expertDashboard"],
    queryFn: () => authFetch<DashboardStats>("/api/app/expert/dashboard"),
  });

  const { data: schedule, isLoading: schedLoading } = useQuery({
    queryKey: ["expertSchedule", selectedDateStr],
    queryFn: () => authFetch<ScheduleData>(`/api/app/expert/schedule/${selectedDateStr}`),
  });

  const interval = schedule?.defaultConfig
    ? (schedule.defaultConfig as { schedulingInterval: number }).schedulingInterval
    : 60;
  const allSlots = generateTimeSlots(interval);
  const activeSlots: string[] = schedule?.availableSlots ?? allSlots;

  const scheduleMutation = useMutation({
    mutationFn: (data: { isHoliday?: boolean; availableSlots?: string[] }) =>
      authFetch(`/api/app/expert/schedule/${selectedDateStr}`, { method: "PATCH", body: JSON.stringify(data) }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["expertSchedule", selectedDateStr] }),
  });

  const toggleHoliday = useCallback((val: boolean) => {
    scheduleMutation.mutate({ isHoliday: val });
  }, [selectedDateStr]);

  const toggleSlot = useCallback((slot: string) => {
    const current = schedule?.availableSlots ?? allSlots;
    const next = current.includes(slot)
      ? current.filter(s => s !== slot)
      : [...current, slot].sort();
    scheduleMutation.mutate({ availableSlots: next });
  }, [schedule, allSlots, selectedDateStr]);

  const calYear = calendarMonth.getFullYear();
  const calMon = calendarMonth.getMonth();
  const firstDayOfMonth = new Date(calYear, calMon, 1);
  const startOffset = firstDayOfMonth.getDay();
  const daysInMonth = new Date(calYear, calMon + 1, 0).getDate();
  const cells: (number | null)[] = [];
  for (let i = 0; i < startOffset; i++) cells.push(null);
  for (let d = 1; d <= daysInMonth; d++) cells.push(d);

  const amSlots = allSlots.filter(s => parseInt(s.split(":")[0]) < 12);
  const pmSlots = allSlots.filter(s => parseInt(s.split(":")[0]) >= 12);

  return (
    <ScrollView
      style={styles.container}
      contentContainerStyle={{ paddingTop: insets.top + webTopInset, paddingBottom: 120 }}
      refreshControl={<RefreshControl refreshing={isRefetching} onRefresh={refetchStats} />}
    >
      <View style={styles.header}>
        <Text style={styles.headerTitle}>수선집</Text>
        <Pressable onPress={() => {}}>
          <Feather name="bell" size={22} color={Colors.light.text} />
        </Pressable>
      </View>

      {statsLoading ? (
        <ActivityIndicator style={{ margin: 20 }} color={GREEN} />
      ) : (
        <View style={styles.statsCard}>
          <Pressable style={styles.pendingRow} onPress={() => router.push("/(tabs)/reservations")}>
            <Text style={styles.pendingLabel}>
              신규 예약대기 <Text style={styles.pendingCount}>{stats?.pendingCount ?? 0}건</Text>
            </Text>
            <View style={styles.pendingCheck}>
              <Text style={styles.pendingCheckText}>확인하기</Text>
              <Feather name="chevron-right" size={14} color={GREEN} />
            </View>
          </Pressable>
          <View style={styles.divider} />
          <View style={styles.statsRow}>
            <View style={styles.statItem}>
              <Feather name="clock" size={18} color="#F59E0B" style={{ marginRight: 8 }} />
              <Text style={styles.statItemLabel}>수선 진행 중</Text>
              <Text style={styles.statItemValue}>{stats?.inProgressCount ?? 0}건</Text>
            </View>
          </View>
          <View style={styles.statsRow}>
            <View style={styles.statItem}>
              <Feather name="check-square" size={18} color={GREEN} style={{ marginRight: 8 }} />
              <Text style={styles.statItemLabel}>수선 완료</Text>
              <Text style={styles.statItemValue}>{stats?.completedCount ?? 0}건</Text>
            </View>
          </View>
        </View>
      )}

      <View style={styles.calSection}>
        <Text style={styles.calSectionTitle}>일정을 설정해 주세요</Text>

        <View style={styles.calHeader}>
          <Pressable onPress={() => setCalendarMonth(new Date(calYear, calMon - 1, 1))}>
            <Feather name="chevron-left" size={20} color={Colors.light.text} />
          </Pressable>
          <Text style={styles.calMonthText}>{calYear}년 {calMon + 1}월</Text>
          <Pressable onPress={() => setCalendarMonth(new Date(calYear, calMon + 1, 1))}>
            <Feather name="chevron-right" size={20} color={Colors.light.text} />
          </Pressable>
        </View>

        <View style={styles.calGrid}>
          {DAYS_KR.map((d, i) => (
            <Text key={d} style={[styles.calDayLabel, i === 0 && { color: "#EF4444" }, i === 6 && { color: "#3B82F6" }]}>{d}</Text>
          ))}
          {cells.map((day, idx) => {
            if (!day) return <View key={`e${idx}`} style={styles.calCell} />;
            const thisDate = new Date(calYear, calMon, day);
            const isSelected = toDateStr(thisDate) === selectedDateStr;
            const isToday = toDateStr(thisDate) === toDateStr(today);
            const dow = thisDate.getDay();
            return (
              <Pressable key={`d${day}`} style={styles.calCell} onPress={() => setSelectedDate(thisDate)}>
                <View style={[styles.calDayCircle, isSelected && styles.calDaySelected]}>
                  <Text style={[
                    styles.calDayNum,
                    isSelected && styles.calDayNumSelected,
                    isToday && !isSelected && { color: GREEN },
                    dow === 0 && !isSelected && { color: "#EF4444" },
                    dow === 6 && !isSelected && { color: "#3B82F6" },
                  ]}>{day}</Text>
                </View>
              </Pressable>
            );
          })}
        </View>

        <View style={styles.holidayRow}>
          <Text style={styles.holidayLabel}>해당일을 휴무일로 지정</Text>
          <Switch
            value={schedule?.isHoliday ?? false}
            onValueChange={toggleHoliday}
            trackColor={{ false: "#E5E7EB", true: GREEN }}
            thumbColor="#fff"
            disabled={scheduleMutation.isPending}
          />
        </View>

        {!(schedule?.isHoliday) && (
          schedLoading ? <ActivityIndicator color={GREEN} style={{ margin: 16 }} /> : (
            <>
              <Text style={styles.amPmLabel}>오전</Text>
              <View style={styles.slotsGrid}>
                {amSlots.map(slot => {
                  const active = activeSlots.includes(slot);
                  return (
                    <Pressable key={slot} style={[styles.slotBtn, active && styles.slotBtnActive]} onPress={() => toggleSlot(slot)}>
                      <Text style={[styles.slotText, active && styles.slotTextActive]}>{formatSlotLabel(slot)}</Text>
                    </Pressable>
                  );
                })}
              </View>

              <Text style={styles.amPmLabel}>오후</Text>
              <View style={styles.slotsGrid}>
                {pmSlots.map(slot => {
                  const active = activeSlots.includes(slot);
                  return (
                    <Pressable key={slot} style={[styles.slotBtn, active && styles.slotBtnActive]} onPress={() => toggleSlot(slot)}>
                      <Text style={[styles.slotText, active && styles.slotTextActive]}>{formatSlotLabel(slot)}</Text>
                    </Pressable>
                  );
                })}
              </View>
            </>
          )
        )}
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: "#fff" },
  header: {
    flexDirection: "row", justifyContent: "space-between", alignItems: "center",
    paddingHorizontal: 20, paddingVertical: 14,
  },
  headerTitle: { fontSize: 20, fontFamily: "Inter_700Bold", color: Colors.light.text },
  statsCard: {
    marginHorizontal: 16, marginBottom: 8, borderRadius: 14,
    borderWidth: 1, borderColor: "#E5E7EB", backgroundColor: "#fff",
    overflow: "hidden",
  },
  pendingRow: {
    flexDirection: "row", justifyContent: "space-between", alignItems: "center",
    paddingHorizontal: 16, paddingVertical: 14,
  },
  pendingLabel: { fontSize: 15, fontFamily: "Inter_700Bold", color: Colors.light.text },
  pendingCount: { color: GREEN },
  pendingCheck: { flexDirection: "row", alignItems: "center", gap: 2 },
  pendingCheckText: { fontSize: 13, color: GREEN, fontFamily: "Inter_500Medium" },
  divider: { height: 1, backgroundColor: "#F3F4F6", marginHorizontal: 16 },
  statsRow: { paddingHorizontal: 16, paddingVertical: 12 },
  statItem: { flexDirection: "row", alignItems: "center" },
  statItemLabel: { flex: 1, fontSize: 14, color: Colors.light.text, fontFamily: "Inter_400Regular" },
  statItemValue: { fontSize: 15, fontFamily: "Inter_700Bold", color: Colors.light.text },
  calSection: { paddingHorizontal: 16, paddingTop: 20 },
  calSectionTitle: { fontSize: 16, fontFamily: "Inter_700Bold", color: Colors.light.text, marginBottom: 16 },
  calHeader: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", marginBottom: 12 },
  calMonthText: { fontSize: 15, fontFamily: "Inter_600SemiBold", color: Colors.light.text },
  calGrid: { flexDirection: "row", flexWrap: "wrap" },
  calDayLabel: { width: "14.28%", textAlign: "center", fontSize: 12, fontFamily: "Inter_500Medium", color: Colors.light.textSecondary, marginBottom: 6 },
  calCell: { width: "14.28%", alignItems: "center", marginBottom: 4 },
  calDayCircle: { width: 34, height: 34, borderRadius: 17, alignItems: "center", justifyContent: "center" },
  calDaySelected: { backgroundColor: GREEN },
  calDayNum: { fontSize: 13, fontFamily: "Inter_400Regular", color: Colors.light.text },
  calDayNumSelected: { color: "#fff", fontFamily: "Inter_700Bold" },
  holidayRow: {
    flexDirection: "row", alignItems: "center", justifyContent: "space-between",
    paddingVertical: 14, marginTop: 8,
    borderTopWidth: 1, borderTopColor: "#F3F4F6",
  },
  holidayLabel: { fontSize: 14, fontFamily: "Inter_400Regular", color: Colors.light.text },
  amPmLabel: { fontSize: 13, fontFamily: "Inter_600SemiBold", color: Colors.light.text, marginTop: 12, marginBottom: 8 },
  slotsGrid: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  slotBtn: {
    paddingHorizontal: 16, paddingVertical: 10,
    borderRadius: 8, borderWidth: 1, borderColor: "#E5E7EB", backgroundColor: "#fff",
  },
  slotBtnActive: { backgroundColor: GREEN, borderColor: GREEN },
  slotText: { fontSize: 13, fontFamily: "Inter_500Medium", color: Colors.light.text },
  slotTextActive: { color: "#fff" },
});
