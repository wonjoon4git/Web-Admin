import { useEffect, useRef } from "react";
import { View, ActivityIndicator, Text, StyleSheet, Platform } from "react-native";
import { useLocalSearchParams, router } from "expo-router";
import { useAuth } from "@/contexts/AuthContext";
import * as Linking from "expo-linking";
import Colors from "@/constants/colors";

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

  useEffect(() => {
    if (handled.current) return;
    handled.current = true;

    if (error) {
      router.replace("/login");
      return;
    }
    if (!code) {
      router.replace("/login");
      return;
    }

    if (Platform.OS === "web" && typeof window !== "undefined") {
      const storedState = window.sessionStorage.getItem("kakao_oauth_state");
      window.sessionStorage.removeItem("kakao_oauth_state");
      if (!storedState || storedState !== state) {
        router.replace("/login");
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
      .catch(() => {
        router.replace("/login");
      });
  }, []);

  return (
    <View style={styles.container}>
      <ActivityIndicator size="large" color={C.primary} />
      <Text style={styles.text}>카카오 로그인 처리 중...</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, alignItems: "center", justifyContent: "center", backgroundColor: C.background, gap: 16 },
  text: { fontSize: 15, color: C.textSecondary },
});
