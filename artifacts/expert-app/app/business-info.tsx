import React, { useState, useEffect } from "react";
import {
  View, Text, StyleSheet, ScrollView, Pressable,
  ActivityIndicator, Alert, Platform, Switch,
} from "react-native";
import { Feather } from "@expo/vector-icons";
import { router } from "expo-router";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import Colors from "@/constants/colors";
import { authFetch } from "@/lib/api";

const GREEN = Colors.light.primary;

const DAYS = ["월", "화", "수", "목", "금", "토", "일"];
const DAY_KEYS = ["mon", "tue", "wed", "thu", "fri", "sat", "sun"];

const INTERVAL_OPTIONS = [
  { label: "30분", value: 30 },
  { label: "1시간", value: 60 },
  { label: "2시간", value: 120 },
];

const HOUR_OPTIONS = Array.from({ length: 24 }, (_, i) => {
  const h = i < 10 ? `0${i}` : `${i}`;
  return `${h}:00`;
});

interface DaySchedule {
  open: boolean;
  start: string;
  end: string;
}

type BusinessHours = Record<string, DaySchedule>;

const DEFAULT_HOURS: BusinessHours = {
  mon: { open: true, start: "09:00", end: "18:00" },
  tue: { open: true, start: "09:00", end: "18:00" },
  wed: { open: true, start: "09:00", end: "18:00" },
  thu: { open: true, start: "09:00", end: "18:00" },
  fri: { open: true, start: "09:00", end: "18:00" },
  sat: { open: false, start: "10:00", end: "17:00" },
  sun: { open: false, start: "10:00", end: "17:00" },
};

interface BusinessInfoData {
  schedulingInterval: number | null;
  businessHoursJson: unknown;
  shop: { id: number; name: string; address: string } | null;
}

