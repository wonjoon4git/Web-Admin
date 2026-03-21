import React, { useEffect, useState } from "react";
import {
  ActivityIndicator,
  Pressable,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  TextInput,
  View,
} from "react-native";
import { router } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useAuth } from "@/contexts/AuthContext";

const PRIMARY = "#2DB25E";
const TEXT_MAIN = "#111111";
const TEXT_SUB = "#888888";
const BORDER = "#E0E2E6";
const BG_CLOSED = "#F5F6F8";
const ERROR = "#E53935";

const BASE_URL = `https://${process.env.EXPO_PUBLIC_DOMAIN}/api/app`;

interface DayState {
  closed: boolean;
  open: string;
  close: string;
}

const DEFAULT_DAY: DayState = { closed: false, open: "09:00", close: "18:00" };

function TimeInput({
  value,
  onChange,
  disabled,
}: {
  value: string;
  onChange: (v: string) => void;
  disabled?: boolean;
}) {
  return (
    <TextInput
      style={[styles.timeInput, disabled && styles.timeInputDisabled]}
      value={value}
      onChangeText={(t) => {
        const cleaned = t.replace(/[^0-9:]/g, "");
        onChange(cleaned);
      }}
      placeholder="HH:MM"
      placeholderTextColor="#C0C2C6"
      maxLength={5}
      editable={!disabled}
      outlineStyle={"none" as any}
    />
  );
}

