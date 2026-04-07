import React, { useState, useEffect, useCallback } from "react";
import {
  View,
  Text,
  TextInput,
  StyleSheet,
  Pressable,
  KeyboardAvoidingView,
  Platform,
  Alert,
  ActivityIndicator,
  Modal,
  FlatList,
  ScrollView,
} from "react-native";
import { router } from "expo-router";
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

export default function RegisterScreen() {
  const insets = useSafeAreaInsets();
  const { register } = useAuth();
  const { isDesktop } = useResponsive();
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [loading, setLoading] = useState(false);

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
    if (!name.trim() || !email.trim() || !phone.trim() || !password.trim()) {
      Alert.alert("알림", "모든 항목을 입력해주세요.");
      return;
    }
    if (password !== confirmPassword) {
      Alert.alert("알림", "비밀번호가 일치하지 않습니다.");
      return;
    }
    setLoading(true);
    try {
      await register(name.trim(), email.trim(), phone.trim(), password, selectedShop?.id);
      Alert.alert(
        "회원가입 완료",
        "회원가입이 완료되었습니다.\n관리자 승인 후 로그인하실 수 있습니다.",
        [{ text: "확인", onPress: () => router.replace("/login") }],
      );
    } catch (e: unknown) {
      Alert.alert("회원가입 실패", e instanceof Error ? e.message : "다시 시도해주세요.");
    } finally {
      setLoading(false);
    }
  };

  const shopModal = (
    <Modal
      visible={shopModalVisible}
      animationType="slide"
      presentationStyle="pageSheet"
      onRequestClose={() => setShopModalVisible(false)}
    >
      <View style={[styles.modalContainer, { paddingTop: insets.top || 20 }]}>
        <View style={styles.modalHeader}>
          <Text style={styles.modalTitle}>업장 선택</Text>
          <Pressable
            onPress={() => setShopModalVisible(false)}
            style={styles.modalCloseBtn}
          >
            <PngIcon name="x" size={22} color={C.text} />
          </Pressable>
        </View>

        <View style={styles.searchRow}>
          <TextInput
            style={styles.searchInput}
            placeholder="업장명 또는 주소 검색"
            placeholderTextColor={C.textTertiary}
            value={shopSearch}
            onChangeText={setShopSearch}
            autoFocus
            returnKeyType="search"
          />
        </View>

        {shopsLoading ? (
          <View style={styles.modalCenter}>
            <ActivityIndicator color={C.primary} />
          </View>
        ) : shops.length === 0 ? (
          <View style={styles.modalCenter}>
            <Text style={styles.emptyText}>
              {shopSearch.trim() ? "검색 결과가 없습니다" : "등록된 업장이 없습니다"}
            </Text>
          </View>
        ) : (
          <FlatList
            data={shops}
            keyExtractor={(item) => String(item.id)}
            contentContainerStyle={styles.shopList}
            keyboardShouldPersistTaps="handled"
            renderItem={({ item }) => (
              <Pressable
                style={[
                  styles.shopItem,
                  selectedShop?.id === item.id && styles.shopItemSelected,
                ]}
                onPress={() => {
                  setSelectedShop(item);
                  setShopModalVisible(false);
                }}
              >
                <View style={styles.shopItemInner}>
                  <Text style={styles.shopItemName} numberOfLines={1}>
                    {item.name}
                  </Text>
                  {item.address ? (
                    <Text style={styles.shopItemAddr} numberOfLines={1}>
                      {item.address}
                    </Text>
                  ) : null}
                </View>
                {selectedShop?.id === item.id && (
                  <Text style={styles.checkMark}>✓</Text>
                )}
              </Pressable>
            )}
          />
        )}

        <View style={[styles.modalFooter, { paddingBottom: insets.bottom || 16 }]}>
          <Pressable
            style={styles.skipBtn}
            onPress={() => {
              setSelectedShop(null);
              setShopModalVisible(false);
            }}
          >
            <Text style={styles.skipText}>소속 없이 가입</Text>
          </Pressable>
        </View>
      </View>
    </Modal>
  );

  const formFields = (
    <View style={styles.form}>
      <TextInput
        style={styles.input}
        placeholder="이름"
        placeholderTextColor={C.textTertiary}
        value={name}
        onChangeText={setName}
        textContentType="name"
      />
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
      <TextInput
        style={styles.input}
        placeholder="전화번호"
        placeholderTextColor={C.textTertiary}
        value={phone}
        onChangeText={setPhone}
        keyboardType="phone-pad"
        textContentType="telephoneNumber"
      />
      <TextInput
        style={styles.input}
        placeholder="비밀번호"
        placeholderTextColor={C.textTertiary}
        value={password}
        onChangeText={setPassword}
        secureTextEntry
        textContentType="newPassword"
      />
      <TextInput
        style={styles.input}
        placeholder="비밀번호 확인"
        placeholderTextColor={C.textTertiary}
        value={confirmPassword}
        onChangeText={setConfirmPassword}
        secureTextEntry
        textContentType="newPassword"
      />

      <View style={styles.sectionHeader}>
        <Text style={styles.sectionLabel}>소속 상호</Text>
        <Text style={styles.sectionOptional}>(선택)</Text>
      </View>
      <Pressable
        style={[styles.input, styles.shopPickerBtn]}
        onPress={() => setShopModalVisible(true)}
      >
        <Text
          style={[
            styles.shopPickerText,
            !selectedShop && { color: C.textTertiary },
          ]}
          numberOfLines={1}
        >
          {selectedShop ? selectedShop.name : "소속 업장 선택"}
        </Text>
        <PngIcon name="chevron-right" size={18} color={C.textTertiary} />
      </Pressable>
      {selectedShop?.address ? (
        <Text style={styles.shopAddress} numberOfLines={1}>
          {selectedShop.address}
        </Text>
      ) : null}

      <Pressable
        style={[styles.submitBtn, loading && { opacity: 0.7 }]}
        onPress={handleRegister}
        disabled={loading}
      >
        {loading ? (
          <ActivityIndicator color="#fff" />
        ) : (
          <Text style={styles.submitText}>회원가입</Text>
        )}
      </Pressable>
    </View>
  );

  if (isDesktop) {
    return (
      <View style={desk.root}>
        <View style={desk.brandPanel}>
          <View style={desk.brandInner}>
            <Text style={desk.tagline}>고쳐쓰는 생활의 기준</Text>
            <Text style={desk.brandDesc}>
              수선집 전문가로 등록하고{"\n"}업무를 스마트하게 관리해보세요
            </Text>
          </View>
        </View>

        <View style={desk.formPanel}>
          <ScrollView
            showsVerticalScrollIndicator={false}
            contentContainerStyle={desk.formScroll}
            keyboardShouldPersistTaps="handled"
          >
            <View style={desk.formCard}>
              <Text style={desk.formTitle}>회원가입</Text>
              <Text style={desk.formSubtitle}>수선집에 오신 것을 환영합니다</Text>
              {formFields}
              <Pressable
                onPress={() => router.replace("/login")}
                style={desk.switchBtn}
              >
                <Text style={styles.switchText}>
                  이미 계정이 있으신가요?{" "}
                  <Text style={{ color: C.primary, fontWeight: "600" }}>로그인</Text>
                </Text>
              </Pressable>
            </View>
          </ScrollView>
        </View>
        {shopModal}
      </View>
    );
  }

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
        <Text style={styles.title}>회원가입</Text>
        <Text style={styles.subtitle}>수선집에 오신 것을 환영합니다</Text>

        {formFields}

        <Pressable
          onPress={() => router.replace("/login")}
          style={styles.switchBtn}
        >
          <Text style={styles.switchText}>
            이미 계정이 있으신가요?{" "}
            <Text style={{ color: C.primary, fontWeight: "600" }}>로그인</Text>
          </Text>
        </Pressable>
      </ScrollView>

      {shopModal}
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: C.surface },
  topBar: { flexDirection: "row", paddingHorizontal: hs(16), paddingVertical: vs(8) },
  backBtn: { padding: hs(4) },
  scroll: { flex: 1 },
  content: {
    paddingHorizontal: hs(24),
    paddingTop: vs(20),
    paddingBottom: vs(40),
  },
  title: { fontSize: ms(28), fontWeight: "700", color: C.text, marginBottom: vs(8) },
  subtitle: { fontSize: ms(15), color: C.textSecondary, marginBottom: vs(32) },
  form: { gap: vs(12) },
  input: {
    height: vs(50),
    borderWidth: 1,
    borderColor: C.border,
    borderRadius: hs(10),
    paddingHorizontal: hs(16),
    fontSize: ms(15),
    color: C.text,
    backgroundColor: C.background,
  },
  sectionHeader: {
    flexDirection: "row",
    alignItems: "center",
    gap: hs(4),
    marginTop: vs(4),
    marginBottom: vs(-4),
  },
  sectionLabel: {
    fontSize: ms(13),
    fontWeight: "600",
    color: C.textSecondary,
  },
  sectionOptional: {
    fontSize: ms(12),
    color: C.textTertiary,
  },
  shopPickerBtn: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  shopPickerText: {
    flex: 1,
    fontSize: ms(15),
    color: C.text,
  },
  shopAddress: {
    fontSize: ms(12),
    color: C.textTertiary,
    marginTop: vs(-6),
    paddingHorizontal: hs(4),
  },
  submitBtn: {
    backgroundColor: C.primary,
    height: vs(50),
    borderRadius: hs(10),
    alignItems: "center",
    justifyContent: "center",
    marginTop: vs(4),
  },
  submitText: { color: "#fff", fontSize: ms(16), fontWeight: "600" },
  switchBtn: { marginTop: vs(24), alignItems: "center" },
  switchText: { fontSize: ms(14), color: C.textSecondary },

  modalContainer: {
    flex: 1,
    backgroundColor: C.surface,
  },
  modalHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: hs(20),
    paddingVertical: vs(14),
    borderBottomWidth: 1,
    borderBottomColor: C.border,
  },
  modalTitle: {
    fontSize: ms(17),
    fontWeight: "700",
    color: C.text,
  },
  modalCloseBtn: { padding: hs(4) },
  searchRow: {
    paddingHorizontal: hs(16),
    paddingVertical: vs(12),
    borderBottomWidth: 1,
    borderBottomColor: C.border,
  },
  searchInput: {
    height: vs(44),
    borderWidth: 1,
    borderColor: C.border,
    borderRadius: hs(10),
    paddingHorizontal: hs(14),
    fontSize: ms(14),
    color: C.text,
    backgroundColor: C.background,
  },
  modalCenter: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
  },
  emptyText: { fontSize: ms(14), color: C.textTertiary },
  shopList: { paddingVertical: vs(8) },
  shopItem: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: hs(20),
    paddingVertical: vs(14),
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: C.border,
  },
  shopItemSelected: {
    backgroundColor: C.primaryLight ?? "#F0F7FF",
  },
  shopItemInner: { flex: 1 },
  shopItemName: {
    fontSize: ms(15),
    fontWeight: "600",
    color: C.text,
    marginBottom: vs(2),
  },
  shopItemAddr: {
    fontSize: ms(12),
    color: C.textSecondary,
  },
  modalFooter: {
    borderTopWidth: 1,
    borderTopColor: C.border,
    paddingHorizontal: hs(16),
    paddingVertical: vs(16),
  },
  skipBtn: {
    height: vs(46),
    borderRadius: hs(10),
    borderWidth: 1,
    borderColor: C.border,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: C.background,
  },
  skipText: {
    fontSize: ms(14),
    color: C.textSecondary,
    fontWeight: "500",
  },
  checkMark: {
    fontSize: ms(16),
    fontWeight: "700",
    color: C.primary,
  },
});

