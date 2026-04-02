import { useLocation } from "wouter";

const BASE_URL = import.meta.env.BASE_URL;

export default function LocationTermsPage() {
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
            style={{ background: "none", border: "none", cursor: "pointer" }}
          >
            <div style={{ background: "white", borderRadius: 10, display: "inline-flex", alignItems: "center", padding: "4px 10px" }}>
              <img src={`${BASE_URL}logo.png`} alt="수선집" style={{ height: 28, mixBlendMode: "multiply" as const }} />
            </div>
          </button>
        </div>
      </header>

      <main style={{ maxWidth: 760, margin: "0 auto", padding: "56px 24px 80px" }}>
        <h1 style={{ fontSize: 26, fontWeight: 800, color: "#0F1A12", marginBottom: 6, letterSpacing: "-0.5px" }}>위치기반서비스 이용약관</h1>
        <p style={{ fontSize: 12, color: "#999", marginBottom: 40 }}>시행일: 2025년 1월 1일</p>

        <style>{`
          .policy-content h2 { font-size: 15px; font-weight: 700; color: #0F1A12; margin: 28px 0 10px; }
          .policy-content p { margin: 6px 0; font-size: 13.5px; color: #444; line-height: 1.9; }
          .policy-content strong { font-weight: 700; color: #1A1A1A; }
          .policy-content ul { margin: 6px 0 6px 18px; padding: 0; }
          .policy-content li { margin: 3px 0; font-size: 13.5px; color: #444; line-height: 1.85; }
          .policy-content table { width: 100%; border-collapse: collapse; margin: 14px 0; font-size: 13px; }
          .policy-content th { background: #F0F7F0; font-weight: 700; padding: 8px 12px; border: 1px solid #D8E4DC; text-align: left; }
          .policy-content td { padding: 8px 12px; border: 1px solid #D8E4DC; vertical-align: top; line-height: 1.7; }
        `}</style>

        <div className="policy-content">
          <h2>제1조 (목적)</h2>
          <p>이 약관은 수선집(이하 "회사"라 합니다)이 제공하는 위치기반서비스(이하 "서비스"라 합니다)와 관련하여 회사와 개인위치정보주체 간의 권리·의무 및 책임사항, 기타 필요한 사항을 규정함을 목적으로 합니다.</p>

          <h2>제2조 (이용약관의 효력 및 변경)</h2>
          <p>① 본 약관은 서비스를 신청한 고객 또는 개인위치정보주체가 본 약관에 동의하고 회사가 정한 소정의 절차에 따라 서비스의 이용자로 등록함으로써 효력이 발생합니다.</p>
          <p>② 회사는 본 약관의 내용을 이용자가 쉽게 알 수 있도록 서비스 초기화면 또는 연결화면에 게시합니다.</p>
          <p>③ 회사는 위치정보의 보호 및 이용 등에 관한 법률, 콘텐츠산업 진흥법, 전자상거래 등에서의 소비자보호에 관한 법률, 소비자기본법 약관의 규제에 관한 법률 등 관련법령을 위배하지 않는 범위에서 본 약관을 개정할 수 있습니다.</p>
          <p>④ 회사가 약관을 개정하는 경우에는 기존약관과 개정약관 및 개정약관의 적용일자와 개정사유를 명시하여 현행약관과 함께 그 적용일자 7일 전부터 서비스 내 공지사항에 공지합니다. 다만, 이용자에게 불리하게 약관내용을 변경하는 경우에는 최소한 30일 이상의 사전 유예기간을 두고 공지합니다.</p>

          <h2>제3조 (서비스의 내용)</h2>
          <p>회사는 위치정보사업자로부터 위치정보를 전달받아 아래와 같은 위치기반서비스를 제공합니다.</p>
          <table>
            <thead>
              <tr><th>서비스명</th><th>서비스 내용</th></tr>
            </thead>
            <tbody>
              <tr><td>주변 전문가 찾기</td><td>이용자의 현재 위치를 기반으로 근처 수선 전문가를 검색하여 제공</td></tr>
              <tr><td>수거·배송 위치 추적</td><td>전문가가 수선물을 수거 또는 반환하는 과정에서 실시간 위치 정보 제공</td></tr>
              <tr><td>거리·소요시간 안내</td><td>이용자와 전문가 업장 간의 거리 및 예상 소요시간 안내</td></tr>
            </tbody>
          </table>

          <h2>제4조 (개인위치정보의 이용 또는 제공)</h2>
          <p>① 회사는 개인위치정보를 이용하여 위치기반서비스를 제공하는 경우 이용약관에 명시된 범위를 초과하여 이용하거나 제3자에게 제공하지 않습니다.</p>
          <p>② 회사는 타사업자 또는 이용자와의 요금정산 및 민원처리를 위해 위치정보 이용·제공·사실 확인자료를 자동 기록·보존하며, 해당 자료는 6개월간 보관합니다.</p>
          <p>③ 회사는 개인위치정보를 이용자가 지정하는 제3자에게 제공하는 경우에는 제공받는 자 및 제공목적을 사전에 이용자에게 고지하고 동의를 받습니다.</p>
          <p>④ 회사는 법령의 규정 또는 국가 안보, 공공의 안전을 위하여 필요한 경우 법원 또는 수사기관의 요청에 의해 개인위치정보를 제공할 수 있습니다.</p>

          <h2>제5조 (개인위치정보주체의 권리)</h2>
          <p>① 이용자는 회사에 대하여 언제든지 개인위치정보를 이용한 위치기반서비스 제공 및 개인위치정보의 제3자 제공에 대한 동의의 전부 또는 일부를 철회할 수 있습니다.</p>
          <p>② 이용자는 회사에 대하여 언제든지 개인위치정보의 수집·이용·제공의 일시적인 중지를 요구할 수 있으며, 회사는 이를 거절할 수 없고 이를 위한 기술적 수단을 갖추고 있습니다.</p>
          <p>③ 이용자는 회사에 대하여 아래 자료의 열람 또는 고지를 요구할 수 있고, 당해 자료에 오류가 있는 경우에는 그 정정을 요구할 수 있습니다.</p>
          <ul>
            <li>본인에 대한 위치정보 수집·이용·제공사실 확인자료</li>
            <li>본인의 개인위치정보가 위치정보의 보호 및 이용 등에 관한 법률 또는 다른 법률의 규정에 의하여 제3자에게 제공된 이유 및 내용</li>
          </ul>
          <p>④ 이용자는 제1항 내지 제3항의 권리를 행사하기 위하여 회사의 소정의 절차를 통해 요구할 수 있습니다.</p>

          <h2>제6조 (위치정보 관리책임자의 지정)</h2>
          <p>① 회사는 위치정보를 적절히 관리·보호하고 개인위치정보주체의 불만을 원활히 처리할 수 있도록 실질적인 책임을 질 수 있는 지위에 있는 자를 위치정보 관리책임자로 지정하여 운영합니다.</p>
          <p>② 위치정보 관리책임자는 위치기반서비스를 제공하는 부서의 장으로 임명되며, 구체적인 사항은 본 약관의 부칙에 따릅니다.</p>

          <h2>제7조 (손해배상)</h2>
          <p>회사가 위치정보의 보호 및 이용 등에 관한 법률 제15조 내지 제26조의 규정을 위반한 행위로 손해를 입힌 경우 이용자에게 손해를 배상합니다. 다만, 회사가 고의 또는 과실이 없음을 입증한 경우에는 그러하지 아니합니다.</p>

          <h2>제8조 (분쟁의 조정 및 기타)</h2>
          <p>① 회사는 위치정보와 관련된 분쟁에 대해 당사자간 협의가 이루어지지 아니하거나 협의를 할 수 없는 경우에는 개인정보보호법에 따라 개인정보 분쟁조정위원회에 조정을 신청할 수 있습니다.</p>
          <p>② 이 약관에 명시되지 않은 사항에 대해서는 위치정보의 보호 및 이용 등에 관한 법률, 개인정보보호법, 정보통신망 이용촉진 및 정보보호 등에 관한 법률, 전기통신기본법, 전기통신사업법 등 관계법령 및 회사의 이용약관의 규정에 따릅니다.</p>

          <h2>부칙</h2>
          <p><strong>이 약관은 2025년 1월 1일부터 시행합니다.</strong></p>
          <p>위치정보 관리책임자: 김성진 (contact@suseonzip.com)</p>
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
