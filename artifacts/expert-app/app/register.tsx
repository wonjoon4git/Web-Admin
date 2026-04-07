import React, { useState, useEffect, useCallback } from "react";
import {
  View,
  Text,
  TextInput,
  StyleSheet,
  Pressable,
  KeyboardAvoidingView,
  Platform,
  ActivityIndicator,
  Modal,
  FlatList,
  ScrollView,
  Linking,
} from "react-native";
import { router } from "expo-router";
import { Feather } from "@expo/vector-icons";
import { PngIcon } from "@/components/PngIcon";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useAuth } from "@/contexts/AuthContext";
import Colors from "@/constants/colors";
import { hs, vs, ms, useResponsive } from "@/utils/responsive";
import { getPublicApiBaseUrl } from "@/utils/api";

const C = Colors.light;
const BASE_URL = getPublicApiBaseUrl();

interface Shop {
  id: number;
  name: string;
  address: string | null;
}

const STEPS = [
  { icon: "edit-3" as const, label: "정보 입력", desc: "이름·이메일·전화번호·비밀번호를 입력하세요" },
  { icon: "briefcase" as const, label: "소속 업장 선택", desc: "소속된 업장을 선택하거나 개인으로 가입하세요" },
  { icon: "check-circle" as const, label: "승인 후 이용", desc: "관리자 승인 완료 후 모든 기능을 이용할 수 있습니다" },
];

