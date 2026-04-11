import { useLocation } from "wouter";
import { Helmet } from "react-helmet-async";

const BASE_URL = import.meta.env.BASE_URL;

const STYLES = `
  .policy-content h2 { font-size: 15px; font-weight: 700; color: #0F1A12; margin: 28px 0 8px; }
  .policy-content p { margin: 6px 0; font-size: 13.5px; color: #444; line-height: 1.9; }
  .policy-content strong { font-weight: 700; color: #1A1A1A; }
  .policy-content ul { margin: 6px 0 6px 20px; padding: 0; }
  .policy-content li { margin: 4px 0; font-size: 13.5px; color: #444; line-height: 1.85; }
  .policy-content table { width: 100%; border-collapse: collapse; margin: 14px 0; font-size: 13px; }
  .policy-content th { background: #F0F7F0; font-weight: 700; padding: 8px 12px; border: 1px solid #D8E4DC; text-align: left; }
  .policy-content td { padding: 8px 12px; border: 1px solid #D8E4DC; vertical-align: top; line-height: 1.7; }
`;

export default function FinancePage() {
  const [, navigate] = useLocation();

  return (
    <div style={{ minHeight: "100vh", background: "#FAFAFA" }}>
      <Helmet>
        <title>전자금융거래 이용약관 | 수선집</title>
        <meta name="description" content="수선집 전자금융거래 이용약관을 확인하세요. 결제, 에스크로 보관, 환불 및 정산 관련 규정을 안내합니다." />
        <meta name="robots" content="noindex, nofollow" />
      </Helmet>
      <header style={{
        position: "sticky", top: 0, zIndex: 50, background: "rgba(255,255,255,0.95)",
        backdropFilter: "blur(12px)", borderBottom: "1px solid #E5F0E8",
        boxShadow: "0 1px 3px rgba(0,0,0,0.06)",
      }}>
        <div style={{ maxWidth: 1100, margin: "0 auto", padding: "0 24px", display: "flex", alignItems: "center", height: 64 }}>
          <button onClick={() => navigate("/")} style={{ background: "none", border: "none", cursor: "pointer", display: "flex", alignItems: "center" }}>
            <div style={{ background: "white", borderRadius: 10, display: "inline-flex", alignItems: "center", justifyContent: "center", padding: "4px 10px" }}>
              <img src={`${BASE_URL}logo.png`} alt="수선집" style={{ height: 28, mixBlendMode: "multiply" as const }} />
            </div>
          </button>
        </div>
      </header>

      <main style={{ maxWidth: 760, margin: "0 auto", padding: "56px 24px 80px" }}>
        <h1 style={{ fontSize: 26, fontWeight: 800, color: "#0F1A12", marginBottom: 6, letterSpacing: "-0.5px" }}>전자금융거래 이용약관</h1>
        <p style={{ fontSize: 12, color: "#999", marginBottom: 40 }}>시행일: 2026년 4월 3일</p>

        <style>{STYLES}</style>

        <div className="policy-content">
          <h2>제1조 목적</h2>
          <p>본 약관은 수선집이 제공하는 전자지급결제대행, 결제정보 전달, 에스크로 보관, 환불 및 정산 지원 등 전자금융거래 관련 서비스의 이용에 필요한 사항을 정함을 목적으로 합니다.</p>

          <h2>제2조 전자금융거래의 범위</h2>
          <ul>
            <li>예약 또는 주문에 대한 결제수단 선택 및 결제 실행</li>
            <li>전문가의 결제요청에 따른 대금 수납</li>
            <li>거래대금의 에스크로 보관 또는 이에 준하는 지급보류 구조</li>
            <li>수선완료 후 정산, 취소, 환불, 결제오류 처리</li>
            <li>전자적 방식의 거래내역 확인 및 관련 고지</li>
          </ul>

          <h2>제3조 결제요청 및 결제절차</h2>
          <p>1. 전문가는 수거완료 단계에서 실물 검수 결과를 반영하여 이용자에게 결제를 요청할 수 있습니다.</p>
          <p>2. 이용자는 서비스 화면에 표시된 금액, 작업범위, 예상완료일, 취소·환불 조건 등을 확인한 후 결제를 진행하여야 합니다.</p>
          <p>3. 결제 완료 시점에 거래가 확정되며, 거래대금은 수선완료 전까지 에스크로 방식 또는 회사가 정한 안전거래 구조로 보관될 수 있습니다.</p>
          <p>4. 정산은 원칙적으로 수선완료 상태가 확인된 이후 진행되며, 분쟁 또는 이의제기가 있는 경우 정산 시점은 조정될 수 있습니다.</p>

          <h2>제4조 거래지시의 철회</h2>
          <p>1. 이용자는 법령 또는 결제수단별 규정이 허용하는 범위에서 결제지시를 철회할 수 있습니다.</p>
          <p>2. 이미 작업이 착수되었거나 취소가 제한되는 거래의 경우 결제지시 철회가 제한될 수 있으며, 실제 발생비용이 공제될 수 있습니다.</p>

          <h2>제5조 오류의 정정</h2>
          <p>1. 이용자 또는 전문가는 전자금융거래 내용에 오류가 있음을 안 때에는 회사에 정정을 요구할 수 있습니다.</p>
          <p>2. 회사는 정정요구를 받은 경우 지체 없이 조사하여 처리결과를 통지합니다.</p>

          <h2>제6조 사고 및 장애처리</h2>
          <p>1. 회사는 전자금융거래와 관련하여 접근매체 위조·변조, 해킹, 전산장애, 통신오류, 결제누락 등의 사고가 발생한 경우 지체 없이 조사 및 복구를 위해 노력합니다.</p>
          <p>2. 회사 또는 결제대행업체의 책임 있는 사유로 손해가 발생한 경우 관련 법령에 따라 배상책임이 발생할 수 있습니다.</p>
          <p>3. 천재지변, 불가항력, 이용자 귀책 또는 결제수단 발행기관 사유로 인한 손해에 대해서는 회사의 책임이 제한될 수 있습니다.</p>

          <h2>제7조 거래기록의 보존</h2>
          <p>회사는 전자금융거래의 내용 추적 및 분쟁대응을 위하여 관련 법령이 정한 범위에서 거래기록을 보존합니다.</p>

          <h2>제8조 접근매체의 관리</h2>
          <p>이용자는 비밀번호, 인증수단, 본인확인정보 등 접근매체를 타인에게 양도, 대여, 누설하거나 도난·분실되도록 하여서는 아니 되며, 사고 발생 시 즉시 회사에 통지하여야 합니다.</p>

          <h2>제9조 환불 및 정산기준</h2>
          <p>1. 환불은 취소시점, 작업착수 여부, 부자재 사용 여부, 배송 진행 여부, 분쟁 상태 등을 고려하여 처리됩니다.</p>
          <p>2. 정산 전 단계에서 취소가 확정되면 회사는 이용자에게 대금을 환불하거나 승인취소 방식으로 처리할 수 있습니다.</p>
          <p>3. 정산 후 환불이 필요한 경우 회사는 전문가에게 환수 또는 상계 조치를 취할 수 있으며, 필요한 경우 전문가의 협조를 요청할 수 있습니다.</p>

          <h2>제10조 준용규정</h2>
          <p>본 약관에서 정하지 않은 사항은 전자금융거래법, 전자상거래 등에서의 소비자보호에 관한 법률 및 관련 법령에 따릅니다.</p>

          <h2>부칙</h2>
          <p><strong>본 약관은 2026년 4월 3일부터 시행합니다.</strong></p>
        </div>

        <div style={{ marginTop: 56, paddingTop: 24, borderTop: "1px solid #E5F0E8", fontSize: 12, color: "#999" }}>
          <p style={{ margin: "3px 0" }}>수선집 | 대표: 김성진 | 사업자등록번호: 770-04-03725</p>
          <p style={{ margin: "3px 0" }}>경기도 고양시 덕양구 청초로 66, 덕은리버워크 A동 1519호</p>
          <p style={{ margin: "3px 0" }}>이메일: contact@suseonzip.com</p>
        </div>
      </main>
    </div>
  );
}
