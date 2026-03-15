import React from "react";
import { View, Text, StyleSheet, Platform } from "react-native";
import { Feather } from "@expo/vector-icons";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import Colors from "@/constants/colors";

export default function ChatScreen() {
  const insets = useSafeAreaInsets();
  const webTopInset = Platform.OS === "web" ? 67 : 0;

  return (
    <View style={[styles.container, { paddingTop: insets.top + webTopInset }]}>
      <Text style={styles.screenTitle}>문의</Text>
      <View style={styles.centered}>
        <View style={styles.iconWrap}>
          <Feather name="message-circle" size={44} color={Colors.light.textTertiary} />
        </View>
        <Text style={styles.title}>채팅 기능 준비 중</Text>
        <Text style={styles.desc}>
          Firebase 연동 후 고객과의{"\n"}실시간 채팅이 가능해집니다.
        </Text>
        <View style={styles.featureList}>
          <View style={styles.featureRow}>
            <Feather name="check-circle" size={16} color={Colors.light.success} />
            <Text style={styles.featureText}>실시간 텍스트 메시지</Text>
          </View>
          <View style={styles.featureRow}>
            <Feather name="check-circle" size={16} color={Colors.light.success} />
            <Text style={styles.featureText}>이미지 전송</Text>
          </View>
          <View style={styles.featureRow}>
            <Feather name="check-circle" size={16} color={Colors.light.success} />
            <Text style={styles.featureText}>읽지 않은 메시지 알림</Text>
          </View>
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: Colors.light.background,
  },
  screenTitle: {
    fontSize: 22,
    fontFamily: "Inter_700Bold",
    color: Colors.light.text,
    paddingHorizontal: 20,
    paddingTop: 12,
    paddingBottom: 14,
  },
  centered: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    paddingHorizontal: 32,
    paddingBottom: 80,
  },
  iconWrap: {
    width: 80,
    height: 80,
    borderRadius: 40,
    backgroundColor: Colors.light.surfaceSecondary,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 20,
  },
  title: {
    fontSize: 18,
    fontFamily: "Inter_700Bold",
    color: Colors.light.text,
    marginBottom: 8,
  },
  desc: {
    fontSize: 14,
    fontFamily: "Inter_400Regular",
    color: Colors.light.textSecondary,
    textAlign: "center",
    lineHeight: 22,
    marginBottom: 24,
  },
  featureList: {
    gap: 10,
  },
  featureRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  featureText: {
    fontSize: 14,
    fontFamily: "Inter_500Medium",
    color: Colors.light.textSecondary,
  },
});
