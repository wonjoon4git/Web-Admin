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

export default function PrivacyPage() {
  const [, navigate] = useLocation();

  return (
    <div style={{ minHeight: "100vh", background: "#FAFAFA" }}>
      <Helmet>
        <title>개인정보처리방침 | 수선집</title>
        <meta name="description" content="수선집 개인정보처리방침을 확인하세요. 수집 항목, 이용 목적, 보유 기간, 이용자 권리 등을 안내합니다." />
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
        <h1 style={{ fontSize: 26, fontWeight: 800, color: "#0F1A12", marginBottom: 6, letterSpacing: "-0.5px" }}>개인정보처리방침</h1>
        <p style={{ fontSize: 12, color: "#999", marginBottom: 40 }}>시행일: 2026년 4월 3일</p>

        <style>{STYLES}</style>

        <div className="policy-content">
          <h2>1. 총칙</h2>
          <p>수선집은 개인정보 보호법 등 관련 법령을 준수하며, 이용자의 개인정보를 보호하고 관련 고충을 신속하고 원활하게 처리하기 위하여 본 개인정보처리방침을 수립·공개합니다.</p>
          <p>회사는 서비스 제공에 필요한 최소한의 개인정보를 수집하며, 수집 목적 범위 내에서만 개인정보를 이용합니다.</p>

          <h2>2. 수집하는 개인정보 항목</h2>
          <ul>
            <li><strong>회원가입 및 계정관리:</strong> 이름, 휴대전화번호, 전자우편주소, 비밀번호, 로그인 계정 식별정보</li>
            <li><strong>전문가·업장 등록:</strong> 상호명, 대표자명, 사업자등록번호, 업장 주소, 정산계좌정보, 담당자 연락처, 자격 또는 경력 관련 증빙자료</li>
            <li><strong>예약·거래 처리:</strong> 수선물 사진, 상담내용, 예약정보, 방문·수거 관련 정보, 배송지, 주문내역, 결제내역, 환불정보</li>
            <li><strong>위치기반 기능:</strong> 단말기 위치정보, 위치기반 검색 이용기록, 위치 권한 동의 여부</li>
            <li><strong>고객지원 및 분쟁처리:</strong> 문의내용, 통화·채팅 기록, 신고 및 민원처리 기록, 증빙자료</li>
            <li><strong>서비스 이용기록:</strong> 접속로그, 기기정보, IP주소, 쿠키, 앱 식별정보, 광고식별자, 서비스 이용행태 정보</li>
          </ul>

          <h2>3. 개인정보의 수집 방법</h2>
          <ul>
            <li>회원가입, 프로필 입력, 사업자 등록, 예약 및 결제 과정에서 이용자가 직접 입력하는 방법</li>
            <li>고객센터 문의, 이벤트 참여, 제휴 및 입점심사 과정에서 제출하는 방법</li>
            <li>서비스 이용과정에서 자동 생성·수집되는 방법</li>
            <li>위치정보, 결제대행사, 본인확인기관, 택배사 등 제휴사업자를 통한 수집</li>
          </ul>

          <h2>4. 개인정보의 이용 목적</h2>
          <p>1. 회원관리, 본인확인, 부정이용 방지, 계정 보안 유지</p>
          <p>2. 수선 서비스 예약·접수·상담·결제·정산·배송·환불 처리</p>
          <p>3. 주변 업장 탐색, 맞춤형 검색결과 제공, 서비스 품질 향상</p>
          <p>4. 공지사항 전달, 고객문의 대응, 분쟁조정 및 민원처리</p>
          <p>5. 서비스 개선, 통계 분석, 운영 안정성 확보, 불법·부정행위 대응</p>
          <p>6. 이벤트, 혜택, 마케팅 정보 제공(단, 법령상 필요한 경우 별도 동의에 한함)</p>

          <h2>5. 개인정보의 보유 및 이용기간</h2>
          <p>1. 회사는 개인정보 수집·이용 목적이 달성되면 지체 없이 해당 정보를 파기합니다.</p>
          <p>2. 다만 관계 법령에 따라 일정 기간 보존이 필요한 경우 해당 법령이 정한 기간 동안 보관합니다.</p>
          <p>3. 계약 또는 청약철회 등에 관한 기록, 대금결제 및 재화 등의 공급에 관한 기록, 소비자 불만 또는 분쟁처리에 관한 기록, 전자금융거래 기록 등은 관련 법령에 따라 보관될 수 있습니다.</p>
          <p>4. 부정이용 방지, 서비스 안정성 확보 또는 분쟁대응을 위하여 필요한 정보는 합리적인 범위 내에서 별도 보관될 수 있습니다.</p>

          <h2>6. 개인정보의 제3자 제공</h2>
          <p>회사는 원칙적으로 이용자의 개인정보를 외부에 제공하지 않습니다. 다만, 이용자가 사전에 동의한 경우, 법령에 특별한 규정이 있는 경우, 수선 예약·배송·결제·정산 등 거래 이행을 위해 필요한 범위에서 업장, 전문가, 결제대행업체, 본인확인기관, 물류·배송업체 등에 제공할 수 있습니다.</p>

          <h2>7. 개인정보 처리의 위탁</h2>
          <p>회사는 서비스 운영을 위하여 개인정보 처리업무를 외부 전문업체에 위탁할 수 있습니다. 이 경우 회사는 위탁계약 체결 시 개인정보 보호 관련 법령에 따라 안전조치, 재위탁 제한, 관리·감독 사항 등을 명확히 규정합니다.</p>

          <h2>8. 개인정보의 파기 절차 및 방법</h2>
          <p>1. 파기 사유가 발생한 개인정보는 내부 방침 및 관련 법령에 따라 일정 기간 저장 후 파기합니다.</p>
          <p>2. 전자적 파일 형태의 정보는 복구 또는 재생되지 않도록 기술적 방법을 사용하여 삭제하며, 종이문서는 분쇄 또는 소각하는 방식으로 파기합니다.</p>

          <h2>9. 이용자 및 법정대리인의 권리</h2>
          <p>1. 이용자는 언제든지 자신의 개인정보를 조회, 수정, 삭제, 처리정지 요청할 수 있습니다.</p>
          <p>2. 법령상 보존의무가 있는 정보는 즉시 삭제가 제한될 수 있습니다.</p>
          <p>3. 이용자는 마케팅 수신동의, 위치정보 제공 동의 등 선택 동의를 언제든 철회할 수 있습니다.</p>

          <h2>10. 개인정보의 안전성 확보조치</h2>
          <ul>
            <li>개인정보 접근권한 최소화 및 권한관리</li>
            <li>접속기록 보관, 이상행위 모니터링, 내부관리계획 수립</li>
            <li>암호화 저장 또는 전송구간 보호, 보안프로그램 운영</li>
            <li>물리적 접근통제 및 문서보관 관리</li>
          </ul>

          <h2>11. 쿠키 및 행태정보의 처리</h2>
          <p>회사는 이용자 편의 제공, 로그인 유지, 맞춤형 화면 구성, 방문 및 이용형태 분석을 위하여 쿠키 또는 이에 준하는 기술을 사용할 수 있습니다. 이용자는 브라우저 또는 단말기 설정을 통해 쿠키 저장을 거부할 수 있으나, 이 경우 일부 서비스 이용이 제한될 수 있습니다.</p>

          <h2>12. 개인정보 보호책임자 및 문의처</h2>
          <p>회사는 개인정보 보호 관련 업무를 총괄하기 위하여 개인정보 보호책임자를 지정·운영할 수 있으며, 이용자는 서비스 내 고객센터를 통하여 개인정보 관련 문의, 불만처리, 피해구제 등을 요청할 수 있습니다.</p>

          <h2>13. 고지의 의무</h2>
          <p>본 개인정보처리방침의 내용 추가, 삭제 및 수정이 있는 경우 회사는 변경사항을 시행일자 최소 7일 전부터 공지합니다. 다만 이용자의 권리에 중대한 변경이 있는 경우에는 30일 전부터 공지합니다.</p>

          <h2>부칙</h2>
          <p><strong>본 방침은 2026년 4월 3일부터 시행합니다.</strong></p>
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
