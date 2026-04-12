import React, { useCallback, useState, useEffect } from "react";
import {
  View,
  Text,
  Image,
  ScrollView,
  Pressable,
  StyleSheet,
  ActivityIndicator,
  RefreshControl,
  Alert,
} from "react-native";
import { router, useFocusEffect } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useAuth } from "@/contexts/AuthContext";
import { hs, vs, ms, useResponsive } from "@/utils/responsive";
import { getApiBaseUrl } from "@/utils/api";
import { DesktopShell } from "@/components/DesktopShell";
import { Ionicons } from "@expo/vector-icons";

const PRIMARY = "#2DB25E";
const DAYS = ["일", "월", "화", "수", "목", "금", "토"];

interface Reservation {
  id: number;
  customerName: string;
  serviceTitle: string;
  totalPrice: number | null;
  scheduledAt: string | null;
  createdAt: string;
  status: string;
}

interface ServiceItem {
  name: string;
  price: number;
}

interface ReservationDetail {
  id: number;
  customerName: string;
  customerPhone: string | null;
  serviceTitle: string;
  serviceItems: ServiceItem[] | null;
  totalPrice: number | null;
  scheduledAt: string | null;
  status: string;
  createdAt: string;
}

function formatScheduledAt(iso: string | null): string {
  if (!iso) return "날짜 미정";
  const d = new Date(iso);
  const mm = String(d.getMonth() + 1).padStart(2, "0");
  const dd = String(d.getDate()).padStart(2, "0");
  const day = DAYS[d.getDay()];
  const h = d.getHours();
  const m = String(d.getMinutes()).padStart(2, "0");
  const isAm = h < 12;
  const h12 = h % 12 || 12;
  return `${mm}.${dd}(${day}) ${isAm ? "오전" : "오후"} ${h12}:${m}`;
}

function formatGroupDate(iso: string): string {
  const d = new Date(iso);
  return `${d.getMonth() + 1}월 ${d.getDate()}일 요청`;
}

function formatPrice(price: number | null): string {
  if (price == null) return "금액 미정";
  return price.toLocaleString("ko-KR") + "원";
}

function groupByDate(reservations: Reservation[]): { dateKey: string; label: string; items: Reservation[] }[] {
  const map = new Map<string, Reservation[]>();
  for (const r of reservations) {
    const d = new Date(r.createdAt);
    const key = `${d.getFullYear()}-${d.getMonth()}-${d.getDate()}`;
    if (!map.has(key)) map.set(key, []);
    map.get(key)!.push(r);
  }
  return Array.from(map.entries()).map(([, items]) => ({
    dateKey: items[0].createdAt,
    label: formatGroupDate(items[0].createdAt),
    items,
  }));
}

/* ── 모바일 카드 ─ */
function MobileReservationCard({ r }: { r: Reservation }) {
  return (
    <Pressable
      style={styles.card}
      onPress={() => router.push(`/reservation/${r.id}` as never)}
    >
      <View style={styles.cardTop}>
        <View style={styles.avatarRow}>
          <View style={styles.avatarWrap}>
            <Image
              source={require("../assets/images/icon-profile-placeholder.png")}
              style={styles.avatar}
              resizeMode="cover"
            />
          </View>
          <View>
            <Text style={styles.customerName}>{r.customerName}</Text>
            <Text style={styles.reservationNo}>#{r.id}</Text>
          </View>
        </View>
        <Image
          source={require("../assets/images/expert-icon-chevron-right.png")}
          style={[styles.chevron, { tintColor: "#BDBDBD" }]}
          resizeMode="contain"
        />
      </View>
      <View style={styles.cardDivider} />
      <View style={styles.infoRow}>
        <Text style={styles.infoLabel}>희망 예약일</Text>
        <Text style={styles.infoValue}>{formatScheduledAt(r.scheduledAt)}</Text>
      </View>
      <View style={styles.serviceSection}>
        <Text style={styles.infoLabel}>요청 서비스</Text>
        <View style={styles.serviceTagsRow}>
          {r.serviceTitle.split(", ").filter(Boolean).map((s, i) => (
            <View key={i} style={styles.serviceTag}>
              <Text style={styles.serviceTagText}>{s}</Text>
            </View>
          ))}
        </View>
      </View>
      <View style={[styles.infoRow, { marginTop: 4 }]}>
        <Text style={styles.totalLabel}>합계</Text>
        <Text style={styles.infoPrice}>{formatPrice(r.totalPrice)}</Text>
      </View>
    </Pressable>
  );
}

