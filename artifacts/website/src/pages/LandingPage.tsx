import React, { useState, useEffect, useCallback } from "react";
import { CheckCircle, MapPin, Clock, Star, Send, Mail, ArrowRight, Scissors, ChevronLeft, ChevronRight, Search, Building2, Smartphone, UserCheck, Phone } from "lucide-react";
import "./LandingPage.css";

declare global {
  interface Window {
    daum?: {
      Postcode: new (cfg: {
        oncomplete: (d: { address: string; roadAddress: string; jibunAddress: string }) => void;
      }) => { open(): void };
    };
  }
}

const PRIMARY = "#2DB25E";
const PRIMARY_DARK = "#239A4F";
const PRIMARY_LIGHT = "#E8FFF2";

function Header() {
  const scrollTo = (id: string) => {
    const el = document.getElementById(id);
    if (el) el.scrollIntoView({ behavior: "smooth" });
  };

  return (
    <header style={{
      position: "sticky", top: 0, zIndex: 50, background: "rgba(255,255,255,0.95)",
      backdropFilter: "blur(12px)", borderBottom: "1px solid #E5F0E8",
      boxShadow: "0 1px 3px rgba(0,0,0,0.06)",
    }}>
      <div style={{ maxWidth: 1100, margin: "0 auto", padding: "0 24px", display: "flex", alignItems: "center", justifyContent: "space-between", height: 64 }}>
        <div style={{ display: "flex", alignItems: "center", cursor: "pointer" }} onClick={() => scrollTo("hero")}>
          <img
            src={`${import.meta.env.BASE_URL}logo.png`}
            alt="수선집"
            style={{ height: 36, width: "auto", mixBlendMode: "multiply" }}
          />
        </div>
        <nav style={{ display: "flex", gap: 8, alignItems: "center" }}>
          <div className="lp-nav-links">
            {[
              { label: "서비스 소개", id: "features" },
              { label: "앱 다운로드", id: "download" },
              { label: "입점 안내", id: "onboarding" },
            ].map(item => (
              <button
                key={item.id}
                onClick={() => scrollTo(item.id)}
                style={{
                  background: "none", border: "none", cursor: "pointer",
                  padding: "8px 14px", borderRadius: 8, fontSize: 14, fontWeight: 600,
                  color: "#444",
                }}
                onMouseEnter={e => { (e.currentTarget as HTMLButtonElement).style.background = PRIMARY_LIGHT; (e.currentTarget as HTMLButtonElement).style.color = PRIMARY; }}
                onMouseLeave={e => { (e.currentTarget as HTMLButtonElement).style.background = "none"; (e.currentTarget as HTMLButtonElement).style.color = "#444"; }}
              >
                {item.label}
              </button>
            ))}
          </div>
          <div className="lp-header-actions">
            <button
              className="lp-header-download-btn"
              onClick={() => scrollTo("download")}
              style={{
                background: "white", color: PRIMARY, border: `1.5px solid ${PRIMARY}`, cursor: "pointer",
                padding: "7px 16px", borderRadius: 20, fontSize: 14, fontWeight: 700,
                transition: "all 0.2s", whiteSpace: "nowrap",
              }}
              onMouseEnter={e => { (e.currentTarget as HTMLButtonElement).style.background = PRIMARY_LIGHT; }}
              onMouseLeave={e => { (e.currentTarget as HTMLButtonElement).style.background = "white"; }}
            >
              앱 다운로드
            </button>
            <button
              className="lp-cta-btn"
              onClick={() => scrollTo("apply")}
              style={{
                background: PRIMARY, color: "white", border: "none", cursor: "pointer",
                padding: "8px 18px", borderRadius: 20, fontSize: 14, fontWeight: 700,
                transition: "background 0.2s", whiteSpace: "nowrap",
              }}
              onMouseEnter={e => { (e.currentTarget as HTMLButtonElement).style.background = PRIMARY_DARK; }}
              onMouseLeave={e => { (e.currentTarget as HTMLButtonElement).style.background = PRIMARY; }}
            >
              입점 신청하기
            </button>
          </div>
        </nav>
      </div>
    </header>
  );
}

