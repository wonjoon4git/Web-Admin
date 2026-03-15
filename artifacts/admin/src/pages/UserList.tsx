import { useState } from "react";
import { Link } from "wouter";
import { useQuery } from "@tanstack/react-query";
import { Search } from "lucide-react";
import { Button } from "@/components/ui/button";

const LOGIN_METHOD_STYLES: Record<string, { label: string; bg: string; color: string }> = {
  카카오: { label: "카카오", bg: "hsl(45 96% 58% / 0.15)", color: "hsl(35 90% 35%)" },
  네이버: { label: "네이버", bg: "hsl(142 68% 45% / 0.12)", color: "hsl(142 60% 30%)" },
  애플:   { label: "애플",   bg: "hsl(0 0% 50% / 0.1)",    color: "hsl(0 0% 30%)" },
  휴대폰: { label: "휴대폰", bg: "hsl(213 94% 58% / 0.1)", color: "hsl(213 80% 38%)" },
  이메일: { label: "이메일", bg: "hsl(243 75% 62% / 0.1)", color: "hsl(243 60% 45%)" },
  아이디: { label: "아이디", bg: "hsl(263 70% 58% / 0.1)", color: "hsl(263 55% 42%)" },
};

export default function UserList() {
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState("");
  const [searchInput, setSearchInput] = useState("");

  const { data, isLoading } = useQuery({
    queryKey: ["/api/users", { page, search }],
    queryFn: async () => {
      const params = new URLSearchParams({ page: String(page), limit: "20" });
      if (search) params.set("search", search);
      const res = await fetch(`/api/users?${params}`, { credentials: "include" });
      if (!res.ok) throw new Error("Failed to fetch users");
      return res.json();
    },
  });

  const handleSearch = (e: React.FormEvent) => {
    e.preventDefault();
    setSearch(searchInput);
    setPage(1);
  };

  return (
    <div>
      <div className="page-header">
        <h1>이용자 관리</h1>
        <p className="text-muted-foreground text-[13.5px] mt-1">가입 이용자 조회 및 관리</p>
      </div>

      <form onSubmit={handleSearch} className="flex gap-2 mb-4 max-w-sm">
        <div className="relative flex-1">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" size={15} />
          <input
            type="search"
            placeholder="이름, 이메일, 전화번호 검색..."
            className="filter-input"
            value={searchInput}
            onChange={e => setSearchInput(e.target.value)}
          />
        </div>
        <Button type="submit" variant="secondary" size="sm" className="rounded-xl">검색</Button>
      </form>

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
                <tr key={i}>
                  {Array.from({ length: 7 }).map((_, j) => (
                    <td key={j}><div className="h-4 bg-muted rounded animate-pulse" /></td>
                  ))}
                </tr>
              ))
            ) : data?.users?.length === 0 ? (
              <tr><td colSpan={7} className="text-center py-12 text-muted-foreground">이용자가 없습니다.</td></tr>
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
                      {user.hasPassword ? (
                        <span className="text-[12px] font-semibold px-2.5 py-1 rounded-full" style={{ background: "hsl(148 60% 40% / 0.12)", color: "hsl(148 60% 30%)" }}>설정됨</span>
                      ) : (
                        <span className="text-[12px] font-semibold px-2.5 py-1 rounded-full" style={{ background: "hsl(220 14% 90%)", color: "hsl(220 14% 50%)" }}>없음</span>
                      )}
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
