import React, { useEffect, useLayoutEffect, useRef, useState } from "react";
import {
  ActivityIndicator,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { router } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useAuth } from "@/contexts/AuthContext";
import { hs, vs, ms, useResponsive } from "@/utils/responsive";
import { DesktopShell } from "@/components/DesktopShell";
import { getApiBaseUrl } from "@/utils/api";

const PRIMARY = "#2DB25E";
const TEXT_MAIN = "#111111";
const TEXT_SUB = "#999999";
const BORDER = "#E0E2E6";
const ERROR = "#E53935";
const DRUM_CONFIRM = "#FF8C42";

const BASE_URL = getApiBaseUrl();

/* ─────────────────── Types ─────────────────── */
type DayHours = { open: string | null; close: string | null; closed: boolean };
type WeekdayMode = "same" | "different";
type DayKey = "weekdays" | "monday" | "tuesday" | "wednesday" | "thursday" | "friday" | "saturday" | "sunday";
interface PickerTarget { dayKey: DayKey; field: "open" | "close" }
interface BreakTarget { breakField: "start" | "end" }
type PickerTarget_ = PickerTarget | BreakTarget;

function isBreakTarget(t: PickerTarget_): t is BreakTarget {
  return "breakField" in t;
}

const EMPTY_DAY: DayHours = { open: null, close: null, closed: false };
const CLOSED_DAY: DayHours = { open: null, close: null, closed: true };

/* ─────────────────── Time helpers ─────────────────── */
const HOURS = [12, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11];

function getMinutes(interval: 30 | 60): number[] {
  if (interval === 60) return [0];
  return [0, 30];
}

function parse24(t: string, minutes: number[]): { ampm: 0 | 1; hour: number; minIdx: number } {
  const [h, m] = t.split(":").map(Number);
  const ampm: 0 | 1 = h < 12 ? 0 : 1;
  const hour = h === 0 ? 12 : h > 12 ? h - 12 : h;
  // Find nearest allowed minute
  const nearest = minutes.reduce((a, b) => Math.abs(b - m) < Math.abs(a - m) ? b : a, minutes[0]);
  const minIdx = minutes.indexOf(nearest);
  return { ampm, hour, minIdx: minIdx < 0 ? 0 : minIdx };
}

function build24(ampm: 0 | 1, hour: number, min: number): string {
  let h = hour;
  if (ampm === 0) { if (hour === 12) h = 0; }
  else { if (hour !== 12) h = hour + 12; }
  return `${String(h).padStart(2, "0")}:${String(min).padStart(2, "0")}`;
}

function displayTime(t: string | null): string {
  if (!t) return "시간 선택";
  const [hStr, mStr] = t.split(":");
  const h = parseInt(hStr, 10);
  const m = parseInt(mStr, 10);
  const ampm = h < 12 ? "오전" : "오후";
  const hour = h === 0 ? 12 : h > 12 ? h - 12 : h;
  return `${ampm} ${hour}:${String(m).padStart(2, "0")}`;
}

/* ─────────────────── DrumColumn ─────────────────── */
const ITEM_H = vs(48);
const VISIBLE_ITEMS = 5;

