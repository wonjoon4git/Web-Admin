import React, { useEffect } from "react";
import { StyleSheet, Text, View } from "react-native";
import { router, useLocalSearchParams } from "expo-router";
import { Feather } from "@expo/vector-icons";

const PRIMARY = "#2DB25E";

export default function PaymentResultScreen() {
  const params = useLocalSearchParams<{
    success?: string;
    reservationId?: string;
    error?: string;
    code?: string;
  }>();

  const isSuccess = params.success === "1";
  const reservationId = params.reservationId;
  const errorMsg = params.error ?? "결제에 실패했습니다.";
  const code = params.code;

  useEffect(() => {
    if (!isSuccess) return;
    const t = setTimeout(() => {
      if (reservationId) {
        router.replace(`/reservation/${reservationId}` as any);
      } else {
        router.replace("/(tabs)/reservations" as any);
      }
    }, 2000);
    return () => clearTimeout(t);
  }, [isSuccess, reservationId]);

  return (
    <View style={s.root}>
      {isSuccess ? (
        <>
          <View style={s.iconWrap}>
            <Feather name="check-circle" size={56} color={PRIMARY} />
          </View>
          <Text style={s.title}>결제가 완료됐습니다!</Text>
          <Text style={s.msg}>에스크로로 안전하게 보관됩니다.{"\n"}예약 상세 페이지로 이동 중...</Text>
        </>
      ) : (
        <>
          <View style={s.iconWrap}>
            <Feather name="x-circle" size={56} color="#FF3B5C" />
          </View>
          <Text style={[s.title, { color: "#FF3B5C" }]}>
            {code === "PAY_PROCESS_CANCELED" ? "결제가 취소됐습니다" : "결제 확인 실패"}
          </Text>
          <Text style={s.msg}>{errorMsg}</Text>
          <Text
            style={s.link}
            onPress={() => router.replace("/(tabs)/reservations" as any)}
          >
            예약 목록으로 돌아가기
          </Text>
        </>
      )}
    </View>
  );
}

const s = StyleSheet.create({
  root: {
    flex: 1, alignItems: "center", justifyContent: "center",
    backgroundColor: "#fff", padding: 32, gap: 16,
  },
  iconWrap: { marginBottom: 8 },
  title: { fontSize: 22, fontWeight: "700", color: "#1A1A1A", textAlign: "center" },
  msg: { fontSize: 15, color: "#666", textAlign: "center", lineHeight: 22 },
  link: {
    marginTop: 12, fontSize: 15, color: PRIMARY,
    fontWeight: "600", textDecorationLine: "underline",
  },
});