/* ── 데스크탑 왼쪽 컴팩트 카드 ─ */
function DesktopListItem({
  r,
  isSelected,
  onSelect,
}: {
  r: Reservation;
  isSelected: boolean;
  onSelect: () => void;
}) {
  return (
    <Pressable
      style={[dStyles.listItem, isSelected && dStyles.listItemSelected]}
      onPress={onSelect}
    >
      <View style={dStyles.listItemInner}>
        <View style={dStyles.listAvatar}>
          <Image
            source={require("../assets/images/icon-profile-placeholder.png")}
            style={{ width: 38, height: 38 }}
            resizeMode="cover"
          />
        </View>
        <View style={{ flex: 1 }}>
          <Text style={[dStyles.listName, isSelected && { color: PRIMARY }]}>{r.customerName}</Text>
          <Text style={dStyles.listSub} numberOfLines={1}>{r.serviceTitle}</Text>
        </View>
        <Text style={dStyles.listDate}>{formatScheduledAt(r.scheduledAt)}</Text>
      </View>
      {isSelected && <View style={dStyles.listSelectedBar} />}
    </Pressable>
  );
}

/* ── 데스크탑 오른쪽 상세 패널 ─ */
function DesktopDetailPanel({
  detail,
  loadingDetail,
  onAction,
  actionLoading,
}: {
  detail: ReservationDetail | null;
  loadingDetail: boolean;
  onAction: (action: "CONFIRMED" | "CANCELLED") => void;
  actionLoading: boolean;
}) {
  if (loadingDetail) {
    return (
      <View style={dStyles.detailCenter}>
        <ActivityIndicator size="large" color={PRIMARY} />
      </View>
    );
  }
  if (!detail) {
    return (
      <View style={dStyles.detailCenter}>
        <Ionicons name="clipboard-outline" size={ms(40)} color="#DDD" />
        <Text style={dStyles.emptyTitle}>예약 건을 선택하세요</Text>
        <Text style={dStyles.emptySub}>왼쪽 목록에서 예약 건을 클릭하면{"\n"}상세 정보를 확인할 수 있습니다.</Text>
      </View>
    );
  }

  return (
    <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingBottom: 40 }}>
      {/* 고객 정보 */}
      <View style={dStyles.detailCard}>
        <View style={dStyles.detailCustomerRow}>
          <View style={dStyles.detailAvatar}>
            <Image
              source={require("../assets/images/icon-profile-placeholder.png")}
              style={{ width: 52, height: 52 }}
              resizeMode="cover"
            />
          </View>
          <View style={{ flex: 1 }}>
            <Text style={dStyles.detailName}>{detail.customerName}</Text>
            {detail.customerPhone ? (
              <Text style={dStyles.detailPhone}>{detail.customerPhone}</Text>
            ) : null}
          </View>
          <View style={dStyles.pendingBadge}>
            <Text style={dStyles.pendingBadgeText}>확정 대기</Text>
          </View>
        </View>

        <View style={dStyles.detailDivider} />

        <View style={dStyles.detailRow}>
          <Text style={dStyles.detailLabel}>희망 예약일</Text>
          <Text style={dStyles.detailValue}>{formatScheduledAt(detail.scheduledAt)}</Text>
        </View>
        <View style={[dStyles.detailRow, { marginBottom: 0 }]}>
          <Text style={dStyles.detailLabel}>요청일</Text>
          <Text style={dStyles.detailValue}>{formatGroupDate(detail.createdAt)}</Text>
        </View>
      </View>

      {/* 요청 서비스 */}
      <View style={dStyles.detailCard}>
        <Text style={dStyles.detailSectionTitle}>요청 서비스</Text>
        <View style={{ gap: 8, marginTop: 12 }}>
          {detail.serviceItems && detail.serviceItems.length > 0 ? (
            detail.serviceItems.map((item, i) => (
              <View key={i} style={dStyles.serviceItemRow}>
                <Text style={dStyles.serviceItemName}>{item.name}</Text>
                <Text style={dStyles.serviceItemPrice}>{formatPrice(item.price)}</Text>
              </View>
            ))
          ) : (
            detail.serviceTitle.split(", ").filter(Boolean).map((s, i) => (
              <View key={i} style={dStyles.serviceItemRow}>
                <Text style={dStyles.serviceItemName}>{s}</Text>
                <Text style={dStyles.serviceItemPrice}>-</Text>
              </View>
            ))
          )}
          <View style={dStyles.detailDivider} />
          <View style={dStyles.serviceItemRow}>
            <Text style={[dStyles.serviceItemName, { fontWeight: "700" }]}>합계</Text>
            <Text style={[dStyles.serviceItemPrice, { color: PRIMARY, fontWeight: "800", fontSize: 16 }]}>
              {formatPrice(detail.totalPrice)}
            </Text>
          </View>
        </View>
      </View>

      {/* 액션 버튼 */}
      <View style={dStyles.detailCard}>
        <Text style={dStyles.detailSectionTitle}>예약 처리</Text>
        <Text style={dStyles.detailHint}>예약을 확정하거나 거절하실 수 있습니다.</Text>
        <View style={dStyles.actionRow}>
          <Pressable
            style={[dStyles.rejectBtn, actionLoading && { opacity: 0.6 }]}
            onPress={() => onAction("CANCELLED")}
            disabled={actionLoading}
          >
            {actionLoading ? (
              <ActivityIndicator color="#666" size="small" />
            ) : (
              <Text style={dStyles.rejectBtnText}>거절</Text>
            )}
          </Pressable>
          <Pressable
            style={[dStyles.confirmBtn, actionLoading && { opacity: 0.6 }]}
            onPress={() => onAction("CONFIRMED")}
            disabled={actionLoading}
          >
            {actionLoading ? (
              <ActivityIndicator color="#fff" size="small" />
            ) : (
              <Text style={dStyles.confirmBtnText}>예약 확정</Text>
            )}
          </Pressable>
        </View>
      </View>
    </ScrollView>
  );
}

