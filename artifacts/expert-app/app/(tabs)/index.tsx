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

const LOGO = require("@/assets/images/logo.png");
const ICON_CHEVRON_RIGHT_GREEN = require("@/assets/images/icon-chevron-right-green.png");
const ICON_HOURGLASS = require("@/assets/images/icon-hourglass.png");
const ICON_CHECK_DONE = require("@/assets/images/icon-check-done.png");
const ICON_CHEVRON_LEFT = require("@/assets/images/icon-chevron-left.png");
const ICON_CHEVRON_RIGHT = require("@/assets/images/icon-chevron-right.png");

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

function generateTimeSlots(interval = 30): string[] {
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
  return `${displayH}:${String(m).padStart(2, "0")}`;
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

  const interval = schedule?.defaultConfig?.schedulingInterval ?? 30;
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
        <Image source={LOGO} style={styles.logoImg} resizeMode="contain" />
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
            <Text style={styles.pendingCountText}>
              신규 예약대기{" "}
              <Text style={styles.pendingCountNum}>{pendingCount}건</Text>
            </Text>
            <View style={styles.pendingRight}>
              <Text style={styles.pendingCheckText}>확인하기</Text>
              <Image
                source={ICON_CHEVRON_RIGHT_GREEN}
                style={styles.iconSmall}
                resizeMode="contain"
              />
            </View>
          </Pressable>

          <View style={styles.statsDivider} />

          {/* 수선 진행 중 */}
          <View style={styles.statRow}>
            <Image
              source={ICON_HOURGLASS}
              style={styles.statIcon}
              resizeMode="contain"
            />
            <Text style={styles.statLabel}>수선 진행 중</Text>
            <Text style={styles.statValue}>
              {stats?.inProgressCount ?? 0}건
            </Text>
          </View>

          <View style={styles.statRowDivider} />

          {/* 수선 완료 */}
          <View style={styles.statRow}>
            <Image
              source={ICON_CHECK_DONE}
              style={styles.statIcon}
              resizeMode="contain"
            />
            <Text style={styles.statLabel}>수선 완료</Text>
            <Text style={styles.statValue}>
              {stats?.completedCount ?? 0}건
            </Text>
          </View>
        </View>
      )}

      {/* 일정 섹션 */}
      <View style={styles.calSection}>
        <Text style={styles.sectionTitle}>일정을 설정해 주세요</Text>

        {/* 캘린더 헤더 */}
        <View style={styles.calHeader}>
          <Pressable
            onPress={() => setCalendarMonth(new Date(calYear, calMon - 1, 1))}
            hitSlop={12}
          >
            <Image
              source={ICON_CHEVRON_LEFT}
              style={styles.iconNav}
              resizeMode="contain"
            />
          </Pressable>
          <Text style={styles.calMonthText}>
            {calYear}년 {calMon + 1}월
          </Text>
          <Pressable
            onPress={() => setCalendarMonth(new Date(calYear, calMon + 1, 1))}
            hitSlop={12}
          >
            <Image
              source={ICON_CHEVRON_RIGHT}
              style={styles.iconNav}
              resizeMode="contain"
            />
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

        {/* 휴무일 지정 토글 */}
        <View style={styles.holidayRow}>
          <Text style={styles.holidayLabel}>해당일을 휴무일로 지정</Text>
          <Switch
            value={schedule?.isHoliday ?? false}
            onValueChange={toggleHoliday}
            trackColor={{ false: C.border, true: C.primary }}
            thumbColor="#fff"
            disabled={scheduleMutation.isPending}
          />
        </View>

        {/* 시간 슬롯 */}
        {!schedule?.isHoliday && (
          schedLoading ? (
            <ActivityIndicator color={C.primary} style={{ marginTop: 16 }} />
          ) : (
            <View style={styles.slotsSection}>
              {amSlots.length > 0 && (
                <>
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
                          <Text style={[styles.slotText, active && styles.slotTextActive]}>
                            {formatSlot(slot)}
                          </Text>
                        </Pressable>
                      );
                    })}
                  </View>
                </>
              )}

              {pmSlots.length > 0 && (
                <>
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
                          <Text style={[styles.slotText, active && styles.slotTextActive]}>
                            {formatSlot(slot)}
                          </Text>
                        </Pressable>
                      );
                    })}
                  </View>
                </>
              )}
            </View>
          )
        )}
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: "#FFFFFF" },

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
  logoImg: { width: 90, height: 30 },
  bellBtn: { padding: 4 },

  statsCard: {
    marginHorizontal: 20,
    marginTop: 16,
    borderRadius: 12,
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
    paddingVertical: 14,
  },
  pendingCountText: {
    fontSize: 15,
    fontFamily: "Inter_500Medium",
    color: C.text,
  },
  pendingCountNum: {
    fontFamily: "Inter_700Bold",
    color: C.primary,
  },
  pendingRight: { flexDirection: "row", alignItems: "center", gap: 4 },
  pendingCheckText: {
    fontSize: 13,
    fontFamily: "Inter_500Medium",
    color: C.primary,
  },
  iconSmall: { width: 14, height: 14 },

  statsDivider: { height: 1, backgroundColor: C.border },
  statRowDivider: {
    height: 1,
    backgroundColor: C.borderLight,
    marginLeft: 60,
  },

  statRow: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 16,
    paddingVertical: 14,
    gap: 12,
  },
  statIcon: { width: 32, height: 32 },
  statLabel: {
    flex: 1,
    fontSize: 14,
    fontFamily: "Inter_500Medium",
    color: C.text,
  },
  statValue: {
    fontSize: 15,
    fontFamily: "Inter_700Bold",
    color: C.text,
  },

  calSection: {
    marginTop: 24,
    paddingHorizontal: 20,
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
    paddingHorizontal: 4,
  },
  iconNav: { width: 20, height: 20 },
  calMonthText: {
    fontSize: 16,
    fontFamily: "Inter_700Bold",
    color: C.text,
  },
  calDaysRow: { flexDirection: "row", marginBottom: 4 },
  calDayLabel: {
    width: "14.28%",
    textAlign: "center",
    fontSize: 14,
    fontFamily: "Inter_600SemiBold",
    color: C.textSecondary,
    paddingVertical: 6,
  },
  calGrid: { flexDirection: "row", flexWrap: "wrap" },
  calCell: {
    width: "14.28%",
    alignItems: "center",
    paddingVertical: 3,
  },
  calDayCircle: {
    width: 36,
    height: 36,
    borderRadius: 18,
    alignItems: "center",
    justifyContent: "center",
  },
  calDaySelected: { backgroundColor: C.primary },
  calDayToday: { borderWidth: 1.5, borderColor: C.primary },
  calDayNum: {
    fontSize: 14,
    fontFamily: "Inter_400Regular",
    color: C.text,
  },

  holidayRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginTop: 16,
    paddingTop: 16,
    borderTopWidth: 1,
    borderTopColor: C.border,
  },
  holidayLabel: {
    fontSize: 15,
    fontFamily: "Inter_500Medium",
    color: C.text,
  },

  slotsSection: { marginTop: 20 },
  slotPeriodLabel: {
    fontSize: 13,
    fontFamily: "Inter_600SemiBold",
    color: C.textSecondary,
    marginBottom: 10,
  },
  slotsGrid: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 8,
  },
  slotBtn: {
    paddingHorizontal: 14,
    paddingVertical: 9,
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
