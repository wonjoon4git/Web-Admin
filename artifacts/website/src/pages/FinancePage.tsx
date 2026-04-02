import { Scissors } from "lucide-react";
import { useLocation } from "wouter";

const PRIMARY = "#2DB25E";

export default function FinancePage() {
  const [, navigate] = useLocation();

  return (
    <div style={{ minHeight: "100vh", background: "#FAFAFA" }}>
      <header style={{
        position: "sticky", top: 0, zIndex: 50, background: "rgba(255,255,255,0.95)",
        backdropFilter: "blur(12px)", borderBottom: "1px solid #E5F0E8",
        boxShadow: "0 1px 3px rgba(0,0,0,0.06)",
      }}>
        <div style={{ maxWidth: 1100, margin: "0 auto", padding: "0 24px", display: "flex", alignItems: "center", height: 64 }}>
          <button
            onClick={() => navigate("/")}
            style={{ background: "none", border: "none", cursor: "pointer", display: "flex", alignItems: "center", gap: 10 }}
          >
            <div style={{ background: PRIMARY, borderRadius: 10, width: 36, height: 36, display: "flex", alignItems: "center", justifyContent: "center" }}>
              <Scissors size={20} color="white" />
            </div>
            <span style={{ fontWeight: 800, fontSize: 20, color: "#1A1A1A", letterSpacing: "-0.5px" }}>수선집</span>
          </button>
        </div>
      </header>

      <main style={{ maxWidth: 760, margin: "0 auto", padding: "56px 24px 80px" }}>
        <h1 style={{ fontSize: 28, fontWeight: 800, color: "#0F1A12", marginBottom: 8, letterSpacing: "-0.5px" }}>전자금융거래 이용약관</h1>
        <p style={{ fontSize: 14, color: "#888", marginBottom: 40 }}>최종 수정일: 2024년 1월 1일</p>

        {[
          {
            title: "제1조 (목적)",
            content: `이 약관은 수선집(이하 "회사")이 제공하는 전자금융거래 서비스를 이용자가 이용함에 있어 회사와 이용자 사이의 권리·의무 및 책임에 관한 사항을 규정함을 목적으로 합니다.`,
          },
          {
            title: "제2조 (용어의 정의)",
            content: `① "전자금융거래"란 회사가 전자적 장치를 통하여 제공하는 금융상품 및 서비스를 이용자가 비대면으로 이용하는 거래를 말합니다.\n② "접근매체"란 전자금융거래에서 거래지시를 하거나 이용자 및 거래 내용의 진실성과 정확성을 확보하기 위하여 사용되는 수단 또는 정보를 말합니다.\n③ "전자지급거래"란 이용자가 전자적 방법으로 자금을 이동하게 하는 전자금융거래를 말합니다.`,
          },
          {
            title: "제3조 (전자금융거래 서비스의 종류)",
            content: `회사가 제공하는 전자금융거래 서비스는 다음과 같습니다.\n\n① 신용카드 결제 서비스\n② 체크카드 결제 서비스\n③ 계좌이체 서비스\n④ 간편결제 서비스 (카카오페이, 네이버페이 등)\n⑤ 기타 회사가 정하는 전자금융거래 서비스`,
          },
          {
            title: "제4조 (이용자의 의무)",
            content: `① 이용자는 접근매체를 제3자에게 대여하거나 사용을 위임하거나 양도 또는 담보 목적으로 제공하여서는 아니 됩니다.\n② 이용자는 자신의 접근매체가 제3자에게 노출되지 않도록 충분한 주의를 기울여야 합니다.\n③ 이용자는 전자금융거래를 위한 전자적 장치에 악성프로그램이 침투하지 않도록 보안프로그램을 설치·운용하여야 합니다.`,
          },
          {
            title: "제5조 (거래지시의 철회)",
            content: `① 이용자는 전자지급거래에 관한 거래지시의 경우 지급의 효력이 발생하기 전까지 거래지시를 철회할 수 있습니다.\n② 이용자는 전자지급수단을 이용한 거래지시의 경우 지급인의 거래지시가 수신된 때에 지급의 효력이 발생합니다.\n③ 이용자는 착오송금이 발생한 경우 회사에 즉시 연락하여 처리를 요청하여야 합니다.`,
          },
          {
            title: "제6조 (오류의 정정)",
            content: `이용자는 전자금융거래 이용 시 오류가 있음을 안 때에는 회사에 이에 대한 정정을 요구할 수 있습니다. 회사는 오류의 정정 요구를 받은 때에는 이를 즉시 조사·처리하여야 합니다.`,
          },
          {
            title: "제7조 (전자금융거래 기록의 생성 및 보존)",
            content: `회사는 전자금융거래의 내용을 추적·검색하거나 그 내용에 오류가 발생한 경우 이를 확인하거나 정정할 수 있는 기록을 생성하여 보존합니다. 이 경우 보존기간은 전자금융거래법에서 정한 기간을 따릅니다.`,
          },
          {
            title: "제8조 (회사의 책임)",
            content: `① 회사는 접근매체의 위조·변조로 발생한 사고로 인하여 이용자에게 손해가 발생한 경우 이를 배상할 책임이 있습니다.\n② 단, 이용자가 제4조의 의무를 위반하거나 이용자의 고의·중대한 과실로 인하여 손해가 발생한 경우에는 회사의 배상 책임이 제한될 수 있습니다.`,
          },
          {
            title: "제9조 (분쟁처리 및 분쟁조정)",
            content: `이용자는 전자금융거래와 관련하여 분쟁이 있는 경우 회사에 분쟁처리를 신청할 수 있습니다. 회사는 분쟁처리 담당자 및 연락처를 이용자가 알 수 있도록 공시하여야 합니다.\n\n분쟁처리 문의: contact-info@suseonzip.com`,
          },
        ].map(section => (
          <section key={section.title} style={{ marginBottom: 36 }}>
            <h2 style={{ fontSize: 16, fontWeight: 700, color: "#0F1A12", marginBottom: 10 }}>{section.title}</h2>
            <p style={{ fontSize: 14, color: "#4A5A4E", lineHeight: 1.85, whiteSpace: "pre-line" }}>{section.content}</p>
          </section>
        ))}

        <div style={{ marginTop: 56, padding: "20px 24px", background: "#F0F8F3", borderRadius: 12, fontSize: 13, color: "#5A6B5E" }}>
          문의사항이 있으시면 <a href="mailto:contact-info@suseonzip.com" style={{ color: PRIMARY, fontWeight: 600 }}>contact-info@suseonzip.com</a>으로 연락해 주세요.
        </div>
      </main>
    </div>
  );
}