function BannerCarousel() {
  const scrollTo = (id: string) => {
    const el = document.getElementById(id);
    if (el) el.scrollIntoView({ behavior: "smooth" });
  };

  const slides = [
    {
      key: "intro",
      bg: `linear-gradient(135deg, #C2E8D2 0%, #D8F2E6 60%, #EBF7F1 100%)`,
      badge: "수선 · 리폼 · 세탁 전문가 연결 플랫폼",
      badgeDot: PRIMARY,
      heading: (<>수선이 이렇게<br /><span style={{ color: PRIMARY }}>쉬울 줄 몰랐어요</span></>),
      headingColor: "#0F1A12",
      sub: "어디서 맡겨야 할지 몰라 미뤄뒀던 그 물건,\n지금 바로 가까운 전문가에게 맡겨보세요",
      subColor: "#5A6B5E",
      mascot: "mascot-sewing.png",
      actions: [
        {
          label: "앱 다운로드", icon: <ArrowRight size={18} />,
          style: { background: PRIMARY, color: "white", boxShadow: `0 4px 16px ${PRIMARY}40` },
          hoverBg: PRIMARY_DARK, onClick: () => scrollTo("download"),
        },
        {
          label: "전문가 입점 신청", icon: null,
          style: { background: "white", color: PRIMARY, border: `2px solid ${PRIMARY}` },
          hoverBg: PRIMARY_LIGHT, onClick: () => scrollTo("apply"),
        },
      ],
      stats: [
        { num: "내 주변", label: "전문가 연결" },
        { num: "1:1", label: "맞춤 채팅 상담" },
        { num: "간편", label: "수선 접수" },
      ],
      statsColor: PRIMARY,
    },
    {
      key: "expert",
      bg: `linear-gradient(135deg, #1A3A26 0%, #0F2A1A 60%, #0A1F14 100%)`,
      badge: "전문가 입점 안내",
      badgeDot: "#7EDBA4",
      heading: (<>내 가게를 더 많은<br /><span style={{ color: "#7EDBA4" }}>고객에게 알리세요</span></>),
      headingColor: "white",
      sub: "수선집에 입점하면 주변 고객과 바로 연결됩니다.\n별도 마케팅 없이도 꾸준한 예약을 받아보세요.",
      subColor: "rgba(255,255,255,0.75)",
      mascot: "mascot-front.png",
      actions: [
        {
          label: "입점 신청하기", icon: <ArrowRight size={18} />,
          style: { background: "#7EDBA4", color: "#0F2A1A", boxShadow: "0 4px 16px rgba(126,219,164,0.4)" },
          hoverBg: "#5ED090", onClick: () => scrollTo("apply"),
        },
        {
          label: "서비스 소개 보기", icon: null,
          style: { background: "rgba(255,255,255,0.12)", color: "white", border: "1.5px solid rgba(255,255,255,0.3)" },
          hoverBg: "rgba(255,255,255,0.2)", onClick: () => scrollTo("features"),
        },
      ],
      stats: [
        { num: "자동 노출", label: "주변 고객에게" },
        { num: "바로 연결", label: "예약 · 문의" },
        { num: "0원", label: "초기 입점비" },
      ],
      statsColor: "#7EDBA4",
    },
    {
      key: "app",
      bg: `linear-gradient(135deg, #1A3A30 0%, #0F2820 60%, #0A1E18 100%)`,
      badge: "앱 출시 준비 중",
      badgeDot: "#7EDBC8",
      heading: (<>언제 어디서나,<br /><span style={{ color: "#7EDBC8" }}>수선집 앱 하나로</span></>),
      headingColor: "white",
      sub: "찾고, 예약하고, 결제까지 한 번에.\niOS와 Android에서 곧 만나보세요.",
      subColor: "rgba(255,255,255,0.75)",
      mascot: "mascot-curious.png",
      actions: [
        {
          label: "앱 출시 알림 받기", icon: <ArrowRight size={18} />,
          style: { background: "#7EDBC8", color: "#0F2820", boxShadow: "0 4px 16px rgba(126,219,200,0.4)" },
          hoverBg: "#5ED0BB", onClick: () => scrollTo("download"),
        },
      ],
      stats: [
        { num: "iOS", label: "App Store" },
        { num: "Android", label: "Google Play" },
        { num: "5월 1일", label: "출시 예정" },
      ],
      statsColor: "#7EDBC8",
    },
  ];

  const [current, setCurrent] = useState(0);
  const [paused, setPaused] = useState(false);
  const [animating, setAnimating] = useState(false);

  const goTo = useCallback((idx: number) => {
    if (animating) return;
    setAnimating(true);
    setCurrent(idx);
    setTimeout(() => setAnimating(false), 500);
  }, [animating]);

  const prev = () => goTo((current - 1 + slides.length) % slides.length);
  const next = () => goTo((current + 1) % slides.length);

  useEffect(() => {
    if (paused) return;
    const timer = setInterval(() => {
      setCurrent(c => (c + 1) % slides.length);
    }, 5000);
    return () => clearInterval(timer);
  }, [paused, slides.length]);

  const slide = slides[current];

  return (
    <section
      id="hero"
      style={{ position: "relative", overflow: "hidden" }}
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
    >
      {/* Slides track */}
      <div style={{
        display: "flex",
        transform: `translateX(-${current * 100}%)`,
        transition: "transform 0.55s cubic-bezier(0.4,0,0.2,1)",
      }}>
        {slides.map((s) => (
          <div
            key={s.key}
            style={{
              minWidth: "100%",
              background: s.bg,
              padding: "80px 24px 88px",
            }}
          >
            <div className="lp-banner-inner" style={{ maxWidth: 1100, margin: "0 auto", display: "flex", alignItems: "center", gap: 32 }}>
              {/* Text */}
              <div className="lp-hero-text" style={{ flex: 1 }}>
                <div
                  className="lp-hero-badge"
                  style={{
                    display: "inline-flex", alignItems: "center", gap: 6,
                    background: "rgba(255,255,255,0.15)", border: "1px solid rgba(255,255,255,0.3)",
                    backdropFilter: "blur(8px)",
                    borderRadius: 20, padding: "6px 14px", marginBottom: 28,
                    fontSize: 13, color: s.headingColor === "white" ? "rgba(255,255,255,0.9)" : PRIMARY,
                    fontWeight: 600,
                    boxShadow: "0 2px 8px rgba(0,0,0,0.08)",
                  }}
                >
                  <span style={{ width: 7, height: 7, borderRadius: "50%", background: s.badgeDot, display: "inline-block" }} />
                  {s.badge}
                </div>
                <h1 style={{
                  fontSize: "clamp(34px, 5vw, 56px)", fontWeight: 900, lineHeight: 1.15,
                  color: s.headingColor, letterSpacing: "-1.5px", marginBottom: 20,
                }}>
                  {s.heading}
                </h1>
                <p style={{
                  fontSize: 17, color: s.subColor, lineHeight: 1.8,
                  marginBottom: 36, maxWidth: 460, whiteSpace: "pre-line",
                }}>
                  {s.sub}
                </p>
                <div style={{ display: "flex", gap: 12, flexWrap: "wrap" }}>
                  {s.actions.map(a => (
                    <button
                      key={a.label}
                      onClick={a.onClick}
                      style={{
                        ...a.style, border: (a.style as { border?: string }).border ?? "none",
                        cursor: "pointer", padding: "13px 26px", borderRadius: 14,
                        fontSize: 15, fontWeight: 700,
                        display: "flex", alignItems: "center", gap: 8,
                        transition: "all 0.2s",
                      }}
                      onMouseEnter={e => { (e.currentTarget as HTMLButtonElement).style.background = a.hoverBg; }}
                      onMouseLeave={e => { (e.currentTarget as HTMLButtonElement).style.background = (a.style.background as string); }}
                    >
                      {a.label} {a.icon}
                    </button>
                  ))}
                </div>
                <div className="lp-hero-stats" style={{ display: "flex", gap: 32, marginTop: 44, flexWrap: "wrap" }}>
                  {s.stats.map(st => (
                    <div key={st.label}>
                      <div style={{ fontSize: 26, fontWeight: 800, color: s.statsColor }}>{st.num}</div>
                      <div style={{ fontSize: 12, color: s.subColor, marginTop: 2 }}>{st.label}</div>
                    </div>
                  ))}
                </div>
              </div>
              {/* Mascot */}
              <div className="lp-hero-mascot" style={{ flex: "0 0 300px", display: "flex", alignItems: "center", justifyContent: "center" }}>
                <img
                  src={`${import.meta.env.BASE_URL}${s.mascot}`}
                  alt="마스코트"
                  style={{ width: "100%", maxWidth: 280 }}
                />
              </div>
            </div>
          </div>
        ))}
      </div>

      {/* Arrow buttons */}
      <button
        className="lp-banner-arrow lp-banner-arrow-left"
        onClick={prev}
        aria-label="이전 슬라이드"
      >
        <ChevronLeft size={22} />
      </button>
      <button
        className="lp-banner-arrow lp-banner-arrow-right"
        onClick={next}
        aria-label="다음 슬라이드"
      >
        <ChevronRight size={22} />
      </button>

      {/* Dot indicators */}
      <div style={{
        position: "absolute", bottom: 20, left: "50%", transform: "translateX(-50%)",
        display: "flex", gap: 8,
      }}>
        {slides.map((s, i) => (
          <button
            key={s.key}
            onClick={() => goTo(i)}
            style={{
              width: i === current ? 24 : 8, height: 8,
              borderRadius: 4, border: "none", cursor: "pointer",
              background: i === current ? "white" : "rgba(255,255,255,0.45)",
              transition: "all 0.3s ease",
              padding: 0,
            }}
            aria-label={`슬라이드 ${i + 1}`}
          />
        ))}
      </div>
    </section>
  );
}

