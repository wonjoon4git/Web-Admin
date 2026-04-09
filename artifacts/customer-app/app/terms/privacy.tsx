import React from "react";
import { ScrollView, StyleSheet, Text, View } from "react-native";
import { router } from "expo-router";
import { AppHeader } from "@/components/AppHeader";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useResponsive } from "@/lib/responsive";
import { hs, vs } from "@/lib/scale";

const ITEMS = [
  {
    category: "회원가입",
    items: "이메일(ID), 비밀번호, 이름, 휴대폰번호",
    purpose: "이용자 식별, 회원 서비스 제공, 중요 고지사항 전달, 문의 대응",
    retention: "회원탈퇴 후 5일까지 또는 관련 법령상 보존기간",
  },
  {
    category: "예약·접수",
    items: "주소, 수선 대상 정보, 사진, 요청사항",
    purpose: "상담, 견적, 수거, 방문, 접수, 분쟁 대응",
    retention: "거래 종료 후 관련 법령 또는 내부 기준에 따른 기간",
  },
  {
    category: "결제·정산",
    items: "결제수단 정보, 거래내역, 환불정보",
    purpose: "결제 처리, 에스크로 보관, 정산, 환불, 전자금융거래 기록 보관",
    retention: "관련 법령상 보존기간",
  },
  {
    category: "전문가 등록",
    items: "사업자정보, 계좌정보, 업장정보",
    purpose: "입점 심사, 계약 이행, 정산, 고객 응대",
    retention: "계약 종료 후 관련 법령상 보존기간",
  },
];

export default function TermsPrivacyScreen() {
  const insets = useSafeAreaInsets();
  const { isDesktop } = useResponsive();

  return (
    <View style={[s.root, { paddingTop: insets.top }, isDesktop && s.deskBg]}>
      <AppHeader title="개인정보 수집 및 이용 동의" onBack={() => router.back()} />
      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={isDesktop ? s.deskScrollContent : s.content}
      >
        <View style={isDesktop ? s.deskCard : undefined}>
          <Text style={s.meta}>시행일자: 2026년 4월 9일</Text>
          <Text style={s.meta}>상호: 수선집 · 대표: 김성진 · 사업자등록번호: 770-04-03725</Text>
          <View style={s.divider} />

          <Text style={s.intro}>
            회사는 서비스 제공을 위하여 필요한 최소한의 범위 내에서 개인정보를 수집·이용합니다.
            회원은 아래 사항을 확인하고 동의할 수 있으며, 필수 항목에 대한 동의를 거부하는 경우
            회원가입 또는 일부 서비스 이용이 제한될 수 있습니다.
          </Text>

          <View style={s.divider} />

          {ITEMS.map((item) => (
            <View key={item.category} style={s.card}>
              <Text style={s.cardTitle}>{item.category}</Text>
              <View style={s.row}>
                <Text style={s.label}>수집 항목</Text>
                <Text style={s.value}>{item.items}</Text>
              </View>
              <View style={s.row}>
                <Text style={s.label}>이용 목적</Text>
                <Text style={s.value}>{item.purpose}</Text>
              </View>
              <View style={[s.row, s.lastRow]}>
                <Text style={s.label}>보유기간</Text>
                <Text style={s.value}>{item.retention}</Text>
              </View>
            </View>
          ))}

          <View style={s.divider} />

          <View style={s.section}>
            <Text style={s.secTitle}>동의 거부 권리</Text>
            <Text style={s.secBody}>
              이용자는 개인정보 수집 및 이용에 대한 동의를 거부할 권리가 있습니다.
              다만 필수 항목 동의 거부 시 회원가입, 예약, 결제 등 일부 서비스 이용이 제한될 수 있습니다.
            </Text>
          </View>

          <View style={s.section}>
            <Text style={s.secTitle}>개인정보 보호</Text>
            <Text style={s.secBody}>
              회사는 개인정보 보호법 등 관련 법령에 따라 개인정보를 안전하게 관리하며,
              세부 사항은 별도의 개인정보처리방침에 따릅니다.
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
  lastRow: {},
  label: { fontSize: 12, fontWeight: "600", color: "#666", width: hs(60), flexShrink: 0 },
  value: { fontSize: 12, color: "#333", flex: 1, lineHeight: 18 },
  section: { marginBottom: vs(16) },
  secTitle: { fontSize: 14, fontWeight: "700", color: "#111", marginBottom: vs(6) },
  secBody: { fontSize: 13, color: "#444", lineHeight: 22 },
});
