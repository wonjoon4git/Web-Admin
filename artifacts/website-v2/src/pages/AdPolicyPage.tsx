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

export default function AdPolicyPage() {
  const [, navigate] = useLocation();

  return (
    <div style={{ minHeight: "100vh", background: "#FAFAFA" }}>
      <Helmet>
        <title>광고서비스 운영정책 | 수선집</title>
        <meta name="description" content="수선집 광고서비스 운영정책을 확인하세요. 광고 유형, 심사 기준, 노출 원칙 등을 안내합니다." />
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
        <h1 style={{ fontSize: 26, fontWeight: 800, color: "#0F1A12", marginBottom: 6, letterSpacing: "-0.5px" }}>광고서비스 운영정책</h1>
        <p style={{ fontSize: 12, color: "#999", marginBottom: 40 }}>시행일: 2026년 4월 3일</p>

        <style>{STYLES}</style>

        <div className="policy-content">
          <h2>제1조 목적</h2>
          <p>본 정책은 수선집이 업장 또는 전문가에게 제공하는 광고, 추천노출, 프로모션, 제휴노출 기타 광고성 서비스의 운영기준을 정함으로써 이용자 보호와 공정한 광고집행을 도모하는 것을 목적으로 합니다.</p>

          <h2>제2조 광고상품의 유형</h2>
          <ul>
            <li>검색결과 또는 목록 상단 고정형 광고</li>
            <li>지역·카테고리별 추천노출형 광고</li>
            <li>배너, 카드형 노출, 기획전, 이벤트형 광고</li>
            <li>콘텐츠 연계형 광고, 포트폴리오 강조 노출, 프로모션 패키지</li>
          </ul>

          <h2>제3조 광고노출의 기본원칙</h2>
          <p>1. 광고는 일반 검색결과 또는 자연노출 영역과 구분될 수 있도록 운영합니다.</p>
          <p>2. 광고노출 여부와 별개로 회사는 이용자 보호, 서비스 품질, 지역 적합성, 거래안전성, 리뷰 신뢰도, 정책위반 이력 등을 고려하여 노출 범위를 조정할 수 있습니다.</p>
          <p>3. 광고상품을 이용하더라도 허위정보, 소비자 기만성 표현, 과장광고, 비교비방 광고는 허용되지 않습니다.</p>

          <h2>제4조 광고 집행을 위한 입점 정보의 정확성</h2>
          <p>1. 광고를 신청하는 업장 또는 전문가는 상호, 대표자, 사업자정보, 업장 주소, 서비스 가능 범위, 포트폴리오, 가격 또는 가격정책, 영업시간 등 광고소재에 포함되는 정보를 정확하고 최신 상태로 유지하여야 합니다.</p>
          <p>2. 등록정보가 실제와 다르거나 필수 증빙을 제출하지 못하는 경우 회사는 광고 집행을 보류하거나 중단할 수 있습니다.</p>

          <h2>제5조 광고심사 및 제한 사유</h2>
          <ul>
            <li>허위·과장 또는 객관적 근거 없는 최상급 표현</li>
            <li>실제 제공하지 않는 서비스, 허위 가격, 허위 할인 표시</li>
            <li>타인의 상표권, 저작권, 초상권 또는 영업권 침해 소지가 있는 소재</li>
            <li>선정적이거나 혐오감을 유발하는 표현, 공공질서에 반하는 표현</li>
            <li>법령 또는 회사 정책상 취급이 제한되는 상품·서비스 관련 광고</li>
            <li>리뷰 조작, 예약유도 후 외부거래 전환, 소비자 기만이 우려되는 광고</li>
          </ul>

          <h2>제6조 광고노출의 중단 및 해지</h2>
          <p>1. 회사는 광고주가 약관, 본 정책 또는 개별 광고계약을 위반한 경우 광고노출을 즉시 제한 또는 중단할 수 있습니다.</p>
          <p>2. 정책위반이 중대하거나 반복되는 경우 회사는 광고상품 이용제한, 계약해지, 계정정지, 정산보류 등의 조치를 취할 수 있습니다.</p>
          <p>3. 광고주 요청에 의한 중도중단 또는 변경의 경우 환불 가능 여부는 광고상품 유형, 집행 개시 여부, 소진량, 개별 계약조건에 따라 달라질 수 있습니다.</p>

          <h2>제7조 광고성과 및 면책</h2>
          <p>1. 회사는 광고상품의 노출기회, 설정기능 및 운영도구를 제공하나, 특정한 조회수, 클릭수, 예약수, 매출 또는 투자수익률을 보장하지 않습니다.</p>
          <p>2. 광고성과는 지역, 업종, 가격대, 리뷰, 포트폴리오 품질, 시즌성, 경쟁상황, 이용자 선호 등 다양한 요소의 영향을 받습니다.</p>

          <h2>제8조 광고요금, 결제 및 환불</h2>
          <p>1. 광고요금은 정액제, 기간제, 노출형, 클릭형 또는 회사가 별도로 정한 방식으로 운영될 수 있습니다.</p>
          <p>2. 광고 결제, 세금계산, 환불, 위약금, 프로모션 혜택의 회수 등에 관한 사항은 개별 상품 안내 또는 별도 계약에서 정합니다.</p>
          <p>3. 부정한 방법으로 광고성과를 조작하거나 광고시스템을 악용한 경우 회사는 환불을 제한하고 손해배상을 청구할 수 있습니다.</p>

          <h2>제9조 광고자료의 권리 및 책임</h2>
          <p>광고소재에 포함되는 문구, 사진, 영상, 로고, 상표 및 기타 자료에 대한 권리와 책임은 광고주에게 있습니다. 광고주는 광고집행에 필요한 적법한 권리를 보유하여야 하며, 권리침해로 분쟁이 발생한 경우 이를 자신의 책임과 비용으로 해결하여야 합니다.</p>

          <h2>제10조 정책의 변경</h2>
          <p>회사는 관련 법령, 서비스 구조, 광고상품 변경 또는 운영상 필요에 따라 본 정책을 개정할 수 있으며, 중요한 변경사항은 서비스 화면 또는 개별 통지수단을 통해 안내합니다.</p>

          <h2>부칙</h2>
          <p><strong>본 정책은 2026년 4월 3일부터 시행합니다.</strong></p>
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