function FeaturesSection() {
  const [activeTab, setActiveTab] = useState<"customer" | "business">("customer");

  const customerFeatures = [
    {
      icon: <MapPin size={28} />,
      title: "내 근처 전문가 찾기",
      desc: "위치 기반으로 가까운 수선 전문가를 빠르게 찾고, 포트폴리오와 리뷰를 보고 직접 선택하세요.",
      color: "#4F80E1",
      bg: "#EEF3FF",
    },
    {
      icon: <Star size={28} />,
      title: "검증된 수선 전문가",
      desc: "모든 전문가는 심사를 거쳐 등록되며, 실제 고객 리뷰로 품질을 미리 확인할 수 있습니다.",
      color: "#F5A623",
      bg: "#FFF8EC",
    },
    {
      icon: <Clock size={28} />,
      title: "간편한 예약과 채팅",
      desc: "앱에서 바로 예약하고, 전문가와 1:1 채팅으로 수선 내용을 꼼꼼히 조율하세요.",
      color: PRIMARY,
      bg: PRIMARY_LIGHT,
    },
    {
      icon: <CheckCircle size={28} />,
      title: "안전한 결제 시스템",
      desc: "견적 확인 및 예약 신청 완료 후 결제가 이루어지는 방식으로, 안심하고 서비스를 이용하세요.",
      color: "#E85454",
      bg: "#FFF0F0",
    },
  ];

  const businessFeatures = [
    {
      icon: <Search size={28} />,
      title: "더 많은 고객에게 노출",
      desc: "입점만 해도 반경 내 고객에게 자동 노출됩니다. 별도 마케팅 없이 꾸준한 예약을 받으세요.",
      color: PRIMARY,
      bg: PRIMARY_LIGHT,
    },
    {
      icon: <CheckCircle size={28} />,
      title: "투명한 수수료 구조",
      desc: "복잡한 계약 없이 명확한 수수료 구조로 운영됩니다. 초기 입점비 0원으로 부담 없이 시작하세요.",
      color: "#4F80E1",
      bg: "#EEF3FF",
    },
    {
      icon: <Clock size={28} />,
      title: "간편한 예약 관리",
      desc: "전문가 앱 하나로 예약 요청을 확인하고 일정을 조율하세요. 복잡한 장부 관리가 필요 없습니다.",
      color: "#F5A623",
      bg: "#FFF8EC",
    },
    {
      icon: <Star size={28} />,
      title: "빠른 정산",
      desc: "서비스 완료 후 영업일 3일 이내 정산. 안전하고 신속하게 수익을 받아가세요.",
      color: "#9B59B6",
      bg: "#F5EEF8",
    },
  ];

  const features = activeTab === "customer" ? customerFeatures : businessFeatures;

  return (
    <section id="features" style={{ padding: "80px 24px", background: "white" }}>
      <div style={{ maxWidth: 1100, margin: "0 auto" }}>
        <div style={{ textAlign: "center", marginBottom: 44, position: "relative" }}>
          <img
            src={`${import.meta.env.BASE_URL}mascot-front.png`}
            alt="마스코트"
            className="lp-features-mascot"
            style={{
              position: "absolute", right: -20, top: -30,
              width: 130, pointerEvents: "none",
            }}
          />
          <div style={{ fontSize: 13, fontWeight: 700, color: PRIMARY, letterSpacing: "0.08em", textTransform: "uppercase", marginBottom: 12 }}>
            서비스 소개
          </div>
          <h2 style={{ fontSize: "clamp(28px, 4vw, 40px)", fontWeight: 800, color: "#0F1A12", letterSpacing: "-0.5px" }}>
            수선집이 특별한 이유
          </h2>
          <p className="lp-features-desc" style={{ fontSize: 16, color: "#6B7A6E", marginTop: 12, maxWidth: 480, margin: "12px auto 0", wordBreak: "keep-all" }}>
            이용하는 고객도, 입점한 업주도 모두 만족하는 플랫폼
          </p>
        </div>

        {/* Tab switcher */}
        <div style={{ display: "flex", justifyContent: "center", marginBottom: 40 }}>
          <div style={{
            display: "inline-flex", background: "#F2F6F2", borderRadius: 14, padding: 4,
          }}>
            {([
              { key: "customer", label: "이용자 (고객)" },
              { key: "business", label: "업주 · 전문가" },
            ] as const).map(tab => (
              <button
                key={tab.key}
                onClick={() => setActiveTab(tab.key)}
                style={{
                  padding: "9px 22px", borderRadius: 11, fontSize: 14, fontWeight: 700,
                  border: "none", cursor: "pointer", transition: "all 0.2s",
                  background: activeTab === tab.key ? PRIMARY : "transparent",
                  color: activeTab === tab.key ? "white" : "#6B7A6E",
                  boxShadow: activeTab === tab.key ? `0 2px 10px ${PRIMARY}40` : "none",
                }}
              >
                {tab.label}
              </button>
            ))}
          </div>
        </div>

        <div className="lp-feature-grid" style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(240px, 1fr))", gap: 24 }}>
          {features.map(f => (
            <div
              key={f.title}
              className="lp-feature-card"
              style={{
                background: "white", borderRadius: 20, padding: "32px 28px",
                border: "1px solid #EDF2ED",
                boxShadow: "0 2px 12px rgba(0,0,0,0.04)",
                transition: "all 0.25s",
              }}
              onMouseEnter={e => { (e.currentTarget as HTMLDivElement).style.transform = "translateY(-4px)"; (e.currentTarget as HTMLDivElement).style.boxShadow = "0 8px 28px rgba(0,0,0,0.08)"; }}
              onMouseLeave={e => { (e.currentTarget as HTMLDivElement).style.transform = ""; (e.currentTarget as HTMLDivElement).style.boxShadow = "0 2px 12px rgba(0,0,0,0.04)"; }}
            >
              <div className="lp-feature-icon" style={{ width: 52, height: 52, borderRadius: 14, background: f.bg, display: "flex", alignItems: "center", justifyContent: "center", marginBottom: 20, color: f.color, boxShadow: `0 4px 14px ${f.color}25` }}>
                {f.icon}
              </div>
              <h3 className="lp-feature-title" style={{ fontSize: 18, fontWeight: 700, color: "#1A1A1A", marginBottom: 10 }}>{f.title}</h3>
              <p className="lp-feature-desc" style={{ fontSize: 14, color: "#6B7A6E", lineHeight: 1.7 }}>{f.desc}</p>
            </div>
          ))}
        </div>

        {activeTab === "business" && (
          <div style={{ textAlign: "center", marginTop: 36 }}>
            <button
              onClick={() => { const el = document.getElementById("apply"); if (el) el.scrollIntoView({ behavior: "smooth" }); }}
              style={{
                background: PRIMARY, color: "white", border: "none", cursor: "pointer",
                padding: "12px 28px", borderRadius: 14, fontSize: 15, fontWeight: 700,
                display: "inline-flex", alignItems: "center", gap: 8, transition: "background 0.2s",
              }}
              onMouseEnter={e => { (e.currentTarget as HTMLButtonElement).style.background = PRIMARY_DARK; }}
              onMouseLeave={e => { (e.currentTarget as HTMLButtonElement).style.background = PRIMARY; }}
            >
              지금 입점 신청하기 <ArrowRight size={16} />
            </button>
          </div>
        )}
      </div>
    </section>
  );
}

function HowItWorksSection() {
  const steps = [
    { num: "01", title: "확인", desc: "리뷰·거리·가격으로 내 주변 전문가를 비교해 선택", badge: null },
    { num: "02", title: "예약", desc: "원하는 날짜와 서비스를 선택하고 예약 완료", badge: null },
    { num: "03", title: "방문", desc: "이용자가 직접 업장을 방문해 수선 의뢰품을 맡김", badge: null },
    { num: "04", title: "수리", desc: "전문가가 꼼꼼하게 수선을 진행", badge: null },
    { num: "05", title: "완료", desc: "수선 완료 후 옷을 돌려받고 결제", badge: null },
  ];

  return (
    <section className="lp-hiw-section" style={{ padding: "80px 24px", background: "#F8FBF8" }}>
      <div style={{ maxWidth: 1100, margin: "0 auto" }}>
        <div style={{ textAlign: "center", marginBottom: 52 }}>
          <div style={{ fontSize: 13, fontWeight: 700, color: PRIMARY, letterSpacing: "0.08em", textTransform: "uppercase", marginBottom: 12 }}>
            이용 방법
          </div>
          <h2 style={{ fontSize: "clamp(28px, 4vw, 40px)", fontWeight: 800, color: "#0F1A12", letterSpacing: "-0.5px" }}>
            수선이 완료되기까지
          </h2>
        </div>

        <div className="hiw-stepper">
          {steps.map((step, i) => (
            <React.Fragment key={step.num}>
              <div className="hiw-step">
                <div className="hiw-step-content">
                  <div style={{ flexShrink: 0 }}>
                    <div style={{
                      width: 40, height: 40, borderRadius: "50%",
                      background: step.badge ? PRIMARY : "white",
                      color: step.badge ? "white" : PRIMARY,
                      border: `2px solid ${step.badge ? PRIMARY : `${PRIMARY}40`}`,
                      display: "flex", alignItems: "center", justifyContent: "center",
                      fontSize: 13, fontWeight: 800,
                      boxShadow: step.badge ? `0 4px 12px ${PRIMARY}30` : "none",
                    }}>
                      {step.num}
                    </div>
                  </div>
                  <div className="hiw-step-text" style={{ marginTop: 12 }}>
                    <div style={{ display: "flex", alignItems: "center", justifyContent: "center", gap: 6, flexWrap: "wrap" }}>
                      <span style={{ fontSize: 14, fontWeight: 700, color: "#0F1A12" }}>{step.title}</span>
                      {step.badge && (
                        <span style={{
                          fontSize: 10, fontWeight: 700, color: PRIMARY,
                          background: `${PRIMARY}15`, borderRadius: 20, padding: "2px 8px",
                          whiteSpace: "nowrap",
                        }}>
                          {step.badge}
                        </span>
                      )}
                    </div>
                    <p style={{ fontSize: 12, color: "#6B7A6E", margin: "4px 0 0", lineHeight: 1.5 }}>{step.desc}</p>
                  </div>
                </div>
              </div>
              {i < steps.length - 1 && <div className="hiw-connector" />}
            </React.Fragment>
          ))}
        </div>
      </div>
    </section>
  );
}

