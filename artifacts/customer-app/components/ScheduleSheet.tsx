import React, { useState, useCallback, useMemo, useEffect } from "react";
import {
  View,
  Text,
  StyleSheet,
  Pressable,
  ScrollView,
  Modal,
  ActivityIndicator,
  useWindowDimensions,
  Platform,
} from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { ms, hs, vs } from "@/lib/scale";
import { PngIcon } from "./PngIcon";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { apiFetch } from "@/lib/api";
import { useResponsive } from "@/lib/responsive";

const PRIMARY = "#2DB25E";
const DAY_NAMES = ["일", "월", "화", "수", "목", "금", "토"] as const;

type DayHours = { open?: string | null; close?: string | null; closed?: boolean };

interface ExpertConfig {
  businessHoursJson: Record<string, unknown> | null;
  schedulingInterval: number | null;
}

interface DayScheduleInfo {
  isHoliday: boolean;
  availableSlots: string[] | null;
  businessHoursJson: Record<string, unknown> | null;
  schedulingInterval: number | null;
}

function pad2(n: number): string {
  return String(n).padStart(2, "0");
}

function toDateKey(d: Date): string {
  return `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}`;
}

function formatDateLabel(d: Date): string {
  const yy = String(d.getFullYear()).slice(2);
  const m = d.getMonth() + 1;
  const day = d.getDate();
  const dow = DAY_NAMES[d.getDay()];
  return `${yy}년 ${m}월 ${day}일(${dow})`;
}

function getDaysInMonth(year: number, month: number) {
  return new Date(year, month + 1, 0).getDate();
}

function getFirstDayOfMonth(year: number, month: number) {
  return new Date(year, month, 1).getDay();
}

/* Build calendar as rows of 7 cells each to avoid floating-point width issues */
function buildCalendarRows(year: number, month: number): (number | null)[][] {
  const totalDays = getDaysInMonth(year, month);
  const firstDow = getFirstDayOfMonth(year, month);
  const flat: (number | null)[] = [];
  for (let i = 0; i < firstDow; i++) flat.push(null);
  for (let d = 1; d <= totalDays; d++) flat.push(d);
  while (flat.length % 7 !== 0) flat.push(null);
  const rows: (number | null)[][] = [];
  for (let i = 0; i < flat.length; i += 7) {
    rows.push(flat.slice(i, i + 7));
  }
  return rows;
}

function getDayHours(bh: Record<string, unknown>, weekday: number): DayHours | null {
  if (weekday === 0) return (bh.sunday as DayHours) ?? null;
  if (weekday === 6) return (bh.saturday as DayHours) ?? null;
  if (bh.weekdayMode === "different") {
    const keys = ["", "monday", "tuesday", "wednesday", "thursday", "friday"];
    return (bh[keys[weekday]] as DayHours) ?? null;
  }
  return (bh.weekdays as DayHours) ?? null;
}

function isWeekdayClosed(bh: Record<string, unknown>, weekday: number): boolean {
  const dh = getDayHours(bh, weekday);
  return !dh || (dh.closed === true);
}

