import { useState } from "react";
import { useRoute, Link } from "wouter";
import { useQuery } from "@tanstack/react-query";
import { ArrowLeft, Star, Calendar, ExternalLink, Store, User, Wrench, Tag } from "lucide-react";
import { Button } from "@/components/ui/button";

const LOGIN_METHOD_CONFIG: Record<string, { label: string; cls: string }> = {
  카카오: { label: "카카오", cls: "bg-yellow-100 text-yellow-800 border-yellow-200" },
  네이버: { label: "네이버", cls: "bg-green-100 text-green-800 border-green-200" },
  애플: { label: "애플", cls: "bg-gray-100 text-gray-800 border-gray-200" },
  휴대폰: { label: "휴대폰", cls: "bg-blue-100 text-blue-800 border-blue-200" },
  이메일: { label: "이메일", cls: "bg-indigo-100 text-indigo-800 border-indigo-200" },
  email:  { label: "이메일", cls: "bg-indigo-100 text-indigo-800 border-indigo-200" },
  아이디: { label: "아이디", cls: "bg-purple-100 text-purple-800 border-purple-200" },
};

function normalizeLoginMethod(method: string): string {
  if (method === "email") return "이메일";
  return method;
}

function isGmail(email?: string | null): boolean {
  return !!email && email.toLowerCase().endsWith("@gmail.com");
}

const RESERVATION_STATUS: Record<string, { label: string; cls: string }> = {
  PENDING: { label: "대기중", cls: "bg-amber-100 text-amber-700" },
  CONFIRMED: { label: "확정", cls: "bg-blue-100 text-blue-700" },
  COMPLETED: { label: "완료", cls: "bg-green-100 text-green-700" },
  CANCELLED: { label: "취소", cls: "bg-red-100 text-red-700" },
};

type Tab = "reservations" | "reviews" | "favorites";

