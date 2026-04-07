import React from "react";
import { View, Text, Pressable, StyleSheet } from "react-native";
import { router } from "expo-router";
import { Feather } from "@expo/vector-icons";
import { ms, hs, vs } from "@/lib/scale";

const PRIMARY = "#2DB25E";
const PRIMARY_SOFT = "#E8F7EE";

interface FeatureItem {
  icon: React.ComponentProps<typeof Feather>["name"];
  text: string;
}

interface LoginGateProps {
  iconName: React.ComponentProps<typeof Feather>["name"];
  title: string;
  subtitle: string;
  features?: FeatureItem[];
  footer?: React.ReactNode;
}

const DEFAULT_FEATURES: FeatureItem[] = [
  { icon: "heart", text: "찜한 수선집·전문가 한눈에 보기" },
  { icon: "calendar", text: "예약 현황 실시간 확인" },
  { icon: "message-circle", text: "전문가와 1:1 채팅 문의" },
];

export function LoginGate({
  iconName,
  title,
  subtitle,
  features = DEFAULT_FEATURES,
  footer,
}: LoginGateProps) {
  return (
    <View style={styles.root}>
      <View style={styles.topSection}>
        <View style={styles.bgCircleOuter} />
        <View style={styles.bgCircleInner} />
        <View style={styles.iconWrap}>
          <Feather name={iconName} size={ms(34)} color={PRIMARY} />
        </View>
      </View>

      <Text style={styles.title}>{title}</Text>
      <Text style={styles.subtitle}>{subtitle}</Text>

      <View style={styles.featureList}>
        {features.map((f, i) => (
          <View key={i} style={styles.featureRow}>
            <View style={styles.featureIconWrap}>
              <Feather name={f.icon} size={ms(14)} color={PRIMARY} />
            </View>
            <Text style={styles.featureText}>{f.text}</Text>
          </View>
        ))}
      </View>

      <Pressable
        style={({ pressed }) => [styles.loginBtn, pressed && styles.loginBtnPressed]}
        onPress={() => router.push("/login")}
      >
        <Text style={styles.loginBtnTxt}>로그인하기</Text>
      </Pressable>

      <Pressable
        style={({ pressed }) => [styles.browseBtn, pressed && styles.browseBtnPressed]}
        onPress={() => router.navigate("/(tabs)" as any)}
      >
        <Text style={styles.browseBtnTxt}>로그인 없이 둘러보기</Text>
      </Pressable>

      {footer && <View style={styles.footer}>{footer}</View>}
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    alignItems: "center",
    paddingHorizontal: hs(32),
    paddingTop: vs(32),
    backgroundColor: "#fff",
  },
  topSection: {
    width: hs(124),
    height: hs(124),
    alignItems: "center",
    justifyContent: "center",
    marginBottom: vs(24),
    position: "relative",
  },
  bgCircleOuter: {
    position: "absolute",
    width: hs(124),
    height: hs(124),
    borderRadius: hs(62),
    backgroundColor: PRIMARY_SOFT,
    opacity: 0.45,
  },
  bgCircleInner: {
    position: "absolute",
    width: hs(90),
    height: hs(90),
    borderRadius: hs(45),
    backgroundColor: PRIMARY_SOFT,
  },
  iconWrap: {
    width: hs(64),
    height: hs(64),
    borderRadius: hs(32),
    backgroundColor: "#fff",
    alignItems: "center",
    justifyContent: "center",
    shadowColor: PRIMARY,
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.18,
    shadowRadius: 8,
    elevation: 4,
  },
  title: {
    fontSize: ms(21),
    fontWeight: "800",
    color: "#1A1A1A",
    textAlign: "center",
    lineHeight: ms(30),
    marginBottom: vs(8),
  },
  subtitle: {
    fontSize: ms(14),
    color: "#888",
    textAlign: "center",
    lineHeight: ms(22),
    marginBottom: vs(20),
  },
  featureList: {
    width: "100%",
    backgroundColor: PRIMARY_SOFT,
    borderRadius: hs(16),
    paddingVertical: vs(14),
    paddingHorizontal: hs(18),
    gap: vs(10),
    marginBottom: vs(24),
  },
  featureRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: hs(12),
  },
  featureIconWrap: {
    width: hs(28),
    height: hs(28),
    borderRadius: hs(14),
    backgroundColor: "#fff",
    alignItems: "center",
    justifyContent: "center",
    flexShrink: 0,
  },
  featureText: {
    fontSize: ms(13),
    color: "#333",
    fontWeight: "500",
    flex: 1,
  },
  loginBtn: {
    width: "100%",
    height: vs(52),
    backgroundColor: PRIMARY,
    borderRadius: hs(14),
    alignItems: "center",
    justifyContent: "center",
    marginBottom: vs(12),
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