function DrumColumn({
  items,
  selectedIdx,
  onSelect,
  renderLabel,
}: {
  items: unknown[];
  selectedIdx: number;
  onSelect: (idx: number) => void;
  renderLabel: (item: unknown) => string;
}) {
  const ref = useRef<ScrollView>(null);

  useLayoutEffect(() => {
    setTimeout(() => {
      ref.current?.scrollTo({ y: selectedIdx * ITEM_H, animated: false });
    }, 50);
  }, []);

  return (
    <View style={drum.colWrap}>
      {/* Highlight bar */}
      <View style={drum.bar} pointerEvents="none" />
      <ScrollView
        ref={ref}
        style={{ height: ITEM_H * VISIBLE_ITEMS }}
        showsVerticalScrollIndicator={false}
        snapToInterval={ITEM_H}
        decelerationRate="fast"
        contentContainerStyle={{ paddingVertical: ITEM_H * 2 }}
        onMomentumScrollEnd={(e) => {
          const idx = Math.round(e.nativeEvent.contentOffset.y / ITEM_H);
          const clamped = Math.max(0, Math.min(items.length - 1, idx));
          onSelect(clamped);
        }}
        onScrollEndDrag={(e) => {
          const idx = Math.round(e.nativeEvent.contentOffset.y / ITEM_H);
          const clamped = Math.max(0, Math.min(items.length - 1, idx));
          onSelect(clamped);
          ref.current?.scrollTo({ y: clamped * ITEM_H, animated: true });
        }}
      >
        {items.map((item, i) => (
          <Pressable
            key={i}
            style={drum.item}
            onPress={() => {
              onSelect(i);
              ref.current?.scrollTo({ y: i * ITEM_H, animated: true });
            }}
          >
            <Text style={[drum.text, i === selectedIdx && drum.textSelected]}>
              {renderLabel(item)}
            </Text>
          </Pressable>
        ))}
      </ScrollView>
    </View>
  );
}

const drum = StyleSheet.create({
  colWrap: { flex: 1, position: "relative" },
  bar: {
    position: "absolute",
    top: ITEM_H * 2,
    left: hs(4),
    right: hs(4),
    height: ITEM_H,
    backgroundColor: "#EDEDEE",
    borderRadius: hs(10),
    zIndex: 0,
  },
  item: { height: ITEM_H, alignItems: "center", justifyContent: "center" },
  text: { fontSize: ms(17), color: "#AAAAAA" },
  textSelected: { fontSize: ms(20), color: TEXT_MAIN, fontWeight: "600" },
});

/* ─────────────────── Desktop Time Picker ─────────────────── */
function DesktopTimePicker({
  visible,
  initialTime,
  minutes,
  onConfirm,
  onCancel,
}: {
  visible: boolean;
  initialTime: string | null;
  minutes: number[];
  onConfirm: (time: string) => void;
  onCancel: () => void;
}) {
  const init = parse24(initialTime ?? "09:00", minutes);
  const [ampmIdx, setAmpmIdx] = useState<number>(init.ampm);
  const [hourIdx, setHourIdx] = useState<number>(HOURS.indexOf(init.hour) < 0 ? 0 : HOURS.indexOf(init.hour));
  const [minIdx, setMinIdx] = useState<number>(init.minIdx);

  useEffect(() => {
    if (visible) {
      const t = parse24(initialTime ?? "09:00", minutes);
      setAmpmIdx(t.ampm);
      setHourIdx(HOURS.indexOf(t.hour) < 0 ? 0 : HOURS.indexOf(t.hour));
      setMinIdx(t.minIdx);
    }
  }, [visible, initialTime, minutes]);

  if (!visible) return null;

  const selStyle: React.CSSProperties = {
    height: 36,
    border: "1px solid #E0E2E6",
    borderRadius: 8,
    padding: "0 8px",
    fontSize: 14,
    color: TEXT_MAIN,
    backgroundColor: "#fff",
    cursor: "pointer",
    outline: "none",
    flex: "1 1 0",
  };

  return (
    <Modal visible transparent animationType="fade" onRequestClose={onCancel}>
      <Pressable style={dtp.backdrop} onPress={onCancel} />
      <View style={dtp.centered}>
        <View style={dtp.card}>
          <Text style={dtp.title}>시간 선택</Text>
          {Platform.OS === "web" ? (
            React.createElement("div", { style: { display: "flex", gap: 8, alignItems: "center" } },
              React.createElement("select", {
                style: selStyle,
                value: ampmIdx,
                onChange: (e: React.ChangeEvent<HTMLSelectElement>) => setAmpmIdx(Number(e.target.value)),
              },
                React.createElement("option", { value: 0 }, "오전"),
                React.createElement("option", { value: 1 }, "오후"),
              ),
              React.createElement("select", {
                style: selStyle,
                value: hourIdx,
                onChange: (e: React.ChangeEvent<HTMLSelectElement>) => setHourIdx(Number(e.target.value)),
              },
                ...HOURS.map((h, i) =>
                  React.createElement("option", { key: i, value: i }, String(h))
                )
              ),
              React.createElement("span", { style: { fontSize: 18, color: "#888", flexShrink: 0 } }, ":"),
              React.createElement("select", {
                style: selStyle,
                value: minIdx,
                onChange: (e: React.ChangeEvent<HTMLSelectElement>) => setMinIdx(Number(e.target.value)),
              },
                ...minutes.map((m, i) =>
                  React.createElement("option", { key: i, value: i }, String(m).padStart(2, "0"))
                )
              ),
            )
          ) : (
            <View style={{ flexDirection: "row", gap: 8, alignItems: "center" }}>
              <Text style={dtp.previewTime}>
                {ampmIdx === 0 ? "오전" : "오후"} {HOURS[hourIdx]}:{String(minutes[minIdx]).padStart(2, "0")}
              </Text>
            </View>
          )}
          <View style={dtp.btnRow}>
            <Pressable style={dtp.cancelBtn} onPress={onCancel}>
              <Text style={dtp.cancelText}>취소</Text>
            </Pressable>
            <Pressable
              style={dtp.confirmBtn}
              onPress={() => onConfirm(build24(ampmIdx as 0 | 1, HOURS[hourIdx], minutes[minIdx]))}
            >
              <Text style={dtp.confirmText}>확인</Text>
            </Pressable>
          </View>
        </View>
      </View>
    </Modal>
  );
}

