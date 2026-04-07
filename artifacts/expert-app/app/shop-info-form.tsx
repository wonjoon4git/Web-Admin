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
import { hs, vs, ms, useResponsive } from "@/utils/responsive";
import { getApiBaseUrl } from "@/utils/api";
import { DesktopShell } from "@/components/DesktopShell";

const PRIMARY = "#2DB25E";
const TEXT_MAIN = "#111111";
const TEXT_SUB = "#999999";
const BORDER = "#E0E2E6";
const ERROR = "#E53935";

const ICON_SEARCH = require("../assets/images/icon-search.png");

const BASE_URL = getApiBaseUrl();

declare global {
  interface Window {
    daum?: {
      Postcode: new (options: {
        oncomplete: (data: { address: string; addressType: string; jibunAddress: string; roadAddress: string }) => void;
        onclose?: () => void;
        width?: number;
        height?: number;
      }) => { open: () => void };
    };
  }
}

function loadDaumPostcode(): Promise<void> {
  return new Promise((resolve) => {
    if (window.daum?.Postcode) { resolve(); return; }
    const script = document.createElement("script");
    script.src = "https://t1.daumcdn.net/mapjsapi/bundle/postcode/prod/postcode.v2.js";
    script.onload = () => resolve();
    document.head.appendChild(script);
  });
}

