import { Scissors } from "lucide-react";
import { useLocation } from "wouter";

const PRIMARY = "#2DB25E";

export default function PrivacyPage() {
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
        <h1 style={{ fontSize: 28, fontWeight: 800, color: "#0F1A12", marginBottom: 8, letterSpacing: "-0.5px" }}>개인정보 처리방침</h1>
        <p style={{ fontSize: 14, color: "#888", marginBottom: 40 }}>최종 수정일: 2024년 1월 1일</p>

        {[
          {
            title: "1. 개인정보의 처리 목적",
            content: `수선집(이하 "회사")은 다음의 목적을 위하여 개인정보를 처리합니다. 처리하고 있는 개인정보는 다음의 목적 이외의 용도로는 이용되지 않으며, 이용 목적이 변경되는 경우에는 개인정보 보호법 제18조에 따라 별도의 동의를 받는 등 필요한 조치를 이행할 예정입니다.\n\n① 회원 가입 및 관리: 회원 가입 의사 확인, 회원제 서비스 제공, 본인 인증, 서비스 부정 이용 방지\n② 서비스 제공: 수선·리폼 전문가 연결, 예약 및 결제, 콘텐츠 제공\n③ 고충처리: 민원인 신원 확인, 민원사항 확인, 처리결과 통보`,
          },
          {
            title: "2. 개인정보의 처리 및 보유 기간",
            content: `회사는 법령에 따른 개인정보 보유·이용기간 또는 정보주체로부터 개인정보를 수집 시에 동의받은 개인정보 보유·이용기간 내에서 개인정보를 처리·보유합니다.\n\n① 회원 정보: 회원 탈퇴 시까지 (단, 관련 법령에 따라 일정 기간 보관)\n② 거래 기록: 전자상거래 등에서의 소비자 보호에 관한 법률에 따라 5년 보관\n③ 불만 또는 분쟁처리에 관한 기록: 3년 보관`,
          },
          {
            title: "3. 처리하는 개인정보 항목",
            content: `회사는 다음의 개인정보 항목을 처리하고 있습니다.\n\n① 필수 항목: 이름, 이메일 주소, 휴대폰 번호, 비밀번호\n② 선택 항목: 프로필 사진, 주소\n③ 서비스 이용 과정에서 자동으로 수집되는 항목: 서비스 이용 기록, 접속 로그, 쿠키, 접속 IP 정보`,
          },
          {
            title: "4. 개인정보의 제3자 제공",
            content: `회사는 정보주체의 개인정보를 제1조(개인정보의 처리 목적)에서 명시한 범위 내에서만 처리하며, 정보주체의 동의, 법률의 특별한 규정 등 개인정보 보호법 제17조에 해당하는 경우에만 개인정보를 제3자에게 제공합니다.`,
          },
          {
            title: "5. 개인정보의 파기",
            content: `회사는 개인정보 보유기간의 경과, 처리목적 달성 등 개인정보가 불필요하게 되었을 때에는 지체없이 해당 개인정보를 파기합니다.\n\n① 전자적 파일 형태의 정보: 기술적 방법을 사용하여 복구 불가능하게 삭제\n② 종이에 출력된 개인정보: 분쇄기로 분쇄하거나 소각`,
          },
          {
            title: "6. 정보주체의 권리·의무",
            content: `정보주체는 회사에 대해 언제든지 다음 각 호의 개인정보 보호 관련 권리를 행사할 수 있습니다.\n\n① 개인정보 열람 요구\n② 오류 등이 있을 경우 정정 요구\n③ 삭제 요구\n④ 처리정지 요구`,
          },
          {
            title: "7. 개인정보 보호책임자",
            content: `회사는 개인정보 처리에 관한 업무를 총괄해서 책임지고, 정보주체의 개인정보 관련 불만처리 및 피해구제를 위하여 아래와 같이 개인정보 보호책임자를 지정하고 있습니다.\n\n개인정보 보호책임자\n이메일: contact-info@suseonzip.com`,
          },
        ].map(section => (
          <section key={section.title} style={{ marginBottom: 36 }}>
            <h2 style={{ fontSize: 16, fontWeight: 700, color: "#0F1A12", marginBottom: 10 }}>{section.title}</h2>
            <p style={{ fontSize: 14, color: "#4A5A4E", lineHeight: 1.85, whiteSpace: "pre-line" }}>{section.content}</p>
          </section>
        ))}

        <div style={{ marginTop: 56, padding: "20px 24px", background: "#F0F8F3", borderRadius: 12, fontSize: 13, color: "#5A6B5E" }}>
          개인정보 관련 문의사항이 있으시면 <a href="mailto:contact-info@suseonzip.com" style={{ color: PRIMARY, fontWeight: 600 }}>contact-info@suseonzip.com</a>으로 연락해 주세요.
        </div>
      </main>
    </div>
  );
}