export default function RegisterScreen() {
  const insets = useSafeAreaInsets();
  const { register } = useAuth();
  const { isDesktop } = useResponsive();
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showPw, setShowPw] = useState(false);
  const [showPw2, setShowPw2] = useState(false);
  const [loading, setLoading] = useState(false);
  const [fieldError, setFieldError] = useState<string | null>(null);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [registerDone, setRegisterDone] = useState(false);

  const [selectedShop, setSelectedShop] = useState<Shop | null>(null);
  const [shopModalVisible, setShopModalVisible] = useState(false);
  const [shops, setShops] = useState<Shop[]>([]);
  const [shopSearch, setShopSearch] = useState("");
  const [shopsLoading, setShopsLoading] = useState(false);

  const fetchShops = useCallback(async (q: string) => {
    setShopsLoading(true);
    try {
      const url = `${BASE_URL}/shops${q.trim() ? `?search=${encodeURIComponent(q.trim())}` : ""}`;
      const res = await fetch(url);
      if (res.ok) {
        const data = await res.json() as Shop[];
        setShops(data);
      }
    } catch {
      // ignore
    } finally {
      setShopsLoading(false);
    }
  }, []);

  useEffect(() => {
    if (shopModalVisible) {
      fetchShops(shopSearch);
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [shopModalVisible]);

  useEffect(() => {
    if (!shopModalVisible) return;
    const timer = setTimeout(() => fetchShops(shopSearch), 300);
    return () => clearTimeout(timer);
  }, [shopSearch, shopModalVisible, fetchShops]);

  const handleRegister = async () => {
    setFieldError(null);
    setSubmitError(null);
    if (!name.trim() || !email.trim() || !phone.trim() || !password.trim()) {
      setFieldError("모든 항목을 입력해주세요.");
      return;
    }
    if (password !== confirmPassword) {
      setFieldError("비밀번호가 일치하지 않습니다.");
      return;
    }
    setLoading(true);
    try {
      await register(name.trim(), email.trim(), phone.trim(), password, selectedShop?.id);
      setRegisterDone(true);
      setTimeout(() => router.replace("/login"), 3000);
    } catch (e: unknown) {
      setSubmitError(e instanceof Error ? e.message : "회원가입에 실패했습니다. 다시 시도해주세요.");
    } finally {
      setLoading(false);
    }
  };

  /* ── Shop modal content (shared) ── */
  const shopModalContent = (
    <>
      <View style={modal.header}>
        <Text style={modal.title}>소속 업장 선택</Text>
        <Pressable onPress={() => setShopModalVisible(false)} style={modal.closeBtn}>
          <Feather name="x" size={20} color={C.text} />
        </Pressable>
      </View>

      <View style={modal.searchRow}>
        <Feather name="search" size={15} color={C.textTertiary} style={modal.searchIcon} />
        <TextInput
          style={modal.searchInput}
          placeholder="업장명 또는 주소 검색"
          placeholderTextColor={C.textTertiary}
          value={shopSearch}
          onChangeText={setShopSearch}
          autoFocus
          returnKeyType="search"
        />
      </View>

      {shopsLoading ? (
        <View style={modal.center}>
          <ActivityIndicator color={C.primary} />
        </View>
      ) : shops.length === 0 ? (
        <View style={modal.center}>
          <Text style={modal.emptyText}>
            {shopSearch.trim() ? "검색 결과가 없습니다" : "등록된 업장이 없습니다"}
          </Text>
        </View>
      ) : (
        <FlatList
          data={shops}
          keyExtractor={(item) => String(item.id)}
          contentContainerStyle={modal.shopList}
          keyboardShouldPersistTaps="handled"
          renderItem={({ item }) => (
            <Pressable
              style={[
                modal.shopItem,
                selectedShop?.id === item.id && modal.shopItemSelected,
              ]}
              onPress={() => {
                setSelectedShop(item);
                setShopModalVisible(false);
              }}
            >
              <View style={modal.shopItemInner}>
                <Text style={modal.shopItemName} numberOfLines={1}>{item.name}</Text>
                {item.address ? (
                  <Text style={modal.shopItemAddr} numberOfLines={1}>{item.address}</Text>
                ) : null}
              </View>
              {selectedShop?.id === item.id && (
                <Feather name="check" size={18} color={C.primary} />
              )}
            </Pressable>
          )}
        />
      )}

      <View style={modal.footer}>
        <Pressable
          style={modal.skipBtn}
          onPress={() => { setSelectedShop(null); setShopModalVisible(false); }}
        >
          <Text style={modal.skipText}>소속 없이 가입</Text>
        </Pressable>
      </View>
    </>
  );

  /* ── Desktop: centered overlay dialog ── */
  const desktopShopDialog = shopModalVisible ? (
    <View style={modal.overlay}>
      <Pressable style={modal.backdrop} onPress={() => setShopModalVisible(false)} />
      <View style={modal.dialog}>
        {shopModalContent}
      </View>
    </View>
  ) : null;

  /* ── Mobile: native modal ── */
  const mobileShopModal = (
    <Modal
      visible={shopModalVisible}
      animationType="slide"
      presentationStyle="pageSheet"
      onRequestClose={() => setShopModalVisible(false)}
    >
      <View style={[styles.modalContainer, { paddingTop: insets.top || 20 }]}>
        {shopModalContent}
        <View style={{ height: insets.bottom || 16 }} />
      </View>
    </Modal>
  );

  /* ── Form fields (shared) ── */
  const formFields = (
    <View style={styles.form}>
      {/* Name */}
      <View style={styles.inputWrapper}>
        <Feather name="user" size={15} color={C.textTertiary} style={styles.inputIcon} />
        <TextInput
          style={styles.input}
          placeholder="이름"
          placeholderTextColor={C.textTertiary}
          value={name}
          onChangeText={setName}
          textContentType="name"
        />
      </View>

      {/* Email */}
      <View style={styles.inputWrapper}>
        <Feather name="mail" size={15} color={C.textTertiary} style={styles.inputIcon} />
        <TextInput
          style={styles.input}
          placeholder="이메일"
          placeholderTextColor={C.textTertiary}
          value={email}
          onChangeText={setEmail}
          autoCapitalize="none"
          keyboardType="email-address"
          textContentType="emailAddress"
        />
      </View>

      {/* Phone */}
      <View style={styles.inputWrapper}>
        <Feather name="phone" size={15} color={C.textTertiary} style={styles.inputIcon} />
        <TextInput
          style={styles.input}
          placeholder="전화번호"
          placeholderTextColor={C.textTertiary}
          value={phone}
          onChangeText={setPhone}
          keyboardType="phone-pad"
          textContentType="telephoneNumber"
        />
      </View>

      {/* Password */}
      <View style={styles.inputWrapper}>
        <Feather name="lock" size={15} color={C.textTertiary} style={styles.inputIcon} />
        <TextInput
          style={[styles.input, { paddingRight: 40 }]}
          placeholder="비밀번호"
          placeholderTextColor={C.textTertiary}
          value={password}
          onChangeText={setPassword}
          secureTextEntry={!showPw}
          textContentType="newPassword"
        />
        <Pressable style={styles.eyeBtn} onPress={() => setShowPw(!showPw)}>
          <Feather name={showPw ? "eye-off" : "eye"} size={15} color={C.textTertiary} />
        </Pressable>
      </View>

      {/* Confirm Password */}
      <View style={styles.inputWrapper}>
        <Feather name="lock" size={15} color={C.textTertiary} style={styles.inputIcon} />
        <TextInput
          style={[styles.input, { paddingRight: 40 }]}
          placeholder="비밀번호 확인"
          placeholderTextColor={C.textTertiary}
          value={confirmPassword}
          onChangeText={setConfirmPassword}
          secureTextEntry={!showPw2}
          textContentType="newPassword"
        />
        <Pressable style={styles.eyeBtn} onPress={() => setShowPw2(!showPw2)}>
          <Feather name={showPw2 ? "eye-off" : "eye"} size={15} color={C.textTertiary} />
        </Pressable>
      </View>

      {/* Shop picker */}
      <View style={styles.sectionHeader}>
        <Text style={styles.sectionLabel}>소속 상호</Text>
        <Text style={styles.sectionOptional}>(선택)</Text>
      </View>
      <Pressable
        style={[styles.inputWrapper, styles.shopPickerBtn]}
        onPress={() => setShopModalVisible(true)}
      >
        <Feather name="briefcase" size={15} color={C.textTertiary} style={styles.inputIcon} />
        <Text
          style={[styles.input, styles.shopPickerText, !selectedShop && { color: C.textTertiary }]}
          numberOfLines={1}
        >
          {selectedShop ? selectedShop.name : "소속 업장 선택"}
        </Text>
        <Feather name="chevron-right" size={16} color={C.textTertiary} />
      </Pressable>
      {selectedShop?.address ? (
        <Text style={styles.shopAddress} numberOfLines={1}>{selectedShop.address}</Text>
      ) : null}

      {fieldError ? (
        <View style={styles.inlineError}>
          <Feather name="alert-circle" size={14} color="#B91C1C" />
          <Text style={styles.inlineErrorText}>{fieldError}</Text>
        </View>
      ) : null}

      <Pressable
        style={[styles.submitBtn, loading && { opacity: 0.7 }]}
        onPress={handleRegister}
        disabled={loading}
      >
        {loading ? <ActivityIndicator color="#fff" /> : <Text style={styles.submitText}>회원가입</Text>}
      </Pressable>

      {submitError ? (
        <View style={styles.inlineError}>
          <Feather name="alert-circle" size={14} color="#B91C1C" />
          <Text style={styles.inlineErrorText}>{submitError}</Text>
        </View>
      ) : null}
    </View>
  );

  /* ── Listing notice banner (shared) ── */
  const listingNoticeBanner = (
    <Pressable
      style={notice.banner}
      onPress={() => Linking.openURL("https://suseonzip.com")}
    >
      <View style={notice.iconWrap}>
        <Feather name="info" size={16} color="#92400E" />
      </View>
      <View style={notice.body}>
        <Text style={notice.title}>입점 신청은 하셨나요?</Text>
        <Text style={notice.desc}>
          아직 신청 전이라면{" "}
          <Text style={notice.link}>suseonzip.com</Text>
          {" "}에서 먼저 입점 신청을 해주세요.
        </Text>
      </View>
      <Feather name="chevron-right" size={14} color="#92400E" />
    </Pressable>
  );

  /* ── Success screen (shared) ── */
  const successScreen = (
    <View style={success.container}>
      <View style={success.iconWrap}>
        <Feather name="check-circle" size={40} color="#13A664" />
      </View>
      <Text style={success.title}>회원가입이 완료되었습니다!</Text>
      <Text style={success.desc}>
        관리자 승인 후 로그인하실 수 있습니다.{"\n"}잠시 후 로그인 화면으로 이동합니다.
      </Text>
      <Pressable style={success.btn} onPress={() => router.replace("/login")}>
        <Text style={success.btnText}>로그인 화면으로 이동</Text>
      </Pressable>
    </View>
  );

  /* ── Desktop layout ── */
  if (isDesktop) {
    return (
      <View style={desk.root}>
        {/* Left brand panel */}
        <View style={desk.brandPanel}>
          <View style={desk.blob1} />
          <View style={desk.blob2} />
          <View style={desk.brandInner}>
            <View style={desk.logoRow}>
              <View style={desk.logoMark}>
                <Feather name="scissors" size={20} color="#0D8F55" />
              </View>
              <Text style={desk.brandText}>수선집</Text>
            </View>
            <Text style={desk.tagline}>전문가로 등록하고{"\n"}스마트하게 관리하세요</Text>
            <Text style={desk.taglineSub}>예약, 수선, 정산까지 한 곳에서 관리할 수 있습니다.</Text>
            <View style={desk.stepList}>
              {STEPS.map((s, i) => (
                <View key={s.label} style={desk.stepItem}>
                  <View style={desk.stepNum}>
                    <Text style={desk.stepNumText}>{i + 1}</Text>
                  </View>
                  <View style={desk.stepText}>
                    <Text style={desk.stepLabel}>{s.label}</Text>
                    <Text style={desk.stepDesc}>{s.desc}</Text>
                  </View>
                </View>
              ))}
            </View>
          </View>
        </View>

        {/* Right form panel */}
        <View style={desk.formPanel}>
          <ScrollView
            showsVerticalScrollIndicator={false}
            contentContainerStyle={desk.formScroll}
            keyboardShouldPersistTaps="handled"
          >
            <View style={desk.formCard}>
              {registerDone ? successScreen : (
              <>
              <View style={desk.cardHeader}>
                <View style={desk.cardBadge}>
                  <Feather name="user-check" size={12} color="#13A664" />
                  <Text style={desk.cardBadgeText}>전문가 가입</Text>
                </View>
                <Text style={desk.formTitle}>회원가입</Text>
                <Text style={desk.formSubtitle}>수선집에 오신 것을 환영합니다</Text>
              </View>

              {listingNoticeBanner}

              {formFields}

              <Pressable onPress={() => router.replace("/login")} style={desk.switchBtn}>
                <Text style={styles.switchText}>
                  이미 계정이 있으신가요?{" "}
                  <Text style={{ color: C.primary, fontWeight: "600" }}>로그인</Text>
                </Text>
              </Pressable>
              </>
              )}
            </View>
          </ScrollView>
        </View>

        {desktopShopDialog}
      </View>
    );
  }

  /* ── Mobile layout ── */
  return (
    <KeyboardAvoidingView
      style={[styles.container, { paddingTop: insets.top }]}
      behavior={Platform.OS === "ios" ? "padding" : undefined}
    >
      <View style={styles.topBar}>
        <Pressable
          onPress={() => (router.canGoBack() ? router.back() : router.replace("/login"))}
          style={styles.backBtn}
        >
          <PngIcon name="x" size={24} color={C.text} />
        </Pressable>
      </View>

      <ScrollView
        style={styles.scroll}
        contentContainerStyle={styles.content}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
      >
        {registerDone ? successScreen : (
          <>
            <Text style={styles.title}>회원가입</Text>
            <Text style={styles.subtitle}>수선집에 오신 것을 환영합니다</Text>
            {listingNoticeBanner}
            {formFields}
            <Pressable onPress={() => router.replace("/login")} style={styles.switchBtn}>
              <Text style={styles.switchText}>
                이미 계정이 있으신가요?{" "}
                <Text style={{ color: C.primary, fontWeight: "600" }}>로그인</Text>
              </Text>
            </Pressable>
          </>
        )}
      </ScrollView>

      {mobileShopModal}
    </KeyboardAvoidingView>
  );
}

/* ─────────────────────── Styles ─────────────────────── */

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: C.surface },
  topBar: { flexDirection: "row", paddingHorizontal: hs(16), paddingVertical: vs(8) },
  backBtn: { padding: hs(4) },
  scroll: { flex: 1 },
  content: { paddingHorizontal: hs(24), paddingTop: vs(20), paddingBottom: vs(40) },
  title: { fontSize: ms(28), fontWeight: "700", color: C.text, marginBottom: vs(8) },
  subtitle: { fontSize: ms(15), color: C.textSecondary, marginBottom: vs(16) },
  form: { gap: vs(10) },

  inputWrapper: {
    flexDirection: "row",
    alignItems: "center",
    height: vs(50),
    borderWidth: 1,
    borderColor: C.border,
    borderRadius: hs(12),
    backgroundColor: "#FAFAFA",
    paddingHorizontal: hs(14),
  },
  inputIcon: { marginRight: hs(10) },
  input: {
    flex: 1,
    fontSize: ms(14),
    color: C.text,
  },
  eyeBtn: {
    position: "absolute",
    right: hs(14),
    padding: hs(4),
  },

  sectionHeader: {
    flexDirection: "row",
    alignItems: "center",
    gap: hs(4),
    marginTop: vs(6),
    marginBottom: vs(-2),
    paddingHorizontal: hs(2),
  },
  sectionLabel: { fontSize: ms(13), fontWeight: "600", color: C.textSecondary },
  sectionOptional: { fontSize: ms(12), color: C.textTertiary },

  shopPickerBtn: {},
  shopPickerText: { height: "auto" as any, paddingHorizontal: 0 },

  shopAddress: {
    fontSize: ms(12),
    color: C.textTertiary,
    marginTop: vs(-4),
    paddingHorizontal: hs(4),
  },

  submitBtn: {
    backgroundColor: C.primary,
    height: vs(50),
    borderRadius: hs(12),
    alignItems: "center",
    justifyContent: "center",
    marginTop: vs(6),
  },
  submitText: { color: "#fff", fontSize: ms(15), fontWeight: "700" },
  switchBtn: { marginTop: vs(24), alignItems: "center" },
  switchText: { fontSize: ms(14), color: C.textSecondary },

  inlineError: {
    flexDirection: "row",
    alignItems: "center",
    gap: hs(6),
    backgroundColor: "#FEF2F2",
    borderRadius: hs(8),
    paddingHorizontal: hs(12),
    paddingVertical: vs(8),
  },
  inlineErrorText: { flex: 1, fontSize: ms(13), color: "#B91C1C" },

  /* mobile modal wrapper */
  modalContainer: { flex: 1, backgroundColor: C.surface },
});

