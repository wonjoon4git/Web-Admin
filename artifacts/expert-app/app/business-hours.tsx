import React, { useState } from "react";
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  Pressable,
  ActivityIndicator,
  Alert,
  Switch,
  Modal,
  Platform,
} from "react-native";
import { Feather } from "@expo/vector-icons";
import { router } from "expo-router";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import Colors from "@/constants/colors";
import { authFetch } from "@/lib/api";
import { Header } from "@/components/Header";

const C = Colors.light;

const DAYS = ["월", "화", "수", "목", "금", "토", "일"] as const;
type DayKey = (typeof DAYS)[number];

interface DaySchedule {
  open: boolean;
  startTime: string;
  endTime: string;
}

type WeekSchedule = Record<DayKey, DaySchedule>;

const DEFAULT_DAY: DaySchedule = {
  open: true,
  startTime: "09:00",
  endTime: "18:00",
};

const DEFAULT_SCHEDULE: WeekSchedule = {
  월: { ...DEFAULT_DAY },
  화: { ...DEFAULT_DAY },
  수: { ...DEFAULT_DAY },
  목: { ...DEFAULT_DAY },
  금: { ...DEFAULT_DAY },
  토: { open: false, startTime: "10:00", endTime: "16:00" },
  일: { open: false, startTime: "10:00", endTime: "16:00" },
};

interface BusinessHoursData {
  weekdaySame: boolean;
  weekdayStart: string;
  weekdayEnd: string;
  schedule: WeekSchedule;
}

function formatHour(h: number): string {
  const ampm = h < 12 ? "오전" : "오후";
  const dh = h === 0 ? 12 : h > 12 ? h - 12 : h;
  return `${ampm} ${dh}시`;
}

function TimePickerModal({
  visible,
  time,
  onClose,
  onSelect,
}: {
  visible: boolean;
  time: string;
  onClose: () => void;
  onSelect: (time: string) => void;
}) {
  const [h, m] = time.split(":").map(Number);
  const [selectedH, setSelectedH] = useState(h);
  const [selectedM, setSelectedM] = useState(m);

  const hours = Array.from({ length: 24 }, (_, i) => i);
  const mins = [0, 30];

  return (
    <Modal
      visible={visible}
      transparent
      animationType="slide"
      onRequestClose={onClose}
    >
      <Pressable style={styles.backdrop} onPress={onClose} />
      <View style={styles.pickerSheet}>
        <View style={styles.pickerHandle} />
        <Text style={styles.pickerTitle}>시간 선택</Text>

        <View style={styles.pickerRow}>
          {/* 시 */}
          <View style={styles.pickerColumn}>
            <Text style={styles.pickerColumnLabel}>시</Text>
            <ScrollView
              style={styles.pickerScroll}
              showsVerticalScrollIndicator={false}
            >
              {hours.map((hour) => (
                <Pressable
                  key={hour}
                  style={[
                    styles.pickerItem,
                    hour === selectedH && styles.pickerItemSelected,
                  ]}
                  onPress={() => setSelectedH(hour)}
                >
                  <Text
                    style={[
                      styles.pickerItemText,
                      hour === selectedH && styles.pickerItemTextSelected,
                    ]}
                  >
                    {String(hour).padStart(2, "0")}
                  </Text>
                </Pressable>
              ))}
            </ScrollView>
          </View>

          <Text style={styles.pickerColon}>:</Text>

          {/* 분 */}
          <View style={styles.pickerColumn}>
            <Text style={styles.pickerColumnLabel}>분</Text>
            <View style={styles.pickerScroll}>
              {mins.map((min) => (
                <Pressable
                  key={min}
                  style={[
                    styles.pickerItem,
                    min === selectedM && styles.pickerItemSelected,
                  ]}
                  onPress={() => setSelectedM(min)}
                >
                  <Text
                    style={[
                      styles.pickerItemText,
                      min === selectedM && styles.pickerItemTextSelected,
                    ]}
                  >
                    {String(min).padStart(2, "0")}
                  </Text>
                </Pressable>
              ))}
            </View>
          </View>
        </View>

        <Pressable
          style={styles.pickerConfirm}
          onPress={() => {
            const timeStr = `${String(selectedH).padStart(2, "0")}:${String(selectedM).padStart(2, "0")}`;
            onSelect(timeStr);
          }}
        >
          <Text style={styles.pickerConfirmText}>확인</Text>
        </Pressable>
      </View>
    </Modal>
  );
}

