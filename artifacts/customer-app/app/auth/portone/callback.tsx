/**
 * PortOne 본인인증 콜백 페이지
 *
 * PortOne이 m_redirect_url로 이 페이지를 호출합니다.
 * WebBrowser.openAuthSessionAsync 가 이 URL을 감지하면 자동으로 팝업을 닫습니다.
 * 이 페이지는 직접 접근 시 홈으로 리디렉트합니다.
 */
import React, { useEffect } from "react";
import { View, Text, ActivityIndicator, StyleSheet } from "react-native";
import { useLocalSearchParams, router } from "expo-router";
import Colors from "@/constants/colors";

const C = Colors.light;

export default function PortoneCallbackScreen() {
  const params = useLocalSearchParams<{
    imp_uid?: string;
    merchant_uid?: string;
    imp_success?: string;
    success?: string;
    error_msg?: string;
  }>();

  useEffect(() => {
    // 웹에서는 WebBrowser.openAuthSessionAsync 가 이 URL을 감지해 팝업을 닫습니다.
    // 만약 메인 창에서 이 페이지가 직접 열렸다면 홈으로 이동합니다.
    const timer = setTimeout(() => {
      router.replace("/(tabs)");
    }, 3000);
    return () => clearTimeout(timer);
  }, []);

  const isSuccess =
    params.imp_success === "true" || params.success === "true" || !!params.imp_uid;

  return (
    <View style={styles.container}>
      {isSuccess ? (
        <>
          <Text style={styles.title}>본인인증 완료</Text>
          <Text style={styles.desc}>인증이 완료되었습니다.{"\n"}잠시만 기다려주세요...</Text>
          <ActivityIndicator color={C.primary} style={{ marginTop: 20 }} />
        </>
      ) : (
        <>
          <Text style={styles.title}>인증 실패</Text>
          <Text style={styles.desc}>
            {params.error_msg
              ? decodeURIComponent(params.error_msg)
              : "인증에 실패했습니다."}
          </Text>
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
  },
  title: {
    fontSize: 22,
    fontWeight: "700",
    color: "#111827",
    marginBottom: 12,
    textAlign: "center",
  },
  desc: {
    fontSize: 15,
    color: "#6B7280",
    textAlign: "center",
    lineHeight: 24,
  },
});
