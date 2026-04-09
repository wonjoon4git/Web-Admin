import React, { useEffect, useRef, useState } from "react";
import { ActivityIndicator, StyleSheet, Text, View } from "react-native";
import { router, useLocalSearchParams } from "expo-router";
import { Feather } from "@expo/vector-icons";
import { getOrigin } from "@/lib/api";

const PRIMARY = "#2DB25E";

export default function PaymentSuccessScreen() {
  const params = useLocalSearchParams<{
    paymentKey?: string;
    orderId?: string;
    amount?: string;
  }>();

  const [status, setStatus] = useState<"loading" | "success" | "error">("loading");
  const [errorMsg, setErrorMsg] = useState("");
  const [reservationId, setReservationId] = useState<number | null>(null);
  const confirmed = useRef(false);

  useEffect(() => {
    if (confirmed.current) return;
    confirmed.current = true;

    const { paymentKey, orderId, amount } = params;

    if (!paymentKey || !orderId || !amount) {
      setErrorMsg("결제 정보가 올바르지 않습니다.");
      setStatus("error");
      return;
    }

    (async () => {
      try {
        const res = await fetch(`${getOrigin()}/api/public/toss/confirm`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            paymentKey,
            orderId,
            amount: Number(amount),
          }),
        });
        const data = await res.json() as { success?: boolean; reservationId?: number; error?: string };
        if (!res.ok || !data.success) {
          setErrorMsg(data.error ?? "결제 확인에 실패했습니다.");
          setStatus("error");
          return;
        }
        setReservationId(data.reservationId ?? null);
        setStatus("success");

        setTimeout(() => {
          if (data.reservationId) {
            router.replace(`/reservation/${data.reservationId}` as any);
          } else {
            router.replace("/(tabs)/reservations" as any);
          }
        }, 2000);
      } catch {
        setErrorMsg("네트워크 오류가 발생했습니다.");
        setStatus("error");
      }
    })();
  }, []);

  return (
    <View style={s.root}>
      {status === "loading" && (
        <>
          <ActivityIndicator size="large" color={PRIMARY} />
          <Text style={s.msg}>결제를 확인하는 중입니다...</Text>
        </>
      )}

      {status === "success" && (
        <>
          <View style={s.iconWrap}>
            <Feather name="check-circle" size={56} color={PRIMARY} />
          </View>
          <Text style={s.title}>결제가 완료됐습니다!</Text>
          <Text style={s.msg}>에스크로로 안전하게 보관됩니다.{"\n"}예약 상세 페이지로 이동 중...</Text>
        </>
      )}

      {status === "error" && (
        <>
          <View style={s.iconWrap}>
            <Feather name="x-circle" size={56} color="#FF3B5C" />
          </View>
          <Text style={[s.title, { color: "#FF3B5C" }]}>결제 확인 실패</Text>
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