const APPLE_ICON = (
  <svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor">
    <path d="M18.71 19.5c-.83 1.24-1.71 2.45-3.05 2.47-1.34.03-1.77-.79-3.29-.79-1.53 0-2 .77-3.27.82-1.31.05-2.3-1.32-3.14-2.53C4.25 17 2.94 12.45 4.7 9.39c.87-1.52 2.43-2.48 4.12-2.51 1.28-.02 2.5.87 3.29.87.78 0 2.26-1.07 3.8-.91.65.03 2.47.26 3.64 1.98-.09.06-2.17 1.28-2.15 3.81.03 3.02 2.65 4.03 2.68 4.04-.03.07-.42 1.44-1.38 2.83M13 3.5c.73-.83 1.94-1.46 2.94-1.5.13 1.17-.34 2.35-1.04 3.19-.69.85-1.83 1.51-2.95 1.42-.15-1.15.41-2.35 1.05-3.11z" />
  </svg>
);
const PLAY_ICON = (
  <svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor">
    <path d="M3.18 23.99C3.45 24 3.73 23.93 4 23.78l11.34-6.38-2.5-2.5L3.18 23.99zm17.12-12.64c.44-.25.71-.72.7-1.23a1.44 1.44 0 0 0-.71-1.22L18 7.52l-2.83 2.83 2.83 2.83 2.3-1.83zM3 .22C2.73.06 2.45 0 2.18 0a1.5 1.5 0 0 0-1.5 1.5v21c0 .83.67 1.5 1.5 1.5.27 0 .55-.07.82-.22L15 17.46l-2.5-2.5L3 .22zM14.5 12l-11-11 2.5-2.5 11 11-2.5 2.5z" />
  </svg>
);

function AppCard({ title, desc, badge, badgeColor, appType }: { title: string; desc: string; badge: string; badgeColor: string; appType: "customer" | "expert" }) {
  const [email, setEmail] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [error, setError] = useState("");

  const handleNotify = async () => {
    if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      setError("유효한 이메일 주소를 입력해주세요.");
      return;
    }
    setSubmitting(true);
    setError("");
    try {
      const res = await fetch("/api/public/notify-signup", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, appType }),
      });
      const data = await res.json() as { success?: boolean; error?: string };
      if (res.ok && data.success) {
        setSubmitted(true);
      } else {
        setError(data.error ?? "등록에 실패했습니다. 다시 시도해주세요.");
      }
    } catch {
      setError("네트워크 오류가 발생했습니다.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div style={{
      background: "rgba(255,255,255,0.12)", borderRadius: 24, padding: "28px 24px",
      border: "1px solid rgba(255,255,255,0.2)", flex: 1,
    }}>
      <div style={{
        display: "inline-block", background: badgeColor, color: "white",
        fontSize: 11, fontWeight: 700, padding: "4px 10px", borderRadius: 20, marginBottom: 16,
      }}>{badge}</div>
      <h3 style={{ fontSize: 20, fontWeight: 800, color: "white", marginBottom: 10 }}>{title}</h3>
      <p style={{ fontSize: 14, color: "rgba(255,255,255,0.75)", lineHeight: 1.7, marginBottom: 24 }}>{desc}</p>

      {/* Store badges */}
      <div style={{ display: "flex", gap: 8, marginBottom: 24 }}>
        {([
          { icon: APPLE_ICON, label: "App Store" },
          { icon: PLAY_ICON, label: "Google Play" },
        ]).map(store => (
          <div
            key={store.label}
            style={{
              flex: 1, background: "rgba(255,255,255,0.1)",
              border: "1.5px solid rgba(255,255,255,0.18)",
              borderRadius: 10, padding: "9px 14px", fontSize: 13, fontWeight: 700,
              color: "rgba(255,255,255,0.5)",
              display: "flex", alignItems: "center", justifyContent: "center", gap: 6,
            }}
          >
            {store.icon} {store.label}
          </div>
        ))}
      </div>

      {/* Email notify form */}
      <div style={{
        background: "rgba(255,255,255,0.08)", borderRadius: 16, padding: "20px",
        border: "1px solid rgba(255,255,255,0.12)",
      }}>
        {submitted ? (
          <div style={{ textAlign: "center", padding: "8px 0" }}>
            <div style={{ width: 40, height: 40, borderRadius: "50%", background: "rgba(255,255,255,0.15)", margin: "0 auto 10px", display: "flex", alignItems: "center", justifyContent: "center" }}>
              <CheckCircle size={20} color="white" />
            </div>
            <p style={{ fontSize: 14, fontWeight: 700, color: "white", margin: "0 0 4px" }}>출시 알림 등록 완료!</p>
            <p style={{ fontSize: 12, color: "rgba(255,255,255,0.6)", margin: 0 }}>출시되면 바로 이메일로 알려드릴게요</p>
          </div>
        ) : (
          <>
            <p style={{ fontSize: 13, fontWeight: 700, color: "rgba(255,255,255,0.85)", marginBottom: 12 }}>
              출시 알림 받기
            </p>
            <div className="lp-notify-form" style={{ display: "flex", gap: 8 }}>
              <input
                type="email"
                value={email}
                onChange={e => { setEmail(e.target.value); setError(""); }}
                placeholder="이메일 주소 입력"
                style={{
                  flex: 1, minWidth: 0, padding: "10px 14px", borderRadius: 10, fontSize: 13,
                  border: error ? "1.5px solid #F87171" : "1.5px solid rgba(255,255,255,0.2)",
                  background: "rgba(255,255,255,0.1)", color: "white", outline: "none",
                  fontFamily: "inherit",
                }}
                onKeyDown={e => { if (e.key === "Enter") void handleNotify(); }}
              />
              <button
                className="lp-notify-btn"
                onClick={() => void handleNotify()}
                disabled={submitting}
                style={{
                  background: "white", color: PRIMARY, border: "none", cursor: submitting ? "not-allowed" : "pointer",
                  padding: "10px 16px", borderRadius: 10, fontSize: 13, fontWeight: 700,
                  whiteSpace: "nowrap", transition: "opacity 0.2s",
                  opacity: submitting ? 0.7 : 1, flexShrink: 0,
                }}
              >
                {submitting ? "..." : "알림 신청"}
              </button>
            </div>
            {error && <p style={{ fontSize: 12, color: "#F87171", marginTop: 8, margin: "6px 0 0" }}>{error}</p>}
            <p style={{ fontSize: 11, color: "rgba(255,255,255,0.35)", marginTop: 8, margin: "8px 0 0" }}>
              출시 예정: 2025년 5월 · iOS 및 Android 동시 출시
            </p>
          </>
        )}
      </div>
    </div>
  );
}

