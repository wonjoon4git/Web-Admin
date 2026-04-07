import React, { useCallback, useEffect, useState } from "react";
import {
  ActivityIndicator,
  Image,
  Pressable,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  View,
} from "react-native";
import { router } from "expo-router";
import { useAuth } from "@/contexts/AuthContext";
import { hs, vs, ms } from "@/utils/responsive";
import { getApiBaseUrl } from "@/utils/api";

const PRIMARY = "#2DB25E";
const TEXT_MAIN = "#111111";
const TEXT_SUB = "#888888";
const BORDER = "#E0E2E6";
const BG_SECTION = "#F7F8FA";

const ICON_CHEVRON = require("../../assets/images/expert-icon-chevron-left.png");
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

export function ServicesPanel({ onBack }: { onBack: () => void }) {
  const { token } = useAuth();

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [togglingId, setTogglingId] = useState<number | null>(null);

  const [specialties, setSpecialties] = useState<string[]>([]);
  const [serviceCategories, setServiceCategories] = useState<string[]>([]);
  const [expertServices, setExpertServices] = useState<ExpertService[]>([]);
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

  useEffect(() => {
    setLoading(true);
    setExpandedSp({});
    loadAll().finally(() => setLoading(false));
  }, [loadAll]);

  const toggleSpecialty = (sp: string) => {
    setSpecialties((prev) => {
      const next = prev.includes(sp) ? prev.filter(s => s !== sp) : [...prev, sp];
      if (!prev.includes(sp)) {
        setExpandedSp(e => ({ ...e, [sp]: true }));
      } else {
        setServiceCategories(sc => sc.filter(k => !k.startsWith(`${sp}:`)));
      }
      return next;
    });
  };

  const toggleServiceCategory = (sp: string, title: string) => {
    const key = svcKey(sp, title);
    setServiceCategories((prev) =>
      prev.includes(key) ? prev.filter(k => k !== key) : [...prev, key]
    );
  };

  const handleSave = async () => {
    setSaving(true);
    try {
      await fetch(`${BASE_URL}/expert/profile`, {
        method: "PATCH",
        headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
        body: JSON.stringify({ specialties, serviceCategories }),
      });
      const existingKeys = new Set(expertServices.map(e => svcKey(e.category, e.title)));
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

  const findRecord = (sp: string, title: string) =>
    expertServices.find(e => e.category === sp && e.title === title);

  if (loading) {
    return (
      <View style={p.loading}>
        <ActivityIndicator color={PRIMARY} size="large" />
      </View>
    );
  }

  return (
    <View style={p.root}>
      {/* Header */}
      <View style={p.header}>
        <Pressable onPress={onBack} style={p.backBtn}>
          <Text style={p.backText}>← 뒤로</Text>
        </Pressable>
        <Text style={p.title}>제공 서비스 관리</Text>
      </View>

      <View style={p.twoCol}>
        {/* LEFT: 전문분야 + 서비스 선택 */}
        <View style={p.col}>
          <ScrollView style={p.cardScroll} showsVerticalScrollIndicator={false}>
            <View style={p.card}>
              {/* 전문분야 */}
              <View style={p.section}>
                <Text style={p.sectionTitle}>전문분야 선택</Text>
                <Text style={p.sectionHint}>제공 가능한 전문분야를 선택해주세요</Text>
                <View style={p.chipRow}>
                  {SPECIALTIES.map((sp) => {
                    const active = specialties.includes(sp);
                    return (
                      <Pressable key={sp} style={[p.chip, active && p.chipActive]} onPress={() => toggleSpecialty(sp)}>
                        <Text style={[p.chipText, active && p.chipTextActive]}>{sp}</Text>
                      </Pressable>
                    );
                  })}
                </View>
              </View>

              {/* 서비스 선택 아코디언 */}
              {specialties.length > 0 && (
                <View style={p.section}>
                  <Text style={p.sectionTitle}>제공서비스</Text>
                  <Text style={p.sectionHint}>각 전문분야별 제공 가능한 서비스를 선택해주세요</Text>
                  <View style={p.accordionList}>
                    {specialties.filter(sp => sp in SERVICE_MAP).map((sp) => {
                      const items = SERVICE_MAP[sp as Specialty];
                      const checkedCount = items.filter(t => serviceCategories.includes(svcKey(sp, t))).length;
                      const expanded = expandedSp[sp] ?? false;
                      return (
                        <View key={sp} style={p.accordion}>
                          <Pressable style={p.accordionHeader} onPress={() => setExpandedSp(e => ({ ...e, [sp]: !e[sp] }))}>
                            <View style={p.accordionLeft}>
                              <Text style={p.accordionTitle}>{sp}</Text>
                              <View style={p.countBadge}><Text style={p.countBadgeText}>{checkedCount}/{items.length}</Text></View>
                            </View>
                            <Image source={ICON_CHEVRON} style={[p.chevron, expanded && p.chevronDown, { tintColor: TEXT_SUB }]} resizeMode="contain" />
                          </Pressable>
                          {expanded && (
                            <View style={p.checkGrid}>
                              {items.map((title) => {
                                const checked = serviceCategories.includes(svcKey(sp, title));
                                return (
                                  <Pressable key={title} style={p.checkItem} onPress={() => toggleServiceCategory(sp, title)}>
                                    <View style={[p.checkbox, checked && p.checkboxChecked]}>
                                      {checked && <Text style={p.checkmark}>✓</Text>}
                                    </View>
                                    <Text style={[p.checkLabel, checked && p.checkLabelChecked]}>{title}</Text>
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
              )}

              <Pressable style={[p.saveBtn, saving && { opacity: 0.6 }]} onPress={() => void handleSave()} disabled={saving}>
                {saving ? <ActivityIndicator color="#fff" /> : <Text style={p.saveBtnText}>저장하기</Text>}
              </Pressable>
            </View>
          </ScrollView>
        </View>

        {/* RIGHT: 서비스 상세 */}
        <View style={p.col}>
          <ScrollView style={p.cardScroll} showsVerticalScrollIndicator={false}>
            <View style={p.card}>
              {serviceCategories.length > 0 ? (
                <View style={p.section}>
                  <Text style={p.sectionTitle}>서비스 상세</Text>
                  <Text style={p.sectionHint}>가격·설명·공개 여부를 설정하세요. 저장 후 수정 버튼으로 상세 입력 가능합니다.</Text>
                  <View style={p.detailList}>
                    {serviceCategories.map((key) => {
                      const [sp, ...titleParts] = key.split(":");
                      const title = titleParts.join(":");
                      const record = findRecord(sp, title);
                      return (
                        <View key={key} style={p.detailCard}>
                          <View style={p.detailThumb}>
                            {record?.imageUrl ? (
                              <Image source={{ uri: record.imageUrl }} style={p.detailThumbImg} resizeMode="cover" />
                            ) : (
                              <View style={[p.detailThumbImg, p.detailThumbPlaceholder]} />
                            )}
                          </View>
                          <View style={p.detailInfo}>
                            <View style={p.detailTitleRow}>
                              <Text style={p.detailSp}>{sp}</Text>
                              {record?.priceType === "QUOTE" && (
                                <View style={p.quoteBadge}><Text style={p.quoteBadgeTxt}>견적요청</Text></View>
                              )}
                            </View>
                            <Text style={p.detailTitle}>{title}</Text>
                            <Text style={p.detailPrice}>
                              {record
                                ? record.priceType === "QUOTE"
                                  ? (record.priceMin > 0 || record.priceMax > 0 ? `${formatPrice(record.priceMin, record.priceMax)} (견적)` : "견적 협의")
                                  : formatPrice(record.priceMin, record.priceMax)
                                : "저장 후 수정 가능"}
                            </Text>
                            {record && (
                              <Pressable style={p.editBtn} onPress={() => router.push(`/service-form?serviceId=${record.id}`)}>
                                <Text style={p.editBtnText}>수정</Text>
                              </Pressable>
                            )}
                          </View>
                          {record && (
                            <View style={p.toggleWrap}>
                              <Text style={p.toggleLabel}>{record.isActive ? "공개" : "비공개"}</Text>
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
              ) : (
                <View style={p.emptyRight}>
                  <Text style={p.emptyRightText}>전문분야와 서비스를 먼저 선택해주세요</Text>
                </View>
              )}
            </View>
          </ScrollView>
        </View>
      </View>
    </View>
  );
}

const p = StyleSheet.create({
  root: { flex: 1 },
  loading: { flex: 1, alignItems: "center", justifyContent: "center", paddingVertical: 80 },
  header: { flexDirection: "row", alignItems: "center", gap: 16, marginBottom: 20 },
  backBtn: { paddingVertical: 6, paddingHorizontal: 2 },
  backText: { fontSize: 15, fontWeight: "600", color: PRIMARY },
  title: { fontSize: 22, fontWeight: "800", color: TEXT_MAIN },

  twoCol: { flexDirection: "row" as any, gap: 20, flex: 1 },
  col: { flex: 1 },
  cardScroll: { flex: 1 },
  card: {
    backgroundColor: "#fff",
    borderRadius: 20,
    borderWidth: 1,
    borderColor: BORDER,
    overflow: "hidden",
    marginBottom: 16,
  },
  section: {
    padding: 24,
    borderBottomWidth: 1,
    borderBottomColor: "#F0F0F0",
  },
  sectionTitle: { fontSize: 16, fontWeight: "700", color: TEXT_MAIN, marginBottom: 4 },
  sectionHint: { fontSize: 13, color: TEXT_SUB, marginBottom: 16 },

  chipRow: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  chip: {
    paddingHorizontal: 14, paddingVertical: 8,
    borderRadius: 20, borderWidth: 1.5, borderColor: BORDER, backgroundColor: "#fff",
  },
  chipActive: { borderColor: PRIMARY, backgroundColor: "#E8F7EE" },
  chipText: { fontSize: 14, fontWeight: "500", color: TEXT_SUB },
  chipTextActive: { color: PRIMARY, fontWeight: "700" },

  accordionList: { gap: 8 },
  accordion: { borderWidth: 1, borderColor: BORDER, borderRadius: 12, overflow: "hidden" },
  accordionHeader: {
    flexDirection: "row", alignItems: "center", justifyContent: "space-between",
    paddingHorizontal: 16, paddingVertical: 14, backgroundColor: BG_SECTION,
  },
  accordionLeft: { flexDirection: "row", alignItems: "center", gap: 8 },
  accordionTitle: { fontSize: 15, fontWeight: "700", color: TEXT_MAIN },
  countBadge: { backgroundColor: "#E8F7EE", paddingHorizontal: 8, paddingVertical: 2, borderRadius: 10 },
  countBadgeText: { fontSize: 12, fontWeight: "600", color: PRIMARY },
  chevron: { width: hs(10), height: vs(16), transform: [{ rotate: "-90deg" }] },
  chevronDown: { transform: [{ rotate: "90deg" }] },

  checkGrid: { flexDirection: "row", flexWrap: "wrap", paddingHorizontal: 12, paddingVertical: 14, gap: 4 },
  checkItem: { flexDirection: "row", alignItems: "center", width: "50%", paddingVertical: 7, paddingHorizontal: 4, gap: 8 },
  checkbox: {
    width: 20, height: 20, borderRadius: 4, borderWidth: 1.5, borderColor: "#CBD5E1",
    alignItems: "center", justifyContent: "center", backgroundColor: "#fff", flexShrink: 0,
  },
  checkboxChecked: { borderColor: PRIMARY, backgroundColor: PRIMARY },
  checkmark: { fontSize: 12, color: "#fff", fontWeight: "700", lineHeight: 14 },
  checkLabel: { fontSize: 13, color: TEXT_SUB, flex: 1 },
  checkLabelChecked: { color: TEXT_MAIN, fontWeight: "600" },

  saveBtn: {
    margin: 20,
    backgroundColor: PRIMARY, borderRadius: 12, paddingVertical: 14, alignItems: "center",
  },
  saveBtnText: { fontSize: 15, fontWeight: "700", color: "#fff" },

  detailList: { gap: 12 },
  detailCard: {
    flexDirection: "row", alignItems: "center",
    borderWidth: 1, borderColor: BORDER, borderRadius: 12, padding: 14, gap: 12,
  },
  detailThumb: { flexShrink: 0 },
  detailThumbImg: { width: 56, height: 56, borderRadius: 8 },
  detailThumbPlaceholder: { backgroundColor: "#E4E6EA" },
  detailInfo: { flex: 1, gap: 2 },
  detailTitleRow: { flexDirection: "row", alignItems: "center", gap: 6 },
  quoteBadge: { backgroundColor: "#FFF3E0", paddingHorizontal: 6, paddingVertical: 2, borderRadius: 6 },
  quoteBadgeTxt: { fontSize: 10, color: "#E65100", fontWeight: "600" },
  detailSp: { fontSize: 11, color: TEXT_SUB },
  detailTitle: { fontSize: 14, fontWeight: "700", color: TEXT_MAIN },
  detailPrice: { fontSize: 13, color: PRIMARY, fontWeight: "500" },
  editBtn: {
    marginTop: 6, alignSelf: "flex-start",
    paddingHorizontal: 12, paddingVertical: 4,
    borderRadius: 6, borderWidth: 1, borderColor: PRIMARY,
  },
  editBtnText: { fontSize: 12, fontWeight: "600", color: PRIMARY },
  toggleWrap: { alignItems: "center", gap: 4, flexShrink: 0 },
  toggleLabel: { fontSize: 11, color: TEXT_SUB },

  emptyRight: { padding: 48, alignItems: "center" },
  emptyRightText: { color: TEXT_SUB, fontSize: 14 },
});