/* ── Shared modal styles (header / search / list / footer) ── */
const modal = StyleSheet.create({
  /* Desktop overlay */
  overlay: {
    ...(Platform.OS === "web"
      ? ({ position: "fixed" as any, top: 0, left: 0, right: 0, bottom: 0, zIndex: 1000 })
      : { position: "absolute", top: 0, left: 0, right: 0, bottom: 0, zIndex: 1000 }),
    alignItems: "center",
    justifyContent: "center",
  },
  backdrop: {
    position: "absolute",
    top: 0, left: 0, right: 0, bottom: 0,
    backgroundColor: "rgba(0,0,0,0.4)",
  },
  dialog: {
    backgroundColor: "#fff",
    borderRadius: 20,
    width: "100%",
    maxWidth: 480,
    maxHeight: 560,
    overflow: "hidden",
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 12 },
    shadowOpacity: 0.15,
    shadowRadius: 32,
    zIndex: 1,
  },

  /* Header */
  header: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 20,
    paddingVertical: 16,
    borderBottomWidth: 1,
    borderBottomColor: "#F0F0F0",
  },
  title: { fontSize: 16, fontWeight: "700", color: "#111" },
  closeBtn: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: "#F5F5F5",
    alignItems: "center",
    justifyContent: "center",
  },

  /* Search */
  searchRow: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: "#F0F0F0",
    gap: 8,
  },
  searchIcon: {},
  searchInput: {
    flex: 1,
    height: 40,
    borderWidth: 1,
    borderColor: "#E5E7EB",
    borderRadius: 10,
    paddingHorizontal: 12,
    fontSize: 14,
    color: "#111",
    backgroundColor: "#FAFAFA",
  },

  /* List */
  center: { flex: 1, alignItems: "center", justifyContent: "center", minHeight: 100 },
  emptyText: { fontSize: 14, color: "#9CA3AF" },
  shopList: { paddingVertical: 4 },
  shopItem: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 20,
    paddingVertical: 14,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: "#F3F4F6",
  },
  shopItemSelected: { backgroundColor: "#F0FDF4" },
  shopItemInner: { flex: 1 },
  shopItemName: { fontSize: 15, fontWeight: "600", color: "#111", marginBottom: 2 },
  shopItemAddr: { fontSize: 12, color: "#6B7280" },

  /* Footer */
  footer: {
    borderTopWidth: 1,
    borderTopColor: "#F0F0F0",
    paddingHorizontal: 16,
    paddingVertical: 14,
  },
  skipBtn: {
    height: 44,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: "#E5E7EB",
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "#FAFAFA",
  },
  skipText: { fontSize: 14, color: "#6B7280", fontWeight: "500" },
});