export default function BusinessInfoScreen() {
  const insets = useSafeAreaInsets();
  const webTopInset = Platform.OS === "web" ? 0 : 0;
  const qc = useQueryClient();
  const [interval, setInterval] = useState(60);
  const [hours, setHours] = useState<BusinessHours>(DEFAULT_HOURS);
  const [expandedDay, setExpandedDay] = useState<string | null>(null);

  const { data, isLoading } = useQuery<BusinessInfoData>({
    queryKey: ["expertBusinessInfo"],
    queryFn: () => authFetch("/api/app/expert/business-hours"),
  });

  useEffect(() => {
    if (data) {
      setInterval(data.schedulingInterval ?? 60);
      if (data.businessHoursJson && typeof data.businessHoursJson === "object") {
        setHours({ ...DEFAULT_HOURS, ...(data.businessHoursJson as BusinessHours) });
      }
    }
  }, [data]);

  const mutation = useMutation({
    mutationFn: () =>
      authFetch("/api/app/expert/business-hours", {
        method: "PATCH",
        body: JSON.stringify({ schedulingInterval: interval, businessHoursJson: hours }),
      }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["expertBusinessInfo"] });
      Alert.alert("저장 완료", "영업 정보가 업데이트되었습니다.", [{ text: "확인", onPress: () => router.back() }]);
    },
    onError: () => Alert.alert("오류", "저장에 실패했습니다."),
  });

  const updateDay = (key: string, field: keyof DaySchedule, value: boolean | string) => {
    setHours(prev => ({ ...prev, [key]: { ...prev[key], [field]: value } }));
  };

  if (isLoading) {
    return <View style={{ flex: 1, alignItems: "center", justifyContent: "center" }}><ActivityIndicator color={GREEN} /></View>;
  }

  return (
    <View style={[styles.container, { paddingTop: insets.top + webTopInset }]}>
      <View style={styles.topBar}>
        <Pressable style={styles.backBtn} onPress={() => router.back()}>
          <Feather name="arrow-left" size={22} color={Colors.light.text} />
        </Pressable>
        <Text style={styles.topTitle}>영업 정보</Text>
        <View style={{ width: 32 }} />
      </View>

      <ScrollView contentContainerStyle={{ padding: 20, paddingBottom: 100 }}>
        {data?.shop && (
          <View style={styles.shopCard}>
            <Feather name="map-pin" size={16} color={GREEN} />
            <View style={{ flex: 1 }}>
              <Text style={styles.shopName}>{data.shop.name}</Text>
              <Text style={styles.shopAddress}>{data.shop.address}</Text>
            </View>
          </View>
        )}

        <Text style={styles.sectionTitle}>예약 간격</Text>
        <View style={styles.intervalRow}>
          {INTERVAL_OPTIONS.map(opt => (
            <Pressable
              key={opt.value}
              style={[styles.intervalBtn, interval === opt.value && styles.intervalBtnActive]}
              onPress={() => setInterval(opt.value)}
            >
              <Text style={[styles.intervalBtnText, interval === opt.value && styles.intervalBtnTextActive]}>{opt.label}</Text>
            </Pressable>
          ))}
        </View>

        <Text style={styles.sectionTitle}>영업 시간</Text>
        <View style={styles.hoursContainer}>
          {DAY_KEYS.map((key, i) => {
            const day = hours[key] ?? DEFAULT_HOURS[key];
            const isExpanded = expandedDay === key;
            return (
              <View key={key}>
                <Pressable style={styles.dayRow} onPress={() => setExpandedDay(isExpanded ? null : key)}>
                  <View style={styles.dayLeft}>
                    <Switch
                      value={day.open}
                      onValueChange={v => updateDay(key, "open", v)}
                      trackColor={{ false: "#E5E7EB", true: GREEN }}
                      thumbColor="#fff"
                    />
                    <Text style={[styles.dayName, !day.open && styles.dayNameOff]}>{DAYS[i]}</Text>
                  </View>
                  {day.open ? (
                    <View style={styles.dayRight}>
                      <Text style={styles.dayHours}>{day.start} - {day.end}</Text>
                      <Feather name={isExpanded ? "chevron-up" : "chevron-down"} size={16} color={Colors.light.textSecondary} />
                    </View>
                  ) : (
                    <Text style={styles.dayOff}>휴무</Text>
                  )}
                </Pressable>
                {isExpanded && day.open && (
                  <View style={styles.timePickerSection}>
                    <View style={styles.timeRow}>
                      <Text style={styles.timeLabel}>시작</Text>
                      <ScrollView horizontal showsHorizontalScrollIndicator={false}>
                        <View style={styles.timeOptions}>
                          {HOUR_OPTIONS.slice(6, 22).map(t => (
                            <Pressable key={t} style={[styles.timeOpt, day.start === t && styles.timeOptActive]} onPress={() => updateDay(key, "start", t)}>
                              <Text style={[styles.timeOptText, day.start === t && styles.timeOptTextActive]}>{t}</Text>
                            </Pressable>
                          ))}
                        </View>
                      </ScrollView>
                    </View>
                    <View style={styles.timeRow}>
                      <Text style={styles.timeLabel}>종료</Text>
                      <ScrollView horizontal showsHorizontalScrollIndicator={false}>
                        <View style={styles.timeOptions}>
                          {HOUR_OPTIONS.slice(6, 24).map(t => (
                            <Pressable key={t} style={[styles.timeOpt, day.end === t && styles.timeOptActive]} onPress={() => updateDay(key, "end", t)}>
                              <Text style={[styles.timeOptText, day.end === t && styles.timeOptTextActive]}>{t}</Text>
                            </Pressable>
                          ))}
                        </View>
                      </ScrollView>
                    </View>
                  </View>
                )}
                {i < DAY_KEYS.length - 1 && <View style={styles.dayDivider} />}
              </View>
            );
          })}
        </View>

        <Pressable
          style={[styles.saveBtn, mutation.isPending && { opacity: 0.6 }]}
          onPress={() => mutation.mutate()}
          disabled={mutation.isPending}
        >
          {mutation.isPending ? <ActivityIndicator size="small" color="#fff" /> : <Text style={styles.saveBtnText}>저장</Text>}
        </Pressable>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: "#fff" },
  topBar: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", paddingHorizontal: 16, paddingVertical: 12, borderBottomWidth: 1, borderBottomColor: "#F3F4F6" },
  backBtn: { width: 32, height: 32, alignItems: "center", justifyContent: "center" },
  topTitle: { fontSize: 17, fontFamily: "Inter_700Bold", color: Colors.light.text },
  shopCard: { flexDirection: "row", alignItems: "flex-start", gap: 10, backgroundColor: "#F9FAFB", borderRadius: 12, padding: 14, marginBottom: 20 },
  shopName: { fontSize: 15, fontFamily: "Inter_600SemiBold", color: Colors.light.text },
  shopAddress: { fontSize: 13, color: Colors.light.textSecondary, fontFamily: "Inter_400Regular", marginTop: 2 },
  sectionTitle: { fontSize: 15, fontFamily: "Inter_700Bold", color: Colors.light.text, marginBottom: 12 },
  intervalRow: { flexDirection: "row", gap: 10, marginBottom: 24 },
  intervalBtn: { flex: 1, paddingVertical: 12, borderRadius: 10, borderWidth: 1, borderColor: "#E5E7EB", alignItems: "center" },
  intervalBtnActive: { backgroundColor: GREEN, borderColor: GREEN },
  intervalBtnText: { fontSize: 14, fontFamily: "Inter_500Medium", color: Colors.light.textSecondary },
  intervalBtnTextActive: { color: "#fff", fontFamily: "Inter_600SemiBold" },
  hoursContainer: { backgroundColor: "#F9FAFB", borderRadius: 14, overflow: "hidden", marginBottom: 24, borderWidth: 1, borderColor: "#E5E7EB" },
  dayRow: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", padding: 14 },
  dayLeft: { flexDirection: "row", alignItems: "center", gap: 10 },
  dayName: { fontSize: 15, fontFamily: "Inter_600SemiBold", color: Colors.light.text },
  dayNameOff: { color: Colors.light.textSecondary },
  dayRight: { flexDirection: "row", alignItems: "center", gap: 6 },
  dayHours: { fontSize: 14, color: Colors.light.text, fontFamily: "Inter_400Regular" },
  dayOff: { fontSize: 13, color: Colors.light.textSecondary, fontFamily: "Inter_400Regular" },
  dayDivider: { height: 1, backgroundColor: "#E5E7EB", marginHorizontal: 14 },
  timePickerSection: { backgroundColor: "#fff", borderTopWidth: 1, borderTopColor: "#E5E7EB", padding: 14 },
  timeRow: { flexDirection: "row", alignItems: "center", marginBottom: 10 },
  timeLabel: { width: 30, fontSize: 12, color: Colors.light.textSecondary, fontFamily: "Inter_500Medium" },
  timeOptions: { flexDirection: "row", gap: 6 },
  timeOpt: { paddingHorizontal: 10, paddingVertical: 6, borderRadius: 8, borderWidth: 1, borderColor: "#E5E7EB" },
  timeOptActive: { backgroundColor: GREEN, borderColor: GREEN },
  timeOptText: { fontSize: 12, color: Colors.light.text, fontFamily: "Inter_400Regular" },
  timeOptTextActive: { color: "#fff", fontFamily: "Inter_500Medium" },
  saveBtn: { backgroundColor: GREEN, borderRadius: 12, paddingVertical: 16, alignItems: "center" },
  saveBtnText: { fontSize: 16, fontFamily: "Inter_700Bold", color: "#fff" },
});
