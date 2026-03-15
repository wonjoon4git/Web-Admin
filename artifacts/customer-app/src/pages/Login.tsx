import { useState } from "react";
import { useLocation, Link } from "wouter";
import { useAuth } from "@/lib/auth";
import { Phone, ChevronRight } from "lucide-react";
import { showToast } from "@/lib/toast";

export default function Login() {
  const { login } = useAuth();
  const [, setLocation] = useLocation();
  const [showEmailLogin, setShowEmailLogin] = useState(false);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    setLoading(true);
    try {
      await login(email, password);
      setLocation("/");
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "로그인에 실패했습니다.");
    } finally {
      setLoading(false);
    }
  };

  const handleSocialLogin = (provider: string) => {
    showToast(`${provider} 로그인은 준비 중입니다.`);
  };

  if (showEmailLogin) {
    return (
      <div className="flex flex-col items-center justify-center min-h-screen px-6 bg-white">
        <div className="w-full max-w-sm">
          <div className="text-center mb-10">
            <p className="text-[#00C471] text-sm font-medium mb-2">고쳐쓰는 생활의 기준</p>
            <div className="flex items-center justify-center gap-2">
              <div className="w-8 h-8 bg-[#00C471] rounded-lg flex items-center justify-center">
                <span className="text-white text-lg">✂</span>
              </div>
              <h1 className="text-3xl font-bold text-gray-900">수선집</h1>
            </div>
          </div>

          <form onSubmit={handleSubmit} className="space-y-4">
            <input
              type="email"
              placeholder="이메일"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              required
              autoComplete="email"
              className="w-full border border-gray-200 rounded-xl px-4 py-3 text-sm focus:outline-none focus:ring-2 focus:ring-[#00C471]"
            />
            <input
              type="password"
              placeholder="비밀번호"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              required
              autoComplete="current-password"
              className="w-full border border-gray-200 rounded-xl px-4 py-3 text-sm focus:outline-none focus:ring-2 focus:ring-[#00C471]"
            />
            {error && <p className="text-sm text-red-500">{error}</p>}
            <button
              type="submit"
              disabled={loading}
              className="w-full bg-[#00C471] text-white font-semibold py-3 rounded-xl disabled:opacity-50"
            >
              {loading ? "로그인 중..." : "로그인"}
            </button>
          </form>

          <p className="mt-6 text-center text-sm text-gray-500">
            계정이 없으신가요?{" "}
            <Link href="/register" className="text-[#00C471] font-medium">
              회원가입
            </Link>
          </p>
          <button
            onClick={() => setShowEmailLogin(false)}
            className="mt-4 w-full text-center text-sm text-gray-400"
          >
            다른 방법으로 로그인
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="flex flex-col items-center justify-center min-h-screen px-6 bg-white">
      <div className="w-full max-w-sm">
        <div className="text-center mb-12">
          <p className="text-[#00C471] text-sm font-medium mb-3">고쳐쓰는 생활의 기준</p>
          <div className="flex items-center justify-center gap-2">
            <div className="w-10 h-10 bg-[#00C471] rounded-lg flex items-center justify-center">
              <span className="text-white text-xl">✂</span>
            </div>
            <h1 className="text-4xl font-bold text-gray-900">수선집</h1>
          </div>
        </div>

        <div className="space-y-3">
          <button
            onClick={() => handleSocialLogin("카카오")}
            className="w-full flex items-center justify-center gap-2 py-3.5 rounded-xl font-semibold text-sm"
            style={{ backgroundColor: "#FEE500", color: "#191919" }}
          >
            <span className="text-lg">💬</span>
            카카오로 로그인
          </button>

          <button
            onClick={() => handleSocialLogin("네이버")}
            className="w-full flex items-center justify-center gap-2 py-3.5 rounded-xl font-semibold text-sm text-white"
            style={{ backgroundColor: "#03C75A" }}
          >
            <span className="font-bold text-base">N</span>
            네이버로 로그인
          </button>

          <button
            onClick={() => handleSocialLogin("Apple")}
            className="w-full flex items-center justify-center gap-2 py-3.5 rounded-xl font-semibold text-sm border border-gray-300 text-gray-900"
          >
            <span className="text-lg"></span>
            Apple로 계속하기
          </button>

          <button
            onClick={() => handleSocialLogin("휴대폰")}
            className="w-full flex items-center justify-center gap-2 py-3.5 rounded-xl font-semibold text-sm border border-gray-300 text-gray-600"
          >
            <Phone size={16} />
            휴대폰번호로 로그인
          </button>
        </div>

        <button
          onClick={() => setShowEmailLogin(true)}
          className="mt-6 w-full flex items-center justify-center text-sm text-gray-500"
        >
          이메일 또는 아이디로 로그인 <ChevronRight size={14} className="ml-0.5" />
        </button>
      </div>
    </div>
  );
}
