import React, { useState, useCallback, useMemo } from "react";
import {
  View,
  Text,
  StyleSheet,
  Pressable,
  ScrollView,
  Modal,
  Animated,
  Dimensions,
} from "react-native";
import { Feather } from "@expo/vector-icons";
import { useSafeAreaInsets } from "react-native-safe-area-context";

const PRIMARY = "#2DB25E";
const SCREEN_H = Dimensions.get("window").height;

const DAY_NAMES = ["일", "월", "화", "수", "목", "금", "토"] as const;
const DAY_SHORT = ["일", "월", "화", "수", "목", "금", "토"] as const;

const AM_SLOTS = ["9:00", "10:30", "11:00", "11:30"];
const PM_SLOTS = ["12:00", "4:00", "4:30", "5:00", "5:40"];

function formatDate(d: Date): string {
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

function buildCalendarGrid(year: number, month: number) {
  const totalDays = getDaysInMonth(year, month);
  const firstDow = getFirstDayOfMonth(year, month);
  const grid: (number | null)[] = [];
  for (let i = 0; i < firstDow; i++) grid.push(null);
  for (let d = 1; d <= totalDays; d++) grid.push(d);
  while (grid.length % 7 !== 0) grid.push(null);
  return grid;
}

interface Props {
  visible: boolean;
  onClose: () => void;
  onConfirm: (dateLabel: string, isoDate: string) => void;
}

export default function ScheduleSheet({ visible, onClose, onConfirm }: Props) {
  const insets = useSafeAreaInsets();

  const today = new Date();
  const [viewYear, setViewYear] = useState(today.getFullYear());
  const [viewMonth, setViewMonth] = useState(today.getMonth());
  const [selectedDate, setSelectedDate] = useState<Date | null>(null);
  const [selectedTime, setSelectedTime] = useState<string | null>(null);
  const [dateExpanded, setDateExpanded] = useState(true);
  const [timeExpanded, setTimeExpanded] = useState(false);

  const grid = useMemo(
    () => buildCalendarGrid(viewYear, viewMonth),
    [viewYear, viewMonth],
  );

  const prevMonth = () => {
    if (viewMonth === 0) {
      setViewMonth(11);
      setViewYear((y) => y - 1);
    } else {
      setViewMonth((m) => m - 1);
    }
  };

  const nextMonth = () => {
    if (viewMonth === 11) {
      setViewMonth(0);
      setViewYear((y) => y + 1);
    } else {
      setViewMonth((m) => m + 1);
    }
  };

  const pickDate = (day: number) => {
    const d = new Date(viewYear, viewMonth, day);
    setSelectedDate(d);
    setDateExpanded(false);
    setTimeExpanded(true);
    setSelectedTime(null);
  };

  const pickTime = (slot: string) => {
    setSelectedTime(slot);
  };

  const handleConfirm = () => {
    if (!selectedDate || !selectedTime) return;
    const dateStr = formatDate(selectedDate);
    const isPM =
      PM_SLOTS.includes(selectedTime) && selectedTime !== "12:00";
    const hour = parseInt(selectedTime.split(":")[0], 10);
    const minute = parseInt(selectedTime.split(":")[1] ?? "0", 10);
    const realHour = isPM ? hour + 12 : hour;
    const label = `${dateStr} ${realHour >= 12 ? "오후" : "오전"} ${selectedTime}`;
    const isoDate = new Date(
      selectedDate.getFullYear(),
      selectedDate.getMonth(),
      selectedDate.getDate(),
      realHour,
      minute,
    ).toISOString();
    onConfirm(label, isoDate);
    onClose();
  };

  const dateLabelText = selectedDate ? formatDate(selectedDate) : "일정 선택";
  const timeLabelText = selectedTime
    ? (() => {
        const isPM =
          PM_SLOTS.includes(selectedTime) && selectedTime !== "12:00";
        return `${isPM ? "오후" : "오전"} ${selectedTime}`;
      })()
    : "시간 선택";

  const canConfirm = !!selectedDate && !!selectedTime;

  const isToday = (day: number) => {
    return (
      today.getFullYear() === viewYear &&
      today.getMonth() === viewMonth &&
      today.getDate() === day
    );
  };

  const isSelected = (day: number) => {
    if (!selectedDate) return false;
    return (
      selectedDate.getFullYear() === viewYear &&
      selectedDate.getMonth() === viewMonth &&
      selectedDate.getDate() === day
    );
  };

  const isPast = (day: number) => {
    const d = new Date(viewYear, viewMonth, day);
    d.setHours(0, 0, 0, 0);
    const t = new Date();
    t.setHours(0, 0, 0, 0);
    return d < t;
  };

  return (
    <Modal
      visible={visible}
      animationType="slide"
      transparent
      onRequestClose={onClose}
    >
      <Pressable style={styles.backdrop} onPress={onClose} />
      <View
        style={[
          styles.sheet,
          { paddingBottom: insets.bottom + 16, maxHeight: SCREEN_H * 0.9 },
        ]}
      >
        <View style={styles.sheetHeader}>
          <View style={{ width: 32 }} />
          <Text style={styles.sheetTitle}>일정선택</Text>
          <Pressable onPress={onClose} style={styles.closeBtn} hitSlop={8}>
            <Feather name="x" size={20} color="#1A1A1A" />
          </Pressable>
        </View>

        <ScrollView
          showsVerticalScrollIndicator={false}
          contentContainerStyle={{ paddingBottom: 8 }}
        >
          <Text style={styles.sectionHeading}>예약할 일정을 선택해주세요</Text>

          <Pressable
            style={styles.sectionRow}
            onPress={() => setDateExpanded((v) => !v)}
          >
            <View style={[styles.dot, { backgroundColor: PRIMARY }]} />
            <Text style={styles.sectionLabel}>예약 날짜</Text>
            <Text
              style={[
                styles.sectionValue,
                !selectedDate && styles.sectionValuePlaceholder,
              ]}
            >
              {dateLabelText}
            </Text>
            <Feather
              name={dateExpanded ? "chevron-up" : "chevron-down"}
              size={16}
              color="#888"
            />
          </Pressable>

          {dateExpanded && (
            <View style={styles.calendarContainer}>
              <View style={styles.calendarNav}>
                <Pressable onPress={prevMonth} style={styles.navBtn} hitSlop={8}>
                  <Feather name="chevron-left" size={18} color="#555" />
                </Pressable>
                <Text style={styles.calendarTitle}>
                  {viewYear}년 {viewMonth + 1}월
                </Text>
                <Pressable onPress={nextMonth} style={styles.navBtn} hitSlop={8}>
                  <Feather name="chevron-right" size={18} color="#555" />
                </Pressable>
              </View>

              <View style={styles.dayHeader}>
                {DAY_SHORT.map((d, i) => (
                  <Text
                    key={d}
                    style={[
                      styles.dayHeaderText,
                      i === 0 && styles.sunday,
                      i === 6 && styles.saturday,
                    ]}
                  >
                    {d}
                  </Text>
                ))}
              </View>

              <View style={styles.daysGrid}>
                {grid.map((day, idx) => {
                  if (!day) {
                    return <View key={`e-${idx}`} style={styles.dayCell} />;
                  }
                  const sel = isSelected(day);
                  const past = isPast(day);
                  const dow = idx % 7;
                  return (
                    <Pressable
                      key={`d-${day}`}
                      style={[styles.dayCell, sel && styles.dayCellSelected]}
                      onPress={() => !past && pickDate(day)}
                      disabled={past}
                    >
                      <Text
                        style={[
                          styles.dayText,
                          dow === 0 && styles.sunday,
                          dow === 6 && styles.saturday,
                          past && styles.pastDay,
                          sel && styles.dayTextSelected,
                        ]}
                      >
                        {day}
                      </Text>
                    </Pressable>
                  );
                })}
              </View>
            </View>
          )}

          <Pressable
            style={[
              styles.sectionRow,
              !selectedDate && styles.sectionRowDisabled,
            ]}
            onPress={() => selectedDate && setTimeExpanded((v) => !v)}
          >
            <View
              style={[
                styles.dot,
                { backgroundColor: selectedDate ? PRIMARY : "#CCC" },
              ]}
            />
            <Text
              style={[
                styles.sectionLabel,
                !selectedDate && styles.sectionLabelDisabled,
              ]}
            >
              예약 시간
            </Text>
            <Text
              style={[
                styles.sectionValue,
                (!selectedDate || !selectedTime) && styles.sectionValuePlaceholder,
              ]}
            >
              {timeLabelText}
            </Text>
            <Feather
              name={timeExpanded ? "chevron-up" : "chevron-down"}
              size={16}
              color={selectedDate ? "#888" : "#CCC"}
            />
          </Pressable>

          {timeExpanded && selectedDate && (
            <View style={styles.timeContainer}>
              <Text style={styles.timePeriodLabel}>오전</Text>
              <View style={styles.timeGrid}>
                {AM_SLOTS.map((slot) => (
                  <Pressable
                    key={slot}
                    style={[
                      styles.timeSlot,
                      selectedTime === slot && styles.timeSlotSelected,
                    ]}
                    onPress={() => pickTime(slot)}
                  >
                    <Text
                      style={[
                        styles.timeSlotText,
                        selectedTime === slot && styles.timeSlotTextSelected,
                      ]}
                    >
                      {slot}
                    </Text>
                  </Pressable>
                ))}
              </View>
              <Text style={[styles.timePeriodLabel, { marginTop: 12 }]}>오후</Text>
              <View style={styles.timeGrid}>
                {PM_SLOTS.map((slot) => (
                  <Pressable
                    key={slot}
                    style={[
                      styles.timeSlot,
                      selectedTime === slot && styles.timeSlotSelected,
                    ]}
                    onPress={() => pickTime(slot)}
                  >
                    <Text
                      style={[
                        styles.timeSlotText,
                        selectedTime === slot && styles.timeSlotTextSelected,
                      ]}
                    >
                      {slot}
                    </Text>
                  </Pressable>
                ))}
              </View>
            </View>
          )}
        </ScrollView>

        <View style={styles.confirmRow}>
          <Pressable
            style={[
              styles.confirmBtn,
              !canConfirm && styles.confirmBtnDisabled,
            ]}
            onPress={handleConfirm}
            disabled={!canConfirm}
          >
            <Text style={styles.confirmBtnText}>설정하기</Text>
          </Pressable>
        </View>
      </View>
    </Modal>
  );
}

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
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    paddingTop: 0,
  },

  sheetHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 20,
    paddingVertical: 16,
    borderBottomWidth: 1,
    borderBottomColor: "#F0F1F3",
  },
  sheetTitle: { fontSize: 16, fontWeight: "700", color: "#1A1A1A" },
  closeBtn: { padding: 4 },

  sectionHeading: {
    fontSize: 16,
    fontWeight: "700",
    color: "#1A1A1A",
    paddingHorizontal: 20,
    paddingTop: 20,
    paddingBottom: 14,
  },

  sectionRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    paddingHorizontal: 20,
    paddingVertical: 14,
    borderTopWidth: 1,
    borderTopColor: "#F0F1F3",
  },
  sectionRowDisabled: {},
  dot: { width: 10, height: 10, borderRadius: 5 },
  sectionLabel: { fontSize: 15, fontWeight: "600", color: "#1A1A1A", flex: 1 },
  sectionLabelDisabled: { color: "#BBB" },
  sectionValue: { fontSize: 14, color: "#555", marginRight: 4 },
  sectionValuePlaceholder: { color: "#BBB" },

  calendarContainer: {
    paddingHorizontal: 16,
    paddingBottom: 12,
    backgroundColor: "#fff",
  },
  calendarNav: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    paddingVertical: 12,
    gap: 20,
  },
  navBtn: { padding: 4 },
  calendarTitle: { fontSize: 15, fontWeight: "700", color: "#1A1A1A", minWidth: 90, textAlign: "center" },

  dayHeader: {
    flexDirection: "row",
    marginBottom: 4,
  },
  dayHeaderText: {
    flex: 1,
    textAlign: "center",
    fontSize: 12,
    fontWeight: "600",
    color: "#666",
    paddingVertical: 6,
  },
  sunday: { color: "#FF4444" },
  saturday: { color: "#2D6BC4" },

  daysGrid: {
    flexDirection: "row",
    flexWrap: "wrap",
  },
  dayCell: {
    width: `${100 / 7}%`,
    aspectRatio: 1,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: 100,
  },
  dayCellSelected: { backgroundColor: PRIMARY },
  dayText: { fontSize: 14, color: "#1A1A1A", fontWeight: "400" },
  dayTextSelected: { color: "#fff", fontWeight: "700" },
  pastDay: { color: "#CCC" },

  timeContainer: {
    paddingHorizontal: 20,
    paddingBottom: 16,
  },
  timePeriodLabel: { fontSize: 13, color: "#888", marginBottom: 10, fontWeight: "500" },
  timeGrid: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 8,
  },
  timeSlot: {
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: "#DDD",
    backgroundColor: "#fff",
  },
  timeSlotSelected: {
    backgroundColor: PRIMARY,
    borderColor: PRIMARY,
  },
  timeSlotText: { fontSize: 14, color: "#444", fontWeight: "500" },
  timeSlotTextSelected: { color: "#fff", fontWeight: "700" },

  confirmRow: {
    paddingHorizontal: 20,
    paddingTop: 12,
  },
  confirmBtn: {
    height: 52,
    backgroundColor: PRIMARY,
    borderRadius: 14,
    alignItems: "center",
    justifyContent: "center",
  },
  confirmBtnDisabled: { backgroundColor: "#C8C9CC" },
  confirmBtnText: { color: "#fff", fontSize: 16, fontWeight: "700" },
});
