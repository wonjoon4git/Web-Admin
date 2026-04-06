import React, { useState, useEffect, useCallback } from "react";
import { Helmet } from "react-helmet-async";
import {
  CheckCircle, MapPin, Clock, Star, Send, Mail, ArrowRight,
  Search, Building2, Smartphone, UserCheck,
  Briefcase, Instagram, ChevronLeft, ChevronRight, ChevronDown, Pause, Play,
} from "lucide-react";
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

type VisitorType = "customer" | "expert" | null;

function Header({ visitorType, setVisitorType }: { visitorType: VisitorType; setVisitorType: (v: VisitorType) => void }) {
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
        <div style={{ display: "flex", alignItems: "center", cursor: "pointer" }} onClick={() => { setVisitorType(null); scrollTo("top"); }}>
          <img
            src={`${import.meta.env.BASE_URL}logo.png`}
            alt="수선집"
            style={{ height: 36, width: "auto", mixBlendMode: "multiply" }}
          />
        </div>
        <nav style={{ display: "flex", gap: 8, alignItems: "center" }}>
          <div className="lp-nav-links">
            {visitorType === "customer" && [
              { label: "서비스 소개", id: "features" },
              { label: "앱 다운로드", id: "download" },
            ].map(item => (
              <button
                key={item.id}
                onClick={() => scrollTo(item.id)}
                style={{
                  background: "none", border: "none", cursor: "pointer",
                  padding: "8px 14px", borderRadius: 8, fontSize: 14, fontWeight: 600, color: "#444",
                }}
                onMouseEnter={e => { (e.currentTarget as HTMLButtonElement).style.background = PRIMARY_LIGHT; (e.currentTarget as HTMLButtonElement).style.color = PRIMARY; }}
                onMouseLeave={e => { (e.currentTarget as HTMLButtonElement).style.background = "none"; (e.currentTarget as HTMLButtonElement).style.color = "#444"; }}
              >
                {item.label}
              </button>
            ))}
            {visitorType === "expert" && [
              { label: "서비스 소개", id: "biz-features" },
              { label: "앱 다운로드", id: "expert-download" },
              { label: "입점 신청", id: "apply" },
            ].map(item => (
              <button
                key={item.id}
                onClick={() => scrollTo(item.id)}
                style={{
                  background: "none", border: "none", cursor: "pointer",
                  padding: "8px 14px", borderRadius: 8, fontSize: 14, fontWeight: 600, color: "#444",
                }}
                onMouseEnter={e => { (e.currentTarget as HTMLButtonElement).style.background = PRIMARY_LIGHT; (e.currentTarget as HTMLButtonElement).style.color = PRIMARY; }}
                onMouseLeave={e => { (e.currentTarget as HTMLButtonElement).style.background = "none"; (e.currentTarget as HTMLButtonElement).style.color = "#444"; }}
              >
                {item.label}
              </button>
            ))}
          </div>
          {visitorType === null && (
            <>
              <button
                onClick={() => setVisitorType("customer")}
                style={{
                  background: "white", color: PRIMARY, border: `1.5px solid ${PRIMARY}`, cursor: "pointer",
                  padding: "7px 16px", borderRadius: 20, fontSize: 14, fontWeight: 700, transition: "all 0.2s",
                }}
                onMouseEnter={e => { (e.currentTarget as HTMLButtonElement).style.background = PRIMARY_LIGHT; }}
                onMouseLeave={e => { (e.currentTarget as HTMLButtonElement).style.background = "white"; }}
              >
                이용자
              </button>
              <button
                onClick={() => setVisitorType("expert")}
                style={{
                  background: PRIMARY, color: "white", border: "none", cursor: "pointer",
                  padding: "8px 18px", borderRadius: 20, fontSize: 14, fontWeight: 700, transition: "background 0.2s",
                }}
                onMouseEnter={e => { (e.currentTarget as HTMLButtonElement).style.background = PRIMARY_DARK; }}
                onMouseLeave={e => { (e.currentTarget as HTMLButtonElement).style.background = PRIMARY; }}
              >
                업주 · 전문가
              </button>
            </>
          )}
          {visitorType !== null && (
            <button
              onClick={() => setVisitorType(null)}
              style={{
                background: "#F2F6F2", color: "#5A6B5E", border: "none", cursor: "pointer",
                padding: "7px 14px", borderRadius: 20, fontSize: 13, fontWeight: 600, transition: "all 0.2s",
              }}
              onMouseEnter={e => { (e.currentTarget as HTMLButtonElement).style.background = "#E5EDE5"; }}
              onMouseLeave={e => { (e.currentTarget as HTMLButtonElement).style.background = "#F2F6F2"; }}
            >
              처음으로
            </button>
          )}
        </nav>
      </div>
    </header>
  );
}

function SplitScreen({ onSelect }: { onSelect: (v: "customer" | "expert") => void }) {
  const [hovered, setHovered] = useState<"customer" | "expert" | null>(null);

  return (
    <div className="lp-split-screen">
      {/* 이용자 패널 (좌 / 상) */}
      <div
        className="lp-split-panel lp-split-customer"
        style={{ flex: hovered === "customer" ? "1.35" : hovered === "expert" ? "0.65" : "1" }}
        onClick={() => onSelect("customer")}
        onMouseEnter={() => setHovered("customer")}
        onMouseLeave={() => setHovered(null)}
      >
        <div className="lp-split-content">
          <div className="lp-split-icon-wrap lp-split-icon-customer">
            <Smartphone size={36} />
          </div>
          <div className="lp-split-label" style={{ color: "#166534" }}>이용자 (고객)</div>
          <h2 className="lp-split-title" style={{ color: "#0F1A12" }}>
            수선을<br />맡기고 싶어요
          </h2>
          <p className="lp-split-desc" style={{ color: "#4A5E50" }}>
            내 근처 전문가를 찾고<br />간편하게 예약·결제하세요
          </p>
          <div className="lp-split-cta lp-split-cta-customer">
            시작하기 <ArrowRight size={18} />
          </div>
        </div>
      </div>

      {/* 중앙 로고 오버레이 */}
      <div className="lp-split-logo-overlay">
        <img
          src={`${import.meta.env.BASE_URL}logo.png`}
          alt="수선집"
        />
        <span className="lp-split-logo-tagline">수선 · 리폼 전문가 연결 플랫폼</span>
      </div>

      {/* 전문가 패널 (우 / 하) */}
      <div
        className="lp-split-panel lp-split-expert"
        style={{ flex: hovered === "expert" ? "1.35" : hovered === "customer" ? "0.65" : "1" }}
        onClick={() => onSelect("expert")}
        onMouseEnter={() => setHovered("expert")}
        onMouseLeave={() => setHovered(null)}
      >
        <div className="lp-split-content">
          <div className="lp-split-icon-wrap lp-split-icon-expert">
            <Briefcase size={36} />
          </div>
          <div className="lp-split-label" style={{ color: "#7EDBA4" }}>업주 · 전문가</div>
          <h2 className="lp-split-title" style={{ color: "white" }}>
            내 가게를<br />알리고 싶어요
          </h2>
          <p className="lp-split-desc" style={{ color: "rgba(255,255,255,0.65)" }}>
            수선집에 입점하면 주변 고객과<br />바로 연결됩니다
          </p>
          <div className="lp-split-cta lp-split-cta-expert">
            입점 안내 보기 <ArrowRight size={18} />
          </div>
        </div>
      </div>
    </div>
  );
}

// ─── Hero Carousel ─────────────────────────────────────────────────────────
type CarouselSlide = {
  badge: string;
  title: React.ReactNode;
  desc: string;
  primaryBtn: { label: string; scrollTo?: string; href?: string };
  secondaryBtn?: { label: string; scrollTo?: string; href?: string };
  stats?: { num: string; label: string }[];
  bottomContent?: React.ReactNode;
  mascotSrc?: string;
  bgOverride?: string;
  accentColor?: string;
  accentHover?: string;
  reversed?: boolean;
  themeOverride?: "light" | "dark";
};

