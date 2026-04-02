import { Scissors } from "lucide-react";
import { useLocation } from "wouter";

const PRIMARY = "#2DB25E";

export default function AdPolicyPage() {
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
        <h1 style={{ fontSize: 28, fontWeight: 800, color: "#0F1A12", marginBottom: 8, letterSpacing: "-0.5px" }}>광고서비스 운영원칙</h1>
        <p style={{ fontSize: 14, color: "#888", marginBottom: 40 }}>최종 수정일: 2024년 1월 1일</p>

        {[
          {
            title: "제1조 (목적)",
            content: `본 광고서비스 운영원칙(이하 "운영원칙")은 수선집(이하 "회사")이 제공하는 광고서비스의 운영 기준을 정하고, 광고주와 이용자가 안전하고 신뢰할 수 있는 환경에서 서비스를 이용할 수 있도록 하는 것을 목적으로 합니다.`,
          },
          {
            title: "제2조 (적용 범위)",
            content: `본 운영원칙은 수선집 플랫폼 내에서 제공되는 모든 광고서비스에 적용됩니다.\n\n① 검색 광고: 이용자의 검색 결과에 노출되는 광고\n② 배너 광고: 플랫폼 내 지정된 영역에 표시되는 이미지·동영상 광고\n③ 추천 광고: 이용자의 이용 패턴을 기반으로 노출되는 맞춤형 광고\n④ 기타 회사가 제공하는 광고 형태`,
          },
          {
            title: "제3조 (광고 게재 기준)",
            content: `회사는 다음의 기준에 따라 광고를 게재합니다.\n\n① 광고 내용은 관련 법령 및 본 운영원칙을 준수하여야 합니다.\n② 허위·과장 광고, 부당한 비교 광고, 기만적 광고는 허용되지 않습니다.\n③ 타인의 저작권·상표권 등 지식재산권을 침해하는 광고는 허용되지 않습니다.\n④ 이용자에게 불쾌감을 주거나 미풍양속에 반하는 광고는 허용되지 않습니다.\n⑤ 회사의 서비스 취지에 부합하지 않는 광고는 게재를 거부하거나 중단할 수 있습니다.`,
          },
          {
            title: "제4조 (광고 표시)",
            content: `회사는 이용자가 광고와 일반 콘텐츠를 명확히 구별할 수 있도록 광고에 '광고', 'AD', '홍보' 등의 표시를 합니다. 광고 노출 방식 및 순위는 광고비, 품질 점수, 관련성 등 다양한 요소를 종합하여 결정됩니다.`,
          },
          {
            title: "제5조 (광고주의 책임)",
            content: `광고주는 다음 사항을 준수할 책임이 있습니다.\n\n① 광고 내용의 정확성 및 적법성에 대한 책임\n② 관련 법령(표시광고법, 소비자보호법 등) 준수\n③ 광고 상품·서비스에 대한 정확한 정보 제공\n④ 이용자 문의 및 불만에 대한 성실한 대응`,
          },
          {
            title: "제6조 (광고 금지 품목)",
            content: `다음에 해당하는 품목·서비스의 광고는 원칙적으로 금지됩니다.\n\n① 불법 제품 또는 서비스\n② 주류·담배 관련 제품\n③ 도박·사행성 관련 서비스\n④ 의약품·의료기기 관련 (관련 법령이 허용하는 경우 제외)\n⑤ 기타 관련 법령에 위반되거나 회사가 부적절하다고 판단하는 품목`,
          },
          {
            title: "제7조 (운영원칙의 변경)",
            content: `회사는 서비스 환경 변화, 법령 개정, 정책 변경 등의 사유로 본 운영원칙을 변경할 수 있으며, 변경 시에는 플랫폼 내 공지사항을 통해 사전에 안내합니다.`,
          },
          {
            title: "제8조 (문의)",
            content: `광고서비스와 관련한 문의사항은 아래 연락처로 문의해 주시기 바랍니다.\n\n이메일: contact-info@suseonzip.com`,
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
