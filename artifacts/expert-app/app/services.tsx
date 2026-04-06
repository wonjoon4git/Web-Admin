import React, { useCallback, useState } from "react";
import {
  ActivityIndicator,
  Image,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Switch,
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
const BORDER = "#E0E2E6";
const BG_SECTION = "#F7F8FA";

const ICON_BACK = require("../assets/images/expert-icon-chevron-left.png");
const ICON_CHEVRON = require("../assets/images/expert-icon-chevron-left.png");

const BASE_URL = getApiBaseUrl();

const SPECIALTIES = ["의류", "가방", "신발", "안경", "시계", "주얼리", "리폼"] as const;
type Specialty = (typeof SPECIALTIES)[number];

const SERVICE_MAP: Record<Specialty, string[]> = {
  의류: ["기장수선","허리수선","통수선","품/어깨수선","소매수선","지퍼수선","단추/스냅수선","찢김/터짐수선","안감수선","주머니수선","밴딩수선","니트수선","패치수선","가죽의류수선","클리닝"],
  가방: ["부분가죽교체","전체가죽교체","손상복원","유약수선","스티치수선","접착수선","지퍼수선","파이핑수선","각복원(모서리)","안감수선","원단수선/교체","부분염색","전체염색","장식수선","장식도금","핸들교체","스트랩교체","스트랩길이수선","리폼","클리닝"],
  신발: ["밑창교체","힐수선/교체","밑창보강","접착수선","봉제수선","가죽복원","스웨이드복원","부분염색","전체염색","지퍼수선","끈/부자재교체","발볼늘림","인솔교체","내부수선","클리닝","방수코팅"],
  안경: ["피팅/정렬","코패드교체","다리수선/교체","나사/부품교체","힌지수선","프레임교정","프레임접합","렌즈교체","세척/클리닝","코팅/틴트","체인/스트랩"],
  시계: ["배터리교체","방수점검","패킹교체","오버홀","점검/수리","오차조정","용두수리","유리교체","폴리싱","브러싱","베젤수리","다이얼/핸즈수리","줄길이조절","줄교체","버클수리","세척/탈자"],
  주얼리: ["사이즈조절","폴리싱","도금","클리닝","체인수리","잠금장치수리","스톤세팅","스톤교체","난집보수","진주실교체","귀걸이수리","길이조절","변형교정","각인","리폼/제작"],
  리폼: ["핏변경","기장변형","디자인변경","지퍼/여밈변경","소재교체","포인트추가(패치/자수)","구조변경(주머니/트임)","업사이클링(의류→소품)","가방리폼","스트랩변경","하드웨어변경","커스텀제작"],
};

interface ExpertService {
  id: number;
  category: string;
  title: string;
  description: string | null;
  priceMin: number;
  priceMax: number;
  priceType?: string;
  imageUrl: string | null;
  isActive: boolean;
}

function svcKey(sp: string, title: string) { return `${sp}:${title}`; }

function formatPrice(min: number, max: number): string {
  if (min === 0 && max === 0) return "가격 미설정";
  const fmt = (n: number) => n.toLocaleString("ko-KR");
  return min === max ? `${fmt(min)}원` : `${fmt(min)}원 ~ ${fmt(max)}원`;
}

export default function ServicesScreen() {
  const insets = useSafeAreaInsets();
  const { token } = useAuth();
  const { isDesktop } = useResponsive();

  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [saving, setSaving] = useState(false);
  const [togglingId, setTogglingId] = useState<number | null>(null);

  const [specialties, setSpecialties] = useState<string[]>([]);
  const [serviceCategories, setServiceCategories] = useState<string[]>([]);
  const [expertServices, setExpertServices] = useState<ExpertService[]>([]);

  /* 아코디언 열림 상태 */
  const [expandedSp, setExpandedSp] = useState<Record<string, boolean>>({});

  const loadAll = useCallback(async () => {
    if (!token) return;
    try {
      const [meRes, svcRes] = await Promise.all([
        fetch(`${BASE_URL}/expert/me`, { headers: { Authorization: `Bearer ${token}` } }),
        fetch(`${BASE_URL}/expert/services`, { headers: { Authorization: `Bearer ${token}` } }),
      ]);
      if (meRes.ok) {
        const me = await meRes.json() as { specialties?: string[]; serviceCategories?: string[] };
        setSpecialties(me.specialties ?? []);
        setServiceCategories(me.serviceCategories ?? []);
      }
      if (svcRes.ok) {
        const d = await svcRes.json() as { services: ExpertService[] };
        setExpertServices(d.services ?? []);
      }
    } catch { /* ignore */ }
  }, [token]);

  useFocusEffect(
    useCallback(() => {
      /* 화면 진입 시 항상 아코디언 닫힌 상태로 초기화 */
      setExpandedSp({});
      void (async () => {
        setLoading(true);
        await loadAll();
        setLoading(false);
      })();
    }, [loadAll])
  );

  const onRefresh = useCallback(async () => {
    setRefreshing(true);
    await loadAll();
    setRefreshing(false);
  }, [loadAll]);

  /* 전문분야 토글 */
  const toggleSpecialty = (sp: string) => {
    setSpecialties((prev) => {
      const next = prev.includes(sp) ? prev.filter(s => s !== sp) : [...prev, sp];
      if (!prev.includes(sp)) {
        setExpandedSp(e => ({ ...e, [sp]: true }));
      } else {
        /* 해제 시 해당 전문분야 서비스도 모두 해제 */
        setServiceCategories(sc => sc.filter(k => !k.startsWith(`${sp}:`)));
      }
      return next;
    });
  };

  /* 제공서비스 체크박스 토글 */
  const toggleServiceCategory = (sp: string, title: string) => {
    const key = svcKey(sp, title);
    setServiceCategories((prev) =>
      prev.includes(key) ? prev.filter(k => k !== key) : [...prev, key]
    );
  };

  /* 저장 — 전문분야 + 서비스 선택 저장, 미생성 레코드 자동 생성 */
  const handleSave = async () => {
    setSaving(true);
    try {
      /* 1. 프로필 업데이트 */
      await fetch(`${BASE_URL}/expert/profile`, {
        method: "PATCH",
        headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
        body: JSON.stringify({ specialties, serviceCategories }),
      });

      /* 2. 선택된 서비스 중 레코드 없는 것 자동 생성 */
      const existingKeys = new Set(
        expertServices.map(e => svcKey(e.category, e.title))
      );
      const toCreate = serviceCategories.filter(k => !existingKeys.has(k));
      if (toCreate.length > 0) {
        const created = await Promise.all(
          toCreate.map(async (k) => {
            const [sp, ...titleParts] = k.split(":");
            const title = titleParts.join(":");
            const res = await fetch(`${BASE_URL}/expert/services`, {
              method: "POST",
              headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
              body: JSON.stringify({ category: sp, title, priceMin: 0, priceMax: 0, isActive: false }),
            });
            if (res.ok) return res.json() as Promise<ExpertService>;
            return null;
          })
        );
        const newRecords = created.filter((r): r is ExpertService => r !== null && typeof r === "object" && "id" in r);
        setExpertServices(prev => [...prev, ...newRecords]);
      }

      /* 3. serviceCategories에서 제거된 기존 active 서비스 → 자동 비공개 */
      const selectedKeys = new Set(serviceCategories);
      const toDeactivate = expertServices.filter(s => s.isActive && !selectedKeys.has(svcKey(s.category, s.title)));
      if (toDeactivate.length > 0) {
        await Promise.all(
          toDeactivate.map(s =>
            fetch(`${BASE_URL}/expert/services/${s.id}`, {
              method: "PATCH",
              headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
              body: JSON.stringify({ isActive: false }),
            })
          )
        );
        setExpertServices(prev =>
          prev.map(s => toDeactivate.some(d => d.id === s.id) ? { ...s, isActive: false } : s)
        );
      }
    } catch { /* ignore */ } finally {
      setSaving(false);
    }
  };

  /* isActive 토글 */
  const toggleActive = async (svc: ExpertService) => {
    setTogglingId(svc.id);
    try {
      await fetch(`${BASE_URL}/expert/services/${svc.id}`, {
        method: "PATCH",
        headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
        body: JSON.stringify({ isActive: !svc.isActive }),
      });
      setExpertServices(prev => prev.map(s => s.id === svc.id ? { ...s, isActive: !s.isActive } : s));
    } catch { /* ignore */ } finally {
      setTogglingId(null);
    }
  };

  /* 서비스 상세 카드에서 expert_services 레코드 찾기 */
  const findRecord = (sp: string, title: string) =>
    expertServices.find(e => e.category === sp && e.title === title);

  const goBack = () => {
    if (router.canGoBack()) router.back();
    else router.replace("/(tabs)/my");
  };

  /* ── 공통 섹션 JSX ─────────────────────────────────── */
  const sectionSpecialties = (
    <View style={styles.section}>
      <Text style={styles.sectionTitle}>전문분야 선택</Text>
      <Text style={styles.sectionHint}>제공 가능한 전문분야를 선택해주세요</Text>
      <View style={styles.chipRow}>
        {SPECIALTIES.map((sp) => {
          const active = specialties.includes(sp);
          return (
            <Pressable key={sp} style={[styles.chip, active && styles.chipActive]} onPress={() => toggleSpecialty(sp)}>
              <Text style={[styles.chipText, active && styles.chipTextActive]}>{sp}</Text>
            </Pressable>
          );
        })}
      </View>
    </View>
  );

  const sectionServicePicker = specialties.length > 0 ? (
    <View style={styles.section}>
      <Text style={styles.sectionTitle}>제공서비스</Text>
      <Text style={styles.sectionHint}>각 전문분야별 제공 가능한 서비스를 선택해주세요</Text>
      <View style={styles.accordionList}>
        {specialties.filter(sp => sp in SERVICE_MAP).map((sp) => {
          const items = SERVICE_MAP[sp as Specialty];
          const checkedCount = items.filter(t => serviceCategories.includes(svcKey(sp, t))).length;
          const expanded = expandedSp[sp] ?? false;
          return (
            <View key={sp} style={styles.accordion}>
              <Pressable style={styles.accordionHeader} onPress={() => setExpandedSp(e => ({ ...e, [sp]: !e[sp] }))}>
                <View style={styles.accordionLeft}>
                  <Text style={styles.accordionTitle}>{sp}</Text>
                  <View style={styles.countBadge}><Text style={styles.countBadgeText}>{checkedCount}/{items.length}</Text></View>
                </View>
                <Image source={ICON_CHEVRON} style={[styles.chevron, expanded && styles.chevronDown, { tintColor: TEXT_SUB }]} resizeMode="contain" />
              </Pressable>
              {expanded && (
                <View style={styles.checkGrid}>
                  {items.map((title) => {
                    const checked = serviceCategories.includes(svcKey(sp, title));
                    return (
                      <Pressable key={title} style={styles.checkItem} onPress={() => toggleServiceCategory(sp, title)}>
                        <View style={[styles.checkbox, checked && styles.checkboxChecked]}>
                          {checked && <Text style={styles.checkmark}>✓</Text>}
                        </View>
                        <Text style={[styles.checkLabel, checked && styles.checkLabelChecked]}>{title}</Text>
                      </Pressable>
                    );
                  })}
                </View>
              )}
            </View>
          );
        })}
      </View>
    </View>
  ) : null;

  const sectionDetail = serviceCategories.length > 0 ? (
    <View style={styles.section}>
      <Text style={styles.sectionTitle}>서비스 상세</Text>
      <Text style={styles.sectionHint}>가격·설명·공개 여부를 설정하세요. 저장 후 수정 버튼으로 상세 입력 가능합니다.</Text>
      <View style={styles.detailList}>
        {serviceCategories.map((key) => {
          const [sp, ...titleParts] = key.split(":");
          const title = titleParts.join(":");
          const record = findRecord(sp, title);
          return (
            <View key={key} style={styles.detailCard}>
              <View style={styles.detailThumb}>
                {record?.imageUrl ? (
                  <Image source={{ uri: record.imageUrl }} style={styles.detailThumbImg} resizeMode="cover" />
                ) : (
                  <View style={[styles.detailThumbImg, styles.detailThumbPlaceholder]} />
                )}
              </View>
              <View style={styles.detailInfo}>
                <View style={styles.detailTitleRow}>
                  <Text style={styles.detailSp}>{sp}</Text>
                  {record?.priceType === "QUOTE" && (
                    <View style={styles.quoteBadge}><Text style={styles.quoteBadgeTxt}>견적요청</Text></View>
                  )}
                </View>
                <Text style={styles.detailTitle}>{title}</Text>
                <Text style={styles.detailPrice}>
                  {record
                    ? record.priceType === "QUOTE"
                      ? (record.priceMin > 0 || record.priceMax > 0 ? `${formatPrice(record.priceMin, record.priceMax)} (견적)` : "견적 협의")
                      : formatPrice(record.priceMin, record.priceMax)
                    : "저장 후 수정 가능"}
                </Text>
                {record && (
                  <Pressable style={styles.editBtn} onPress={() => router.push(`/service-form?serviceId=${record.id}`)}>
                    <Text style={styles.editBtnText}>수정</Text>
                  </Pressable>
                )}
              </View>
              {record && (
                <View style={styles.toggleWrap}>
                  <Text style={styles.toggleLabel}>{record.isActive ? "공개" : "비공개"}</Text>
                  {togglingId === record.id ? (
                    <ActivityIndicator size="small" color={PRIMARY} />
                  ) : (
                    <Switch
                      value={record.isActive}
                      onValueChange={() => void toggleActive(record)}
                      trackColor={{ false: "#D1D5DB", true: "#A7E8BF" }}
                      thumbColor={record.isActive ? PRIMARY : "#9CA3AF"}
                      style={{ transform: [{ scaleX: 0.85 }, { scaleY: 0.85 }] }}
                    />
                  )}
                </View>
              )}
            </View>
          );
        })}
      </View>
    </View>
  ) : null;

  const saveFooter = (desktop?: boolean) => (
    <Pressable style={[styles.saveBtn, saving && { opacity: 0.6 }]} onPress={() => void handleSave()} disabled={saving}>
      {saving ? <ActivityIndicator color="#fff" /> : <Text style={styles.saveBtnText}>저장하기</Text>}
    </Pressable>
  );

  /* ── 데스크탑 ────────────────────────────────────────── */
  if (isDesktop) {
    return (
      <DesktopShell scrollable={false}>
        <View style={dStyles.root}>
          <View style={dStyles.pageHeader}>
            <Pressable onPress={goBack} style={dStyles.backBtn}>
              <Image source={ICON_BACK} style={[dStyles.backIcon, { tintColor: "#222" }]} resizeMode="contain" />
            </Pressable>
            <Text style={dStyles.pageTitle}>제공 서비스 관리</Text>
          </View>

          {loading ? (
            <View style={styles.center}><ActivityIndicator color={PRIMARY} /></View>
          ) : (
            <View style={dStyles.twoCol}>
              {/* LEFT: 전문분야 + 서비스 선택 */}
              <View style={dStyles.col}>
                <View style={dStyles.card}>
                  {sectionSpecialties}
                  {sectionServicePicker}
                </View>
              </View>
              {/* RIGHT: 서비스 상세 */}
              <View style={dStyles.col}>
                {sectionDetail ? (
                  <View style={dStyles.card}>{sectionDetail}</View>
                ) : (
                  <View style={dStyles.card}>
                    <View style={{ padding: 32, alignItems: "center" }}>
                      <Text style={{ color: TEXT_SUB, fontSize: 14 }}>전문분야와 서비스를 먼저 선택해주세요</Text>
                    </View>
                  </View>
                )}
              </View>
            </View>
          )}

          {!loading && (
            <View style={dStyles.footer}>{saveFooter(true)}</View>
          )}
        </View>
      </DesktopShell>
    );
  }

  /* ── 모바일 ────────────────────────────────────────── */
  if (loading) {
    return (
      <View style={[styles.container, { paddingTop: insets.top }]}>
        <View style={styles.header}>
          <Pressable style={styles.headerSide} hitSlop={12} onPress={goBack}>
            <Image source={ICON_BACK} style={[styles.backIcon, { tintColor: "#222" }]} resizeMode="contain" />
          </Pressable>
          <Text style={styles.headerTitle}>제공 서비스 관리</Text>
          <View style={styles.headerSide} />
        </View>
        <View style={styles.center}><ActivityIndicator color={PRIMARY} /></View>
      </View>
    );
  }

  return (
    <View style={[styles.container, { paddingTop: insets.top }]}>
      <View style={styles.header}>
        <Pressable style={styles.headerSide} hitSlop={12} onPress={goBack}>
          <Image source={ICON_BACK} style={[styles.backIcon, { tintColor: "#222" }]} resizeMode="contain" />
        </Pressable>
        <Text style={styles.headerTitle}>제공 서비스 관리</Text>
        <View style={styles.headerSide} />
      </View>

      <ScrollView
        style={styles.scroll}
        showsVerticalScrollIndicator={false}
        contentContainerStyle={{ paddingBottom: 120 }}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={PRIMARY} />}
      >
        {sectionSpecialties}
        {sectionServicePicker}
        {sectionDetail}
      </ScrollView>

      <View style={[styles.footer, { paddingBottom: Math.max(insets.bottom, 16) }]}>
        {saveFooter()}
      </View>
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
  },
  headerSide: { width: hs(32) },
  backIcon: { width: hs(10), height: vs(18) },
  headerTitle: { fontSize: ms(16), fontWeight: "600", color: TEXT_MAIN },

  center: { flex: 1, alignItems: "center", justifyContent: "center" },
  scroll: { flex: 1 },

  /* 섹션 공통 */
  section: {
    paddingHorizontal: hs(20),
    paddingVertical: vs(24),
    borderBottomWidth: 8,
    borderBottomColor: BG_SECTION,
  },
  sectionTitle: { fontSize: ms(17), fontWeight: "700", color: TEXT_MAIN, marginBottom: vs(4) },
  sectionHint: { fontSize: ms(13), color: TEXT_SUB, marginBottom: vs(16) },

  /* 전문분야 칩 */
  chipRow: { flexDirection: "row", flexWrap: "wrap", gap: hs(8) },
  chip: {
    paddingHorizontal: hs(16),
    paddingVertical: vs(9),
    borderRadius: hs(20),
    borderWidth: 1.5,
    borderColor: BORDER,
    backgroundColor: "#fff",
  },
  chipActive: { borderColor: PRIMARY, backgroundColor: "#E8F7EE" },
  chipText: { fontSize: ms(14), fontWeight: "500", color: TEXT_SUB },
  chipTextActive: { color: PRIMARY, fontWeight: "700" },

  /* 아코디언 */
  accordionList: { gap: vs(8) },
  accordion: {
    borderWidth: 1,
    borderColor: BORDER,
    borderRadius: hs(12),
    overflow: "hidden",
  },
  accordionHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: hs(16),
    paddingVertical: vs(14),
    backgroundColor: "#F7F8FA",
  },
  accordionLeft: { flexDirection: "row", alignItems: "center", gap: hs(8) },
  accordionTitle: { fontSize: ms(15), fontWeight: "700", color: TEXT_MAIN },
  countBadge: {
    backgroundColor: "#E8F7EE",
    paddingHorizontal: hs(8),
    paddingVertical: vs(2),
    borderRadius: hs(10),
  },
  countBadgeText: { fontSize: ms(12), fontWeight: "600", color: PRIMARY },
  chevron: { width: hs(10), height: vs(16), transform: [{ rotate: "-90deg" }] },
  chevronDown: { transform: [{ rotate: "90deg" }] },

  /* 체크박스 그리드 */
  checkGrid: {
    flexDirection: "row",
    flexWrap: "wrap",
    paddingHorizontal: hs(12),
    paddingVertical: vs(14),
    gap: vs(4),
  },
  checkItem: {
    flexDirection: "row",
    alignItems: "center",
    width: "50%",
    paddingVertical: vs(7),
    paddingHorizontal: hs(4),
    gap: hs(8),
  },
  checkbox: {
    width: hs(20),
    height: hs(20),
    borderRadius: hs(4),
    borderWidth: 1.5,
    borderColor: "#CBD5E1",
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "#fff",
    flexShrink: 0,
  },
  checkboxChecked: { borderColor: PRIMARY, backgroundColor: PRIMARY },
  checkmark: { fontSize: ms(12), color: "#fff", fontWeight: "700", lineHeight: ms(14) },
  checkLabel: { fontSize: ms(13), color: TEXT_SUB, flex: 1 },
  checkLabelChecked: { color: TEXT_MAIN, fontWeight: "600" },

  /* 서비스 상세 */
  detailList: { gap: vs(12) },
  detailCard: {
    flexDirection: "row",
    alignItems: "center",
    borderWidth: 1,
    borderColor: BORDER,
    borderRadius: hs(12),
    padding: hs(14),
    gap: hs(12),
  },
  detailThumb: { flexShrink: 0 },
  detailThumbImg: { width: hs(56), height: hs(56), borderRadius: hs(8) },
  detailThumbPlaceholder: { backgroundColor: "#E4E6EA" },
  detailInfo: { flex: 1, gap: vs(2) },
  detailTitleRow: { flexDirection: "row", alignItems: "center", gap: hs(6) },
  quoteBadge: { backgroundColor: "#FFF3E0", paddingHorizontal: hs(6), paddingVertical: vs(2), borderRadius: hs(6) },
  quoteBadgeTxt: { fontSize: ms(10), color: "#E65100", fontWeight: "600" },
  detailSp: { fontSize: ms(11), color: TEXT_SUB },
  detailTitle: { fontSize: ms(14), fontWeight: "700", color: TEXT_MAIN },
  detailPrice: { fontSize: ms(13), color: PRIMARY, fontWeight: "500" },
  editBtn: {
    marginTop: vs(6),
    alignSelf: "flex-start",
    paddingHorizontal: hs(12),
    paddingVertical: vs(4),
    borderRadius: hs(6),
    borderWidth: 1,
    borderColor: PRIMARY,
  },
  editBtnText: { fontSize: ms(12), fontWeight: "600", color: PRIMARY },
  toggleWrap: { alignItems: "center", gap: vs(4), flexShrink: 0 },
  toggleLabel: { fontSize: ms(11), color: TEXT_SUB },

  /* 푸터 */
  footer: {
    position: "absolute",
    bottom: 0,
    left: 0,
    right: 0,
    paddingHorizontal: hs(20),
    paddingTop: vs(12),
    backgroundColor: "#fff",
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: BORDER,
  },
  saveBtn: {
    backgroundColor: PRIMARY,
    borderRadius: hs(14),
    paddingVertical: vs(16),
    alignItems: "center",
  },
  saveBtnText: { fontSize: ms(16), fontWeight: "700", color: "#fff" },
});

const dStyles = StyleSheet.create({
  root: { flex: 1, maxWidth: 960, width: "100%", alignSelf: "center" as any },
  pageHeader: { flexDirection: "row", alignItems: "center", gap: 12, marginBottom: 24 },
  backBtn: { padding: 8 },
  backIcon: { width: 10, height: 18 },
  pageTitle: { fontSize: 26, fontWeight: "800", color: TEXT_MAIN },
  twoCol: { flexDirection: "row" as any, gap: 24, alignItems: "flex-start" as any },
  col: { flex: 1 },
  card: {
    backgroundColor: "#fff",
    borderRadius: 20,
    borderWidth: 1,
    borderColor: BORDER,
    overflow: "hidden",
    marginBottom: 16,
  },
  footer: {
    paddingTop: 20,
    paddingBottom: 24,
  },
});
