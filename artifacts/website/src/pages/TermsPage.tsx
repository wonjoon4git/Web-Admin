import { Scissors } from "lucide-react";
import { useLocation } from "wouter";

const PRIMARY = "#2DB25E";

export default function TermsPage() {
  const [, navigate] = useLocation();

  return (
    <div style={{ minHeight: "100vh", background: "#FAFAFA" }}>
      <header style={{
        position: "sticky", top: 0, zIndex: 50, background: "rgba(255,255,255,0.95)",
        backdropFilter: "blur(12px)", borderBottom: "1px solid #E5F0E8",
        boxShadow: "0 1px 3px rgba(0,0,0,0.06)",
      }}>
        <div style={{ maxWidth: 1100, margin: "0 auto", padding: "0 24px", display: "flex", alignItems: "center", height: 64, gap: 16 }}>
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
        <h1 style={{ fontSize: 28, fontWeight: 800, color: "#0F1A12", marginBottom: 8, letterSpacing: "-0.5px" }}>이용약관</h1>
        <p style={{ fontSize: 14, color: "#888", marginBottom: 40 }}>최종 수정일: 2024년 1월 1일</p>

        {[
          {
            title: "제1조 (목적)",
            content: `이 약관은 수선집(이하 "회사")이 운영하는 수선집 플랫폼(이하 "서비스")의 이용 조건 및 절차, 회사와 이용자의 권리·의무 및 책임사항 등을 규정함을 목적으로 합니다.`,
          },
          {
            title: "제2조 (용어의 정의)",
            content: `① "서비스"란 회사가 제공하는 수선·리폼 전문가 연결 플랫폼 및 관련 제반 서비스를 말합니다.\n② "이용자"란 이 약관에 따라 회사가 제공하는 서비스를 받는 회원 및 비회원을 말합니다.\n③ "전문가"란 수선·리폼 서비스를 제공하기 위해 플랫폼에 등록된 사업자를 말합니다.`,
          },
          {
            title: "제3조 (약관의 효력과 변경)",
            content: `① 이 약관은 서비스 화면에 게시하거나 기타의 방법으로 공지함으로써 효력이 발생합니다.\n② 회사는 필요하다고 인정되는 경우 이 약관을 변경할 수 있으며, 변경된 약관은 공지사항을 통해 공지합니다.`,
          },
          {
            title: "제4조 (서비스의 제공)",
            content: `회사는 다음과 같은 서비스를 제공합니다.\n① 수선·리폼 전문가 검색 및 연결 서비스\n② 수선 예약 및 결제 서비스\n③ 이용자-전문가 간 채팅 서비스\n④ 기타 회사가 정하는 서비스`,
          },
          {
            title: "제5조 (이용자의 의무)",
            content: `① 이용자는 관계법령, 이 약관의 규정, 이용안내 및 주의사항 등 회사가 공지하는 사항을 준수하여야 합니다.\n② 이용자는 서비스를 이용하여 얻은 정보를 회사의 사전 승낙 없이 복사, 복제, 변경, 번역, 출판·방송 기타의 방법으로 사용하거나 이를 타인에게 제공할 수 없습니다.`,
          },
          {
            title: "제6조 (책임의 한계)",
            content: `회사는 무료로 제공되는 서비스와 관련하여 관련법에 특별한 규정이 없는 한 책임을 지지 않습니다. 회사는 이용자 간 또는 이용자와 제3자 상호간에 서비스를 매개로 하여 거래 등을 한 경우에는 책임이 면제됩니다.`,
          },
          {
            title: "제7조 (분쟁해결)",
            content: `회사와 이용자 간에 발생한 전자상거래 분쟁과 관련하여 이용자의 피해구제신청이 있는 경우에는 공정거래위원회 또는 시·도지사가 의뢰하는 분쟁조정기관의 조정에 따를 수 있습니다.`,
          },
          {
            title: "제8조 (준거법 및 관할법원)",
            content: `① 이 약관의 해석 및 회사와 이용자 간의 분쟁에 대하여는 대한민국의 법률을 적용합니다.\n② 서비스 이용으로 발생한 분쟁에 대해 소송이 제기되는 경우 민사소송법상의 관할법원에 제기합니다.`,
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