function AppDownloadSection() {
  return (
    <section id="download" style={{
      padding: "80px 24px",
      background: `linear-gradient(135deg, ${PRIMARY} 0%, ${PRIMARY_DARK} 100%)`,
    }}>
      <div style={{ maxWidth: 1100, margin: "0 auto" }}>
        <div style={{ textAlign: "center", marginBottom: 48 }}>
          <div style={{ fontSize: 13, fontWeight: 700, color: "rgba(255,255,255,0.7)", letterSpacing: "0.08em", textTransform: "uppercase", marginBottom: 12 }}>
            앱 다운로드
          </div>
          <h2 style={{ fontSize: "clamp(28px, 4vw, 40px)", fontWeight: 800, color: "white", letterSpacing: "-0.5px", marginBottom: 12 }}>
            지금 수선집 앱을 다운로드하세요
          </h2>
          <p style={{ fontSize: 16, color: "rgba(255,255,255,0.8)", lineHeight: 1.7 }}>
            iOS와 Android에서 모두 이용 가능합니다
          </p>
        </div>
        <div className="lp-app-cards">
          <AppCard
            title="이용자 앱"
            desc="가까운 수선 전문가를 검색하고 예약·결제까지 한 번에. 수선 진행 상황을 실시간으로 확인하세요."
            badge="고객용"
            badgeColor="rgba(255,255,255,0.25)"
            appType="customer"
          />
          <AppCard
            title="전문가 앱"
            desc="수선 예약을 관리하고 고객과 채팅으로 소통하세요. 더 많은 고객과 편리하게 연결됩니다."
            badge="전문가용"
            badgeColor="rgba(255,255,255,0.25)"
            appType="expert"
          />
        </div>
      </div>
    </section>
  );
}

function BusinessOnboardingSection() {
  const scrollTo = (id: string) => {
    const el = document.getElementById(id);
    if (el) el.scrollIntoView({ behavior: "smooth" });
  };

  const shopSteps = [
    {
      num: 1,
      title: "입점 신청 폼 작성",
      desc: "업체명·대표자·연락처 등 기본 정보를 아래 입점 신청 폼에서 작성합니다.",
    },
    {
      num: 2,
      title: "운영팀 검토 및 업장 생성",
      desc: "수선집 운영팀이 신청 내용을 검토 후 영업일 1~3일 내에 업장을 생성합니다.",
    },
    {
      num: 3,
      title: "소속 전문가에게 앱 안내",
      desc: "업장이 생성되면 소속 전문가에게 수선집 전문가 앱 다운로드를 안내하세요.",
    },
  ];

  const expertSteps = [
    {
      num: 1,
      title: "전문가 앱 다운로드",
      desc: "App Store 또는 Google Play에서 '수선집 전문가' 앱을 설치합니다.",
    },
    {
      num: 2,
      title: "소속 업체명 입력 후 가입",
      desc: "가입 시 소속 업체명을 정확히 입력하면 해당 업장에 자동으로 연결됩니다.",
    },
    {
      num: 3,
      title: "운영팀이 전문가 할당",
      desc: "운영팀이 가입 신청을 확인하고 업장에 최종 할당하면 서비스 이용이 시작됩니다.",
    },
  ];

  return (
    <section id="onboarding" style={{ padding: "96px 24px", background: "white" }}>
      <div style={{ maxWidth: 1060, margin: "0 auto" }}>
        {/* Header */}
        <div className="lp-onboarding-header" style={{ textAlign: "center", marginBottom: 64 }}>
          <span style={{
            display: "inline-block", fontSize: 12, fontWeight: 700, color: PRIMARY,
            letterSpacing: "0.12em", textTransform: "uppercase",
            background: PRIMARY_LIGHT, borderRadius: 20, padding: "5px 14px", marginBottom: 16,
          }}>
            입점 안내
          </span>
          <h2 style={{ fontSize: "clamp(26px, 3.5vw, 38px)", fontWeight: 800, color: "#0F1A12", letterSpacing: "-0.5px", marginBottom: 16 }}>
            두 흐름을 동시에 진행하세요
          </h2>
          <p style={{ fontSize: 16, color: "#6B7A6E", lineHeight: 1.75, maxWidth: 500, margin: "0 auto" }}>
            상호 대표가 입점 신청을 하면,<br />
            소속 전문가들도 함께 앱에 가입해야 서비스가 시작됩니다.
          </p>
        </div>

        {/* Two columns */}
        <div className="lp-onboarding-cols">
          {/* Column 1: 상호 대표 */}
          <div className="lp-onboarding-card" style={{ flex: 1 }}>
            {/* Card header */}
            <div style={{
              background: `linear-gradient(135deg, ${PRIMARY}, ${PRIMARY_DARK})`,
              borderRadius: "20px 20px 0 0", padding: "22px 28px",
              display: "flex", alignItems: "center", gap: 10,
            }}>
              <div style={{
                width: 36, height: 36, borderRadius: "50%", background: "rgba(255,255,255,0.2)",
                display: "flex", alignItems: "center", justifyContent: "center",
              }}>
                <Building2 size={18} color="white" />
              </div>
              <div>
                <div style={{ fontSize: 13, color: "rgba(255,255,255,0.75)", fontWeight: 600, marginBottom: 1 }}>상호 대표</div>
                <div style={{ fontSize: 16, color: "white", fontWeight: 800 }}>입점 신청 흐름</div>
              </div>
            </div>
            {/* Steps */}
            <div style={{
              background: "white", borderRadius: "0 0 20px 20px",
              border: "1.5px solid #E5F0E8", borderTop: "none",
              padding: "28px 28px 32px",
            }}>
              {shopSteps.map((step, i) => (
                <React.Fragment key={step.num}>
                  <div style={{ display: "flex", gap: 16, alignItems: "flex-start" }}>
                    <div style={{ flexShrink: 0 }}>
                      <div style={{
                        width: 40, height: 40, borderRadius: "50%",
                        background: `${PRIMARY}12`, color: PRIMARY,
                        display: "flex", alignItems: "center", justifyContent: "center",
                        fontSize: 16, fontWeight: 800,
                      }}>
                        {step.num}
                      </div>
                    </div>
                    <div style={{ flex: 1 }}>
                      <div style={{ fontSize: 15, fontWeight: 700, color: "#0F1A12", marginBottom: 5, lineHeight: 1.4 }}>
                        {step.title}
                      </div>
                      <p style={{ fontSize: 13.5, color: "#6B7A6E", lineHeight: 1.75, margin: 0 }}>
                        {step.desc}
                      </p>
                    </div>
                  </div>
                  {i < shopSteps.length - 1 && (
                    <div style={{
                      width: 1, height: 24,
                      borderLeft: `2px dashed ${PRIMARY}30`,
                      marginLeft: 19, margin: "10px 0 10px 19px",
                    }} />
                  )}
                </React.Fragment>
              ))}
            </div>
          </div>

          {/* Connection bridge */}
          <div className="lp-onboarding-bridge">
            <div style={{
              background: `${PRIMARY}10`, border: `1.5px solid ${PRIMARY}30`,
              borderRadius: 16, padding: "14px 16px",
              display: "flex", flexDirection: "column", alignItems: "center", gap: 6,
            }}>
              <ArrowRight size={20} color={PRIMARY} />
              <span style={{ fontSize: 11, fontWeight: 700, color: PRIMARY, textAlign: "center", lineHeight: 1.4, whiteSpace: "nowrap" }}>
                앱 가입<br />안내
              </span>
            </div>
          </div>

          {/* Column 2: 소속 전문가 */}
          <div className="lp-onboarding-card" style={{ flex: 1 }}>
            {/* Card header */}
            <div style={{
              background: "linear-gradient(135deg, #4F80E1, #3A6BC8)",
              borderRadius: "20px 20px 0 0", padding: "22px 28px",
              display: "flex", alignItems: "center", gap: 10,
            }}>
              <div style={{
                width: 36, height: 36, borderRadius: "50%", background: "rgba(255,255,255,0.2)",
                display: "flex", alignItems: "center", justifyContent: "center",
              }}>
                <Smartphone size={18} color="white" />
              </div>
              <div>
                <div style={{ fontSize: 13, color: "rgba(255,255,255,0.75)", fontWeight: 600, marginBottom: 1 }}>소속 전문가</div>
                <div style={{ fontSize: 16, color: "white", fontWeight: 800 }}>앱 가입 흐름</div>
              </div>
            </div>
            {/* Steps */}
            <div style={{
              background: "white", borderRadius: "0 0 20px 20px",
              border: "1.5px solid #E5F0E8", borderTop: "none",
              padding: "28px 28px 32px",
            }}>
              {expertSteps.map((step, i) => (
                <React.Fragment key={step.num}>
                  <div style={{ display: "flex", gap: 16, alignItems: "flex-start" }}>
                    <div style={{ flexShrink: 0 }}>
                      <div style={{
                        width: 40, height: 40, borderRadius: "50%",
                        background: "#4F80E112", color: "#4F80E1",
                        display: "flex", alignItems: "center", justifyContent: "center",
                        fontSize: 16, fontWeight: 800,
                      }}>
                        {step.num}
                      </div>
                    </div>
                    <div style={{ flex: 1 }}>
                      <div style={{ fontSize: 15, fontWeight: 700, color: "#0F1A12", marginBottom: 5, lineHeight: 1.4 }}>
                        {step.title}
                      </div>
                      <p style={{ fontSize: 13.5, color: "#6B7A6E", lineHeight: 1.75, margin: 0 }}>
                        {step.desc}
                      </p>
                    </div>
                  </div>
                  {i < expertSteps.length - 1 && (
                    <div style={{
                      width: 1, height: 24,
                      borderLeft: "2px dashed #4F80E130",
                      margin: "10px 0 10px 19px",
                    }} />
                  )}
                </React.Fragment>
              ))}
            </div>
          </div>
        </div>

        {/* Bottom note */}
        <div style={{
          marginTop: 40, background: "#F8FBF8",
          border: "1.5px solid #E5F0E8", borderRadius: 16,
          padding: "24px 28px", display: "flex", flexDirection: "column",
          alignItems: "center", gap: 16, textAlign: "center",
        }}>
          <div style={{ display: "flex", alignItems: "center", gap: 12, justifyContent: "center" }}>
            <div style={{
              width: 36, height: 36, borderRadius: "50%", background: PRIMARY_LIGHT,
              display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0,
            }}>
              <Smartphone size={16} color={PRIMARY} />
            </div>
            <div>
              <p style={{ fontSize: 14, fontWeight: 700, color: "#0F1A12", margin: "0 0 2px" }}>
                전문가 앱 출시 알림을 받고 싶으신가요?
              </p>
              <p style={{ fontSize: 13, color: "#6B7A6E", margin: 0 }}>
                아래 앱 다운로드 섹션에서 이메일 알림 신청을 해주세요.
              </p>
            </div>
          </div>
          <button
            onClick={() => scrollTo("download")}
            style={{
              background: "white", color: PRIMARY, border: `1.5px solid ${PRIMARY}`,
              cursor: "pointer", padding: "9px 24px", borderRadius: 10,
              fontSize: 13.5, fontWeight: 700,
              display: "flex", alignItems: "center", gap: 6, whiteSpace: "nowrap",
              transition: "all 0.2s",
            }}
            onMouseEnter={e => {
              (e.currentTarget as HTMLButtonElement).style.background = PRIMARY;
              (e.currentTarget as HTMLButtonElement).style.color = "white";
            }}
            onMouseLeave={e => {
              (e.currentTarget as HTMLButtonElement).style.background = "white";
              (e.currentTarget as HTMLButtonElement).style.color = PRIMARY;
            }}
          >
            앱 다운로드 섹션 보기
            <ArrowRight size={14} />
          </button>
        </div>
      </div>
    </section>
  );
}