export default function PendingReservationsScreen() {
  const insets = useSafeAreaInsets();
  const { token } = useAuth();
  const { isDesktop } = useResponsive();
  const [reservations, setReservations] = useState<Reservation[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const [selectedId, setSelectedId] = useState<number | null>(null);
  const [detail, setDetail] = useState<ReservationDetail | null>(null);
  const [loadingDetail, setLoadingDetail] = useState(false);
  const [actionLoading, setActionLoading] = useState(false);

  const BASE_URL = getApiBaseUrl();

  const load = useCallback(async () => {
    if (!token) return;
    try {
      const res = await fetch(`${BASE_URL}/expert/reservations?status=PENDING&limit=100`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (res.ok) {
        const data = await res.json() as { reservations: Reservation[] };
        setReservations(data.reservations);
      }
    } catch { /* ignore */ }
  }, [token, BASE_URL]);

  useFocusEffect(
    useCallback(() => {
      let cancelled = false;
      setLoading(true);
      load().then(() => { if (!cancelled) setLoading(false); });
      return () => { cancelled = true; };
    }, [load])
  );

  useEffect(() => {
    if (!selectedId || !token) {
      setDetail(null);
      return;
    }
    setLoadingDetail(true);
    fetch(`${BASE_URL}/expert/reservations/${selectedId}`, {
      headers: { Authorization: `Bearer ${token}` },
    })
      .then(r => r.ok ? r.json() : null)
      .then((data) => { if (data) setDetail(data as ReservationDetail); })
      .catch(() => {})
      .finally(() => setLoadingDetail(false));
  }, [selectedId, token, BASE_URL]);

  const onRefresh = useCallback(async () => {
    setRefreshing(true);
    await load();
    setRefreshing(false);
  }, [load]);

  const handleAction = useCallback(async (action: "CONFIRMED" | "CANCELLED") => {
    if (!selectedId || actionLoading) return;
    setActionLoading(true);
    try {
      const res = await fetch(`${BASE_URL}/expert/reservations/${selectedId}/status`, {
        method: "PATCH",
        headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
        body: JSON.stringify({ status: action }),
      });
      if (res.ok) {
        setReservations(prev => prev.filter(r => r.id !== selectedId));
        setSelectedId(null);
        setDetail(null);
      } else {
        Alert.alert("오류", "처리 중 오류가 발생했습니다.");
      }
    } catch {
      Alert.alert("오류", "네트워크 오류가 발생했습니다.");
    } finally {
      setActionLoading(false);
    }
  }, [selectedId, actionLoading, token, BASE_URL]);

  const groups = groupByDate(reservations);

  /* ── 데스크탑 ─ */
  if (isDesktop) {
    return (
      <DesktopShell fullBleed backgroundColor="#F5F6F8">
        <View style={{ flex: 1, display: "flex" as any, flexDirection: "column" as any }}>
          {/* 헤더 */}
          <View style={dStyles.pageHeader}>
            <Pressable
              onPress={() => router.canGoBack() ? router.back() : router.replace("/(tabs)")}
              hitSlop={12}
              style={dStyles.backBtn}
            >
              <Image
                source={require("../assets/images/expert-icon-chevron-left.png")}
                style={[dStyles.backIcon, { tintColor: "#222" }]}
                resizeMode="contain"
              />
            </Pressable>
            <Text style={dStyles.pageTitle}>예약 확정 대기</Text>
            <View style={dStyles.countBadge}>
              <Text style={dStyles.countText}>{reservations.length}건</Text>
            </View>
          </View>

          {/* 좌우 분할 */}
          <View style={dStyles.splitLayout}>
            {/* 왼쪽: 리스트 */}
            <View style={dStyles.listCol}>
              {loading ? (
                <View style={dStyles.detailCenter}>
                  <ActivityIndicator color={PRIMARY} size="large" />
                </View>
              ) : reservations.length === 0 ? (
                <View style={dStyles.detailCenter}>
                  <Text style={dStyles.emptyTitle}>대기 중인 예약이 없습니다.</Text>
                </View>
              ) : (
                <ScrollView
                  showsVerticalScrollIndicator={false}
                  contentContainerStyle={{ paddingBottom: 20 }}
                  refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={PRIMARY} />}
                >
                  {groups.map((group) => (
                    <View key={group.dateKey}>
                      <Text style={dStyles.groupLabel}>{group.label}</Text>
                      {group.items.map((r) => (
                        <DesktopListItem
                          key={r.id}
                          r={r}
                          isSelected={selectedId === r.id}
                          onSelect={() => setSelectedId(r.id)}
                        />
                      ))}
                    </View>
                  ))}
                </ScrollView>
              )}
            </View>

            {/* 오른쪽: 상세 */}
            <View style={dStyles.detailCol}>
              <DesktopDetailPanel
                detail={detail}
                loadingDetail={loadingDetail}
                onAction={handleAction}
                actionLoading={actionLoading}
              />
            </View>
          </View>
        </View>
      </DesktopShell>
    );
  }

  /* ── 모바일 ─ */
  return (
    <View style={[styles.container, { paddingTop: insets.top }]}>
      <View style={styles.header}>
        <Pressable
          onPress={() => router.canGoBack() ? router.back() : router.replace("/(tabs)")}
          hitSlop={12}
          style={styles.backBtn}
        >
          <Image
            source={require("../assets/images/expert-icon-chevron-left.png")}
            style={[styles.backIcon, { tintColor: "#222" }]}
            resizeMode="contain"
          />
        </Pressable>
        <Text style={styles.headerTitle}>예약 확정 대기</Text>
        <View style={styles.backBtn} />
      </View>

      {loading ? (
        <View style={styles.center}>
          <ActivityIndicator color={PRIMARY} />
        </View>
      ) : (
        <ScrollView
          showsVerticalScrollIndicator={false}
          contentContainerStyle={styles.scroll}
          refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={PRIMARY} />}
        >
          <Text style={styles.mainTitle}>
            <Text style={{ color: PRIMARY }}>{reservations.length}건</Text>의 예약을 확정해주세요
          </Text>
          {reservations.length === 0 ? (
            <View style={styles.empty}>
              <Text style={styles.emptyText}>대기 중인 예약이 없습니다.</Text>
            </View>
          ) : (
            groups.map((group) => (
              <View key={group.dateKey}>
                <Text style={styles.dateLabel}>{group.label}</Text>
                {group.items.map((r) => <MobileReservationCard key={r.id} r={r} />)}
              </View>
            ))
          )}
        </ScrollView>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: "#fff" },

  header: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: hs(16),
    paddingVertical: vs(14),
    borderBottomWidth: 0,
  },
  backBtn: { width: hs(32) },
  backIcon: { width: hs(10), height: vs(18) },
  headerTitle: { fontSize: ms(16), fontWeight: "600", color: "#111" },

  scroll: { paddingHorizontal: hs(20), paddingBottom: vs(40) },
  center: { flex: 1, alignItems: "center", justifyContent: "center" },

  mainTitle: {
    fontSize: ms(22),
    fontWeight: "700",
    color: "#111",
    marginTop: vs(8),
    marginBottom: vs(20),
  },

  dateLabel: {
    fontSize: ms(14),
    fontWeight: "600",
    color: PRIMARY,
    marginBottom: vs(10),
    marginTop: vs(8),
  },

  card: {
    borderWidth: 1,
    borderColor: "#E5E5E5",
    borderRadius: hs(12),
    padding: hs(16),
    marginBottom: vs(12),
    backgroundColor: "#fff",
  },
  cardTop: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: vs(12),
  },
  avatarRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: hs(10),
  },
  avatarWrap: {
    width: hs(40),
    height: hs(40),
    borderRadius: hs(20),
    overflow: "hidden",
    backgroundColor: "#F0F0F0",
  },
  avatar: { width: hs(40), height: hs(40) },
  customerName: { fontSize: ms(16), fontWeight: "600", color: "#111" },
  reservationNo: { fontSize: ms(11), color: "#AAAAAA", marginTop: 1 },
  chevron: { width: hs(7), height: vs(13) },

  cardDivider: { height: 1, backgroundColor: "#F0F0F0", marginBottom: vs(12) },

  infoRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: vs(6),
  },
  infoLabel: { fontSize: ms(13), color: "#666" },
  infoValue: { fontSize: ms(13), color: "#333" },
  infoPrice: { fontSize: ms(13), fontWeight: "700", color: "#111" },
  totalLabel: { fontSize: ms(13), fontWeight: "600", color: "#555" },

  serviceSection: { marginBottom: vs(8) },
  serviceTagsRow: { flexDirection: "row", flexWrap: "wrap", gap: hs(6), marginTop: vs(6) },
  serviceTag: {
    backgroundColor: "#F3F4F6",
    borderRadius: hs(6),
    paddingHorizontal: hs(10),
    paddingVertical: vs(4),
  },
  serviceTagText: { fontSize: ms(12), fontWeight: "500", color: "#333" },

  empty: { paddingTop: vs(60), alignItems: "center" },
  emptyText: { fontSize: ms(15), color: "#999" },
});