const desk = StyleSheet.create({
  root: {
    flex: 1,
    flexDirection: "row" as any,
    backgroundColor: "#F5F6F8",
    ...(Platform.OS === "web" ? ({ position: "fixed" as any, top: 0, left: 0, right: 0, bottom: 0 }) : {}),
  },
  brandPanel: {
    flex: 1,
    backgroundColor: "#13A664",
    alignItems: "center",
    justifyContent: "center",
    padding: 48,
  },
  brandInner: {
    maxWidth: 340,
    width: "100%",
  },
  tagline: {
    fontSize: 26,
    fontWeight: "800",
    color: "#fff",
    marginBottom: 16,
    letterSpacing: -0.5,
  },
  brandDesc: {
    fontSize: 15,
    color: "rgba(255,255,255,0.8)",
    lineHeight: 24,
  },
  formPanel: {
    flex: 1,
    backgroundColor: "#F5F6F8",
    alignItems: "center",
    justifyContent: "center",
  },
  formScroll: {
    flexGrow: 1,
    alignItems: "center",
    justifyContent: "center",
    paddingVertical: 40,
    paddingHorizontal: 24,
    width: "100%",
  },
  formCard: {
    backgroundColor: "#fff",
    borderRadius: 20,
    borderWidth: 1,
    borderColor: "#E0E2E6",
    padding: 40,
    width: "100%",
    maxWidth: 480,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.07,
    shadowRadius: 16,
  },
  formTitle: {
    fontSize: 26,
    fontWeight: "800",
    color: "#111",
    marginBottom: 8,
  },
  formSubtitle: {
    fontSize: 14,
    color: "#888",
    marginBottom: 28,
  },
  switchBtn: {
    marginTop: 20,
    alignItems: "center",
  },
});