export default function BusinessHoursFormScreen() {
  const insets = useSafeAreaInsets();
  const { token } = useAuth();

  const [weekdays, setWeekdays] = useState<DayState>({ ...DEFAULT_DAY });
  const [saturday, setSaturday] = useState<DayState>({ ...DEFAULT_DAY });
  const [sunday, setSunday] = useState<DayState>({ ...DEFAULT_DAY, closed: true });
  const [breakEnabled, setBreakEnabled] = useState(false);
  const [breakStart, setBreakStart] = useState("12:00");
  const [breakEnd, setBreakEnd] = useState("13:00");

  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState("");

  const goBack = () => {
    if (router.canGoBack()) router.back();
    else router.replace("/business-info");
  };

  useEffect(() => {
    if (!token) return;
    (async () => {
      try {
        const res = await fetch(`${BASE_URL}/expert/business-hours`, {
          headers: { Authorization: `Bearer ${token}` },
        });
        if (res.ok) {
          const data = await res.json() as {
            businessHoursJson: {
              weekdays?: DayState;
              saturday?: DayState;
              sunday?: DayState;
              breakTime?: { start: string; end: string; enabled: boolean };
            } | null;
          };
          const j = data.businessHoursJson;
          if (j) {
            if (j.weekdays) setWeekdays(j.weekdays);
            if (j.saturday) setSaturday(j.saturday);
            if (j.sunday) setSunday(j.sunday);
            if (j.breakTime) {
              setBreakEnabled(j.breakTime.enabled);
              setBreakStart(j.breakTime.start);
              setBreakEnd(j.breakTime.end);
            }
          }
        }
      } finally {
        setLoading(false);
      }
    })();
  }, [token]);

  const handleSubmit = async () => {
    setErrorMsg("");
    setSubmitting(true);
    try {
      const businessHoursJson = {
        weekdays,
        saturday,
        sunday,
        breakTime: { start: breakStart, end: breakEnd, enabled: breakEnabled },
      };
      const res = await fetch(`${BASE_URL}/expert/business-hours`, {
        method: "PATCH",
        headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
        body: JSON.stringify({ businessHoursJson }),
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

  return (
    <View style={[styles.container, { paddingTop: insets.top }]}>
      {/* HEADER — expert-profile.tsx와 동일한 구조 */}
      <View style={styles.header}>
        <View style={styles.headerSide} />
        <Text style={styles.headerTitle}>영업시간</Text>
        <Pressable style={styles.headerSide} hitSlop={12} onPress={goBack}>
          <Text style={styles.closeText}>✕</Text>
        </Pressable>
      </View>

      <ScrollView
        style={styles.scroll}
        showsVerticalScrollIndicator={false}
        contentContainerStyle={{ paddingHorizontal: 20, paddingTop: 8, paddingBottom: 24 }}
        keyboardShouldPersistTaps="handled"
      >
        <Text style={styles.pageTitle}>영업시간을 입력해주세요</Text>

        {/* 요일별 */}
        {([
          { label: "평일", state: weekdays, setState: setWeekdays },
          { label: "토요일", state: saturday, setState: setSaturday },
          { label: "일요일", state: sunday, setState: setSunday },
        ] as const).map(({ label, state, setState }) => (
          <View key={label} style={styles.dayBlock}>
            <View style={styles.dayHeader}>
              <Text style={styles.dayLabel}>{label}</Text>
              <View style={styles.closedRow}>
                <Text style={styles.closedLabel}>휴무</Text>
                <Switch
                  value={state.closed}
                  onValueChange={(v) => setState((prev) => ({ ...prev, closed: v }))}
                  trackColor={{ false: "#DDD", true: PRIMARY }}
                  thumbColor="#fff"
                />
              </View>
            </View>
            {!state.closed && (
              <View style={styles.timeRow}>
                <View style={styles.timeBlock}>
                  <Text style={styles.timeLabel}>오픈</Text>
                  <TimeInput
                    value={state.open}
                    onChange={(v) => setState((prev) => ({ ...prev, open: v }))}
                  />
                </View>
                <Text style={styles.timeTilde}>~</Text>
                <View style={styles.timeBlock}>
                  <Text style={styles.timeLabel}>마감</Text>
                  <TimeInput
                    value={state.close}
                    onChange={(v) => setState((prev) => ({ ...prev, close: v }))}
                  />
                </View>
              </View>
            )}
          </View>
        ))}

        {/* 휴게시간 */}
        <View style={styles.breakBlock}>
          <View style={styles.dayHeader}>
            <Text style={styles.dayLabel}>휴게시간</Text>
            <Switch
              value={breakEnabled}
              onValueChange={setBreakEnabled}
              trackColor={{ false: "#DDD", true: PRIMARY }}
              thumbColor="#fff"
            />
          </View>
          {breakEnabled && (
            <View style={styles.timeRow}>
              <View style={styles.timeBlock}>
                <Text style={styles.timeLabel}>시작</Text>
                <TimeInput value={breakStart} onChange={setBreakStart} />
              </View>
              <Text style={styles.timeTilde}>~</Text>
              <View style={styles.timeBlock}>
                <Text style={styles.timeLabel}>종료</Text>
                <TimeInput value={breakEnd} onChange={setBreakEnd} />
              </View>
            </View>
          )}
        </View>

        <Text style={styles.hint}>시간 입력 형식: HH:MM (예: 09:00, 17:30)</Text>
      </ScrollView>

      <View style={[styles.footer, { paddingBottom: Math.max(insets.bottom, 16) }]}>
        {!!errorMsg && <Text style={styles.errorText}>{errorMsg}</Text>}
        <Pressable
          style={[styles.submitBtn, submitting && { opacity: 0.6 }]}
          onPress={handleSubmit}
          disabled={submitting}
        >
          {submitting ? (
            <ActivityIndicator color="#fff" />
          ) : (
            <Text style={styles.submitText}>저장하기</Text>
          )}
        </Pressable>
      </View>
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
    paddingHorizontal: 16,
    paddingVertical: 14,
  },
  headerSide: { width: 32, alignItems: "flex-end" },
  headerTitle: { fontSize: 16, fontWeight: "600", color: TEXT_MAIN },
  closeText: { fontSize: 18, color: "#555" },

  scroll: { flex: 1 },
  pageTitle: { fontSize: 20, fontWeight: "700", color: TEXT_MAIN, marginBottom: 28, marginTop: 4 },

  dayBlock: {
    marginBottom: 20,
    borderWidth: 1,
    borderColor: BORDER,
    borderRadius: 14,
    padding: 16,
    gap: 14,
  },
  breakBlock: {
    marginBottom: 12,
    borderWidth: 1,
    borderColor: BORDER,
    borderRadius: 14,
    padding: 16,
    gap: 14,
    backgroundColor: BG_CLOSED,
  },
  dayHeader: { flexDirection: "row", alignItems: "center", justifyContent: "space-between" },
  dayLabel: { fontSize: 15, fontWeight: "700", color: TEXT_MAIN },
  closedRow: { flexDirection: "row", alignItems: "center", gap: 8 },
  closedLabel: { fontSize: 13, color: TEXT_SUB },

  timeRow: { flexDirection: "row", alignItems: "center", gap: 10 },
  timeBlock: { flex: 1, gap: 6 },
  timeLabel: { fontSize: 12, color: TEXT_SUB },
  timeTilde: { fontSize: 18, color: TEXT_SUB, marginTop: 20 },
  timeInput: {
    borderWidth: 1, borderColor: BORDER, borderRadius: 10,
    paddingHorizontal: 14, paddingVertical: 12,
    fontSize: 15, color: TEXT_MAIN, textAlign: "center",
  },
  timeInputDisabled: { backgroundColor: BG_CLOSED, color: TEXT_SUB },

  hint: { fontSize: 12, color: TEXT_SUB, textAlign: "center", marginTop: 4 },

  footer: {
    paddingHorizontal: 20, paddingTop: 12, backgroundColor: "#fff",
    borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: "#EBEBEB",
  },
  errorText: { fontSize: 13, color: ERROR, marginBottom: 8, textAlign: "center" },
  submitBtn: { backgroundColor: PRIMARY, borderRadius: 14, paddingVertical: 16, alignItems: "center" },
  submitText: { fontSize: 16, fontWeight: "700", color: "#fff" },
});
