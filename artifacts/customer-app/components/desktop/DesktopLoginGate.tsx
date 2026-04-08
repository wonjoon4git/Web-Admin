import React from "react";
import { View, Text, Pressable, StyleSheet, Platform } from "react-native";
import { Feather } from "@expo/vector-icons";
import { router } from "expo-router";

const PRIMARY = "#2DB25E";
const PRIMARY_SOFT = "#E8F7EE";

if (Platform.OS === "web" && typeof document !== "undefined") {
  const id = "__login-gate-hover";
  if (!document.getElementById(id)) {
    const el = document.createElement("style");
    el.id = id;
    el.textContent = `
      .__login-gate-btn { transition: opacity 0.14s ease, transform 0.14s ease; cursor: pointer; }
      .__login-gate-btn:hover { opacity: 0.88; transform: translateY(-1px); }
      .__login-gate-browse { cursor: pointer; }
      .__login-gate-browse:hover { opacity: 0.7; }
    `;
    document.head.appendChild(el);
  }
}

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
      {/* Decorative background blobs */}
      <View style={styles.blob1} />
      <View style={styles.blob2} />

      <View style={styles.card}>
        <View style={styles.left}>
          {/* Icon */}
          <View style={styles.iconOuter}>
            <View style={styles.iconInner}>
              <Feather name={iconName} size={30} color={PRIMARY} />
            </View>
          </View>

          {/* Brand label */}
          <Text style={styles.brandLabel}>수선집</Text>

          <Text style={styles.title}>{title}</Text>
          <Text style={styles.subtitle}>{subtitle}</Text>

          <Pressable
            className="__login-gate-btn"
            style={styles.loginBtn}
            onPress={onLogin}
          >
            <Feather name="log-in" size={16} color="#fff" />
            <Text style={styles.loginBtnTxt}>로그인하기</Text>
          </Pressable>

          <Pressable
            className="__login-gate-browse"
            style={styles.browseBtn}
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
    backgroundColor: "#F0F4F0",
    overflow: "hidden",
  },
  blob1: {
    position: "absolute",
    top: -80,
    left: -80,
    width: 320,
    height: 320,
    borderRadius: 160,
    backgroundColor: "rgba(45,178,94,0.07)",
  },
  blob2: {
    position: "absolute",
    bottom: -100,
    right: -60,
    width: 400,
    height: 400,
    borderRadius: 200,
    backgroundColor: "rgba(45,178,94,0.05)",
  },
  card: {
    backgroundColor: "#fff",
    borderRadius: 28,
    padding: 52,
    maxWidth: 760,
    width: "100%",
    flexDirection: "row",
    gap: 52,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 12 },
    shadowOpacity: 0.09,
    shadowRadius: 32,
    elevation: 10,
    borderWidth: 1,
    borderColor: "rgba(0,0,0,0.04)",
  },
  left: {
    flex: 1,
    alignItems: "flex-start",
    gap: 0,
  },
  iconOuter: {
    width: 72,
    height: 72,
    borderRadius: 22,
    backgroundColor: PRIMARY_SOFT,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 16,
  },
  iconInner: {
    width: 52,
    height: 52,
    borderRadius: 16,
    backgroundColor: "#fff",
    alignItems: "center",
    justifyContent: "center",
    shadowColor: PRIMARY,
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.18,
    shadowRadius: 8,
    elevation: 3,
  },
  brandLabel: {
    fontSize: 11,
    fontWeight: "700",
    color: PRIMARY,
    letterSpacing: 1,
    textTransform: "uppercase",
    marginBottom: 8,
  },
  title: {
    fontSize: 24,
    fontWeight: "800",
    color: "#1A1A1A",
    lineHeight: 34,
    marginBottom: 10,
    letterSpacing: -0.4,
  },
  subtitle: {
    fontSize: 14,
    color: "#888",
    lineHeight: 22,
    marginBottom: 32,
  },
  loginBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    backgroundColor: PRIMARY,
    paddingHorizontal: 28,
    paddingVertical: 15,
    borderRadius: 14,
    marginBottom: 12,
    alignSelf: "stretch",
    justifyContent: "center",
    shadowColor: PRIMARY,
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.25,
    shadowRadius: 10,
    elevation: 4,
  },
  loginBtnTxt: {
    color: "#fff",
    fontWeight: "700",
    fontSize: 15,
    letterSpacing: 0.2,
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
    fontSize: 12,
    fontWeight: "700",
    color: "#AAA",
    textTransform: "uppercase",
    letterSpacing: 0.8,
    marginBottom: 24,
  },
  featureRow: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 14,
    marginBottom: 22,
  },
  featureIcon: {
    width: 44,
    height: 44,
    borderRadius: 13,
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
    lineHeight: 20,
  },
});
