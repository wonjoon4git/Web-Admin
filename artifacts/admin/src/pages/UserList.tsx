import { useState } from "react";
import { Link } from "wouter";
import { useQuery } from "@tanstack/react-query";
import { Search, SlidersHorizontal, X } from "lucide-react";
import { Button } from "@/components/ui/button";

const LOGIN_METHOD_STYLES: Record<string, { label: string; bg: string; color: string }> = {
  카카오: { label: "카카오", bg: "hsl(45 96% 58% / 0.15)", color: "hsl(35 90% 35%)" },
  네이버: { label: "네이버", bg: "hsl(142 68% 45% / 0.12)", color: "hsl(142 60% 30%)" },
  애플:   { label: "애플",   bg: "hsl(0 0% 50% / 0.1)",    color: "hsl(0 0% 30%)" },
  휴대폰: { label: "휴대폰", bg: "hsl(213 94% 58% / 0.1)", color: "hsl(213 80% 38%)" },
  이메일: { label: "이메일", bg: "hsl(243 75% 62% / 0.1)", color: "hsl(243 60% 45%)" },
  email:  { label: "이메일", bg: "hsl(243 75% 62% / 0.1)", color: "hsl(243 60% 45%)" },
  아이디: { label: "아이디", bg: "hsl(263 70% 58% / 0.1)", color: "hsl(263 55% 42%)" },
};

const LOGIN_METHODS = ["카카오", "네이버", "애플", "휴대폰", "이메일", "아이디"] as const;

interface Filters { search: string; loginMethod: string; hasPassword: string; dateFrom: string; dateTo: string; }
const EMPTY: Filters = { search: "", loginMethod: "", hasPassword: "", dateFrom: "", dateTo: "" };
function activeCount(f: Filters) { return Object.values(f).filter(v => v !== "").length; }

function FilterChip({ label, onRemove }: { label: string; onRemove: () => void }) {
  return (
    <span className="inline-flex items-center gap-1 text-[12px] font-medium px-2.5 py-1 rounded-full" style={{ background: "hsl(var(--primary) / 0.1)", color: "hsl(var(--primary))" }}>
      {label}
      <button onClick={onRemove} className="hover:opacity-70 ml-0.5"><X size={11} /></button>
    </span>
  );
}