function ApplicationSection() {
  const [form, setForm] = useState({
    shopName: "", ownerName: "", phone: "", businessPhone: "", email: "",
    address: "", detailAddress: "", businessType: "", message: "",
  });
  const [submitting, setSubmitting] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [error, setError] = useState("");
  const [agreedToPrivacy, setAgreedToPrivacy] = useState(false);

  useEffect(() => {
    if (document.getElementById("daum-postcode-script")) return;
    const script = document.createElement("script");
    script.id = "daum-postcode-script";
    script.src = "https://t1.daumcdn.net/mapjsapi/bundle/postcode/prod/postcode.v2.js";
    document.head.appendChild(script);
  }, []);

  const handleAddressSearch = () => {
    if (!window.daum?.Postcode) {
      alert("주소 검색 서비스를 불러오는 중입니다. 잠시 후 다시 시도해주세요.");
      return;
    }
    new window.daum.Postcode({
      oncomplete: (data) => {
        const addr = data.roadAddress || data.jibunAddress || data.address;
        setForm(f => ({ ...f, address: addr }));
        setError("");
      },
    }).open();
  };

  const handleChange = (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>) => {
    setForm(f => ({ ...f, [e.target.name]: e.target.value }));
    setError("");
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.shopName || !form.ownerName || !form.phone || !form.email || !form.address) {
      setError("필수 항목을 모두 입력해주세요.");
      return;
    }
    setSubmitting(true);
    setError("");
    try {
      const res = await fetch("/api/public/shop-apply", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(form),
      });
      const data = await res.json() as { success?: boolean; error?: string };
      if (res.ok && data.success) {
        setSubmitted(true);
      } else {
        setError(data.error ?? "신청에 실패했습니다. 다시 시도해주세요.");
      }
    } catch {
      setError("네트워크 오류가 발생했습니다. 잠시 후 다시 시도해주세요.");
    } finally {
      setSubmitting(false);
    }
  };

  const inputStyle: React.CSSProperties = {
    width: "100%", padding: "12px 14px", borderRadius: 10, fontSize: 14,
    border: "1.5px solid #D8E4DC", outline: "none", boxSizing: "border-box",
    background: "white", color: "#1A1A1A", fontFamily: "inherit",
    transition: "border-color 0.2s",
  };

  const labelStyle: React.CSSProperties = {
    display: "block", fontSize: 13, fontWeight: 600, color: "#374140", marginBottom: 6,
  };

  return (
    <section id="apply" style={{ padding: "80px 24px", background: "white" }}>
      <div style={{ maxWidth: 680, margin: "0 auto" }}>
        <div style={{ textAlign: "center", marginBottom: 40 }}>
          <img
            src={`${import.meta.env.BASE_URL}mascot-curious.png`}
            alt="두리번 마스코트"
            style={{ width: 110, marginBottom: 8 }}
          />
          <div style={{ fontSize: 13, fontWeight: 700, color: PRIMARY, letterSpacing: "0.08em", textTransform: "uppercase", marginBottom: 12 }}>
            입점 신청
          </div>
          <h2 style={{ fontSize: "clamp(28px, 4vw, 40px)", fontWeight: 800, color: "#0F1A12", letterSpacing: "-0.5px" }}>
            수선집 입점 신청
          </h2>
          <p style={{ fontSize: 16, color: "#6B7A6E", lineHeight: 1.7, marginTop: 12 }}>
            이 신청은 <strong style={{ color: "#0F1A12" }}>상호 대표(사업자)</strong> 전용입니다.<br />
            신청 후 검토를 거쳐 최대 3일 내에 연락드리며, 업장 생성 후 소속 전문가들이 전문가 앱으로 가입합니다.
          </p>
          <div style={{
            display: "inline-flex", alignItems: "center", gap: 8, marginTop: 14,
            background: "#FFF8EC", border: "1px solid #F5A62340",
            borderRadius: 10, padding: "8px 16px",
          }}>
            <UserCheck size={15} color="#F5A623" />
            <span style={{ fontSize: 13, color: "#8B6914", fontWeight: 600 }}>
              소속 전문가는 전문가 앱에서 별도로 가입합니다
            </span>
          </div>
        </div>

        {submitted ? (
          <div style={{
            background: PRIMARY_LIGHT, border: `1.5px solid ${PRIMARY}40`, borderRadius: 20,
            padding: "48px 32px", textAlign: "center",
          }}>
            <div style={{ width: 56, height: 56, background: PRIMARY, borderRadius: "50%", margin: "0 auto 20px", display: "flex", alignItems: "center", justifyContent: "center" }}>
              <CheckCircle size={28} color="white" />
            </div>
            <h3 style={{ fontSize: 22, fontWeight: 800, color: "#0F1A12", marginBottom: 10 }}>신청이 완료되었습니다!</h3>
            <p style={{ fontSize: 15, color: "#5A6B5E", lineHeight: 1.7 }}>
              입점 신청을 받았습니다. 검토 후 입력하신 이메일/전화번호로 연락드리겠습니다.
            </p>
            <p style={{ fontSize: 13, color: "#8A9E8E", marginTop: 8 }}>처리 기간: 영업일 기준 1~3일</p>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="lp-form-box" style={{
            background: "#FAFCFA", borderRadius: 20, padding: "36px",
            border: "1px solid #E5F0E8",
            boxShadow: "0 4px 20px rgba(45,178,94,0.06)",
          }}>
            <div className="lp-form-row" style={{ marginBottom: 20 }}>
              <div>
                <label style={labelStyle}>업체명 <span style={{ color: "#E85454" }}>*</span></label>
                <input
                  name="shopName" value={form.shopName} onChange={handleChange}
                  placeholder="예) 홍길동 수선점"
                  style={inputStyle}
                  onFocus={e => { e.currentTarget.style.borderColor = PRIMARY; }}
                  onBlur={e => { e.currentTarget.style.borderColor = "#D8E4DC"; }}
                />
              </div>
              <div>
                <label style={labelStyle}>대표자명 <span style={{ color: "#E85454" }}>*</span></label>
                <input
                  name="ownerName" value={form.ownerName} onChange={handleChange}
                  placeholder="예) 홍길동"
                  style={inputStyle}
                  onFocus={e => { e.currentTarget.style.borderColor = PRIMARY; }}
                  onBlur={e => { e.currentTarget.style.borderColor = "#D8E4DC"; }}
                />
              </div>
            </div>

            <div className="lp-form-row" style={{ marginBottom: 20 }}>
              <div>
                <label style={labelStyle}>담당자 연락처 <span style={{ color: "#E85454" }}>*</span></label>
                <input
                  name="phone" value={form.phone} onChange={handleChange}
                  placeholder="010-0000-0000"
                  style={inputStyle}
                  onFocus={e => { e.currentTarget.style.borderColor = PRIMARY; }}
                  onBlur={e => { e.currentTarget.style.borderColor = "#D8E4DC"; }}
                />
              </div>
              <div>
                <label style={labelStyle}>전화번호(유선) <span style={{ color: "#A0B0A4", fontWeight: 400 }}>(선택)</span></label>
                <input
                  name="businessPhone" value={form.businessPhone} onChange={handleChange}
                  placeholder="02-0000-0000"
                  style={inputStyle}
                  onFocus={e => { e.currentTarget.style.borderColor = PRIMARY; }}
                  onBlur={e => { e.currentTarget.style.borderColor = "#D8E4DC"; }}
                />
              </div>
            </div>

            <div className="lp-form-row" style={{ marginBottom: 20 }}>
              <div>
                <label style={labelStyle}>이메일 <span style={{ color: "#E85454" }}>*</span></label>
                <input
                  name="email" value={form.email} onChange={handleChange}
                  type="email" placeholder="예) shop@example.com"
                  style={inputStyle}
                  onFocus={e => { e.currentTarget.style.borderColor = PRIMARY; }}
                  onBlur={e => { e.currentTarget.style.borderColor = "#D8E4DC"; }}
                />
              </div>
              <div />
            </div>

            <div style={{ marginBottom: 20 }}>
              <label style={labelStyle}>업체 주소 <span style={{ color: "#E85454" }}>*</span></label>
              <div style={{ display: "flex", gap: 8 }}>
                <input
                  readOnly
                  tabIndex={0}
                  value={form.address}
                  placeholder="주소 검색을 클릭해 주소를 검색하세요"
                  onClick={handleAddressSearch}
                  onKeyDown={e => { if (e.key === "Enter" || e.key === " ") handleAddressSearch(); }}
                  style={{
                    ...inputStyle, flex: 1, cursor: "pointer",
                    color: form.address ? "#1A1A1A" : "#9CA3AF",
                  }}
                />
                <button
                  type="button"
                  onClick={handleAddressSearch}
                  style={{
                    background: PRIMARY, color: "white", border: "none", cursor: "pointer",
                    padding: "0 16px", borderRadius: 10, fontSize: 13, fontWeight: 700,
                    display: "flex", alignItems: "center", gap: 6, whiteSpace: "nowrap",
                    flexShrink: 0,
                  }}
                >
                  <Search size={15} /> 주소 검색
                </button>
              </div>
              {form.address && (
                <input
                  name="detailAddress"
                  value={form.detailAddress}
                  onChange={handleChange}
                  placeholder="상세주소 입력 (동/호수, 건물명 등)"
                  style={{ ...inputStyle, marginTop: 8 }}
                  onFocus={e => { e.currentTarget.style.borderColor = PRIMARY; }}
                  onBlur={e => { e.currentTarget.style.borderColor = "#D8E4DC"; }}
                />
              )}
            </div>

            <div style={{ marginBottom: 20 }}>
              <label style={labelStyle}>수선 분야</label>
              <select
                name="businessType" value={form.businessType} onChange={handleChange}
                style={{ ...inputStyle, cursor: "pointer" }}
                onFocus={e => { e.currentTarget.style.borderColor = PRIMARY; }}
                onBlur={e => { e.currentTarget.style.borderColor = "#D8E4DC"; }}
              >
                <option value="">분야를 선택해주세요</option>
                <option value="수선">수선</option>
                <option value="세탁">세탁</option>
                <option value="기타">기타</option>
              </select>
            </div>

            <div style={{ marginBottom: 24 }}>
              <label style={labelStyle}>추가 메시지 <span style={{ color: "#A0B0A4", fontWeight: 400 }}>(선택)</span></label>
              <textarea
                name="message" value={form.message} onChange={handleChange}
                placeholder="경력, 전문 분야 등 추가 정보를 자유롭게 기재해주세요"
                rows={4}
                style={{ ...inputStyle, resize: "vertical", lineHeight: 1.6 }}
                onFocus={e => { e.currentTarget.style.borderColor = PRIMARY; }}
                onBlur={e => { e.currentTarget.style.borderColor = "#D8E4DC"; }}
              />
            </div>

            {error && (
              <div style={{
                background: "#FFF0F0", border: "1px solid #FECACA", borderRadius: 10,
                padding: "12px 14px", fontSize: 14, color: "#B91C1C", marginBottom: 20,
              }}>
                {error}
              </div>
            )}

            <label style={{
              display: "flex", alignItems: "center", gap: 10, cursor: "pointer",
              marginBottom: 16, userSelect: "none",
            }}>
              <input
                type="checkbox"
                checked={agreedToPrivacy}
                onChange={e => setAgreedToPrivacy(e.target.checked)}
                style={{
                  width: 18, height: 18, accentColor: PRIMARY,
                  cursor: "pointer", flexShrink: 0,
                }}
              />
              <span style={{ fontSize: 14, color: "#374140", lineHeight: 1.5 }}>
                <span style={{ color: "#B91C1C", fontWeight: 700, marginRight: 2 }}>(필수)</span>
                개인정보 수집 및 이용에 동의합니다.
              </span>
            </label>

            <button
              type="submit"
              disabled={submitting || !agreedToPrivacy}
              style={{
                width: "100%",
                background: submitting || !agreedToPrivacy ? "#A0C8B0" : PRIMARY,
                color: "white",
                border: "none",
                cursor: submitting || !agreedToPrivacy ? "not-allowed" : "pointer",
                padding: "14px", borderRadius: 12, fontSize: 16, fontWeight: 700,
                display: "flex", alignItems: "center", justifyContent: "center", gap: 8,
                transition: "background 0.2s",
                opacity: !agreedToPrivacy ? 0.6 : 1,
              }}
              onMouseEnter={e => { if (!submitting && agreedToPrivacy) (e.currentTarget as HTMLButtonElement).style.background = PRIMARY_DARK; }}
              onMouseLeave={e => { if (!submitting && agreedToPrivacy) (e.currentTarget as HTMLButtonElement).style.background = PRIMARY; }}
            >
              <Send size={16} />
              {submitting ? "신청 중..." : "입점 신청서 제출"}
            </button>
          </form>
        )}
      </div>
    </section>
  );
}

