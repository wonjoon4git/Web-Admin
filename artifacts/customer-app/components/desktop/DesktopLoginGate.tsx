import React from "react";
import { View, Text, Pressable, StyleSheet } from "react-native";
import { Feather } from "@expo/vector-icons";
import { router } from "expo-router";

const PRIMARY = "#2DB25E";
const PRIMARY_SOFT = "#E8F7EE";

interface FeatureItem {
  icon: React.ComponentProps<typeof Feather>["name"];
  title: string;
  desc: string;
}

interface DesktopLoginGateProps {
  iconName: React.ComponentProps<typeof Feather>["name"];
  title: string;
  subtitle: string;
  features: FeatureItem[];
  onLogin: () => void;
}

export function DesktopLoginGate({
  iconName,
  title,
  subtitle,
  features,
  onLogin,
}: DesktopLoginGateProps) {
  return (
    <View style={styles.wrap}>
      <View style={styles.card}>
        <View style={styles.left}>
          <View style={styles.iconOuter}>
            <View style={styles.iconInner}>
              <Feather name={iconName} size={32} color={PRIMARY} />
            </View>
          </View>
          <Text style={styles.title}>{title}</Text>
          <Text style={styles.subtitle}>{subtitle}</Text>
          <Pressable
            style={({ pressed }) => [styles.loginBtn, pressed && { opacity: 0.88 }]}
            onPress={onLogin}
          >
            <Feather name="log-in" size={16} color="#fff" />
            <Text style={styles.loginBtnTxt}>로그인하기</Text>
          </Pressable>
          <Pressable
            style={({ pressed }) => [styles.browseBtn, pressed && { opacity: 0.6 }]}
            onPress={() => router.navigate("/(tabs)" as any)}
          >
            <Text style={styles.browseTxt}>로그인 없이 둘러보기</Text>
          </Pressable>
        </View>

        <View style={styles.divider} />

        <View style={styles.right}>
          <Text style={styles.featureHead}>로그인하면 이용 가능해요</Text>
          {features.map((f, i) => (
            <View key={i} style={styles.featureRow}>
              <View style={styles.featureIcon}>
                <Feather name={f.icon} size={18} color={PRIMARY} />
              </View>
              <View style={styles.featureText}>
                <Text style={styles.featureTitle}>{f.title}</Text>
                <Text style={styles.featureDesc}>{f.desc}</Text>
              </View>
            </View>
          ))}
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    padding: 32,
    backgroundColor: "#F0F2F5",
  },
  card: {
    backgroundColor: "#fff",
    borderRadius: 24,
    padding: 48,
    maxWidth: 740,
    width: "100%",
    flexDirection: "row",
    gap: 48,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.08,
    shadowRadius: 24,
    elevation: 8,
  },
  left: {
    flex: 1,
    alignItems: "flex-start",
    gap: 0,
  },
  iconOuter: {
    width: 80,
    height: 80,
    borderRadius: 40,
    backgroundColor: PRIMARY_SOFT,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 20,
    opacity: 0.9,
  },
  iconInner: {
    width: 60,
    height: 60,
    borderRadius: 30,
    backgroundColor: "#fff",
    alignItems: "center",
    justifyContent: "center",
    shadowColor: PRIMARY,
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.15,
    shadowRadius: 8,
    elevation: 3,
  },
  title: {
    fontSize: 22,
    fontWeight: "800",
    color: "#1A1A1A",
    lineHeight: 32,
    marginBottom: 10,
  },
  subtitle: {
    fontSize: 14,
    color: "#888",
    lineHeight: 22,
    marginBottom: 28,
  },
  loginBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    backgroundColor: PRIMARY,
    paddingHorizontal: 28,
    paddingVertical: 14,
    borderRadius: 12,
    marginBottom: 12,
    alignSelf: "stretch",
    justifyContent: "center",
  },
  loginBtnTxt: {
    color: "#fff",
    fontWeight: "700",
    fontSize: 15,
  },
  browseBtn: {
    alignSelf: "center",
    paddingVertical: 8,
  },
  browseTxt: {
    fontSize: 13,
    color: "#AAA",
    fontWeight: "500",
  },
  divider: {
    width: 1,
    backgroundColor: "#F0F0F0",
    alignSelf: "stretch",
  },
  right: {
    flex: 1,
    gap: 0,
  },
  featureHead: {
    fontSize: 13,
    fontWeight: "700",
    color: "#AAA",
    textTransform: "uppercase",
    letterSpacing: 0.5,
    marginBottom: 20,
  },
  featureRow: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 14,
    marginBottom: 20,
  },
  featureIcon: {
    width: 44,
    height: 44,
    borderRadius: 12,
    backgroundColor: PRIMARY_SOFT,
    alignItems: "center",
    justifyContent: "center",
    flexShrink: 0,
  },
  featureText: {
    flex: 1,
    paddingTop: 2,
    gap: 4,
  },
  featureTitle: {
    fontSize: 15,
    fontWeight: "700",
    color: "#1A1A1A",
    marginBottom: 3,
  },
  featureDesc: {
    fontSize: 13,
    color: "#888",
    lineHeight: 19,
  },
});
