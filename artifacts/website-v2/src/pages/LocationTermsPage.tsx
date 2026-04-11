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

export default function LocationTermsPage() {
  const [, navigate] = useLocation();

  return (
    <div style={{ minHeight: "100vh", background: "#FAFAFA" }}>
      <Helmet>
        <title>위치기반서비스 이용약관 | 수선집</title>
        <meta name="description" content="수선집 위치기반서비스 이용약관을 확인하세요. 위치정보 수집·이용 방법 및 이용자 권리를 안내합니다." />
        <meta name="robots" content="noindex, nofollow" />
      </Helmet>
      <header style={{
        position: "sticky", top: 0, zIndex: 50, background: "rgba(255,255,255,0.95)",
        backdropFilter: "blur(12px)", borderBottom: "1px solid #E5F0E8",
        boxShadow: "0 1px 3px rgba(0,0,0,0.06)",
      }}>
        <div style={{ maxWidth: 1100, margin: "0 auto", padding: "0 24px", display: "flex", alignItems: "center", height: 64 }}>
          <button onClick={() => navigate("/")} style={{ background: "none", border: "none", cursor: "pointer" }}>
            <div style={{ background: "white", borderRadius: 10, display: "inline-flex", alignItems: "center", padding: "4px 10px" }}>
              <img src={`${BASE_URL}logo.png`} alt="수선집" style={{ height: 28, mixBlendMode: "multiply" as const }} />
            </div>
          </button>
        </div>
      </header>

      <main style={{ maxWidth: 760, margin: "0 auto", padding: "56px 24px 80px" }}>
        <h1 style={{ fontSize: 26, fontWeight: 800, color: "#0F1A12", marginBottom: 6, letterSpacing: "-0.5px" }}>위치기반서비스 이용약관</h1>
        <p style={{ fontSize: 12, color: "#999", marginBottom: 40 }}>시행일: 2026년 4월 3일</p>

        <style>{STYLES}</style>

        <div className="policy-content">
          <h2>제1조 목적</h2>
          <p>본 약관은 수선집이 제공하는 위치기반서비스와 관련하여 회사와 개인위치정보주체 간의 권리, 의무 및 책임사항을 정함을 목적으로 합니다.</p>

          <h2>제2조 위치기반서비스의 내용</h2>
          <ul>
            <li>현재 위치 또는 선택한 지역을 기준으로 주변 업장 및 전문가 검색 결과 제공</li>
            <li>거리순, 지역별, 동네 기반 추천 및 지도 화면 제공</li>
            <li>방문 가능 여부, 수거 가능 지역, 서비스 가능 권역 표시</li>
            <li>기타 위치정보를 활용한 서비스 편의 기능</li>
          </ul>

          <h2>제3조 개인위치정보의 수집 및 이용</h2>
          <p>1. 회사는 이용자가 단말기에서 위치 권한을 허용한 경우 위치정보사업자 또는 단말기 운영체제를 통해 개인위치정보를 수집할 수 있습니다.</p>
          <p>2. 회사는 개인위치정보를 주변 업장 안내, 지도 표시, 검색결과 정렬, 서비스 개선 및 분쟁대응을 위하여 이용할 수 있습니다.</p>
          <p>3. 회사는 서비스 제공 목적 범위를 벗어나 개인위치정보를 이용하지 않습니다.</p>

          <h2>제4조 개인위치정보의 보유기간</h2>
          <p>회사는 개인위치정보를 위치기반서비스 제공에 필요한 최소한의 범위에서만 이용하며, 관련 법령 또는 분쟁대응상 보관이 필요한 경우를 제외하고 지체 없이 파기합니다.</p>

          <h2>제5조 개인위치정보주체의 권리</h2>
          <p>1. 이용자는 언제든지 개인위치정보의 수집·이용 또는 제공에 대한 동의를 철회할 수 있습니다.</p>
          <p>2. 이용자는 개인위치정보의 수집·이용 또는 제공의 일시적인 중지를 요구할 수 있습니다.</p>
          <p>3. 이용자는 위치정보 이용에 관한 열람 또는 고지 요청을 할 수 있습니다.</p>

          <h2>제6조 8세 이하 아동 등의 보호의무자 권리</h2>
          <p>회사는 법령이 정한 8세 이하의 아동 등 보호가 필요한 자에 대하여 보호의무자가 동의한 경우에 한하여 개인위치정보를 처리하며, 보호의무자는 개인위치정보주체의 권리를 행사할 수 있습니다.</p>

          <h2>제7조 손해배상 및 면책</h2>
          <p>회사는 위치정보의 정확성, 단말기 환경, GPS 수신상태, 통신환경 등에 따라 서비스 오차가 발생할 수 있음을 안내합니다. 회사는 고의 또는 중대한 과실이 없는 한 위치정보 오차로 인한 간접손해에 대하여 책임을 부담하지 않습니다.</p>

          <h2>제8조 문의처</h2>
          <p>위치기반서비스와 관련한 문의는 서비스 내 고객센터를 통하여 접수할 수 있습니다.</p>

          <h2>부칙</h2>
          <p><strong>본 약관은 2026년 4월 3일부터 시행합니다.</strong></p>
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
