import React, { useCallback, useEffect, useRef, useState } from "react";
import {
  ActivityIndicator,
  Image,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { useAuth } from "@/contexts/AuthContext";
import { getApiBaseUrl } from "@/utils/api";

const PRIMARY = "#2DB25E";
const TEXT_MAIN = "#111111";
const TEXT_SUB = "#888888";
const BORDER = "#EBEBEB";
const BORDER2 = "#E0E2E6";
const ERROR = "#E53935";

const ICON_ALERT = require("../../assets/images/icon-alert-hex.png");
const ICON_LOCATION = require("../../assets/images/my-icon-location.png");
const ICON_SEARCH = require("../../assets/images/icon-search.png");

const BASE_URL = getApiBaseUrl();
const KAKAO_KEY = process.env.EXPO_PUBLIC_KAKAO_MAP_JS_KEY ?? "";

/* ── Daum Postcode ── */
declare global {
  interface Window {
    daum?: {
      Postcode: new (opts: {
        oncomplete: (d: { address: string; roadAddress: string; jibunAddress: string }) => void;
      }) => { open: () => void };
    };
  }
}

function loadDaumPostcode(): Promise<void> {
  return new Promise((resolve) => {
    if (typeof window === "undefined") { resolve(); return; }
    if (window.daum?.Postcode) { resolve(); return; }
    const s = document.createElement("script");
    s.src = "https://t1.daumcdn.net/mapjsapi/bundle/postcode/prod/postcode.v2.js";
    s.onload = () => resolve();
    document.head.appendChild(s);
  });
}

/* ── Shop Form Panel ── */
function ShopFormPanel({
  token,
  shopId,
  initialName,
  initialAddress,
  onSaved,
  onCancel,
}: {
  token: string;
  shopId?: number;
  initialName: string;
  initialAddress: string;
  onSaved: () => void;
  onCancel: () => void;
}) {
  const [name, setName] = useState(initialName);
  const [baseAddress, setBaseAddress] = useState(initialAddress);
  const [detailAddress, setDetailAddress] = useState("");
  const [searchLoading, setSearchLoading] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState("");
  const [nameFocused, setNameFocused] = useState(false);
  const [detailFocused, setDetailFocused] = useState(false);

  const openDaumPostcode = async () => {
    if (Platform.OS !== "web") return;
    setSearchLoading(true);
    try {
      await loadDaumPostcode();
      new window.daum!.Postcode({
        oncomplete: (data) => {
          setBaseAddress(data.roadAddress || data.jibunAddress || data.address);
          setDetailAddress("");
        },
      }).open();
    } finally {
      setSearchLoading(false);
    }
  };

  const handleSubmit = async () => {
    setErrorMsg("");
    if (!name.trim()) { setErrorMsg("가게명을 입력해주세요."); return; }
    if (!baseAddress.trim()) { setErrorMsg("가게 위치를 검색해주세요."); return; }
    const fullAddress = detailAddress.trim()
      ? `${baseAddress.trim()} ${detailAddress.trim()}`
      : baseAddress.trim();
    setSubmitting(true);
    try {
      const res = await fetch(`${BASE_URL}/expert/shop`, {
        method: "PATCH",
        headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
        body: JSON.stringify({ name: name.trim(), address: fullAddress }),
      });
      if (!res.ok) {
        const err = await res.json().catch(() => ({})) as { error?: string };
        setErrorMsg(err.error ?? "저장에 실패했습니다.");
        return;
      }
      onSaved();
    } catch {
      setErrorMsg("네트워크 오류가 발생했습니다.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <View style={sf.root}>
      <View style={sf.formHeader}>
        <Text style={sf.formTitle}>가게 정보 {shopId ? "수정" : "추가"}</Text>
        <Pressable onPress={onCancel} style={sf.cancelBtn}>
          <Text style={sf.cancelTxt}>취소</Text>
        </Pressable>
      </View>

      <View style={sf.field}>
        <Text style={sf.label}>가게명</Text>
        <TextInput
          style={[sf.input, nameFocused && sf.inputFocused]}
          placeholder="가게명 입력"
          placeholderTextColor="#BEBFC2"
          value={name}
          onChangeText={setName}
          onFocus={() => setNameFocused(true)}
          onBlur={() => setNameFocused(false)}
          maxLength={50}
        />
      </View>

      <View style={sf.field}>
        <Text style={sf.label}>가게 위치</Text>
        <Pressable
          style={[sf.searchRow, !!baseAddress && sf.searchRowFilled]}
          onPress={openDaumPostcode}
          disabled={searchLoading}
        >
          {searchLoading
            ? <ActivityIndicator size="small" color={TEXT_SUB} />
            : <Image source={ICON_SEARCH} style={[sf.searchIcon, { tintColor: "#BEBFC2" } as any]} resizeMode="contain" />
          }
          <Text style={[sf.searchText, !!baseAddress && sf.searchTextFilled]} numberOfLines={1}>
            {baseAddress || "도로명/건물명/지번으로 검색"}
          </Text>
        </Pressable>
        <TextInput
          style={[sf.input, { marginTop: 8 }, detailFocused && sf.inputFocused]}
          placeholder="상세 주소 입력 (선택)"
          placeholderTextColor="#BEBFC2"
          value={detailAddress}
          onChangeText={setDetailAddress}
          onFocus={() => setDetailFocused(true)}
          onBlur={() => setDetailFocused(false)}
          maxLength={100}
        />
      </View>

      {!!errorMsg && <Text style={sf.errorTxt}>{errorMsg}</Text>}

      <Pressable style={[sf.submitBtn, submitting && { opacity: 0.6 }]} onPress={handleSubmit} disabled={submitting}>
        {submitting ? <ActivityIndicator color="#fff" /> : <Text style={sf.submitTxt}>{shopId ? "수정하기" : "등록하기"}</Text>}
      </Pressable>
    </View>
  );
}

/* ── Kakao mini map ── */
function KakaoMapMini({ lat, lng }: { lat: number; lng: number }) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  useEffect(() => {
    if (Platform.OS !== "web") return;
    const win = window as typeof window & { kakao?: { maps: { load: (fn: () => void) => void; LatLng: new (lat: number, lng: number) => object; Map: new (el: HTMLElement, opts: object) => object; Marker: new (opts: object) => { setMap: (m: object) => void } } } };
    const initMap = () => {
      if (!containerRef.current || !win.kakao?.maps) return;
      const { LatLng, Map, Marker } = win.kakao.maps;
      const center = new LatLng(lat, lng);
      const map = new Map(containerRef.current, { center, level: 4 });
      const marker = new Marker({ position: center });
      marker.setMap(map);
    };
    if (win.kakao?.maps) { win.kakao.maps.load(initMap); }
    else {
      const scriptId = "kakao-maps-sdk";
      if (!document.getElementById(scriptId)) {
        const s = document.createElement("script");
        s.id = scriptId;
        s.src = `https://dapi.kakao.com/v2/maps/sdk.js?appkey=${KAKAO_KEY}&autoload=false`;
        s.onload = () => win.kakao?.maps.load(initMap);
        document.head.appendChild(s);
      } else {
        document.getElementById(scriptId)!.addEventListener("load", () => win.kakao?.maps.load(initMap));
      }
    }
  }, [lat, lng]);
  return React.createElement("div", {
    ref: (el: HTMLDivElement | null) => { containerRef.current = el; },
    style: { width: "100%", height: "100%", borderRadius: 14 },
  });
}

/* ── Types ── */
interface Shop { id: number; name: string; address: string; lat?: number | null; lng?: number | null }
interface DayHours { open: string; close: string; closed: boolean }
interface BusinessHoursJson {
  weekdayMode?: "same" | "different";
  weekdays?: DayHours;
  monday?: DayHours; tuesday?: DayHours; wednesday?: DayHours; thursday?: DayHours; friday?: DayHours;
  saturday?: DayHours; sunday?: DayHours;
  breakTime?: { start: string; end: string; enabled: boolean };
}

const DIFF_DAYS: { key: keyof BusinessHoursJson; label: string }[] = [
  { key: "monday", label: "월요일" }, { key: "tuesday", label: "화요일" },
  { key: "wednesday", label: "수요일" }, { key: "thursday", label: "목요일" },
  { key: "friday", label: "금요일" },
];

function formatTime(t: string): string {
  const [hStr, mStr] = t.split(":");
  const h = parseInt(hStr, 10), m = parseInt(mStr, 10);
  const ampm = h < 12 ? "오전" : "오후";
  const hour = h === 0 ? 12 : h > 12 ? h - 12 : h;
  return `${ampm} ${hour}:${String(m).padStart(2, "0")}`;
}

function formatRange(open: string, close: string): string {
  return `${formatTime(open)} - ${formatTime(close)}`;
}

/* ── Hours form types ── */
type DayKey = "weekdays" | "monday" | "tuesday" | "wednesday" | "thursday" | "friday" | "saturday" | "sunday";
type WeekdayMode = "same" | "different";
type HoursFormDayHours = { open: string | null; close: string | null; closed: boolean };
const EMPTY_DAY: HoursFormDayHours = { open: null, close: null, closed: false };
const CLOSED_DAY: HoursFormDayHours = { open: null, close: null, closed: true };

const HOURS_LIST = [12, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11];
const AMPM_LIST = ["오전", "오후"];

function parse24(t: string, minutes: number[]): { ampmIdx: number; hourIdx: number; minIdx: number } {
  const [h, m] = t.split(":").map(Number);
  const ampmIdx = h < 12 ? 0 : 1;
  const hour = h === 0 ? 12 : h > 12 ? h - 12 : h;
  const hourIdx = HOURS_LIST.indexOf(hour);
  const nearest = minutes.reduce((a, b) => Math.abs(b - m) < Math.abs(a - m) ? b : a, minutes[0]);
  const minIdx = minutes.indexOf(nearest);
  return { ampmIdx, hourIdx: hourIdx < 0 ? 0 : hourIdx, minIdx: minIdx < 0 ? 0 : minIdx };
}

function build24(ampmIdx: number, hourIdx: number, minIdx: number, minutes: number[]): string {
  const hour = HOURS_LIST[hourIdx];
  let h = hour;
  if (ampmIdx === 0) { if (hour === 12) h = 0; }
  else { if (hour !== 12) h = hour + 12; }
  return `${String(h).padStart(2, "0")}:${String(minutes[minIdx]).padStart(2, "0")}`;
}

function displayTime(t: string | null): string {
  if (!t) return "시간 선택";
  const [hStr, mStr] = t.split(":");
  const h = parseInt(hStr, 10), m = parseInt(mStr, 10);
  const ampm = h < 12 ? "오전" : "오후";
  const hour = h === 0 ? 12 : h > 12 ? h - 12 : h;
  return `${ampm} ${hour}:${String(m).padStart(2, "0")}`;
}

/* ── Desktop Select Time Picker ── */
function SelectTimePicker({
  value,
  onChange,
  minutes,
  disabled,
}: {
  value: string | null;
  onChange: (t: string) => void;
  minutes: number[];
  disabled?: boolean;
}) {
  const parsed = value ? parse24(value, minutes) : { ampmIdx: 0, hourIdx: 0, minIdx: 0 };
  const [ampmIdx, setAmpmIdx] = useState(parsed.ampmIdx);
  const [hourIdx, setHourIdx] = useState(parsed.hourIdx);
  const [minIdx, setMinIdx] = useState(parsed.minIdx);

  useEffect(() => {
    const p = value ? parse24(value, minutes) : { ampmIdx: 0, hourIdx: 0, minIdx: 0 };
    setAmpmIdx(p.ampmIdx);
    setHourIdx(p.hourIdx);
    setMinIdx(p.minIdx);
  }, [value]);

  const notify = (a: number, h: number, m: number) => {
    onChange(build24(a, h, m, minutes));
  };

  const selStyle: React.CSSProperties = {
    height: 32,
    border: `1px solid ${disabled ? "#E5E7EB" : "#D1D5DB"}`,
    borderRadius: 6,
    padding: "0 6px",
    fontSize: 13,
    color: disabled ? "#9CA3AF" : TEXT_MAIN,
    backgroundColor: disabled ? "#F9FAFB" : "#fff",
    cursor: disabled ? "not-allowed" : "pointer",
    outline: "none",
    appearance: "auto" as any,
  };

  if (Platform.OS !== "web") {
    return <Text style={{ fontSize: 13, color: value ? TEXT_MAIN : "#CCC" }}>{displayTime(value)}</Text>;
  }

  return React.createElement("div", {
    style: { display: "flex", gap: 4, alignItems: "center", flexWrap: "nowrap" as const },
  },
    React.createElement("select", {
      style: selStyle,
      disabled,
      value: ampmIdx,
      onChange: (e: React.ChangeEvent<HTMLSelectElement>) => {
        const v = Number(e.target.value);
        setAmpmIdx(v);
        notify(v, hourIdx, minIdx);
      },
    },
      AMPM_LIST.map((label, i) => React.createElement("option", { key: i, value: i }, label))
    ),
    React.createElement("select", {
      style: { ...selStyle, width: 52 },
      disabled,
      value: hourIdx,
      onChange: (e: React.ChangeEvent<HTMLSelectElement>) => {
        const v = Number(e.target.value);
        setHourIdx(v);
        notify(ampmIdx, v, minIdx);
      },
    },
      HOURS_LIST.map((h, i) => React.createElement("option", { key: i, value: i }, String(h)))
    ),
    React.createElement("span", { style: { fontSize: 14, color: "#888", flexShrink: 0 } }, ":"),
    React.createElement("select", {
      style: { ...selStyle, width: 48 },
      disabled,
      value: minIdx,
      onChange: (e: React.ChangeEvent<HTMLSelectElement>) => {
        const v = Number(e.target.value);
        setMinIdx(v);
        notify(ampmIdx, hourIdx, v);
      },
    },
      minutes.map((m, i) => React.createElement("option", { key: i, value: i }, String(m).padStart(2, "0")))
    ),
  );
}

/* ── Day Row for hours form ── */
function HoursDayRow({
  label,
  hours,
  onChange,
  minutes,
}: {
  label: string;
  hours: HoursFormDayHours;
  onChange: (h: HoursFormDayHours) => void;
  minutes: number[];
}) {
  return (
    <View style={hf.dayRow}>
      <View style={hf.dayRowHeader}>
        <Text style={hf.dayLabel}>{label}</Text>
        <Pressable onPress={() => onChange({ ...hours, closed: !hours.closed })} hitSlop={8} style={hf.closedToggle}>
          <View style={[hf.closedBox, hours.closed && hf.closedBoxChecked]}>
            {hours.closed && <Text style={hf.closedCheck}>✓</Text>}
          </View>
          <Text style={[hf.closedLabel, hours.closed && hf.closedLabelActive]}>휴무</Text>
        </Pressable>
      </View>
      {!hours.closed && Platform.OS === "web" && (
        React.createElement("div", { style: { display: "flex", flexDirection: "column" as const, gap: 6, marginTop: 8 } },
          React.createElement("div", { style: { display: "flex", gap: 6, alignItems: "center" } },
            React.createElement("span", { style: { fontSize: 12, color: TEXT_SUB, width: 28, flexShrink: 0 } }, "시작"),
            React.createElement(SelectTimePicker as any, {
              value: hours.open,
              onChange: (t: string) => onChange({ ...hours, open: t }),
              minutes,
            }),
          ),
          React.createElement("div", { style: { display: "flex", gap: 6, alignItems: "center" } },
            React.createElement("span", { style: { fontSize: 12, color: TEXT_SUB, width: 28, flexShrink: 0 } }, "종료"),
            React.createElement(SelectTimePicker as any, {
              value: hours.close,
              onChange: (t: string) => onChange({ ...hours, close: t }),
              minutes,
            }),
          ),
        )
      )}
    </View>
  );
}

/* ── Hours Form Panel ── */
function HoursFormPanel({
  token,
  schedulingInterval: initialInterval,
  onSaved,
  onCancel,
}: {
  token: string;
  schedulingInterval: 30 | 60;
  onSaved: () => void;
  onCancel: () => void;
}) {
  const [schedulingInterval, setSchedulingInterval] = useState<30 | 60>(initialInterval);
  const [weekdayMode, setWeekdayMode] = useState<WeekdayMode>("same");
  const [dayMap, setDayMap] = useState<Record<DayKey, HoursFormDayHours>>({
    weekdays: { ...EMPTY_DAY }, monday: { ...EMPTY_DAY }, tuesday: { ...EMPTY_DAY },
    wednesday: { ...EMPTY_DAY }, thursday: { ...EMPTY_DAY }, friday: { ...EMPTY_DAY },
    saturday: { ...EMPTY_DAY }, sunday: { ...CLOSED_DAY },
  });
  const [breakEnabled, setBreakEnabled] = useState(false);
  const [breakStart, setBreakStart] = useState<string | null>(null);
  const [breakEnd, setBreakEnd] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState("");
  const [loadDone, setLoadDone] = useState(false);

  const minutes = schedulingInterval === 30 ? [0, 30] : [0];

  useEffect(() => {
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
          if (data.schedulingInterval) setSchedulingInterval(data.schedulingInterval === 30 ? 30 : 60);
          const j = data.businessHoursJson;
          if (j) {
            if (j.weekdayMode === "different") setWeekdayMode("different");
            const loadDay = (key: DayKey): HoursFormDayHours => {
              const d = j[key] as HoursFormDayHours | undefined;
              return d ? d : key === "sunday" ? { ...CLOSED_DAY } : { ...EMPTY_DAY };
            };
            setDayMap({
              weekdays: loadDay("weekdays"), monday: loadDay("monday"), tuesday: loadDay("tuesday"),
              wednesday: loadDay("wednesday"), thursday: loadDay("thursday"), friday: loadDay("friday"),
              saturday: loadDay("saturday"), sunday: loadDay("sunday"),
            });
            if (j.breakTime && typeof j.breakTime === "object") {
              const bt = j.breakTime as { enabled?: boolean; start?: string; end?: string };
              setBreakEnabled(!!bt.enabled);
              setBreakStart(bt.start ?? null);
              setBreakEnd(bt.end ?? null);
            }
          }
        }
      } finally { setLoadDone(true); }
    })();
  }, [token]);

  const updateDay = (key: DayKey, h: HoursFormDayHours) => setDayMap(prev => ({ ...prev, [key]: h }));

  const handleSubmit = async () => {
    setErrorMsg("");
    setSubmitting(true);
    try {
      const businessHoursJson = {
        weekdayMode, weekdays: dayMap.weekdays,
        monday: dayMap.monday, tuesday: dayMap.tuesday, wednesday: dayMap.wednesday,
        thursday: dayMap.thursday, friday: dayMap.friday,
        saturday: dayMap.saturday, sunday: dayMap.sunday,
        breakTime: { enabled: breakEnabled, start: breakStart ?? "12:00", end: breakEnd ?? "13:00" },
      };
      const res = await fetch(`${BASE_URL}/expert/business-hours`, {
        method: "PATCH",
        headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
        body: JSON.stringify({ schedulingInterval, businessHoursJson }),
      });
      if (!res.ok) {
        const err = await res.json().catch(() => ({})) as { error?: string };
        setErrorMsg(err.error ?? "저장에 실패했습니다.");
        return;
      }
      onSaved();
    } catch { setErrorMsg("네트워크 오류가 발생했습니다."); }
    finally { setSubmitting(false); }
  };

  if (!loadDone) return <View style={{ padding: 40, alignItems: "center" }}><ActivityIndicator color={PRIMARY} /></View>;

  const WEEKDAYS_DIFF: { key: DayKey; label: string }[] = [
    { key: "monday", label: "월요일" }, { key: "tuesday", label: "화요일" },
    { key: "wednesday", label: "수요일" }, { key: "thursday", label: "목요일" },
    { key: "friday", label: "금요일" },
  ];

  return (
    <View style={hf.root}>
      <View style={hf.formHeader}>
        <Text style={hf.formTitle}>영업시간 설정</Text>
        <Pressable onPress={onCancel} style={hf.cancelBtn}>
          <Text style={hf.cancelText}>취소</Text>
        </Pressable>
      </View>

      <ScrollView showsVerticalScrollIndicator={false} style={hf.scroll}>
        {/* 예약 간격 */}
        <View style={hf.section}>
          <Text style={hf.sectionLabel}>예약 간격</Text>
          <View style={hf.segRow}>
            {([30, 60] as const).map((interval) => (
              <Pressable
                key={interval}
                style={[hf.segBtn, schedulingInterval === interval && hf.segBtnActive]}
                onPress={() => setSchedulingInterval(interval)}
              >
                <Text style={[hf.segText, schedulingInterval === interval && hf.segTextActive]}>
                  {interval === 30 ? "30분 간격" : "1시간 간격"}
                </Text>
              </Pressable>
            ))}
          </View>
        </View>

        {/* 평일 모드 */}
        <View style={hf.section}>
          <Text style={hf.sectionLabel}>평일 영업시간</Text>
          <View style={hf.segRow}>
            {(["different", "same"] as const).map((mode) => (
              <Pressable
                key={mode}
                style={[hf.segBtn, weekdayMode === mode && hf.segBtnActive]}
                onPress={() => setWeekdayMode(mode)}
              >
                <Text style={[hf.segText, weekdayMode === mode && hf.segTextActive]}>
                  {mode === "different" ? "요일별 다르게" : "모두 동일"}
                </Text>
              </Pressable>
            ))}
          </View>
        </View>

        {/* 요일별 시간 */}
        <View style={hf.section}>
          <Text style={hf.sectionLabel}>영업시간 설정</Text>
          {weekdayMode === "same" ? (
            <HoursDayRow label="평일" hours={dayMap.weekdays} onChange={h => updateDay("weekdays", h)} minutes={minutes} />
          ) : (
            WEEKDAYS_DIFF.map(({ key, label }) => (
              <HoursDayRow key={key} label={label} hours={dayMap[key]} onChange={h => updateDay(key, h)} minutes={minutes} />
            ))
          )}
          <HoursDayRow label="토요일" hours={dayMap.saturday} onChange={h => updateDay("saturday", h)} minutes={minutes} />
          <HoursDayRow label="일요일" hours={dayMap.sunday} onChange={h => updateDay("sunday", h)} minutes={minutes} />
        </View>

        {/* 휴게시간 */}
        <View style={hf.section}>
          <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between" }}>
            <Text style={hf.sectionLabel}>휴게시간</Text>
            <Pressable onPress={() => setBreakEnabled(v => !v)} hitSlop={8} style={hf.closedToggle}>
              <View style={[hf.closedBox, breakEnabled && hf.closedBoxChecked]}>
                {breakEnabled && <Text style={hf.closedCheck}>✓</Text>}
              </View>
              <Text style={[hf.closedLabel, breakEnabled && hf.closedLabelActive]}>사용</Text>
            </Pressable>
          </View>
          {breakEnabled && Platform.OS === "web" && (
            React.createElement("div", { style: { display: "flex", flexDirection: "column" as const, gap: 6, marginTop: 10 } },
              React.createElement("div", { style: { display: "flex", gap: 6, alignItems: "center" } },
                React.createElement("span", { style: { fontSize: 12, color: TEXT_SUB, width: 28, flexShrink: 0 } }, "시작"),
                React.createElement(SelectTimePicker as any, {
                  value: breakStart, onChange: setBreakStart, minutes,
                }),
              ),
              React.createElement("div", { style: { display: "flex", gap: 6, alignItems: "center" } },
                React.createElement("span", { style: { fontSize: 12, color: TEXT_SUB, width: 28, flexShrink: 0 } }, "종료"),
                React.createElement(SelectTimePicker as any, {
                  value: breakEnd, onChange: setBreakEnd, minutes,
                }),
              ),
            )
          )}
        </View>
      </ScrollView>

      {!!errorMsg && <Text style={hf.errorText}>{errorMsg}</Text>}
      <Pressable style={[hf.submitBtn, submitting && { opacity: 0.6 }]} onPress={handleSubmit} disabled={submitting}>
        {submitting ? <ActivityIndicator color="#fff" /> : <Text style={hf.submitText}>저장하기</Text>}
      </Pressable>
    </View>
  );
}

