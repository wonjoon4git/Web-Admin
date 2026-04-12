import React, { useCallback, useEffect, useMemo, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  Image,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { router } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useAuth } from "@/contexts/AuthContext";
import { hs, vs, ms, useResponsive } from "@/utils/responsive";
import { getApiBaseUrl } from "@/utils/api";
import { DesktopShell } from "@/components/DesktopShell";
import { Ionicons } from "@expo/vector-icons";

const PRIMARY = "#2DB25E";
const LATE_COLOR = "#E53935";
const PAGE_SIZE = 4;

interface Reservation {
  id: number;
  customerName: string;
  serviceTitle: string;
  totalPrice: number | null;
  completionDate: string | null;
  updatedAt: string;
  status: string;
}

interface PaymentReq {
  status: string;
  totalAmount: number;
  settlementRequestedAt: string | null;
}

interface RepairDetail {
  id: number;
  customerName: string;
  customerPhone?: string | null;
  serviceTitle: string;
  repairContent?: string | null;
  repairImageUrls?: string[] | null;
  completionDate?: string | null;
  totalPrice?: number | null;
  paymentRequest?: PaymentReq | null;
  updatedAt?: string;
}

function toLocalDateKey(iso: string): string {
  const d = new Date(iso);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

function fmtGroupDate(iso: string): string {
  const d = new Date(iso);
  return `${d.getMonth() + 1}월 ${d.getDate()}일 완료`;
}

function fmtDate(iso: string | null | undefined): string {
  if (!iso) return "—";
  const d = new Date(iso);
  return `${d.getFullYear()}년 ${d.getMonth() + 1}월 ${d.getDate()}일`;
}

function fmtPrice(p: number | null | undefined): string {
  if (p == null) return "—";
  return p.toLocaleString("ko-KR") + "원";
}

function daysBetween(actualIso: string, plannedIso: string): number {
  const actual  = new Date(actualIso);
  const planned = new Date(plannedIso);
  actual.setHours(0, 0, 0, 0);
  planned.setHours(0, 0, 0, 0);
  return Math.round((actual.getTime() - planned.getTime()) / (1000 * 60 * 60 * 24));
}

function CompletionDiff({ updatedAt, completionDate }: { updatedAt: string; completionDate: string | null }) {
  if (!completionDate) return null;
  const diff = daysBetween(updatedAt, completionDate);
  if (diff === 0) return <Text style={[diff_.txt, { color: "#888" }]}>예정일에 완료</Text>;
  if (diff < 0) return <Text style={[diff_.txt, { color: PRIMARY }]}>예정보다 {Math.abs(diff)}일 빨리 완료</Text>;
  return <Text style={[diff_.txt, { color: LATE_COLOR }]}>예정보다 {diff}일 늦게 완료</Text>;
}

function paymentStatusInfo(s: string | null | undefined): { label: string; color: string; bg: string } {
  if (s === "RELEASED") return { label: "정산 완료", color: PRIMARY, bg: "#E8F7EE" };
  if (s === "PAID")     return { label: "결제 완료 · 에스크로 보관", color: "#2563EB", bg: "#DBEAFE" };
  if (s === "PENDING")  return { label: "결제 대기중", color: "#D97706", bg: "#FEF3C7" };
  return { label: "미청구", color: "#999", bg: "#F5F5F5" };
}

function groupByActualDate(reservations: Reservation[]): { dateKey: string; label: string; items: Reservation[] }[] {
  const map = new Map<string, { label: string; items: Reservation[] }>();
  for (const r of reservations) {
    const key   = toLocalDateKey(r.updatedAt);
    const label = fmtGroupDate(r.updatedAt);
    if (!map.has(key)) map.set(key, { label, items: [] });
    map.get(key)!.items.push(r);
  }
  return Array.from(map.entries())
    .map(([dateKey, v]) => ({ dateKey, ...v }))
    .sort((a, b) => b.dateKey.localeCompare(a.dateKey));
}

/* ── 모바일 카드 ─ */
function MobileRepairCard({ r }: { r: Reservation }) {
  return (
    <Pressable
      style={styles.card}
      onPress={() => router.push(`/repair-result/${r.id}?from=completed` as never)}
    >
      <View style={styles.cardRow}>
        <View style={styles.avatarWrap}>
          <Image source={require("../assets/images/icon-profile-placeholder.png")} style={styles.avatar} resizeMode="cover" />
        </View>
        <View style={styles.cardInfo}>
          <View style={styles.nameRow}>
            <Text style={styles.customerName}>{r.customerName}</Text>
            <Image source={require("../assets/images/expert-icon-chevron-right.png")} style={[styles.chevron, { tintColor: "#CCCCCC" }]} resizeMode="contain" />
          </View>
          <Text style={styles.reservationNo}>#{r.id}</Text>
          <View style={styles.detailRow}>
            <Text style={styles.serviceTitle} numberOfLines={1}>{r.serviceTitle}</Text>
            <Text style={styles.price}>{fmtPrice(r.totalPrice)}</Text>
          </View>
          <CompletionDiff updatedAt={r.updatedAt} completionDate={r.completionDate} />
        </View>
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
  const { label: payLabel, color: payColor } = paymentStatusInfo(null);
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
          <Text style={dStyles.listResvNo}>#{r.id}</Text>
          <Text style={dStyles.listSub} numberOfLines={1}>{r.serviceTitle}</Text>
        </View>
        <View style={{ alignItems: "flex-end" as any }}>
          <Text style={dStyles.listPrice}>{fmtPrice(r.totalPrice)}</Text>
          <Text style={dStyles.listDate}>{fmtGroupDate(r.updatedAt)}</Text>
        </View>
      </View>
      {isSelected && <View style={dStyles.listSelectedBar} />}
    </Pressable>
  );
}

/* ── 데스크탑 오른쪽 상세 패널 ─ */
function DesktopDetailPanel({
  detail,
  loadingDetail,
  onSettlement,
  settlementLoading,
}: {
  detail: RepairDetail | null;
  loadingDetail: boolean;
  onSettlement: () => void;
  settlementLoading: boolean;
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
        <Ionicons name="cut-outline" size={ms(40)} color="#DDD" />
        <Text style={dStyles.emptyTitle}>수선 건을 선택하세요</Text>
        <Text style={dStyles.emptySub}>왼쪽 목록에서 완료된 수선 건을 클릭하면{"\n"}상세 결과를 확인할 수 있습니다.</Text>
      </View>
    );
  }

  const imageUrls = Array.isArray(detail.repairImageUrls) ? detail.repairImageUrls : [];
  const payStatus = detail.paymentRequest?.status ?? null;
  const { label: payLabel, color: payColor, bg: payBg } = paymentStatusInfo(payStatus);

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
            <Text style={dStyles.detailResvNo}>#{detail.id}</Text>
            {detail.customerPhone ? (
              <Text style={dStyles.detailPhone}>{detail.customerPhone}</Text>
            ) : null}
          </View>
          <View style={[dStyles.statusBadge, { backgroundColor: payBg }]}>
            <Text style={[dStyles.statusBadgeText, { color: payColor }]}>{payLabel}</Text>
          </View>
        </View>

        <View style={dStyles.detailDivider} />

        <View style={dStyles.detailRow}>
          <Text style={dStyles.detailLabel}>완료일</Text>
          <Text style={dStyles.detailValue}>{fmtDate(detail.completionDate ?? detail.updatedAt)}</Text>
        </View>
        <View style={[dStyles.detailRow, { marginBottom: 0 }]}>
          <Text style={dStyles.detailLabel}>서비스</Text>
          <Text style={dStyles.detailValue} numberOfLines={2}>{detail.serviceTitle}</Text>
        </View>
      </View>

      {/* 수선 내용 */}
      <View style={dStyles.detailCard}>
        <Text style={dStyles.detailSectionTitle}>수선 내용</Text>
        <View style={{ marginTop: 12 }}>
          {detail.repairContent ? (
            <Text style={dStyles.repairContent}>{detail.repairContent}</Text>
          ) : (
            <Text style={dStyles.repairContentEmpty}>작성된 수선 내용이 없습니다.</Text>
          )}
        </View>

        {imageUrls.length > 0 && (
          <>
            <Text style={[dStyles.detailLabel, { marginTop: 16, marginBottom: 10 }]}>수선 결과 사진</Text>
            <View style={dStyles.imageGrid}>
              {imageUrls.map((url, idx) => (
                <Image key={url + idx} source={{ uri: url }} style={dStyles.thumbImg} resizeMode="cover" />
              ))}
            </View>
          </>
        )}
      </View>

      {/* 결제 및 정산 */}
      {detail.paymentRequest && (
        <View style={dStyles.detailCard}>
          <Text style={dStyles.detailSectionTitle}>결제 정보</Text>
          <View style={{ marginTop: 12, gap: 8 }}>
            <View style={dStyles.detailRow}>
              <Text style={dStyles.detailLabel}>결제 금액</Text>
              <Text style={dStyles.detailValue}>{fmtPrice(detail.paymentRequest.totalAmount)}</Text>
            </View>
            <View style={[dStyles.detailRow, { marginBottom: 0 }]}>
              <Text style={dStyles.detailLabel}>결제 상태</Text>
              <View style={[dStyles.statusBadge, { backgroundColor: payBg }]}>
                <Text style={[dStyles.statusBadgeText, { color: payColor }]}>{payLabel}</Text>
              </View>
            </View>
          </View>

          {payStatus === "PAID" && !detail.paymentRequest.settlementRequestedAt && (
            <Pressable
              style={[dStyles.settlementBtn, settlementLoading && { opacity: 0.6 }]}
              onPress={onSettlement}
              disabled={settlementLoading}
            >
              {settlementLoading ? (
                <ActivityIndicator color="#fff" size="small" />
              ) : (
                <Text style={dStyles.settlementBtnText}>정산 신청</Text>
              )}
            </Pressable>
          )}

          {payStatus === "PAID" && detail.paymentRequest.settlementRequestedAt && (
            <View style={dStyles.settlementReqBadge}>
              <Text style={dStyles.settlementReqText}>정산 신청 완료 · 관리자 승인 대기</Text>
            </View>
          )}
        </View>
      )}
    </ScrollView>
  );
}

