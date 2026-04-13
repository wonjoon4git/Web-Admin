/**
 * PortOne 본인인증 콜백 페이지
 *
 * 웹 팝업 모드: window.opener 에 postMessage 전송 후 팝업 닫기
 * 동일 탭 모드: sessionStorage 의 portone_pending(회원가입) 또는
 *              portone_phoneverify_pending(소셜 로그인 본인인증) 로 처리
 */
import React, { useEffect, useState } from "react";
import { View, Text, ActivityIndicator, StyleSheet, Platform } from "react-native";
import { useLocalSearchParams, router } from "expo-router";
import { useAuth } from "@/contexts/AuthContext";
import Colors from "@/constants/colors";

const C = Colors.light;

type Status = "loading" | "success" | "registering" | "error";

export default function PortoneCallbackScreen() {
  const params = useLocalSearchParams<{
    imp_uid?: string;
    merchant_uid?: string;
    imp_success?: string;
    success?: string;
    error_msg?: string;
  }>();

  const { verifyPortone, registerWithPortone, confirmSocialConsentPortone, confirmKakaoConsentPortone } = useAuth();
  const [status, setStatus] = useState<Status>("loading");
  const [errorMsg, setErrorMsg] = useState("");

  useEffect(() => {
    const imp_uid = params.imp_uid as string | undefined;
    const merchant_uid = params.merchant_uid as string | undefined;
    const imp_success = params.imp_success as string | undefined;
    const paramSuccess = params.success as string | undefined;
    const error_msg = params.error_msg as string | undefined;

    const isSuccess =
      imp_success === "true" ||
      paramSuccess === "true" ||
      (!!imp_uid && imp_success !== "false" && paramSuccess !== "false");

    if (Platform.OS === "web") {
      /* ── 팝업 모드: opener에 postMessage 보내고 닫기 ── */
      if (typeof window !== "undefined" && window.opener) {
        try {
          window.opener.postMessage(
            {
              type: "portone_callback",
              imp_uid,
              merchant_uid,
              success: isSuccess && !!imp_uid,
              error_msg: error_msg ? decodeURIComponent(error_msg) : undefined,
            },
            window.location.origin,
          );
        } catch {
          // opener가 다른 origin인 경우 무시
        }
        window.close();
        return;
      }

      /* ── 동일 탭 모드: sessionStorage에서 등록 데이터 읽어 처리 ── */
      const raw = sessionStorage.getItem("portone_pending");
      if (!imp_uid || !isSuccess) {
        const msg = error_msg ? decodeURIComponent(error_msg) : "인증에 실패했습니다.";
        setStatus("error");
        setErrorMsg(msg);
        // 3초 후 뒤로가기
        setTimeout(() => {
          try { window.history.back(); } catch { router.replace("/register"); }
        }, 3000);
        return;
      }

      /* ── 회원가입 전화번호 인증 동일 탭 모드 ── */
      const rawRegCert = sessionStorage.getItem("portone_register_cert_pending");
      if (!raw && rawRegCert) {
        sessionStorage.setItem("portone_register_cert_result", JSON.stringify({ imp_uid, merchant_uid }));
        sessionStorage.removeItem("portone_register_cert_pending");
        router.replace("/register");
        return;
      }

      /* ── phone-verify 동일 탭 모드 ── */
      const rawPhone = sessionStorage.getItem("portone_phoneverify_pending");
      if (!raw && rawPhone) {
        const pending = JSON.parse(rawPhone) as {
          source: string;
          marketing: { agreedMarketingSms: boolean; agreedMarketingEmail: boolean };
        };
        setStatus("registering");
        (async () => {
          try {
            await verifyPortone(imp_uid, merchant_uid ?? imp_uid);
            if (pending.source === "naver") {
              await confirmSocialConsentPortone(imp_uid, "naver", pending.marketing);
            } else {
              await confirmKakaoConsentPortone(imp_uid, pending.marketing);
            }
            sessionStorage.removeItem("portone_phoneverify_pending");
            setStatus("success");
            setTimeout(() => router.replace("/(tabs)"), 1000);
          } catch (err) {
            sessionStorage.removeItem("portone_phoneverify_pending");
            setStatus("error");
            setErrorMsg(err instanceof Error ? err.message : "인증에 실패했습니다.");
            setTimeout(() => router.replace("/auth/phone-verify"), 3000);
          }
        })();
        return;
      }

      if (!raw) {
        // 등록 데이터가 없으면 홈으로
        setStatus("success");
        setTimeout(() => router.replace("/(tabs)"), 2000);
        return;
      }

      const pending = JSON.parse(raw) as {
        name: string;
        email: string;
        password: string;
        marketing: { agreedMarketingSms: boolean; agreedMarketingEmail: boolean };
        merchantUid: string;
      };

      setStatus("registering");

      (async () => {
        try {
          await verifyPortone(imp_uid, merchant_uid ?? pending.merchantUid);
          await registerWithPortone(
            pending.name,
            pending.email,
            pending.password,
            imp_uid,
            pending.marketing,
          );
          sessionStorage.removeItem("portone_pending");
          setStatus("success");
          setTimeout(() => router.replace("/(tabs)"), 1000);
        } catch (err) {
          sessionStorage.removeItem("portone_pending");
          setStatus("error");
          setErrorMsg(err instanceof Error ? err.message : "회원가입에 실패했습니다.");
          setTimeout(() => router.replace("/register"), 3000);
        }
      })();

      return;
    }

    /* ── 네이티브: WebBrowser.openAuthSessionAsync가 URL을 캡처하므로 이 페이지는 거의 표시되지 않음 ── */
    setStatus("success");
    setTimeout(() => router.replace("/(tabs)"), 2000);
  }, []);

  return (
    <View style={styles.container}>
      {(status === "loading" || status === "registering") && (
        <>
          <ActivityIndicator color={C.primary} size="large" />
          <Text style={styles.title}>
            {status === "registering" ? "회원가입 처리 중..." : "인증 확인 중..."}
          </Text>
          <Text style={styles.desc}>잠시만 기다려주세요</Text>
        </>
      )}
      {status === "success" && (
        <>
          <Text style={styles.emoji}>✅</Text>
          <Text style={styles.title}>본인인증 완료</Text>
          <Text style={styles.desc}>인증이 완료되었습니다.{"\n"}잠시만 기다려주세요...</Text>
          <ActivityIndicator color={C.primary} style={{ marginTop: 16 }} />
        </>
      )}
      {status === "error" && (
        <>
          <Text style={styles.emoji}>❌</Text>
          <Text style={styles.title}>인증 실패</Text>
          <Text style={styles.desc}>{errorMsg || "인증에 실패했습니다."}</Text>
          <Text style={styles.small}>잠시 후 이전 화면으로 돌아갑니다</Text>
        </>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "#F5F6F8",
    padding: 32,
    gap: 12,
  },
  emoji: { fontSize: 48 },
  title: {
    fontSize: 22,
    fontWeight: "700",
    color: "#111827",
    textAlign: "center",
  },
  desc: {
    fontSize: 15,
    color: "#6B7280",
    textAlign: "center",
    lineHeight: 24,
  },
  small: {
    fontSize: 12,
    color: "#9CA3AF",
    textAlign: "center",
    marginTop: 8,
  },
});
