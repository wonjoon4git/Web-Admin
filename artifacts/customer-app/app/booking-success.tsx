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
        <View style={deskStyles.centerWrap}>
          <View style={deskStyles.card}>
            <View style={deskStyles.topRow}>
              <View style={deskStyles.iconCircle}>
                <Feather name="check-circle" size={56} color={PRIMARY} />
              </View>
              <Image
                source={require("../assets/images/mascot-booking-complete.png")}
                style={deskStyles.mascot}
                resizeMode="contain"
              />
            </View>
            <Text style={deskStyles.title}>예약 신청이 완료되었습니다</Text>
            <Text style={deskStyles.subtitle}>
              전문가가 예약을 확인 중입니다.{"\n"}예약이 확정되면 알림으로 안내드릴게요.
            </Text>
            <View style={deskStyles.infoBox}>
              <Feather name="info" size={15} color="#2DB25E" />
              <Text style={deskStyles.infoText}>예약 확정 여부는 알림 탭과 예약 내역에서 확인할 수 있어요.</Text>
            </View>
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
  centerWrap: {
    flex: 1,
    justifyContent: "center",
    paddingVertical: 40,
  },
  card: {
    backgroundColor: "#fff",
    borderRadius: 24,
    padding: 52,
    maxWidth: 720,
    width: "100%",
    alignSelf: "center",
    borderWidth: 1,
    borderColor: "#EBEBEB",
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.06,
    shadowRadius: 20,
    elevation: 4,
  },
  topRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: 32,
  },
  iconCircle: {
    width: 112,
    height: 112,
    borderRadius: 56,
    backgroundColor: "#E8F7EE",
    alignItems: "center",
    justifyContent: "center",
  },
  mascot: {
    width: 200,
    height: 180,
  },
  title: {
    fontSize: 28,
    fontWeight: "800",
    color: "#1A1A1A",
    marginBottom: 12,
    letterSpacing: -0.5,
  },
  subtitle: {
    fontSize: 16,
    color: "#666",
    lineHeight: 26,
    marginBottom: 24,
  },
  infoBox: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 8,
    backgroundColor: "#F0FAF4",
    borderRadius: 12,
    padding: 16,
    marginBottom: 36,
  },
  infoText: {
    flex: 1,
    fontSize: 14,
    color: "#2D7A4F",
    lineHeight: 22,
  },
  btnRow: {
    flexDirection: "row",
    gap: 14,
    width: "100%",
  },
  secondaryBtn: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
    height: 54,
    borderRadius: 14,
    borderWidth: 1.5,
    borderColor: PRIMARY,
    backgroundColor: "#fff",
  },
  secondaryBtnText: {
    fontSize: 15,
    fontWeight: "700",
    color: PRIMARY,
  },
  primaryBtn: {
    flex: 1,
    height: 54,
    borderRadius: 14,
    backgroundColor: PRIMARY,
    alignItems: "center",
    justifyContent: "center",
  },
  primaryBtnText: {
    fontSize: 15,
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
