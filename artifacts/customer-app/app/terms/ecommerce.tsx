import React from "react";
import { ScrollView, StyleSheet, Text, View } from "react-native";
import { router } from "expo-router";
import { AppHeader } from "@/components/AppHeader";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useResponsive } from "@/lib/responsive";
import { hs, vs } from "@/lib/scale";

const SECTIONS = [
  {
    title: "제1조(목적)",
    body: "이 약관은 수선집이 제공하는 전자지급결제대행, 에스크로 보관, 정산 관련 서비스 이용에 관한 기본적인 사항을 정함을 목적으로 합니다.",
  },
  {
    title: "제2조(용어의 정의)",
    body: `① "전자금융거래"란 회사가 전자적 장치를 통하여 전자금융 서비스를 제공하고 이용자가 비대면·자동화된 방식으로 이를 이용하는 거래를 의미합니다.\n\n② "전자지급결제대행서비스"란 이용자의 결제정보를 송수신하거나 결제 및 정산을 대행·매개하는 서비스를 의미합니다.\n\n③ "에스크로"란 이용자가 결제한 대금을 일정 조건 충족 시까지 보관하는 구조를 의미합니다.`,
  },
  {
    title: "제3조(약관의 명시 및 변경)",
    body: `① 회사는 이용자가 전자금융거래 서비스를 이용하기 전에 본 약관을 앱 또는 웹사이트에 게시합니다.\n\n② 회사가 약관을 변경할 경우 시행일 1개월 전에 공지합니다. 다만 법령 개정 등 긴급한 경우 예외로 할 수 있습니다.`,
  },
  {
    title: "제4조(서비스의 내용)",
    body: `① 회사가 제공하는 전자금융거래 서비스는 결제요청, 이용자 결제, 결제 확인, 에스크로 보관, 수선완료 후 정산 등과 관련된 업무를 포함합니다.\n\n② 회사는 결제대행사 또는 금융기관과의 제휴를 통해 서비스 일부를 제공할 수 있습니다.`,
  },
  {
    title: "제5조(이용시간)",
    body: "회사는 연중무휴 1일 24시간 전자금융거래 서비스를 제공하기 위해 노력합니다. 다만 금융기관, 카드사, 결제대행사, 시스템 점검 등에 따라 일부 시간 이용이 제한될 수 있습니다.",
  },
  {
    title: "제6조(거래지시의 철회)",
    body: `① 이용자는 지급 효력이 발생하기 전까지 거래지시를 철회할 수 있습니다.\n\n② 지급 효력이 발생한 이후의 취소 및 환불은 이용약관, 관련 법령, 개별 거래 조건에 따릅니다.`,
  },
  {
    title: "제7조(오류의 정정)",
    body: "이용자는 전자금융거래에 오류가 있음을 안 경우 회사에 정정을 요구할 수 있으며, 회사는 이를 조사하여 처리 결과를 안내합니다.",
  },
  {
    title: "제8조(회사의 책임)",
    body: `① 회사는 접근매체의 위조·변조, 거래지시 전달 과정의 사고, 전산 침입에 따른 부정 사용 등 관련 법령이 정한 사유에 대해 책임을 부담합니다.\n\n② 다만 이용자의 고의·중과실로 인한 손해, 비밀번호 노출, 제3자에 대한 접근매체 양도 등은 책임이 제한될 수 있습니다.`,
  },
  {
    title: "제9조(에스크로 및 정산)",
    body: `① 수거완료 단계에서 전문가가 결제요청을 하면 이용자는 앱에서 결제를 진행할 수 있습니다.\n\n② 결제 완료 후 대금은 에스크로 방식으로 보관될 수 있으며, 회사는 수선완료 또는 이에 준하는 조건 충족 시 전문가에게 정산합니다.\n\n③ 분쟁, 환불 요청, 카드사 승인 취소, 법령상 사유가 있는 경우 회사는 정산을 유보할 수 있습니다.`,
  },
  {
    title: "제10조(분쟁처리)",
    body: `① 이용자는 회사의 고객문의 채널을 통해 전자금융거래 관련 의견, 불만, 손해배상 청구를 할 수 있습니다.\n\n② 회사는 접수일로부터 합리적인 기간 내에 조사 또는 처리 결과를 안내합니다.`,
  },
  {
    title: "제11조(준거법 및 관할)",
    body: `① 이 약관에 정하지 아니한 사항은 전자금융거래법, 전자상거래 등에서의 소비자보호에 관한 법률 등 관련 법령을 따릅니다.\n\n② 관할법원은 민사소송법이 정한 바에 따릅니다.`,
  },
];

export default function TermsEcommerceScreen() {
  const insets = useSafeAreaInsets();
  const { isDesktop } = useResponsive();

  return (
    <View style={[s.root, { paddingTop: insets.top }, isDesktop && s.deskBg]}>
      <AppHeader title="전자금융거래 기본약관" onBack={() => router.back()} />
      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={isDesktop ? s.deskScrollContent : s.content}
      >
        <View style={isDesktop ? s.deskCard : undefined}>
          <Text style={s.meta}>시행일자: 2026년 4월 9일</Text>
          <Text style={s.meta}>상호: 수선집 · 대표: 김성진 · 사업자등록번호: 770-04-03725</Text>
          <View style={s.divider} />
          {SECTIONS.map((sec) => (
            <View key={sec.title} style={s.section}>
              <Text style={s.secTitle}>{sec.title}</Text>
              <Text style={s.secBody}>{sec.body}</Text>
            </View>
          ))}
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
  section: { marginBottom: vs(20) },
  secTitle: { fontSize: 14, fontWeight: "700", color: "#111", marginBottom: vs(6) },
  secBody: { fontSize: 13, color: "#444", lineHeight: 22 },
});
