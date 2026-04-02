import { Scissors } from "lucide-react";
import { useLocation } from "wouter";

const PRIMARY = "#2DB25E";

export default function DataPolicyPage() {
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
        <h1 style={{ fontSize: 28, fontWeight: 800, color: "#0F1A12", marginBottom: 8, letterSpacing: "-0.5px" }}>데이터 제공 정책</h1>
        <p style={{ fontSize: 14, color: "#888", marginBottom: 40 }}>최종 수정일: 2024년 1월 1일</p>

        {[
          {
            title: "1. 개요",
            content: `수선집(이하 "회사")은 플랫폼 내에서 생성·수집된 데이터를 전문가 파트너(이하 "파트너")에게 제공함으로써 파트너가 더 나은 수선 서비스를 제공하고 사업을 성장시킬 수 있도록 지원합니다. 본 정책은 회사가 파트너에게 데이터를 제공하는 방식, 범위, 조건 등을 규정합니다.`,
          },
          {
            title: "2. 제공되는 데이터의 범위",
            content: `회사는 파트너에게 다음과 같은 데이터를 제공할 수 있습니다.\n\n① 주문·예약 데이터: 파트너의 수선 서비스 주문 건수, 완료율, 취소율\n② 매출 데이터: 파트너의 매출액, 정산 내역\n③ 리뷰·평점 데이터: 이용자가 남긴 리뷰 내용 및 평점\n④ 트래픽 데이터: 파트너 프로필 조회수, 노출수, 클릭률\n⑤ 이용자 행동 데이터: 집계·익명화된 이용자 패턴 정보`,
          },
          {
            title: "3. 데이터 제공 방식",
            content: `파트너에게 제공되는 데이터는 다음의 방식으로 제공됩니다.\n\n① 대시보드: 전문가 앱 내 통계 화면을 통해 실시간 조회 가능\n② 정기 리포트: 월별 수선 실적 및 매출 현황 리포트 이메일 발송\n③ API 연동: 별도 계약을 통해 데이터 API 접근 권한 부여 (기업 파트너 대상)`,
          },
          {
            title: "4. 데이터 제공의 목적",
            content: `제공되는 데이터는 다음 목적으로만 사용되어야 합니다.\n\n① 파트너의 수선 서비스 품질 개선\n② 파트너의 마케팅 및 사업 전략 수립\n③ 이용자와의 소통 및 서비스 개선\n\n파트너는 제공받은 데이터를 본 정책에서 허용하지 않은 용도로 사용하거나 제3자에게 제공·판매할 수 없습니다.`,
          },
          {
            title: "5. 개인정보 보호",
            content: `회사는 이용자의 개인정보를 보호하기 위해 파트너에게 제공하는 데이터에서 개인 식별 정보를 최소화합니다.\n\n① 이용자의 이름, 연락처, 주소 등 직접 식별 정보는 거래 이행에 필요한 경우에만 제공됩니다.\n② 통계 및 분석 데이터는 집계·익명화 처리 후 제공됩니다.\n③ 파트너는 회사로부터 제공받은 이용자 정보를 수선 서비스 이행 외의 목적으로 사용할 수 없습니다.`,
          },
          {
            title: "6. 데이터 보안",
            content: `파트너는 회사로부터 제공받은 데이터를 안전하게 관리할 의무가 있습니다.\n\n① 무단 접근, 유출, 변조 등을 방지하기 위한 보안 조치를 시행하여야 합니다.\n② 계약 종료 또는 파트너십 해지 시 제공받은 데이터를 파기하여야 합니다.\n③ 데이터 유출 사고 발생 시 즉시 회사에 통보하고 함께 대응 조치를 취하여야 합니다.`,
          },
          {
            title: "7. 데이터 제공 중단",
            content: `회사는 다음의 경우 데이터 제공을 중단하거나 제한할 수 있습니다.\n\n① 파트너가 본 정책을 위반한 경우\n② 파트너와의 계약이 종료된 경우\n③ 법령 또는 규제 변경으로 인해 데이터 제공이 불가능한 경우\n④ 시스템 점검·장애 등 기술적 사유`,
          },
          {
            title: "8. 정책의 변경",
            content: `회사는 법령 개정, 서비스 정책 변경 등의 사유로 본 정책을 변경할 수 있으며, 변경 시 플랫폼 내 공지사항 또는 이메일을 통해 파트너에게 사전 안내합니다.`,
          },
          {
            title: "9. 문의",
            content: `데이터 제공 정책 관련 문의사항은 아래 연락처로 문의해 주시기 바랍니다.\n\n이메일: contact-info@suseonzip.com`,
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