export default function UserDetail() {
  const [, params] = useRoute("/users/:id");
  const userId = Number(params?.id);
  const [tab, setTab] = useState<Tab>("reservations");

  const { data: user, isLoading } = useQuery({
    queryKey: ["/api/users", userId],
    queryFn: async () => {
      const res = await fetch(`/api/users/${userId}`);
      if (!res.ok) throw new Error("User not found");
      return res.json();
    },
    enabled: !!userId,
  });

  const { data: reservations = [] } = useQuery({
    queryKey: ["/api/users", userId, "reservations"],
    queryFn: async () => {
      const res = await fetch(`/api/users/${userId}/reservations`);
      if (!res.ok) return [];
      return res.json();
    },
    enabled: !!userId && tab === "reservations",
  });

  const { data: reviews = [] } = useQuery({
    queryKey: ["/api/users", userId, "reviews"],
    queryFn: async () => {
      const res = await fetch(`/api/users/${userId}/reviews`);
      if (!res.ok) return [];
      return res.json();
    },
    enabled: !!userId && tab === "reviews",
  });

  const { data: favorites = [] } = useQuery({
    queryKey: ["/api/users", userId, "favorites"],
    queryFn: async () => {
      const res = await fetch(`/api/users/${userId}/favorites`);
      if (!res.ok) return [];
      return res.json();
    },
    enabled: !!userId && tab === "favorites",
  });

  if (isLoading) {
    return (
      <div className="space-y-4">
        <div className="h-8 bg-muted rounded w-48 animate-pulse"></div>
        <div className="h-48 bg-muted rounded animate-pulse"></div>
      </div>
    );
  }

  if (!user) {
    return <div className="text-center py-20 text-muted-foreground">이용자를 찾을 수 없습니다.</div>;
  }

  const normalizedMethod = normalizeLoginMethod(user.loginMethod);
  const methodCfg = LOGIN_METHOD_CONFIG[user.loginMethod] ?? { label: user.loginMethod, cls: "bg-gray-100 text-gray-700 border-gray-200" };
  const ALL_METHODS = ["카카오", "네이버", "애플", "휴대폰", "이메일", "아이디"];

  return (
    <div>
      {/* Header */}
      <div className="flex items-center gap-3 mb-6">
        <Link href="/users">
          <Button variant="ghost" size="sm">
            <ArrowLeft size={16} className="mr-1" /> 뒤로
          </Button>
        </Link>
        <div>
          <h1 className="text-2xl font-bold">{user.name}</h1>
          <p className="text-muted-foreground text-sm">가입일 {new Date(user.createdAt).toLocaleDateString("ko-KR")}</p>
        </div>
      </div>

      {/* Info cards */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 mb-6">
        {/* Login info */}
        <div className="bg-card border border-border rounded-lg p-5">
          <h2 className="text-sm font-semibold text-muted-foreground uppercase tracking-wide mb-4">로그인 정보</h2>
          <div className="space-y-3">
            <div className="flex justify-between items-center">
              <span className="text-sm text-muted-foreground">이름</span>
              <span className="text-sm font-medium">{user.name}</span>
            </div>
            <div className="flex justify-between items-center">
              <span className="text-sm text-muted-foreground">이메일</span>
              <div className="flex items-center gap-2">
                <span className="text-sm font-medium">{user.email || "-"}</span>
                {isGmail(user.email) && (
                  <span className="inline-flex items-center gap-1 text-[11px] font-semibold px-2 py-0.5 rounded-full bg-red-50 text-red-600 border border-red-200">
                    <svg viewBox="0 0 24 24" width="12" height="12" fill="currentColor"><path d="M24 5.457v13.909c0 .904-.732 1.636-1.636 1.636h-3.819V11.73L12 16.64l-6.545-4.91v9.273H1.636A1.636 1.636 0 0 1 0 19.366V5.457c0-2.023 2.309-3.178 3.927-1.964L5.455 4.64 12 9.548l6.545-4.91 1.528-1.145C21.69 2.28 24 3.434 24 5.457z"/></svg>
                    Gmail
                  </span>
                )}
              </div>
            </div>
            <div className="flex justify-between items-center">
              <span className="text-sm text-muted-foreground">전화번호</span>
              <span className="text-sm font-medium">{user.phone || "-"}</span>
            </div>
            <div className="flex justify-between items-center">
              <span className="text-sm text-muted-foreground">비밀번호</span>
              {user.hasPassword ? (
                <span className="text-xs text-green-700 bg-green-50 border border-green-200 px-2 py-0.5 rounded-full">설정됨</span>
              ) : (
                <span className="text-xs text-muted-foreground bg-muted border border-border px-2 py-0.5 rounded-full">없음</span>
              )}
            </div>
          </div>
          <div className="mt-4 pt-4 border-t border-border">
            <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wide mb-3">마케팅 수신 동의</p>
            <div className="flex gap-2">
              {user.agreedMarketingSms ? (
                <span className="text-xs font-medium px-2.5 py-1 rounded-full bg-green-50 text-green-700 border border-green-200">SMS 동의</span>
              ) : (
                <span className="text-xs font-medium px-2.5 py-1 rounded-full bg-muted text-muted-foreground border border-border">SMS 미동의</span>
              )}
              {user.agreedMarketingEmail ? (
                <span className="text-xs font-medium px-2.5 py-1 rounded-full bg-green-50 text-green-700 border border-green-200">이메일 동의</span>
              ) : (
                <span className="text-xs font-medium px-2.5 py-1 rounded-full bg-muted text-muted-foreground border border-border">이메일 미동의</span>
              )}
            </div>
          </div>
        </div>

        {/* Login methods */}
        <div className="bg-card border border-border rounded-lg p-5">
          <h2 className="text-sm font-semibold text-muted-foreground uppercase tracking-wide mb-4">로그인 수단</h2>
          <div className="grid grid-cols-3 gap-2">
            {ALL_METHODS.map(method => {
              const isActive = normalizedMethod === method;
              const cfg = LOGIN_METHOD_CONFIG[method];
              return (
                <div
                  key={method}
                  className={`flex items-center justify-center py-2 px-3 rounded-lg border text-sm font-medium transition-colors ${
                    isActive
                      ? `${cfg.cls} border-current`
                      : "bg-muted/30 text-muted-foreground border-border"
                  }`}
                >
                  {isActive && <span className="mr-1.5">✓</span>}
                  {method}
                </div>
              );
            })}
          </div>
          <p className="text-xs text-muted-foreground mt-3">현재 로그인 수단: <span className={`font-medium px-1.5 py-0.5 rounded ${methodCfg.cls}`}>{methodCfg.label}</span></p>
        </div>
      </div>

      {/* Tabs */}
      <div className="flex gap-1 border-b border-border mb-4">
        {([
          { value: "reservations", label: "예약 내역", count: (reservations as any[]).length },
          { value: "reviews", label: "리뷰 내역", count: (reviews as any[]).length },
          { value: "favorites", label: "찜 목록", count: (favorites as any[]).length },
        ] as { value: Tab; label: string; count: number }[]).map(t => (
          <button
            key={t.value}
            className={`px-4 py-2 text-sm font-medium border-b-2 -mb-px transition-colors flex items-center gap-1.5 ${tab === t.value ? "border-primary text-primary" : "border-transparent text-muted-foreground hover:text-foreground"}`}
            onClick={() => setTab(t.value)}
          >
            {t.label}
            {t.count > 0 && <span className="text-xs bg-muted px-1.5 py-0.5 rounded-full">{t.count}</span>}
          </button>
        ))}
      </div>

      {/* Reservations */}
      {tab === "reservations" && (
        <div className="space-y-2">
          {(reservations as any[]).length === 0 ? (
            <div className="text-center py-12 text-muted-foreground bg-card border border-border rounded-lg">예약 내역이 없습니다.</div>
          ) : (
            (reservations as any[]).map((r: any) => {
              const st = RESERVATION_STATUS[r.status] ?? { label: r.status, cls: "bg-gray-100 text-gray-700" };
              return (
                <div key={r.id} className="bg-card border border-border rounded-lg p-4 flex items-center justify-between">
                  <div className="flex items-center gap-3">
                    <div className="w-9 h-9 bg-blue-50 rounded-lg flex items-center justify-center flex-shrink-0">
                      <Calendar size={16} className="text-blue-600" />
                    </div>
                    <div>
                      <p className="text-sm font-medium">{r.serviceTitle}</p>
                      <p className="text-xs text-muted-foreground mt-0.5 flex items-center gap-2 flex-wrap">
                        {r.shopId
                          ? <Link href={`/shops/${r.shopId}/edit`} className="inline-flex items-center gap-0.5 text-primary hover:underline">📍 {r.shopName}<ExternalLink size={10} /></Link>
                          : r.shopName && <span>📍 {r.shopName}</span>}
                        {r.expertId
                          ? <Link href={`/experts/${r.expertId}`} className="inline-flex items-center gap-0.5 text-primary hover:underline">👤 {r.expertName}<ExternalLink size={10} /></Link>
                          : r.expertName && <span>👤 {r.expertName}</span>}
                      </p>
                      {r.scheduledAt && (
                        <p className="text-xs text-muted-foreground">{new Date(r.scheduledAt).toLocaleString("ko-KR")}</p>
                      )}
                    </div>
                  </div>
                  <span className={`text-xs font-medium px-2 py-1 rounded-full ${st.cls}`}>{st.label}</span>
                </div>
              );
            })
          )}
        </div>
      )}

      {/* Reviews */}
      {tab === "reviews" && (
        <div className="space-y-2">
          {(reviews as any[]).length === 0 ? (
            <div className="text-center py-12 text-muted-foreground bg-card border border-border rounded-lg">리뷰 내역이 없습니다.</div>
          ) : (
            (reviews as any[]).map((r: any) => (
              <div key={r.id} className="bg-card border border-border rounded-lg p-4">
                <div className="flex items-center justify-between mb-2">
                  <div className="flex items-center gap-1">
                    {Array.from({ length: 5 }).map((_, i) => (
                      <Star
                        key={i}
                        size={14}
                        className={i < r.rating ? "fill-amber-400 text-amber-400" : "text-muted-foreground/30"}
                      />
                    ))}
                    <span className="text-sm font-medium ml-1">{r.rating}점</span>
                  </div>
                  <span className="text-xs text-muted-foreground">{new Date(r.createdAt).toLocaleDateString("ko-KR")}</span>
                </div>
                <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-muted-foreground mb-2">
                  {r.category && (
                    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-primary/10 text-primary font-medium">
                      <Tag size={10} />
                      {r.category}
                    </span>
                  )}
                  {r.serviceTitle && (
                    <span className="inline-flex items-center gap-1">
                      <Wrench size={12} />
                      <span>{r.serviceTitle}</span>
                    </span>
                  )}
                  {r.shopName && (
                    <Link href={`/shops/${r.shopId}`} className="inline-flex items-center gap-1 hover:text-foreground transition-colors">
                      <Store size={12} />
                      <span>{r.shopName}</span>
                    </Link>
                  )}
                  {r.expertName && (
                    <Link href={`/experts/${r.expertId}`} className="inline-flex items-center gap-1 hover:text-foreground transition-colors">
                      <User size={12} />
                      <span>{r.expertName}</span>
                    </Link>
                  )}
                </div>
                {r.content && <p className="text-sm text-foreground">{r.content}</p>}
                {r.photos && r.photos.length > 0 && (
                  <div className="flex gap-2 mt-2 overflow-x-auto">
                    {r.photos.map((objectPath: string, idx: number) => (
                      <img
                        key={idx}
                        src={`/api/app/storage${objectPath}`}
                        alt={`리뷰 사진 ${idx + 1}`}
                        className="w-20 h-20 rounded-md object-cover border border-border flex-shrink-0"
                        onError={(e) => { (e.target as HTMLImageElement).style.display = 'none'; }}
                      />
                    ))}
                  </div>
                )}
              </div>
            ))
          )}
        </div>
      )}
      {/* Favorites */}
      {tab === "favorites" && (
        <div className="space-y-2">
          {(favorites as any[]).length === 0 ? (
            <div className="text-center py-12 text-muted-foreground bg-card border border-border rounded-lg">찜한 항목이 없습니다.</div>
          ) : (
            (favorites as any[]).map((f: any) => (
              <div key={f.id} className="bg-card border border-border rounded-lg p-4 flex items-center justify-between">
                <div className="flex items-center gap-3">
                  <div className="w-9 h-9 bg-rose-50 rounded-lg flex items-center justify-center flex-shrink-0 text-rose-500 text-base">♥</div>
                  <div>
                    {f.expertId ? (
                      <div>
                        <Link href={`/experts/${f.expertId}`} className="text-sm font-medium text-primary hover:underline inline-flex items-center gap-1">
                          {f.expertName ?? `전문가 #${f.expertId}`} <ExternalLink size={11} />
                        </Link>
                        <p className="text-xs text-muted-foreground mt-0.5">전문가</p>
                      </div>
                    ) : f.shopId ? (
                      <div>
                        <Link href={`/shops/${f.shopId}`} className="text-sm font-medium text-primary hover:underline inline-flex items-center gap-1">
                          {f.shopName ?? `수선집 #${f.shopId}`} <ExternalLink size={11} />
                        </Link>
                        <p className="text-xs text-muted-foreground mt-0.5">수선집</p>
                      </div>
                    ) : null}
                  </div>
                </div>
                <span className="text-xs text-muted-foreground">{new Date(f.createdAt).toLocaleDateString("ko-KR")}</span>
              </div>
            ))
          )}
        </div>
      )}
    </div>
  );
}
