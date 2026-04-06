import React from "react";
import { View, Text, Pressable, StyleSheet } from "react-native";
import { router } from "expo-router";
import { Feather } from "@expo/vector-icons";
import { ms, hs, vs } from "@/lib/scale";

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
          <Feather name={iconName} size={ms(32)} color={PRIMARY} />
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
    paddingHorizontal: hs(32),
    backgroundColor: "#fff",
  },
  card: {
    width: "100%",
    alignItems: "center",
    gap: 0,
  },
  iconWrap: {
    width: hs(88),
    height: hs(88),
    borderRadius: hs(44),
    backgroundColor: "#F0FAF4",
    alignItems: "center",
    justifyContent: "center",
    marginBottom: vs(24),
  },
  title: {
    fontSize: ms(20),
    fontWeight: "700",
    color: "#1A1A1A",
    textAlign: "center",
    lineHeight: ms(28),
    marginBottom: vs(10),
  },
  subtitle: {
    fontSize: ms(14),
    color: "#888",
    textAlign: "center",
    lineHeight: ms(22),
    marginBottom: vs(28),
  },
  loginBtn: {
    width: "100%",
    height: vs(52),
    backgroundColor: PRIMARY,
    borderRadius: hs(14),
    alignItems: "center",
    justifyContent: "center",
    marginBottom: vs(14),
  },
  loginBtnPressed: { opacity: 0.85 },
  loginBtnTxt: {
    color: "#fff",
    fontSize: ms(16),
    fontWeight: "700",
  },
  browseBtn: {
    paddingVertical: vs(10),
    paddingHorizontal: hs(16),
  },
  browseBtnPressed: { opacity: 0.6 },
  browseBtnTxt: {
    fontSize: ms(14),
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