export default function BusinessHoursScreen() {
  const insets = useSafeAreaInsets();
  const qc = useQueryClient();

  const [mode, setMode] = useState<"same" | "diff">("same");
  const [weekdayStart, setWeekdayStart] = useState("09:00");
  const [weekdayEnd, setWeekdayEnd] = useState("18:00");
  const [schedule, setSchedule] = useState<WeekSchedule>({ ...DEFAULT_SCHEDULE });

  const [pickerVisible, setPickerVisible] = useState(false);
  const [pickerTarget, setPickerTarget] = useState<{
    day?: DayKey;
    field: "start" | "end";
    weekday?: boolean;
  } | null>(null);
  const [pickerTime, setPickerTime] = useState("09:00");

  const openPicker = (
    field: "start" | "end",
    day?: DayKey,
    weekday?: boolean
  ) => {
    let time = "09:00";
    if (weekday) {
      time = field === "start" ? weekdayStart : weekdayEnd;
    } else if (day) {
      time = field === "start" ? schedule[day].startTime : schedule[day].endTime;
    }
    setPickerTime(time);
    setPickerTarget({ day, field, weekday });
    setPickerVisible(true);
  };

  const handlePickerSelect = (time: string) => {
    if (!pickerTarget) return;
    if (pickerTarget.weekday) {
      if (pickerTarget.field === "start") setWeekdayStart(time);
      else setWeekdayEnd(time);
    } else if (pickerTarget.day) {
      const day = pickerTarget.day;
      setSchedule((prev) => ({
        ...prev,
        [day]: {
          ...prev[day],
          [pickerTarget.field === "start" ? "startTime" : "endTime"]: time,
        },
      }));
    }
    setPickerVisible(false);
  };

  const mutation = useMutation({
    mutationFn: (data: object) =>
      authFetch("/api/app/expert/business-hours", {
        method: "PATCH",
        body: JSON.stringify(data),
      }),
    onSuccess: () => {
      Alert.alert("저장 완료", "영업 시간이 저장되었습니다.", [
        { text: "확인", onPress: () => router.back() },
      ]);
    },
    onError: () => Alert.alert("오류", "저장에 실패했습니다."),
  });

  const handleSave = () => {
    const data =
      mode === "same"
        ? { weekdaySame: true, weekdayStart, weekdayEnd }
        : { weekdaySame: false, schedule };
    mutation.mutate(data);
  };

  function formatTime(t: string): string {
    const [h, m] = t.split(":").map(Number);
    const ampm = h < 12 ? "오전" : "오후";
    const dh = h === 0 ? 12 : h > 12 ? h - 12 : h;
    return `${ampm} ${dh}:${String(m).padStart(2, "0")}`;
  }

  return (
    <View style={styles.container}>
      <Header
        title="영업 시간"
        onBack={() => router.back()}
        right={
          <Pressable onPress={handleSave} disabled={mutation.isPending}>
            {mutation.isPending ? (
              <ActivityIndicator size="small" color={C.primary} />
            ) : (
              <Text style={styles.saveHeaderBtn}>저장</Text>
            )}
          </Pressable>
        }
      />

      <ScrollView contentContainerStyle={{ padding: 16, paddingBottom: 60 }}>
        {/* 설정 방식 선택 */}
        <View style={styles.modeCard}>
          <Pressable
            style={[styles.modeBtn, mode === "same" && styles.modeBtnActive]}
            onPress={() => setMode("same")}
          >
            <Text
              style={[
                styles.modeBtnText,
                mode === "same" && styles.modeBtnTextActive,
              ]}
            >
              평일 동일
            </Text>
          </Pressable>
          <Pressable
            style={[styles.modeBtn, mode === "diff" && styles.modeBtnActive]}
            onPress={() => setMode("diff")}
          >
            <Text
              style={[
                styles.modeBtnText,
                mode === "diff" && styles.modeBtnTextActive,
              ]}
            >
              요일별 설정
            </Text>
          </Pressable>
        </View>

        {mode === "same" ? (
          /* 평일 동일 모드 */
          <View>
            <Text style={styles.sectionLabel}>평일 (월~금)</Text>
            <View style={styles.timeCard}>
              <View style={styles.timeRow}>
                <Text style={styles.timeLabel}>시작 시간</Text>
                <Pressable
                  style={styles.timeBtn}
                  onPress={() => openPicker("start", undefined, true)}
                >
                  <Text style={styles.timeBtnText}>{formatTime(weekdayStart)}</Text>
                  <Feather name="chevron-down" size={14} color={C.primary} />
                </Pressable>
              </View>
              <View style={styles.timeSep} />
              <View style={styles.timeRow}>
                <Text style={styles.timeLabel}>종료 시간</Text>
                <Pressable
                  style={styles.timeBtn}
                  onPress={() => openPicker("end", undefined, true)}
                >
                  <Text style={styles.timeBtnText}>{formatTime(weekdayEnd)}</Text>
                  <Feather name="chevron-down" size={14} color={C.primary} />
                </Pressable>
              </View>
            </View>

            <Text style={styles.sectionLabel}>주말 (토~일)</Text>
            <View style={styles.timeCard}>
              {(["토", "일"] as DayKey[]).map((day) => (
                <View key={day}>
                  <View style={styles.dayHeaderRow}>
                    <Text style={styles.dayName}>{day}요일</Text>
                    <View style={styles.dayOpenRow}>
                      <Text style={styles.dayOpenLabel}>
                        {schedule[day].open ? "영업" : "휴무"}
                      </Text>
                      <Switch
                        value={schedule[day].open}
                        onValueChange={(v) =>
                          setSchedule((prev) => ({
                            ...prev,
                            [day]: { ...prev[day], open: v },
                          }))
                        }
                        trackColor={{ false: C.border, true: C.primary }}
                        thumbColor="#fff"
                      />
                    </View>
                  </View>
                  {schedule[day].open && (
                    <View style={styles.dayTimes}>
                      <Pressable
                        style={styles.timeBtn}
                        onPress={() => openPicker("start", day)}
                      >
                        <Text style={styles.timeBtnText}>
                          {formatTime(schedule[day].startTime)}
                        </Text>
                      </Pressable>
                      <Text style={styles.timeDash}>~</Text>
                      <Pressable
                        style={styles.timeBtn}
                        onPress={() => openPicker("end", day)}
                      >
                        <Text style={styles.timeBtnText}>
                          {formatTime(schedule[day].endTime)}
                        </Text>
                      </Pressable>
                    </View>
                  )}
                </View>
              ))}
            </View>
          </View>
        ) : (
          /* 요일별 모드 */
          <View style={styles.timeCard}>
            {DAYS.map((day, idx) => (
              <View key={day}>
                {idx > 0 && <View style={styles.timeSep} />}
                <View style={styles.dayHeaderRow}>
                  <Text style={styles.dayName}>{day}요일</Text>
                  <View style={styles.dayOpenRow}>
                    <Text style={styles.dayOpenLabel}>
                      {schedule[day].open ? "영업" : "휴무"}
                    </Text>
                    <Switch
                      value={schedule[day].open}
                      onValueChange={(v) =>
                        setSchedule((prev) => ({
                          ...prev,
                          [day]: { ...prev[day], open: v },
                        }))
                      }
                      trackColor={{ false: C.border, true: C.primary }}
                      thumbColor="#fff"
                    />
                  </View>
                </View>
                {schedule[day].open && (
                  <View style={styles.dayTimes}>
                    <Pressable
                      style={styles.timeBtn}
                      onPress={() => openPicker("start", day)}
                    >
                      <Text style={styles.timeBtnText}>
                        {formatTime(schedule[day].startTime)}
                      </Text>
                      <Feather name="chevron-down" size={12} color={C.primary} />
                    </Pressable>
                    <Text style={styles.timeDash}>~</Text>
                    <Pressable
                      style={styles.timeBtn}
                      onPress={() => openPicker("end", day)}
                    >
                      <Text style={styles.timeBtnText}>
                        {formatTime(schedule[day].endTime)}
                      </Text>
                      <Feather name="chevron-down" size={12} color={C.primary} />
                    </Pressable>
                  </View>
                )}
              </View>
            ))}
          </View>
        )}
      </ScrollView>

      <TimePickerModal
        visible={pickerVisible}
        time={pickerTime}
        onClose={() => setPickerVisible(false)}
        onSelect={handlePickerSelect}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: C.background },
  saveHeaderBtn: {
    fontSize: 15,
    fontFamily: "Inter_600SemiBold",
    color: C.primary,
  },

  modeCard: {
    flexDirection: "row",
    backgroundColor: C.surfaceSecondary,
    borderRadius: 12,
    padding: 4,
    marginBottom: 16,
  },
  modeBtn: {
    flex: 1,
    paddingVertical: 10,
    borderRadius: 10,
    alignItems: "center",
  },
  modeBtnActive: { backgroundColor: "#fff" },
  modeBtnText: {
    fontSize: 14,
    fontFamily: "Inter_500Medium",
    color: C.textSecondary,
  },
  modeBtnTextActive: {
    color: C.text,
    fontFamily: "Inter_600SemiBold",
  },

  sectionLabel: {
    fontSize: 13,
    fontFamily: "Inter_600SemiBold",
    color: C.textSecondary,
    marginBottom: 8,
    marginLeft: 2,
  },
  timeCard: {
    backgroundColor: "#fff",
    borderRadius: 14,
    borderWidth: 1,
    borderColor: C.border,
    overflow: "hidden",
    marginBottom: 16,
    padding: 16,
  },
  timeRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  timeLabel: {
    fontSize: 14,
    fontFamily: "Inter_400Regular",
    color: C.text,
  },
  timeBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 8,
    backgroundColor: C.primaryBg,
  },
  timeBtnText: {
    fontSize: 14,
    fontFamily: "Inter_600SemiBold",
    color: C.primary,
  },
  timeSep: { height: 1, backgroundColor: C.borderLight, marginVertical: 12 },

  dayHeaderRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: 8,
  },
  dayName: {
    fontSize: 15,
    fontFamily: "Inter_600SemiBold",
    color: C.text,
  },
  dayOpenRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  dayOpenLabel: {
    fontSize: 13,
    fontFamily: "Inter_500Medium",
    color: C.textSecondary,
  },
  dayTimes: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    marginBottom: 8,
  },
  timeDash: {
    fontSize: 14,
    fontFamily: "Inter_400Regular",
    color: C.textSecondary,
  },

  backdrop: {
    flex: 1,
    backgroundColor: "rgba(0,0,0,0.4)",
  },
  pickerSheet: {
    backgroundColor: "#fff",
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    padding: 20,
    paddingBottom: 32,
  },
  pickerHandle: {
    width: 36,
    height: 4,
    borderRadius: 2,
    backgroundColor: C.border,
    alignSelf: "center",
    marginBottom: 16,
  },
  pickerTitle: {
    fontSize: 17,
    fontFamily: "Inter_700Bold",
    color: C.text,
    marginBottom: 16,
  },
  pickerRow: {
    flexDirection: "row",
    alignItems: "flex-start",
    justifyContent: "center",
    gap: 16,
    marginBottom: 20,
  },
  pickerColumn: { alignItems: "center", width: 80 },
  pickerColumnLabel: {
    fontSize: 12,
    fontFamily: "Inter_500Medium",
    color: C.textSecondary,
    marginBottom: 8,
  },
  pickerScroll: { maxHeight: 200 },
  pickerItem: {
    paddingVertical: 10,
    paddingHorizontal: 16,
    borderRadius: 8,
    marginBottom: 4,
  },
  pickerItemSelected: { backgroundColor: C.primaryBg },
  pickerItemText: {
    fontSize: 18,
    fontFamily: "Inter_400Regular",
    color: C.text,
    textAlign: "center",
  },
  pickerItemTextSelected: {
    color: C.primary,
    fontFamily: "Inter_700Bold",
  },
  pickerColon: {
    fontSize: 24,
    fontFamily: "Inter_700Bold",
    color: C.text,
    paddingTop: 32,
  },
  pickerConfirm: {
    height: 50,
    borderRadius: 12,
    backgroundColor: C.primary,
    alignItems: "center",
    justifyContent: "center",
  },
  pickerConfirmText: {
    fontSize: 15,
    fontFamily: "Inter_600SemiBold",
    color: "#fff",
  },
});
