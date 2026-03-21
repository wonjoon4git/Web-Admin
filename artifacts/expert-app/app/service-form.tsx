import React, { useEffect, useRef, useState } from "react";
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
import { router, useLocalSearchParams } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useAuth } from "@/contexts/AuthContext";

const PRIMARY = "#2DB25E";
const TEXT_MAIN = "#111111";
const TEXT_SUB = "#999999";
const BORDER = "#E0E2E6";
const BG_UPLOAD = "#F5F6F8";
const ERROR = "#E53935";

const ICON_CAMERA = require("../assets/images/icon-camera-plus.png");

const BASE_URL = `https://${process.env.EXPO_PUBLIC_DOMAIN}/api/app`;

type PriceMode = "single" | "range";

type TemplateItem = { id: number; title: string; guideText: string | null };
type CategoryGroup = { name: string; templates: TemplateItem[] };

function fmtNum(raw: string): string {
  const digits = raw.replace(/[^0-9]/g, "");
  return digits ? Number(digits).toLocaleString("ko-KR") : "";
}
function parseNum(formatted: string): number {
  return parseInt(formatted.replace(/,/g, ""), 10);
}

export default function ServiceFormScreen() {
  const insets = useSafeAreaInsets();
  const { token } = useAuth();
  const { serviceId } = useLocalSearchParams<{ serviceId: string }>();
  const isEdit = !!serviceId;

  const [categoryGroups, setCategoryGroups] = useState<CategoryGroup[]>([]);
  const [category, setCategory] = useState("기타");
  const [selectedTemplateId, setSelectedTemplateId] = useState<number | null>(null);

  const [title, setTitle] = useState("");
  const [priceMode, setPriceMode] = useState<PriceMode>("single");
  const [priceSingle, setPriceSingle] = useState("");
  const [priceMin, setPriceMin] = useState("");
  const [priceMax, setPriceMax] = useState("");
  const [description, setDescription] = useState("");
  const [imageUrl, setImageUrl] = useState<string | null>(null);

  const [singleFocused, setSingleFocused] = useState(false);
  const [minFocused, setMinFocused] = useState(false);
  const [maxFocused, setMaxFocused] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [loadingEdit, setLoadingEdit] = useState(isEdit);
  const [errorMsg, setErrorMsg] = useState("");

  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const goBack = () => {
    if (router.canGoBack()) router.back();
    else router.replace("/services");
  };

  /* 어드민 서비스 템플릿 로드 */
  useEffect(() => {
    if (!token) return;
    void fetch(`${BASE_URL}/expert/service-templates`, {
      headers: { Authorization: `Bearer ${token}` },
    })
      .then((r) => r.ok ? r.json() : null)
      .then((data: { categories: CategoryGroup[] } | null) => {
        if (data?.categories) setCategoryGroups(data.categories);
      })
      .catch(() => {});
  }, [token]);

  /* 수정 모드: 기존 데이터 로드 */
  useEffect(() => {
    if (!isEdit || !token) return;
    void (async () => {
      try {
        const res = await fetch(`${BASE_URL}/expert/services`, {
          headers: { Authorization: `Bearer ${token}` },
        });
        if (res.ok) {
          const data = await res.json() as {
            services: Array<{
              id: number; category: string; title: string;
              description: string | null; priceMin: number; priceMax: number;
              imageUrl: string | null;
            }>;
          };
          const svc = data.services.find((s) => String(s.id) === serviceId);
          if (svc) {
            setCategory(svc.category);
            setTitle(svc.title);
            setDescription(svc.description ?? "");
            setImageUrl(svc.imageUrl);
            if (svc.priceMin === svc.priceMax) {
              setPriceMode("single");
              setPriceSingle(svc.priceMin.toLocaleString("ko-KR"));
            } else {
              setPriceMode("range");
              setPriceMin(svc.priceMin.toLocaleString("ko-KR"));
              setPriceMax(svc.priceMax.toLocaleString("ko-KR"));
            }
          }
        }
      } finally {
        setLoadingEdit(false);
      }
    })();
  }, [isEdit, serviceId, token]);

  const openImagePicker = () => {
    if (Platform.OS !== "web") return;
    if (!fileInputRef.current) {
      const el = document.createElement("input");
      el.type = "file";
      el.accept = "image/*";
      fileInputRef.current = el;
    }
    fileInputRef.current.value = "";
    fileInputRef.current.onchange = async (e) => {
      const file = (e.target as HTMLInputElement).files?.[0];
      if (!file) return;
      setUploading(true);
      const reader = new FileReader();
      reader.onload = async (ev) => {
        try {
          const base64 = (ev.target?.result as string).split(",")[1];
          const res = await fetch(`${BASE_URL}/expert/upload`, {
            method: "POST",
            headers: {
              Authorization: `Bearer ${token}`,
              "Content-Type": "application/json",
            },
            body: JSON.stringify({ data: base64, mimeType: file.type }),
          });
          if (res.ok) {
            const { url } = await res.json() as { url: string };
            setImageUrl(url);
          }
        } finally {
          setUploading(false);
        }
      };
      reader.readAsDataURL(file);
    };
    fileInputRef.current.click();
  };

  const handleSubmit = async () => {
    setErrorMsg("");
    if (!title.trim()) { setErrorMsg("서비스명을 입력해주세요."); return; }

    let finalMin: number;
    let finalMax: number;

    if (priceMode === "single") {
      const n = parseNum(priceSingle);
      if (!priceSingle || isNaN(n) || n < 0) {
        setErrorMsg("서비스 가격을 올바르게 입력해주세요.");
        return;
      }
      finalMin = n;
      finalMax = n;
    } else {
      const mn = parseNum(priceMin);
      const mx = parseNum(priceMax);
      if (!priceMin || isNaN(mn) || mn < 0) {
        setErrorMsg("최소 가격을 올바르게 입력해주세요.");
        return;
      }
      if (!priceMax || isNaN(mx) || mx < 0) {
        setErrorMsg("최대 가격을 올바르게 입력해주세요.");
        return;
      }
      if (mn > mx) {
        setErrorMsg("최소 가격이 최대 가격보다 클 수 없습니다.");
        return;
      }
      finalMin = mn;
      finalMax = mx;
    }

    setSubmitting(true);
    try {
      const body = {
        category,
        title: title.trim(),
        description: description.trim() || null,
        priceMin: finalMin,
        priceMax: finalMax,
        imageUrl,
      };
      const url = isEdit
        ? `${BASE_URL}/expert/services/${serviceId}`
        : `${BASE_URL}/expert/services`;
      const res = await fetch(url, {
        method: isEdit ? "PATCH" : "POST",
        headers: {
          Authorization: `Bearer ${token}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify(body),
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

  /* 카테고리 칩 목록 — 어드민 정의 카테고리 + 기타 */
  const allCategories = [
    ...categoryGroups.map((g) => g.name),
    "기타",
  ].filter((v, i, arr) => arr.indexOf(v) === i);

  /* 현재 카테고리에 해당하는 템플릿 */
  const currentTemplates = categoryGroups.find((g) => g.name === category)?.templates ?? [];

  const handleCategoryPress = (cat: string) => {
    setCategory(cat);
    setSelectedTemplateId(null);
    setTitle("");
  };

  const handleTemplatePress = (tpl: TemplateItem) => {
    if (selectedTemplateId === tpl.id) {
      setSelectedTemplateId(null);
      setTitle("");
    } else {
      setSelectedTemplateId(tpl.id);
      setTitle(tpl.title);
      if (tpl.guideText && !description) setDescription(tpl.guideText);
    }
  };

  if (loadingEdit) {
    return (
      <View style={[styles.container, { paddingTop: insets.top }]}>
        <View style={styles.center}>
          <ActivityIndicator color={PRIMARY} />
        </View>
      </View>
    );
  }

  return (
    <View style={[styles.container, { paddingTop: insets.top }]}>
      {/* HEADER */}
      <View style={styles.header}>
        <View style={styles.headerSide} />
        <Text style={styles.headerTitle}>{isEdit ? "서비스 수정" : "서비스 추가"}</Text>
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
        <Text style={styles.pageTitle}>서비스 정보를 입력해주세요</Text>

        {/* ── 카테고리 선택 ── */}
        <Text style={styles.label}>카테고리</Text>
        <View style={styles.chipRow}>
          {allCategories.map((cat) => {
            const active = category === cat;
            return (
              <Pressable
                key={cat}
                style={[styles.chip, active && styles.chipActive]}
                onPress={() => handleCategoryPress(cat)}
              >
                <Text style={[styles.chipText, active && styles.chipTextActive]}>{cat}</Text>
              </Pressable>
            );
          })}
        </View>

        {/* ── 서비스 항목 선택 (어드민 템플릿) ── */}
        {currentTemplates.length > 0 && (
          <>
            <Text style={[styles.label, { marginTop: 24 }]}>서비스 항목 선택</Text>
            <Text style={styles.hint}>선택하면 서비스명이 자동으로 채워집니다</Text>
            <View style={[styles.chipRow, { marginTop: 10 }]}>
              {currentTemplates.map((tpl) => {
                const active = selectedTemplateId === tpl.id;
                return (
                  <Pressable
                    key={tpl.id}
                    style={[styles.chip, active && styles.chipActive]}
                    onPress={() => handleTemplatePress(tpl)}
                  >
                    <Text style={[styles.chipText, active && styles.chipTextActive]}>{tpl.title}</Text>
                  </Pressable>
                );
              })}
            </View>
          </>
        )}

        {/* ── 서비스명 ── */}
        <Text style={[styles.label, { marginTop: 24 }]}>서비스명</Text>
        <TextInput
          style={styles.input}
          placeholder="예: 부분 가죽 교체"
          placeholderTextColor="#BEBFC2"
          value={title}
          onChangeText={(t) => { setTitle(t); if (selectedTemplateId) setSelectedTemplateId(null); }}
          maxLength={60}
        />

        {/* ── 서비스 가격 ── */}
        <View style={styles.labelRow}>
          <Text style={[styles.label, { marginBottom: 0 }]}>서비스 가격</Text>
          <View style={styles.toggle}>
            <Pressable
              style={[styles.toggleBtn, priceMode === "single" && styles.toggleBtnActive]}
              onPress={() => setPriceMode("single")}
            >
              <Text style={[styles.toggleText, priceMode === "single" && styles.toggleTextActive]}>단일</Text>
            </Pressable>
            <Pressable
              style={[styles.toggleBtn, priceMode === "range" && styles.toggleBtnActive]}
              onPress={() => setPriceMode("range")}
            >
              <Text style={[styles.toggleText, priceMode === "range" && styles.toggleTextActive]}>범위</Text>
            </Pressable>
          </View>
        </View>

        {priceMode === "single" ? (
          <View style={[styles.priceWrap, singleFocused && styles.priceWrapFocused]}>
            <TextInput
              style={styles.priceInput}
              placeholder="금액을 입력해주세요"
              placeholderTextColor="#BEBFC2"
              value={priceSingle}
              onChangeText={(t) => setPriceSingle(fmtNum(t))}
              onFocus={() => setSingleFocused(true)}
              onBlur={() => setSingleFocused(false)}
              keyboardType="numeric"
            />
            {!!priceSingle && <Text style={styles.priceUnit}>원</Text>}
          </View>
        ) : (
          <View style={styles.rangeRow}>
            <View style={[styles.priceWrap, styles.rangePriceWrap, minFocused && styles.priceWrapFocused]}>
              <TextInput
                style={styles.priceInput}
                placeholder="최소"
                placeholderTextColor="#BEBFC2"
                value={priceMin}
                onChangeText={(t) => setPriceMin(fmtNum(t))}
                onFocus={() => setMinFocused(true)}
                onBlur={() => setMinFocused(false)}
                keyboardType="numeric"
              />
              {!!priceMin && <Text style={styles.priceUnit}>원</Text>}
            </View>
            <Text style={styles.rangeTilde}>~</Text>
            <View style={[styles.priceWrap, styles.rangePriceWrap, maxFocused && styles.priceWrapFocused]}>
              <TextInput
                style={styles.priceInput}
                placeholder="최대"
                placeholderTextColor="#BEBFC2"
                value={priceMax}
                onChangeText={(t) => setPriceMax(fmtNum(t))}
                onFocus={() => setMaxFocused(true)}
                onBlur={() => setMaxFocused(false)}
                keyboardType="numeric"
              />
              {!!priceMax && <Text style={styles.priceUnit}>원</Text>}
            </View>
          </View>
        )}

        {/* ── 서비스 설명 ── */}
        <Text style={[styles.label, { marginTop: 28 }]}>서비스 설명</Text>
        <TextInput
          style={styles.multiInput}
          placeholder={"서비스 내용을 자세히 적어주세요\n(예: 작업 범위, 포함 항목 등)"}
          placeholderTextColor="#BEBFC2"
          value={description}
          onChangeText={setDescription}
          multiline
          maxLength={500}
          textAlignVertical="top"
        />

        {/* ── 서비스 사진 ── */}
        <Text style={[styles.label, { marginTop: 28 }]}>서비스 사진을 추가해주세요</Text>
        <View style={styles.photoRow}>
          {imageUrl ? (
            <Pressable style={styles.photoSelected} onPress={openImagePicker} disabled={uploading}>
              <Image source={{ uri: imageUrl }} style={styles.photoPreview} resizeMode="cover" />
              <View style={styles.photoChangeBadge}>
                <Text style={styles.photoChangeBadgeText}>변경</Text>
              </View>
            </Pressable>
          ) : (
            <Pressable style={styles.uploadBox} onPress={openImagePicker} disabled={uploading}>
              {uploading ? (
                <ActivityIndicator color={TEXT_SUB} />
              ) : (
                <>
                  <Image source={ICON_CAMERA} style={styles.cameraIcon} resizeMode="contain" />
                  <Text style={styles.uploadText}>사진 업로드</Text>
                </>
              )}
            </Pressable>
          )}
        </View>
      </ScrollView>

      {/* FOOTER */}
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
            <Text style={styles.submitText}>{isEdit ? "수정하기" : "등록하기"}</Text>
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

  pageTitle: {
    fontSize: 20,
    fontWeight: "700",
    color: TEXT_MAIN,
    marginBottom: 24,
    marginTop: 4,
  },

  label: {
    fontSize: 15,
    fontWeight: "700",
    color: TEXT_MAIN,
    marginBottom: 12,
  },

  hint: { fontSize: 13, color: TEXT_SUB, marginBottom: 0 },

  /* 카테고리 / 템플릿 칩 */
  chipRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 8,
  },
  chip: {
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: BORDER,
    backgroundColor: "#fff",
  },
  chipActive: {
    borderColor: PRIMARY,
    backgroundColor: "#E8F7EE",
  },
  chipText: { fontSize: 14, color: TEXT_SUB },
  chipTextActive: { color: PRIMARY, fontWeight: "600" },

  /* 라벨 + 토글 가로 배치 */
  labelRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: 12,
    marginTop: 28,
  },

  toggle: {
    flexDirection: "row",
    backgroundColor: "#F0F1F3",
    borderRadius: 8,
    padding: 2,
  },
  toggleBtn: {
    paddingHorizontal: 14,
    paddingVertical: 5,
    borderRadius: 6,
  },
  toggleBtnActive: { backgroundColor: "#fff" },
  toggleText: { fontSize: 13, color: TEXT_SUB, fontWeight: "500" },
  toggleTextActive: { color: PRIMARY, fontWeight: "700" },

  input: {
    borderWidth: 1,
    borderColor: BORDER,
    borderRadius: 12,
    paddingHorizontal: 16,
    paddingVertical: 15,
    fontSize: 15,
    color: TEXT_MAIN,
    outlineStyle: "none" as any,
  },

  priceWrap: {
    flexDirection: "row",
    alignItems: "center",
    borderWidth: 1,
    borderColor: BORDER,
    borderRadius: 12,
    paddingHorizontal: 16,
    paddingVertical: 15,
  },
  priceWrapFocused: { borderColor: PRIMARY },
  priceInput: {
    flex: 1,
    fontSize: 15,
    color: TEXT_MAIN,
    padding: 0,
    margin: 0,
    outlineStyle: "none" as any,
  },
  priceUnit: { fontSize: 15, color: TEXT_MAIN, marginLeft: 4 },

  rangeRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  rangePriceWrap: { flex: 1 },
  rangeTilde: { fontSize: 18, color: TEXT_SUB },

  multiInput: {
    borderWidth: 1,
    borderColor: BORDER,
    borderRadius: 12,
    padding: 16,
    fontSize: 14,
    color: TEXT_MAIN,
    lineHeight: 22,
    minHeight: 120,
    outlineStyle: "none" as any,
  },

  photoRow: { flexDirection: "row", gap: 12 },
  uploadBox: {
    width: 90,
    height: 90,
    borderRadius: 12,
    backgroundColor: BG_UPLOAD,
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
  },
  cameraIcon: { width: 32, height: 32 },
  uploadText: { fontSize: 12, color: TEXT_SUB },

  photoSelected: {
    width: 90,
    height: 90,
    borderRadius: 12,
    overflow: "hidden",
  },
  photoPreview: { width: 90, height: 90 },
  photoChangeBadge: {
    position: "absolute",
    bottom: 4,
    right: 4,
    backgroundColor: "rgba(0,0,0,0.5)",
    borderRadius: 4,
    paddingHorizontal: 6,
    paddingVertical: 2,
  },
  photoChangeBadgeText: { fontSize: 10, color: "#fff" },

  footer: {
    paddingHorizontal: 20,
    paddingTop: 12,
    backgroundColor: "#fff",
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: "#EBEBEB",
  },
  errorText: { fontSize: 13, color: ERROR, marginBottom: 8, textAlign: "center" },
  submitBtn: {
    backgroundColor: PRIMARY,
    borderRadius: 14,
    paddingVertical: 16,
    alignItems: "center",
  },
  submitText: { fontSize: 16, fontWeight: "700", color: "#fff" },
});