export default function CompletedRepairsScreen() {
  const insets = useSafeAreaInsets();
  const { token } = useAuth();
  const { isDesktop } = useResponsive();
  const [reservations, setReservations] = useState<Reservation[]>([]);
  const [loading, setLoading] = useState(true);

  const [selectedId, setSelectedId] = useState<number | null>(null);
  const [detail, setDetail] = useState<RepairDetail | null>(null);
  const [loadingDetail, setLoadingDetail] = useState(false);
  const [settlementLoading, setSettlementLoading] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [dateFrom, setDateFrom] = useState("");
  const [dateTo, setDateTo] = useState("");
  const [currentPage, setCurrentPage] = useState(0);

  const BASE_URL = getApiBaseUrl();

  const fetchReservations = useCallback(async () => {
    if (!token) { setLoading(false); return; }
    try {
      const res = await fetch(`${BASE_URL}/expert/reservations?status=COMPLETED&limit=100`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (res.ok) {
        const data = await res.json() as { reservations: Reservation[] };
        setReservations(data.reservations || []);
      }
    } catch { /* ignore */ }
    finally { setLoading(false); }
  }, [token, BASE_URL]);

  useEffect(() => {
    if (token) fetchReservations();
  }, [token, fetchReservations]);

  useEffect(() => {
    if (!selectedId || !token) { setDetail(null); return; }
    setLoadingDetail(true);
    fetch(`${BASE_URL}/expert/reservations/${selectedId}`, {
      headers: { Authorization: `Bearer ${token}` },
    })
      .then(r => r.ok ? r.json() : null)
      .then((data) => { if (data) setDetail(data as RepairDetail); })
      .catch(() => {})
      .finally(() => setLoadingDetail(false));
  }, [selectedId, token, BASE_URL]);

  const handleSettlement = useCallback(async () => {
    if (!selectedId || !token || settlementLoading) return;
    Alert.alert(
      "정산 신청",
      "관리자에게 정산을 신청하시겠습니까?",
      [
        { text: "취소", style: "cancel" },
        {
          text: "신청",
          onPress: async () => {
            setSettlementLoading(true);
            try {
              const res = await fetch(`${BASE_URL}/expert/reservations/${selectedId}/settlement-request`, {
                method: "POST",
                headers: { Authorization: `Bearer ${token}` },
              });
              if (res.ok) {
                setDetail(prev => prev && prev.paymentRequest
                  ? { ...prev, paymentRequest: { ...prev.paymentRequest, settlementRequestedAt: new Date().toISOString() } }
                  : prev
                );
              } else {
                Alert.alert("오류", "정산 신청에 실패했습니다.");
              }
            } catch {
              Alert.alert("오류", "네트워크 오류가 발생했습니다.");
            } finally {
              setSettlementLoading(false);
            }
          },
        },
      ]
    );
  }, [selectedId, token, BASE_URL, settlementLoading]);

  // 필터 변경 시 페이지 초기화
  useEffect(() => { setCurrentPage(0); }, [searchQuery, dateFrom, dateTo]);

  const filteredReservations = useMemo(() => {
    return reservations.filter(r => {
      if (searchQuery.trim()) {
        const q = searchQuery.trim().toLowerCase().replace(/^#/, "");
        if (!String(r.id).includes(q) && !r.customerName.toLowerCase().includes(q)) return false;
      }
      if (dateFrom) {
        if (toLocalDateKey(r.updatedAt) < dateFrom) return false;
      }
      if (dateTo) {
        if (toLocalDateKey(r.updatedAt) > dateTo) return false;
      }
      return true;
    });
  }, [reservations, searchQuery, dateFrom, dateTo]);

  const totalPages = Math.max(1, Math.ceil(filteredReservations.length / PAGE_SIZE));
  const pageItems = filteredReservations.slice(currentPage * PAGE_SIZE, (currentPage + 1) * PAGE_SIZE);
  const groups = groupByActualDate(pageItems);
  const hasFilter = searchQuery.trim() !== "" || dateFrom !== "" || dateTo !== "";

  const goBack = () => router.canGoBack() ? router.back() : router.replace("/(tabs)");

  /* ── 데스크탑 ─ */
  if (isDesktop) {
    return (
      <DesktopShell fullBleed backgroundColor="#F5F6F8">
        <View style={{ flex: 1, display: "flex" as any, flexDirection: "column" as any }}>
          {/* 헤더 */}
          <View style={dStyles.pageHeader}>
            <Pressable onPress={goBack} hitSlop={12} style={dStyles.backBtn}>
              <Image source={require("../assets/images/expert-icon-chevron-left.png")} style={[dStyles.backIcon, { tintColor: "#222" }]} resizeMode="contain" />
            </Pressable>
            <Text style={dStyles.pageTitle}>완료한 수선내역</Text>
            <View style={dStyles.countBadge}>
              <Text style={dStyles.countText}>
                {hasFilter ? `${filteredReservations.length} / ${reservations.length}건` : `${reservations.length}건`}
              </Text>
            </View>
          </View>

          {/* 좌우 분할 */}
          <View style={dStyles.splitLayout}>
            {/* 왼쪽: 리스트 */}
            <View style={dStyles.listCol}>
              {/* 검색 필터 */}
              <View style={dStyles.filterBox}>
                <View style={dStyles.filterSearchRow}>
                  <Ionicons name="search-outline" size={ms(16)} color="#AAAAAA" />
                  <TextInput
                    style={dStyles.filterSearchInput}
                    placeholder="예약번호(#) 또는 고객명"
                    placeholderTextColor="#BBBBBB"
                    value={searchQuery}
                    onChangeText={setSearchQuery}
                    returnKeyType="search"
                  />
                  {searchQuery.length > 0 && (
                    <Pressable onPress={() => setSearchQuery("")} hitSlop={8}>
                      <Text style={{ fontSize: 14, color: "#BBBBBB" }}>✕</Text>
                    </Pressable>
                  )}
                </View>
                <View style={dStyles.filterDateRow}>
                  <TextInput
                    style={dStyles.filterDateInput}
                    placeholder="시작일 YYYY-MM-DD"
                    placeholderTextColor="#BBBBBB"
                    value={dateFrom}
                    onChangeText={setDateFrom}
                    maxLength={10}
                  />
                  <Text style={dStyles.filterDateSep}>—</Text>
                  <TextInput
                    style={dStyles.filterDateInput}
                    placeholder="종료일 YYYY-MM-DD"
                    placeholderTextColor="#BBBBBB"
                    value={dateTo}
                    onChangeText={setDateTo}
                    maxLength={10}
                  />
                  {(dateFrom || dateTo) && (
                    <Pressable onPress={() => { setDateFrom(""); setDateTo(""); }} hitSlop={8}>
                      <Text style={{ fontSize: 12, color: "#BBBBBB" }}>✕</Text>
                    </Pressable>
                  )}
                </View>
              </View>

              {loading ? (
                <View style={dStyles.detailCenter}><ActivityIndicator color={PRIMARY} size="large" /></View>
              ) : filteredReservations.length === 0 ? (
                <View style={dStyles.detailCenter}>
                  <Text style={dStyles.emptyTitle}>
                    {hasFilter ? "조건에 맞는 내역이 없습니다." : "완료된 수선 내역이 없습니다."}
                  </Text>
                  {hasFilter && (
                    <Pressable onPress={() => { setSearchQuery(""); setDateFrom(""); setDateTo(""); }} style={dStyles.clearFilterBtn}>
                      <Text style={dStyles.clearFilterBtnText}>필터 초기화</Text>
                    </Pressable>
                  )}
                </View>
              ) : (
                <>
                  <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingBottom: 8 }}>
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
                  {/* 페이지네이션 */}
                  <View style={dStyles.pagination}>
                    <Pressable
                      onPress={() => setCurrentPage(p => Math.max(0, p - 1))}
                      disabled={currentPage === 0}
                      style={[dStyles.pageBtn, currentPage === 0 && dStyles.pageBtnDisabled]}
                    >
                      <Text style={[dStyles.pageBtnText, currentPage === 0 && dStyles.pageBtnTextDisabled]}>‹</Text>
                    </Pressable>
                    <View style={dStyles.pageIndicator}>
                      <Text style={dStyles.pageText}>{currentPage + 1}</Text>
                      <Text style={dStyles.pageSep}>/</Text>
                      <Text style={dStyles.pageTotalText}>{totalPages}</Text>
                    </View>
                    <Pressable
                      onPress={() => setCurrentPage(p => Math.min(totalPages - 1, p + 1))}
                      disabled={currentPage >= totalPages - 1}
                      style={[dStyles.pageBtn, currentPage >= totalPages - 1 && dStyles.pageBtnDisabled]}
                    >
                      <Text style={[dStyles.pageBtnText, currentPage >= totalPages - 1 && dStyles.pageBtnTextDisabled]}>›</Text>
                    </Pressable>
                  </View>
                </>
              )}
            </View>

            {/* 오른쪽: 상세 */}
            <View style={dStyles.detailCol}>
              <DesktopDetailPanel
                detail={detail}
                loadingDetail={loadingDetail}
                onSettlement={handleSettlement}
                settlementLoading={settlementLoading}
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
        <Pressable onPress={goBack} hitSlop={12} style={styles.backBtn}>
          <Image source={require("../assets/images/expert-icon-chevron-left.png")} style={[styles.backIcon, { tintColor: "#222" }]} resizeMode="contain" />
        </Pressable>
        <Text style={styles.headerTitle}>완료한 수선내역</Text>
        <View style={styles.backBtn} />
      </View>

      {/* 검색 필터 */}
      <View style={styles.filterBox}>
        <View style={styles.filterSearchRow}>
          <Ionicons name="search-outline" size={ms(16)} color="#AAAAAA" />
          <TextInput
            style={styles.filterSearchInput}
            placeholder="예약번호(#) 또는 고객명"
            placeholderTextColor="#BBBBBB"
            value={searchQuery}
            onChangeText={setSearchQuery}
            returnKeyType="search"
          />
          {searchQuery.length > 0 && (
            <Pressable onPress={() => setSearchQuery("")} hitSlop={8}>
              <Text style={{ fontSize: 14, color: "#BBBBBB" }}>✕</Text>
            </Pressable>
          )}
        </View>
        <View style={styles.filterDateRow}>
          <TextInput
            style={styles.filterDateInput}
            placeholder="시작일 YYYY-MM-DD"
            placeholderTextColor="#BBBBBB"
            value={dateFrom}
            onChangeText={setDateFrom}
            maxLength={10}
          />
          <Text style={styles.filterDateSep}>—</Text>
          <TextInput
            style={styles.filterDateInput}
            placeholder="종료일 YYYY-MM-DD"
            placeholderTextColor="#BBBBBB"
            value={dateTo}
            onChangeText={setDateTo}
            maxLength={10}
          />
          {(dateFrom || dateTo) && (
            <Pressable onPress={() => { setDateFrom(""); setDateTo(""); }} hitSlop={8}>
              <Text style={{ fontSize: 12, color: "#BBBBBB" }}>✕</Text>
            </Pressable>
          )}
        </View>
      </View>

      {loading ? (
        <View style={styles.center}><ActivityIndicator color={PRIMARY} /></View>
      ) : filteredReservations.length === 0 ? (
        <View style={styles.center}>
          <Text style={styles.emptyText}>
            {hasFilter ? "조건에 맞는 내역이 없습니다." : "완료된 수선 내역이 없습니다."}
          </Text>
          {hasFilter && (
            <Pressable onPress={() => { setSearchQuery(""); setDateFrom(""); setDateTo(""); }} style={styles.clearBtn}>
              <Text style={styles.clearBtnText}>필터 초기화</Text>
            </Pressable>
          )}
        </View>
      ) : (
        <>
          <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={[styles.scroll, { paddingBottom: 16 }]}>
            {groups.map((group) => (
              <View key={group.dateKey}>
                <Text style={styles.groupLabel}>{group.label}</Text>
                {group.items.map((r) => <MobileRepairCard key={r.id} r={r} />)}
              </View>
            ))}
          </ScrollView>
          {/* 페이지네이션 */}
          <View style={[styles.pagination, { paddingBottom: insets.bottom + 12 }]}>
            <Pressable
              onPress={() => setCurrentPage(p => Math.max(0, p - 1))}
              disabled={currentPage === 0}
              style={[styles.pageBtn, currentPage === 0 && styles.pageBtnDisabled]}
            >
              <Text style={[styles.pageBtnText, currentPage === 0 && styles.pageBtnTextDisabled]}>‹ 이전</Text>
            </Pressable>
            <View style={styles.pageIndicator}>
              <Text style={styles.pageText}>{currentPage + 1}</Text>
              <Text style={styles.pageSep}> / </Text>
              <Text style={styles.pageTotalText}>{totalPages}</Text>
            </View>
            <Pressable
              onPress={() => setCurrentPage(p => Math.min(totalPages - 1, p + 1))}
              disabled={currentPage >= totalPages - 1}
              style={[styles.pageBtn, currentPage >= totalPages - 1 && styles.pageBtnDisabled]}
            >
              <Text style={[styles.pageBtnText, currentPage >= totalPages - 1 && styles.pageBtnTextDisabled]}>다음 ›</Text>
            </Pressable>
          </View>
        </>
      )}
    </View>
  );
}

const diff_ = StyleSheet.create({
  txt: { fontSize: 11, fontWeight: "600", marginTop: 4 },
});

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: "#fff" },

  header: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: hs(16),
    paddingVertical: vs(14),
  },
  backBtn: { width: hs(32) },
  backIcon: { width: hs(10), height: vs(18) },
  headerTitle: { fontSize: ms(16), fontWeight: "600", color: "#111" },

  center: { flex: 1, alignItems: "center", justifyContent: "center" },
  emptyText: { fontSize: ms(15), color: "#999" },

  scroll: { paddingHorizontal: hs(20), paddingTop: vs(8) },

  filterBox: {
    paddingHorizontal: hs(16),
    paddingVertical: vs(10),
    borderBottomWidth: 1,
    borderBottomColor: "#F0F0F0",
    gap: vs(8),
    backgroundColor: "#fff",
  },
  filterSearchRow: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#F5F5F5",
    borderRadius: hs(10),
    paddingHorizontal: hs(10),
    height: vs(38),
    gap: hs(6),
  },
  filterSearchIcon: { fontSize: ms(14) },
  filterSearchInput: { flex: 1, fontSize: ms(13), color: "#111", outlineStyle: "none" as any },
  filterDateRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: hs(6),
  },
  filterDateInput: {
    flex: 1,
    height: vs(34),
    backgroundColor: "#F5F5F5",
    borderRadius: hs(8),
    paddingHorizontal: hs(8),
    fontSize: ms(11),
    color: "#111",
    outlineStyle: "none" as any,
  },
  filterDateSep: { fontSize: ms(12), color: "#CCCCCC" },

  clearBtn: { marginTop: vs(12), paddingHorizontal: hs(20), paddingVertical: vs(8), backgroundColor: "#F0F0F0", borderRadius: hs(20) },
  clearBtnText: { fontSize: ms(13), color: "#555" },

  pagination: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    paddingTop: vs(12),
    paddingHorizontal: hs(20),
    gap: hs(16),
    borderTopWidth: 1,
    borderTopColor: "#F0F0F0",
    backgroundColor: "#fff",
  },
  pageBtn: {
    paddingHorizontal: hs(16),
    paddingVertical: vs(8),
    borderRadius: hs(8),
    backgroundColor: "#F5F5F5",
  },
  pageBtnDisabled: { opacity: 0.35 },
  pageBtnText: { fontSize: ms(13), fontWeight: "600", color: "#333" },
  pageBtnTextDisabled: { color: "#AAA" },
  pageIndicator: { flexDirection: "row", alignItems: "baseline", gap: hs(2) },
  pageText: { fontSize: ms(15), fontWeight: "700", color: PRIMARY },
  pageSep: { fontSize: ms(13), color: "#CCCCCC" },
  pageTotalText: { fontSize: ms(13), color: "#999" },

  groupLabel: {
    fontSize: ms(14),
    fontWeight: "700",
    color: PRIMARY,
    marginTop: vs(20),
    marginBottom: vs(10),
  },

  card: {
    borderWidth: 1,
    borderColor: "#EBEBEB",
    borderRadius: hs(14),
    padding: hs(16),
    marginBottom: vs(10),
    backgroundColor: "#fff",
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.04,
    shadowRadius: 4,
    elevation: 1,
  },
  cardRow: { flexDirection: "row", alignItems: "flex-start", gap: hs(12) },
  avatarWrap: {
    width: hs(44), height: hs(44), borderRadius: hs(22),
    overflow: "hidden", backgroundColor: "#F0F0F0", flexShrink: 0, marginTop: vs(2),
  },
  avatar: { width: hs(44), height: hs(44) },
  cardInfo: { flex: 1 },
  nameRow: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", marginBottom: vs(4) },
  customerName: { fontSize: ms(15), fontWeight: "600", color: "#111" },
  reservationNo: { fontSize: ms(11), color: "#AAAAAA", marginTop: 1, marginBottom: 2 },
  chevron: { width: hs(7), height: vs(12) },
  detailRow: { flexDirection: "row", alignItems: "center", justifyContent: "space-between" },
  serviceTitle: { fontSize: ms(13), color: "#777", flex: 1, marginRight: hs(8) },
  price: { fontSize: ms(14), fontWeight: "600", color: "#111", flexShrink: 0 },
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
  countBadge: { backgroundColor: "#E8F7EE", borderRadius: 20, paddingHorizontal: 12, paddingVertical: 4 },
  countText: { fontSize: 14, fontWeight: "700", color: PRIMARY },

  splitLayout: { flex: 1, flexDirection: "row", overflow: "hidden" as any },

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

  filterBox: {
    paddingHorizontal: 14,
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: "#F0F0F0",
    gap: 8,
    backgroundColor: "#FAFAFA",
  },
  filterSearchRow: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#fff",
    borderRadius: 10,
    paddingHorizontal: 10,
    height: 36,
    gap: 6,
    borderWidth: 1,
    borderColor: "#E8E8E8",
  },
  filterSearchIcon: { fontSize: 13 },
  filterSearchInput: { flex: 1, fontSize: 13, color: "#111", outlineStyle: "none" as any },
  filterDateRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
  },
  filterDateInput: {
    flex: 1,
    height: 32,
    backgroundColor: "#fff",
    borderRadius: 8,
    paddingHorizontal: 8,
    fontSize: 11,
    color: "#111",
    borderWidth: 1,
    borderColor: "#E8E8E8",
    outlineStyle: "none" as any,
  },
  filterDateSep: { fontSize: 12, color: "#CCCCCC" },
  clearFilterBtn: { marginTop: 8, paddingHorizontal: 16, paddingVertical: 6, backgroundColor: "#F0F0F0", borderRadius: 16, alignSelf: "center" as any },
  clearFilterBtnText: { fontSize: 12, color: "#555" },

  pagination: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    paddingVertical: 10,
    gap: 12,
    borderTopWidth: 1,
    borderTopColor: "#F0F0F0",
    backgroundColor: "#fff",
  },
  pageBtn: {
    width: 32,
    height: 32,
    borderRadius: 8,
    backgroundColor: "#F5F5F5",
    alignItems: "center",
    justifyContent: "center",
  },
  pageBtnDisabled: { opacity: 0.3 },
  pageBtnText: { fontSize: 18, fontWeight: "700", color: "#333" },
  pageBtnTextDisabled: { color: "#AAA" },
  pageIndicator: { flexDirection: "row", alignItems: "baseline", gap: 3 },
  pageText: { fontSize: 14, fontWeight: "700", color: PRIMARY },
  pageSep: { fontSize: 12, color: "#CCCCCC" },
  pageTotalText: { fontSize: 12, color: "#999" },

  groupLabel: {
    fontSize: 12, fontWeight: "600", color: "#AAA",
    marginTop: 16, marginBottom: 4,
    paddingHorizontal: 16,
    textTransform: "uppercase" as any,
    letterSpacing: 0.5,
  },

  listItem: {
    paddingHorizontal: 16, paddingVertical: 13,
    borderBottomWidth: 1, borderBottomColor: "#F0F0F0",
    position: "relative", backgroundColor: "#fff",
    cursor: "pointer" as any,
  },
  listItemSelected: { backgroundColor: "#F0FAF5" },
  listItemInner: { flexDirection: "row", alignItems: "center", gap: 12 },
  listAvatar: { width: 40, height: 40, borderRadius: 20, overflow: "hidden", backgroundColor: "#F0F0F0", flexShrink: 0 },
  listName: { fontSize: 13, fontWeight: "700", color: "#111", marginBottom: 1 },
  listResvNo: { fontSize: 10, color: "#AAAAAA", marginBottom: 2 },
  listSub: { fontSize: 11, color: "#999", marginTop: 1 },
  listPrice: { fontSize: 13, fontWeight: "700", color: "#111", marginBottom: 3 },
  listDate: { fontSize: 10, color: "#BBBBBB" },
  listSelectedBar: { position: "absolute", left: 0, top: 0, bottom: 0, width: 3, backgroundColor: PRIMARY, borderRadius: 2 },

  detailCenter: { flex: 1, alignItems: "center", justifyContent: "center", padding: 40 },
  emptyIcon: { fontSize: 48, marginBottom: 16 },
  emptyTitle: { fontSize: 17, fontWeight: "700", color: "#333", marginBottom: 8, textAlign: "center" as any },
  emptySub: { fontSize: 14, color: "#999", textAlign: "center" as any, lineHeight: 22 },

  detailCard: {
    backgroundColor: "#fff", borderRadius: 16, borderWidth: 1, borderColor: "#E5E5E5",
    padding: 24, marginBottom: 16,
  },
  detailCustomerRow: { flexDirection: "row", alignItems: "center", gap: 14, marginBottom: 16 },
  detailAvatar: { width: 52, height: 52, borderRadius: 26, overflow: "hidden", backgroundColor: "#F0F0F0", flexShrink: 0 },
  detailName: { fontSize: 20, fontWeight: "800", color: "#111", marginBottom: 1 },
  detailResvNo: { fontSize: 11, color: "#AAAAAA", marginBottom: 3 },
  detailPhone: { fontSize: 13, color: "#888" },
  statusBadge: { borderRadius: 20, paddingHorizontal: 12, paddingVertical: 4 },
  statusBadgeText: { fontSize: 13, fontWeight: "700" },
  detailDivider: { height: 1, backgroundColor: "#F0F0F0", marginVertical: 14 },
  detailRow: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", marginBottom: 10 },
  detailLabel: { fontSize: 14, color: "#888" },
  detailValue: { fontSize: 14, color: "#111", fontWeight: "600", flex: 1, textAlign: "right" as any },

  detailSectionTitle: { fontSize: 16, fontWeight: "700", color: "#111" },
  repairContent: { fontSize: 14, color: "#333", lineHeight: 22 },
  repairContentEmpty: { fontSize: 14, color: "#AAA" },
  imageGrid: { flexDirection: "row", flexWrap: "wrap", gap: 8, marginTop: 4 },
  thumbImg: { width: 90, height: 90, borderRadius: 8 },

  settlementBtn: {
    marginTop: 16, height: 48, borderRadius: 12, backgroundColor: PRIMARY,
    alignItems: "center", justifyContent: "center",
  },
  settlementBtnText: { color: "#fff", fontSize: 15, fontWeight: "700" },
  settlementReqBadge: {
    marginTop: 16, backgroundColor: "#F0FAF5", borderRadius: 10, padding: 12,
    alignItems: "center",
  },
  settlementReqText: { fontSize: 13, color: PRIMARY, fontWeight: "600" },
});
