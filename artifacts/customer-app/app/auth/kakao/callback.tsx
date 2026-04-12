import { useEffect, useRef, useState } from "react";
import { View, ActivityIndicator, Text, StyleSheet, Platform, Pressable } from "react-native";
import { useLocalSearchParams, router } from "expo-router";
import { useAuth } from "@/contexts/AuthContext";
import * as Linking from "expo-linking";
import Colors from "@/constants/colors";
import { Ionicons } from "@expo/vector-icons";

const C = Colors.light;

function getKakaoRedirectUri(): string {
  if (Platform.OS === "web") {
    return `${window.location.origin}/customer-app/auth/kakao/callback`;
  }
  return Linking.createURL("auth/kakao/callback");
}

export default function KakaoCallbackScreen() {
  const { code, error, state } = useLocalSearchParams<{ code?: string; error?: string; state?: string }>();
  const { loginWithKakaoCode } = useAuth();
  const handled = useRef(false);
  const [errMsg, setErrMsg] = useState<string | null>(null);

  useEffect(() => {
    if (handled.current) return;
    handled.current = true;

    if (error) {
      setErrMsg(`카카오 로그인이 취소되었거나 오류가 발생했습니다. (${error})`);
      return;
    }
    if (!code) {
      setErrMsg("인증 코드가 없습니다. 다시 시도해주세요.");
      return;
    }

    if (Platform.OS === "web" && typeof window !== "undefined") {
      const storedState = window.sessionStorage.getItem("kakao_oauth_state");
      window.sessionStorage.removeItem("kakao_oauth_state");
      if (!storedState || storedState !== state) {
        setErrMsg("보안 검증에 실패했습니다. 다시 로그인해주세요.");
        return;
      }
    }

    const redirectUri = getKakaoRedirectUri();

    loginWithKakaoCode(code, redirectUri)
      .then(({ isNewUser }) => {
        if (isNewUser) {
          router.replace({ pathname: "/auth/terms", params: { source: "kakao" } });
        } else {
          router.replace("/(tabs)");
        }
      })
      .catch((err: unknown) => {
        const msg = err instanceof Error ? err.message : "서버 오류가 발생했습니다.";
        setErrMsg(msg);
      });
  }, []);

  if (errMsg) {
    return (
      <View style={styles.container}>
        <Ionicons name="warning-outline" size={40} color="#FF9500" />
        <Text style={styles.errorTitle}>로그인 실패</Text>
        <Text style={styles.errorMsg}>{errMsg}</Text>
        <Pressable style={styles.retryBtn} onPress={() => router.replace("/login")}>
          <Text style={styles.retryTxt}>로그인 페이지로</Text>
        </Pressable>
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <ActivityIndicator size="large" color={C.primary} />
      <Text style={styles.text}>카카오 로그인 처리 중...</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, alignItems: "center", justifyContent: "center", backgroundColor: C.background, gap: 16, padding: 24 },
  text: { fontSize: 15, color: C.textSecondary },
  errorIcon: { fontSize: 40 },
  errorTitle: { fontSize: 18, fontWeight: "700", color: "#1A1A1A" },
  errorMsg: { fontSize: 14, color: "#666", textAlign: "center", lineHeight: 22 },
  retryBtn: { marginTop: 8, paddingHorizontal: 24, paddingVertical: 12, backgroundColor: "#FEE500", borderRadius: 10 },
  retryTxt: { fontSize: 14, fontWeight: "700", color: "#3A1D1D" },
});