const dtp = StyleSheet.create({
  backdrop: {
    position: "absolute" as any,
    top: 0, left: 0, right: 0, bottom: 0,
    backgroundColor: "rgba(0,0,0,0.25)",
  },
  centered: {
    position: "absolute" as any,
    top: 0, left: 0, right: 0, bottom: 0,
    alignItems: "center",
    justifyContent: "center",
    pointerEvents: "box-none" as any,
  },
  card: {
    backgroundColor: "#fff",
    borderRadius: 16,
    padding: 24,
    width: 320,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.18,
    shadowRadius: 24,
    gap: 16,
  },
  title: { fontSize: 16, fontWeight: "700", color: TEXT_MAIN },
  previewTime: { fontSize: 20, fontWeight: "700", color: PRIMARY },
  btnRow: { flexDirection: "row", gap: 10, marginTop: 4 },
  cancelBtn: {
    flex: 1, paddingVertical: 11, borderRadius: 10,
    borderWidth: 1, borderColor: "#E0E2E6",
    alignItems: "center",
  },
  cancelText: { fontSize: 15, fontWeight: "600", color: "#666" },
  confirmBtn: {
    flex: 1, paddingVertical: 11, borderRadius: 10,
    backgroundColor: PRIMARY, alignItems: "center",
  },
  confirmText: { fontSize: 15, fontWeight: "600", color: "#fff" },
});

/* ─────────────────── TimePicker Modal (mobile) ─────────────────── */
function TimePickerModal({
  visible,
  initialTime,
  minutes,
  onConfirm,
  onCancel,
}: {
  visible: boolean;
  initialTime: string | null;
  minutes: number[];
  onConfirm: (time: string) => void;
  onCancel: () => void;
}) {
  const init = parse24(initialTime ?? "09:00", minutes);
  const [ampmIdx, setAmpmIdx] = useState<number>(init.ampm);
  const [hourIdx, setHourIdx] = useState<number>(HOURS.indexOf(init.hour) < 0 ? 0 : HOURS.indexOf(init.hour));
  const [minIdx, setMinIdx] = useState<number>(init.minIdx);

  useEffect(() => {
    if (visible) {
      const t = parse24(initialTime ?? "09:00", minutes);
      setAmpmIdx(t.ampm);
      setHourIdx(HOURS.indexOf(t.hour) < 0 ? 0 : HOURS.indexOf(t.hour));
      setMinIdx(t.minIdx);
    }
  }, [visible, initialTime, minutes]);

  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onCancel}>
      <View style={tp.overlay}>
        <View style={tp.sheet}>
          <View style={tp.cols}>
            <DrumColumn
              items={["오전", "오후"]}
              selectedIdx={ampmIdx}
              onSelect={setAmpmIdx}
              renderLabel={(v) => String(v)}
            />
            <DrumColumn
              items={HOURS}
              selectedIdx={hourIdx}
              onSelect={setHourIdx}
              renderLabel={(v) => String(v)}
            />
            <DrumColumn
              items={minutes}
              selectedIdx={minIdx}
              onSelect={setMinIdx}
              renderLabel={(v) => String(v).padStart(2, "0")}
            />
          </View>
          <Pressable
            style={tp.confirmBtn}
            onPress={() => onConfirm(build24(ampmIdx as 0 | 1, HOURS[hourIdx], minutes[minIdx]))}
          >
            <Text style={tp.confirmText}>확인</Text>
          </Pressable>
        </View>
        <Pressable style={tp.cancelBtn} onPress={onCancel}>
          <Text style={tp.cancelText}>취소</Text>
        </Pressable>
      </View>
    </Modal>
  );
}