export default function ShopInfoFormScreen() {
  const insets = useSafeAreaInsets();
  const { token } = useAuth();
  const { isDesktop } = useResponsive();
  const { shopId } = useLocalSearchParams<{ shopId: string }>();
  const isEdit = !!shopId;

  const [name, setName] = useState("");
  const [baseAddress, setBaseAddress] = useState("");
  const [detailAddress, setDetailAddress] = useState("");
  const [nameFocused, setNameFocused] = useState(false);
  const [detailFocused, setDetailFocused] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [loadingEdit, setLoadingEdit] = useState(isEdit);
  const [errorMsg, setErrorMsg] = useState("");
  const [searchLoading, setSearchLoading] = useState(false);

  const goBack = () => {
    if (router.canGoBack()) router.back();
    else router.replace("/business-info");
  };

  /* 수정 모드: 기존 데이터 로드 */
  useEffect(() => {
    if (!isEdit || !token) return;
    (async () => {
      try {
        const res = await fetch(`${BASE_URL}/expert/business-hours`, {
          headers: { Authorization: `Bearer ${token}` },
        });
        if (res.ok) {
          const data = await res.json() as { shop: { name: string; address: string } | null };
          if (data.shop) {
            setName(data.shop.name);
            // 기존 주소는 baseAddress로 넣어줌 (상세주소 분리 불가)
            setBaseAddress(data.shop.address);
          }
        }
      } finally {
        setLoadingEdit(false);
      }
    })();
  }, [isEdit, token]);

  /* Daum 주소 검색 */
  const openDaumPostcode = async () => {
    if (Platform.OS !== "web") return;
    setSearchLoading(true);
    try {
      await loadDaumPostcode();
      new window.daum!.Postcode({
        oncomplete: (data) => {
          // 도로명 주소 우선, 없으면 지번 주소
          const selected = data.roadAddress || data.jibunAddress || data.address;
          setBaseAddress(selected);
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

  if (isDesktop) {
    return (
      <DesktopShell>
        <View style={dStyles.pageHeader}>
          <Pressable style={dStyles.backBtn} onPress={goBack}>
            <Text style={dStyles.backText}>← 뒤로</Text>
          </Pressable>
          <Text style={dStyles.pageTitle}>가게 위치 설정</Text>
        </View>
        <View style={dStyles.card}>
          <Text style={styles.pageTitle}>가게 정보를 입력해주세요</Text>
          <Text style={styles.label}>가게명</Text>
          <TextInput
            style={[styles.input, nameFocused && styles.inputFocused]}
            placeholder="가게명 입력"
            placeholderTextColor="#BEBFC2"
            value={name}
            onChangeText={setName}
            onFocus={() => setNameFocused(true)}
            onBlur={() => setNameFocused(false)}
            maxLength={50}
          />
          <Text style={[styles.label, { marginTop: 28 }]}>가게 위치</Text>
          <Pressable
            style={[styles.searchRow, !!baseAddress && styles.searchRowFilled]}
            onPress={openDaumPostcode}
            disabled={searchLoading}
          >
            {searchLoading ? (
              <ActivityIndicator size="small" color={TEXT_SUB} style={{ marginRight: 10 }} />
            ) : (
              <Image source={ICON_SEARCH} style={[styles.searchIcon, { tintColor: "#BEBFC2" }]} resizeMode="contain" />
            )}
            <Text style={[styles.searchText, !!baseAddress && styles.searchTextFilled]}>
              {baseAddress || "도로명/건물명/지번으로 검색"}
            </Text>
          </Pressable>
          <TextInput
            style={[styles.input, { marginTop: 10 }, detailFocused && styles.inputFocused]}
            placeholder="상세 주소 입력"
            placeholderTextColor="#BEBFC2"
            value={detailAddress}
            onChangeText={setDetailAddress}
            onFocus={() => setDetailFocused(true)}
            onBlur={() => setDetailFocused(false)}
            maxLength={100}
          />
          {!!errorMsg && <Text style={[styles.errorText, { marginTop: 12 }]}>{errorMsg}</Text>}
          <Pressable
            style={[dStyles.submitBtn, submitting && { opacity: 0.6 }]}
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
      </DesktopShell>
    );
  }

  return (
    <View style={[styles.container, { paddingTop: insets.top }]}>
      {/* HEADER — expert-profile.tsx와 동일한 구조 */}
      <View style={styles.header}>
        <View style={styles.headerSide} />
        <Text style={styles.headerTitle}>가게 위치 설정</Text>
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
        <Text style={styles.pageTitle}>가게 정보를 입력해주세요</Text>

        {/* 가게명 */}
        <Text style={styles.label}>가게명</Text>
        <TextInput
          style={[styles.input, nameFocused && styles.inputFocused]}
          placeholder="가게명 입력"
          placeholderTextColor="#BEBFC2"
          value={name}
          onChangeText={setName}
          onFocus={() => setNameFocused(true)}
          onBlur={() => setNameFocused(false)}
          maxLength={50}
        />

        {/* 가게 위치 */}
        <Text style={[styles.label, { marginTop: 28 }]}>가게 위치</Text>

        {/* 주소 검색 버튼 */}
        <Pressable
          style={[styles.searchRow, !!baseAddress && styles.searchRowFilled]}
          onPress={openDaumPostcode}
          disabled={searchLoading}
        >
          {searchLoading ? (
            <ActivityIndicator size="small" color={TEXT_SUB} style={{ marginRight: 10 }} />
          ) : (
            <Image source={ICON_SEARCH} style={[styles.searchIcon, { tintColor: "#BEBFC2" }]} resizeMode="contain" />
          )}
          <Text style={[styles.searchText, !!baseAddress && styles.searchTextFilled]}>
            {baseAddress || "도로명/건물명/지번으로 검색"}
          </Text>
        </Pressable>

        {/* 상세 주소 */}
        <TextInput
          style={[styles.input, { marginTop: 10 }, detailFocused && styles.inputFocused]}
          placeholder="상세 주소 입력"
          placeholderTextColor="#BEBFC2"
          value={detailAddress}
          onChangeText={setDetailAddress}
          onFocus={() => setDetailFocused(true)}
          onBlur={() => setDetailFocused(false)}
          maxLength={100}
        />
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

  /* 헤더 — expert-profile.tsx와 동일 */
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
  pageTitle: { fontSize: ms(20), fontWeight: "700", color: TEXT_MAIN, marginBottom: vs(28), marginTop: vs(4) },
  label: { fontSize: ms(15), fontWeight: "700", color: TEXT_MAIN, marginBottom: vs(12) },

  /* 가게명 */
  input: {
    borderWidth: 1, borderColor: BORDER, borderRadius: hs(12),
    paddingHorizontal: hs(16), paddingVertical: vs(15),
    fontSize: ms(15), color: TEXT_MAIN, outlineStyle: "none" as any,
  },
  inputFocused: { borderColor: PRIMARY },

  /* 주소 검색 */
  searchRow: {
    flexDirection: "row",
    alignItems: "center",
    borderWidth: 1,
    borderColor: BORDER,
    borderRadius: hs(12),
    paddingHorizontal: hs(14),
    paddingVertical: vs(15),
    gap: hs(10),
  },
  searchRowFilled: { borderColor: PRIMARY },
  searchIcon: { width: hs(18), height: hs(18) },
  searchText: { flex: 1, fontSize: ms(15), color: "#BEBFC2" },
  searchTextFilled: { color: TEXT_MAIN },

  /* FOOTER */
  footer: {
    paddingHorizontal: hs(20), paddingTop: vs(12), backgroundColor: "#fff",
    borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: "#EBEBEB",
  },
  errorText: { fontSize: ms(13), color: ERROR, marginBottom: vs(8), textAlign: "center" },
  submitBtn: { backgroundColor: PRIMARY, borderRadius: hs(14), paddingVertical: vs(16), alignItems: "center" },
  submitText: { fontSize: ms(16), fontWeight: "700", color: "#fff" },
});

const dStyles = StyleSheet.create({
  pageHeader: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    marginBottom: 28,
  },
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
    marginTop: 28,
  },
});
