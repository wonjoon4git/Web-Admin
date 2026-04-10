import React, { useEffect, useRef } from "react";
import { ActivityIndicator, StyleSheet, Text, View } from "react-native";
import { useLocalSearchParams } from "expo-router";

const PRIMARY = "#2DB25E";

export default function PaymentCheckoutScreen() {
  const params = useLocalSearchParams<{
    clientKey?: string;
    orderId?: string;
    amount?: string;
    orderName?: string;
    customerName?: string;
    successUrl?: string;
    failUrl?: string;
  }>();

  const launched = useRef(false);

  useEffect(() => {
    if (launched.current) return;
    launched.current = true;

    const { clientKey, orderId, amount, orderName, customerName, successUrl, failUrl } = params;

    if (!clientKey || !orderId || !amount || !successUrl || !failUrl) {
      window.close();
      return;
    }

    function loadTossAndPay() {
      const win = window as any;
      if (win.TossPayments) {
        runPayment(win.TossPayments);
        return;
      }
      const script = document.createElement("script");
      script.src = "https://js.tosspayments.com/v1";
      script.onload = () => runPayment(win.TossPayments);
      script.onerror = () => {
        window.close();
      };
      document.head.appendChild(script);
    }

    function runPayment(TossPayments: any) {
      try {
        const tossPayments = TossPayments(clientKey);
        tossPayments.requestPayment("카드", {
          amount: Number(amount),
          orderId,
          orderName: orderName ?? "수선 서비스",
          customerName: customerName ?? "고객",
          successUrl,
          failUrl,
        });
      } catch {
        window.close();
      }
    }

    loadTossAndPay();
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <View style={s.root}>
      <ActivityIndicator size="large" color={PRIMARY} />
      <Text style={s.msg}>결제 페이지를 불러오는 중...</Text>
    </View>
  );
}

const s = StyleSheet.create({
  root: { flex: 1, alignItems: "center", justifyContent: "center", backgroundColor: "#fff", gap: 16 },
  msg: { fontSize: 15, color: "#666" },
});
