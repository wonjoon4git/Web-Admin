import React, { useEffect, useRef, useState } from "react";
import { ActivityIndicator, StyleSheet, Text, View } from "react-native";
import { router, useLocalSearchParams } from "expo-router";
import { Feather } from "@expo/vector-icons";
import { getOrigin } from "@/lib/api";

const PRIMARY = "#2DB25E";
const PARAM_WAIT_MS = 5000;
const CONFIRM_TIMEOUT_MS = 20000;

export default function PaymentSuccessScreen() {
  const params = useLocalSearchParams<{
    paymentKey?: string;
    orderId?: string;
    amount?: string;
  }>();

  const [status, setStatus] = useState<"loading" | "success" | "error">("loading");
  const [errorMsg, setErrorMsg] = useState("");
  const confirmed = useRef(false);

  const paymentKey = params.paymentKey;
  const orderId = params.orderId;
  const amount = params.amount;

  useEffect(() => {
    if (confirmed.current) return;

    if (!paymentKey || !orderId || !amount) {
      const t = setTimeout(() => {
        if (!confirmed.current) {
          confirmed.current = true;
          setErrorMsg("결제 정보가 올바르지 않습니다. 잠시 후 다시 시도해주세요.");
          setStatus("error");
        }
      }, PARAM_WAIT_MS);
      return () => clearTimeout(t);
    }

    confirmed.current = true;
    console.log("[PaymentSuccess] params ok:", { paymentKey: paymentKey.slice(0, 8) + "...", orderId, amount });

    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), CONFIRM_TIMEOUT_MS);

    (async () => {
      try {
        const origin = getOrigin();
        console.log("[PaymentSuccess] confirm →", origin + "/api/public/toss/confirm");

        const res = await fetch(`${origin}/api/public/toss/confirm`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            paymentKey,
            orderId,
            amount: Number(amount),
          }),
          signal: controller.signal,
        });

        clearTimeout(timeout);

        const data = await res.json() as {
          success?: boolean;
          reservationId?: number;
          error?: string;
          code?: string;
        };

        console.log("[PaymentSuccess] confirm result:", res.status, data);

        if (!res.ok || !data.success) {
          setErrorMsg(data.error ?? "결제 확인에 실패했습니다.");
          setStatus("error");
          return;
        }

        setStatus("success");

        setTimeout(() => {
          if (data.reservationId) {
            router.replace(`/reservation/${data.reservationId}` as any);
          } else {
            router.replace("/(tabs)/reservations" as any);
          }
        }, 2000);
      } catch (e: any) {
        clearTimeout(timeout);
        console.error("[PaymentSuccess] fetch error:", e?.name, e?.message);
        if (e?.name === "AbortError") {
          setErrorMsg("결제 서버 응답 시간이 초과됐습니다.\n예약 목록에서 결제 상태를 확인해주세요.");
        } else {
          setErrorMsg("네트워크 오류가 발생했습니다.\n예약 목록에서 결제 상태를 확인해주세요.");
        }
        setStatus("error");
      }
    })();
  }, [paymentKey, orderId, amount]);

  return (
    <View style={s.root}>
      {status === "loading" && (
        <>
          <ActivityIndicator size="large" color={PRIMARY} />
          <Text style={s.msg}>
            {paymentKey ? "결제를 확인하는 중입니다..." : "결제 정보를 불러오는 중..."}
          </Text>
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
