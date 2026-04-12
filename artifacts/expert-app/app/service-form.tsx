import React, { useEffect, useRef, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  Image,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import * as ImagePicker from "expo-image-picker";
import { router, useLocalSearchParams } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useAuth } from "@/contexts/AuthContext";
import { hs, vs, ms, useResponsive } from "@/utils/responsive";
import { DesktopShell } from "@/components/DesktopShell";
import { getApiBaseUrl } from "@/utils/api";

const PRIMARY = "#2DB25E";
const TEXT_MAIN = "#111111";
const TEXT_SUB = "#999999";
const BORDER = "#E0E2E6";
const BG_UPLOAD = "#F5F6F8";
const ERROR = "#E53935";

const ICON_CAMERA = require("../assets/images/icon-camera-plus.png");

const BASE_URL = getApiBaseUrl();

type PriceType = "FIXED" | "QUOTE";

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
  const { isDesktop } = useResponsive();
  const { serviceId } = useLocalSearchParams<{ serviceId: string }>();
  const isEdit = !!serviceId;

  const [category, setCategory] = useState("기타");

  const [title, setTitle] = useState("");
  const [priceType, setPriceType] = useState<PriceType>("FIXED");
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
              priceType?: string; imageUrl: string | null;
            }>;
          };
          const svc = data.services.find((s) => String(s.id) === serviceId);
          if (svc) {
            setCategory(svc.category);
            setTitle(svc.title);
            setDescription(svc.description ?? "");
            setImageUrl(svc.imageUrl);
            const resolvedType: PriceType = svc.priceType === "QUOTE" ? "QUOTE" : "FIXED";
            setPriceType(resolvedType);
            if (resolvedType === "FIXED") {
              setPriceSingle(svc.priceMin > 0 ? svc.priceMin.toLocaleString("ko-KR") : "");
            } else {
              setPriceMin(svc.priceMin > 0 ? svc.priceMin.toLocaleString("ko-KR") : "");
              setPriceMax(svc.priceMax > 0 ? svc.priceMax.toLocaleString("ko-KR") : "");
            }
          }
        }
      } finally {
        setLoadingEdit(false);
      }
    })();
  }, [isEdit, serviceId, token]);

  const openImagePicker = async () => {
    if (Platform.OS !== "web") {
      const { status } = await ImagePicker.requestMediaLibraryPermissionsAsync();
      if (status !== "granted") {
        Alert.alert("권한 필요", "사진 라이브러리 접근 권한이 필요합니다.");
        return;
      }
      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ImagePicker.MediaTypeOptions.Images,
        quality: 0.8,
        base64: true,
      });
      if (result.canceled || !result.assets[0]) return;
      const asset = result.assets[0];
      const base64 = asset.base64;
      const mimeType = asset.mimeType ?? "image/jpeg";
      setUploading(true);
      try {
        const res = await fetch(`${BASE_URL}/expert/upload`, {
          method: "POST",
          headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
          body: JSON.stringify({ data: base64, mimeType }),
        });
        if (res.ok) {
          const { url } = await res.json() as { url: string };
          setImageUrl(url);
        }
      } finally {
        setUploading(false);
      }
      return;
    }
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

    if (priceType === "FIXED") {
      const n = parseNum(priceSingle);
      if (!priceSingle || isNaN(n) || n < 0) {
        setErrorMsg("서비스 가격을 올바르게 입력해주세요.");
        return;
      }
      finalMin = n;
      finalMax = n;
    } else {
      const mn = priceMin ? parseNum(priceMin) : 0;
      const mx = priceMax ? parseNum(priceMax) : 0;
      if (priceMin && (isNaN(mn) || mn < 0)) {
        setErrorMsg("최소 가격을 올바르게 입력해주세요.");
        return;
      }
      if (priceMax && (isNaN(mx) || mx < 0)) {
        setErrorMsg("최대 가격을 올바르게 입력해주세요.");
        return;
      }
      if (mn > 0 && mx > 0 && mn > mx) {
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
        priceType,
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

  if (loadingEdit) {
    if (isDesktop) {
      return (
        <DesktopShell>
          <View style={styles.center}>
            <ActivityIndicator color={PRIMARY} />
          </View>
        </DesktopShell>
      );
    }
    return (
      <View style={[styles.container, { paddingTop: insets.top }]}>
        <View style={styles.center}>
          <ActivityIndicator color={PRIMARY} />
        </View>
      </View>
    );
  }

  const formBody = (
    <>
      <Text style={styles.pageTitle}>서비스 정보를 입력해주세요</Text>

        {/* ── 서비스명 ── */}
        <Text style={styles.label}>서비스명</Text>
        <TextInput
          style={styles.input}
          placeholder="예: 부분 가죽 교체"
          placeholderTextColor="#BEBFC2"
          value={title}
          onChangeText={setTitle}
          maxLength={60}
        />

        {/* ── 서비스 가격 유형 ── */}
        <View style={styles.labelRow}>
          <Text style={[styles.label, { marginBottom: 0 }]}>가격 유형</Text>
          <View style={styles.toggle}>
            <Pressable
              style={[styles.toggleBtn, priceType === "FIXED" && styles.toggleBtnActive]}
              onPress={() => setPriceType("FIXED")}
            >
              <Text style={[styles.toggleText, priceType === "FIXED" && styles.toggleTextActive]}>정찰제</Text>
            </Pressable>
            <Pressable
              style={[styles.toggleBtn, priceType === "QUOTE" && styles.toggleBtnActive]}
              onPress={() => setPriceType("QUOTE")}
            >
              <Text style={[styles.toggleText, priceType === "QUOTE" && styles.toggleTextActive]}>견적요청</Text>
            </Pressable>
          </View>
        </View>

        {priceType === "FIXED" ? (
          <>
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
              <Text style={[styles.priceUnit, !priceSingle && { opacity: 0 }]}>원</Text>
            </View>
          </>
        ) : (
          <>
            <Text style={styles.quoteHint}>고객과 채팅으로 최종 금액을 협의합니다. 예상 가격 범위는 선택 입력입니다.</Text>
            <View style={styles.rangeRow}>
              <View style={[styles.priceWrap, styles.rangePriceWrap, minFocused && styles.priceWrapFocused]}>
                <TextInput
                  style={styles.priceInput}
                  placeholder="최소 (선택)"
                  placeholderTextColor="#BEBFC2"
                  value={priceMin}
                  onChangeText={(t) => setPriceMin(fmtNum(t))}
                  onFocus={() => setMinFocused(true)}
                  onBlur={() => setMinFocused(false)}
                  keyboardType="numeric"
                />
                <Text style={[styles.priceUnit, !priceMin && { opacity: 0 }]}>원</Text>
              </View>
              <Text style={styles.rangeTilde}>~</Text>
              <View style={[styles.priceWrap, styles.rangePriceWrap, maxFocused && styles.priceWrapFocused]}>
                <TextInput
                  style={styles.priceInput}
                  placeholder="최대 (선택)"
                  placeholderTextColor="#BEBFC2"
                  value={priceMax}
                  onChangeText={(t) => setPriceMax(fmtNum(t))}
                  onFocus={() => setMaxFocused(true)}
                  onBlur={() => setMaxFocused(false)}
                  keyboardType="numeric"
                />
                <Text style={[styles.priceUnit, !priceMax && { opacity: 0 }]}>원</Text>
              </View>
            </View>
          </>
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
    </>
  );

  if (isDesktop) {
    return (
      <DesktopShell>
        <View style={dStyles.pageHeader}>
          <Pressable style={dStyles.backBtn} onPress={goBack}>
            <Text style={dStyles.backText}>← 뒤로</Text>
          </Pressable>
          <Text style={dStyles.pageTitle}>{isEdit ? "서비스 수정" : "서비스 추가"}</Text>
        </View>
        <View style={dStyles.card}>
          <ScrollView
            showsVerticalScrollIndicator={false}
            contentContainerStyle={{ paddingBottom: 24 }}
            keyboardShouldPersistTaps="handled"
          >
            {formBody}
          </ScrollView>
          {!!errorMsg && <Text style={styles.errorText}>{errorMsg}</Text>}
          <Pressable
            style={[dStyles.submitBtn, submitting && { opacity: 0.6 }]}
            onPress={handleSubmit}
            disabled={submitting}
          >
            {submitting ? <ActivityIndicator color="#fff" /> : <Text style={styles.submitText}>{isEdit ? "수정하기" : "등록하기"}</Text>}
          </Pressable>
        </View>
      </DesktopShell>
    );
  }

  return (
    <View style={[styles.container, { paddingTop: insets.top }]}>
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
        {formBody}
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
    paddingHorizontal: hs(16),
    paddingVertical: vs(14),
  },
  headerSide: { width: hs(32), alignItems: "flex-end" },
  headerTitle: { fontSize: ms(16), fontWeight: "600", color: TEXT_MAIN },
  closeText: { fontSize: ms(18), color: "#555" },

  scroll: { flex: 1 },

  pageTitle: {
    fontSize: ms(20),
    fontWeight: "700",
    color: TEXT_MAIN,
    marginBottom: vs(24),
    marginTop: vs(4),
  },

  label: {
    fontSize: ms(15),
    fontWeight: "700",
    color: TEXT_MAIN,
    marginBottom: vs(12),
  },

  hint: { fontSize: ms(13), color: TEXT_SUB, marginBottom: 0 },
  quoteHint: { fontSize: ms(13), color: "#2DB25E", marginBottom: vs(10), marginTop: vs(4), lineHeight: ms(18) },

  /* 카테고리 / 템플릿 칩 */
  chipRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: hs(8),
  },
  chip: {
    paddingHorizontal: hs(14),
    paddingVertical: vs(8),
    borderRadius: hs(20),
    borderWidth: 1,
    borderColor: BORDER,
    backgroundColor: "#fff",
  },
  chipActive: {
    borderColor: PRIMARY,
    backgroundColor: "#E8F7EE",
  },
  chipText: { fontSize: ms(14), color: TEXT_SUB },
  chipTextActive: { color: PRIMARY, fontWeight: "600" },

  /* 라벨 + 토글 가로 배치 */
  labelRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: vs(12),
    marginTop: vs(28),
  },

  toggle: {
    flexDirection: "row",
    backgroundColor: "#F0F1F3",
    borderRadius: hs(8),
    padding: hs(2),
  },
  toggleBtn: {
    paddingHorizontal: hs(14),
    paddingVertical: vs(5),
    borderRadius: hs(6),
  },
  toggleBtnActive: { backgroundColor: "#fff" },
  toggleText: { fontSize: ms(13), color: TEXT_SUB, fontWeight: "500" },
  toggleTextActive: { color: PRIMARY, fontWeight: "700" },

  input: {
    borderWidth: 1,
    borderColor: BORDER,
    borderRadius: hs(12),
    paddingHorizontal: hs(16),
    paddingVertical: vs(15),
    fontSize: ms(15),
    color: TEXT_MAIN,
    outlineStyle: "none" as any,
  },

  priceWrap: {
    flexDirection: "row",
    alignItems: "center",
    borderWidth: 1,
    borderColor: BORDER,
    borderRadius: hs(12),
    paddingHorizontal: hs(16),
    paddingVertical: vs(15),
  },
  priceWrapFocused: { borderColor: PRIMARY },
  priceInput: {
    flex: 1,
    fontSize: ms(15),
    color: TEXT_MAIN,
    padding: 0,
    margin: 0,
    outlineStyle: "none" as any,
  },
  priceUnit: { fontSize: ms(15), color: TEXT_MAIN, marginLeft: hs(4) },

  rangeRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: hs(8),
  },
  rangePriceWrap: { flex: 1 },
  rangeTilde: { fontSize: ms(18), color: TEXT_SUB },

  multiInput: {
    borderWidth: 1,
    borderColor: BORDER,
    borderRadius: hs(12),
    padding: hs(16),
    fontSize: ms(14),
    color: TEXT_MAIN,
    lineHeight: ms(22),
    minHeight: vs(120),
    outlineStyle: "none" as any,
  },

  photoRow: { flexDirection: "row", gap: hs(12) },
  uploadBox: {
    width: hs(90),
    height: hs(90),
    borderRadius: hs(12),
    backgroundColor: BG_UPLOAD,
    alignItems: "center",
    justifyContent: "center",
    gap: vs(6),
  },
  cameraIcon: { width: hs(32), height: hs(32) },
  uploadText: { fontSize: ms(12), color: TEXT_SUB },

  photoSelected: {
    width: hs(90),
    height: hs(90),
    borderRadius: hs(12),
    overflow: "hidden",
  },
  photoPreview: { width: hs(90), height: hs(90) },
  photoChangeBadge: {
    position: "absolute",
    bottom: vs(4),
    right: hs(4),
    backgroundColor: "rgba(0,0,0,0.5)",
    borderRadius: hs(4),
    paddingHorizontal: hs(6),
    paddingVertical: vs(2),
  },
  photoChangeBadgeText: { fontSize: ms(10), color: "#fff" },

  footer: {
    paddingHorizontal: hs(20),
    paddingTop: vs(12),
    backgroundColor: "#fff",
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: "#EBEBEB",
  },
  errorText: { fontSize: ms(13), color: ERROR, marginBottom: vs(8), textAlign: "center" },
  submitBtn: {
    backgroundColor: PRIMARY,
    borderRadius: hs(14),
    paddingVertical: vs(16),
    alignItems: "center",
  },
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
    padding: 40,
    maxWidth: 600,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.06,
    shadowRadius: 12,
  },
  submitBtn: {
    backgroundColor: PRIMARY,
    borderRadius: 14,
    paddingVertical: 16,
    alignItems: "center",
    marginTop: 24,
  },
});