/* ── Desktop styles ── */
const desk = StyleSheet.create({
  root: {
    flex: 1,
    flexDirection: "row" as any,
    backgroundColor: "#F0F2F5",
    ...(Platform.OS === "web" ? ({ position: "fixed" as any, top: 0, left: 0, right: 0, bottom: 0 }) : {}),
  },

  brandPanel: {
    flex: 1,
    backgroundColor: "#0D8F55",
    alignItems: "center",
    justifyContent: "center",
    padding: 56,
    overflow: "hidden",
  },
  blob1: {
    position: "absolute",
    width: 380,
    height: 380,
    borderRadius: 190,
    backgroundColor: "rgba(255,255,255,0.06)",
    top: -80,
    right: -80,
  },
  blob2: {
    position: "absolute",
    width: 260,
    height: 260,
    borderRadius: 130,
    backgroundColor: "rgba(255,255,255,0.05)",
    bottom: -60,
    left: -40,
  },
  brandInner: { maxWidth: 380, width: "100%", zIndex: 1 },

  logoRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    marginBottom: 40,
  },
  logoMark: {
    width: 44,
    height: 44,
    borderRadius: 12,
    backgroundColor: "rgba(255,255,255,0.95)",
    alignItems: "center",
    justifyContent: "center",
  },
  brandText: {
    fontFamily: "YeongdoOTF-Bold",
    fontSize: 28,
    color: "#fff",
    letterSpacing: -0.5,
  },

  tagline: {
    fontSize: 28,
    fontWeight: "800",
    color: "#fff",
    lineHeight: 40,
    letterSpacing: -0.7,
    marginBottom: 14,
  },
  taglineSub: {
    fontSize: 14,
    color: "rgba(255,255,255,0.72)",
    lineHeight: 22,
    marginBottom: 44,
  },

  stepList: { gap: 18 },
  stepItem: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 14,
  },
  stepNum: {
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: "rgba(255,255,255,0.18)",
    alignItems: "center",
    justifyContent: "center",
    flexShrink: 0,
    marginTop: 2,
  },
  stepNumText: { fontSize: 13, fontWeight: "700", color: "#fff" },
  stepText: { flex: 1 },
  stepLabel: { fontSize: 14, fontWeight: "700", color: "#fff", marginBottom: 2 },
  stepDesc: { fontSize: 13, color: "rgba(255,255,255,0.68)", lineHeight: 19 },

  formPanel: {
    flex: 1,
    backgroundColor: "#F0F2F5",
    alignItems: "center",
    justifyContent: "center",
  },
  formScroll: {
    flexGrow: 1,
    alignItems: "center",
    justifyContent: "center",
    paddingVertical: 48,
    paddingHorizontal: 32,
    width: "100%",
  },
  formCard: {
    backgroundColor: "#fff",
    borderRadius: 24,
    borderWidth: 1,
    borderColor: "#E4E7EC",
    padding: 44,
    width: "100%",
    maxWidth: 440,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.06,
    shadowRadius: 24,
  },
  cardHeader: { marginBottom: 28 },
  cardBadge: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
    alignSelf: "flex-start",
    backgroundColor: "#ECFDF5",
    borderRadius: 20,
    paddingHorizontal: 10,
    paddingVertical: 5,
    marginBottom: 16,
  },
  cardBadgeText: { fontSize: 12, fontWeight: "600", color: "#13A664" },
  formTitle: {
    fontSize: 28,
    fontWeight: "800",
    color: "#111827",
    letterSpacing: -0.5,
    marginBottom: 6,
  },
  formSubtitle: { fontSize: 14, color: "#6B7280", lineHeight: 21 },
  switchBtn: { marginTop: 24, alignItems: "center" },
});

