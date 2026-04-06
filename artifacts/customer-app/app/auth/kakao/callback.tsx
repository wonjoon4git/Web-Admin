import { useEffect, useRef } from "react";
import { View, ActivityIndicator, Text, StyleSheet } from "react-native";
import { useLocalSearchParams, router } from "expo-router";
import { useAuth } from "@/contexts/AuthContext";
import Colors from "@/constants/colors";

const C = Colors.light;

export default function KakaoCallbackScreen() {
  const { code, error } = useLocalSearchParams<{ code?: string; error?: string }>();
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

    const redirectUri =
      typeof window !== "undefined"
        ? `${window.location.origin}/customer-app/auth/kakao/callback`
        : "customer-app://auth/kakao/callback";

    loginWithKakaoCode(code, redirectUri)
      .then(({ isNewUser }) => {
        if (isNewUser) {
          router.replace("/auth/privacy-consent");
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