const dStyles = StyleSheet.create({
  pageHeader: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    paddingHorizontal: 32,
    paddingTop: 24,
    paddingBottom: 20,
    borderBottomWidth: 1,
    borderBottomColor: "#EBEBEB",
    backgroundColor: "#fff",
  },
  backBtn: { padding: 4 },
  backIcon: { width: 10, height: 18 },
  pageTitle: { fontSize: 22, fontWeight: "800", color: "#111", flex: 1 },
  countBadge: {
    backgroundColor: "#E8F7EE",
    borderRadius: 20,
    paddingHorizontal: 12,
    paddingVertical: 4,
  },
  countText: { fontSize: 14, fontWeight: "700", color: PRIMARY },

  splitLayout: {
    flex: 1,
    flexDirection: "row",
    overflow: "hidden" as any,
  },

  listCol: {
    width: 340,
    borderRightWidth: 1,
    borderRightColor: "#EBEBEB",
    backgroundColor: "#fff",
    overflow: "hidden" as any,
  },

  detailCol: {
    flex: 1,
    backgroundColor: "#F5F6F8",
    padding: 24,
    overflow: "hidden" as any,
  },

  groupLabel: {
    fontSize: 12,
    fontWeight: "600",
    color: "#AAA",
    marginTop: 16,
    marginBottom: 4,
    paddingHorizontal: 16,
    textTransform: "uppercase" as any,
    letterSpacing: 0.5,
  },

  listItem: {
    paddingHorizontal: 16,
    paddingVertical: 14,
    borderBottomWidth: 1,
    borderBottomColor: "#F2F2F2",
    position: "relative",
    backgroundColor: "#fff",
  },
  listItemSelected: {
    backgroundColor: "#F0FAF5",
  },
  listItemInner: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
  },
  listAvatar: {
    width: 38,
    height: 38,
    borderRadius: 19,
    overflow: "hidden",
    backgroundColor: "#F0F0F0",
    flexShrink: 0,
  },
  listName: { fontSize: 14, fontWeight: "700", color: "#111", marginBottom: 2 },
  listSub: { fontSize: 12, color: "#888" },
  listDate: { fontSize: 11, color: "#AAA", flexShrink: 0, textAlign: "right" as any },
  listSelectedBar: {
    position: "absolute",
    left: 0,
    top: 0,
    bottom: 0,
    width: 3,
    backgroundColor: PRIMARY,
    borderRadius: 2,
  },

  detailCenter: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    padding: 40,
  },
  emptyIcon: { fontSize: 48, marginBottom: 16 },
  emptyTitle: { fontSize: 17, fontWeight: "700", color: "#333", marginBottom: 8, textAlign: "center" as any },
  emptySub: { fontSize: 14, color: "#999", textAlign: "center" as any, lineHeight: 22 },

  detailCard: {
    backgroundColor: "#fff",
    borderRadius: 16,
    borderWidth: 1,
    borderColor: "#E5E5E5",
    padding: 24,
    marginBottom: 16,
  },
  detailCustomerRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 14,
    marginBottom: 16,
  },
  detailAvatar: {
    width: 52,
    height: 52,
    borderRadius: 26,
    overflow: "hidden",
    backgroundColor: "#F0F0F0",
    flexShrink: 0,
  },
  detailName: { fontSize: 20, fontWeight: "800", color: "#111", marginBottom: 2 },
  detailPhone: { fontSize: 13, color: "#888" },
  pendingBadge: {
    backgroundColor: "#FEF3C7",
    borderRadius: 20,
    paddingHorizontal: 12,
    paddingVertical: 4,
  },
  pendingBadgeText: { fontSize: 13, fontWeight: "700", color: "#D97706" },
  detailDivider: { height: 1, backgroundColor: "#F0F0F0", marginVertical: 14 },
  detailRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 10,
  },
  detailLabel: { fontSize: 14, color: "#888" },
  detailValue: { fontSize: 14, color: "#111", fontWeight: "600" },

  detailSectionTitle: { fontSize: 16, fontWeight: "700", color: "#111" },
  detailHint: { fontSize: 13, color: "#999", marginTop: 6, marginBottom: 4 },

  serviceItemRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },
  serviceItemName: { fontSize: 14, color: "#333" },
  serviceItemPrice: { fontSize: 14, color: "#111", fontWeight: "600" },

  actionRow: {
    flexDirection: "row",
    gap: 12,
    marginTop: 16,
  },
  rejectBtn: {
    flex: 1,
    height: 48,
    borderRadius: 12,
    backgroundColor: "#F5F5F5",
    borderWidth: 1,
    borderColor: "#E0E0E0",
    alignItems: "center",
    justifyContent: "center",
  },
  rejectBtnText: { fontSize: 15, fontWeight: "600", color: "#555" },
  confirmBtn: {
    flex: 2,
    height: 48,
    borderRadius: 12,
    backgroundColor: PRIMARY,
    alignItems: "center",
    justifyContent: "center",
  },
  confirmBtnText: { fontSize: 15, fontWeight: "700", color: "#fff" },
});
