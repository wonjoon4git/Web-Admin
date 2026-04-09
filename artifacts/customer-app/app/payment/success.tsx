import React, { useCallback, useEffect, useRef, useState } from "react";
import { ActivityIndicator, Pressable, StyleSheet, Text, View } from "react-native";
import { router, useLocalSearchParams } from "expo-router";
import { Feather } from "@expo/vector-icons";
import { getOrigin } from "@/lib/api";

const PRIMARY = "#2DB25E";
const PARAM_WAIT_MS = 5000;
const CONFIRM_TIMEOUT_MS = 20000;

type Status = "loading" | "checking" | "success" | "no_payment" | "error";

export default function PaymentSuccessScreen() {
  const params = useLocalSearchParams<{
    paymentKey?: string;
    orderId?: string;
    amount?: string;
  }>();

  const [status, setStatus] = useState<Status>("loading");
  const [errorMsg, setErrorMsg] = useState("");
  const [reservationId, setReservationId] = useState<number | null>(null);
  const [showManualBtn, setShowManualBtn] = useState(false);
  const autoConfirmed = useRef(false);

  const paymentKey = params.paymentKey;
  const orderId = params.orderId;
  const amount = params.amount;

  const confirmPayment = useCallback(async () => {
    if (!paymentKey || !orderId || !amount) {
      setStatus("no_payment");
      return;
    }

    setStatus("checking");

    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), CONFIRM_TIMEOUT_MS);

    try {
      const origin = getOrigin();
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

      if (!res.ok || !data.success) {
        const code = data.code ?? "";
        if (
          res.status === 404 ||
          code === "NOT_FOUND" ||
          code === "ALREADY_PROCESSED" ||
          code === "PAYMENT_NOT_FOUND"
        ) {
          setStatus("no_payment");
        } else {
          setErrorMsg(data.error ?? "결제 확인에 실패했습니다.");
          setStatus("error");
        }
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
    } catch (e: any) {
      clearTimeout(timeout);
      if (e?.name === "AbortError") {
        setErrorMsg("결제 서버 응답 시간이 초과됐습니다.\n예약 목록에서 결제 상태를 확인해주세요.");
      } else {
        setErrorMsg("네트워크 오류가 발생했습니다.\n예약 목록에서 결제 상태를 확인해주세요.");
      }
      setStatus("error");
    }
  }, [paymentKey, orderId, amount]);

  useEffect(() => {
    if (autoConfirmed.current) return;

    if (!paymentKey || !orderId || !amount) {
      const t = setTimeout(() => {
        if (!autoConfirmed.current) {
          autoConfirmed.current = true;
          setStatus("no_payment");
        }
      }, PARAM_WAIT_MS);
      return () => clearTimeout(t);
    }

    autoConfirmed.current = true;
    confirmPayment();
  }, [paymentKey, orderId, amount, confirmPayment]);

  useEffect(() => {
    if (status !== "loading" && status !== "checking") return;
    const t = setTimeout(() => setShowManualBtn(true), 3000);
    return () => clearTimeout(t);
  }, [status]);

  const isChecking = status === "loading" || status === "checking";

  return (
    <View style={s.root}>
      {isChecking && (
        <>
          <ActivityIndicator size="large" color={PRIMARY} />
          <Text style={s.msg}>
            {status === "checking" ? "결제를 확인하는 중입니다..." : "결제 정보를 불러오는 중..."}
          </Text>
          {showManualBtn && (
            <Pressable
              style={s.manualBtn}
              onPress={confirmPayment}
            >
              <Feather name="refresh-cw" size={15} color="#fff" style={{ marginRight: 6 }} />
              <Text style={s.manualBtnTxt}>결제 확인</Text>
            </Pressable>
          )}
        </>
      )}

      {status === "success" && (
        <>
          <View style={s.iconWrap}>
            <Feather name="check-circle" size={56} color={PRIMARY} />
          </View>
          <Text style={s.title}>결제가 완료됐습니다!</Text>
          <Text style={s.msg}>
            에스크로로 안전하게 보관됩니다.{"\n"}예약 상세 페이지로 이동 중...
          </Text>
        </>
      )}

      {status === "no_payment" && (
        <>
          <View style={s.iconWrap}>
            <Feather name="alert-circle" size={56} color="#FF9500" />
          </View>
          <Text style={[s.title, { color: "#FF9500" }]}>결제 정보가 없습니다</Text>
          <Text style={s.msg}>
            결제 정보를 확인할 수 없습니다.{"\n"}결제가 완료되지 않았거나 이미 처리된 요청입니다.
          </Text>
          <Pressable style={s.manualBtn} onPress={confirmPayment}>
            <Feather name="refresh-cw" size={15} color="#fff" style={{ marginRight: 6 }} />
            <Text style={s.manualBtnTxt}>다시 확인</Text>
          </Pressable>
          <Text
            style={s.link}
            onPress={() => router.replace("/(tabs)/reservations" as any)}
          >
            예약 목록으로 돌아가기
          </Text>
        </>
      )}

      {status === "error" && (
        <>
          <View style={s.iconWrap}>
            <Feather name="x-circle" size={56} color="#FF3B5C" />
          </View>
          <Text style={[s.title, { color: "#FF3B5C" }]}>결제 확인 실패</Text>
          <Text style={s.msg}>{errorMsg}</Text>
          <Pressable style={[s.manualBtn, { backgroundColor: "#FF3B5C" }]} onPress={confirmPayment}>
            <Feather name="refresh-cw" size={15} color="#fff" style={{ marginRight: 6 }} />
            <Text style={s.manualBtnTxt}>다시 시도</Text>
          </Pressable>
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
    marginTop: 4, fontSize: 15, color: PRIMARY,
    fontWeight: "600", textDecorationLine: "underline",
  },
  manualBtn: {
    flexDirection: "row",
    alignItems: "center",
    marginTop: 8,
    backgroundColor: PRIMARY,
    borderRadius: 12,
    paddingVertical: 13,
    paddingHorizontal: 28,
  },
  manualBtnTxt: { color: "#fff", fontSize: 15, fontWeight: "700" },
});
