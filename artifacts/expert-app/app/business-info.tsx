import React, { useCallback, useEffect, useRef, useState } from "react";
import {
  ActivityIndicator,
  Image,
  Platform,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { router, useFocusEffect } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useAuth } from "@/contexts/AuthContext";
import { hs, vs, ms, useResponsive } from "@/utils/responsive";
import { getApiBaseUrl } from "@/utils/api";
import { DesktopShell } from "@/components/DesktopShell";

const PRIMARY = "#2DB25E";
const TEXT_MAIN = "#111111";
const TEXT_SUB = "#888888";
const BORDER = "#EBEBEB";

const ICON_BACK = require("../assets/images/expert-icon-chevron-left.png");
const ICON_ALERT = require("../assets/images/icon-alert-hex.png");
const ICON_LOCATION = require("../assets/images/my-icon-location.png");

const BASE_URL = getApiBaseUrl();

const KAKAO_KEY = process.env.EXPO_PUBLIC_KAKAO_MAP_JS_KEY ?? "";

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

    if (win.kakao?.maps) {
      win.kakao.maps.load(initMap);
    } else {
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

interface Shop {
  id: number;
  name: string;
  address: string;
  lat?: number | null;
  lng?: number | null;
}

interface DayHours {
  open: string;
  close: string;
  closed: boolean;
}

interface BusinessHoursJson {
  weekdayMode?: "same" | "different";
  weekdays?: DayHours;
  monday?: DayHours;
  tuesday?: DayHours;
  wednesday?: DayHours;
  thursday?: DayHours;
  friday?: DayHours;
  saturday?: DayHours;
  sunday?: DayHours;
  breakTime?: { start: string; end: string; enabled: boolean };
}

const DIFF_DAYS: { key: keyof BusinessHoursJson; label: string }[] = [
  { key: "monday", label: "월요일" },
  { key: "tuesday", label: "화요일" },
  { key: "wednesday", label: "수요일" },
  { key: "thursday", label: "목요일" },
  { key: "friday", label: "금요일" },
];

function formatTime(t: string): string {
  const [hStr, mStr] = t.split(":");
  const h = parseInt(hStr, 10);
  const m = parseInt(mStr, 10);
  const ampm = h < 12 ? "오전" : "오후";
  const hour = h === 0 ? 12 : h > 12 ? h - 12 : h;
  return `${ampm} ${hour}:${String(m).padStart(2, "0")}`;
}

function formatRange(open: string, close: string): string {
  return `${formatTime(open)} - ${formatTime(close)}`;
}

export default function BusinessInfoScreen() {
  const insets = useSafeAreaInsets();
  const { token } = useAuth();
  const { isDesktop } = useResponsive();

  const [shop, setShop] = useState<Shop | null>(null);
  const [hoursJson, setHoursJson] = useState<BusinessHoursJson | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const fetchData = useCallback(async () => {
    if (!token) return;
    try {
      const res = await fetch(`${BASE_URL}/expert/business-hours`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (res.ok) {
        const data = await res.json() as {
          schedulingInterval: unknown;
          businessHoursJson: BusinessHoursJson | null;
          shop: Shop | null;
        };
        setShop(data.shop ?? null);
        setHoursJson(data.businessHoursJson ?? null);
      }
    } catch {
      // ignore
    }
  }, [token]);

  useFocusEffect(
    useCallback(() => {
      async function load() {
        setLoading(true);
        await fetchData();
        setLoading(false);
      }
      load();
    }, [fetchData])
  );

  const onRefresh = useCallback(async () => {
    setRefreshing(true);
    await fetchData();
    setRefreshing(false);
  }, [fetchData]);

  const hasHours = !!(hoursJson?.weekdays || hoursJson?.saturday || hoursJson?.sunday);
  const goBack = () => { if (router.canGoBack()) router.back(); else router.replace("/(tabs)/my"); };

  /* ── 공통 섹션 JSX ─────────────────────────────────── */
  const shopSection = (
    <View>
      <View style={styles.sectionHeader}>
        <Text style={styles.sectionTitle}>가게 정보</Text>
        <Pressable hitSlop={10} onPress={() => router.push(shop ? `/shop-info-form?shopId=${shop.id}` : "/shop-info-form")}>
          <Text style={styles.sectionAction}>{shop ? "수정" : "추가"}</Text>
        </Pressable>
      </View>
      {shop ? (
        <View style={styles.shopCard}>
          <View style={styles.mapWrap}>
            {shop.lat && shop.lng && Platform.OS === "web"
              ? <KakaoMapMini lat={shop.lat} lng={shop.lng} />
              : (
                <View style={styles.mapPlaceholder}>
                  <Image source={ICON_LOCATION} style={[styles.mapPinIcon, { tintColor: "#888" }]} resizeMode="contain" />
                </View>
              )}
          </View>
          <View style={styles.shopTextWrap}>
            <Text style={styles.shopName}>{shop.name}</Text>
            <Text style={styles.shopAddress}>{shop.address}</Text>
          </View>
        </View>
      ) : (
        <View style={styles.emptyCard}>
          <Image source={ICON_ALERT} style={styles.alertIcon} resizeMode="contain" />
          <Text style={styles.emptyText}>가게 정보를 추가해주세요</Text>
        </View>
      )}
    </View>
  );

  const hoursSection = (
    <View>
      <View style={styles.sectionHeader}>
        <Text style={styles.sectionTitle}>영업시간</Text>
        <Pressable hitSlop={10} onPress={() => router.push("/business-hours-form")}>
          <Text style={styles.sectionAction}>{hasHours ? "수정" : "추가"}</Text>
        </Pressable>
      </View>
      {hasHours ? (
        <View style={styles.hoursCard}>
          {hoursJson?.weekdayMode !== "different" && hoursJson?.weekdays && (
            <View style={styles.hoursRow}>
              <Text style={styles.hoursDay}>평일</Text>
              <Text style={styles.hoursTime}>
                {hoursJson.weekdays.closed ? "휴무" : formatRange(hoursJson.weekdays.open, hoursJson.weekdays.close)}
              </Text>
            </View>
          )}
          {hoursJson?.weekdayMode === "different" && DIFF_DAYS.map(({ key, label }) => {
            const d = hoursJson[key] as DayHours | undefined;
            if (!d) return null;
            return (
              <View key={key} style={styles.hoursRow}>
                <Text style={styles.hoursDay}>{label}</Text>
                <Text style={styles.hoursTime}>{d.closed ? "휴무" : formatRange(d.open, d.close)}</Text>
              </View>
            );
          })}
          {hoursJson?.saturday && (
            <View style={styles.hoursRow}>
              <Text style={styles.hoursDay}>토요일</Text>
              <Text style={styles.hoursTime}>
                {hoursJson.saturday.closed ? "휴무" : formatRange(hoursJson.saturday.open, hoursJson.saturday.close)}
              </Text>
            </View>
          )}
          {hoursJson?.sunday && (
            <View style={styles.hoursRow}>
              <Text style={styles.hoursDay}>일요일</Text>
              <Text style={styles.hoursTime}>
                {hoursJson.sunday.closed ? "휴무" : formatRange(hoursJson.sunday.open, hoursJson.sunday.close)}
              </Text>
            </View>
          )}
          {hoursJson?.breakTime?.enabled && (
            <View style={styles.breakCard}>
              <Text style={styles.breakLabel}>휴게시간</Text>
              <Text style={styles.breakTime}>{formatRange(hoursJson.breakTime.start, hoursJson.breakTime.end)}</Text>
            </View>
          )}
        </View>
      ) : (
        <View style={styles.emptyCard}>
          <Image source={ICON_ALERT} style={styles.alertIcon} resizeMode="contain" />
          <Text style={styles.emptyText}>영업시간을 추가해주세요</Text>
        </View>
      )}
    </View>
  );

  /* ── 데스크탑 ────────────────────────────────────────── */
  if (isDesktop) {
    return (
      <DesktopShell>
        <View style={dStyles.pageHeader}>
          <Pressable onPress={goBack} style={dStyles.backBtn}>
            <Image source={ICON_BACK} style={[dStyles.backIcon, { tintColor: "#222" }]} resizeMode="contain" />
          </Pressable>
          <Text style={dStyles.pageTitle}>영업 정보</Text>
        </View>

        {loading ? (
          <View style={styles.center}><ActivityIndicator color={PRIMARY} /></View>
        ) : (
          <View style={dStyles.twoCol}>
            <View style={dStyles.col}>
              <View style={dStyles.card}>{shopSection}</View>
            </View>
            <View style={dStyles.col}>
              <View style={dStyles.card}>{hoursSection}</View>
            </View>
          </View>
        )}
      </DesktopShell>
    );
  }

  /* ── 모바일 ────────────────────────────────────────── */
  return (
    <View style={[styles.container, { paddingTop: insets.top }]}>
      <View style={styles.header}>
        <Pressable style={styles.headerSide} hitSlop={12} onPress={goBack}>
          <Image source={ICON_BACK} style={[styles.backIcon, { tintColor: "#222" }]} resizeMode="contain" />
        </Pressable>
        <Text style={styles.headerTitle}>영업 정보</Text>
        <View style={styles.headerSide} />
      </View>

      {loading ? (
        <View style={styles.center}><ActivityIndicator color={PRIMARY} /></View>
      ) : (
        <ScrollView
          style={styles.scroll}
          showsVerticalScrollIndicator={false}
          contentContainerStyle={{ paddingHorizontal: 20, paddingBottom: 40 }}
          refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={PRIMARY} />}
        >
          {shopSection}
          <View style={{ marginTop: 32 }}>{hoursSection}</View>
        </ScrollView>
      )}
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
  headerSide: { width: hs(32) },
  backIcon: { width: hs(10), height: vs(18) },
  headerTitle: { fontSize: ms(16), fontWeight: "600", color: TEXT_MAIN },

  scroll: { flex: 1 },

  sectionHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingVertical: vs(16),
  },
  sectionTitle: { fontSize: ms(17), fontWeight: "700", color: TEXT_MAIN },
  sectionAction: { fontSize: ms(15), fontWeight: "600", color: PRIMARY },

  /* 빈 상태 */
  emptyCard: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#F5F6F8",
    borderRadius: hs(12),
    paddingVertical: vs(18),
    paddingHorizontal: hs(20),
    gap: hs(10),
  },
  alertIcon: { width: hs(20), height: hs(20) },
  emptyText: { fontSize: ms(14), color: TEXT_SUB },

  /* 가게 정보 카드 */
  shopCard: { gap: vs(14) },
  mapWrap: {
    width: "100%",
    height: vs(180),
    borderRadius: hs(14),
    overflow: "hidden",
  },
  mapPlaceholder: {
    width: "100%",
    height: "100%",
    backgroundColor: "#E8EBF0",
    alignItems: "center",
    justifyContent: "center",
  },
  mapPinIcon: { width: hs(40), height: hs(40) },
  shopTextWrap: { paddingHorizontal: hs(4), gap: vs(4) },
  shopName: { fontSize: ms(16), fontWeight: "700", color: TEXT_MAIN },
  shopAddress: { fontSize: ms(14), color: TEXT_SUB, lineHeight: ms(20) },

  /* 영업시간 카드 */
  hoursCard: { gap: 0 },
  hoursRow: {
    flexDirection: "row",
    paddingVertical: vs(12),
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: BORDER,
    gap: hs(16),
  },
  hoursDay: { fontSize: ms(15), fontWeight: "600", color: TEXT_MAIN, width: hs(56) },
  hoursTime: { fontSize: ms(15), color: TEXT_MAIN, flex: 1 },

  breakCard: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#F5F6F8",
    borderRadius: hs(10),
    paddingVertical: vs(12),
    paddingHorizontal: hs(16),
    marginTop: vs(12),
    gap: hs(12),
  },
  breakLabel: { fontSize: ms(13), fontWeight: "700", color: TEXT_MAIN },
  breakTime: { fontSize: ms(13), color: TEXT_MAIN },
});

const dStyles = StyleSheet.create({
  pageHeader: { flexDirection: "row", alignItems: "center", gap: 12, marginBottom: 28 },
  backBtn: { padding: 8 },
  backIcon: { width: 10, height: 18 },
  pageTitle: { fontSize: 26, fontWeight: "800", color: TEXT_MAIN },
  twoCol: { flexDirection: "row" as any, gap: 24, alignItems: "flex-start" as any },
  col: { flex: 1 },
  card: {
    backgroundColor: "#fff",
    borderRadius: 20,
    borderWidth: 1,
    borderColor: "#E0E2E6",
    padding: 24,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.05,
    shadowRadius: 8,
  },
});
