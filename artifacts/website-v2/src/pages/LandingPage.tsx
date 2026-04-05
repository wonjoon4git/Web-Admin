import React, { useState, useEffect, useCallback } from "react";
import {
  CheckCircle, MapPin, Clock, Star, Send, Mail, ArrowRight,
  Scissors, ChevronLeft, ChevronRight, Search, Building2, Smartphone, UserCheck,
  Users, Briefcase, ChevronDown,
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

function IntroSection({ onSelect }: { onSelect: (v: "customer" | "expert") => void }) {
  return (
    <section
      id="top"
      style={{
        minHeight: "100vh",
        background: `linear-gradient(160deg, #C8EDD8 0%, #E8F8EF 40%, #F2FAF5 100%)`,
        display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center",
        padding: "80px 24px",
        position: "relative", overflow: "hidden",
      }}
    >
      <div style={{
        position: "absolute", top: -80, right: -80, width: 400, height: 400, borderRadius: "50%",
        background: `radial-gradient(circle, ${PRIMARY}18 0%, transparent 70%)`,
        pointerEvents: "none",
      }} />
      <div style={{
        position: "absolute", bottom: -60, left: -60, width: 300, height: 300, borderRadius: "50%",
        background: `radial-gradient(circle, ${PRIMARY}12 0%, transparent 70%)`,
        pointerEvents: "none",
      }} />

      <div style={{ maxWidth: 900, width: "100%", textAlign: "center", position: "relative" }}>
        <div style={{ display: "flex", justifyContent: "center", marginBottom: 28 }}>
          <img
            src={`${import.meta.env.BASE_URL}logo.png`}
            alt="수선집"
            style={{ height: 56, mixBlendMode: "multiply" }}
          />
        </div>

        <div style={{
          display: "inline-flex", alignItems: "center", gap: 6,
          background: "rgba(255,255,255,0.7)", border: "1px solid rgba(45,178,94,0.3)",
          borderRadius: 20, padding: "6px 16px", marginBottom: 24,
          fontSize: 13, color: PRIMARY, fontWeight: 600,
          backdropFilter: "blur(8px)",
        }}>
          <span style={{ width: 6, height: 6, borderRadius: "50%", background: PRIMARY, display: "inline-block" }} />
          수선 · 리폼 · 세탁 전문가 연결 플랫폼
        </div>

        <h1 style={{
          fontSize: "clamp(36px, 6vw, 68px)", fontWeight: 900,
          color: "#0F1A12", letterSpacing: "-2px", lineHeight: 1.1, marginBottom: 20,
        }}>
          수선이 이렇게<br /><span style={{ color: PRIMARY }}>쉬울 줄 몰랐어요</span>
        </h1>

        <p style={{ fontSize: 18, color: "#4A5E50", lineHeight: 1.75, marginBottom: 16, wordBreak: "keep-all" }}>
          어디서 맡겨야 할지 몰라 미뤄뒀던 그 물건,<br />
          지금 바로 가까운 전문가에게 맡겨보세요.
        </p>

        <p style={{ fontSize: 16, color: "#6B8070", marginBottom: 52, fontWeight: 500 }}>
          어떤 분이세요?
        </p>

        <div className="lp-visitor-select" style={{ display: "flex", gap: 20, justifyContent: "center", flexWrap: "wrap" }}>
          <button
            onClick={() => onSelect("customer")}
            className="lp-visitor-card"
            style={{
              width: 280, padding: "36px 28px", borderRadius: 24,
              background: "white",
              border: `2px solid transparent`,
              cursor: "pointer", textAlign: "left", transition: "all 0.25s",
              boxShadow: "0 8px 32px rgba(0,0,0,0.08)",
            }}
            onMouseEnter={e => {
              (e.currentTarget as HTMLButtonElement).style.border = `2px solid ${PRIMARY}`;
              (e.currentTarget as HTMLButtonElement).style.transform = "translateY(-6px)";
              (e.currentTarget as HTMLButtonElement).style.boxShadow = `0 16px 48px ${PRIMARY}22`;
            }}
            onMouseLeave={e => {
              (e.currentTarget as HTMLButtonElement).style.border = "2px solid transparent";
              (e.currentTarget as HTMLButtonElement).style.transform = "";
              (e.currentTarget as HTMLButtonElement).style.boxShadow = "0 8px 32px rgba(0,0,0,0.08)";
            }}
          >
            <div style={{
              width: 56, height: 56, borderRadius: 16, background: PRIMARY_LIGHT,
              display: "flex", alignItems: "center", justifyContent: "center", marginBottom: 20,
              color: PRIMARY, boxShadow: `0 4px 14px ${PRIMARY}25`,
            }}>
              <Smartphone size={28} />
            </div>
            <div style={{ fontSize: 11, fontWeight: 700, color: PRIMARY, letterSpacing: "0.06em", marginBottom: 8, textTransform: "uppercase" }}>
              이용자 (고객)
            </div>
            <h2 style={{ fontSize: 22, fontWeight: 800, color: "#0F1A12", marginBottom: 12, lineHeight: 1.3 }}>
              수선을 맡기고 싶어요
            </h2>
            <p style={{ fontSize: 14, color: "#6B7A6E", lineHeight: 1.7, margin: 0 }}>
              내 근처 전문가를 찾고<br />간편하게 예약·결제하세요
            </p>
            <div style={{
              marginTop: 20, display: "flex", alignItems: "center", gap: 6,
              color: PRIMARY, fontWeight: 700, fontSize: 14,
            }}>
              이용자 서비스 보기 <ArrowRight size={15} />
            </div>
          </button>

          <button
            onClick={() => onSelect("expert")}
            className="lp-visitor-card"
            style={{
              width: 280, padding: "36px 28px", borderRadius: 24,
              background: "#0F1A12",
              border: "2px solid transparent",
              cursor: "pointer", textAlign: "left", transition: "all 0.25s",
              boxShadow: "0 8px 32px rgba(15,26,18,0.2)",
            }}
            onMouseEnter={e => {
              (e.currentTarget as HTMLButtonElement).style.border = "2px solid #7EDBA4";
              (e.currentTarget as HTMLButtonElement).style.transform = "translateY(-6px)";
              (e.currentTarget as HTMLButtonElement).style.boxShadow = "0 16px 48px rgba(15,26,18,0.35)";
            }}
            onMouseLeave={e => {
              (e.currentTarget as HTMLButtonElement).style.border = "2px solid transparent";
              (e.currentTarget as HTMLButtonElement).style.transform = "";
              (e.currentTarget as HTMLButtonElement).style.boxShadow = "0 8px 32px rgba(15,26,18,0.2)";
            }}
          >
            <div style={{
              width: 56, height: 56, borderRadius: 16, background: "rgba(126,219,164,0.15)",
              display: "flex", alignItems: "center", justifyContent: "center", marginBottom: 20,
              color: "#7EDBA4", boxShadow: "0 4px 14px rgba(126,219,164,0.2)",
            }}>
              <Briefcase size={28} />
            </div>
            <div style={{ fontSize: 11, fontWeight: 700, color: "#7EDBA4", letterSpacing: "0.06em", marginBottom: 8, textTransform: "uppercase" }}>
              업주 · 전문가
            </div>
            <h2 style={{ fontSize: 22, fontWeight: 800, color: "white", marginBottom: 12, lineHeight: 1.3 }}>
              내 가게를 알리고 싶어요
            </h2>
            <p style={{ fontSize: 14, color: "rgba(255,255,255,0.6)", lineHeight: 1.7, margin: 0 }}>
              수선집에 입점하면 주변 고객과<br />바로 연결됩니다
            </p>
            <div style={{
              marginTop: 20, display: "flex", alignItems: "center", gap: 6,
              color: "#7EDBA4", fontWeight: 700, fontSize: 14,
            }}>
              전문가 입점 안내 <ArrowRight size={15} />
            </div>
          </button>
        </div>

        <div style={{ marginTop: 60, display: "flex", justifyContent: "center", gap: 40, flexWrap: "wrap" }}>
          {[
            { num: "내 주변", label: "전문가 연결" },
            { num: "1:1", label: "맞춤 채팅 상담" },
            { num: "0원", label: "초기 입점비" },
          ].map(st => (
            <div key={st.label} style={{ textAlign: "center" }}>
              <div style={{ fontSize: 28, fontWeight: 800, color: PRIMARY }}>{st.num}</div>
              <div style={{ fontSize: 12, color: "#6B8070", marginTop: 4 }}>{st.label}</div>
            </div>
          ))}
        </div>

        <div style={{ marginTop: 56, display: "flex", flexDirection: "column", alignItems: "center", gap: 8, color: "#A0B4A8", fontSize: 13 }}>
          <span>아래로 스크롤하여 더 알아보기</span>
          <ChevronDown size={20} style={{ animation: "bounce 1.5s infinite" }} />
        </div>
      </div>

      <style>{`
        @keyframes bounce {
          0%, 100% { transform: translateY(0); }
          50% { transform: translateY(6px); }
        }
      `}</style>
    </section>
  );
}

function CustomerHeroSection() {
  const scrollTo = (id: string) => {
    const el = document.getElementById(id);
    if (el) el.scrollIntoView({ behavior: "smooth" });
  };

  return (
    <section
      id="customer-hero"
      style={{
        background: `linear-gradient(135deg, #C2E8D2 0%, #D8F2E6 60%, #EBF7F1 100%)`,
        padding: "80px 24px 88px",
      }}
    >
      <div className="lp-banner-inner" style={{ maxWidth: 1100, margin: "0 auto", display: "flex", alignItems: "center", gap: 32 }}>
        <div className="lp-hero-text" style={{ flex: 1 }}>
          <div style={{
            display: "inline-flex", alignItems: "center", gap: 6,
            background: "rgba(255,255,255,0.6)", border: "1px solid rgba(45,178,94,0.3)",
            borderRadius: 20, padding: "6px 14px", marginBottom: 28,
            fontSize: 13, color: PRIMARY, fontWeight: 600,
          }}>
            <span style={{ width: 7, height: 7, borderRadius: "50%", background: PRIMARY, display: "inline-block" }} />
            이용자 서비스 안내
          </div>
          <h1 style={{
            fontSize: "clamp(34px, 5vw, 56px)", fontWeight: 900, lineHeight: 1.15,
            color: "#0F1A12", letterSpacing: "-1.5px", marginBottom: 20,
          }}>
            수선이 이렇게<br /><span style={{ color: PRIMARY }}>쉬울 줄 몰랐어요</span>
          </h1>
          <p style={{ fontSize: 17, color: "#5A6B5E", lineHeight: 1.8, marginBottom: 36, maxWidth: 460, whiteSpace: "pre-line" }}>
            {"어디서 맡겨야 할지 몰라 미뤄뒀던 그 물건,\n지금 바로 가까운 전문가에게 맡겨보세요"}
          </p>
          <div style={{ display: "flex", gap: 12, flexWrap: "wrap" }}>
            <button
              onClick={() => scrollTo("download")}
              style={{
                background: PRIMARY, color: "white", border: "none", cursor: "pointer",
                padding: "13px 26px", borderRadius: 14, fontSize: 15, fontWeight: 700,
                display: "flex", alignItems: "center", gap: 8,
                boxShadow: `0 4px 16px ${PRIMARY}40`, transition: "all 0.2s",
              }}
              onMouseEnter={e => { (e.currentTarget as HTMLButtonElement).style.background = PRIMARY_DARK; }}
              onMouseLeave={e => { (e.currentTarget as HTMLButtonElement).style.background = PRIMARY; }}
            >
              앱 다운로드 <ArrowRight size={18} />
            </button>
            <button
              onClick={() => scrollTo("features")}
              style={{
                background: "white", color: PRIMARY, border: `2px solid ${PRIMARY}`,
                cursor: "pointer", padding: "13px 26px", borderRadius: 14, fontSize: 15, fontWeight: 700,
                transition: "all 0.2s",
              }}
              onMouseEnter={e => { (e.currentTarget as HTMLButtonElement).style.background = PRIMARY_LIGHT; }}
              onMouseLeave={e => { (e.currentTarget as HTMLButtonElement).style.background = "white"; }}
            >
              서비스 소개 보기
            </button>
          </div>
          <div className="lp-hero-stats" style={{ display: "flex", gap: 32, marginTop: 44, flexWrap: "wrap" }}>
            {[
              { num: "내 주변", label: "전문가 연결" },
              { num: "1:1", label: "맞춤 채팅 상담" },
              { num: "간편", label: "수선 접수" },
            ].map(st => (
              <div key={st.label}>
                <div style={{ fontSize: 26, fontWeight: 800, color: PRIMARY }}>{st.num}</div>
                <div style={{ fontSize: 12, color: "#5A6B5E", marginTop: 2 }}>{st.label}</div>
              </div>
            ))}
          </div>
        </div>
        <div className="lp-hero-mascot" style={{ flex: "0 0 300px", display: "flex", alignItems: "center", justifyContent: "center" }}>
          <img
            src={`${import.meta.env.BASE_URL}mascot-sewing.png`}
            alt="마스코트"
            style={{ width: "100%", maxWidth: 280 }}
          />
        </div>
      </div>
    </section>
  );
}

function CustomerFeaturesSection() {
  const features = [
    {
      icon: <MapPin size={28} />,
      title: "내 근처 전문가 찾기",
      desc: "위치 기반으로 가까운 수선 전문가를 빠르게 찾고, 포트폴리오와 리뷰를 보고 직접 선택하세요.",
      color: "#4F80E1", bg: "#EEF3FF",
    },
    {
      icon: <Star size={28} />,
      title: "검증된 수선 전문가",
      desc: "모든 전문가는 심사를 거쳐 등록되며, 실제 고객 리뷰로 품질을 미리 확인할 수 있습니다.",
      color: "#F5A623", bg: "#FFF8EC",
    },
    {
      icon: <Clock size={28} />,
      title: "간편한 예약과 채팅",
      desc: "앱에서 바로 예약하고, 전문가와 1:1 채팅으로 수선 내용을 꼼꼼히 조율하세요.",
      color: PRIMARY, bg: PRIMARY_LIGHT,
    },
    {
      icon: <CheckCircle size={28} />,
      title: "안전한 결제 시스템",
      desc: "견적 확인 및 예약 신청 완료 후 결제가 이루어지는 방식으로, 안심하고 서비스를 이용하세요.",
      color: "#E85454", bg: "#FFF0F0",
    },
  ];

  return (
    <section id="features" style={{ padding: "80px 24px", background: "white" }}>
      <div style={{ maxWidth: 1100, margin: "0 auto" }}>
        <div style={{ textAlign: "center", marginBottom: 52 }}>
          <div style={{ fontSize: 13, fontWeight: 700, color: PRIMARY, letterSpacing: "0.08em", textTransform: "uppercase", marginBottom: 12 }}>
            서비스 소개
          </div>
          <h2 style={{ fontSize: "clamp(28px, 4vw, 40px)", fontWeight: 800, color: "#0F1A12", letterSpacing: "-0.5px" }}>
            수선집이 특별한 이유
          </h2>
          <p style={{ fontSize: 16, color: "#6B7A6E", marginTop: 12 }}>이용자가 더 편하게 수선하는 방법</p>
        </div>
        <div className="lp-feature-grid" style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(240px, 1fr))", gap: 24 }}>
          {features.map(f => (
            <div
              key={f.title}
              className="lp-feature-card"
              style={{
                background: "white", borderRadius: 20, padding: "32px 28px",
                border: "1px solid #EDF2ED", boxShadow: "0 2px 12px rgba(0,0,0,0.04)", transition: "all 0.25s",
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
      </div>
    </section>
  );
}

function HowItWorksSection() {
  const steps = [
    { num: "01", title: "확인", desc: "리뷰·거리·가격으로 내 주변 전문가를 비교해 선택" },
    { num: "02", title: "예약", desc: "원하는 날짜와 서비스를 선택하고 예약 완료" },
    { num: "03", title: "방문", desc: "이용자가 직접 업장을 방문해 수선 의뢰품을 맡김" },
    { num: "04", title: "수리", desc: "전문가가 꼼꼼하게 수선을 진행" },
    { num: "05", title: "완료", desc: "수선 완료 후 옷을 돌려받고 결제" },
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
                      background: "white", color: PRIMARY,
                      border: `2px solid ${PRIMARY}40`,
                      display: "flex", alignItems: "center", justifyContent: "center",
                      fontSize: 13, fontWeight: 800,
                    }}>
                      {step.num}
                    </div>
                  </div>
                  <div className="hiw-step-text" style={{ marginTop: 12 }}>
                    <span style={{ fontSize: 14, fontWeight: 700, color: "#0F1A12" }}>{step.title}</span>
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

function AppDownloadSection() {
  const [customerEmail, setCustomerEmail] = useState("");
  const [expertEmail, setExpertEmail] = useState("");
  const [customerSubmitted, setCustomerSubmitted] = useState(false);
  const [expertSubmitted, setExpertSubmitted] = useState(false);
  const [customerError, setCustomerError] = useState("");
  const [expertError, setExpertError] = useState("");
  const [customerSubmitting, setCustomerSubmitting] = useState(false);
  const [expertSubmitting, setExpertSubmitting] = useState(false);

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
    {
      title: "수선집 전문가 앱",
      desc: "예약 관리, 채팅 상담, 정산까지 전문가 앱 하나로 해결하세요.",
      badge: "전문가용",
      badgeColor: "#0F2A1A",
      appType: "expert",
      email: expertEmail, setEmail: setExpertEmail,
      submitted: expertSubmitted, setSubmitted: setExpertSubmitted,
      error: expertError, setError: setExpertError,
      submitting: expertSubmitting, setSubmitting: setExpertSubmitting,
    },
  ];

  return (
    <section id="download" style={{ background: `linear-gradient(135deg, #1A3A26 0%, #0F2A1A 60%, #0A1F14 100%)`, padding: "80px 24px" }}>
      <div style={{ maxWidth: 1100, margin: "0 auto" }}>
        <div style={{ textAlign: "center", marginBottom: 52 }}>
          <div style={{ fontSize: 13, fontWeight: 700, color: "#7EDBA4", letterSpacing: "0.08em", textTransform: "uppercase", marginBottom: 12 }}>
            앱 다운로드
          </div>
          <h2 style={{ fontSize: "clamp(28px, 4vw, 40px)", fontWeight: 800, color: "white", letterSpacing: "-0.5px" }}>
            언제 어디서나, 수선집 앱
          </h2>
          <p style={{ fontSize: 16, color: "rgba(255,255,255,0.6)", marginTop: 12 }}>출시 시 바로 알림 받으세요</p>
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
              <h3 style={{ fontSize: 20, fontWeight: 800, color: "white", marginBottom: 10 }}>{app.title}</h3>
              <p style={{ fontSize: 14, color: "rgba(255,255,255,0.7)", lineHeight: 1.7, marginBottom: 24 }}>{app.desc}</p>
              <div style={{ display: "flex", gap: 8, marginBottom: 24 }}>
                {[{ icon: APPLE_ICON, label: "App Store" }, { icon: PLAY_ICON, label: "Google Play" }].map(store => (
                  <div
                    key={store.label}
                    style={{
                      flex: 1, background: "rgba(255,255,255,0.08)", border: "1.5px solid rgba(255,255,255,0.15)",
                      borderRadius: 10, padding: "9px 14px", fontSize: 13, fontWeight: 700,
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
                    <p style={{ fontSize: 14, fontWeight: 700, color: "white", margin: "0 0 4px" }}>출시 알림 등록 완료!</p>
                    <p style={{ fontSize: 12, color: "rgba(255,255,255,0.5)", margin: 0 }}>출시되면 바로 이메일로 알려드릴게요</p>
                  </div>
                ) : (
                  <>
                    <p style={{ fontSize: 13, fontWeight: 700, color: "rgba(255,255,255,0.8)", marginBottom: 10 }}>출시 알림 받기</p>
                    <div className="lp-notify-form" style={{ display: "flex", gap: 8 }}>
                      <input
                        type="email"
                        value={app.email}
                        onChange={e => { app.setEmail(e.target.value); app.setError(""); }}
                        placeholder="이메일 주소 입력"
                        style={{
                          flex: 1, minWidth: 0, padding: "10px 14px", borderRadius: 10, fontSize: 13,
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

function ExpertHeroSection() {
  const scrollTo = (id: string) => {
    const el = document.getElementById(id);
    if (el) el.scrollIntoView({ behavior: "smooth" });
  };

  return (
    <section
      id="expert-hero"
      style={{
        background: `linear-gradient(135deg, #1A3A26 0%, #0F2A1A 60%, #0A1F14 100%)`,
        padding: "80px 24px 88px",
      }}
    >
      <div className="lp-banner-inner" style={{ maxWidth: 1100, margin: "0 auto", display: "flex", alignItems: "center", gap: 32 }}>
        <div className="lp-hero-text" style={{ flex: 1 }}>
          <div style={{
            display: "inline-flex", alignItems: "center", gap: 6,
            background: "rgba(255,255,255,0.1)", border: "1px solid rgba(126,219,164,0.3)",
            borderRadius: 20, padding: "6px 14px", marginBottom: 28,
            fontSize: 13, color: "#7EDBA4", fontWeight: 600,
          }}>
            <span style={{ width: 7, height: 7, borderRadius: "50%", background: "#7EDBA4", display: "inline-block" }} />
            전문가 입점 안내
          </div>
          <h1 style={{
            fontSize: "clamp(34px, 5vw, 56px)", fontWeight: 900, lineHeight: 1.15,
            color: "white", letterSpacing: "-1.5px", marginBottom: 20,
          }}>
            내 가게를 더 많은<br /><span style={{ color: "#7EDBA4" }}>고객에게 알리세요</span>
          </h1>
          <p style={{ fontSize: 17, color: "rgba(255,255,255,0.75)", lineHeight: 1.8, marginBottom: 36, maxWidth: 460, whiteSpace: "pre-line" }}>
            {"수선집에 입점하면 주변 고객과 바로 연결됩니다.\n별도 마케팅 없이도 꾸준한 예약을 받아보세요."}
          </p>
          <div style={{ display: "flex", gap: 12, flexWrap: "wrap" }}>
            <button
              onClick={() => scrollTo("apply")}
              style={{
                background: "#7EDBA4", color: "#0F2A1A", border: "none", cursor: "pointer",
                padding: "13px 26px", borderRadius: 14, fontSize: 15, fontWeight: 700,
                display: "flex", alignItems: "center", gap: 8,
                boxShadow: "0 4px 16px rgba(126,219,164,0.4)", transition: "all 0.2s",
              }}
              onMouseEnter={e => { (e.currentTarget as HTMLButtonElement).style.background = "#5ED090"; }}
              onMouseLeave={e => { (e.currentTarget as HTMLButtonElement).style.background = "#7EDBA4"; }}
            >
              입점 신청하기 <ArrowRight size={18} />
            </button>
            <button
              onClick={() => scrollTo("biz-features")}
              style={{
                background: "rgba(255,255,255,0.1)", color: "white", border: "1.5px solid rgba(255,255,255,0.25)",
                cursor: "pointer", padding: "13px 26px", borderRadius: 14, fontSize: 15, fontWeight: 700,
                transition: "all 0.2s",
              }}
              onMouseEnter={e => { (e.currentTarget as HTMLButtonElement).style.background = "rgba(255,255,255,0.18)"; }}
              onMouseLeave={e => { (e.currentTarget as HTMLButtonElement).style.background = "rgba(255,255,255,0.1)"; }}
            >
              서비스 소개 보기
            </button>
          </div>
          <div className="lp-hero-stats" style={{ display: "flex", gap: 32, marginTop: 44, flexWrap: "wrap" }}>
            {[
              { num: "자동 노출", label: "주변 고객에게" },
              { num: "바로 연결", label: "예약 · 문의" },
              { num: "0원", label: "초기 입점비" },
            ].map(st => (
              <div key={st.label}>
                <div style={{ fontSize: 26, fontWeight: 800, color: "#7EDBA4" }}>{st.num}</div>
                <div style={{ fontSize: 12, color: "rgba(255,255,255,0.6)", marginTop: 2 }}>{st.label}</div>
              </div>
            ))}
          </div>
        </div>
        <div className="lp-hero-mascot" style={{ flex: "0 0 300px", display: "flex", alignItems: "center", justifyContent: "center" }}>
          <img
            src={`${import.meta.env.BASE_URL}mascot-front.png`}
            alt="마스코트"
            style={{ width: "100%", maxWidth: 280 }}
          />
        </div>
      </div>
    </section>
  );
}

function BusinessFeaturesSection() {
  const features = [
    {
      icon: <Search size={28} />,
      title: "더 많은 고객에게 노출",
      desc: "입점만 해도 반경 내 고객에게 자동 노출됩니다. 별도 마케팅 없이 꾸준한 예약을 받으세요.",
      color: PRIMARY, bg: PRIMARY_LIGHT,
    },
    {
      icon: <CheckCircle size={28} />,
      title: "투명한 수수료 구조",
      desc: "복잡한 계약 없이 명확한 수수료 구조로 운영됩니다. 초기 입점비 0원으로 부담 없이 시작하세요.",
      color: "#4F80E1", bg: "#EEF3FF",
    },
    {
      icon: <Clock size={28} />,
      title: "간편한 예약 관리",
      desc: "전문가 앱 하나로 예약 요청을 확인하고 일정을 조율하세요. 복잡한 장부 관리가 필요 없습니다.",
      color: "#F5A623", bg: "#FFF8EC",
    },
    {
      icon: <Star size={28} />,
      title: "빠른 정산",
      desc: "서비스 완료 후 영업일 3일 이내 정산. 안전하고 신속하게 수익을 받아가세요.",
      color: "#9B59B6", bg: "#F5EEF8",
    },
  ];

  return (
    <section id="biz-features" style={{ padding: "80px 24px", background: "white" }}>
      <div style={{ maxWidth: 1100, margin: "0 auto" }}>
        <div style={{ textAlign: "center", marginBottom: 52 }}>
          <div style={{ fontSize: 13, fontWeight: 700, color: PRIMARY, letterSpacing: "0.08em", textTransform: "uppercase", marginBottom: 12 }}>
            전문가 서비스
          </div>
          <h2 style={{ fontSize: "clamp(28px, 4vw, 40px)", fontWeight: 800, color: "#0F1A12", letterSpacing: "-0.5px" }}>
            업주가 수선집을 선택하는 이유
          </h2>
          <p style={{ fontSize: 16, color: "#6B7A6E", marginTop: 12 }}>입점부터 정산까지, 모든 게 간편합니다</p>
        </div>
        <div className="lp-feature-grid" style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(240px, 1fr))", gap: 24 }}>
          {features.map(f => (
            <div
              key={f.title}
              className="lp-feature-card"
              style={{
                background: "white", borderRadius: 20, padding: "32px 28px",
                border: "1px solid #EDF2ED", boxShadow: "0 2px 12px rgba(0,0,0,0.04)", transition: "all 0.25s",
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
        <div style={{ textAlign: "center", marginTop: 40 }}>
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
      </div>
    </section>
  );
}

function BusinessOnboardingSection() {
  const steps = [
    { icon: <Building2 size={24} />, title: "입점 신청", desc: "아래 신청서를 작성해 제출하세요. 빠른 심사 후 등록 안내를 드립니다." },
    { icon: <Smartphone size={24} />, title: "앱 설치 및 세팅", desc: "전문가 앱을 설치하고 업장 정보, 수선 분야, 가격을 등록하세요." },
    { icon: <UserCheck size={24} />, title: "고객 연결 시작", desc: "등록 완료 즉시 주변 고객에게 노출되어 예약을 받기 시작합니다." },
  ];

  return (
    <section style={{ padding: "80px 24px", background: "#F8FBF8" }}>
      <div style={{ maxWidth: 1100, margin: "0 auto" }}>
        <div style={{ textAlign: "center", marginBottom: 52 }}>
          <div style={{ fontSize: 13, fontWeight: 700, color: PRIMARY, letterSpacing: "0.08em", textTransform: "uppercase", marginBottom: 12 }}>
            입점 절차
          </div>
          <h2 style={{ fontSize: "clamp(28px, 4vw, 40px)", fontWeight: 800, color: "#0F1A12", letterSpacing: "-0.5px" }}>
            3단계로 시작하세요
          </h2>
        </div>
        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(240px, 1fr))", gap: 24 }}>
          {steps.map((step, i) => (
            <div
              key={step.title}
              style={{
                background: "white", borderRadius: 20, padding: "32px 28px",
                border: "1px solid #EDF2ED", boxShadow: "0 2px 12px rgba(0,0,0,0.04)",
                position: "relative",
              }}
            >
              <div style={{
                position: "absolute", top: 20, right: 20,
                fontSize: 40, fontWeight: 900, color: `${PRIMARY}12`,
              }}>
                {String(i + 1).padStart(2, "0")}
              </div>
              <div style={{ width: 52, height: 52, borderRadius: 14, background: PRIMARY_LIGHT, display: "flex", alignItems: "center", justifyContent: "center", marginBottom: 20, color: PRIMARY }}>
                {step.icon}
              </div>
              <h3 style={{ fontSize: 18, fontWeight: 700, color: "#1A1A1A", marginBottom: 10 }}>{step.title}</h3>
              <p style={{ fontSize: 14, color: "#6B7A6E", lineHeight: 1.7 }}>{step.desc}</p>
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
    width: "100%", padding: "12px 14px", borderRadius: 10, fontSize: 14,
    border: "1.5px solid #D8E4DC", outline: "none", fontFamily: "inherit",
    boxSizing: "border-box", transition: "border-color 0.2s", background: "white",
  };
  const labelStyle: React.CSSProperties = { display: "block", fontSize: 13, fontWeight: 700, color: "#374140", marginBottom: 7 };

  return (
    <section id="apply" style={{ padding: "80px 24px", background: "white" }}>
      <div style={{ maxWidth: 600, margin: "0 auto" }}>
        <div style={{ textAlign: "center", marginBottom: 44 }}>
          <div style={{ fontSize: 13, fontWeight: 700, color: PRIMARY, letterSpacing: "0.08em", textTransform: "uppercase", marginBottom: 12 }}>
            입점 신청
          </div>
          <h2 style={{ fontSize: "clamp(24px, 4vw, 36px)", fontWeight: 800, color: "#0F1A12", letterSpacing: "-0.5px" }}>
            지금 바로 신청하세요
          </h2>
          <p style={{ fontSize: 15, color: "#6B7A6E", marginTop: 12 }}>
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
                padding: "14px", borderRadius: 12, fontSize: 16, fontWeight: 700,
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
            <p style={{ fontSize: 13, lineHeight: 1.8, maxWidth: 280 }}>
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
              <li style={{ fontSize: 13, color: "rgba(255,255,255,0.55)" }}>
                운영시간 평일 09:00 – 18:00<br />(주말·공휴일 휴무)
              </li>
              <li style={{ display: "flex", alignItems: "center", gap: 8, fontSize: 14, marginTop: 4 }}>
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
            <strong style={{ color: "rgba(255,255,255,0.5)", fontWeight: 700 }}>사업자등록번호</strong> 770-04-03725<br />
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
      const heroId = visitorType === "customer" ? "customer-hero" : "expert-hero";
      const el = document.getElementById(heroId);
      if (el) el.scrollIntoView({ behavior: "smooth" });
    }
  }, [visitorType]);

  return (
    <div style={{ fontFamily: "'Noto Sans KR', 'Inter', -apple-system, sans-serif" }}>
      <Header visitorType={visitorType} setVisitorType={setVisitorType} />

      <IntroSection onSelect={setVisitorType} />

      {visitorType === "customer" && (
        <>
          <CustomerHeroSection />
          <CustomerFeaturesSection />
          <HowItWorksSection />
          <AppDownloadSection />
        </>
      )}

      {visitorType === "expert" && (
        <>
          <ExpertHeroSection />
          <BusinessFeaturesSection />
          <BusinessOnboardingSection />
          <ApplicationSection />
        </>
      )}

      <Footer visitorType={visitorType} />
    </div>
  );
}