function HeroCarousel({
  id,
  slides,
  theme,
}: {
  id: string;
  slides: CarouselSlide[];
  theme: "light" | "dark";
}) {
  const [idx, setIdx] = useState(0);
  const [visible, setVisible] = useState(true);
  const [paused, setPaused] = useState(false);

  const goTo = useCallback((next: number) => {
    setVisible(false);
    setTimeout(() => { setIdx(next); setVisible(true); }, 300);
  }, []);

  const prev = useCallback(() => {
    goTo((idx - 1 + slides.length) % slides.length);
  }, [idx, slides.length, goTo]);

  const next = useCallback(() => {
    goTo((idx + 1) % slides.length);
  }, [idx, slides.length, goTo]);

  useEffect(() => {
    if (paused) return;
    const t = setInterval(() => {
      setVisible(false);
      setTimeout(() => {
        setIdx(cur => (cur + 1) % slides.length);
        setVisible(true);
      }, 300);
    }, 4800);
    return () => clearInterval(t);
  }, [slides.length, paused]);

  const scrollTo = (target: string) => {
    const el = document.getElementById(target);
    if (el) el.scrollIntoView({ behavior: "smooth" });
  };

  const handleBtn = (btn: { scrollTo?: string; href?: string }) => {
    if (btn.href) window.open(btn.href, "_blank");
    else if (btn.scrollTo) scrollTo(btn.scrollTo);
  };

  const s = slides[idx];
  const isLight = (s.themeOverride ?? theme) === "light";
  const accent = s.accentColor ?? (isLight ? PRIMARY : "#7EDBA4");
  const accentHover = s.accentHover ?? (isLight ? PRIMARY_DARK : "#5ED090");
  const sectionBg = s.bgOverride ?? (isLight
    ? "linear-gradient(135deg, #C2E8D2 0%, #D8F2E6 60%, #EBF7F1 100%)"
    : "linear-gradient(135deg, #1A3A26 0%, #0F2A1A 60%, #0A1F14 100%)");
  const titleColor = isLight ? "#0F1A12" : "white";
  const descColor = isLight ? "#5A6B5E" : "rgba(255,255,255,0.75)";
  const statLabelColor = isLight ? "#5A6B5E" : "rgba(255,255,255,0.6)";
  const badgeBg = isLight ? "rgba(255,255,255,0.65)" : "rgba(255,255,255,0.1)";
  const primaryBtnTextColor = isLight ? "white" : "#0A0A14";
  const secondaryBtnBg = isLight ? "white" : "rgba(255,255,255,0.1)";
  const secondaryBtnColor = isLight ? accent : "white";
  const secondaryBtnBorder = isLight ? `2px solid ${accent}` : "1.5px solid rgba(255,255,255,0.25)";
  const secondaryBtnHoverBg = isLight ? `${accent}15` : "rgba(255,255,255,0.18)";
  const dotInactive = isLight ? "rgba(45,178,94,0.2)" : "rgba(255,255,255,0.25)";

  const fadeStyle: React.CSSProperties = {
    opacity: visible ? 1 : 0,
    transform: visible ? "translateY(0)" : "translateY(10px)",
    transition: "opacity 0.3s, transform 0.3s",
  };

  const textBlock = (
    <div className="lp-hero-text" style={{ flex: 1, ...fadeStyle }}>
      <div style={{
        display: "inline-flex", alignItems: "center", gap: 6,
        background: badgeBg, border: `1px solid ${accent}40`,
        borderRadius: 20, padding: "6px 14px", marginBottom: 28,
        fontSize: 14, color: accent, fontWeight: 600,
      }}>
        <span style={{ width: 7, height: 7, borderRadius: "50%", background: accent, display: "inline-block" }} />
        {s.badge}
      </div>
      <h1 style={{
        fontSize: "clamp(38px, 5.5vw, 62px)", fontWeight: 900, lineHeight: 1.15,
        color: titleColor, letterSpacing: "-1.5px", marginBottom: 22,
      }}>
        {s.title}
      </h1>
      <p style={{
        fontSize: 18, lineHeight: 1.8, marginBottom: 36, maxWidth: 480, whiteSpace: "pre-line",
        color: descColor,
      }}>
        {s.desc}
      </p>
      <div className="lp-hero-btn-group" style={{ display: "flex", gap: 12, flexWrap: "wrap" }}>
        <button
          onClick={() => handleBtn(s.primaryBtn)}
          style={{
            background: accent, color: primaryBtnTextColor,
            border: "none", cursor: "pointer", padding: "13px 26px",
            borderRadius: 14, fontSize: 16, fontWeight: 700,
            display: "flex", alignItems: "center", gap: 8,
            boxShadow: `0 4px 16px ${accent}50`, transition: "all 0.2s",
          }}
          onMouseEnter={e => { (e.currentTarget as HTMLButtonElement).style.background = accentHover; }}
          onMouseLeave={e => { (e.currentTarget as HTMLButtonElement).style.background = accent; }}
        >
          {s.primaryBtn.label} <ArrowRight size={18} />
        </button>
        {s.secondaryBtn && (
          <button
            onClick={() => s.secondaryBtn && handleBtn(s.secondaryBtn)}
            style={{
              background: secondaryBtnBg, color: secondaryBtnColor,
              border: secondaryBtnBorder,
              cursor: "pointer", padding: "13px 26px", borderRadius: 14, fontSize: 16, fontWeight: 700,
              transition: "all 0.2s",
            }}
            onMouseEnter={e => { (e.currentTarget as HTMLButtonElement).style.background = secondaryBtnHoverBg; }}
            onMouseLeave={e => { (e.currentTarget as HTMLButtonElement).style.background = secondaryBtnBg; }}
          >
            {s.secondaryBtn.label}
          </button>
        )}
      </div>
      {s.stats && (
        <div className="lp-hero-stats" style={{ display: "flex", gap: 32, marginTop: 44, flexWrap: "wrap" }}>
          {s.stats.map(st => (
            <div key={st.label}>
              <div style={{ fontSize: 28, fontWeight: 800, color: accent }}>{st.num}</div>
              <div style={{ fontSize: 13, marginTop: 2, color: statLabelColor }}>{st.label}</div>
            </div>
          ))}
        </div>
      )}
      {s.bottomContent}
    </div>
  );

  const mascotBlock = s.mascotSrc ? (
    <div
      className="lp-hero-mascot"
      style={{
        flex: "0 0 300px", display: "flex", alignItems: "center", justifyContent: "center",
        opacity: visible ? 1 : 0, transition: "opacity 0.3s",
      }}
    >
      <img src={s.mascotSrc} alt="마스코트" style={{ width: "100%", maxWidth: 280 }} />
    </div>
  ) : (
    <div className="lp-hero-mascot" style={{ flex: "0 0 300px", display: "flex", alignItems: "center", justifyContent: "center" }}>
      {/* Instagram visual */}
      <div style={{
        width: 220, height: 220, borderRadius: 48,
        background: "linear-gradient(135deg, #f9ce34 0%, #ee2a7b 50%, #6228d7 100%)",
        display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center",
        boxShadow: "0 24px 64px rgba(238,42,123,0.35)",
        opacity: visible ? 1 : 0, transition: "opacity 0.3s",
      }}>
        <Instagram size={80} color="white" strokeWidth={1.5} />
        <div style={{ color: "white", fontWeight: 800, fontSize: 18, marginTop: 12, letterSpacing: "-0.5px" }}>@suseonzip</div>
      </div>
    </div>
  );

  return (
    <section id={id} style={{ background: sectionBg, padding: "80px 24px 72px", transition: "background 0.4s" }}>
      <div className="lp-banner-inner" style={{ maxWidth: 1100, margin: "0 auto", display: "flex", alignItems: "center", gap: 32, minHeight: 500 }}>
        {s.reversed ? <>{mascotBlock}{textBlock}</> : <>{textBlock}{mascotBlock}</>}
      </div>
      {/* ── 슬라이드 컨트롤 pill ── */}
      <div style={{ display: "flex", justifyContent: "center", marginTop: 32 }}>
        <div style={{
          display: "inline-flex", alignItems: "center", gap: 2,
          background: isLight ? "rgba(255,255,255,0.72)" : "rgba(255,255,255,0.10)",
          backdropFilter: "blur(16px)", WebkitBackdropFilter: "blur(16px)",
          border: isLight ? "1.5px solid rgba(0,0,0,0.07)" : "1.5px solid rgba(255,255,255,0.14)",
          borderRadius: 999,
          padding: "5px 6px",
          boxShadow: isLight ? "0 2px 14px rgba(0,0,0,0.09)" : "0 2px 14px rgba(0,0,0,0.35)",
        }}>
          {/* 이전 */}
          <button
            onClick={prev}
            aria-label="이전 슬라이드"
            className="lp-ctrl-btn"
            style={{
              width: 30, height: 30, borderRadius: "50%", padding: 0, border: "none",
              background: "transparent",
              color: isLight ? "#3A4A3E" : "rgba(255,255,255,0.80)",
              cursor: "pointer", display: "flex", alignItems: "center", justifyContent: "center",
              transition: "background 0.18s",
            }}
            onMouseEnter={e => { (e.currentTarget as HTMLButtonElement).style.background = isLight ? "rgba(0,0,0,0.07)" : "rgba(255,255,255,0.14)"; }}
            onMouseLeave={e => { (e.currentTarget as HTMLButtonElement).style.background = "transparent"; }}
          >
            <ChevronLeft size={15} strokeWidth={2.2} />
          </button>

          {/* 도트 */}
          <div style={{ display: "flex", gap: 5, alignItems: "center", padding: "0 6px" }}>
            {slides.map((_, i) => (
              <button
                key={i}
                onClick={() => goTo(i)}
                aria-label={`슬라이드 ${i + 1}`}
                style={{
                  width: i === idx ? 20 : 6, height: 6, borderRadius: 3, padding: 0,
                  background: i === idx ? accent : dotInactive,
                  border: "none", cursor: "pointer", transition: "all 0.35s ease",
                  flexShrink: 0,
                }}
              />
            ))}
          </div>

          {/* 구분선 */}
          <div style={{
            width: 1, height: 16, margin: "0 3px",
            background: isLight ? "rgba(0,0,0,0.10)" : "rgba(255,255,255,0.15)",
            flexShrink: 0,
          }} />

          {/* 멈춤/재생 */}
          <button
            onClick={() => setPaused(p => !p)}
            aria-label={paused ? "재생" : "멈춤"}
            style={{
              width: 30, height: 30, borderRadius: "50%", padding: 0, border: "none",
              background: "transparent",
              color: isLight ? "#3A4A3E" : "rgba(255,255,255,0.80)",
              cursor: "pointer", display: "flex", alignItems: "center", justifyContent: "center",
              transition: "background 0.18s",
            }}
            onMouseEnter={e => { (e.currentTarget as HTMLButtonElement).style.background = isLight ? "rgba(0,0,0,0.07)" : "rgba(255,255,255,0.14)"; }}
            onMouseLeave={e => { (e.currentTarget as HTMLButtonElement).style.background = "transparent"; }}
          >
            {paused
              ? <Play size={13} strokeWidth={2.2} style={{ marginLeft: 1 }} />
              : <Pause size={13} strokeWidth={2.2} />}
          </button>

          {/* 다음 */}
          <button
            onClick={next}
            aria-label="다음 슬라이드"
            style={{
              width: 30, height: 30, borderRadius: "50%", padding: 0, border: "none",
              background: "transparent",
              color: isLight ? "#3A4A3E" : "rgba(255,255,255,0.80)",
              cursor: "pointer", display: "flex", alignItems: "center", justifyContent: "center",
              transition: "background 0.18s",
            }}
            onMouseEnter={e => { (e.currentTarget as HTMLButtonElement).style.background = isLight ? "rgba(0,0,0,0.07)" : "rgba(255,255,255,0.14)"; }}
            onMouseLeave={e => { (e.currentTarget as HTMLButtonElement).style.background = "transparent"; }}
          >
            <ChevronRight size={15} strokeWidth={2.2} />
          </button>
        </div>
      </div>
    </section>
  );
}

function CustomerHeroSection() {
  const BASE = import.meta.env.BASE_URL;
  const slides: CarouselSlide[] = [
    {
      badge: "이용자 서비스 안내",
      title: <>수선이 이렇게<br /><span style={{ color: PRIMARY }}>쉬울 줄 몰랐어요</span></>,
      desc: "어디서 맡겨야 할지 몰라 미뤄뒀던 그 물건,\n지금 바로 가까운 전문가에게 맡겨보세요",
      primaryBtn: { label: "앱 다운로드", scrollTo: "download" },
      secondaryBtn: { label: "서비스 소개 보기", scrollTo: "features" },
      stats: [
        { num: "내 주변", label: "전문가 연결" },
        { num: "1:1", label: "맞춤 채팅 상담" },
        { num: "간편", label: "수선 접수" },
      ],
      mascotSrc: `${BASE}mascot-sewing.png`,
    },
    {
      badge: "위치 기반 매칭",
      title: <>내 근처 전문가를<br /><span style={{ color: "#4F80E1" }}>지금 바로 찾아보세요</span></>,
      desc: "리뷰와 포트폴리오를 보고 믿을 수 있는 전문가를\n직접 비교하고 선택하세요",
      primaryBtn: { label: "앱 다운로드", scrollTo: "download" },
      secondaryBtn: { label: "이용 방법 보기", scrollTo: "how-it-works" },
      stats: [
        { num: "검증된", label: "전문가만 등록" },
        { num: "실시간", label: "리뷰 확인" },
        { num: "바로", label: "예약 · 결제" },
      ],
      mascotSrc: `${BASE}mascot-front.png`,
      bgOverride: "linear-gradient(135deg, #E8F2FF 0%, #D8E8FF 55%, #EEF4FF 100%)",
      accentColor: "#4F80E1",
      accentHover: "#3D6ED0",
      reversed: true,
    },
    {
      badge: "인스타그램",
      title: <>수선집 일상은<br /><span style={{ color: "#F77737" }}>인스타에서도</span></>,
      desc: "수선 스토리, 전문가 소식, 꿀팁까지\n팔로우하고 가장 먼저 확인하세요",
      primaryBtn: { label: "팔로우하기", href: "https://www.instagram.com/suseonzip/" },
      bottomContent: (
        <a
          href="https://www.instagram.com/suseonzip/"
          target="_blank"
          rel="noopener noreferrer"
          className="lp-ig-handle-card"
          style={{ textDecoration: "none", display: "block", marginTop: 32 }}
        >
          <div style={{
            display: "flex", alignItems: "center", gap: 16,
            padding: "16px 22px",
            borderRadius: 20,
            background: "rgba(255,255,255,0.07)",
            border: "1.5px solid rgba(255,255,255,0.13)",
            backdropFilter: "blur(10px)",
            transition: "all 0.2s",
          }}>
            <div style={{
              width: 56, height: 56, borderRadius: 16, flexShrink: 0,
              background: "linear-gradient(135deg, #f9ce34 0%, #ee2a7b 50%, #6228d7 100%)",
              display: "flex", alignItems: "center", justifyContent: "center",
              boxShadow: "0 8px 24px rgba(238,42,123,0.4)",
            }}>
              <Instagram size={28} color="white" strokeWidth={1.8} />
            </div>
            <div style={{ flex: 1, minWidth: 0 }}>
              <div style={{ color: "white", fontWeight: 800, fontSize: 18, letterSpacing: "-0.5px" }}>@suseonzip</div>
              <div style={{ color: "rgba(255,255,255,0.55)", fontSize: 12, marginTop: 3 }}>인스타그램에서 팔로우하기</div>
            </div>
            <ArrowRight size={18} color="rgba(255,255,255,0.4)" />
          </div>
        </a>
      ),
      bgOverride: "linear-gradient(135deg, #1C0B36 0%, #35113C 50%, #1A0A2E 100%)",
      accentColor: "#E1306C",
      accentHover: "#C72760",
      themeOverride: "dark",
    },
  ];
  return <HeroCarousel id="customer-hero" slides={slides} theme="light" />;
}

