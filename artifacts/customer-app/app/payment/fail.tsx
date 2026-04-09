import React from "react";
import { StyleSheet, Text, View, Pressable } from "react-native";
import { router, useLocalSearchParams } from "expo-router";
import { Feather } from "@expo/vector-icons";

const PRIMARY = "#2DB25E";

export default function PaymentFailScreen() {
  const params = useLocalSearchParams<{
    code?: string;
    message?: string;
    orderId?: string;
  }>();

  const errorCode = params.code ?? "";
  const errorMessage = params.message ?? "알 수 없는 오류가 발생했습니다.";

  return (
    <View style={s.root}>
      <View style={s.iconWrap}>
        <Feather name="x-circle" size={56} color="#FF3B5C" />
      </View>
      <Text style={s.title}>결제가 취소됐습니다</Text>
      <Text style={s.msg}>{errorMessage}</Text>
      {errorCode ? <Text style={s.code}>오류 코드: {errorCode}</Text> : null}

      <Pressable style={s.btn} onPress={() => router.back()}>
        <Text style={s.btnTxt}>돌아가기</Text>
      </Pressable>

      <Pressable onPress={() => router.replace("/(tabs)/reservations" as any)}>
        <Text style={s.link}>예약 목록으로 이동</Text>
      </Pressable>
    </View>
  );
}

const s = StyleSheet.create({
  root: {
    flex: 1, alignItems: "center", justifyContent: "center",
    backgroundColor: "#fff", padding: 32, gap: 14,
  },
  iconWrap: { marginBottom: 8 },
  title: { fontSize: 22, fontWeight: "700", color: "#1A1A1A", textAlign: "center" },
  msg: { fontSize: 15, color: "#666", textAlign: "center", lineHeight: 22 },
  code: { fontSize: 12, color: "#AAAAAA" },
  btn: {
    marginTop: 16, backgroundColor: PRIMARY, borderRadius: 12,
    paddingVertical: 14, paddingHorizontal: 40,
  },
  btnTxt: { color: "#fff", fontSize: 15, fontWeight: "700" },
  link: {
    fontSize: 14, color: "#888",
    textDecorationLine: "underline", marginTop: 4,
  },
});
