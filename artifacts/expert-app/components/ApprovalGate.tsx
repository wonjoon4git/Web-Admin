import React from "react";
import { View, Text, StyleSheet, Pressable } from "react-native";
import { Feather } from "@expo/vector-icons";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { router } from "expo-router";
import * as Haptics from "expo-haptics";

import Colors from "@/constants/colors";
import { useAuth } from "@/contexts/AuthContext";

export function ApprovalGate({ children }: { children: React.ReactNode }) {
  const { expert, isApproved, logout } = useAuth();
  const insets = useSafeAreaInsets();

  if (isApproved) {
    return <>{children}</>;
  }

  const isPending = expert?.approvalStatus === "PENDING";

  const handleLogout = async () => {
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning);
    await logout();
    router.replace("/login");
  };

  return (
    <View style={[styles.container, { paddingTop: insets.top + 40 }]}>
      <View style={[styles.card, { backgroundColor: isPending ? Colors.light.warningBg : Colors.light.dangerBg }]}>
        <Feather
          name={isPending ? "clock" : "x-circle"}
          size={48}
          color={isPending ? Colors.light.warning : Colors.light.danger}
        />
        <Text style={styles.title}>
          {isPending ? "승인 대기 중" : "승인 거절됨"}
        </Text>
        <Text style={styles.desc}>
          {isPending
            ? "관리자의 승인을 기다리고 있습니다.\n승인 후 모든 기능을 이용하실 수 있습니다."
            : "가입 승인이 거절되었습니다.\n관리자에게 문의해주세요."}
        </Text>
      </View>
      <Pressable
        style={({ pressed }) => [styles.logoutBtn, pressed && { opacity: 0.8 }]}
        onPress={handleLogout}
      >
        <Feather name="log-out" size={16} color={Colors.light.danger} />
        <Text style={styles.logoutText}>로그아웃</Text>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    backgroundColor: Colors.light.background,
    paddingHorizontal: 24,
  },
  card: {
    borderRadius: 20,
    padding: 36,
    alignItems: "center",
    width: "100%",
    maxWidth: 360,
  },
  title: {
    fontSize: 22,
    fontFamily: "Inter_700Bold",
    color: Colors.light.text,
    marginTop: 20,
    marginBottom: 10,
  },
  desc: {
    fontSize: 14,
    fontFamily: "Inter_400Regular",
    color: Colors.light.textSecondary,
    textAlign: "center",
    lineHeight: 22,
  },
  logoutBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    marginTop: 24,
    paddingHorizontal: 20,
    paddingVertical: 12,
    borderRadius: 10,
    backgroundColor: Colors.light.dangerBg,
  },
  logoutText: {
    fontSize: 14,
    fontFamily: "Inter_600SemiBold",
    color: Colors.light.danger,
  },
});