// ─── 카테고리 섹션 ────────────────────────────────────────────────────────────
const CATEGORIES = [
  { emoji: "👜", label: "가방" },
  { emoji: "⌚", label: "시계" },
  { emoji: "👟", label: "신발" },
  { emoji: "👔", label: "의류" },
  { emoji: "👓", label: "안경" },
  { emoji: "💍", label: "주얼리" },
  { emoji: "✂️",  label: "리폼" },
];

function CustomerCategoriesSection() {
  return (
    <section style={{
      padding: "72px 24px 68px",
      background: "linear-gradient(180deg, #F0FAF4 0%, #FAFFFE 100%)",
    }}>
      <div style={{ maxWidth: 940, margin: "0 auto" }}>
        {/* 헤더 */}
        <div style={{ textAlign: "center", marginBottom: 48 }}>
          <div style={{
            display: "inline-flex", alignItems: "center", gap: 6,
            fontSize: 12, fontWeight: 700,
            color: PRIMARY, letterSpacing: "0.09em",
            textTransform: "uppercase", marginBottom: 14,
            background: `${PRIMARY}12`, borderRadius: 20, padding: "5px 14px",
          }}>
            ✂ 수선 카테고리
          </div>
          <h2 style={{
            fontSize: "clamp(26px, 4vw, 40px)", fontWeight: 900,
            color: "#0F1A12", letterSpacing: "-1px", margin: 0,
          }}>
            어떤 물건이든 맡겨보세요
          </h2>
          <p style={{ fontSize: 16, color: "#5A6B5E", marginTop: 14, wordBreak: "keep-all", lineHeight: 1.7 }}>
            가방부터 주얼리까지, 수선집 전문가가 꼼꼼히 케어합니다
          </p>
        </div>

        {/* 카테고리 그리드 */}
        <div style={{
          display: "grid",
          gridTemplateColumns: "repeat(7, 1fr)",
          gap: 14,
        }} className="lp-cat-grid">
          {CATEGORIES.map(({ emoji, label }) => (
            <div
              key={label}
              className="lp-cat-card"
              style={{
                display: "flex", flexDirection: "column",
                alignItems: "center", justifyContent: "center",
                gap: 12, padding: "26px 8px",
                borderRadius: 22,
                background: "white",
                border: `1.5px solid #E2F4EA`,
                boxShadow: "0 2px 10px rgba(45,178,94,0.07)",
                transition: "transform 0.2s, box-shadow 0.2s, border-color 0.2s",
                cursor: "default",
              }}
            >
              <div style={{
                width: 60, height: 60, borderRadius: 18,
                background: PRIMARY_LIGHT,
                display: "flex", alignItems: "center", justifyContent: "center",
                fontSize: 30, lineHeight: 1,
              }}>
                {emoji}
              </div>
              <span style={{
                fontSize: 14, fontWeight: 700,
                color: "#1A3320", letterSpacing: "-0.3px",
              }}>
                {label}
              </span>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}

function CustomerFeaturesSection() {
  const features = [
    {
      icon: <MapPin size={32} />,
      title: "내 근처 전문가 찾기",
      desc: "위치 기반으로 가까운 수선 전문가를 빠르게 찾고, 포트폴리오와 리뷰를 보고 직접 선택하세요.",
      color: "#4F80E1",
      gradient: "linear-gradient(135deg, #EBF0FF 0%, #D5E0FF 100%)",
      tag: "위치 기반", num: "01",
    },
    {
      icon: <Star size={32} />,
      title: "검증된 수선 전문가",
      desc: "모든 전문가는 심사를 거쳐 등록되며, 실제 고객 리뷰로 품질을 미리 확인할 수 있습니다.",
      color: "#F5A623",
      gradient: "linear-gradient(135deg, #FFF7E6 0%, #FFE8B0 100%)",
      tag: "신뢰 보장", num: "02",
    },
    {
      icon: <Clock size={32} />,
      title: "간편한 예약과 채팅",
      desc: "앱에서 바로 예약하고, 전문가와 1:1 채팅으로 수선 내용을 꼼꼼히 조율하세요.",
      color: PRIMARY,
      gradient: "linear-gradient(135deg, #E5FFF0 0%, #C0F0D8 100%)",
      tag: "간편 예약", num: "03",
    },
    {
      icon: <CheckCircle size={32} />,
      title: "안전한 결제 시스템",
      desc: "견적 확인 및 예약 신청 완료 후 결제가 이루어지는 방식으로, 안심하고 서비스를 이용하세요.",
      color: "#E85454",
      gradient: "linear-gradient(135deg, #FFF0F0 0%, #FFD8D8 100%)",
      tag: "안전 결제", num: "04",
    },
  ];

  return (
    <section id="features" style={{ padding: "96px 24px", background: "#F5FAF6" }}>
      <div style={{ maxWidth: 1100, margin: "0 auto" }}>
        <div style={{ textAlign: "center", marginBottom: 60 }}>
          <div style={{
            display: "inline-flex", alignItems: "center", gap: 6,
            fontSize: 12, fontWeight: 700, color: PRIMARY,
            letterSpacing: "0.09em", textTransform: "uppercase",
            background: `${PRIMARY}12`, borderRadius: 20, padding: "5px 14px", marginBottom: 16,
          }}>
            서비스 소개
          </div>
          <h2 style={{ fontSize: "clamp(30px, 4.5vw, 48px)", fontWeight: 900, color: "#0F1A12", letterSpacing: "-1px" }}>
            수선집이 특별한 이유
          </h2>
          <p style={{ fontSize: 17, color: "#5A6B5E", marginTop: 14, lineHeight: 1.7 }}>이용자가 더 편하게 수선하는 4가지 방법</p>
        </div>
        <div className="lp-feature-grid" style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(250px, 1fr))", gap: 20 }}>
          {features.map(f => (
            <div
              key={f.title}
              className="lp-feature-card"
              style={{ borderRadius: 24, overflow: "hidden", background: "white", border: "1px solid #EEEEF0", boxShadow: "0 4px 20px rgba(0,0,0,0.05)", transition: "all 0.25s" }}
              onMouseEnter={e => { (e.currentTarget as HTMLDivElement).style.transform = "translateY(-6px)"; (e.currentTarget as HTMLDivElement).style.boxShadow = "0 16px 44px rgba(0,0,0,0.10)"; }}
              onMouseLeave={e => { (e.currentTarget as HTMLDivElement).style.transform = ""; (e.currentTarget as HTMLDivElement).style.boxShadow = "0 4px 20px rgba(0,0,0,0.05)"; }}
            >
              <div className="lp-feature-card-header" style={{ background: f.gradient, padding: "28px 28px 20px", display: "flex", justifyContent: "space-between", alignItems: "flex-start" }}>
                <div className="lp-feature-card-icon" style={{
                  width: 60, height: 60, borderRadius: 18,
                  background: "rgba(255,255,255,0.7)", backdropFilter: "blur(10px)",
                  display: "flex", alignItems: "center", justifyContent: "center",
                  color: f.color, boxShadow: `0 4px 14px ${f.color}30`,
                }}>
                  {f.icon}
                </div>
                <div className="lp-feature-card-num" style={{ fontSize: 52, fontWeight: 900, color: `${f.color}18`, lineHeight: 1, userSelect: "none" }}>
                  {f.num}
                </div>
              </div>
              <div className="lp-feature-card-body" style={{ padding: "20px 28px 28px" }}>
                <div className="lp-feature-card-tag" style={{
                  display: "inline-block", background: `${f.color}12`, color: f.color,
                  fontSize: 12, fontWeight: 700, letterSpacing: "0.06em",
                  padding: "3px 10px", borderRadius: 20, marginBottom: 12,
                }}>
                  {f.tag}
                </div>
                <h3 className="lp-feature-card-title" style={{ fontSize: 18, fontWeight: 800, color: "#0F1A12", marginBottom: 8 }}>{f.title}</h3>
                <p className="lp-feature-card-desc" style={{ fontSize: 15, color: "#6B7A6E", lineHeight: 1.75, margin: 0 }}>{f.desc}</p>
              </div>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}

function HowItWorksSection() {
  const steps = [
    { num: "1", icon: <Search size={20} />, title: "전문가 확인", desc: "리뷰·거리·가격으로 내 주변 전문가를 비교해 선택" },
    { num: "2", icon: <Smartphone size={20} />, title: "앱으로 예약", desc: "원하는 날짜와 서비스를 선택하고 간편하게 예약 완료" },
    { num: "3", icon: <MapPin size={20} />, title: "업장 방문", desc: "직접 업장을 방문해 수선 의뢰품을 맡김" },
    { num: "4", icon: <Clock size={20} />, title: "수선 진행", desc: "전문가가 꼼꼼하게 수선을 진행" },
    { num: "5", icon: <CheckCircle size={20} />, title: "수령 · 결제", desc: "수선 완료 후 옷을 돌려받고 결제" },
  ];

  return (
    <section id="how-it-works" className="lp-hiw-section" style={{ padding: "96px 24px", background: "white" }}>
      <div style={{ maxWidth: 1100, margin: "0 auto" }}>
        <div style={{ textAlign: "center", marginBottom: 72 }}>
          <div style={{
            display: "inline-flex", alignItems: "center", gap: 6,
            fontSize: 12, fontWeight: 700, color: PRIMARY,
            letterSpacing: "0.09em", textTransform: "uppercase",
            background: `${PRIMARY}12`, borderRadius: 20, padding: "5px 14px", marginBottom: 16,
          }}>
            이용 방법
          </div>
          <h2 style={{ fontSize: "clamp(30px, 4.5vw, 48px)", fontWeight: 900, color: "#0F1A12", letterSpacing: "-1px" }}>
            수선이 완료되기까지
          </h2>
          <p style={{ fontSize: 17, color: "#5A6B5E", marginTop: 14, lineHeight: 1.7 }}>5단계로 쉽고 빠르게</p>
        </div>
        <div className="hiw-stepper" style={{ display: "flex", alignItems: "flex-start", position: "relative", gap: 0 }}>
          {/* 연결선 */}
          <div className="hiw-desktop-line" style={{
            position: "absolute", top: 36, left: "calc(10% + 20px)", right: "calc(10% + 20px)",
            height: 2,
            background: `repeating-linear-gradient(to right, ${PRIMARY} 0px, ${PRIMARY} 8px, transparent 8px, transparent 16px)`,
            opacity: 0.25,
            zIndex: 0,
          }} />
          {steps.map((step, i) => (
            <div key={step.num} className="hiw-step" style={{ flex: 1, textAlign: "center", padding: "0 8px", position: "relative", zIndex: 1 }}>
              {/* 서클 */}
              <div className="hiw-step-circle" style={{
                width: 72, height: 72, borderRadius: "50%",
                background: `linear-gradient(135deg, ${PRIMARY} 0%, ${PRIMARY_DARK} 100%)`,
                color: "white",
                margin: "0 auto 20px",
                display: "flex", alignItems: "center", justifyContent: "center",
                boxShadow: `0 6px 22px ${PRIMARY}40`,
                flexShrink: 0,
                opacity: 0.55 + i * 0.09,
              }}>
                {step.icon}
              </div>
              <div className="hiw-step-text">
                <div className="hiw-step-num" style={{
                  display: "inline-flex", alignItems: "center", justifyContent: "center",
                  width: 20, height: 20, borderRadius: "50%",
                  background: `${PRIMARY}14`, color: PRIMARY,
                  fontSize: 10, fontWeight: 800, letterSpacing: "0",
                  marginBottom: 8,
                }}>
                  {step.num}
                </div>
                <div className="hiw-step-title" style={{ fontWeight: 800, fontSize: 15, color: "#0F1A12", marginBottom: 8 }}>{step.title}</div>
                <p className="hiw-step-desc" style={{ fontSize: 13, color: "#6B7A6E", lineHeight: 1.65, margin: "0 auto", maxWidth: 120 }}>{step.desc}</p>
              </div>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}

const KAKAO_ICON = (
  <svg width="20" height="19" viewBox="0 0 20 19" fill="currentColor">
    <path d="M10 0C4.477 0 0 3.358 0 7.5c0 2.674 1.667 5.02 4.19 6.37L3.2 18.5l5.235-3.313C8.792 15.39 9.39 15.5 10 15.5c5.523 0 10-3.358 10-7.5S15.523 0 10 0z"/>
  </svg>
);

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

// ─── FAQ ─────────────────────────────────────────────────────────────────────
type FAQItem = { q: string; a: string };

const CUSTOMER_FAQS: FAQItem[] = [
  {
    q: "수선집은 어떤 서비스인가요?",
    a: "수선집은 동네 수선·리폼 전문가와 이용자를 연결하는 플랫폼입니다. 앱으로 내 근처 전문가를 검색하고, 예약·결제까지 한 번에 해결할 수 있어요.",
  },
  {
    q: "전문가는 어떻게 선택하나요?",
    a: "위치 기반으로 가까운 전문가가 자동 표시됩니다. 포트폴리오, 리뷰, 가격을 비교한 뒤 원하는 분을 선택하세요. 모든 전문가는 사전 심사를 통과한 분들입니다.",
  },
  {
    q: "결제는 언제 이루어지나요?",
    a: "전문가가 제시한 견적을 확인하고 예약을 확정하면 결제가 진행됩니다. 예약 취소 시에는 취소 정책에 따라 환불 처리됩니다.",
  },
  {
    q: "수선 결과가 마음에 들지 않으면 어떻게 하나요?",
    a: "수령 후 7일 이내에 카카오 채널 또는 고객센터로 문의해 주세요. 전문가와 재협의하여 보정 서비스를 받으실 수 있습니다.",
  },
  {
    q: "서비스는 언제 시작되나요?",
    a: "현재 서비스 출시를 준비 중입니다. 앱 알림 등록을 해 두시면 출시 즉시 이메일로 안내해 드려요.",
  },
];

const EXPERT_FAQS: FAQItem[] = [
  {
    q: "수선집에 입점하면 어떤 혜택이 있나요?",
    a: "입점하면 반경 내 고객에게 자동으로 노출됩니다. 별도 마케팅 없이도 꾸준한 예약을 받을 수 있고, 앱 하나로 예약·채팅·결제·정산을 모두 관리하세요.",
  },
  {
    q: "입점 조건이 있나요?",
    a: "수선·리폼 관련 경력이나 기술을 보유한 분이라면 누구나 신청 가능합니다. 신청서 검토 후 영업일 2~3일 이내에 결과를 안내해 드립니다.",
  },
  {
    q: "수수료는 얼마인가요?",
    a: "초기 입점비는 0원이며, 거래가 발생할 때만 합리적인 수수료가 적용됩니다. 자세한 수수료 구조는 입점 승인 후 별도로 안내해 드립니다.",
  },
  {
    q: "정산은 어떻게 되나요?",
    a: "서비스 완료가 확인되면 영업일 3일 이내에 등록된 계좌로 정산됩니다. 별도 신청 없이 자동으로 처리되니 편리하게 이용하세요.",
  },
  {
    q: "전문가 앱은 언제 출시되나요?",
    a: "전문가 앱은 현재 출시를 준비 중입니다. 입점 신청 시 이메일로 출시 알림을 가장 먼저 받아보실 수 있습니다.",
  },
];

function FAQSection({ theme, items }: { theme: "light" | "dark"; items: FAQItem[] }) {
  const [openIdx, setOpenIdx] = useState<number | null>(null);

  const isDark = theme === "dark";
  const sectionBg = isDark ? "#0B1810" : "#F8FBF8";
  const accentColor = isDark ? "#7EDBA4" : PRIMARY;
  const h2Color = isDark ? "white" : "#0F1A12";
  const subtitleColor = isDark ? "rgba(255,255,255,0.5)" : "#6B7A6E";
  const cardBg = isDark ? "rgba(255,255,255,0.05)" : "white";
  const cardBgOpen = isDark ? "rgba(255,255,255,0.08)" : "white";
  const cardBorder = isDark ? "1px solid rgba(255,255,255,0.1)" : "1px solid #E6EFE8";
  const cardBorderOpen = isDark ? `1px solid ${accentColor}50` : `1px solid ${accentColor}60`;
  const qColor = isDark ? "white" : "#0F1A12";
  const aColor = isDark ? "rgba(255,255,255,0.65)" : "#5A6B5E";
  const separatorColor = isDark ? "rgba(255,255,255,0.08)" : "#EEF4EE";

  return (
    <section id={isDark ? "expert-faq" : "customer-faq"} style={{ padding: "96px 24px", background: sectionBg }}>
      <div style={{ maxWidth: 800, margin: "0 auto" }}>
        {/* 헤더 */}
        <div style={{ textAlign: "center", marginBottom: 56 }}>
          <div style={{
            display: "inline-flex", alignItems: "center", gap: 6,
            fontSize: 12, fontWeight: 700, color: accentColor,
            letterSpacing: "0.09em", textTransform: "uppercase",
            background: isDark ? "rgba(126,219,164,0.12)" : `${PRIMARY}12`,
            borderRadius: 20, padding: "5px 14px", marginBottom: 16,
          }}>
            FAQ
          </div>
          <h2 style={{ fontSize: "clamp(30px, 4.5vw, 44px)", fontWeight: 900, color: h2Color, letterSpacing: "-1px" }}>
            자주 묻는 질문
          </h2>
          <p style={{ fontSize: 17, color: subtitleColor, marginTop: 14, lineHeight: 1.7, wordBreak: "keep-all" }}>
            궁금한 점이 있으신가요?
          </p>
        </div>

        {/* 아코디언 */}
        <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
          {items.map((item, i) => {
            const isOpen = openIdx === i;
            return (
              <div
                key={i}
                style={{
                  background: isOpen ? cardBgOpen : cardBg,
                  borderRadius: 16,
                  border: isOpen ? cardBorderOpen : cardBorder,
                  overflow: "hidden",
                  transition: "border 0.2s, background 0.2s",
                  boxShadow: isOpen
                    ? isDark ? `0 4px 20px ${accentColor}15` : `0 4px 20px ${accentColor}12`
                    : "none",
                }}
              >
                {/* 질문 버튼 */}
                <button
                  onClick={() => setOpenIdx(isOpen ? null : i)}
                  style={{
                    width: "100%", display: "flex", alignItems: "center",
                    justifyContent: "space-between", gap: 16,
                    padding: "20px 24px", background: "none", border: "none",
                    cursor: "pointer", textAlign: "left",
                  }}
                >
                  <div style={{ display: "flex", alignItems: "center", gap: 14, flex: 1 }}>
                    <div style={{
                      width: 30, height: 30, borderRadius: "50%", flexShrink: 0,
                      background: isOpen ? accentColor : `${accentColor}18`,
                      border: `1.5px solid ${accentColor}40`,
                      display: "flex", alignItems: "center", justifyContent: "center",
                      fontSize: 13, fontWeight: 800,
                      color: isOpen ? (isDark ? "#0A1A0C" : "white") : accentColor,
                      transition: "all 0.2s",
                    }}>
                      Q
                    </div>
                    <span style={{
                      fontSize: 16, fontWeight: 700,
                      color: isOpen ? (isDark ? "white" : "#0F1A12") : qColor,
                      lineHeight: 1.45, wordBreak: "keep-all",
                    }}>
                      {item.q}
                    </span>
                  </div>
                  <ChevronDown
                    size={20}
                    color={accentColor}
                    style={{
                      flexShrink: 0, transition: "transform 0.25s",
                      transform: isOpen ? "rotate(180deg)" : "rotate(0deg)",
                    }}
                  />
                </button>

                {/* 답변 패널 */}
                {isOpen && (
                  <div className="lp-faq-answer" style={{ borderTop: `1px solid ${separatorColor}`, padding: "18px 24px 22px 68px" }}>
                    <p style={{
                      fontSize: 15, color: aColor, lineHeight: 1.85,
                      margin: 0, wordBreak: "keep-all",
                    }}>
                      {item.a}
                    </p>
                  </div>
                )}
              </div>
            );
          })}
        </div>

        {/* 하단 CTA */}
        <div style={{ textAlign: "center", marginTop: 44 }}>
          <p style={{ fontSize: 15, color: subtitleColor, marginBottom: 18, wordBreak: "keep-all" }}>
            더 궁금한 점이 있으신가요?
          </p>
          <div style={{ display: "flex", flexWrap: "wrap", gap: 10, justifyContent: "center" }}>
            {/* 인스타그램 */}
            <a
              href="https://www.instagram.com/suseonzip"
              target="_blank"
              rel="noopener noreferrer"
              style={{
                display: "inline-flex", alignItems: "center", gap: 8,
                background: "linear-gradient(135deg, #F58529 0%, #DD2A7B 50%, #8134AF 100%)",
                color: "white", fontWeight: 700,
                fontSize: 14, padding: "11px 20px", borderRadius: 50,
                textDecoration: "none", transition: "filter 0.18s",
                boxShadow: "0 4px 14px rgba(221,42,123,0.35)",
              }}
              onMouseEnter={e => { (e.currentTarget as HTMLAnchorElement).style.filter = "brightness(0.9)"; }}
              onMouseLeave={e => { (e.currentTarget as HTMLAnchorElement).style.filter = ""; }}
            >
              <svg width="17" height="17" viewBox="0 0 24 24" fill="currentColor">
                <path d="M12 2.163c3.204 0 3.584.012 4.85.07 3.252.148 4.771 1.691 4.919 4.919.058 1.265.069 1.645.069 4.849 0 3.205-.012 3.584-.069 4.849-.149 3.225-1.664 4.771-4.919 4.919-1.266.058-1.644.07-4.85.07-3.204 0-3.584-.012-4.849-.07-3.26-.149-4.771-1.699-4.919-4.92-.058-1.265-.07-1.644-.07-4.849 0-3.204.013-3.583.07-4.849.149-3.227 1.664-4.771 4.919-4.919 1.266-.057 1.645-.069 4.849-.069zM12 0C8.741 0 8.333.014 7.053.072 2.695.272.273 2.69.073 7.052.014 8.333 0 8.741 0 12c0 3.259.014 3.668.072 4.948.2 4.358 2.618 6.78 6.98 6.98C8.333 23.986 8.741 24 12 24c3.259 0 3.668-.014 4.948-.072 4.354-.2 6.782-2.618 6.979-6.98.059-1.28.073-1.689.073-4.948 0-3.259-.014-3.667-.072-4.947-.196-4.354-2.617-6.78-6.979-6.98C15.668.014 15.259 0 12 0zm0 5.838a6.162 6.162 0 100 12.324 6.162 6.162 0 000-12.324zM12 16a4 4 0 110-8 4 4 0 010 8zm6.406-11.845a1.44 1.44 0 100 2.881 1.44 1.44 0 000-2.881z"/>
              </svg>
              @suseonzip
            </a>
            {/* 카카오 채널 */}
            <a
              href="https://pf.kakao.com/_lwvuX"
              target="_blank"
              rel="noopener noreferrer"
              style={{
                display: "inline-flex", alignItems: "center", gap: 8,
                background: "#FEE500", color: "#1A1A1A", fontWeight: 700,
                fontSize: 14, padding: "11px 20px", borderRadius: 50,
                textDecoration: "none", transition: "filter 0.18s",
                boxShadow: "0 4px 14px rgba(254,229,0,0.35)",
              }}
              onMouseEnter={e => { (e.currentTarget as HTMLAnchorElement).style.filter = "brightness(0.93)"; }}
              onMouseLeave={e => { (e.currentTarget as HTMLAnchorElement).style.filter = ""; }}
            >
              {KAKAO_ICON}&nbsp;카카오 채널로 문의하기
            </a>
          </div>
        </div>
      </div>
    </section>
  );
}

function AppDownloadSection() {
  const [customerEmail, setCustomerEmail] = useState("");
  const [customerSubmitted, setCustomerSubmitted] = useState(false);
  const [customerError, setCustomerError] = useState("");
  const [customerSubmitting, setCustomerSubmitting] = useState(false);

  const handleNotify = async (
    email: string, appType: "customer" | "expert",
    setSubmitting: (v: boolean) => void,
    setSubmitted: (v: boolean) => void,
    setError: (v: string) => void,
  ) => {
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
        setError(data.error ?? "등록에 실패했습니다.");
      }
    } catch {
      setError("네트워크 오류가 발생했습니다.");
    } finally {
      setSubmitting(false);
    }
  };

  const apps: Array<{ title: string; desc: string; badge: string; badgeColor: string; appType: "customer" | "expert"; email: string; setEmail: (v: string) => void; submitted: boolean; setSubmitted: (v: boolean) => void; error: string; setError: (v: string) => void; submitting: boolean; setSubmitting: (v: boolean) => void }> = [
    {
      title: "수선집 이용자 앱",
      desc: "전문가를 찾고, 예약하고, 결제까지 한 번에. iOS와 Android에서 곧 만나보세요.",
      badge: "고객용",
      badgeColor: PRIMARY,
      appType: "customer",
      email: customerEmail, setEmail: setCustomerEmail,
      submitted: customerSubmitted, setSubmitted: setCustomerSubmitted,
      error: customerError, setError: setCustomerError,
      submitting: customerSubmitting, setSubmitting: setCustomerSubmitting,
    },
  ];

  return (
    <section id="download" style={{ background: `linear-gradient(135deg, #1A3A26 0%, #0F2A1A 60%, #0A1F14 100%)`, padding: "80px 24px" }}>
      <div style={{ maxWidth: 1100, margin: "0 auto" }}>
        <div style={{ textAlign: "center", marginBottom: 56 }}>
          <div style={{
            display: "inline-flex", alignItems: "center", gap: 6,
            fontSize: 12, fontWeight: 700, color: "#7EDBA4",
            letterSpacing: "0.09em", textTransform: "uppercase",
            background: "rgba(126,219,164,0.12)", borderRadius: 20, padding: "5px 14px", marginBottom: 16,
          }}>
            앱 다운로드
          </div>
          <h2 style={{ fontSize: "clamp(30px, 4.5vw, 46px)", fontWeight: 900, color: "white", letterSpacing: "-0.5px" }}>
            언제 어디서나, 수선집 앱
          </h2>
          <p style={{ fontSize: 17, color: "rgba(255,255,255,0.55)", marginTop: 14, lineHeight: 1.7 }}>출시 시 바로 알림 받으세요</p>
        </div>
        <div className="lp-download-cards" style={{ display: "flex", gap: 24, flexWrap: "wrap" }}>
          {apps.map(app => (
            <div
              key={app.appType}
              style={{
                background: "rgba(255,255,255,0.08)", borderRadius: 24, padding: "28px 24px",
                border: "1px solid rgba(255,255,255,0.12)", flex: 1, minWidth: 260,
              }}
            >
              <div style={{
                display: "inline-block", background: app.badgeColor, color: "white",
                fontSize: 11, fontWeight: 700, padding: "4px 10px", borderRadius: 20, marginBottom: 16,
              }}>{app.badge}</div>
              <h3 style={{ fontSize: 22, fontWeight: 800, color: "white", marginBottom: 10 }}>{app.title}</h3>
              <p style={{ fontSize: 15, color: "rgba(255,255,255,0.7)", lineHeight: 1.7, marginBottom: 24 }}>{app.desc}</p>
              <div style={{ display: "flex", gap: 8, marginBottom: 24 }}>
                {[{ icon: APPLE_ICON, label: "App Store" }, { icon: PLAY_ICON, label: "Google Play" }].map(store => (
                  <div
                    key={store.label}
                    style={{
                      flex: 1, background: "rgba(255,255,255,0.08)", border: "1.5px solid rgba(255,255,255,0.15)",
                      borderRadius: 10, padding: "9px 14px", fontSize: 14, fontWeight: 700,
                      color: "rgba(255,255,255,0.45)", display: "flex", alignItems: "center", justifyContent: "center", gap: 6,
                    }}
                  >
                    {store.icon} {store.label}
                  </div>
                ))}
              </div>
              <div style={{ background: "rgba(255,255,255,0.06)", borderRadius: 14, padding: 18, border: "1px solid rgba(255,255,255,0.1)" }}>
                {app.submitted ? (
                  <div style={{ textAlign: "center", padding: "8px 0" }}>
                    <CheckCircle size={24} color="#7EDBA4" style={{ marginBottom: 8 }} />
                    <p style={{ fontSize: 15, fontWeight: 700, color: "white", margin: "0 0 4px" }}>출시 알림 등록 완료!</p>
                    <p style={{ fontSize: 13, color: "rgba(255,255,255,0.5)", margin: 0 }}>출시되면 바로 이메일로 알려드릴게요</p>
                  </div>
                ) : (
                  <>
                    <p style={{ fontSize: 14, fontWeight: 700, color: "rgba(255,255,255,0.8)", marginBottom: 10 }}>출시 알림 받기</p>
                    <div className="lp-notify-form" style={{ display: "flex", gap: 8 }}>
                      <input
                        type="email"
                        value={app.email}
                        onChange={e => { app.setEmail(e.target.value); app.setError(""); }}
                        placeholder="이메일 주소 입력"
                        style={{
                          flex: 1, minWidth: 0, padding: "10px 14px", borderRadius: 10, fontSize: 14,
                          border: app.error ? "1.5px solid #F87171" : "1.5px solid rgba(255,255,255,0.18)",
                          background: "rgba(255,255,255,0.08)", color: "white", outline: "none", fontFamily: "inherit",
                        }}
                        onKeyDown={e => { if (e.key === "Enter") void handleNotify(app.email, app.appType, app.setSubmitting, app.setSubmitted, app.setError); }}
                      />
                      <button
                        className="lp-notify-btn"
                        onClick={() => void handleNotify(app.email, app.appType, app.setSubmitting, app.setSubmitted, app.setError)}
                        disabled={app.submitting}
                        style={{
                          background: "white", color: PRIMARY, border: "none", cursor: app.submitting ? "not-allowed" : "pointer",
                          padding: "10px 16px", borderRadius: 10, fontSize: 13, fontWeight: 700,
                          whiteSpace: "nowrap", opacity: app.submitting ? 0.7 : 1, flexShrink: 0,
                        }}
                      >
                        {app.submitting ? "..." : "알림 신청"}
                      </button>
                    </div>
                    {app.error && <p style={{ fontSize: 12, color: "#F87171", margin: "6px 0 0" }}>{app.error}</p>}
                    <p style={{ fontSize: 11, color: "rgba(255,255,255,0.3)", margin: "8px 0 0" }}>출시 예정: 2025년 5월 · iOS 및 Android 동시 출시</p>
                  </>
                )}
              </div>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}

function ExpertAppDownloadSection() {
  const [email, setEmail] = useState("");
  const [submitted, setSubmitted] = useState(false);
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);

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
        body: JSON.stringify({ email, appType: "expert" }),
      });
      const data = await res.json() as { success?: boolean; error?: string };
      if (res.ok && data.success) {
        setSubmitted(true);
      } else {
        setError(data.error ?? "등록에 실패했습니다.");
      }
    } catch {
      setError("네트워크 오류가 발생했습니다.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <section id="expert-download" style={{ background: "linear-gradient(135deg, #1A3A26 0%, #0F2A1A 60%, #0A1F14 100%)", padding: "80px 24px" }}>
      <div style={{ maxWidth: 900, margin: "0 auto" }}>
        {/* 헤더 */}
        <div style={{ textAlign: "center", marginBottom: 48 }}>
          <div style={{ fontSize: 14, fontWeight: 700, color: "#7EDBA4", letterSpacing: "0.08em", textTransform: "uppercase", marginBottom: 12 }}>
            전문가 앱
          </div>
          <h2 style={{ fontSize: "clamp(32px, 4.5vw, 46px)", fontWeight: 800, color: "white", letterSpacing: "-0.5px" }}>
            수선집 전문가 앱으로 일감을 받으세요
          </h2>
          <p style={{ fontSize: 17, color: "rgba(255,255,255,0.6)", marginTop: 12 }}>
            예약 관리·채팅·결제를 앱 하나로. iOS와 Android에서 곧 만나보세요.
          </p>
        </div>

        {/* 카드 */}
        <div style={{
          background: "rgba(255,255,255,0.07)", borderRadius: 28, padding: "36px 32px",
          border: "1px solid rgba(255,255,255,0.12)", maxWidth: 560, margin: "0 auto",
        }}>
          <div style={{
            display: "inline-block", background: PRIMARY_DARK, color: "white",
            fontSize: 11, fontWeight: 700, padding: "4px 10px", borderRadius: 20, marginBottom: 20,
          }}>전문가용</div>

          <h3 style={{ fontSize: 24, fontWeight: 800, color: "white", marginBottom: 10 }}>수선집 전문가 앱</h3>
          <p style={{ fontSize: 15, color: "rgba(255,255,255,0.7)", lineHeight: 1.7, marginBottom: 28 }}>
            입점 승인 후 전문가 앱을 다운로드하세요. 일감 알림, 고객 채팅, 예약·결제 내역을 한 곳에서 확인할 수 있습니다.
          </p>

          {/* 스토어 뱃지 (출시 예정) */}
          <div style={{ display: "flex", gap: 10, marginBottom: 28 }}>
            {[{ icon: APPLE_ICON, label: "App Store" }, { icon: PLAY_ICON, label: "Google Play" }].map(store => (
              <div
                key={store.label}
                style={{
                  flex: 1, background: "rgba(255,255,255,0.07)", border: "1.5px solid rgba(255,255,255,0.13)",
                  borderRadius: 10, padding: "10px 14px", fontSize: 14, fontWeight: 700,
                  color: "rgba(255,255,255,0.40)", display: "flex", alignItems: "center", justifyContent: "center", gap: 6,
                }}
              >
                {store.icon} {store.label}
              </div>
            ))}
          </div>

          {/* 알림 폼 */}
          <div style={{ background: "rgba(255,255,255,0.06)", borderRadius: 16, padding: 20, border: "1px solid rgba(255,255,255,0.09)" }}>
            {submitted ? (
              <div style={{ textAlign: "center", padding: "8px 0" }}>
                <CheckCircle size={24} color="#7EDBA4" style={{ marginBottom: 8 }} />
                <p style={{ fontSize: 15, fontWeight: 700, color: "white", margin: "0 0 4px" }}>출시 알림 등록 완료!</p>
                <p style={{ fontSize: 13, color: "rgba(255,255,255,0.5)", margin: 0 }}>출시되면 바로 이메일로 알려드릴게요</p>
              </div>
            ) : (
              <>
                <p style={{ fontSize: 14, fontWeight: 700, color: "rgba(255,255,255,0.8)", marginBottom: 10 }}>출시 알림 받기</p>
                <div className="lp-notify-form" style={{ display: "flex", gap: 8 }}>
                  <input
                    type="email"
                    value={email}
                    onChange={e => { setEmail(e.target.value); setError(""); }}
                    placeholder="이메일 주소 입력"
                    style={{
                      flex: 1, minWidth: 0, padding: "10px 14px", borderRadius: 10, fontSize: 13,
                      border: error ? "1.5px solid #F87171" : "1.5px solid rgba(255,255,255,0.18)",
                      background: "rgba(255,255,255,0.08)", color: "white", outline: "none", fontFamily: "inherit",
                    }}
                    onKeyDown={e => { if (e.key === "Enter") void handleNotify(); }}
                  />
                  <button
                    className="lp-notify-btn"
                    onClick={() => void handleNotify()}
                    disabled={submitting}
                    style={{
                      background: "white", color: PRIMARY_DARK, border: "none", cursor: submitting ? "not-allowed" : "pointer",
                      padding: "10px 16px", borderRadius: 10, fontSize: 13, fontWeight: 700,
                      whiteSpace: "nowrap", opacity: submitting ? 0.7 : 1, flexShrink: 0,
                    }}
                  >
                    {submitting ? "..." : "알림 신청"}
                  </button>
                </div>
                {error && <p style={{ fontSize: 12, color: "#F87171", margin: "6px 0 0" }}>{error}</p>}
                <p style={{ fontSize: 11, color: "rgba(255,255,255,0.3)", margin: "8px 0 0" }}>출시 예정: 2025년 5월 · iOS 및 Android 동시 출시</p>
              </>
            )}
          </div>
        </div>
      </div>
    </section>
  );
}

function ExpertHeroSection() {
  const BASE = import.meta.env.BASE_URL;
  const slides: CarouselSlide[] = [
    {
      badge: "전문가 입점 안내",
      title: <>내 가게를 더 많은<br /><span style={{ color: "#7EDBA4" }}>고객에게 알리세요</span></>,
      desc: "수선집에 입점하면 주변 고객과 바로 연결됩니다.\n별도 마케팅 없이도 꾸준한 예약을 받아보세요.",
      primaryBtn: { label: "입점 신청하기", scrollTo: "apply" },
      secondaryBtn: { label: "서비스 소개 보기", scrollTo: "biz-features" },
      stats: [
        { num: "자동 노출", label: "주변 고객에게" },
        { num: "바로 연결", label: "예약 · 문의" },
        { num: "0원", label: "초기 입점비" },
      ],
      mascotSrc: `${BASE}mascot-front.png`,
    },
    {
      badge: "수익 극대화",
      title: <>초기 비용 없이<br /><span style={{ color: "#C4B5FD" }}>수익을 늘려보세요</span></>,
      desc: "복잡한 계약 없이 명확한 수수료만으로\n부담 없이 시작할 수 있어요.",
      primaryBtn: { label: "입점 신청하기", scrollTo: "apply" },
      secondaryBtn: { label: "수수료 구조 보기", scrollTo: "biz-features" },
      stats: [
        { num: "투명한", label: "수수료 구조" },
        { num: "간편한", label: "정산 시스템" },
        { num: "무료", label: "홍보 · 마케팅" },
      ],
      mascotSrc: `${BASE}mascot-sewing.png`,
      bgOverride: "linear-gradient(135deg, #2D1B69 0%, #1A0F50 55%, #100A30 100%)",
      accentColor: "#C4B5FD",
      accentHover: "#A78BFA",
      reversed: true,
    },
    {
      badge: "인스타그램",
      title: <>수선집 이야기를<br /><span style={{ color: "#F77737" }}>함께 나눠요</span></>,
      desc: "전문가 소식, 수선 트렌드, 커뮤니티 이야기\n@suseonzip 에서 가장 먼저 만나보세요",
      primaryBtn: { label: "팔로우하기", href: "https://www.instagram.com/suseonzip/" },
      bottomContent: (
        <a
          href="https://www.instagram.com/suseonzip/"
          target="_blank"
          rel="noopener noreferrer"
          className="lp-ig-handle-card"
          style={{ textDecoration: "none", display: "block", marginTop: 32 }}
        >
          <div style={{
            display: "flex", alignItems: "center", gap: 16,
            padding: "16px 22px",
            borderRadius: 20,
            background: "rgba(255,255,255,0.07)",
            border: "1.5px solid rgba(255,255,255,0.13)",
            backdropFilter: "blur(10px)",
            transition: "all 0.2s",
          }}>
            <div style={{
              width: 56, height: 56, borderRadius: 16, flexShrink: 0,
              background: "linear-gradient(135deg, #f9ce34 0%, #ee2a7b 50%, #6228d7 100%)",
              display: "flex", alignItems: "center", justifyContent: "center",
              boxShadow: "0 8px 24px rgba(238,42,123,0.4)",
            }}>
              <Instagram size={28} color="white" strokeWidth={1.8} />
            </div>
            <div style={{ flex: 1, minWidth: 0 }}>
              <div style={{ color: "white", fontWeight: 800, fontSize: 18, letterSpacing: "-0.5px" }}>@suseonzip</div>
              <div style={{ color: "rgba(255,255,255,0.55)", fontSize: 12, marginTop: 3 }}>인스타그램에서 팔로우하기</div>
            </div>
            <ArrowRight size={18} color="rgba(255,255,255,0.4)" />
          </div>
        </a>
      ),
      bgOverride: "linear-gradient(135deg, #1C0B36 0%, #35113C 50%, #1A0A2E 100%)",
      accentColor: "#E1306C",
      accentHover: "#C72760",
    },
  ];
  return <HeroCarousel id="expert-hero" slides={slides} theme="dark" />;
}

function BusinessFeaturesSection() {
  const features = [
    {
      icon: <Search size={28} />,
      title: "더 많은 고객에게 노출",
      desc: "입점만 해도 반경 내 고객에게 자동 노출됩니다. 별도 마케팅 없이 꾸준한 예약을 받으세요.",
      color: "#7EDBA4", num: "01",
    },
    {
      icon: <CheckCircle size={28} />,
      title: "투명한 수수료 구조",
      desc: "복잡한 계약 없이 명확한 수수료 구조로 운영됩니다. 초기 입점비 0원으로 부담 없이 시작하세요.",
      color: "#6EB5FF", num: "02",
    },
    {
      icon: <Clock size={28} />,
      title: "간편한 예약 관리",
      desc: "전문가 앱 하나로 예약 요청을 확인하고 일정을 조율하세요. 복잡한 장부 관리가 필요 없습니다.",
      color: "#FFD06B", num: "03",
    },
    {
      icon: <Star size={28} />,
      title: "빠른 정산",
      desc: "서비스 완료 후 영업일 3일 이내 정산. 안전하고 신속하게 수익을 받아가세요.",
      color: "#C4B5FD", num: "04",
    },
  ];

  return (
    <section id="biz-features" style={{ padding: "96px 24px", background: "#0D1A0F" }}>
      <div style={{ maxWidth: 1100, margin: "0 auto" }}>
        <div style={{ textAlign: "center", marginBottom: 60 }}>
          <div style={{
            display: "inline-flex", alignItems: "center", gap: 6,
            fontSize: 12, fontWeight: 700, color: "#7EDBA4",
            letterSpacing: "0.09em", textTransform: "uppercase",
            background: "rgba(126,219,164,0.12)", borderRadius: 20, padding: "5px 14px", marginBottom: 16,
          }}>
            전문가 서비스
          </div>
          <h2 style={{ fontSize: "clamp(30px, 4.5vw, 48px)", fontWeight: 900, color: "white", letterSpacing: "-1px" }}>
            업주가 수선집을 선택하는 이유
          </h2>
          <p style={{ fontSize: 17, color: "rgba(255,255,255,0.5)", marginTop: 14, lineHeight: 1.7 }}>입점부터 정산까지, 모든 게 간편합니다</p>
        </div>
        <div className="lp-feature-grid" style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(250px, 1fr))", gap: 18 }}>
          {features.map(f => (
            <div
              key={f.title}
              className="lp-feature-card"
              style={{
                background: "rgba(255,255,255,0.05)", borderRadius: 24, padding: "32px 28px",
                border: "1px solid rgba(255,255,255,0.09)", backdropFilter: "blur(10px)",
                transition: "all 0.25s",
              }}
              onMouseEnter={e => { (e.currentTarget as HTMLDivElement).style.background = "rgba(255,255,255,0.1)"; (e.currentTarget as HTMLDivElement).style.transform = "translateY(-5px)"; }}
              onMouseLeave={e => { (e.currentTarget as HTMLDivElement).style.background = "rgba(255,255,255,0.05)"; (e.currentTarget as HTMLDivElement).style.transform = ""; }}
            >
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", marginBottom: 24 }}>
                <div style={{
                  width: 56, height: 56, borderRadius: 16,
                  background: `${f.color}18`, border: `1px solid ${f.color}35`,
                  display: "flex", alignItems: "center", justifyContent: "center", color: f.color,
                }}>
                  {f.icon}
                </div>
                <div style={{ fontSize: 48, fontWeight: 900, color: "rgba(255,255,255,0.05)", lineHeight: 1, userSelect: "none" }}>
                  {f.num}
                </div>
              </div>
              <h3 style={{ fontSize: 18, fontWeight: 800, color: "white", marginBottom: 10 }}>{f.title}</h3>
              <p style={{ fontSize: 15, color: "rgba(255,255,255,0.55)", lineHeight: 1.75, margin: 0 }}>{f.desc}</p>
            </div>
          ))}
        </div>
        <div style={{ textAlign: "center", marginTop: 48 }}>
          <button
            onClick={() => { const el = document.getElementById("apply"); if (el) el.scrollIntoView({ behavior: "smooth" }); }}
            style={{
              background: "#7EDBA4", color: "#0A1A0C", border: "none", cursor: "pointer",
              padding: "14px 32px", borderRadius: 14, fontSize: 15, fontWeight: 700,
              display: "inline-flex", alignItems: "center", gap: 8, transition: "all 0.2s",
              boxShadow: "0 4px 20px rgba(126,219,164,0.35)",
            }}
            onMouseEnter={e => { (e.currentTarget as HTMLButtonElement).style.background = "#5ED090"; }}
            onMouseLeave={e => { (e.currentTarget as HTMLButtonElement).style.background = "#7EDBA4"; }}
          >
            지금 입점 신청하기 <ArrowRight size={16} />
          </button>
        </div>
      </div>
    </section>
  );
}

function BusinessOnboardingSection() {
  const steps = [
    { icon: <Building2 size={28} />, title: "입점 신청", desc: "신청서를 작성해 제출하세요. 빠른 심사 후 등록 안내를 드립니다.", color: "#7EDBA4", step: "01" },
    { icon: <Smartphone size={28} />, title: "앱 설치 및 세팅", desc: "전문가 앱을 설치하고 업장 정보, 수선 분야, 가격을 등록하세요.", color: "#C4B5FD", step: "02" },
    { icon: <UserCheck size={28} />, title: "고객 연결 시작", desc: "등록 완료 즉시 주변 고객에게 노출되어 예약을 받기 시작합니다.", color: "#FFD06B", step: "03" },
  ];

  return (
    <section style={{ padding: "96px 24px", background: "#F5FAF6" }}>
      <div style={{ maxWidth: 1100, margin: "0 auto" }}>
        <div style={{ textAlign: "center", marginBottom: 60 }}>
          <div style={{
            display: "inline-flex", alignItems: "center", gap: 6,
            fontSize: 12, fontWeight: 700, color: PRIMARY,
            letterSpacing: "0.09em", textTransform: "uppercase",
            background: `${PRIMARY}12`, borderRadius: 20, padding: "5px 14px", marginBottom: 16,
          }}>
            입점 절차
          </div>
          <h2 style={{ fontSize: "clamp(30px, 4.5vw, 48px)", fontWeight: 900, color: "#0F1A12", letterSpacing: "-1px" }}>
            단 3단계로 시작하세요
          </h2>
          <p style={{ fontSize: 17, color: "#5A6B5E", marginTop: 14, lineHeight: 1.7 }}>복잡한 절차 없이, 빠르게 시작할 수 있어요</p>
        </div>
        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(280px, 1fr))", gap: 20 }}>
          {steps.map((step, i) => (
            <div
              key={step.title}
              style={{
                background: "white", borderRadius: 24, padding: "36px 32px",
                border: "1px solid #EEEEF0", boxShadow: "0 4px 20px rgba(0,0,0,0.04)",
                position: "relative", overflow: "hidden",
              }}
            >
              <div style={{
                position: "absolute", top: -10, right: 20,
                fontSize: 90, fontWeight: 900, color: `${step.color}10`,
                lineHeight: 1, userSelect: "none", pointerEvents: "none",
              }}>
                {step.step}
              </div>
              <div style={{
                display: "inline-flex", alignItems: "center", gap: 6,
                background: `${step.color}15`, color: step.color,
                fontSize: 12, fontWeight: 700, letterSpacing: "0.08em",
                padding: "4px 12px", borderRadius: 20, marginBottom: 24,
              }}>
                STEP {step.step}
              </div>
              <div style={{
                width: 60, height: 60, borderRadius: 18,
                background: `${step.color}15`, border: `1px solid ${step.color}30`,
                display: "flex", alignItems: "center", justifyContent: "center",
                marginBottom: 20, color: step.color,
              }}>
                {step.icon}
              </div>
              <h3 style={{ fontSize: 21, fontWeight: 800, color: "#0F1A12", marginBottom: 10 }}>{step.title}</h3>
              <p style={{ fontSize: 15, color: "#6B7A6E", lineHeight: 1.75, margin: 0 }}>{step.desc}</p>
              {i < steps.length - 1 && (
                <div className="biz-step-arrow" style={{
                  position: "absolute", right: -14, top: "50%", transform: "translateY(-50%)",
                  width: 28, height: 28, borderRadius: "50%",
                  background: PRIMARY, color: "white",
                  display: "flex", alignItems: "center", justifyContent: "center",
                  zIndex: 2, boxShadow: `0 2px 10px ${PRIMARY}60`,
                }}>
                  <ArrowRight size={14} />
                </div>
              )}
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}

function ApplicationSection() {
  const [form, setForm] = useState({ name: "", phone: "", shopName: "", address: "", detailAddress: "", businessType: "", message: "" });
  const [submitting, setSubmitting] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [error, setError] = useState("");
  const [agreedToPrivacy, setAgreedToPrivacy] = useState(false);

  const handleChange = (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>) => {
    setForm(prev => ({ ...prev, [e.target.name]: e.target.value }));
  };

  const handleAddressSearch = () => {
    if (window.daum?.Postcode) {
      new window.daum.Postcode({
        oncomplete: (data) => {
          setForm(prev => ({ ...prev, address: data.roadAddress || data.address || data.jibunAddress }));
        },
      }).open();
    } else {
      alert("주소 검색 서비스를 불러오는 중입니다. 잠시 후 다시 시도해주세요.");
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.name || !form.phone || !form.shopName || !form.businessType) {
      setError("이름, 연락처, 업장명, 수선 분야는 필수 항목입니다.");
      return;
    }
    if (!agreedToPrivacy) {
      setError("개인정보 수집 및 이용에 동의해주세요.");
      return;
    }
    setSubmitting(true);
    setError("");
    try {
      const res = await fetch("/api/public/business-apply", {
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
      setError("네트워크 오류가 발생했습니다.");
    } finally {
      setSubmitting(false);
    }
  };

  const inputStyle: React.CSSProperties = {
    width: "100%", padding: "12px 14px", borderRadius: 10, fontSize: 15,
    border: "1.5px solid #D8E4DC", outline: "none", fontFamily: "inherit",
    boxSizing: "border-box", transition: "border-color 0.2s", background: "white",
  };
  const labelStyle: React.CSSProperties = { display: "block", fontSize: 14, fontWeight: 700, color: "#374140", marginBottom: 7 };

  return (
    <section id="apply" style={{ padding: "80px 24px", background: "white" }}>
      <div style={{ maxWidth: 600, margin: "0 auto" }}>
        <div style={{ textAlign: "center", marginBottom: 48 }}>
          <div style={{
            display: "inline-flex", alignItems: "center", gap: 6,
            fontSize: 12, fontWeight: 700, color: PRIMARY,
            letterSpacing: "0.09em", textTransform: "uppercase",
            background: `${PRIMARY}12`, borderRadius: 20, padding: "5px 14px", marginBottom: 16,
          }}>
            입점 신청
          </div>
          <h2 style={{ fontSize: "clamp(28px, 4vw, 40px)", fontWeight: 900, color: "#0F1A12", letterSpacing: "-0.5px" }}>
            지금 바로 신청하세요
          </h2>
          <p style={{ fontSize: 16, color: "#5A6B5E", marginTop: 12, lineHeight: 1.7 }}>
            신청서 검토 후 영업일 2~3일 내 연락드립니다
          </p>
        </div>

        {submitted ? (
          <div style={{ textAlign: "center", padding: "60px 0" }}>
            <div style={{ width: 72, height: 72, borderRadius: "50%", background: PRIMARY_LIGHT, margin: "0 auto 20px", display: "flex", alignItems: "center", justifyContent: "center" }}>
              <CheckCircle size={36} color={PRIMARY} />
            </div>
            <h3 style={{ fontSize: 22, fontWeight: 800, color: "#0F1A12", marginBottom: 12 }}>신청이 완료되었습니다!</h3>
            <p style={{ fontSize: 15, color: "#6B7A6E", lineHeight: 1.7 }}>
              입점 신청서를 검토 후<br />영업일 2~3일 내 연락드릴게요.
            </p>
          </div>
        ) : (
          <form onSubmit={e => { void handleSubmit(e); }} style={{ background: "#FAFCFA", borderRadius: 20, padding: "36px 32px", border: "1px solid #E8F0E8" }}>
            {[
              { name: "name", label: "담당자 이름 *", placeholder: "홍길동", type: "text" },
              { name: "phone", label: "연락처 *", placeholder: "010-0000-0000", type: "tel" },
              { name: "shopName", label: "업장명 *", placeholder: "수선집 강남점", type: "text" },
            ].map(field => (
              <div key={field.name} style={{ marginBottom: 20 }}>
                <label style={labelStyle}>{field.label}</label>
                <input
                  name={field.name}
                  value={(form as Record<string, string>)[field.name]}
                  onChange={handleChange}
                  placeholder={field.placeholder}
                  type={field.type}
                  style={inputStyle}
                  onFocus={e => { e.currentTarget.style.borderColor = PRIMARY; }}
                  onBlur={e => { e.currentTarget.style.borderColor = "#D8E4DC"; }}
                />
              </div>
            ))}

            <div style={{ marginBottom: 20 }}>
              <label style={labelStyle}>업장 주소</label>
              <div style={{ display: "flex", gap: 8, marginBottom: form.address ? 8 : 0 }}>
                <input
                  name="address" value={form.address} onChange={handleChange}
                  placeholder="주소 검색을 클릭하세요"
                  readOnly style={{ ...inputStyle, flex: 1, minWidth: 0, background: "#F5F8F5", cursor: "default" }}
                />
                <button
                  type="button" onClick={handleAddressSearch}
                  style={{
                    background: "#F2F6F2", border: "1.5px solid #D8E4DC", borderRadius: 10,
                    padding: "0 14px", fontSize: 13, fontWeight: 700, cursor: "pointer",
                    color: "#4A6055", display: "flex", alignItems: "center", gap: 6, whiteSpace: "nowrap",
                  }}
                >
                  <Search size={15} /> 주소 검색
                </button>
              </div>
              {form.address && (
                <input
                  name="detailAddress" value={form.detailAddress} onChange={handleChange}
                  placeholder="상세주소 입력 (동/호수, 건물명 등)"
                  style={{ ...inputStyle, marginTop: 8 }}
                  onFocus={e => { e.currentTarget.style.borderColor = PRIMARY; }}
                  onBlur={e => { e.currentTarget.style.borderColor = "#D8E4DC"; }}
                />
              )}
            </div>

            <div style={{ marginBottom: 20 }}>
              <label style={labelStyle}>수선 분야 *</label>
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
              <div style={{ background: "#FFF0F0", border: "1px solid #FECACA", borderRadius: 10, padding: "12px 14px", fontSize: 14, color: "#B91C1C", marginBottom: 20 }}>
                {error}
              </div>
            )}

            <label style={{ display: "flex", alignItems: "center", gap: 10, cursor: "pointer", marginBottom: 16, userSelect: "none" }}>
              <input
                type="checkbox" checked={agreedToPrivacy}
                onChange={e => setAgreedToPrivacy(e.target.checked)}
                style={{ width: 18, height: 18, accentColor: PRIMARY, cursor: "pointer", flexShrink: 0 }}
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
                color: "white", border: "none",
                cursor: submitting || !agreedToPrivacy ? "not-allowed" : "pointer",
                padding: "14px", borderRadius: 12, fontSize: 17, fontWeight: 700,
                display: "flex", alignItems: "center", justifyContent: "center", gap: 8,
                transition: "background 0.2s", opacity: !agreedToPrivacy ? 0.6 : 1,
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

function Footer({ visitorType }: { visitorType: VisitorType }) {
  const scrollTo = (id: string) => {
    const el = document.getElementById(id);
    if (el) el.scrollIntoView({ behavior: "smooth" });
  };

  const serviceLinks = visitorType === "expert"
    ? [
      { label: "서비스 소개", action: () => scrollTo("biz-features") },
      { label: "앱 다운로드", action: () => scrollTo("expert-download") },
      { label: "입점 신청", action: () => scrollTo("apply") },
    ]
    : visitorType === "customer"
    ? [
      { label: "서비스 소개", action: () => scrollTo("features") },
      { label: "앱 다운로드", action: () => scrollTo("download") },
    ]
    : [
      { label: "이용자 서비스", action: () => scrollTo("top") },
      { label: "전문가 입점", action: () => scrollTo("top") },
    ];

  return (
    <footer style={{ background: "#0F1A12", color: "rgba(255,255,255,0.6)", padding: "48px 24px 32px" }}>
      <div style={{ maxWidth: 1100, margin: "0 auto" }}>
        <div className="lp-footer-cols" style={{ display: "flex", gap: 48, flexWrap: "wrap", marginBottom: 32 }}>
          <div style={{ flex: 1, minWidth: 220 }}>
            <div style={{ marginBottom: 14 }}>
              <div style={{ background: "white", borderRadius: 12, display: "inline-flex", alignItems: "center", justifyContent: "center", padding: "6px 12px" }}>
                <img src={`${import.meta.env.BASE_URL}logo.png`} alt="수선집 로고" style={{ height: 32, mixBlendMode: "multiply" }} />
              </div>
            </div>
            <p style={{ fontSize: 14, lineHeight: 1.8, maxWidth: 280 }}>
              소중한 옷을 믿고 맡길 수 있는<br />수선 전문가 연결 플랫폼
            </p>
          </div>
          <div>
            <h4 style={{ color: "white", fontWeight: 700, fontSize: 14, marginBottom: 14 }}>서비스</h4>
            <ul style={{ listStyle: "none", padding: 0, margin: 0, display: "flex", flexDirection: "column", gap: 8 }}>
              {serviceLinks.map(item => (
                <li key={item.label}>
                  <button
                    onClick={item.action}
                    style={{ background: "none", border: "none", cursor: "pointer", color: "rgba(255,255,255,0.55)", fontSize: 14, padding: 0, textAlign: "left" }}
                  >{item.label}</button>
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
              <li style={{ fontSize: 14, color: "rgba(255,255,255,0.55)" }}>
                운영시간 평일 09:00 – 18:00<br />(주말·공휴일 휴무)
              </li>
              <li style={{ display: "flex", alignItems: "center", gap: 8, fontSize: 14, marginTop: 4 }}>
                <Mail size={13} />
                <a href="mailto:contact@suseonzip.com" style={{ color: "rgba(255,255,255,0.6)", textDecoration: "none" }}>
                  contact@suseonzip.com
                </a>
              </li>
              <li style={{ marginTop: 8 }}>
                <a
                  href="https://pf.kakao.com/_lwvuX"
                  target="_blank"
                  rel="noopener noreferrer"
                  style={{ textDecoration: "none", display: "inline-flex", alignItems: "center", gap: 8, background: "#FEE500", color: "#1A1A1A", fontWeight: 700, fontSize: 14, padding: "8px 14px", borderRadius: 10, transition: "filter 0.18s" }}
                  onMouseEnter={e => { (e.currentTarget as HTMLAnchorElement).style.filter = "brightness(0.92)"; }}
                  onMouseLeave={e => { (e.currentTarget as HTMLAnchorElement).style.filter = ""; }}
                >
                  {KAKAO_ICON}
                  카카오 채널 문의
                </a>
              </li>
            </ul>
          </div>
        </div>
        <div style={{ borderTop: "1px solid rgba(255,255,255,0.12)", paddingTop: 24, marginBottom: 20 }}>
          <p className="lp-footer-info" style={{ fontSize: 13, lineHeight: 2, color: "rgba(255,255,255,0.35)", margin: 0 }}>
            <strong style={{ color: "rgba(255,255,255,0.5)", fontWeight: 700 }}>상호명</strong> 수선집&nbsp;&nbsp;
            <strong style={{ color: "rgba(255,255,255,0.5)", fontWeight: 700 }}>대표</strong> 김성진&nbsp;&nbsp;
            <strong style={{ color: "rgba(255,255,255,0.5)", fontWeight: 700 }}>사업자등록번호</strong> 770-04-03725<br />
            <strong style={{ color: "rgba(255,255,255,0.5)", fontWeight: 700 }}>사업장 주소</strong> 경기도 고양시 덕양구 청초로 66, 덕은리버워크 A동 1519호&nbsp;&nbsp;
            <strong style={{ color: "rgba(255,255,255,0.5)", fontWeight: 700 }}>이메일</strong> contact@suseonzip.com<br />
            수선집은 통신판매중개자로서 거래 당사자가 아니며, 전문가가 제공하는 서비스 및 재화에 관한 의무와 책임은 해당 전문가에게 있습니다.
          </p>
        </div>
        <div style={{ borderTop: "1px solid rgba(255,255,255,0.08)", paddingTop: 16, fontSize: 13, color: "rgba(255,255,255,0.3)" }}>
          <span>© 2025 수선집. All rights reserved.</span>
        </div>
      </div>
    </footer>
  );
}

export default function LandingPage() {
  const [visitorType, setVisitorType] = useState<VisitorType>(null);

  useEffect(() => {
    const script = document.createElement("script");
    script.src = "//t1.daumcdn.net/mapjsapi/bundle/postcode/prod/postcode.v2.js";
    script.async = true;
    document.head.appendChild(script);
    return () => { document.head.removeChild(script); };
  }, []);

  useEffect(() => {
    if (visitorType !== null) {
      window.scrollTo({ top: 0, behavior: "auto" });
    }
  }, [visitorType]);

  const jsonLd = {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "MobileApplication",
        "name": "수선집",
        "description": "미뤄둔 수선, 이제 내 주변 전문가에게 쉽고 빠르게 맡겨보세요. 수선·리폼·세탁 전문가 연결 플랫폼.",
        "url": "https://suseonzip.com",
        "applicationCategory": "LifestyleApplication",
        "operatingSystem": "iOS, Android",
        "offers": {
          "@type": "Offer",
          "price": "0",
          "priceCurrency": "KRW",
        },
        "publisher": {
          "@type": "Organization",
          "name": "수선집",
        },
      },
      {
        "@type": "Organization",
        "name": "수선집",
        "url": "https://suseonzip.com",
        "logo": "https://suseonzip.com/logo.png",
        "email": "contact@suseonzip.com",
        "address": {
          "@type": "PostalAddress",
          "streetAddress": "청초로 66, 덕은리버워크 A동 1519호",
          "addressLocality": "고양시 덕양구",
          "addressRegion": "경기도",
          "addressCountry": "KR",
        },
        "sameAs": [
          "https://www.instagram.com/suseonzip",
        ],
      },
    ],
  };

  return (
    <div style={{ fontFamily: "'Noto Sans KR', 'Inter', -apple-system, sans-serif" }}>
      <Helmet>
        <title>수선집 - 내 주변 수선·리폼 전문가 연결 플랫폼</title>
        <meta name="description" content="미뤄둔 수선, 이제 내 주변 전문가에게 쉽고 빠르게 맡겨보세요. 옷 수선·리폼·세탁 전문가를 위치 기반으로 연결해드립니다." />
        <script type="application/ld+json">{JSON.stringify(jsonLd)}</script>
      </Helmet>
      {visitorType !== null && (
        <Header visitorType={visitorType} setVisitorType={setVisitorType} />
      )}

      {visitorType === null && <SplitScreen onSelect={setVisitorType} />}

      {visitorType === "customer" && (
        <>
          <CustomerHeroSection />
          <CustomerCategoriesSection />
          <CustomerFeaturesSection />
          <HowItWorksSection />
          <FAQSection theme="light" items={CUSTOMER_FAQS} />
          <AppDownloadSection />
        </>
      )}

      {visitorType === "expert" && (
        <>
          <ExpertHeroSection />
          <BusinessFeaturesSection />
          <BusinessOnboardingSection />
          <FAQSection theme="dark" items={EXPERT_FAQS} />
          <ExpertAppDownloadSection />
          <ApplicationSection />
        </>
      )}

      {visitorType !== null && <Footer visitorType={visitorType} />}

      {/* ── 플로팅 버튼 스택 ── */}
      <div className="lp-fab-stack">
        {/* 인스타그램 */}
        <a
          href="https://www.instagram.com/suseonzip"
          target="_blank"
          rel="noopener noreferrer"
          className="lp-insta-fab"
          aria-label="인스타그램 팔로우"
        >
          <span className="lp-fab-icon">
            <svg width="18" height="18" viewBox="0 0 24 24" fill="currentColor">
              <path d="M12 2.163c3.204 0 3.584.012 4.85.07 3.252.148 4.771 1.691 4.919 4.919.058 1.265.069 1.645.069 4.849 0 3.205-.012 3.584-.069 4.849-.149 3.225-1.664 4.771-4.919 4.919-1.266.058-1.644.07-4.85.07-3.204 0-3.584-.012-4.849-.07-3.26-.149-4.771-1.699-4.919-4.92-.058-1.265-.07-1.644-.07-4.849 0-3.204.013-3.583.07-4.849.149-3.227 1.664-4.771 4.919-4.919 1.266-.057 1.645-.069 4.849-.069zM12 0C8.741 0 8.333.014 7.053.072 2.695.272.273 2.69.073 7.052.014 8.333 0 8.741 0 12c0 3.259.014 3.668.072 4.948.2 4.358 2.618 6.78 6.98 6.98C8.333 23.986 8.741 24 12 24c3.259 0 3.668-.014 4.948-.072 4.354-.2 6.782-2.618 6.979-6.98.059-1.28.073-1.689.073-4.948 0-3.259-.014-3.667-.072-4.947-.196-4.354-2.617-6.78-6.979-6.98C15.668.014 15.259 0 12 0zm0 5.838a6.162 6.162 0 100 12.324 6.162 6.162 0 000-12.324zM12 16a4 4 0 110-8 4 4 0 010 8zm6.406-11.845a1.44 1.44 0 100 2.881 1.44 1.44 0 000-2.881z"/>
            </svg>
          </span>
          <span className="lp-fab-label">@suseonzip</span>
        </a>
        {/* 카카오 채널 */}
        <a
          href="https://pf.kakao.com/_lwvuX"
          target="_blank"
          rel="noopener noreferrer"
          className="lp-kakao-fab"
          aria-label="카카오 채널 문의"
        >
          <span className="lp-fab-icon">{KAKAO_ICON}</span>
          <span className="lp-fab-label">카카오 채널</span>
        </a>
      </div>
    </div>
  );
}
