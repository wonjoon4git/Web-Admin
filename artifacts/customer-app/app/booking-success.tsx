import React from "react";
import {
  View,
  Text,
  StyleSheet,
  Pressable,
  Image,
} from "react-native";
import { router } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { ms, hs, vs } from "@/lib/scale";
import { useResponsive } from "@/lib/responsive";
import { DesktopShell } from "@/components/desktop/DesktopShell";
import { Feather } from "@expo/vector-icons";

const PRIMARY = "#2DB25E";

export default function BookingSuccessScreen() {
  const insets = useSafeAreaInsets();
  const { isDesktop } = useResponsive();

  if (isDesktop) {
    return (
      <DesktopShell backgroundColor="#F5F6F8">
        <View style={deskStyles.card}>
          <View style={deskStyles.iconCircle}>
            <Feather name="check-circle" size={48} color={PRIMARY} />
          </View>
          <Text style={deskStyles.title}>예약 신청이 완료되었습니다</Text>
          <Text style={deskStyles.subtitle}>
            전문가가 예약을 확인 중입니다.{"\n"}예약이 확정되면 알림으로 안내드릴게요.
          </Text>
          <Image
            source={require("../assets/images/mascot-booking-complete.png")}
            style={deskStyles.mascot}
            resizeMode="contain"
          />
          <View style={deskStyles.btnRow}>
            <Pressable
              style={deskStyles.secondaryBtn}
              onPress={() => router.replace("/(tabs)/reservations")}
            >
              <Feather name="calendar" size={15} color={PRIMARY} />
              <Text style={deskStyles.secondaryBtnText}>예약 내역 보기</Text>
            </Pressable>
            <Pressable
              style={deskStyles.primaryBtn}
              onPress={() => router.replace("/(tabs)")}
            >
              <Text style={deskStyles.primaryBtnText}>홈으로 돌아가기</Text>
            </Pressable>
          </View>
        </View>
      </DesktopShell>
    );
  }

  return (
    <View style={[styles.container, { paddingTop: insets.top, paddingBottom: insets.bottom + vs(24) }]}>
      <View style={{ flex: 1 }}>
        <View style={styles.body}>
          <View style={styles.illustrationWrap}>
            <Image
              source={require("../assets/images/mascot-booking-complete.png")}
              style={{ width: hs(180), height: vs(220) }}
              resizeMode="contain"
            />
          </View>

          <Text style={styles.title}>예약 신청이 완료되었습니다</Text>
          <Text style={styles.subtitle}>
            전문가가 예약을 확인 중입니다.{"\n"}예약이 확정되면 알림으로 안내드릴게요.
          </Text>
        </View>

        <View style={styles.footer}>
          <Pressable
            style={styles.homeBtn}
            onPress={() => router.replace("/(tabs)")}
          >
            <Text style={styles.homeBtnText}>돌아가기</Text>
          </Pressable>
        </View>
      </View>
    </View>
  );
}

const deskStyles = StyleSheet.create({
  card: {
    backgroundColor: "#fff",
    borderRadius: 24,
    padding: 48,
    alignItems: "center",
    maxWidth: 520,
    alignSelf: "center",
    borderWidth: 1,
    borderColor: "#EBEBEB",
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.06,
    shadowRadius: 20,
    elevation: 4,
  },
  iconCircle: {
    width: 96,
    height: 96,
    borderRadius: 48,
    backgroundColor: "#E8F7EE",
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 24,
  },
  title: {
    fontSize: 24,
    fontWeight: "800",
    color: "#1A1A1A",
    textAlign: "center",
    marginBottom: 12,
    letterSpacing: -0.5,
  },
  subtitle: {
    fontSize: 15,
    color: "#888",
    textAlign: "center",
    lineHeight: 24,
    marginBottom: 32,
  },
  mascot: {
    width: 180,
    height: 160,
    marginBottom: 36,
  },
  btnRow: {
    flexDirection: "row",
    gap: 12,
    width: "100%",
  },
  secondaryBtn: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
    height: 50,
    borderRadius: 14,
    borderWidth: 1.5,
    borderColor: PRIMARY,
    backgroundColor: "#fff",
  },
  secondaryBtnText: {
    fontSize: 14,
    fontWeight: "700",
    color: PRIMARY,
  },
  primaryBtn: {
    flex: 1,
    height: 50,
    borderRadius: 14,
    backgroundColor: PRIMARY,
    alignItems: "center",
    justifyContent: "center",
  },
  primaryBtnText: {
    fontSize: 14,
    fontWeight: "700",
    color: "#fff",
  },
});

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: "#fff",
    justifyContent: "space-between",
  },
  body: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: hs(32),
    gap: 0,
  },
  illustrationWrap: {
    marginBottom: vs(32),
  },
  title: {
    fontSize: ms(20),
    fontWeight: "800",
    color: "#1A1A1A",
    textAlign: "center",
    marginBottom: vs(12),
  },
  subtitle: {
    fontSize: ms(14),
    color: "#888",
    textAlign: "center",
    lineHeight: ms(22),
  },
  footer: {
    paddingHorizontal: hs(24),
    paddingBottom: vs(16),
  },
  homeBtn: {
    height: vs(54),
    backgroundColor: PRIMARY,
    borderRadius: hs(14),
    alignItems: "center",
    justifyContent: "center",
  },
  homeBtnText: {
    color: "#fff",
    fontSize: ms(16),
    fontWeight: "700",
  },
});
