import { useLocation } from "wouter";
import { Helmet } from "react-helmet-async";

  const PRIMARY = "#2DB25E";
  const BASE_URL = import.meta.env.BASE_URL;

  const CONTENT = `<p><h1>데이터 제공 정책</h1></p><p>[현행] 2023년 07월 12일 시행안</p><p><ul><li>[현행] 2023년 07월 12일 시행안</li></ul></p><p><strong>수선집 데이터 제공 정책</strong></p><p><strong>제 1장 : 목적</strong></p><p>이 원칙은 수선집(이하 “회사”)이 서비스를 운영하면서 구축하는 데이터 또는 데이터베이스를 외부에 제공함에 있어 적절한 기준을 제시하는 것을 목적으로 합니다. 이를 통하여 회사의 중요한 자산인 시스템과 데이터 권리를 보호하고, 서비스가 안정적으로 유지될 수 있도록 합니다.</p><p><strong>제2장 : 기본 원칙</strong></p><p>1. 회사의 데이터(데이터베이스를 포함. 이하 같음)는 회사가 상당한 노력과 투자를 통하여 구축한 성과물로서 관련법에 의거 보호를 받습니다.</p><p>2. 누구든지 회사의 노력으로 만들어진 성과물인 데이터를 회사와 사전 협의 없이 무단으로 수집 또는 이용하거나 제3자에게 제공할 수 없습니다.</p><p>3. 누구든지 수선집 데이터 제공 정책을 위반할 경우, 회사는 회원의 경우 회원이 가입한 약관에서 정한 조치를, 회원이 아닐 경우 법적 조치를 포함하여 접근 차단 조치를 취할 수 있습니다.</p><p>4. 회사는 데이터를 제공함에 있어 회사의 서비스 안정성을 최우선으로 고려하고, 제3자의 권리가 침해될 수 있는 데이터(개인정보, 리뷰 등)에 대한 제공과 접근은 허용하지 않습니다.</p><p><strong>제3장 : 데이터 제공의 방식</strong></p><p>1. 데이터의 제공은 원칙적으로 개별적인 API(Application Programming Interface) 구축을 통해서만 가능하며, 이를 위하여 사전에 회사와 데이터 제공 및 제반 비용 부담 등에 대한 별도 약정을 체결하여야 합니다(이러한 방식을 API 서비스라 함).</p><p>2. 회사는 API 서비스를 제공함에 있어서 API 서비스의 범위, 이용 가능 시간, 이용 가능 횟수 등을 지정할 수 있으며, 회사의 데이터를 이용하고자 하는 모든 자(이하 이용자)는 그와 같이 정해진 제공 조건에 따라서만 API 서비스를 이용할 수 있습니다.</p><p>3. 이용자는 API 서비스 이용에 있어 당사가 별도로 규정하는 API 이용 정책을 따라야 합니다.</p><p><strong>제4장 : 데이터 접근의 제한</strong></p><p>1. 회사는 회사 서비스를 운영하여 구축되는 데이터를 robots.txt파일등의 보호장치로써 보호하고 있습니다. 따라서 robots.txt로 보호되고 있는 데이터에 접근하여 이를 수집하는 행위를 원칙적으로 불허합니다.</p><p>2. 그 외 회사는 회사의 데이터 보호를 위하여 아래의 행위를 금지합니다.</p><p><ul><li>정당한 접근권한 없이 또는 허용된 접근권한을 넘어 회사 서비스의 정보통신망에 침입하는 행위( ID, PW를 양도, 대여받아 사용하는 행위를 포함함)</li></ul></p><p><ul><li> 회사 서비스에 가입한 자가 자신의 ID, PW를 제3자에게 양도, 대여하는 것은 물론 단순 이용하도록 하는 행위</li></ul></p><p><ul><li> 회사의 상당한 투자나 노력으로 만들어진 성과를 무단으로 사용하거나 부정하게 사용하는 행위</li></ul></p><p><ul><li> 리버스엔지니어링, 디컴파일, 디스어셈블 및 기타 일체의 가공행위를 통해 회사 서비스 또는 데이터를 복제, 분해, 모방 또는 기타의 방법으로 변형하는 행위</li></ul></p><p><ul><li> 자동 접속 프로그램 또는 해킹 프로그램 등을 사용하는 등 “회사”가 제공하지 않은 일체의 크롤링 방법을 통하여 “회사”의 앱/웹/서버에 접근하여 데이터를 수집, 이용하는 행위</li></ul></p><p><ul><li> 회사 서비스 제공 목적과 부합하지 않는 목적으로 서비스를 이용하여 회사의 서버, DB 등 정보처리자원을 소모하게 하는 행위</li></ul></p><p><ul><li> 기타 형법, 저작권법, 정보통신망 이용촉진 및 정보보호 등에 관한 법률, 전기통신사업법, 개인정보보호법, 부정경쟁방지 및 영업비밀보호에 관한 법률 등 관련 법령에 위반되는 행위</li></ul></p><p>3. 제3장의 약정 체결이 불가능한 사정이 존재하는 이용자가 회사의 데이터에 접근하기 위해서는 회사와 데이터 접근 범위 및 방식 등을 정하여 별도로 약정을 체결해야 합니다. 회사와 합의하지 않은 방식 또는 허용된 범위를 초과한 접근에 대해서는 법적 조치를 포함하여 접근 차단 조치를 취할 수 있습니다.</p>`;

  const contentStyle: React.CSSProperties = {
    fontSize: 14,
    color: "#333",
    lineHeight: 1.8,
  };

  export default function DataPolicyPage() {
    const [, navigate] = useLocation();

    return (
      <div style={{ minHeight: "100vh", background: "#FAFAFA" }}>
        <Helmet>
          <title>데이터 제공 정책 | 수선집</title>
          <meta name="description" content="수선집 데이터 제공 정책을 확인하세요. 데이터 수집·이용 원칙 및 외부 제공 기준을 안내합니다." />
          <meta name="robots" content="noindex, nofollow" />
        </Helmet>
        <header style={{
          position: "sticky", top: 0, zIndex: 50, background: "rgba(255,255,255,0.95)",
          backdropFilter: "blur(12px)", borderBottom: "1px solid #E5F0E8",
          boxShadow: "0 1px 3px rgba(0,0,0,0.06)",
        }}>
          <div style={{ maxWidth: 1100, margin: "0 auto", padding: "0 24px", display: "flex", alignItems: "center", height: 64 }}>
            <button
              onClick={() => navigate("/")}
              style={{ background: "none", border: "none", cursor: "pointer", display: "flex", alignItems: "center" }}
            >
              <div style={{ background: "white", borderRadius: 10, display: "inline-flex", alignItems: "center", justifyContent: "center", padding: "4px 10px" }}>
                <img src={`${BASE_URL}logo.png`} alt="수선집" style={{ height: 28, mixBlendMode: "multiply" }} />
              </div>
            </button>
          </div>
        </header>

        <main style={{ maxWidth: 760, margin: "0 auto", padding: "56px 24px 80px" }}>
          <p style={{ fontSize: 12, color: "#999", marginBottom: 40 }}>시행일: 2023년 7월 12일</p>

          <style>{`
            .policy-content h1 { font-size: 22px; font-weight: 800; color: #0F1A12; margin: 32px 0 12px; }
            .policy-content h2 { font-size: 16px; font-weight: 700; color: #0F1A12; margin: 28px 0 10px; }
            .policy-content h3 { font-size: 14px; font-weight: 700; color: #1A1A1A; margin: 20px 0 8px; }
            .policy-content p { margin: 8px 0; font-size: 14px; color: #444; line-height: 1.85; }
            .policy-content strong { font-weight: 700; color: #1A1A1A; }
            .policy-content ul { margin: 8px 0 8px 20px; padding: 0; }
            .policy-content li { margin: 4px 0; font-size: 14px; color: #444; line-height: 1.8; }
            .policy-content hr { border: none; border-top: 1px solid #E5F0E8; margin: 24px 0; }
            .policy-content table { width: 100%; border-collapse: collapse; margin: 12px 0; font-size: 13px; }
            .policy-content th { background: #F0F7F0; font-weight: 700; padding: 8px 12px; border: 1px solid #D8E4DC; text-align: left; }
            .policy-content td { padding: 8px 12px; border: 1px solid #D8E4DC; vertical-align: top; }
          `}</style>

          <div className="policy-content" style={contentStyle} dangerouslySetInnerHTML={{ __html: CONTENT }} />

          <div style={{ marginTop: 56, paddingTop: 24, borderTop: "1px solid #E5F0E8", fontSize: 12, color: "#999" }}>
            <p style={{ margin: "4px 0" }}>수선집 | 대표: 김성진 | 사업자등록번호: 770-04-03725</p>
            <p style={{ margin: "4px 0" }}>경기도 고양시 덕양구 청초로 66, 덕은리버워크 A동 1519호</p>
            <p style={{ margin: "4px 0" }}>이메일: contact@suseonzip.com</p>
          </div>
        </main>
      </div>
    );
  }
  