function computeDefaultSlots(
  bh: Record<string, unknown>,
  interval: number,
  date: Date,
): string[] {
  const weekday = date.getDay();
  const dh = getDayHours(bh, weekday);
  if (!dh || dh.closed || !dh.open || !dh.close) return [];

  const toMin = (t: string) => {
    const [h, mn] = t.split(":").map(Number);
    return h * 60 + mn;
  };
  const openMin = toMin(dh.open);
  const closeMin = toMin(dh.close);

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

function slotToLabel(slot: string): string {
  const [h, m] = slot.split(":").map(Number);
  const ampm = h < 12 ? "오전" : "오후";
  const h12 = h === 0 ? 12 : h > 12 ? h - 12 : h;
  return `${ampm} ${h12}:${pad2(m)}`;
}

interface Props {
  visible: boolean;
  onClose: () => void;
  onConfirm: (dateLabel: string, isoDate: string) => void;
  expertId?: number;
}

export default function ScheduleSheet({ visible, onClose, onConfirm, expertId }: Props) {
  const insets = useSafeAreaInsets();
  const { height: screenHeight } = useWindowDimensions();
  const { isDesktop } = useResponsive();
  const today = useMemo(() => new Date(), []);

  const [viewYear, setViewYear] = useState(today.getFullYear());
  const [viewMonth, setViewMonth] = useState(today.getMonth());
  const [selectedDate, setSelectedDate] = useState<Date | null>(null);
  const [selectedSlot, setSelectedSlot] = useState<string | null>(null);
  const [dateExpanded, setDateExpanded] = useState(true);
  const [timeExpanded, setTimeExpanded] = useState(false);

  const [expertConfig, setExpertConfig] = useState<ExpertConfig | null>(null);
  const [dayInfo, setDayInfo] = useState<DayScheduleInfo | null>(null);
  const [dayLoading, setDayLoading] = useState(false);

  useEffect(() => {
    if (!visible || !expertId) return;
    setExpertConfig(null);
    void (async () => {
      try {
        const todayKey = toDateKey(today);
        const data = await apiFetch<DayScheduleInfo>(`/experts/${expertId}/schedule/${todayKey}`);
        setExpertConfig({
          businessHoursJson: data.businessHoursJson,
          schedulingInterval: data.schedulingInterval,
        });
      } catch {
        setExpertConfig({ businessHoursJson: null, schedulingInterval: null });
      }
    })();
  }, [visible, expertId]);

  useEffect(() => {
    if (!visible) {
      setSelectedDate(null);
      setSelectedSlot(null);
      setDateExpanded(true);
      setTimeExpanded(false);
      setDayInfo(null);
    }
  }, [visible]);

  const calendarRows = useMemo(() => buildCalendarRows(viewYear, viewMonth), [viewYear, viewMonth]);

  const prevMonth = () => {
    if (viewMonth === 0) { setViewMonth(11); setViewYear((y) => y - 1); }
    else setViewMonth((m) => m - 1);
  };
  const nextMonth = () => {
    if (viewMonth === 11) { setViewMonth(0); setViewYear((y) => y + 1); }
    else setViewMonth((m) => m + 1);
  };

  const isPermanentlyClosed = useCallback((weekday: number): boolean => {
    if (!expertConfig?.businessHoursJson) return false;
    return isWeekdayClosed(expertConfig.businessHoursJson, weekday);
  }, [expertConfig]);

  const isPast = useCallback((day: number) => {
    const d = new Date(viewYear, viewMonth, day);
    d.setHours(0, 0, 0, 0);
    const t = new Date();
    t.setHours(0, 0, 0, 0);
    return d < t;
  }, [viewYear, viewMonth]);

  const pickDate = async (day: number) => {
    const d = new Date(viewYear, viewMonth, day);
    setSelectedDate(d);
    setSelectedSlot(null);
    setDayInfo(null);
    setDateExpanded(false);
    setTimeExpanded(true);

    if (!expertId) return;
    setDayLoading(true);
    try {
      const dateKey = toDateKey(d);
      const data = await apiFetch<DayScheduleInfo>(`/experts/${expertId}/schedule/${dateKey}`);
      setDayInfo(data);
      if (!expertConfig?.businessHoursJson && data.businessHoursJson) {
        setExpertConfig({
          businessHoursJson: data.businessHoursJson,
          schedulingInterval: data.schedulingInterval,
        });
      }
    } catch {
      setDayInfo(null);
    } finally {
      setDayLoading(false);
    }
  };

  const availableSlots = useMemo<string[]>(() => {
    if (!selectedDate) return [];
    const bh = dayInfo?.businessHoursJson ?? expertConfig?.businessHoursJson;
    const interval = dayInfo?.schedulingInterval ?? expertConfig?.schedulingInterval;
    if (!bh || !interval) return [];

    let slots: string[];
    if (dayInfo?.availableSlots !== null && dayInfo?.availableSlots !== undefined) {
      slots = dayInfo.availableSlots as string[];
    } else {
      slots = computeDefaultSlots(bh, interval, selectedDate);
    }

    // 오늘(KST 기준) 선택 시 현재 KST 시각 이후 슬롯만 표시
    const nowKST = new Date(new Date().toLocaleString("en-US", { timeZone: "Asia/Seoul" }));
    const todayKST = new Date(nowKST.getFullYear(), nowKST.getMonth(), nowKST.getDate());
    const selDay = new Date(selectedDate.getFullYear(), selectedDate.getMonth(), selectedDate.getDate());
    if (selDay.getTime() === todayKST.getTime()) {
      const nowHHMM = `${pad2(nowKST.getHours())}:${pad2(nowKST.getMinutes())}`;
      slots = slots.filter(s => s > nowHHMM);
    }

    return slots;
  }, [selectedDate, dayInfo, expertConfig]);

  const morningSlots = useMemo(() => availableSlots.filter(s => parseInt(s.split(":")[0], 10) < 12), [availableSlots]);
  const afternoonSlots = useMemo(() => availableSlots.filter(s => parseInt(s.split(":")[0], 10) >= 12), [availableSlots]);

  const handleConfirm = () => {
    if (!selectedDate || !selectedSlot) return;
    const [h, m] = selectedSlot.split(":").map(Number);
    const dateStr = formatDateLabel(selectedDate);
    const label = `${dateStr} ${slotToLabel(selectedSlot)}`;
    const isoDate = new Date(
      selectedDate.getFullYear(),
      selectedDate.getMonth(),
      selectedDate.getDate(),
      h,
      m,
    ).toISOString();
    onConfirm(label, isoDate);
    onClose();
  };

  const dateLabelText = selectedDate ? formatDateLabel(selectedDate) : "일정 선택";
  const timeLabelText = selectedSlot ? slotToLabel(selectedSlot) : "시간 선택";
  const canConfirm = !!selectedDate && !!selectedSlot;
  const isHoliday = dayInfo?.isHoliday === true;

  /* ── Calendar grid (row-based, flex:1 per cell) ── */
  const calendarJSX = (
    <View style={styles.calendarContainer}>
      <View style={styles.calendarNav}>
        <Pressable onPress={prevMonth} style={styles.navBtn} hitSlop={8}>
          <PngIcon name="chevron-left" size={18} color="#555" />
        </Pressable>
        <Text style={styles.calendarTitle}>{viewYear}년 {viewMonth + 1}월</Text>
        <Pressable onPress={nextMonth} style={styles.navBtn} hitSlop={8}>
          <PngIcon name="chevron-right" size={18} color="#555" />
        </Pressable>
      </View>

      {/* Day-of-week header */}
      <View style={styles.dayHeader}>
        {DAY_NAMES.map((d, i) => (
          <Text
            key={d}
            style={[styles.dayHeaderText, i === 0 && styles.sunday, i === 6 && styles.saturday]}
          >
            {d}
          </Text>
        ))}
      </View>

      {/* Calendar rows — flex:1 per cell prevents floating-point width drift */}
      <View>
        {calendarRows.map((row, rowIdx) => (
          <View key={rowIdx} style={styles.calendarRow}>
            {row.map((day, colIdx) => {
              const weekday = colIdx; // 0=Sun … 6=Sat
              if (!day) {
                return <View key={`e-${colIdx}`} style={styles.dayCell} />;
              }
              const past = isPast(day);
              const closed = isPermanentlyClosed(weekday);
              const disabled = past || closed;
              const sel =
                selectedDate?.getFullYear() === viewYear &&
                selectedDate?.getMonth() === viewMonth &&
                selectedDate?.getDate() === day;
              return (
                <Pressable
                  key={`d-${day}`}
                  style={[styles.dayCell, sel && styles.dayCellSelected]}
                  onPress={() => !disabled && void pickDate(day)}
                  disabled={disabled}
                >
                  <Text
                    style={[
                      styles.dayText,
                      weekday === 0 && styles.sunday,
                      weekday === 6 && styles.saturday,
                      disabled && styles.pastDay,
                      sel && styles.dayTextSelected,
                    ]}
                  >
                    {day}
                  </Text>
                </Pressable>
              );
            })}
          </View>
        ))}
      </View>
    </View>
  );

  /* ── Scrollable body (shared between mobile + desktop) ── */
  const scrollBody = (
    <>
      <Text style={styles.sectionHeading}>예약할 일정을 선택해주세요</Text>

      {/* Date section */}
      <Pressable style={styles.sectionRow} onPress={() => setDateExpanded((v) => !v)}>
        <View style={[styles.dot, { backgroundColor: PRIMARY }]} />
        <Text style={styles.sectionLabel}>예약 날짜</Text>
        <Text style={[styles.sectionValue, !selectedDate && styles.sectionValuePlaceholder]}>
          {dateLabelText}
        </Text>
        <PngIcon name={dateExpanded ? "chevron-up" : "chevron-down"} size={16} color="#888" />
      </Pressable>

      {dateExpanded && calendarJSX}

      {/* Time section */}
      <Pressable
        style={[styles.sectionRow, !selectedDate && styles.sectionRowDisabled]}
        onPress={() => selectedDate && setTimeExpanded((v) => !v)}
      >
        <View style={[styles.dot, { backgroundColor: selectedDate ? PRIMARY : "#CCC" }]} />
        <Text style={[styles.sectionLabel, !selectedDate && styles.sectionLabelDisabled]}>예약 시간</Text>
        <Text style={[styles.sectionValue, (!selectedDate || !selectedSlot) && styles.sectionValuePlaceholder]}>
          {timeLabelText}
        </Text>
        <PngIcon
          name={timeExpanded ? "chevron-up" : "chevron-down"}
          size={16}
          color={selectedDate ? "#888" : "#CCC"}
        />
      </Pressable>

      {timeExpanded && selectedDate && (
        <View style={styles.timeContainer}>
          {dayLoading ? (
            <ActivityIndicator color={PRIMARY} style={{ marginVertical: 20 }} />
          ) : isHoliday ? (
            <View style={styles.holidayBox}>
              <Ionicons name="lock-closed-outline" size={32} color="#9CA3AF" />
              <Text style={styles.holidayText}>이날은 전문가가 휴무일로 지정했습니다</Text>
              <Text style={styles.holidaySub}>다른 날짜를 선택해주세요</Text>
            </View>
          ) : availableSlots.length === 0 ? (
            <View style={styles.holidayBox}>
              <Text style={styles.holidayText}>이날은 예약 가능한 시간이 없습니다</Text>
              <Text style={styles.holidaySub}>다른 날짜를 선택해주세요</Text>
            </View>
          ) : (
            <>
              {morningSlots.length > 0 && (
                <>
                  <Text style={styles.timePeriodLabel}>오전</Text>
                  <View style={styles.timeGrid}>
                    {morningSlots.map((slot) => (
                      <Pressable
                        key={slot}
                        style={[styles.timeSlot, selectedSlot === slot && styles.timeSlotSelected]}
                        onPress={() => setSelectedSlot(slot)}
                      >
                        <Text style={[styles.timeSlotText, selectedSlot === slot && styles.timeSlotTextSelected]}>
                          {slotToLabel(slot).replace("오전 ", "")}
                        </Text>
                      </Pressable>
                    ))}
                  </View>
                </>
              )}
              {afternoonSlots.length > 0 && (
                <>
                  <Text style={[styles.timePeriodLabel, morningSlots.length > 0 && { marginTop: 16 }]}>오후</Text>
                  <View style={styles.timeGrid}>
                    {afternoonSlots.map((slot) => (
                      <Pressable
                        key={slot}
                        style={[styles.timeSlot, selectedSlot === slot && styles.timeSlotSelected]}
                        onPress={() => setSelectedSlot(slot)}
                      >
                        <Text style={[styles.timeSlotText, selectedSlot === slot && styles.timeSlotTextSelected]}>
                          {slotToLabel(slot).replace("오후 ", "")}
                        </Text>
                      </Pressable>
                    ))}
                  </View>
                </>
              )}
            </>
          )}
        </View>
      )}
    </>
  );

  /* ── Confirm button ── */
  const confirmBtn = (
    <Pressable
      style={[styles.confirmBtn, !canConfirm && styles.confirmBtnDisabled]}
      onPress={handleConfirm}
      disabled={!canConfirm}
    >
      <Text style={styles.confirmBtnText}>설정하기</Text>
    </Pressable>
  );

  /* ══════════════════════════════════════════════
     DESKTOP: centered dialog modal
  ══════════════════════════════════════════════ */
  if (isDesktop) {
    return (
      <Modal visible={visible} animationType="fade" transparent onRequestClose={onClose}>
        <Pressable style={deskStyles.backdropContainer} onPress={onClose}>
          <Pressable style={deskStyles.dialog} onPress={() => {}}>
            {/* Header */}
            <View style={deskStyles.header}>
              <Text style={deskStyles.title}>일정선택</Text>
              <Pressable onPress={onClose} style={deskStyles.closeBtn} hitSlop={8}>
                <PngIcon name="x" size={20} color="#1A1A1A" />
              </Pressable>
            </View>

            {/* Scrollable content — flex:1 fills space between header and footer */}
            <ScrollView
              style={{ flex: 1 }}
              showsVerticalScrollIndicator={false}
              contentContainerStyle={{ paddingBottom: 8 }}
            >
              {scrollBody}
            </ScrollView>

            {/* Confirm button pinned at bottom */}
            <View style={deskStyles.footer}>
              {confirmBtn}
            </View>
          </Pressable>
        </Pressable>
      </Modal>
    );
  }

  /* ══════════════════════════════════════════════
     MOBILE: bottom-sheet modal
     Using top + bottom anchoring (not maxHeight) so
     that the container has a definite height and
     flex:1 on ScrollView works correctly in Yoga.
  ══════════════════════════════════════════════ */
  return (
    <Modal visible={visible} animationType="slide" transparent onRequestClose={onClose}>
      {/* Backdrop — tapping it closes the sheet */}
      <Pressable style={styles.backdrop} onPress={onClose} />

      {/* Sheet — top + bottom anchoring gives a definite height so flex:1 works in Yoga */}
      <View
        style={[
          styles.sheet,
          {
            top: screenHeight * 0.1,
            paddingBottom: insets.bottom + 16,
          },
        ]}
      >
        {/* Header */}
        <View style={styles.sheetHeader}>
          <View style={{ width: 32 }} />
          <Text style={styles.sheetTitle}>일정선택</Text>
          <Pressable onPress={onClose} style={styles.closeBtn} hitSlop={8}>
            <PngIcon name="x" size={20} color="#1A1A1A" />
          </Pressable>
        </View>

        {/* Scrollable content — flex:1 takes remaining height */}
        <ScrollView
          style={{ flex: 1 }}
          showsVerticalScrollIndicator={false}
          contentContainerStyle={{ paddingBottom: 8 }}
        >
          {scrollBody}
        </ScrollView>

        {/* Confirm button pinned at bottom */}
        <View style={styles.confirmRow}>
          {confirmBtn}
        </View>
      </View>
    </Modal>
  );
}

/* ─── Desktop dialog styles ─── */
const deskStyles = StyleSheet.create({
  backdropContainer: {
    flex: 1,
    backgroundColor: "rgba(0,0,0,0.45)",
    justifyContent: "center",
    alignItems: "center",
  },
  dialog: {
    width: 520,
    maxHeight: "85%" as any,
    backgroundColor: "#fff",
    borderRadius: 20,
    overflow: "hidden",
    flexDirection: "column",
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.18,
    shadowRadius: 24,
    elevation: 16,
  },
  header: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 24,
    paddingVertical: 18,
    borderBottomWidth: 1,
    borderBottomColor: "#F0F1F3",
  },
  title: { fontSize: 17, fontWeight: "700", color: "#1A1A1A" },
  closeBtn: {
    padding: 6,
    borderRadius: 8,
    backgroundColor: "#F5F5F5",
  },
  footer: {
    paddingHorizontal: 24,
    paddingTop: 12,
    paddingBottom: 24,
    borderTopWidth: 1,
    borderTopColor: "#F0F1F3",
  },
});

