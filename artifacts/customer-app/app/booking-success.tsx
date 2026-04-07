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
import { useResponsive, CONTENT_MAX_WIDTH } from "@/lib/responsive";

const PRIMARY = "#2DB25E";

export default function BookingSuccessScreen() {
  const insets = useSafeAreaInsets();
  const { isDesktop } = useResponsive();

  const innerStyle = isDesktop
    ? { flex: 1, alignSelf: "center" as const, width: "100%", maxWidth: CONTENT_MAX_WIDTH, justifyContent: "space-between" as const }
    : { flex: 1 as const };

  return (
    <View style={[styles.container, { paddingTop: isDesktop ? 0 : insets.top, paddingBottom: isDesktop ? 0 : insets.bottom + vs(24) }]}>
      <View style={innerStyle}>
        {isDesktop && <View style={{ height: 40 }} />}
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
