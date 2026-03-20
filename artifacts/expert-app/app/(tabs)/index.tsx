import React, { useState, useCallback } from "react";
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  Pressable,
  ActivityIndicator,
  RefreshControl,
  Platform,
  Switch,
  Alert,
  Image,
} from "react-native";
import { Feather } from "@expo/vector-icons";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { router } from "expo-router";

import Colors from "@/constants/colors";
import { authFetch } from "@/lib/api";

const C = Colors.light;

interface DashboardStats {
  pendingCount: number;
  inProgressCount: number;
  completedCount: number;
}

interface ScheduleData {
  date: string;
  isHoliday: boolean;
  availableSlots: string[] | null;
  defaultConfig?: { schedulingInterval: number };
}

const DAYS_KR = ["일", "월", "화", "수", "목", "금", "토"];

function toDateStr(d: Date): string {
  return [
    d.getFullYear(),
    String(d.getMonth() + 1).padStart(2, "0"),
    String(d.getDate()).padStart(2, "0"),
  ].join("-");
}

function generateTimeSlots(interval = 60): string[] {
  const slots: string[] = [];
  for (let h = 9; h <= 18; h++) {
    for (let m = 0; m < 60; m += interval) {
      if (h === 18 && m > 0) break;
      slots.push(`${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}`);
    }
  }
  return slots;
}

function formatSlot(slot: string): string {
  const [h, m] = slot.split(":").map(Number);
  const displayH = h > 12 ? h - 12 : h;
  return `${displayH}:${m === 0 ? "00" : m}`;
}

