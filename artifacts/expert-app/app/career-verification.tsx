import React, { useState } from "react";
import {
  ActivityIndicator,
  Image,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { router } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import * as ImagePicker from "expo-image-picker";
import { useAuth } from "@/contexts/AuthContext";
import { hs, vs, ms, useResponsive } from "@/utils/responsive";
import { getApiBaseUrl } from "@/utils/api";
import { DesktopShell } from "@/components/DesktopShell";
import { Ionicons } from "@expo/vector-icons";

const PRIMARY = "#2DB25E";
const TEXT_MAIN = "#111111";
const TEXT_SUB = "#888888";
const BORDER = "#E0E2E6";
const ERROR = "#E53935";
const BASE_URL = getApiBaseUrl();

export default function CareerVerificationScreen() {
  const insets = useSafeAreaInsets();
  const { token } = useAuth();
  const { isDesktop } = useResponsive();

  const [imageUri, setImageUri] = useState<string | null>(null);
  const [imageBase64, setImageBase64] = useState<string | null>(null);
  const [imageMime, setImageMime] = useState<string>("image/jpeg");
  const [uploading, setUploading] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState("");
  const [successMsg, setSuccessMsg] = useState("");

  const goBack = () => {
    if (router.canGoBack()) router.back();
    else router.replace("/(tabs)/my");
  };

  const pickImage = async () => {
    if (Platform.OS !== "web") {
      const { status } = await ImagePicker.requestMediaLibraryPermissionsAsync();
      if (status !== "granted") {
        setErrorMsg("사진 라이브러리 접근 권한이 필요합니다.");
        return;
      }
    }

    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: "images",
      base64: true,
      quality: 0.85,
    });

    if (result.canceled || !result.assets?.[0]) return;

    const asset = result.assets[0];
    setImageUri(asset.uri);
    setImageBase64(asset.base64 ?? null);

    const mimeType = asset.mimeType ?? "image/jpeg";
    setImageMime(mimeType);
    setErrorMsg("");
  };

  const handleSubmit = async () => {
    setErrorMsg("");
    setSuccessMsg("");
    if (!imageBase64 || !imageUri) {
      setErrorMsg("사업자등록증 사진을 먼저 업로드해주세요.");
      return;
    }
    setUploading(true);
    let imageUrl: string;
    try {
      const uploadRes = await fetch(`${BASE_URL}/expert/career-verification/upload`, {
        method: "POST",
        headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
        body: JSON.stringify({ data: imageBase64, mimeType: imageMime }),
      });
      if (!uploadRes.ok) {
        const e = await uploadRes.json().catch(() => ({})) as { error?: string };
        setErrorMsg(e.error || "이미지 업로드에 실패했습니다.");
        return;
      }
      const { url } = await uploadRes.json() as { url: string };
      imageUrl = url;
    } catch {
      setErrorMsg("네트워크 오류가 발생했습니다.");
      return;
    } finally {
      setUploading(false);
    }

    setSubmitting(true);
    try {
      const res = await fetch(`${BASE_URL}/expert/career-verification`, {
        method: "POST",
        headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
        body: JSON.stringify({ businessLicenseImageUrl: imageUrl }),
      });
      if (!res.ok) {
        const e = await res.json().catch(() => ({})) as { error?: string };
        setErrorMsg(e.error || "신청에 실패했습니다.");
        return;
      }
      setSuccessMsg("경력 인증 신청이 완료되었습니다. 검토 후 결과를 알려드립니다.");
      setTimeout(() => goBack(), 2000);
    } catch {
      setErrorMsg("네트워크 오류가 발생했습니다.");
    } finally {
      setSubmitting(false);
    }
  };

  const isLoading = uploading || submitting;

  const formContent = (
    <View style={{ gap: vs(20) }}>
      <View style={styles.infoBox}>
        <Text style={styles.infoTitle}>경력 인증 신청 안내</Text>
        <Text style={styles.infoText}>
          {"사업자등록증을 업로드해주시면 관리자가 검토 후 경력 연도를 승인해드립니다.\n\n심사는 영업일 기준 1~3일 소요될 수 있습니다."}
        </Text>
      </View>

      <View>
        <Text style={styles.label}>사업자등록증 사진</Text>
        <Pressable style={styles.uploadArea} onPress={pickImage}>
          {imageUri ? (
            <Image
              source={{ uri: imageUri }}
              style={styles.previewImage}
              resizeMode="contain"
            />
          ) : (
            <View style={styles.uploadPlaceholder}>
              <Ionicons name="camera-outline" size={ms(40)} color="#AAAAAA" />
              <Text style={styles.uploadText}>사진을 선택하세요</Text>
              <Text style={styles.uploadSub}>JPG, PNG 형식 지원</Text>
            </View>
          )}
        </Pressable>
        {imageUri && (
          <Pressable onPress={pickImage} style={styles.reuploadBtn}>
            <Text style={styles.reuploadTxt}>다른 사진 선택</Text>
          </Pressable>
        )}
      </View>
    </View>
  );

  if (isDesktop) {
    return (
      <DesktopShell maxWidth={640}>
        <View style={dStyles.formCard}>
          <View style={dStyles.pageHeader}>
            <Pressable onPress={goBack} style={dStyles.backBtn}>
              <Text style={dStyles.backTxt}>← 돌아가기</Text>
            </Pressable>
            <Text style={dStyles.pageTitle}>경력 인증 신청</Text>
          </View>
          <Text style={[styles.pageTitle, { marginBottom: 24 }]}>사업자등록증으로 경력을 인증하세요</Text>
          {formContent}
          {!!errorMsg && <Text style={[styles.errorText, { marginTop: 16 }]}>{errorMsg}</Text>}
          {!!successMsg && <Text style={[styles.successText, { marginTop: 16 }]}>{successMsg}</Text>}
          <Pressable
            style={[styles.submitBtn, { marginTop: 24 }, isLoading && { opacity: 0.6 }]}
            onPress={handleSubmit}
            disabled={isLoading}
          >
            {isLoading ? (
              <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
                <ActivityIndicator color="#fff" size="small" />
                <Text style={styles.submitText}>{uploading ? "이미지 업로드 중..." : "신청 중..."}</Text>
              </View>
            ) : (
              <Text style={styles.submitText}>경력 인증 신청하기</Text>
            )}
          </Pressable>
        </View>
      </DesktopShell>
    );
  }

  return (
    <View style={[styles.container, { paddingTop: insets.top }]}>
      <View style={styles.header}>
        <View style={styles.headerSide} />
        <Text style={styles.headerTitle}>경력 인증 신청</Text>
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
        <Text style={styles.pageTitle}>사업자등록증으로{"\n"}경력을 인증하세요</Text>
        {formContent}
      </ScrollView>

      <View style={[styles.footer, { paddingBottom: Math.max(insets.bottom, 16) }]}>
        {!!errorMsg && <Text style={styles.errorText}>{errorMsg}</Text>}
        {!!successMsg && <Text style={styles.successText}>{successMsg}</Text>}
        <Pressable
          style={[styles.submitBtn, isLoading && { opacity: 0.6 }]}
          onPress={handleSubmit}
          disabled={isLoading}
        >
          {isLoading ? (
            <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
              <ActivityIndicator color="#fff" size="small" />
              <Text style={styles.submitText}>{uploading ? "이미지 업로드 중..." : "신청 중..."}</Text>
            </View>
          ) : (
            <Text style={styles.submitText}>경력 인증 신청하기</Text>
          )}
        </Pressable>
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
  headerSide: { width: hs(32), alignItems: "flex-end" },
  headerTitle: { fontSize: ms(16), fontWeight: "600", color: TEXT_MAIN },
  closeText: { fontSize: ms(18), color: "#555" },
  scroll: { flex: 1 },
  pageTitle: {
    fontSize: ms(20),
    fontWeight: "700",
    color: TEXT_MAIN,
    marginBottom: vs(28),
    marginTop: vs(4),
  },
  label: {
    fontSize: ms(15),
    fontWeight: "700",
    color: TEXT_MAIN,
    marginBottom: vs(10),
  },
  infoBox: {
    backgroundColor: "#F0FBF4",
    borderRadius: hs(12),
    padding: hs(16),
    borderWidth: 1,
    borderColor: "#C3EDD0",
  },
  infoTitle: { fontSize: ms(14), fontWeight: "700", color: PRIMARY, marginBottom: vs(6) },
  infoText: { fontSize: ms(13), color: TEXT_SUB, lineHeight: ms(20) },
  uploadArea: {
    borderWidth: 2,
    borderColor: BORDER,
    borderStyle: "dashed",
    borderRadius: hs(12),
    minHeight: vs(200),
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "#FAFAFA",
    overflow: "hidden",
  },
  uploadPlaceholder: { alignItems: "center", gap: vs(8), padding: hs(24) },
  uploadIcon: { fontSize: ms(40) },
  uploadText: { fontSize: ms(14), color: TEXT_MAIN, fontWeight: "600", textAlign: "center" },
  uploadSub: { fontSize: ms(12), color: TEXT_SUB },
  previewImage: { width: "100%", height: vs(220) },
  reuploadBtn: { marginTop: vs(8), alignSelf: "center" },
  reuploadTxt: { fontSize: ms(13), color: PRIMARY, fontWeight: "600" },
  footer: {
    paddingHorizontal: hs(20),
    paddingTop: vs(12),
    backgroundColor: "#fff",
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: "#EBEBEB",
  },
  errorText: { fontSize: ms(13), color: ERROR, marginBottom: vs(8), textAlign: "center" },
  successText: { fontSize: ms(13), color: PRIMARY, marginBottom: vs(8), textAlign: "center", fontWeight: "600" },
  submitBtn: {
    backgroundColor: PRIMARY,
    borderRadius: hs(14),
    paddingVertical: vs(16),
    alignItems: "center",
    justifyContent: "center",
  },
  submitText: { fontSize: ms(16), fontWeight: "700", color: "#fff" },
});

const dStyles = StyleSheet.create({
  formCard: {
    backgroundColor: "#fff",
    borderRadius: 20,
    borderWidth: 1,
    borderColor: "#E0E2E6",
    padding: 32,
  },
  pageHeader: { flexDirection: "row", alignItems: "center", gap: 16, marginBottom: 28 },
  backBtn: {},
  backTxt: { fontSize: 14, color: PRIMARY, fontWeight: "600" },
  pageTitle: { fontSize: 22, fontWeight: "800", color: TEXT_MAIN },
});
