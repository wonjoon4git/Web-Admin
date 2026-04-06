import React, { useCallback, useEffect, useState } from "react";
import {
  ActivityIndicator,
  Image,
  LayoutChangeEvent,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useBottomTabBarHeight } from "@react-navigation/bottom-tabs";
import { router, useFocusEffect } from "expo-router";
import { useAuth } from "@/contexts/AuthContext";
import { useNotifications } from "@/contexts/NotificationContext";
import { hs, vs, ms, useResponsive, DESKTOP_NAV_HEIGHT } from "@/utils/responsive";
import { getApiBaseUrl } from "@/utils/api";

const PRIMARY = "#2DB25E";
const SUNDAY_COLOR = "#E53935";
const SATURDAY_COLOR = "#1565C0";


const BASE_URL = getApiBaseUrl();

/* ─────────────────── Types ─────────────────── */
interface DashboardCounts {
  pendingCount: number;
  inProgressCount: number;
  completedCount: number;
}

interface BusinessConfig {
  schedulingInterval: number | null;
  businessHoursJson: Record<string, unknown> | null;
}

interface DaySchedule {
  isHoliday: boolean;
  availableSlots: string[] | null;
}

/* ─────────────────── Helpers ─────────────────── */
function pad2(n: number): string {
  return String(n).padStart(2, "0");
}

function toDateKey(y: number, m: number, d: number): string {
  return `${y}-${pad2(m + 1)}-${pad2(d)}`;
}

type DayHours = { open?: string | null; close?: string | null; closed?: boolean };

function getBusinessHours(
  bh: Record<string, unknown>,
  weekday: number   // 0 = Sun … 6 = Sat
): DayHours | null {
  if (weekday === 0) return (bh.sunday as DayHours) ?? null;
  if (weekday === 6) return (bh.saturday as DayHours) ?? null;
  const idx = weekday; // 1=Mon … 5=Fri
  if (bh.weekdayMode === "different") {
    const keys = ["", "monday", "tuesday", "wednesday", "thursday", "friday"];
    return (bh[keys[idx]] as DayHours) ?? null;
  }
  return (bh.weekdays as DayHours) ?? null;
}

function computeDefaultSlots(
  y: number, m: number, d: number,
  config: BusinessConfig
): string[] {
  if (!config.businessHoursJson || !config.schedulingInterval) return [];

  const bh = config.businessHoursJson;
  const weekday = new Date(y, m, d).getDay();
  const dh = getBusinessHours(bh, weekday);

  if (!dh || dh.closed || !dh.open || !dh.close) return [];

  const toMin = (t: string) => {
    const [h, mn] = t.split(":").map(Number);
    return h * 60 + mn;
  };

  const openMin = toMin(dh.open);
  const closeMin = toMin(dh.close);
  const interval = config.schedulingInterval;

  let breakStart = -1, breakEnd = -1;
  const bt = bh.breakTime as { enabled?: boolean; start?: string; end?: string } | undefined;
  if (bt?.enabled && bt.start && bt.end) {
    breakStart = toMin(bt.start);
    breakEnd = toMin(bt.end);
  }

  const slots: string[] = [];
  for (let t = openMin; t <= closeMin; t += interval) {
    if (breakStart >= 0 && t >= breakStart && t < breakEnd) continue;
    slots.push(`${pad2(Math.floor(t / 60))}:${pad2(t % 60)}`);
  }
  return slots;
}

function displaySlot(s: string): string {
  const h = parseInt(s.split(":")[0], 10);
  const mn = parseInt(s.split(":")[1], 10);
  const ampm = h < 12 ? "오전" : "오후";
  const h12 = h === 0 ? 12 : h > 12 ? h - 12 : h;
  return `${ampm} ${h12}:${pad2(mn)}`;
}

