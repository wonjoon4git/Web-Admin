import React from "react";
import { View, Text, ScrollView, StyleSheet, Pressable } from "react-native";
import { router } from "expo-router";
import type { Href } from "expo-router";
import { Feather } from "@expo/vector-icons";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useAuth } from "@/contexts/AuthContext";
import Colors from "@/constants/colors";

const C = Colors.light;

interface MenuItem {
  icon: React.ComponentProps<typeof Feather>["name"];
  label: string;
  route: Href;
  requiresAuth: boolean;
}

const MENU_ITEMS: MenuItem[] = [
  { icon: "user", label: "프로필 수정", route: "/my/profile", requiresAuth: true },
  { icon: "map-pin", label: "주소 관리", route: "/my/addresses", requiresAuth: true },
  { icon: "clock", label: "최근 본 전문가", route: "/my/recent-experts", requiresAuth: true },
  { icon: "star", label: "내 리뷰", route: "/my/reviews", requiresAuth: true },
  { icon: "message-circle", label: "채팅", route: "/chat/list", requiresAuth: true },
  { icon: "bell", label: "공지사항", route: "/my/notices", requiresAuth: false },
];

export default function MyScreen() {
  const insets = useSafeAreaInsets();
  const { token, user, logout } = useAuth();

  const handleMenuPress = (item: MenuItem) => {
    if (item.requiresAuth && !token) {
      router.push("/login");
    } else {
      router.push(item.route);
    }
  };

  return (
    <View style={[styles.container, { paddingTop: insets.top }]}>
      <View style={styles.header}>
        <Text style={styles.headerTitle}>MY</Text>
      </View>
      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.content}>
        {token && user ? (
          <View style={styles.profileCard}>
            <View style={styles.avatar}>
              <Feather name="user" size={32} color={C.primary} />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={styles.userName}>{user.name}</Text>
              <Text style={styles.userEmail}>{user.email}</Text>
            </View>
          </View>
        ) : (
          <View style={styles.loginCard}>
            <Text style={styles.loginPrompt}>로그인하고 수선 서비스를 이용해보세요</Text>
            <Pressable style={styles.loginBtn} onPress={() => router.push("/login")}>
              <Text style={styles.loginBtnText}>로그인</Text>
            </Pressable>
          </View>
        )}

        <View style={styles.menuSection}>
          {MENU_ITEMS.map((item) => (
            <Pressable
              key={item.label}
              style={styles.menuItem}
              onPress={() => handleMenuPress(item)}
            >
              <Feather name={item.icon} size={20} color={C.textSecondary} />
              <Text style={styles.menuLabel}>{item.label}</Text>
              <Feather name="chevron-right" size={18} color={C.textTertiary} />
            </Pressable>
          ))}
        </View>

        {token && (
          <Pressable style={styles.logoutBtn} onPress={logout}>
            <Text style={styles.logoutText}>로그아웃</Text>
          </Pressable>
        )}

        <View style={{ height: 40 }} />
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: C.background },
  header: {
    paddingHorizontal: 20,
    paddingVertical: 14,
    backgroundColor: C.surface,
    borderBottomWidth: 1,
    borderBottomColor: C.border,
  },
  headerTitle: { fontSize: 18, fontWeight: "700", color: C.text },
  content: { padding: 20 },
  profileCard: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: C.surface,
    borderRadius: 12,
    padding: 16,
    gap: 14,
    borderWidth: 1,
    borderColor: C.border,
    marginBottom: 20,
  },
  avatar: {
    width: 56,
    height: 56,
    borderRadius: 28,
    backgroundColor: C.primaryBg,
    alignItems: "center",
    justifyContent: "center",
  },
  userName: { fontSize: 17, fontWeight: "700", color: C.text },
  userEmail: { fontSize: 13, color: C.textSecondary, marginTop: 2 },
  loginCard: {
    backgroundColor: C.surface,
    borderRadius: 12,
    padding: 24,
    borderWidth: 1,
    borderColor: C.border,
    alignItems: "center",
    gap: 14,
    marginBottom: 20,
  },
  loginPrompt: { fontSize: 15, color: C.textSecondary, textAlign: "center" },
  loginBtn: {
    backgroundColor: C.primary,
    paddingHorizontal: 40,
    paddingVertical: 12,
    borderRadius: 8,
  },
  loginBtnText: { color: "#fff", fontWeight: "600", fontSize: 15 },
  menuSection: {
    backgroundColor: C.surface,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: C.border,
    overflow: "hidden",
  },
  menuItem: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 16,
    paddingVertical: 14,
    gap: 12,
    borderBottomWidth: 1,
    borderBottomColor: C.borderLight,
  },
  menuLabel: { flex: 1, fontSize: 15, color: C.text },
  logoutBtn: {
    marginTop: 20,
    alignItems: "center",
    paddingVertical: 14,
    backgroundColor: C.surface,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: C.border,
  },
  logoutText: { fontSize: 15, color: C.danger, fontWeight: "500" },
});
