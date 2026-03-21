import React, { useState, useEffect } from "react";
import {
  View,
  Text,
  Image,
  ScrollView,
  Pressable,
  Switch,
  StyleSheet,
  Platform,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { router } from "expo-router";
import { useAuth } from "@/contexts/AuthContext";

const PRIMARY = "#2DB25E";
const SUNDAY_COLOR = "#E53935";
const SATURDAY_COLOR = "#1565C0";

const MORNING_SLOTS = ["9:00", "9:30", "10:00", "10:30", "11:00", "11:30"];
const AFTERNOON_SLOTS = [
  "12:00", "12:30", "1:00", "1:30",
  "2:00", "2:30", "3:00", "3:30",
  "4:00", "4:30", "5:00", "5:30",
  "6:00",
];

const DEFAULT_AVAILABLE = new Set([
  "9:00", "9:30", "10:00", "10:30", "11:00", "11:30",
  "1:00", "1:30", "3:00", "3:30", "5:00", "5:30",
]);

interface DashboardCounts {
  pendingCount: number;
  inProgressCount: number;
  completedCount: number;
}

export default function ReservationsScreen() {
  const now = new Date();
  const [year, setYear] = useState(now.getFullYear());
  const [month, setMonth] = useState(now.getMonth());
  const [selectedDay, setSelectedDay] = useState(now.getDate());
  const [isHoliday, setIsHoliday] = useState(false);
  const [availableSlots, setAvailableSlots] = useState<Set<string>>(new Set(DEFAULT_AVAILABLE));
  const [counts, setCounts] = useState<DashboardCounts>({ pendingCount: 0, inProgressCount: 0, completedCount: 0 });
  const { token } = useAuth();
  const BASE_URL = `https://${process.env.EXPO_PUBLIC_DOMAIN}/api/app`;

  useEffect(() => {
    if (!token) return;
    (async () => {
      try {
        const res = await fetch(`${BASE_URL}/expert/dashboard`, {
          headers: { Authorization: `Bearer ${token}` },
        });
        if (res.ok) {
          const data = await res.json() as DashboardCounts;
          setCounts(data);
        }
      } catch {
        // ignore
      }
    })();
  }, [token]);

  const firstWeekDay = new Date(year, month, 1).getDay();
  const daysInMonth = new Date(year, month + 1, 0).getDate();

  const prevMonth = () => {
    if (month === 0) { setYear(y => y - 1); setMonth(11); }
    else setMonth(m => m - 1);
    setSelectedDay(1);
  };
  const nextMonth = () => {
    if (month === 11) { setYear(y => y + 1); setMonth(0); }
    else setMonth(m => m + 1);
    setSelectedDay(1);
  };

  const isToday = (d: number) =>
    d === now.getDate() && month === now.getMonth() && year === now.getFullYear();

  const toggleSlot = (slot: string) => {
    setAvailableSlots(prev => {
      const next = new Set(prev);
      if (next.has(slot)) next.delete(slot);
      else next.add(slot);
      return next;
    });
  };

  const calendarCells: (number | null)[] = [
    ...Array(firstWeekDay).fill(null),
    ...Array.from({ length: daysInMonth }, (_, i) => i + 1),
  ];
  while (calendarCells.length % 7 !== 0) calendarCells.push(null);

  const weeks: (number | null)[][] = [];
  for (let i = 0; i < calendarCells.length; i += 7) {
    weeks.push(calendarCells.slice(i, i + 7));
  }

  const renderSlot = (time: string) => {
    const active = availableSlots.has(time);
    return (
      <Pressable
        key={time}
        onPress={() => toggleSlot(time)}
        style={[styles.slot, active ? styles.slotActive : styles.slotInactive]}
      >
        <Text style={[styles.slotText, active ? styles.slotTextActive : styles.slotTextInactive]}>
          {time}
        </Text>
      </Pressable>
    );
  };

  return (
    <SafeAreaView style={styles.container} edges={["top"]}>
      <View style={styles.header}>
        <Image
          source={require("../../assets/images/expert-logo.png")}
          style={styles.logo}
          resizeMode="contain"
        />
        <Pressable hitSlop={8}>
          <Image
            source={require("../../assets/images/expert-icon-bell.png")}
            style={styles.bellIcon}
            resizeMode="contain"
          />
        </Pressable>
      </View>

      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.scroll}>
        <View style={styles.card}>
          <View style={styles.cardTopRow}>
            <Text style={styles.cardTitle}>
              신규 예약대기 <Text style={styles.cardCount}>{counts.pendingCount}건</Text>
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

        <View style={styles.calendarBox}>
          <View style={styles.monthNav}>
            <Pressable onPress={prevMonth} hitSlop={12}>
              <Image
                source={require("../../assets/images/expert-icon-chevron-left.png")}
                style={styles.navArrow}
                resizeMode="contain"
              />
            </Pressable>
            <Text style={styles.monthLabel}>{year}년 {month + 1}월</Text>
            <Pressable onPress={nextMonth} hitSlop={12}>
              <Image
                source={require("../../assets/images/expert-icon-chevron-right.png")}
                style={styles.navArrow}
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
                const isSun = di === 0;
                const isSat = di === 6;
                return (
                  <Pressable
                    key={di}
                    style={styles.dayCell}
                    onPress={() => setSelectedDay(day)}
                  >
                    <View style={[
                      styles.dayInner,
                      selected && styles.daySelected,
                    ]}>
                      <Text style={[
                        styles.dayText,
                        !selected && isSun && { color: SUNDAY_COLOR },
                        !selected && isSat && { color: SATURDAY_COLOR },
                        selected && styles.dayTextSelected,
                      ]}>
                        {day}
                      </Text>
                    </View>
                  </Pressable>
                );
              })}
            </View>
          ))}
        </View>

        <View style={styles.toggleRow}>
          <Text style={styles.toggleLabel}>해당일을 휴무일로 지정</Text>
          <Switch
            value={isHoliday}
            onValueChange={setIsHoliday}
            trackColor={{ false: "#D9D9D9", true: PRIMARY }}
            thumbColor="#ffffff"
            ios_backgroundColor="#D9D9D9"
          />
        </View>

        {!isHoliday && (
          <View style={styles.slotsSection}>
            <Text style={styles.periodLabel}>오전</Text>
            <View style={styles.slotsGrid}>
              {MORNING_SLOTS.map(renderSlot)}
            </View>
            <Text style={[styles.periodLabel, { marginTop: 14 }]}>오후</Text>
            <View style={styles.slotsGrid}>
              {AFTERNOON_SLOTS.map(renderSlot)}
            </View>
          </View>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: "#fff" },

  header: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 20,
    paddingVertical: 14,
    backgroundColor: "#fff",
  },
  logo: { width: 72, height: 28 },
  bellIcon: { width: 22, height: 22 },

  scroll: { paddingBottom: 32 },

  card: {
    marginHorizontal: 20,
    marginTop: 4,
    marginBottom: 24,
    backgroundColor: "#F5F5F5",
    borderRadius: 12,
    padding: 16,
  },
  cardTopRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: 12,
  },
  cardTitle: { fontSize: 15, fontWeight: "500", color: "#111" },
  cardCount: { fontWeight: "700" },
  confirmText: { fontSize: 13, color: PRIMARY, fontWeight: "500" },
  cardDivider: { height: 1, backgroundColor: "#E0E0E0", marginBottom: 12 },
  cardRow: {
    flexDirection: "row",
    alignItems: "center",
    paddingVertical: 8,
  },
  rowIcon: { width: 28, height: 28, marginRight: 10 },
  rowLabel: { flex: 1, fontSize: 15, color: "#333" },
  rowCount: { fontSize: 15, fontWeight: "700", color: "#111" },

  sectionTitle: {
    fontSize: 20,
    fontWeight: "700",
    color: "#111",
    marginHorizontal: 20,
    marginBottom: 16,
  },

  calendarBox: {
    marginHorizontal: 20,
    marginBottom: 8,
  },
  monthNav: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 16,
    gap: 20,
  },
  navArrow: { width: 8, height: 14, tintColor: "#BDBDBD" },
  monthLabel: { fontSize: 15, fontWeight: "600", color: "#111" },

  weekHeader: {
    flexDirection: "row",
    marginBottom: 4,
  },
  weekDayLabel: {
    flex: 1,
    textAlign: "center",
    fontSize: 13,
    fontWeight: "500",
    color: "#666",
  },

  weekRow: {
    flexDirection: "row",
  },
  dayCell: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    paddingVertical: 4,
  },
  dayInner: {
    width: 34,
    height: 34,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: 17,
  },
  daySelected: {
    backgroundColor: PRIMARY,
  },
  dayText: {
    fontSize: 14,
    color: "#111",
    fontWeight: "400",
  },
  dayTextSelected: {
    color: "#fff",
    fontWeight: "600",
  },

  toggleRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginHorizontal: 20,
    paddingVertical: 16,
    borderTopWidth: 1,
    borderTopColor: "#F0F0F0",
    marginTop: 8,
  },
  toggleLabel: { fontSize: 15, color: "#111" },

  slotsSection: {
    paddingHorizontal: 20,
    marginTop: 4,
  },
  periodLabel: {
    fontSize: 14,
    fontWeight: "500",
    color: "#666",
    marginBottom: 10,
  },
  slotsGrid: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 8,
  },
  slot: {
    width: "22%",
    height: 44,
    borderRadius: 8,
    alignItems: "center",
    justifyContent: "center",
  },
  slotActive: {
    backgroundColor: PRIMARY,
  },
  slotInactive: {
    backgroundColor: "#fff",
    borderWidth: 1,
    borderColor: "#E0E0E0",
  },
  slotText: {
    fontSize: 14,
    fontWeight: "500",
  },
  slotTextActive: { color: "#fff" },
  slotTextInactive: { color: "#999" },
});