function Footer() {
  const scrollTo = (id: string) => {
    const el = document.getElementById(id);
    if (el) el.scrollIntoView({ behavior: "smooth" });
  };

  return (
    <footer style={{
      background: "#0F1A12",
      color: "rgba(255,255,255,0.6)",
      padding: "48px 24px 32px",
    }}>
      <div style={{ maxWidth: 1100, margin: "0 auto" }}>
        <div className="lp-footer-cols" style={{ display: "flex", gap: 48, flexWrap: "wrap", marginBottom: 32 }}>
          <div style={{ flex: 1, minWidth: 220 }}>
            <div style={{ marginBottom: 14 }}>
              <div style={{ background: "white", borderRadius: 12, display: "inline-flex", alignItems: "center", justifyContent: "center", padding: "6px 12px" }}>
                <img
                  src={`${import.meta.env.BASE_URL}logo.png`}
                  alt="수선집 로고"
                  style={{ height: 32, mixBlendMode: "multiply" }}
                />
              </div>
            </div>
            <p style={{ fontSize: 13, lineHeight: 1.8, maxWidth: 280 }}>
              소중한 옷을 믿고 맡길 수 있는<br />수선 전문가 연결 플랫폼
            </p>
          </div>
          <div>
            <h4 style={{ color: "white", fontWeight: 700, fontSize: 14, marginBottom: 14 }}>서비스</h4>
            <ul style={{ listStyle: "none", padding: 0, margin: 0, display: "flex", flexDirection: "column", gap: 8 }}>
              {[
                { label: "서비스 소개", action: () => scrollTo("features") },
                { label: "앱 다운로드", action: () => scrollTo("download") },
                { label: "입점 신청", action: () => scrollTo("apply") },
              ].map(item => (
                <li key={item.label}>
                  <button
                    onClick={item.action}
                    style={{ background: "none", border: "none", cursor: "pointer", color: "rgba(255,255,255,0.55)", fontSize: 14, padding: 0, textAlign: "left" }}
                  >
                    {item.label}
                  </button>
                </li>
              ))}
            </ul>
          </div>
          <div>
            <h4 style={{ color: "white", fontWeight: 700, fontSize: 14, marginBottom: 14 }}>약관 및 정책</h4>
            <ul style={{ listStyle: "none", padding: 0, margin: 0, display: "flex", flexDirection: "column", gap: 8 }}>
              {[
                { label: "이용약관", href: "/terms" },
                { label: "개인정보처리방침", href: "/privacy" },
                { label: "위치기반서비스 이용약관", href: "/location-terms" },
                { label: "전자금융거래 이용약관", href: "/finance-terms" },
                { label: "광고서비스 운영정책", href: "/ad-policy" },
              ].map(item => (
                <li key={item.label}>
                  <a href={item.href} style={{ color: "rgba(255,255,255,0.55)", fontSize: 14, textDecoration: "none" }}
                    onMouseEnter={e => { (e.currentTarget as HTMLAnchorElement).style.color = "white"; }}
                    onMouseLeave={e => { (e.currentTarget as HTMLAnchorElement).style.color = "rgba(255,255,255,0.55)"; }}
                  >{item.label}</a>
                </li>
              ))}
            </ul>
          </div>
          <div>
            <h4 style={{ color: "white", fontWeight: 700, fontSize: 14, marginBottom: 14 }}>고객센터</h4>
            <ul style={{ listStyle: "none", padding: 0, margin: 0, display: "flex", flexDirection: "column", gap: 10 }}>
              <li style={{ fontSize: 13, color: "rgba(255,255,255,0.55)" }}>
                운영시간 평일 09:00 – 18:00<br />(주말·공휴일 휴무)
              </li>
              <li style={{ display: "flex", alignItems: "center", gap: 8, fontSize: 14, marginTop: 4 }}>
                <Phone size={13} />
                <a href="tel:0264972200" style={{ color: "rgba(255,255,255,0.6)", textDecoration: "none" }}>
                  02-6497-2200
                </a>
              </li>
              <li style={{ display: "flex", alignItems: "center", gap: 8, fontSize: 14 }}>
                <Mail size={13} />
                <a href="mailto:contact@suseonzip.com" style={{ color: "rgba(255,255,255,0.6)", textDecoration: "none" }}>
                  contact@suseonzip.com
                </a>
              </li>
            </ul>
          </div>
        </div>

        <div style={{ borderTop: "1px solid rgba(255,255,255,0.12)", paddingTop: 24, marginBottom: 20 }}>
          <p className="lp-footer-info" style={{ fontSize: 12, lineHeight: 2, color: "rgba(255,255,255,0.35)", margin: 0 }}>
            <strong style={{ color: "rgba(255,255,255,0.5)", fontWeight: 700 }}>상호명</strong> 수선집&nbsp;&nbsp;
            <strong style={{ color: "rgba(255,255,255,0.5)", fontWeight: 700 }}>대표</strong> 김성진&nbsp;&nbsp;
            <strong style={{ color: "rgba(255,255,255,0.5)", fontWeight: 700 }}>사업자등록번호</strong> 770-04-03725&nbsp;&nbsp;
            <strong style={{ color: "rgba(255,255,255,0.5)", fontWeight: 700 }}>통신판매업 신고번호</strong> 2026-고양덕양구-0923<br />
            <strong style={{ color: "rgba(255,255,255,0.5)", fontWeight: 700 }}>사업장 주소</strong> 경기도 고양시 덕양구 청초로 66, 덕은리버워크 A동 1519호&nbsp;&nbsp;
            <strong style={{ color: "rgba(255,255,255,0.5)", fontWeight: 700 }}>이메일</strong> contact@suseonzip.com<br />
            수선집은 통신판매중개자로서 거래 당사자가 아니며, 전문가가 제공하는 서비스 및 재화에 관한 의무와 책임은 해당 전문가에게 있습니다.
          </p>
        </div>

        <div style={{ borderTop: "1px solid rgba(255,255,255,0.08)", paddingTop: 16, fontSize: 12, color: "rgba(255,255,255,0.3)" }}>
          <span>© 2025 수선집. All rights reserved.</span>
        </div>
      </div>
    </footer>
  );
}

export default function LandingPage() {
  return (
    <div style={{ fontFamily: "'Noto Sans KR', 'Inter', -apple-system, sans-serif" }}>
      <Header />
      <BannerCarousel />
      <FeaturesSection />
      <HowItWorksSection />
      <BusinessOnboardingSection />
      <AppDownloadSection />
      <ApplicationSection />
      <Footer />
    </div>
  );
}