export default function UserList() {
  const [page, setPage] = useState(1);
  const [applied, setApplied] = useState<Filters>(EMPTY);
  const [draft, setDraft] = useState<Filters>(EMPTY);

  const { data, isLoading } = useQuery({
    queryKey: ["/api/users", { page, ...applied }],
    queryFn: async () => {
      const p = new URLSearchParams({ page: String(page), limit: "20" });
      if (applied.search)      p.set("search",      applied.search);
      if (applied.loginMethod) p.set("loginMethod", applied.loginMethod);
      if (applied.hasPassword) p.set("hasPassword", applied.hasPassword);
      if (applied.dateFrom)    p.set("dateFrom",    applied.dateFrom);
      if (applied.dateTo)      p.set("dateTo",      applied.dateTo);
      const res = await fetch(`/api/users?${p}`, { credentials: "include" });
      if (!res.ok) throw new Error("Failed to fetch");
      return res.json();
    },
  });

  const set = (k: keyof Filters, v: string) => setDraft(d => ({ ...d, [k]: v }));
  const applyFilters = () => { setApplied({ ...draft }); setPage(1); };
  const resetFilters = () => { setDraft(EMPTY); setApplied(EMPTY); setPage(1); };
  const removeOne = (k: keyof Filters) => {
    setApplied(a => ({ ...a, [k]: "" }));
    setDraft(d => ({ ...d, [k]: "" }));
    setPage(1);
  };
  const removeDate = () => {
    setApplied(a => ({ ...a, dateFrom: "", dateTo: "" }));
    setDraft(d => ({ ...d, dateFrom: "", dateTo: "" }));
    setPage(1);
  };

  const ac = activeCount(applied);

  return (
    <div>
      <div className="page-header">
        <h1>이용자 관리</h1>
        <p className="text-muted-foreground text-[13.5px] mt-1">가입 이용자 조회 및 관리</p>
      </div>

      {/* Filter panel */}
      <div className="bg-card rounded-2xl mb-5" style={{ border: "1px solid hsl(var(--border))" }}>
        <div className="flex items-center justify-between px-5 py-3.5" style={{ borderBottom: "1px solid hsl(var(--border))" }}>
          <div className="flex items-center gap-2 text-[13px] font-semibold">
            <SlidersHorizontal size={14} className="text-muted-foreground" />
            필터
            {ac > 0 && <span className="text-[11px] font-bold px-1.5 py-0.5 rounded-full text-white" style={{ background: "hsl(var(--primary))" }}>{ac}</span>}
          </div>
          {ac > 0 && (
            <button onClick={resetFilters} className="text-[12px] text-muted-foreground hover:text-foreground flex items-center gap-1 transition-colors">
              <X size={12} />전체 초기화
            </button>
          )}
        </div>

        <div className="p-5 grid grid-cols-2 md:grid-cols-3 xl:grid-cols-5 gap-3">
          {/* 이름/이메일/전화번호 */}
          <div className="xl:col-span-2">
            <label className="filter-label">이름 · 이메일 · 전화번호</label>
            <div className="relative">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" size={14} />
              <input type="search" placeholder="검색..." className="filter-input w-full text-[13px]"
                value={draft.search} onChange={e => set("search", e.target.value)}
                onKeyDown={e => e.key === "Enter" && applyFilters()} />
            </div>
          </div>

          {/* 로그인 수단 */}
          <div>
            <label className="filter-label">로그인 수단</label>
            <select className="filter-select w-full text-[13px]" value={draft.loginMethod} onChange={e => set("loginMethod", e.target.value)}>
              <option value="">전체</option>
              {LOGIN_METHODS.map(m => <option key={m} value={m}>{m}</option>)}
            </select>
          </div>

          {/* 비밀번호 */}
          <div>
            <label className="filter-label">비밀번호</label>
            <select className="filter-select w-full text-[13px]" value={draft.hasPassword} onChange={e => set("hasPassword", e.target.value)}>
              <option value="">전체</option>
              <option value="true">설정됨</option>
              <option value="false">없음</option>
            </select>
          </div>

          {/* 가입일 */}
          <div>
            <label className="filter-label">가입일</label>
            <div className="flex gap-1.5 items-center">
              <input type="date" className="filter-input flex-1 text-[12px] px-2" value={draft.dateFrom} onChange={e => set("dateFrom", e.target.value)} />
              <span className="text-muted-foreground/50 text-xs flex-shrink-0">~</span>
              <input type="date" className="filter-input flex-1 text-[12px] px-2" value={draft.dateTo} onChange={e => set("dateTo", e.target.value)} />
            </div>
          </div>
        </div>

        <div className="px-5 pb-4 flex justify-end">
          <Button size="sm" className="rounded-xl px-5 gap-2" onClick={applyFilters}>
            <Search size={13} />필터 적용
          </Button>
        </div>
      </div>

      {/* Active chips */}
      {ac > 0 && (
        <div className="flex flex-wrap gap-1.5 mb-4">
          {applied.search      && <FilterChip label={`검색: "${applied.search}"`}        onRemove={() => removeOne("search")} />}
          {applied.loginMethod && <FilterChip label={`로그인: ${applied.loginMethod}`}   onRemove={() => removeOne("loginMethod")} />}
          {applied.hasPassword && <FilterChip label={applied.hasPassword === "true" ? "비밀번호: 설정됨" : "비밀번호: 없음"} onRemove={() => removeOne("hasPassword")} />}
          {(applied.dateFrom || applied.dateTo) && <FilterChip label={`가입일: ${applied.dateFrom || "~"} ~ ${applied.dateTo || "~"}`} onRemove={removeDate} />}
        </div>
      )}

      <div className="admin-table-wrap overflow-x-auto">
        <table style={{ minWidth: "700px" }}>
          <thead>
            <tr>
              <th>이름</th>
              <th>이메일</th>
              <th>전화번호</th>
              <th>로그인 수단</th>
              <th>비밀번호</th>
              <th>가입일</th>
              <th>액션</th>
            </tr>
          </thead>
          <tbody>
            {isLoading ? (
              Array.from({ length: 5 }).map((_, i) => (
                <tr key={i}>{Array.from({ length: 7 }).map((_, j) => <td key={j}><div className="h-4 bg-muted rounded animate-pulse" /></td>)}</tr>
              ))
            ) : data?.users?.length === 0 ? (
              <tr><td colSpan={7} className="text-center py-12 text-muted-foreground">조건에 맞는 이용자가 없습니다.</td></tr>
            ) : (
              data?.users?.map((user: any) => {
                const m = LOGIN_METHOD_STYLES[user.loginMethod] ?? { label: user.loginMethod, bg: "hsl(220 14% 90%)", color: "hsl(220 14% 40%)" };
                return (
                  <tr key={user.id}>
                    <td className="font-medium whitespace-nowrap">{user.name}</td>
                    <td className="text-muted-foreground whitespace-nowrap">{user.email || "-"}</td>
                    <td className="text-muted-foreground whitespace-nowrap">{user.phone || "-"}</td>
                    <td>
                      <span className="text-[12px] font-semibold px-2.5 py-1 rounded-full whitespace-nowrap" style={{ background: m.bg, color: m.color }}>
                        {m.label}
                      </span>
                    </td>
                    <td>
                      {user.hasPassword
                        ? <span className="text-[12px] font-semibold px-2.5 py-1 rounded-full" style={{ background: "hsl(148 60% 40% / 0.12)", color: "hsl(148 60% 30%)" }}>설정됨</span>
                        : <span className="text-[12px] font-semibold px-2.5 py-1 rounded-full" style={{ background: "hsl(220 14% 90%)", color: "hsl(220 14% 50%)" }}>없음</span>
                      }
                    </td>
                    <td className="text-muted-foreground whitespace-nowrap">{new Date(user.createdAt).toLocaleDateString("ko-KR")}</td>
                    <td>
                      <Link href={`/users/${user.id}`}>
                        <Button variant="outline" size="sm" className="rounded-xl">상세보기</Button>
                      </Link>
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>

      {data && data.totalPages > 1 && (
        <div className="pagination-bar">
          <p className="text-muted-foreground">총 {data.total}명</p>
          <div className="flex gap-1">
            <Button variant="outline" size="sm" className="rounded-xl" disabled={page === 1} onClick={() => setPage(p => p - 1)}>이전</Button>
            <span className="px-3 py-1 text-muted-foreground">{page} / {data.totalPages}</span>
            <Button variant="outline" size="sm" className="rounded-xl" disabled={page === data.totalPages} onClick={() => setPage(p => p + 1)}>다음</Button>
          </div>
        </div>
      )}
    </div>
  );
}