/* ─── Shared / mobile styles ─── */
const styles = StyleSheet.create({
  backdrop: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: "rgba(0,0,0,0.45)",
  },
  sheet: {
    position: "absolute",
    bottom: 0,
    left: 0,
    right: 0,
    backgroundColor: "#fff",
    borderTopLeftRadius: hs(20),
    borderTopRightRadius: hs(20),
  },
  sheetHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: hs(20),
    paddingVertical: vs(16),
    borderBottomWidth: 1,
    borderBottomColor: "#F0F1F3",
  },
  sheetTitle: { fontSize: ms(16), fontWeight: "700", color: "#1A1A1A" },
  closeBtn: { padding: hs(4) },

  sectionHeading: {
    fontSize: ms(16), fontWeight: "700", color: "#1A1A1A",
    paddingHorizontal: hs(20), paddingTop: vs(20), paddingBottom: vs(14),
  },
  sectionRow: {
    flexDirection: "row", alignItems: "center", gap: hs(8),
    paddingHorizontal: hs(20), paddingVertical: vs(14),
    borderTopWidth: 1, borderTopColor: "#F0F1F3",
  },
  sectionRowDisabled: {},
  dot: { width: hs(10), height: hs(10), borderRadius: hs(5) },
  sectionLabel: { fontSize: ms(15), fontWeight: "600", color: "#1A1A1A", flex: 1 },
  sectionLabelDisabled: { color: "#BBB" },
  sectionValue: { fontSize: ms(14), color: "#555", marginRight: hs(4) },
  sectionValuePlaceholder: { color: "#BBB" },

  calendarContainer: { paddingHorizontal: hs(16), paddingBottom: vs(12) },
  calendarNav: {
    flexDirection: "row", alignItems: "center", justifyContent: "center",
    paddingVertical: vs(12), gap: hs(20),
  },
  navBtn: { padding: hs(4) },
  calendarTitle: {
    fontSize: ms(15), fontWeight: "700", color: "#1A1A1A",
    minWidth: hs(90), textAlign: "center",
  },

  dayHeader: { flexDirection: "row", marginBottom: vs(4) },
  dayHeaderText: {
    flex: 1, textAlign: "center",
    fontSize: ms(12), fontWeight: "600", color: "#666", paddingVertical: vs(6),
  },
  sunday: { color: "#FF4444" },
  saturday: { color: "#2D6BC4" },

  /* Each row is a flex row; each cell has flex:1 for equal width (no float rounding) */
  calendarRow: { flexDirection: "row" },
  dayCell: {
    flex: 1,
    ...Platform.select({ web: { height: 44 }, default: { aspectRatio: 1 } }),
    alignItems: "center",
    justifyContent: "center",
    borderRadius: 100,
  },
  dayCellSelected: { backgroundColor: PRIMARY },
  dayText: { fontSize: ms(14), color: "#1A1A1A", fontWeight: "400" },
  dayTextSelected: { color: "#fff", fontWeight: "700" },
  pastDay: { color: "#CCC" },

  timeContainer: { paddingHorizontal: hs(20), paddingBottom: vs(16) },
  timePeriodLabel: { fontSize: ms(13), color: "#888", marginBottom: vs(10), fontWeight: "500" },
  timeGrid: { flexDirection: "row", flexWrap: "wrap", gap: hs(8) },
  timeSlot: {
    paddingHorizontal: hs(16), paddingVertical: vs(10),
    borderRadius: hs(8), borderWidth: 1, borderColor: "#DDD", backgroundColor: "#fff",
  },
  timeSlotSelected: { backgroundColor: PRIMARY, borderColor: PRIMARY },
  timeSlotText: { fontSize: ms(14), color: "#444", fontWeight: "500" },
  timeSlotTextSelected: { color: "#fff", fontWeight: "700" },

  holidayBox: { alignItems: "center", paddingVertical: vs(20), gap: vs(6) },
  holidayEmoji: { fontSize: ms(28), marginBottom: vs(4) },
  holidayText: { fontSize: ms(14), fontWeight: "600", color: "#444", textAlign: "center" },
  holidaySub: { fontSize: ms(13), color: "#999", textAlign: "center" },

  confirmRow: { paddingHorizontal: hs(20), paddingTop: vs(12) },
  confirmBtn: {
    height: vs(52), backgroundColor: PRIMARY,
    borderRadius: hs(14), alignItems: "center", justifyContent: "center",
  },
  confirmBtnDisabled: { backgroundColor: "#C8C9CC" },
  confirmBtnText: { color: "#fff", fontSize: ms(16), fontWeight: "700" },
});
