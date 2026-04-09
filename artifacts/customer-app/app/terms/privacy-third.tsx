import React from "react";
import { ScrollView, StyleSheet, Text, View } from "react-native";
import { router } from "expo-router";
import { AppHeader } from "@/components/AppHeader";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useResponsive } from "@/lib/responsive";
import { hs, vs } from "@/lib/scale";

const THIRD_PARTIES = [
  {
    recipient: "전문가(업장)",
    items: "이름, 연락처, 주소, 수선 요청 내용",
    purpose: "수선 서비스 제공, 수거·방문·접수 처리",
    retention: "거래 종료 후 관련 법령상 보존기간",
  },
  {
    recipient: "결제대행사 (토스페이먼츠 등)",
    items: "결제수단 정보, 거래금액, 거래내역",
    purpose: "결제 처리, 에스크로 보관, 정산, 환불",
    retention: "관련 법령상 보존기간",
  },
  {
    recipient: "수거·배송 관련 사업자",
    items: "이름, 연락처, 수거지 주소",
    purpose: "수선물품 수거 및 반환",
    retention: "거래 종료 후 관련 법령상 보존기간",
  },
];

export default function TermsPrivacyThirdScreen() {
  const insets = useSafeAreaInsets();
  const { isDesktop } = useResponsive();

  return (
    <View style={[s.root, { paddingTop: insets.top }, isDesktop && s.deskBg]}>
      <AppHeader title="개인정보 제3자 제공 동의" onBack={() => router.back()} />
      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={isDesktop ? s.deskScrollContent : s.content}
      >
        <View style={isDesktop ? s.deskCard : undefined}>
          <Text style={s.meta}>시행일자: 2026년 4월 9일</Text>
          <Text style={s.meta}>상호: 수선집 · 대표: 김성진 · 사업자등록번호: 770-04-03725</Text>
          <View style={s.divider} />

          <Text style={s.intro}>
            회사는 원활한 서비스 제공을 위하여 필요한 경우 아래와 같이 최소한의 개인정보를
            제3자에게 제공합니다. 이용자는 동의를 거부할 수 있으며, 거부 시 예약·수거·결제 등
            일부 서비스 이용이 제한될 수 있습니다.
          </Text>

          <View style={s.divider} />

          {THIRD_PARTIES.map((tp) => (
            <View key={tp.recipient} style={s.card}>
              <Text style={s.cardTitle}>{tp.recipient}</Text>
              <View style={s.row}>
                <Text style={s.label}>제공 항목</Text>
                <Text style={s.value}>{tp.items}</Text>
              </View>
              <View style={s.row}>
                <Text style={s.label}>제공 목적</Text>
                <Text style={s.value}>{tp.purpose}</Text>
              </View>
              <View style={s.row}>
                <Text style={s.label}>보유기간</Text>
                <Text style={s.value}>{tp.retention}</Text>
              </View>
            </View>
          ))}

          <View style={s.divider} />

          <View style={s.section}>
            <Text style={s.secTitle}>동의 거부 권리</Text>
            <Text style={s.secBody}>
              이용자는 개인정보 제3자 제공에 대한 동의를 거부할 권리가 있습니다.
              다만 동의 거부 시 수선 서비스 예약, 수거, 결제 등 서비스의 이용이 제한될 수 있습니다.
            </Text>
          </View>

          <View style={s.section}>
            <Text style={s.secTitle}>개인정보 보호</Text>
            <Text style={s.secBody}>
              회사는 개인정보 보호법 등 관련 법령에 따라 개인정보를 안전하게 관리하며,
              제공받는 제3자가 개인정보를 안전하게 보호하도록 필요한 조치를 취합니다.
            </Text>
          </View>
        </View>
      </ScrollView>
    </View>
  );
}

const s = StyleSheet.create({
  root: { flex: 1, backgroundColor: "#fff" },
  deskBg: { backgroundColor: "#F0F2F5" },
  content: { padding: hs(20), paddingBottom: vs(40) },
  deskScrollContent: { alignItems: "center", paddingVertical: 32, paddingHorizontal: 24, flexGrow: 1 },
  deskCard: { width: "100%", maxWidth: 720, backgroundColor: "#fff", borderRadius: 12, padding: 32, shadowColor: "#000", shadowOpacity: 0.06, shadowRadius: 8, shadowOffset: { width: 0, height: 2 } },
  meta: { fontSize: 12, color: "#888", marginBottom: 2 },
  divider: { height: 1, backgroundColor: "#EFEFEF", marginVertical: vs(16) },
  intro: { fontSize: 13, color: "#444", lineHeight: 22 },
  card: { borderWidth: 1, borderColor: "#E8E8E8", borderRadius: 10, marginBottom: vs(12), overflow: "hidden" },
  cardTitle: { fontSize: 13, fontWeight: "700", color: "#fff", backgroundColor: "#2DB25E", paddingHorizontal: hs(14), paddingVertical: vs(8) },
  row: { flexDirection: "row", paddingHorizontal: hs(14), paddingVertical: vs(8), borderTopWidth: 1, borderTopColor: "#F0F0F0" },
  label: { fontSize: 12, fontWeight: "600", color: "#666", width: hs(60), flexShrink: 0 },
  value: { fontSize: 12, color: "#333", flex: 1, lineHeight: 18 },
  section: { marginBottom: vs(16) },
  secTitle: { fontSize: 14, fontWeight: "700", color: "#111", marginBottom: vs(6) },
  secBody: { fontSize: 13, color: "#444", lineHeight: 22 },
});