/* ─────────────────── Screen ─────────────────── */
export default function ReservationsScreen() {
  /* nowKST: 한국 표준시(UTC+9) 기준 현재 시각 */
  const nowKST = new Date(new Date().toLocaleString("en-US", { timeZone: "Asia/Seoul" }));
  const { token } = useAuth();
  const { unreadCount } = useNotifications();
  const rawTabBarHeight = useBottomTabBarHeight();
  const { isDesktop } = useResponsive();
  const tabBarHeight = isDesktop ? 0 : rawTabBarHeight;

  const [isFocused, setIsFocused] = useState(true);
  useFocusEffect(
    useCallback(() => {
      setIsFocused(true);
      return () => setIsFocused(false);
    }, [])
  );

  const [year, setYear] = useState(nowKST.getFullYear());
  const [month, setMonth] = useState(nowKST.getMonth());
  const [selectedDay, setSelectedDay] = useState(nowKST.getDate());

  const [counts, setCounts] = useState<DashboardCounts>({ pendingCount: 0, inProgressCount: 0, completedCount: 0 });
  const [businessConfig, setBusinessConfig] = useState<BusinessConfig | null>(null);
  const [daySchedule, setDaySchedule] = useState<DaySchedule | null>(null);
  const [scheduleLoading, setScheduleLoading] = useState(false);
  const [configLoaded, setConfigLoaded] = useState(false);
  const [gridW, setGridW] = useState(0);
  const slotW = gridW > 0 ? Math.floor((gridW - hs(8) * 2) / 3) : 100;
  const onGridLayout = (e: LayoutChangeEvent) => setGridW(e.nativeEvent.layout.width);

  /* Dashboard counts — reload on focus */
  useFocusEffect(useCallback(() => {
    if (!token) return;
    void (async () => {
      try {
        const res = await fetch(`${BASE_URL}/expert/dashboard`, {
          headers: { Authorization: `Bearer ${token}` },
        });
        if (res.ok) setCounts(await res.json() as DashboardCounts);
      } catch { /* ignore */ }
    })();
  }, [token]));

  /* Business config — load once */
  useEffect(() => {
    if (!token) return;
    void (async () => {
      try {
        const res = await fetch(`${BASE_URL}/expert/business-hours`, {
          headers: { Authorization: `Bearer ${token}` },
        });
        if (res.ok) {
          const data = await res.json() as BusinessConfig;
          setBusinessConfig(data);
        }
      } catch { /* ignore */ } finally {
        setConfigLoaded(true);
      }
    })();
  }, [token]);

  /* Schedule — reload when date changes */
  useEffect(() => {
    if (!token) return;
    const dateKey = toDateKey(year, month, selectedDay);
    setScheduleLoading(true);
    setDaySchedule(null);
    void (async () => {
      try {
        const res = await fetch(`${BASE_URL}/expert/schedule/${dateKey}`, {
          headers: { Authorization: `Bearer ${token}` },
        });
        if (res.ok) {
          const data = await res.json() as {
            isHoliday?: boolean;
            availableSlots?: string[] | null;
            defaultConfig?: BusinessConfig;
          };
          /* Use defaultConfig from schedule endpoint if config not yet loaded */
          if (data.defaultConfig && !businessConfig) {
            setBusinessConfig(data.defaultConfig);
            setConfigLoaded(true);
          }
          setDaySchedule({
            isHoliday: data.isHoliday ?? false,
            availableSlots: data.availableSlots ?? null,
          });
        }
      } catch { /* ignore */ } finally {
        setScheduleLoading(false);
      }
    })();
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [year, month, selectedDay, token]);

  /* ── Derived state ── */
  const dateKey = toDateKey(year, month, selectedDay);
  const defaultSlots = businessConfig
    ? computeDefaultSlots(year, month, selectedDay, businessConfig)
    : [];
  const isStructurallyClosedDay = configLoaded && defaultSlots.length === 0;
  const isHoliday = daySchedule?.isHoliday ?? false;

  /* Effective available slots */
  const effectiveSet = new Set(
    daySchedule?.availableSlots != null
      ? daySchedule.availableSlots
      : defaultSlots
  );

  const morningSlots = defaultSlots.filter(s => parseInt(s.split(":")[0], 10) < 12);
  const afternoonSlots = defaultSlots.filter(s => parseInt(s.split(":")[0], 10) >= 12);

  /* ── Slot & holiday toggles ── */
  const saveSchedule = (update: Partial<DaySchedule>) => {
    void fetch(`${BASE_URL}/expert/schedule/${dateKey}`, {
      method: "PATCH",
      headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
      body: JSON.stringify(update),
    });
  };

  const toggleHoliday = (val: boolean) => {
    const updated: DaySchedule = { isHoliday: val, availableSlots: daySchedule?.availableSlots ?? null };
    setDaySchedule(updated);
    saveSchedule({ isHoliday: val });
  };

  const toggleSlot = (slot: string) => {
    const current: string[] =
      daySchedule?.availableSlots != null ? daySchedule.availableSlots : defaultSlots;

    let next: string[];
    if (current.includes(slot)) {
      /* block this slot */
      next = current.filter(s => s !== slot);
    } else {
      /* unblock — reinsert in original order */
      const reopened = new Set([...current, slot]);
      next = defaultSlots.filter(s => reopened.has(s));
    }

    const updated: DaySchedule = { isHoliday: daySchedule?.isHoliday ?? false, availableSlots: next };
    setDaySchedule(updated);
    saveSchedule({ availableSlots: next });
  };

  /* ── Calendar ── */
  const firstWeekDay = new Date(year, month, 1).getDay();
  const daysInMonth = new Date(year, month + 1, 0).getDate();
  const todayKST = nowKST.getDate();
  const thisMonthKST = nowKST.getMonth();
  const thisYearKST = nowKST.getFullYear();

  const isToday = (d: number) =>
    d === todayKST && month === thisMonthKST && year === thisYearKST;

  /** 현재 뷰의 day가 오늘(KST) 이전인지 여부 */
  const isPastDay = (d: number): boolean => {
    if (year < thisYearKST) return true;
    if (year === thisYearKST && month < thisMonthKST) return true;
    if (year === thisYearKST && month === thisMonthKST && d < todayKST) return true;
    return false;
  };

  /** 선택된 날이 오늘인지 */
  const isSelectedToday =
    year === thisYearKST && month === thisMonthKST && selectedDay === todayKST;

  /** 오늘 선택 시 현재 KST 시각 이전의 슬롯인지 */
  const nowHHMM = `${pad2(nowKST.getHours())}:${pad2(nowKST.getMinutes())}`;
  const isPastSlot = (slot: string): boolean => isSelectedToday && slot < nowHHMM;

  /** 이전 달 이동 — 현재 달보다 과거로 못 가게 막음 */
  const prevMonth = () => {
    if (year === thisYearKST && month === thisMonthKST) return;
    let newYear = year, newMonth = month;
    if (month === 0) { newYear = year - 1; newMonth = 11; } else newMonth = month - 1;
    setYear(newYear);
    setMonth(newMonth);
    /* 현재 달로 돌아오면 오늘 날짜를 선택 */
    if (newYear === thisYearKST && newMonth === thisMonthKST) {
      setSelectedDay(todayKST);
    } else {
      setSelectedDay(1);
    }
  };
  const nextMonth = () => {
    if (month === 11) { setYear(y => y + 1); setMonth(0); } else setMonth(m => m + 1);
    setSelectedDay(1);
  };

  const calendarCells: (number | null)[] = [
    ...Array(firstWeekDay).fill(null),
    ...Array.from({ length: daysInMonth }, (_, i) => i + 1),
  ];
  while (calendarCells.length % 7 !== 0) calendarCells.push(null);
  const weeks: (number | null)[][] = [];
  for (let i = 0; i < calendarCells.length; i += 7) weeks.push(calendarCells.slice(i, i + 7));

  /* ── Slot renderer ── */
  const renderSlot = (slot: string) => {
    const active = effectiveSet.has(slot);
    const past = isPastSlot(slot);
    return (
      <Pressable
        key={slot}
        onPress={() => !past && toggleSlot(slot)}
        disabled={past}
        style={[
          styles.slot, { width: slotW },
          past ? styles.slotPast : active ? styles.slotActive : styles.slotInactive,
        ]}
      >
        <Text style={[
          styles.slotText,
          past ? styles.slotTextPast : active ? styles.slotTextActive : styles.slotTextInactive,
        ]}>
          {displaySlot(slot)}
        </Text>
      </Pressable>
    );
  };

  /* ── Render ── */
  const content = (
    <SafeAreaView style={[styles.container, isDesktop && { paddingTop: 0 }]} edges={isDesktop ? [] : ["top"]}>
      {!isDesktop && (
        <View style={styles.header}>
          <Image
            source={require("../../assets/images/expert-logo.png")}
            style={styles.logo}
            resizeMode="contain"
          />
          <Pressable hitSlop={8} onPress={() => router.push("/notifications" as never)}>
            <View>
              <Image
                source={require("../../assets/images/expert-icon-bell.png")}
                style={styles.bellIcon}
                resizeMode="contain"
              />
              {unreadCount > 0 && (
                <View style={styles.badge}>
                  <Text style={styles.badgeText}>{unreadCount > 99 ? "99+" : String(unreadCount)}</Text>
                </View>
              )}
            </View>
          </Pressable>
        </View>
      )}

      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={[styles.scroll, { paddingBottom: tabBarHeight + 24 }]}>
        {/* Dashboard Card */}
        <View style={styles.card}>
          <View style={styles.cardTopRow}>
            <Text style={styles.cardTitle}>
              신규 예약대기{" "}
              <Text style={styles.cardCount}>{counts.pendingCount}건</Text>
            </Text>
            <Pressable onPress={() => router.push("/pending-reservations" as never)}>
              <Text style={styles.confirmText}>확인하기 {">"}</Text>
            </Pressable>
          </View>
          <View style={styles.cardDivider} />
          <Pressable style={styles.cardRow} onPress={() => router.push("/in-progress" as never)}>
            <Image
              source={require("../../assets/images/expert-icon-hourglass.png")}
              style={styles.rowIcon}
              resizeMode="contain"
            />
            <Text style={styles.rowLabel}>수선 진행 중</Text>
            <Text style={styles.rowCount}>{counts.inProgressCount}건</Text>
          </Pressable>
          <Pressable style={styles.cardRow} onPress={() => router.push("/completed-repairs" as never)}>
            <Image
              source={require("../../assets/images/expert-icon-check.png")}
              style={styles.rowIcon}
              resizeMode="contain"
            />
            <Text style={styles.rowLabel}>수선 완료</Text>
            <Text style={styles.rowCount}>{counts.completedCount}건</Text>
          </Pressable>
        </View>

        <Text style={styles.sectionTitle}>일정을 설정해 주세요</Text>

        {/* Calendar */}
        <View style={styles.calendarBox}>
          <View style={styles.monthNav}>
            <Pressable
              onPress={prevMonth}
              hitSlop={12}
              disabled={year === thisYearKST && month === thisMonthKST}
            >
              <Image
                source={require("../../assets/images/expert-icon-chevron-left.png")}
                style={[
                  styles.navArrow,
                  { tintColor: year === thisYearKST && month === thisMonthKST ? "#E0E0E0" : "#BDBDBD" },
                ]}
                resizeMode="contain"
              />
            </Pressable>
            <Text style={styles.monthLabel}>{year}년 {month + 1}월</Text>
            <Pressable onPress={nextMonth} hitSlop={12}>
              <Image
                source={require("../../assets/images/expert-icon-chevron-right.png")}
                style={[styles.navArrow, { tintColor: "#BDBDBD" }]}
                resizeMode="contain"
              />
            </Pressable>
          </View>

          <View style={styles.weekHeader}>
            {["일", "월", "화", "수", "목", "금", "토"].map((d, i) => (
              <Text
                key={d}
                style={[
                  styles.weekDayLabel,
                  i === 0 && { color: SUNDAY_COLOR },
                  i === 6 && { color: SATURDAY_COLOR },
                ]}
              >
                {d}
              </Text>
            ))}
          </View>

          {weeks.map((week, wi) => (
            <View key={wi} style={styles.weekRow}>
              {week.map((day, di) => {
                if (!day) return <View key={di} style={styles.dayCell} />;
                const selected = day === selectedDay;
                const todayMark = isToday(day);
                const past = isPastDay(day);
                const isSun = di === 0;
                const isSat = di === 6;
                return (
                  <Pressable
                    key={di}
                    style={styles.dayCell}
                    onPress={() => !past && setSelectedDay(day)}
                    disabled={past}
                  >
                    <View style={[styles.dayInner, selected && styles.daySelected]}>
                      <Text style={[
                        styles.dayText,
                        past && styles.dayTextPast,
                        !past && !selected && isSun && { color: SUNDAY_COLOR },
                        !past && !selected && isSat && { color: SATURDAY_COLOR },
                        !past && todayMark && !selected && styles.dayTextToday,
                        selected && styles.dayTextSelected,
                      ]}>
                        {day}
                      </Text>
                    </View>
                    {todayMark && !selected && <View style={styles.todayDot} />}
                  </Pressable>
                );
              })}
            </View>
          ))}
        </View>

        {/* Below calendar */}
        {scheduleLoading || !configLoaded ? (
          <ActivityIndicator color={PRIMARY} style={{ marginTop: 28 }} />
        ) : isStructurallyClosedDay ? (
          /* 영업시간상 영업 안 하는 날 */
          <View style={styles.closedBox}>
            <Text style={styles.closedEmoji}>🚪</Text>
            <Text style={styles.closedTitle}>이날은 영업하지 않는 날이에요</Text>
            <Text style={styles.closedSub}>영업시간 설정에서 요일 정보를 변경하세요</Text>
          </View>
        ) : (
          <>
            {/* 휴무일 토글 */}
            <View style={styles.toggleRow}>
              <View>
                <Text style={styles.toggleLabel}>해당일을 휴무일로 지정</Text>
                {isHoliday && (
                  <Text style={styles.toggleSub}>이날은 예약을 받지 않아요</Text>
                )}
              </View>
              <Switch
                value={isHoliday}
                onValueChange={toggleHoliday}
                trackColor={{ false: "#D9D9D9", true: PRIMARY }}
                thumbColor="#ffffff"
                ios_backgroundColor="#D9D9D9"
              />
            </View>

            {!isHoliday && (
              <View style={styles.slotsSection}>
                <Text style={styles.slotsHint}>
                  초록 슬롯을 눌러 예약을 차단할 수 있어요
                </Text>
                {morningSlots.length > 0 && (
                  <>
                    <Text style={styles.periodLabel}>오전</Text>
                    <View style={styles.slotsGrid} onLayout={onGridLayout}>
                      {morningSlots.map(renderSlot)}
                    </View>
                  </>
                )}
                {afternoonSlots.length > 0 && (
                  <>
                    <Text style={[styles.periodLabel, { marginTop: 16 }]}>오후</Text>
                    <View style={styles.slotsGrid}>
                      {afternoonSlots.map(renderSlot)}
                    </View>
                  </>
                )}
              </View>
            )}
          </>
        )}
      </ScrollView>
    </SafeAreaView>
  );

  if (isDesktop) {
    return (
      <View
        style={{
          position: "fixed" as any,
          top: DESKTOP_NAV_HEIGHT,
          left: 0,
          right: 0,
          bottom: 0,
          zIndex: 5,
          display: isFocused ? "flex" : ("none" as any),
          backgroundColor: "#fff",
        }}
      >
        {content}
      </View>
    );
  }

  return content;
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: "#fff" },

  header: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: hs(20),
    paddingVertical: vs(14),
    backgroundColor: "#fff",
  },
  logo: { width: hs(72), height: vs(28) },
  bellIcon: { width: hs(22), height: hs(22) },
  badge: {
    position: "absolute",
    top: -vs(5),
    right: -hs(6),
    minWidth: hs(16),
    height: hs(16),
    borderRadius: hs(8),
    backgroundColor: "#FF3B30",
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: hs(3),
  },
  badgeText: { fontSize: ms(10), color: "#fff", fontWeight: "700" },

  scroll: { paddingBottom: vs(40) },

  /* Dashboard card */
  card: {
    marginHorizontal: hs(20),
    marginTop: vs(4),
    marginBottom: vs(24),
    backgroundColor: "#F5F5F5",
    borderRadius: hs(12),
    padding: hs(16),
  },
  cardTopRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: vs(12),
  },
  cardTitle: { fontSize: ms(15), fontWeight: "500", color: "#111" },
  cardCount: { fontWeight: "700" },
  confirmText: { fontSize: ms(13), color: PRIMARY, fontWeight: "500" },
  cardDivider: { height: 1, backgroundColor: "#E0E0E0", marginBottom: vs(12) },
  cardRow: { flexDirection: "row", alignItems: "center", paddingVertical: vs(8) },
  rowIcon: { width: hs(28), height: hs(28), marginRight: hs(10) },
  rowLabel: { flex: 1, fontSize: ms(15), color: "#333" },
  rowCount: { fontSize: ms(15), fontWeight: "700", color: "#111" },

  sectionTitle: {
    fontSize: ms(20), fontWeight: "700", color: "#111",
    marginHorizontal: hs(20), marginBottom: vs(16),
  },

  /* Calendar */
  calendarBox: { marginHorizontal: hs(20), marginBottom: vs(8) },
  monthNav: {
    flexDirection: "row", alignItems: "center", justifyContent: "center",
    marginBottom: vs(16), gap: hs(20),
  },
  navArrow: { width: hs(8), height: vs(14) },
  monthLabel: { fontSize: ms(15), fontWeight: "600", color: "#111" },
  weekHeader: { flexDirection: "row", marginBottom: vs(4) },
  weekDayLabel: {
    flex: 1, textAlign: "center",
    fontSize: ms(13), fontWeight: "500", color: "#666",
  },
  weekRow: { flexDirection: "row" },
  dayCell: {
    flex: 1, alignItems: "center", justifyContent: "center",
    paddingVertical: vs(4),
  },
  dayInner: {
    width: hs(34), height: hs(34),
    alignItems: "center", justifyContent: "center",
    borderRadius: hs(17),
  },
  daySelected: { backgroundColor: PRIMARY },
  dayText: { fontSize: ms(14), color: "#111", fontWeight: "400" },
  dayTextToday: { color: PRIMARY, fontWeight: "700" },
  dayTextSelected: { color: "#fff", fontWeight: "600" },
  dayTextPast: { color: "#D0D0D0" },
  todayDot: {
    width: hs(4), height: hs(4), borderRadius: hs(2), backgroundColor: PRIMARY,
    marginTop: vs(2),
  },

  /* Closed day */
  closedBox: {
    marginHorizontal: hs(20), marginTop: vs(20), padding: hs(24),
    backgroundColor: "#F5F6F8", borderRadius: hs(14),
    alignItems: "center", gap: vs(6),
  },
  closedEmoji: { fontSize: ms(28) },
  closedTitle: { fontSize: ms(15), fontWeight: "600", color: "#333" },
  closedSub: { fontSize: ms(13), color: "#999", textAlign: "center" },

  /* Holiday toggle */
  toggleRow: {
    flexDirection: "row", alignItems: "center",
    justifyContent: "space-between",
    marginHorizontal: hs(20), paddingVertical: vs(16),
    borderTopWidth: 1, borderTopColor: "#F0F0F0", marginTop: vs(8),
  },
  toggleLabel: { fontSize: ms(15), color: "#111", fontWeight: "500" },
  toggleSub: { fontSize: ms(12), color: "#999", marginTop: vs(2) },

  /* Slots */
  slotsSection: {
    marginHorizontal: hs(20),
    marginTop: vs(16),
    paddingTop: vs(16),
    borderTopWidth: 1,
    borderTopColor: "#F0F0F0",
  },
  slotsHint: { fontSize: ms(12), color: "#AAAAAA", marginBottom: vs(14) },
  periodLabel: {
    fontSize: ms(14), fontWeight: "600", color: "#555", marginBottom: vs(10),
  },
  slotsGrid: { flexDirection: "row", flexWrap: "wrap", gap: hs(8) },
  slot: {
    height: vs(44), borderRadius: hs(10),
    alignItems: "center", justifyContent: "center",
  },
  slotActive: { backgroundColor: PRIMARY },
  slotInactive: { backgroundColor: "#F0F1F3" },
  slotPast: { backgroundColor: "#F5F5F5" },
  slotText: { fontSize: ms(13), fontWeight: "500" },
  slotTextActive: { color: "#fff" },
  slotTextInactive: { color: "#AAAAAA" },
  slotTextPast: { color: "#D0D0D0", textDecorationLine: "line-through" },
});