/* ── Notice banner ── */
const notice = StyleSheet.create({
  banner: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    backgroundColor: "#FFFBEB",
    borderWidth: 1,
    borderColor: "#FDE68A",
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: 12,
    marginBottom: 16,
  },
  iconWrap: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: "#FEF3C7",
    alignItems: "center",
    justifyContent: "center",
    flexShrink: 0,
  },
  body: { flex: 1 },
  title: {
    fontSize: 13,
    fontWeight: "700",
    color: "#92400E",
    marginBottom: 2,
  },
  desc: {
    fontSize: 12,
    color: "#78350F",
    lineHeight: 17,
  },
  link: {
    fontWeight: "700",
    textDecorationLine: "underline",
    color: "#92400E",
  },
});

const success = StyleSheet.create({
  container: {
    alignItems: "center",
    paddingVertical: 40,
    paddingHorizontal: 20,
    gap: 16,
  },
  iconWrap: {
    width: 80,
    height: 80,
    borderRadius: 40,
    backgroundColor: "#DCFCE7",
    alignItems: "center",
    justifyContent: "center",
  },
  title: {
    fontSize: 20,
    fontWeight: "700",
    color: "#111827",
    textAlign: "center",
  },
  desc: {
    fontSize: 14,
    color: "#6B7280",
    textAlign: "center",
    lineHeight: 22,
  },
  btn: {
    marginTop: 8,
    backgroundColor: "#13A664",
    borderRadius: 12,
    paddingHorizontal: 28,
    paddingVertical: 14,
  },
  btnText: {
    color: "#fff",
    fontSize: 15,
    fontWeight: "700",
  },
});
