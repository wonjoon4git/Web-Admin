import { useState } from "react";
import { useAuth } from "@/contexts/AuthContext";
import { Eye, EyeOff, Loader2 } from "lucide-react";
import logoIcon from "@assets/image_1774114291521.png";
import logoText from "@assets/Untitled-1_1774114262685.png";

const GREEN = "142 60% 44%";

export default function LoginPage() {
  const { login } = useAuth();
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [showPw, setShowPw] = useState(false);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    setLoading(true);
    const result = await login(username, password);
    setLoading(false);
    if (result.error) setError(result.error);
  };

  return (
    <div
      className="min-h-screen flex items-center justify-center p-4"
      style={{
        background: "linear-gradient(135deg, hsl(160 30% 6%) 0%, hsl(155 25% 10%) 50%, hsl(160 30% 7%) 100%)",
      }}
    >
      <div className="absolute inset-0 overflow-hidden pointer-events-none">
        <div className="absolute -top-40 -right-40 w-96 h-96 rounded-full opacity-15" style={{ background: `hsl(${GREEN})`, filter: "blur(90px)" }} />
        <div className="absolute -bottom-40 -left-40 w-96 h-96 rounded-full opacity-10" style={{ background: `hsl(${GREEN})`, filter: "blur(90px)" }} />
      </div>

      <div className="w-full max-w-[360px] relative">
        <div className="text-center mb-8">
          <div className="inline-flex items-center gap-3 mb-5">
            <img src={logoIcon} alt="수선집" style={{ height: 52, width: 52, objectFit: "contain" }} />
            <div style={{ display: "flex", flexDirection: "column", alignItems: "flex-start" }}>
              <img
                src={logoText}
                alt="수선집"
                style={{ height: 24, objectFit: "contain", objectPosition: "left", mixBlendMode: "screen" }}
              />
              <span style={{ fontSize: 11, color: `hsl(${GREEN})`, letterSpacing: "0.14em", fontWeight: 700, marginTop: 2 }}>
                ADMIN
              </span>
            </div>
          </div>
          <p className="text-sm mt-1" style={{ color: "rgba(255,255,255,0.4)" }}>관리자 계정으로 로그인하세요</p>
        </div>

        <div
          className="rounded-2xl p-7 shadow-2xl"
          style={{
            background: "rgba(255,255,255,0.05)",
            border: "1px solid rgba(255,255,255,0.08)",
            backdropFilter: "blur(20px)",
          }}
        >
          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label className="block text-[13px] font-medium mb-2" style={{ color: "rgba(255,255,255,0.7)" }}>아이디</label>
              <input
                type="text"
                autoComplete="username"
                autoFocus
                value={username}
                onChange={e => setUsername(e.target.value)}
                placeholder="관리자 아이디 입력"
                className="w-full px-4 py-3 text-sm rounded-xl outline-none transition-all placeholder:text-white/25 text-white"
                style={{
                  background: "rgba(255,255,255,0.07)",
                  border: "1px solid rgba(255,255,255,0.12)",
                }}
                onFocus={e => { e.target.style.border = `1px solid hsl(${GREEN} / 0.7)`; e.target.style.boxShadow = `0 0 0 3px hsl(${GREEN} / 0.15)`; }}
                onBlur={e => { e.target.style.border = "1px solid rgba(255,255,255,0.12)"; e.target.style.boxShadow = "none"; }}
                required
              />
            </div>

            <div>
              <label className="block text-[13px] font-medium mb-2" style={{ color: "rgba(255,255,255,0.7)" }}>비밀번호</label>
              <div className="relative">
                <input
                  type={showPw ? "text" : "password"}
                  autoComplete="current-password"
                  value={password}
                  onChange={e => setPassword(e.target.value)}
                  placeholder="비밀번호 입력"
                  className="w-full px-4 py-3 pr-11 text-sm rounded-xl outline-none transition-all placeholder:text-white/25 text-white"
                  style={{
                    background: "rgba(255,255,255,0.07)",
                    border: "1px solid rgba(255,255,255,0.12)",
                  }}
                  onFocus={e => { e.target.style.border = `1px solid hsl(${GREEN} / 0.7)`; e.target.style.boxShadow = `0 0 0 3px hsl(${GREEN} / 0.15)`; }}
                  onBlur={e => { e.target.style.border = "1px solid rgba(255,255,255,0.12)"; e.target.style.boxShadow = "none"; }}
                  required
                />
                <button
                  type="button"
                  onClick={() => setShowPw(v => !v)}
                  className="absolute right-3.5 top-1/2 -translate-y-1/2 transition-colors"
                  style={{ color: "rgba(255,255,255,0.35)" }}
                >
                  {showPw ? <EyeOff size={16} /> : <Eye size={16} />}
                </button>
              </div>
            </div>

            {error && (
              <div className="text-[13px] rounded-xl px-4 py-3" style={{ background: "rgba(239,68,68,0.12)", border: "1px solid rgba(239,68,68,0.25)", color: "rgb(252,165,165)" }}>
                {error}
              </div>
            )}

            <button
              type="submit"
              disabled={loading}
              className="w-full py-3 rounded-xl text-sm font-semibold text-white transition-all mt-2 disabled:opacity-60"
              style={{
                background: loading ? `hsl(${GREEN} / 0.8)` : `linear-gradient(135deg, hsl(${GREEN}) 0%, hsl(152 58% 38%) 100%)`,
                boxShadow: `0 4px 16px hsl(${GREEN} / 0.35)`,
              }}
            >
              {loading ? (
                <span className="flex items-center justify-center gap-2">
                  <Loader2 size={15} className="animate-spin" />
                  로그인 중...
                </span>
              ) : "로그인"}
            </button>
          </form>
        </div>

        <p className="text-center text-[11.5px] mt-6" style={{ color: "rgba(255,255,255,0.18)" }}>
          수선집 플랫폼 관리자 전용 · 무단 접근 금지
        </p>
      </div>
    </div>
  );
}