/* ── Main Panel ── */
export function BusinessInfoPanel({ onBack }: { onBack: () => void }) {
  const { token } = useAuth();
  const [shop, setShop] = useState<Shop | null>(null);
  const [hoursJson, setHoursJson] = useState<BusinessHoursJson | null>(null);
  const [schedulingInterval, setSchedulingIntervalState] = useState<30 | 60>(60);
  const [loading, setLoading] = useState(true);
  const [editingShop, setEditingShop] = useState(false);
  const [editingHours, setEditingHours] = useState(false);

  const fetchData = useCallback(async () => {
    if (!token) return;
    try {
      const res = await fetch(`${BASE_URL}/expert/business-hours`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (res.ok) {
        const data = await res.json() as {
          schedulingInterval: number | null;
          businessHoursJson: BusinessHoursJson | null;
          shop: Shop | null;
        };
        setShop(data.shop ?? null);
        setHoursJson(data.businessHoursJson ?? null);
        setSchedulingIntervalState(data.schedulingInterval === 30 ? 30 : 60);
      }
    } catch { /* ignore */ }
  }, [token]);

  useEffect(() => {
    setLoading(true);
    fetchData().finally(() => setLoading(false));
  }, [fetchData]);

  const hasHours = !!(hoursJson?.weekdays || hoursJson?.saturday || hoursJson?.sunday);

  const shopSection = (
    <View style={bi.card}>
      {editingShop ? (
        <ShopFormPanel
          token={token!}
          shopId={shop?.id}
          initialName={shop?.name ?? ""}
          initialAddress={shop?.address ?? ""}
          onSaved={async () => {
            setEditingShop(false);
            setLoading(true);
            await fetchData();
            setLoading(false);
          }}
          onCancel={() => setEditingShop(false)}
        />
      ) : (
        <>
          <View style={bi.cardHeader}>
            <Text style={bi.cardTitle}>가게 정보</Text>
            <Pressable hitSlop={10} onPress={() => setEditingShop(true)}>
              <Text style={bi.actionText}>{shop ? "수정" : "추가"}</Text>
            </Pressable>
          </View>
          {shop ? (
            <View style={bi.shopContent}>
              <View style={bi.mapWrap}>
                {shop.lat && shop.lng && Platform.OS === "web"
                  ? <KakaoMapMini lat={shop.lat} lng={shop.lng} />
                  : (
                    <View style={bi.mapPlaceholder}>
                      <Image source={ICON_LOCATION} style={[bi.mapPinIcon, { tintColor: "#888" }]} resizeMode="contain" />
                    </View>
                  )}
              </View>
              <Text style={bi.shopName}>{shop.name}</Text>
              <Text style={bi.shopAddress}>{shop.address}</Text>
            </View>
          ) : (
            <View style={bi.emptyCard}>
              <Image source={ICON_ALERT} style={bi.alertIcon} resizeMode="contain" />
              <Text style={bi.emptyText}>가게 정보를 추가해주세요</Text>
            </View>
          )}
        </>
      )}
    </View>
  );

  const hoursDisplaySection = (
    <View style={bi.card}>
      <View style={bi.cardHeader}>
        <Text style={bi.cardTitle}>영업시간</Text>
        <Pressable hitSlop={10} onPress={() => setEditingHours(true)}>
          <Text style={bi.actionText}>{hasHours ? "수정" : "추가"}</Text>
        </Pressable>
      </View>
      {hasHours ? (
        <View style={bi.hoursCard}>
          {hoursJson?.weekdayMode !== "different" && hoursJson?.weekdays && (
            <View style={bi.hoursRow}>
              <Text style={bi.hoursDay}>평일</Text>
              <Text style={bi.hoursTime}>
                {hoursJson.weekdays.closed ? "휴무" : formatRange(hoursJson.weekdays.open, hoursJson.weekdays.close)}
              </Text>
            </View>
          )}
          {hoursJson?.weekdayMode === "different" && DIFF_DAYS.map(({ key, label }) => {
            const d = hoursJson[key] as DayHours | undefined;
            if (!d) return null;
            return (
              <View key={key} style={bi.hoursRow}>
                <Text style={bi.hoursDay}>{label}</Text>
                <Text style={bi.hoursTime}>{d.closed ? "휴무" : formatRange(d.open, d.close)}</Text>
              </View>
            );
          })}
          {hoursJson?.saturday && (
            <View style={bi.hoursRow}>
              <Text style={bi.hoursDay}>토요일</Text>
              <Text style={bi.hoursTime}>
                {hoursJson.saturday.closed ? "휴무" : formatRange(hoursJson.saturday.open, hoursJson.saturday.close)}
              </Text>
            </View>
          )}
          {hoursJson?.sunday && (
            <View style={bi.hoursRow}>
              <Text style={bi.hoursDay}>일요일</Text>
              <Text style={bi.hoursTime}>
                {hoursJson.sunday.closed ? "휴무" : formatRange(hoursJson.sunday.open, hoursJson.sunday.close)}
              </Text>
            </View>
          )}
          {hoursJson?.breakTime?.enabled && (
            <View style={bi.breakCard}>
              <Text style={bi.breakLabel}>휴게시간</Text>
              <Text style={bi.breakTime}>{formatRange(hoursJson.breakTime.start, hoursJson.breakTime.end)}</Text>
            </View>
          )}
        </View>
      ) : (
        <View style={bi.emptyCard}>
          <Image source={ICON_ALERT} style={bi.alertIcon} resizeMode="contain" />
          <Text style={bi.emptyText}>영업시간을 추가해주세요</Text>
        </View>
      )}
    </View>
  );

  return (
    <View style={bi.root}>
      {/* Header */}
      <View style={bi.header}>
        <Pressable onPress={onBack} style={bi.backBtn}>
          <Text style={bi.backText}>← 뒤로</Text>
        </Pressable>
        <Text style={bi.title}>영업 정보</Text>
      </View>

      {loading ? (
        <View style={bi.loadingWrap}>
          <ActivityIndicator color={PRIMARY} size="large" />
        </View>
      ) : (
        <View style={bi.twoCol}>
          {/* LEFT: 가게 정보 */}
          <View style={bi.col}>
            <ScrollView showsVerticalScrollIndicator={false}>
              {shopSection}
            </ScrollView>
          </View>

          {/* RIGHT: 영업시간 (display or edit form) */}
          <View style={bi.col}>
            {editingHours ? (
              <View style={bi.hoursFormWrap}>
                <HoursFormPanel
                  token={token!}
                  schedulingInterval={schedulingInterval}
                  onSaved={async () => {
                    setEditingHours(false);
                    setLoading(true);
                    await fetchData();
                    setLoading(false);
                  }}
                  onCancel={() => setEditingHours(false)}
                />
              </View>
            ) : (
              <ScrollView showsVerticalScrollIndicator={false}>
                {hoursDisplaySection}
              </ScrollView>
            )}
          </View>
        </View>
      )}
    </View>
  );
}

/* ── Hours form styles ── */
const hf = StyleSheet.create({
  root: { flex: 1, display: "flex" as any, flexDirection: "column" as any },
  formHeader: {
    flexDirection: "row", alignItems: "center", justifyContent: "space-between",
    paddingBottom: 16, borderBottomWidth: 1, borderBottomColor: BORDER, marginBottom: 8,
  },
  formTitle: { fontSize: 17, fontWeight: "700", color: TEXT_MAIN },
  cancelBtn: { paddingHorizontal: 12, paddingVertical: 6 },
  cancelText: { fontSize: 14, color: "#888" },
  scroll: { flex: 1 },
  section: {
    paddingVertical: 16,
    borderBottomWidth: 1, borderBottomColor: "#F0F0F0",
    gap: 10,
  },
  sectionLabel: { fontSize: 14, fontWeight: "700", color: TEXT_MAIN },
  segRow: { flexDirection: "row", gap: 8 },
  segBtn: {
    flex: 1, paddingVertical: 10,
    borderRadius: 10, borderWidth: 1, borderColor: BORDER2,
    alignItems: "center", backgroundColor: "#fff",
  },
  segBtnActive: { backgroundColor: PRIMARY, borderColor: PRIMARY },
  segText: { fontSize: 13, fontWeight: "600", color: TEXT_SUB },
  segTextActive: { color: "#fff" },
  dayRow: { paddingVertical: 10, borderBottomWidth: 1, borderBottomColor: "#F5F5F5" },
  dayRowHeader: { flexDirection: "row", alignItems: "center", justifyContent: "space-between" },
  dayLabel: { fontSize: 14, fontWeight: "600", color: TEXT_MAIN },
  closedToggle: { flexDirection: "row", alignItems: "center", gap: 6 },
  closedBox: {
    width: 18, height: 18, borderRadius: 4,
    borderWidth: 1.5, borderColor: "#CCC",
    alignItems: "center", justifyContent: "center",
  },
  closedBoxChecked: { backgroundColor: PRIMARY, borderColor: PRIMARY },
  closedCheck: { fontSize: 11, color: "#fff", textAlign: "center", lineHeight: 17 },
  closedLabel: { fontSize: 13, color: TEXT_SUB },
  closedLabelActive: { color: PRIMARY, fontWeight: "600" },
  errorText: { fontSize: 13, color: ERROR, marginBottom: 8, textAlign: "center" },
  submitBtn: { backgroundColor: PRIMARY, borderRadius: 12, paddingVertical: 14, alignItems: "center", marginTop: 16 },
  submitText: { fontSize: 15, fontWeight: "700", color: "#fff" },
});

/* ── Business info styles ── */
const bi = StyleSheet.create({
  root: { flex: 1 },
  header: { flexDirection: "row", alignItems: "center", gap: 16, marginBottom: 20 },
  backBtn: { paddingVertical: 6, paddingHorizontal: 2 },
  backText: { fontSize: 15, fontWeight: "600", color: PRIMARY },
  title: { fontSize: 22, fontWeight: "800", color: TEXT_MAIN },
  loadingWrap: { flex: 1, alignItems: "center", justifyContent: "center", paddingVertical: 80 },
  twoCol: { flexDirection: "row" as any, gap: 20, flex: 1 },
  col: { flex: 1 },
  card: {
    backgroundColor: "#fff",
    borderRadius: 20, borderWidth: 1, borderColor: BORDER2,
    padding: 24, marginBottom: 16,
    shadowColor: "#000", shadowOffset: { width: 0, height: 2 }, shadowOpacity: 0.05, shadowRadius: 8,
  },
  cardHeader: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", marginBottom: 16 },
  cardTitle: { fontSize: 17, fontWeight: "700", color: TEXT_MAIN },
  actionText: { fontSize: 15, fontWeight: "600", color: PRIMARY },

  shopContent: { gap: 12 },
  mapWrap: { width: "100%", height: 160, borderRadius: 14, overflow: "hidden" },
  mapPlaceholder: {
    width: "100%", height: "100%", backgroundColor: "#E8EBF0",
    alignItems: "center", justifyContent: "center",
  },
  mapPinIcon: { width: 36, height: 36 },
  shopName: { fontSize: 16, fontWeight: "700", color: TEXT_MAIN },
  shopAddress: { fontSize: 14, color: TEXT_SUB, lineHeight: 20 },

  emptyCard: {
    flexDirection: "row", alignItems: "center",
    backgroundColor: "#F5F6F8", borderRadius: 12,
    paddingVertical: 16, paddingHorizontal: 18, gap: 10,
  },
  alertIcon: { width: 20, height: 20 },
  emptyText: { fontSize: 14, color: TEXT_SUB },

  hoursCard: { gap: 0 },
  hoursRow: {
    flexDirection: "row", paddingVertical: 11,
    borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: BORDER, gap: 16,
  },
  hoursDay: { fontSize: 15, fontWeight: "600", color: TEXT_MAIN, width: 56 },
  hoursTime: { fontSize: 15, color: TEXT_MAIN, flex: 1 },
  breakCard: {
    flexDirection: "row", alignItems: "center",
    backgroundColor: "#F5F6F8", borderRadius: 10,
    paddingVertical: 12, paddingHorizontal: 14,
    marginTop: 12, gap: 12,
  },
  breakLabel: { fontSize: 13, fontWeight: "700", color: TEXT_MAIN },
  breakTime: { fontSize: 13, color: TEXT_MAIN },

  hoursFormWrap: {
    flex: 1,
    backgroundColor: "#fff",
    borderRadius: 20, borderWidth: 1, borderColor: BORDER2,
    padding: 24,
    shadowColor: "#000", shadowOffset: { width: 0, height: 2 }, shadowOpacity: 0.05, shadowRadius: 8,
  },
});

/* ── Shop form styles ── */
const sf = StyleSheet.create({
  root: { gap: 20 },
  formHeader: {
    flexDirection: "row", alignItems: "center", justifyContent: "space-between",
    paddingBottom: 16, borderBottomWidth: 1, borderBottomColor: "#F0F0F0",
  },
  formTitle: { fontSize: 17, fontWeight: "700", color: TEXT_MAIN },
  cancelBtn: { paddingHorizontal: 12, paddingVertical: 6 },
  cancelTxt: { fontSize: 14, color: "#888" },
  field: { gap: 8 },
  label: { fontSize: 14, fontWeight: "700", color: TEXT_MAIN },
  input: {
    borderWidth: 1, borderColor: BORDER2, borderRadius: 12,
    paddingHorizontal: 14, paddingVertical: 13,
    fontSize: 15, color: TEXT_MAIN,
    outlineStyle: "none" as any,
  },
  inputFocused: { borderColor: PRIMARY },
  searchRow: {
    flexDirection: "row", alignItems: "center", gap: 10,
    borderWidth: 1, borderColor: BORDER2, borderRadius: 12,
    paddingHorizontal: 14, paddingVertical: 13,
  },
  searchRowFilled: { borderColor: PRIMARY },
  searchIcon: { width: 18, height: 18, flexShrink: 0 },
  searchText: { flex: 1, fontSize: 15, color: "#BEBFC2" },
  searchTextFilled: { color: TEXT_MAIN },
  errorTxt: { fontSize: 13, color: ERROR, textAlign: "center" },
  submitBtn: {
    backgroundColor: PRIMARY, borderRadius: 12, paddingVertical: 14, alignItems: "center",
  },
  submitTxt: { fontSize: 15, fontWeight: "700", color: "#fff" },
});
