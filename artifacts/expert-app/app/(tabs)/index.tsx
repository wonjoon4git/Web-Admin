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
import { hs, vs, ms, useResponsive, DESKTOP_NAV_HEIGHT, CONTENT_MAX_WIDTH } from "@/utils/responsive";
import { getApiBaseUrl } from "@/utils/api";
import { InlineSectionPanel, SectionType } from "@/components/InlineSectionPanel";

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
  const [selectedSection, setSelectedSection] = useState<SectionType | null>(null);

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
    /* ── 대시보드 카드 (양쪽 모드에서 공통으로 사용) ── */
    const dashboardCards = (
      <>
        <Pressable
          style={[deskStyles.pendingCard, selectedSection === "pending" && deskStyles.pendingCardActive]}
          onPress={() => setSelectedSection(s => s === "pending" ? null : "pending")}
        >
          <View style={deskStyles.pendingTop}>
            <View style={deskStyles.pendingDot} />
            <Text style={deskStyles.pendingLabel}>신규 예약대기</Text>
          </View>
          <Text style={deskStyles.pendingCount}>{counts.pendingCount}<Text style={deskStyles.pendingUnit}>건</Text></Text>
          <Text style={deskStyles.pendingHint}>{selectedSection === "pending" ? "목록 닫기 ×" : "확인하기 →"}</Text>
        </Pressable>

        <View style={deskStyles.statRow}>
          <Pressable
            style={[deskStyles.statCard, selectedSection === "inProgress" && deskStyles.statCardActive]}
            onPress={() => setSelectedSection(s => s === "inProgress" ? null : "inProgress")}
          >
            <Image source={require("../../assets/images/expert-icon-hourglass.png")} style={deskStyles.statIcon} resizeMode="contain" />
            <Text style={deskStyles.statCount}>{counts.inProgressCount}</Text>
            <Text style={deskStyles.statLabel}>수선 진행 중</Text>
          </Pressable>
          <Pressable
            style={[deskStyles.statCard, selectedSection === "completed" && deskStyles.statCardActive]}
            onPress={() => setSelectedSection(s => s === "completed" ? null : "completed")}
          >
            <Image source={require("../../assets/images/expert-icon-check.png")} style={deskStyles.statIcon} resizeMode="contain" />
            <Text style={deskStyles.statCount}>{counts.completedCount}</Text>
            <Text style={deskStyles.statLabel}>수선 완료</Text>
          </Pressable>
        </View>

        <View style={deskStyles.divider} />

        {unreadCount > 0 && (
          <Pressable style={deskStyles.notifBanner} onPress={() => router.push("/notifications" as never)}>
            <View style={deskStyles.notifDot} />
            <Text style={deskStyles.notifTxt}>읽지 않은 알림 {unreadCount}개</Text>
            <Text style={deskStyles.notifArrow}>→</Text>
          </Pressable>
        )}
      </>
    );

    /* ── 섹션 패널 모드: 좌측 카드 + 우측 패널 (ScrollView 없음, full-height) ── */
    if (selectedSection) {
      return (
        <View
          style={{
            position: "fixed" as any,
            top: DESKTOP_NAV_HEIGHT,
            left: 0, right: 0, bottom: 0,
            zIndex: 5,
            display: isFocused ? "flex" : ("none" as any),
            backgroundColor: "#F5F6F8",
            flexDirection: "row" as any,
          }}
        >
          {/* 좌측: 대시보드 카드 (스크롤 가능) */}
          <ScrollView
            style={deskStyles.sectionModeLeftScroll}
            contentContainerStyle={deskStyles.sectionModeLeftContent}
            showsVerticalScrollIndicator={false}
          >
            <Text style={deskStyles.pageTitleSmall}>예약관리</Text>
            {dashboardCards}
          </ScrollView>

          {/* 우측: 인라인 섹션 패널 */}
          <View style={{ flex: 1, overflow: "hidden" as any }}>
            <InlineSectionPanel
              section={selectedSection}
              token={token}
              baseUrl={BASE_URL}
              onBack={() => setSelectedSection(null)}
            />
          </View>
        </View>
      );
    }

    /* ── 캘린더 모드: 기존 ScrollView 레이아웃 ── */
    return (
      <View
        style={{
          position: "fixed" as any,
          top: DESKTOP_NAV_HEIGHT,
          left: 0, right: 0, bottom: 0,
          zIndex: 5,
          display: isFocused ? "flex" : ("none" as any),
          backgroundColor: "#F5F6F8",
        }}
      >
        <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ flexGrow: 1 }}>
          <View style={deskStyles.outer}>
            <Text style={deskStyles.pageTitle}>예약관리</Text>

            <View style={deskStyles.twoCol}>
              {/* LEFT */}
              <View style={deskStyles.leftCol}>
                {dashboardCards}
              </View>

              {/* RIGHT: 캘린더 + 슬롯 */}
              <View style={deskStyles.rightCol}>
                <View style={deskStyles.calendarCard}>
                  {/* 월 네비게이션 */}
                  <View style={deskStyles.monthNav}>
                    <Pressable
                      onPress={prevMonth} hitSlop={12}
                      disabled={year === thisYearKST && month === thisMonthKST}
                    >
                      <Image
                        source={require("../../assets/images/expert-icon-chevron-left.png")}
                        style={[deskStyles.navArrow, {
                          tintColor: year === thisYearKST && month === thisMonthKST ? "#E0E0E0" : "#666",
                        } as any]}
                        resizeMode="contain"
                      />
                    </Pressable>
                    <Text style={deskStyles.monthLabel}>{year}년 {month + 1}월</Text>
                    <Pressable onPress={nextMonth} hitSlop={12}>
                      <Image
                        source={require("../../assets/images/expert-icon-chevron-right.png")}
                        style={[deskStyles.navArrow, { tintColor: "#666" } as any]}
                        resizeMode="contain"
                      />
                    </Pressable>
                  </View>

                  {/* 요일 헤더 */}
                  <View style={deskStyles.weekHeader}>
                    {["일", "월", "화", "수", "목", "금", "토"].map((d, i) => (
                      <Text key={d} style={[
                        deskStyles.weekDayLabel,
                        i === 0 && { color: "#E53935" },
                        i === 6 && { color: "#1565C0" },
                      ]}>{d}</Text>
                    ))}
                  </View>

                  {/* 달력 */}
                  {weeks.map((week, wi) => (
                    <View key={wi} style={deskStyles.weekRow}>
                      {week.map((day, di) => {
                        if (!day) return <View key={di} style={deskStyles.dayCell} />;
                        const selected = day === selectedDay;
                        const todayMark = isToday(day);
                        const past = isPastDay(day);
                        const isSun = di === 0;
                        const isSat = di === 6;
                        return (
                          <Pressable
                            key={di}
                            style={deskStyles.dayCell}
                            onPress={() => !past && setSelectedDay(day)}
                            disabled={past}
                          >
                            <View style={[deskStyles.dayInner, selected && deskStyles.daySelected]}>
                              <Text style={[
                                deskStyles.dayText,
                                past && deskStyles.dayTextPast,
                                !past && !selected && isSun && { color: "#E53935" },
                                !past && !selected && isSat && { color: "#1565C0" },
                                !past && todayMark && !selected && deskStyles.dayTextToday,
                                selected && deskStyles.dayTextSelected,
                              ]}>{day}</Text>
                            </View>
                            {todayMark && !selected && <View style={deskStyles.todayDot} />}
                          </Pressable>
                        );
                      })}
                    </View>
                  ))}
                </View>

                {/* 슬롯 영역 */}
                <View style={deskStyles.slotSection}>
                  <Text style={deskStyles.slotDateLabel}>
                    {month + 1}월 {selectedDay}일 일정
                  </Text>
                  {scheduleLoading || !configLoaded ? (
                    <ActivityIndicator color={PRIMARY} style={{ marginTop: 20 }} />
                  ) : isStructurallyClosedDay ? (
                    <View style={deskStyles.closedBox}>
                      <Text style={deskStyles.closedEmoji}>🚪</Text>
                      <Text style={deskStyles.closedTitle}>이날은 영업하지 않는 날이에요</Text>
                    </View>
                  ) : (
                    <>
                      <View style={deskStyles.holidayRow}>
                        <Text style={deskStyles.holidayLabel}>휴무일로 지정</Text>
                        <Switch
                          value={isHoliday}
                          onValueChange={toggleHoliday}
                          trackColor={{ false: "#D9D9D9", true: PRIMARY }}
                          thumbColor="#ffffff"
                          ios_backgroundColor="#D9D9D9"
                        />
                      </View>
                      {!isHoliday && (
                        <View style={{ gap: 12 }}>
                          <Text style={deskStyles.slotsHint}>초록 슬롯을 눌러 예약을 차단할 수 있어요</Text>
                          {morningSlots.length > 0 && (
                            <>
                              <Text style={deskStyles.periodLabel}>오전</Text>
                              <View style={deskStyles.slotsGrid} onLayout={onGridLayout}>
                                {morningSlots.map(renderSlot)}
                              </View>
                            </>
                          )}
                          {afternoonSlots.length > 0 && (
                            <>
                              <Text style={[deskStyles.periodLabel, { marginTop: 4 }]}>오후</Text>
                              <View style={deskStyles.slotsGrid}>
                                {afternoonSlots.map(renderSlot)}
                              </View>
                            </>
                          )}
                        </View>
                      )}
                    </>
                  )}
                </View>
              </View>
            </View>
          </View>
          <View style={{ height: 60 }} />
        </ScrollView>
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