export default function HomeScreen() {
  const insets = useSafeAreaInsets();
  const qc = useQueryClient();
  const webTopInset = Platform.OS === "web" ? 67 : 0;

  const today = new Date();
  const [selectedDate, setSelectedDate] = useState(today);
  const [calendarMonth, setCalendarMonth] = useState(
    new Date(today.getFullYear(), today.getMonth(), 1)
  );

  const selectedDateStr = toDateStr(selectedDate);

  const {
    data: stats,
    isLoading: statsLoading,
    refetch: refetchStats,
    isRefetching,
  } = useQuery({
    queryKey: ["expertDashboard"],
    queryFn: () => authFetch<DashboardStats>("/api/app/expert/dashboard"),
  });

  const { data: schedule, isLoading: schedLoading } = useQuery({
    queryKey: ["expertSchedule", selectedDateStr],
    queryFn: () =>
      authFetch<ScheduleData>(`/api/app/expert/schedule/${selectedDateStr}`),
  });

  const interval = schedule?.defaultConfig?.schedulingInterval ?? 60;
  const allSlots = generateTimeSlots(interval);
  const activeSlots: string[] = schedule?.availableSlots ?? allSlots;

  const scheduleMutation = useMutation({
    mutationFn: (data: { isHoliday?: boolean; availableSlots?: string[] }) =>
      authFetch(`/api/app/expert/schedule/${selectedDateStr}`, {
        method: "PATCH",
        body: JSON.stringify(data),
      }),
    onSuccess: () =>
      qc.invalidateQueries({ queryKey: ["expertSchedule", selectedDateStr] }),
    onError: () => Alert.alert("오류", "일정 저장에 실패했습니다."),
  });

  const toggleHoliday = useCallback(
    (val: boolean) => scheduleMutation.mutate({ isHoliday: val }),
    [selectedDateStr]
  );

  const toggleSlot = useCallback(
    (slot: string) => {
      const current = schedule?.availableSlots ?? allSlots;
      const next = current.includes(slot)
        ? current.filter((s) => s !== slot)
        : [...current, slot].sort();
      scheduleMutation.mutate({ availableSlots: next });
    },
    [schedule, allSlots, selectedDateStr]
  );

  const calYear = calendarMonth.getFullYear();
  const calMon = calendarMonth.getMonth();
  const firstDay = new Date(calYear, calMon, 1).getDay();
  const daysInMonth = new Date(calYear, calMon + 1, 0).getDate();
  const cells: (number | null)[] = [];
  for (let i = 0; i < firstDay; i++) cells.push(null);
  for (let d = 1; d <= daysInMonth; d++) cells.push(d);

  const amSlots = allSlots.filter((s) => parseInt(s) < 12);
  const pmSlots = allSlots.filter((s) => parseInt(s) >= 12);

  const pendingCount = stats?.pendingCount ?? 0;

  return (
    <ScrollView
      style={styles.container}
      contentContainerStyle={{
        paddingTop: insets.top + webTopInset,
        paddingBottom: 100,
      }}
      refreshControl={
        <RefreshControl refreshing={isRefetching} onRefresh={refetchStats} />
      }
    >
      {/* 헤더 */}
      <View style={styles.header}>
        <Image
          source={require("@/assets/images/logo.png")}
          style={styles.logoImg}
          resizeMode="contain"
          tintColor={C.text}
        />
        <Pressable style={styles.bellBtn} onPress={() => {}}>
          <Feather name="bell" size={22} color={C.text} />
        </Pressable>
      </View>

      {/* 통계 카드 */}
      {statsLoading ? (
        <ActivityIndicator style={{ margin: 24 }} color={C.primary} />
      ) : (
        <View style={styles.statsCard}>
          {/* 신규 예약대기 */}
          <Pressable
            style={styles.pendingRow}
            onPress={() => router.push("/(tabs)/reservations" as any)}
          >
            <View style={styles.pendingLeft}>
              <View style={styles.pendingBadge}>
                <Text style={styles.pendingBadgeText}>{pendingCount}</Text>
              </View>
              <Text style={styles.pendingLabel}>신규 예약대기</Text>
            </View>
            <View style={styles.pendingRight}>
              <Text style={styles.pendingCheckText}>확인하기</Text>
              <Feather name="chevron-right" size={14} color={C.primary} />
            </View>
          </Pressable>

          <View style={styles.statsDivider} />

          {/* 진행 중 + 완료 */}
          <View style={styles.statsRow}>
            <View style={styles.statItem}>
              <View style={[styles.statDot, { backgroundColor: C.warning }]} />
              <Text style={styles.statLabel}>수선 진행 중</Text>
              <Text style={styles.statValue}>{stats?.inProgressCount ?? 0}건</Text>
            </View>
            <View style={styles.statDividerV} />
            <View style={styles.statItem}>
              <View style={[styles.statDot, { backgroundColor: C.primary }]} />
              <Text style={styles.statLabel}>수선 완료</Text>
              <Text style={styles.statValue}>{stats?.completedCount ?? 0}건</Text>
            </View>
          </View>
        </View>
      )}

      {/* 일정 관리 섹션 */}
      <View style={styles.calSection}>
        <Text style={styles.sectionTitle}>일정 관리</Text>

        {/* 캘린더 헤더 */}
        <View style={styles.calHeader}>
          <Pressable
            onPress={() => setCalendarMonth(new Date(calYear, calMon - 1, 1))}
            hitSlop={8}
          >
            <Feather name="chevron-left" size={20} color={C.text} />
          </Pressable>
          <Text style={styles.calMonthText}>
            {calYear}년 {calMon + 1}월
          </Text>
          <Pressable
            onPress={() => setCalendarMonth(new Date(calYear, calMon + 1, 1))}
            hitSlop={8}
          >
            <Feather name="chevron-right" size={20} color={C.text} />
          </Pressable>
        </View>

        {/* 요일 헤더 */}
        <View style={styles.calDaysRow}>
          {DAYS_KR.map((d, i) => (
            <Text
              key={d}
              style={[
                styles.calDayLabel,
                i === 0 && { color: C.danger },
                i === 6 && { color: C.info },
              ]}
            >
              {d}
            </Text>
          ))}
        </View>

        {/* 날짜 그리드 */}
        <View style={styles.calGrid}>
          {cells.map((day, idx) => {
            if (!day) return <View key={`e${idx}`} style={styles.calCell} />;
            const thisDate = new Date(calYear, calMon, day);
            const isSelected = toDateStr(thisDate) === selectedDateStr;
            const isToday = toDateStr(thisDate) === toDateStr(today);
            const dow = thisDate.getDay();
            return (
              <Pressable
                key={`d${day}`}
                style={styles.calCell}
                onPress={() => setSelectedDate(thisDate)}
              >
                <View
                  style={[
                    styles.calDayCircle,
                    isSelected && styles.calDaySelected,
                    isToday && !isSelected && styles.calDayToday,
                  ]}
                >
                  <Text
                    style={[
                      styles.calDayNum,
                      isSelected && { color: "#fff", fontFamily: "Inter_700Bold" },
                      isToday && !isSelected && { color: C.primary },
                      dow === 0 && !isSelected && { color: C.danger },
                      dow === 6 && !isSelected && { color: C.info },
                    ]}
                  >
                    {day}
                  </Text>
                </View>
              </Pressable>
            );
          })}
        </View>

        {/* 선택 날짜 정보 박스 */}
        <View style={styles.selectedDateBox}>
          <Text style={styles.selectedDateText}>
            {calMon + 1}월 {selectedDate.getDate()}일 ({DAYS_KR[selectedDate.getDay()]})
          </Text>
          <View style={styles.holidayRow}>
            <Text style={styles.holidayLabel}>휴무일로 지정</Text>
            <Switch
              value={schedule?.isHoliday ?? false}
              onValueChange={toggleHoliday}
              trackColor={{ false: C.border, true: C.primary }}
              thumbColor="#fff"
              disabled={scheduleMutation.isPending}
            />
          </View>
        </View>

        {/* 시간 슬롯 */}
        {!schedule?.isHoliday && (
          schedLoading ? (
            <ActivityIndicator color={C.primary} style={{ marginTop: 16 }} />
          ) : (
            <View style={styles.slotsSection}>
              <Text style={styles.slotPeriodLabel}>오전</Text>
              <View style={styles.slotsGrid}>
                {amSlots.map((slot) => {
                  const active = activeSlots.includes(slot);
                  return (
                    <Pressable
                      key={slot}
                      style={[styles.slotBtn, active && styles.slotBtnActive]}
                      onPress={() => toggleSlot(slot)}
                    >
                      <Text
                        style={[
                          styles.slotText,
                          active && styles.slotTextActive,
                        ]}
                      >
                        {formatSlot(slot)}
                      </Text>
                    </Pressable>
                  );
                })}
              </View>

              <Text style={[styles.slotPeriodLabel, { marginTop: 16 }]}>오후</Text>
              <View style={styles.slotsGrid}>
                {pmSlots.map((slot) => {
                  const active = activeSlots.includes(slot);
                  return (
                    <Pressable
                      key={slot}
                      style={[styles.slotBtn, active && styles.slotBtnActive]}
                      onPress={() => toggleSlot(slot)}
                    >
                      <Text
                        style={[
                          styles.slotText,
                          active && styles.slotTextActive,
                        ]}
                      >
                        {formatSlot(slot)}
                      </Text>
                    </Pressable>
                  );
                })}
              </View>
            </View>
          )
        )}
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: C.background },
  header: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    paddingHorizontal: 20,
    paddingVertical: 14,
    backgroundColor: "#fff",
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: C.border,
  },
  headerTitle: {
    fontSize: 20,
    fontFamily: "Inter_700Bold",
    color: C.text,
  },
  logoImg: {
    width: 90,
    height: 30,
  },
  bellBtn: { padding: 4 },

  statsCard: {
    margin: 16,
    borderRadius: 16,
    backgroundColor: "#fff",
    borderWidth: 1,
    borderColor: C.border,
    overflow: "hidden",
  },
  pendingRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 16,
    paddingVertical: 16,
  },
  pendingLeft: { flexDirection: "row", alignItems: "center", gap: 10 },
  pendingBadge: {
    minWidth: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: C.primary,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 8,
  },
  pendingBadgeText: {
    color: "#fff",
    fontSize: 14,
    fontFamily: "Inter_700Bold",
  },
  pendingLabel: {
    fontSize: 15,
    fontFamily: "Inter_600SemiBold",
    color: C.text,
  },
  pendingRight: { flexDirection: "row", alignItems: "center", gap: 2 },
  pendingCheckText: {
    fontSize: 13,
    fontFamily: "Inter_500Medium",
    color: C.primary,
  },
  statsDivider: { height: 1, backgroundColor: C.borderLight },
  statsRow: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 16,
    paddingVertical: 14,
  },
  statItem: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  statDot: { width: 8, height: 8, borderRadius: 4 },
  statLabel: {
    flex: 1,
    fontSize: 13,
    fontFamily: "Inter_400Regular",
    color: C.textSecondary,
  },
  statValue: {
    fontSize: 14,
    fontFamily: "Inter_700Bold",
    color: C.text,
  },
  statDividerV: {
    width: 1,
    height: 20,
    backgroundColor: C.borderLight,
    marginHorizontal: 12,
  },

  calSection: {
    backgroundColor: "#fff",
    margin: 16,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: C.border,
    padding: 16,
  },
  sectionTitle: {
    fontSize: 16,
    fontFamily: "Inter_700Bold",
    color: C.text,
    marginBottom: 16,
  },
  calHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: 12,
  },
  calMonthText: {
    fontSize: 15,
    fontFamily: "Inter_600SemiBold",
    color: C.text,
  },
  calDaysRow: { flexDirection: "row", marginBottom: 4 },
  calDayLabel: {
    width: "14.28%",
    textAlign: "center",
    fontSize: 12,
    fontFamily: "Inter_500Medium",
    color: C.textSecondary,
    paddingVertical: 4,
  },
  calGrid: { flexDirection: "row", flexWrap: "wrap" },
  calCell: {
    width: "14.28%",
    alignItems: "center",
    paddingVertical: 2,
  },
  calDayCircle: {
    width: 34,
    height: 34,
    borderRadius: 17,
    alignItems: "center",
    justifyContent: "center",
  },
  calDaySelected: { backgroundColor: C.primary },
  calDayToday: {
    borderWidth: 1,
    borderColor: C.primary,
  },
  calDayNum: {
    fontSize: 13,
    fontFamily: "Inter_400Regular",
    color: C.text,
  },

  selectedDateBox: {
    marginTop: 12,
    paddingTop: 12,
    borderTopWidth: 1,
    borderTopColor: C.borderLight,
  },
  selectedDateText: {
    fontSize: 14,
    fontFamily: "Inter_600SemiBold",
    color: C.text,
    marginBottom: 8,
  },
  holidayRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  holidayLabel: {
    fontSize: 14,
    fontFamily: "Inter_400Regular",
    color: C.text,
  },

  slotsSection: { marginTop: 16 },
  slotPeriodLabel: {
    fontSize: 12,
    fontFamily: "Inter_600SemiBold",
    color: C.textSecondary,
    marginBottom: 8,
    textTransform: "uppercase",
    letterSpacing: 0.5,
  },
  slotsGrid: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 8,
  },
  slotBtn: {
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: C.border,
    backgroundColor: "#fff",
  },
  slotBtnActive: {
    backgroundColor: C.primary,
    borderColor: C.primary,
  },
  slotText: {
    fontSize: 13,
    fontFamily: "Inter_500Medium",
    color: C.text,
  },
  slotTextActive: { color: "#fff" },
});
