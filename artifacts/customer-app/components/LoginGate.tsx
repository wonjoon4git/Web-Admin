import React from "react";
import { View, Text, Pressable, StyleSheet } from "react-native";
import { router } from "expo-router";
import { Feather } from "@expo/vector-icons";

const PRIMARY = "#2DB25E";

interface LoginGateProps {
  iconName: React.ComponentProps<typeof Feather>["name"];
  title: string;
  subtitle: string;
  footer?: React.ReactNode;
}

export function LoginGate({ iconName, title, subtitle, footer }: LoginGateProps) {
  return (
    <View style={styles.root}>
      <View style={styles.card}>
        <View style={styles.iconWrap}>
          <Feather name={iconName} size={32} color={PRIMARY} />
        </View>

        <Text style={styles.title}>{title}</Text>
        <Text style={styles.subtitle}>{subtitle}</Text>

        <Pressable
          style={({ pressed }) => [styles.loginBtn, pressed && styles.loginBtnPressed]}
          onPress={() => router.push("/login")}
        >
          <Text style={styles.loginBtnTxt}>로그인</Text>
        </Pressable>

        <Pressable
          style={({ pressed }) => [styles.browseBtn, pressed && styles.browseBtnPressed]}
          onPress={() => router.replace("/(tabs)/index" as any)}
        >
          <Text style={styles.browseBtnTxt}>로그인 없이 둘러보기</Text>
        </Pressable>
      </View>

      {footer && <View style={styles.footer}>{footer}</View>}
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    paddingHorizontal: 32,
    backgroundColor: "#fff",
  },
  card: {
    width: "100%",
    alignItems: "center",
    gap: 0,
  },
  iconWrap: {
    width: 88,
    height: 88,
    borderRadius: 44,
    backgroundColor: "#F0FAF4",
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 24,
  },
  title: {
    fontSize: 20,
    fontWeight: "700",
    color: "#1A1A1A",
    textAlign: "center",
    lineHeight: 28,
    marginBottom: 10,
    letterSpacing: -0.3,
  },
  subtitle: {
    fontSize: 14,
    color: "#888",
    textAlign: "center",
    lineHeight: 22,
    marginBottom: 28,
  },
  loginBtn: {
    width: "100%",
    height: 52,
    backgroundColor: PRIMARY,
    borderRadius: 14,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 14,
  },
  loginBtnPressed: { opacity: 0.85 },
  loginBtnTxt: {
    color: "#fff",
    fontSize: 16,
    fontWeight: "700",
    letterSpacing: -0.2,
  },
  browseBtn: {
    paddingVertical: 10,
    paddingHorizontal: 16,
  },
  browseBtnPressed: { opacity: 0.6 },
  browseBtnTxt: {
    fontSize: 14,
    color: "#AAAAAA",
    fontWeight: "500",
  },
  footer: {
    position: "absolute",
    bottom: 0,
    left: 0,
    right: 0,
  },
});