const tp = StyleSheet.create({
  overlay: { flex: 1, justifyContent: "flex-end", backgroundColor: "rgba(0,0,0,0.35)" },
  sheet: {
    backgroundColor: "#fff",
    borderRadius: hs(14),
    marginHorizontal: hs(8),
    marginBottom: vs(8),
    paddingHorizontal: hs(16),
    paddingTop: vs(16),
    paddingBottom: vs(8),
    overflow: "hidden",
  },
  cols: { flexDirection: "row", gap: hs(4) },
  confirmBtn: { paddingVertical: vs(14), alignItems: "center" },
  confirmText: { fontSize: ms(17), fontWeight: "600", color: DRUM_CONFIRM },
  cancelBtn: {
    backgroundColor: "#fff",
    borderRadius: hs(14),
    marginHorizontal: hs(8),
    marginBottom: vs(24),
    paddingVertical: vs(14),
    alignItems: "center",
  },
  cancelText: { fontSize: ms(17), color: TEXT_MAIN },
});

/* ─────────────────── Checkbox ─────────────────── */
function Checkbox({ checked, onToggle }: { checked: boolean; onToggle: () => void }) {
  return (
    <Pressable onPress={onToggle} hitSlop={8} style={cb.wrap}>
      <View style={[cb.box, checked && cb.boxChecked]}>
        {checked && <Text style={cb.check}>✓</Text>}
      </View>
      <Text style={[cb.label, checked && cb.labelChecked]}>휴무</Text>
    </Pressable>
  );
}
const cb = StyleSheet.create({
  wrap: { flexDirection: "row", alignItems: "center", gap: hs(6) },
  box: { width: hs(20), height: hs(20), borderWidth: 1.5, borderColor: "#CCC", borderRadius: hs(4) },
  boxChecked: { backgroundColor: PRIMARY, borderColor: PRIMARY },
  check: { fontSize: ms(12), color: "#fff", textAlign: "center", lineHeight: ms(19) },
  label: { fontSize: ms(14), color: TEXT_SUB },
  labelChecked: { color: PRIMARY, fontWeight: "600" },
});

/* ─────────────────── TimeBox ─────────────────── */
function TimeBox({
  label,
  value,
  onPress,
  disabled,
}: {
  label: string;
  value: string | null;
  onPress: () => void;
  disabled?: boolean;
}) {
  const hasVal = !!value;
  return (
    <Pressable
      style={[tbx.wrap, hasVal && tbx.wrapFilled, disabled && tbx.wrapDisabled]}
      onPress={onPress}
      disabled={disabled}
    >
      <Text style={tbx.labelText}>{label}</Text>
      <Text style={[tbx.value, !hasVal && tbx.placeholder, disabled && tbx.disabledText]}>
        {hasVal ? displayTime(value) : "시간 선택"}
      </Text>
    </Pressable>
  );
}
const tbx = StyleSheet.create({
  wrap: {
    flex: 1, flexDirection: "row", alignItems: "center", gap: hs(6),
    borderWidth: 1, borderColor: BORDER, borderRadius: hs(10),
    paddingHorizontal: hs(10), paddingVertical: vs(12),
  },
  wrapFilled: { borderColor: PRIMARY, backgroundColor: "#F0FAF5" },
  wrapDisabled: { backgroundColor: "#F5F6F8", borderColor: BORDER },
  labelText: { fontSize: ms(12), color: TEXT_SUB, flexShrink: 0 },
  value: { fontSize: ms(13), fontWeight: "600", color: TEXT_MAIN, flexShrink: 1 },
  placeholder: { color: "#C0C2C6", fontWeight: "400" },
  disabledText: { color: "#C0C2C6" },
});