const deskStyles = StyleSheet.create({
  outer: {
    alignSelf: "center",
    width: "100%",
    maxWidth: CONTENT_MAX_WIDTH,
    paddingHorizontal: 40,
    paddingTop: 36,
  },
  pageTitle: { fontSize: 26, fontWeight: "800", color: "#131415", marginBottom: 28 },
  twoCol: { flexDirection: "row", gap: 28, alignItems: "flex-start" },
  leftCol: { width: 320, flexShrink: 0, gap: 16 },
  rightCol: { flex: 1, overflow: "hidden" as any },

  /* 섹션 패널 모드 — 좌측 고정 컬럼 */
  sectionModeLeftScroll: {
    width: 360,
    flexShrink: 0,
    borderRightWidth: 1,
    borderRightColor: "#EBEBEB",
    backgroundColor: "#F5F6F8",
  },
  sectionModeLeftContent: {
    padding: 24,
    gap: 16,
    paddingBottom: 40,
  },
  pageTitleSmall: {
    fontSize: 20,
    fontWeight: "800",
    color: "#131415",
    marginBottom: 4,
  },

  /* 신규 예약 하이라이트 카드 */
  pendingCard: {
    backgroundColor: PRIMARY,
    borderRadius: 20,
    padding: 24,
    gap: 8,
    shadowColor: PRIMARY,
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 12,
  },
  pendingCardActive: {
    backgroundColor: "#1A9248",
    shadowOpacity: 0.15,
  },
  pendingTop: { flexDirection: "row", alignItems: "center", gap: 8 },
  pendingDot: { width: 8, height: 8, borderRadius: 4, backgroundColor: "rgba(255,255,255,0.7)" },
  pendingLabel: { fontSize: 14, fontWeight: "600", color: "rgba(255,255,255,0.85)" },
  pendingCount: { fontSize: 40, fontWeight: "900", color: "#fff", lineHeight: 48 },
  pendingUnit: { fontSize: 20, fontWeight: "600", color: "rgba(255,255,255,0.85)" },
  pendingHint: { fontSize: 13, color: "rgba(255,255,255,0.7)", fontWeight: "500" },

  /* 진행중 + 완료 2열 */
  statRow: { flexDirection: "row", gap: 12 },
  statCard: {
    flex: 1,
    backgroundColor: "#fff",
    borderRadius: 16,
    borderWidth: 1,
    borderColor: "#EBEBEB",
    padding: 20,
    alignItems: "center",
    gap: 6,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.05,
    shadowRadius: 6,
  },
  statCardActive: {
    borderColor: PRIMARY,
    borderWidth: 2,
    backgroundColor: "#F0FBF4",
  },
  statIcon: { width: 32, height: 32, marginBottom: 4 },
  statCount: { fontSize: 28, fontWeight: "800", color: "#131415" },
  statLabel: { fontSize: 13, color: "#888", fontWeight: "500" },

  divider: { height: 1, backgroundColor: "#E8E9EB" },

  notifBanner: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    backgroundColor: "#FFF8E7",
    borderRadius: 12,
    padding: 14,
    borderWidth: 1,
    borderColor: "#FFE58F",
  },
  notifDot: { width: 8, height: 8, borderRadius: 4, backgroundColor: "#FFA500" },
  notifTxt: { flex: 1, fontSize: 14, fontWeight: "600", color: "#7A5A00" },
  notifArrow: { fontSize: 16, color: "#FFA500" },

  /* 캘린더 카드 */
  calendarCard: {
    backgroundColor: "#fff",
    borderRadius: 20,
    borderWidth: 1,
    borderColor: "#EBEBEB",
    padding: 24,
    marginBottom: 16,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.05,
    shadowRadius: 8,
  },
  monthNav: {
    flexDirection: "row", alignItems: "center", justifyContent: "center",
    marginBottom: 20, gap: 24,
  },
  navArrow: { width: 10, height: 16 },
  monthLabel: { fontSize: 17, fontWeight: "700", color: "#111" },
  weekHeader: { flexDirection: "row", marginBottom: 8 },
  weekDayLabel: { flex: 1, textAlign: "center", fontSize: 13, fontWeight: "600", color: "#999" },
  weekRow: { flexDirection: "row" },
  dayCell: { flex: 1, alignItems: "center", justifyContent: "center", paddingVertical: 5 },
  dayInner: { width: 36, height: 36, borderRadius: 18, alignItems: "center", justifyContent: "center" },
  daySelected: { backgroundColor: PRIMARY },
  dayText: { fontSize: 14, fontWeight: "500", color: "#111" },
  dayTextPast: { color: "#D0D0D0" },
  dayTextToday: { color: PRIMARY, fontWeight: "700" },
  dayTextSelected: { color: "#fff", fontWeight: "700" },
  todayDot: {
    position: "absolute", bottom: 3,
    width: 4, height: 4, borderRadius: 2, backgroundColor: PRIMARY,
  },

  /* 슬롯 */
  slotSection: {
    backgroundColor: "#fff",
    borderRadius: 20,
    borderWidth: 1,
    borderColor: "#EBEBEB",
    padding: 24,
    gap: 12,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.05,
    shadowRadius: 8,
  },
  slotDateLabel: { fontSize: 16, fontWeight: "700", color: "#111", marginBottom: 4 },
  closedBox: { alignItems: "center", paddingVertical: 32, gap: 8 },
  closedEmoji: { fontSize: 32 },
  closedTitle: { fontSize: 15, color: "#999", textAlign: "center" },
  holidayRow: {
    flexDirection: "row", alignItems: "center", justifyContent: "space-between",
    paddingVertical: 8,
  },
  holidayLabel: { fontSize: 15, fontWeight: "500", color: "#111" },
  slotsHint: { fontSize: 12, color: "#AAAAAA" },
  periodLabel: { fontSize: 14, fontWeight: "600", color: "#555" },
  slotsGrid: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
});