/* ─────────────────── DayRow ─────────────────── */
function DayRow({
  label,
  hours,
  onChange,
  onOpenPicker,
}: {
  label: string;
  hours: DayHours;
  onChange: (h: DayHours) => void;
  onOpenPicker: (field: "open" | "close") => void;
}) {
  return (
    <View style={styles.dayRow}>
      <View style={styles.dayRowHeader}>
        <Text style={styles.dayLabel}>{label}</Text>
        <Checkbox checked={hours.closed} onToggle={() => onChange({ ...hours, closed: !hours.closed })} />
      </View>
      {!hours.closed && (
        <View style={styles.timeBoxRow}>
          <TimeBox label="시작" value={hours.open} onPress={() => onOpenPicker("open")} />
          <TimeBox label="종료" value={hours.close} onPress={() => onOpenPicker("close")} />
        </View>
      )}
    </View>
  );
}

/* ─────────────────── Main Screen ─────────────────── */
export default function BusinessHoursFormScreen() {
  const insets = useSafeAreaInsets();
  const { token } = useAuth();
  const { isDesktop } = useResponsive();

  const [schedulingInterval, setSchedulingInterval] = useState<30 | 60>(60);
  const [weekdayMode, setWeekdayMode] = useState<WeekdayMode>("same");

  const [dayMap, setDayMap] = useState<Record<DayKey, DayHours>>({
    weekdays: { ...EMPTY_DAY },
    monday: { ...EMPTY_DAY },
    tuesday: { ...EMPTY_DAY },
    wednesday: { ...EMPTY_DAY },
    thursday: { ...EMPTY_DAY },
    friday: { ...EMPTY_DAY },
    saturday: { ...EMPTY_DAY },
    sunday: { ...CLOSED_DAY },
  });

  const [breakEnabled, setBreakEnabled] = useState(false);
  const [breakStart, setBreakStart] = useState<string | null>(null);
  const [breakEnd, setBreakEnd] = useState<string | null>(null);

  const [pickerVisible, setPickerVisible] = useState(false);
  const [pickerTarget, setPickerTarget] = useState<PickerTarget_ | null>(null);
  const [pickerInitial, setPickerInitial] = useState<string | null>(null);

  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState("");

  const goBack = () => {
    if (router.canGoBack()) router.back();
    else router.replace("/business-info");
  };

  /* Load existing data */
  useEffect(() => {
    if (!token) return;
    (async () => {
      try {
        const res = await fetch(`${BASE_URL}/expert/business-hours`, {
          headers: { Authorization: `Bearer ${token}` },
        });
        if (res.ok) {
          const data = await res.json() as {
            schedulingInterval: number | null;
            businessHoursJson: Record<string, unknown> | null;
          };
          if (data.schedulingInterval) {
            setSchedulingInterval(data.schedulingInterval === 30 ? 30 : 60);
          }
          const j = data.businessHoursJson;
          if (j) {
            if (j.weekdayMode === "different") setWeekdayMode("different");
            const loadDay = (key: DayKey): DayHours => {
              const d = j[key] as DayHours | undefined;
              return d ? d : key === "sunday" ? { ...CLOSED_DAY } : { ...EMPTY_DAY };
            };
            setDayMap({
              weekdays: loadDay("weekdays"),
              monday: loadDay("monday"),
              tuesday: loadDay("tuesday"),
              wednesday: loadDay("wednesday"),
              thursday: loadDay("thursday"),
              friday: loadDay("friday"),
              saturday: loadDay("saturday"),
              sunday: loadDay("sunday"),
            });
            if (j.breakTime && typeof j.breakTime === "object") {
              const bt = j.breakTime as { enabled?: boolean; start?: string; end?: string };
              setBreakEnabled(!!bt.enabled);
              setBreakStart(bt.start ?? null);
              setBreakEnd(bt.end ?? null);
            }
          }
        }
      } finally {
        setLoading(false);
      }
    })();
  }, [token]);

  const updateDay = (key: DayKey, h: DayHours) => {
    setDayMap((prev) => ({ ...prev, [key]: h }));
  };

  const openPicker = (target: PickerTarget_) => {
    setPickerTarget(target);
    if (isBreakTarget(target)) {
      setPickerInitial(target.breakField === "start" ? breakStart : breakEnd);
    } else {
      setPickerInitial(dayMap[target.dayKey][target.field]);
    }
    setPickerVisible(true);
  };

  const handlePickerConfirm = (time: string) => {
    setPickerVisible(false);
    if (!pickerTarget) return;
    if (isBreakTarget(pickerTarget)) {
      if (pickerTarget.breakField === "start") setBreakStart(time);
      else setBreakEnd(time);
    } else {
      updateDay(pickerTarget.dayKey, {
        ...dayMap[pickerTarget.dayKey],
        [pickerTarget.field]: time,
      });
    }
  };

  const handleSubmit = async () => {
    setErrorMsg("");
    setSubmitting(true);
    try {
      const businessHoursJson = {
        weekdayMode,
        weekdays: dayMap.weekdays,
        monday: dayMap.monday,
        tuesday: dayMap.tuesday,
        wednesday: dayMap.wednesday,
        thursday: dayMap.thursday,
        friday: dayMap.friday,
        saturday: dayMap.saturday,
        sunday: dayMap.sunday,
        breakTime: { enabled: breakEnabled, start: breakStart ?? "12:00", end: breakEnd ?? "13:00" },
      };
      const res = await fetch(`${BASE_URL}/expert/business-hours`, {
        method: "PATCH",
        headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
        body: JSON.stringify({ schedulingInterval, businessHoursJson }),
      });
      if (!res.ok) {
        const err = await res.json().catch(() => ({})) as { error?: string };
        setErrorMsg(err.error || "저장에 실패했습니다.");
        return;
      }
      goBack();
    } catch {
      setErrorMsg("네트워크 오류가 발생했습니다.");
    } finally {
      setSubmitting(false);
    }
  };

  if (loading) {
    return (
      <View style={[styles.container, { paddingTop: insets.top }]}>
        <View style={styles.center}><ActivityIndicator color={PRIMARY} /></View>
      </View>
    );
  }

  const WEEKDAYS_DIFF: { key: DayKey; label: string }[] = [
    { key: "monday", label: "월요일" },
    { key: "tuesday", label: "화요일" },
    { key: "wednesday", label: "수요일" },
    { key: "thursday", label: "목요일" },
    { key: "friday", label: "금요일" },
  ];

  const scrollBody = (
    <ScrollView
      style={styles.scroll}
      showsVerticalScrollIndicator={false}
      contentContainerStyle={{ paddingHorizontal: 20, paddingBottom: 24 }}
      keyboardShouldPersistTaps="handled"
    >
      <Text style={styles.sectionTitle}>예약 간격을 선택해주세요</Text>
      <View style={styles.segRow}>
        <Pressable
          style={[styles.segBtn, schedulingInterval === 30 && styles.segBtnActive]}
          onPress={() => setSchedulingInterval(30)}
        >
          <Text style={[styles.segText, schedulingInterval === 30 && styles.segTextActive]}>30분 간격</Text>
        </Pressable>
        <Pressable
          style={[styles.segBtn, schedulingInterval === 60 && styles.segBtnActive]}
          onPress={() => setSchedulingInterval(60)}
        >
          <Text style={[styles.segText, schedulingInterval === 60 && styles.segTextActive]}>1시간 간격</Text>
        </Pressable>
      </View>

      <Text style={[styles.sectionTitle, { marginTop: 28 }]}>평일 영업시간이 일정한가요?</Text>
      <View style={styles.segRow}>
        <Pressable
          style={[styles.segBtn, weekdayMode === "different" && styles.segBtnActive]}
          onPress={() => setWeekdayMode("different")}
        >
          <Text style={[styles.segText, weekdayMode === "different" && styles.segTextActive]}>요일별 다르게</Text>
        </Pressable>
        <Pressable
          style={[styles.segBtn, weekdayMode === "same" && styles.segBtnActive]}
          onPress={() => setWeekdayMode("same")}
        >
          <Text style={[styles.segText, weekdayMode === "same" && styles.segTextActive]}>모두 동일</Text>
        </Pressable>
      </View>

      <Text style={[styles.sectionTitle, { marginTop: 28 }]}>영업시간을 설정해주세요</Text>

      {weekdayMode === "same" ? (
        <DayRow
          label="평일"
          hours={dayMap.weekdays}
          onChange={(h) => updateDay("weekdays", h)}
          onOpenPicker={(f) => openPicker({ dayKey: "weekdays", field: f })}
        />
      ) : (
        WEEKDAYS_DIFF.map(({ key, label }) => (
          <DayRow
            key={key}
            label={label}
            hours={dayMap[key]}
            onChange={(h) => updateDay(key, h)}
            onOpenPicker={(f) => openPicker({ dayKey: key, field: f })}
          />
        ))
      )}

      <DayRow
        label="토요일"
        hours={dayMap.saturday}
        onChange={(h) => updateDay("saturday", h)}
        onOpenPicker={(f) => openPicker({ dayKey: "saturday", field: f })}
      />

      <DayRow
        label="일요일"
        hours={dayMap.sunday}
        onChange={(h) => updateDay("sunday", h)}
        onOpenPicker={(f) => openPicker({ dayKey: "sunday", field: f })}
      />

      <Text style={[styles.sectionTitle, { marginTop: 28 }]}>휴게시간을 설정해주세요</Text>
      <View style={styles.dayRow}>
        <View style={styles.dayRowHeader}>
          <Text style={styles.dayLabel}>휴게시간</Text>
          <Pressable onPress={() => setBreakEnabled((v) => !v)} hitSlop={8} style={cb.wrap}>
            <View style={[cb.box, breakEnabled && cb.boxChecked]}>
              {breakEnabled && <Text style={cb.check}>✓</Text>}
            </View>
            <Text style={[cb.label, breakEnabled && cb.labelChecked]}>사용</Text>
          </Pressable>
        </View>
        <View style={styles.timeBoxRow}>
          <TimeBox
            label="시작"
            value={breakStart}
            onPress={() => openPicker({ breakField: "start" })}
            disabled={!breakEnabled}
          />
          <TimeBox
            label="종료"
            value={breakEnd}
            onPress={() => openPicker({ breakField: "end" })}
            disabled={!breakEnabled}
          />
        </View>
      </View>
    </ScrollView>
  );

  const timePicker = isDesktop ? (
    <DesktopTimePicker
      visible={pickerVisible}
      initialTime={pickerInitial}
      minutes={getMinutes(schedulingInterval)}
      onConfirm={handlePickerConfirm}
      onCancel={() => setPickerVisible(false)}
    />
  ) : (
    <TimePickerModal
      visible={pickerVisible}
      initialTime={pickerInitial}
      minutes={getMinutes(schedulingInterval)}
      onConfirm={handlePickerConfirm}
      onCancel={() => setPickerVisible(false)}
    />
  );

  if (isDesktop) {
    return (
      <DesktopShell>
        <View style={dStyles.pageHeader}>
          <Pressable style={dStyles.backBtn} onPress={goBack}>
            <Text style={dStyles.backText}>← 뒤로</Text>
          </Pressable>
          <Text style={dStyles.pageTitle}>영업시간 설정</Text>
        </View>
        <View style={dStyles.card}>
          {scrollBody}
          {!!errorMsg && <Text style={styles.errorText}>{errorMsg}</Text>}
          <Pressable
            style={[dStyles.submitBtn, submitting && { opacity: 0.6 }]}
            onPress={handleSubmit}
            disabled={submitting}
          >
            {submitting ? <ActivityIndicator color="#fff" /> : <Text style={styles.submitText}>등록하기</Text>}
          </Pressable>
        </View>
        {timePicker}
      </DesktopShell>
    );
  }

  return (
    <View style={[styles.container, { paddingTop: insets.top }]}>
      <View style={styles.header}>
        <View style={styles.headerSide} />
        <Text style={styles.headerTitle}>영업시간 설정</Text>
        <Pressable style={styles.headerSide} hitSlop={12} onPress={goBack}>
          <Text style={styles.closeText}>✕</Text>
        </Pressable>
      </View>

      {scrollBody}

      <View style={[styles.footer, { paddingBottom: Math.max(insets.bottom, 16) }]}>
        {!!errorMsg && <Text style={styles.errorText}>{errorMsg}</Text>}
        <Pressable
          style={[styles.submitBtn, submitting && { opacity: 0.6 }]}
          onPress={handleSubmit}
          disabled={submitting}
        >
          {submitting ? <ActivityIndicator color="#fff" /> : <Text style={styles.submitText}>등록하기</Text>}
        </Pressable>
      </View>

      {timePicker}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: "#fff" },
  center: { flex: 1, alignItems: "center", justifyContent: "center" },

  header: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: hs(16),
    paddingVertical: vs(14),
  },
  headerSide: { width: hs(32), alignItems: "flex-end" },
  headerTitle: { fontSize: ms(16), fontWeight: "600", color: TEXT_MAIN },
  closeText: { fontSize: ms(18), color: "#555" },

  scroll: { flex: 1 },

  sectionTitle: { fontSize: ms(17), fontWeight: "700", color: TEXT_MAIN, marginBottom: vs(14) },

  /* Segment toggle */
  segRow: { flexDirection: "row", gap: hs(10) },
  segBtn: {
    flex: 1,
    paddingVertical: vs(13),
    borderRadius: hs(12),
    borderWidth: 1,
    borderColor: BORDER,
    alignItems: "center",
    backgroundColor: "#fff",
  },
  segBtnActive: { backgroundColor: PRIMARY, borderColor: PRIMARY },
  segText: { fontSize: ms(15), fontWeight: "600", color: TEXT_SUB },
  segTextActive: { color: "#fff" },

  /* Day row */
  dayRow: { marginBottom: vs(14) },
  dayRowHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: vs(10),
  },
  dayLabel: { fontSize: ms(15), fontWeight: "600", color: TEXT_MAIN },
  timeBoxRow: { flexDirection: "row", gap: hs(10) },

  /* Footer */
  footer: {
    paddingHorizontal: hs(20),
    paddingTop: vs(12),
    backgroundColor: "#fff",
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: "#EBEBEB",
  },
  errorText: { fontSize: ms(13), color: ERROR, marginBottom: vs(8), textAlign: "center" },
  submitBtn: { backgroundColor: PRIMARY, borderRadius: hs(14), paddingVertical: vs(16), alignItems: "center" },
  submitText: { fontSize: ms(16), fontWeight: "700", color: "#fff" },
});

const dStyles = StyleSheet.create({
  pageHeader: { flexDirection: "row", alignItems: "center", gap: 12, marginBottom: 28 },
  backBtn: { padding: 4 },
  backText: { fontSize: 15, color: PRIMARY, fontWeight: "600" },
  pageTitle: { fontSize: 26, fontWeight: "800", color: TEXT_MAIN },
  card: {
    backgroundColor: "#fff",
    borderRadius: 20,
    borderWidth: 1,
    borderColor: "#E0E2E6",
    padding: 32,
    maxWidth: 640,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.06,
    shadowRadius: 12,
    overflow: "hidden",
  },
  submitBtn: {
    backgroundColor: PRIMARY,
    borderRadius: 14,
    paddingVertical: 16,
    alignItems: "center",
    marginTop: 16,
    marginHorizontal: 20,
    marginBottom: 24,
  },
});
