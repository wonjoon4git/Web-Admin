import { useState } from "react";
import { Link } from "wouter";
import { useQuery } from "@tanstack/react-query";
import { Search } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";

const LOGIN_METHOD_CONFIG: Record<string, { label: string; cls: string }> = {
  카카오: { label: "카카오", cls: "bg-yellow-100 text-yellow-800 border-yellow-200" },
  네이버: { label: "네이버", cls: "bg-green-100 text-green-800 border-green-200" },
  애플: { label: "애플", cls: "bg-gray-100 text-gray-800 border-gray-200" },
  휴대폰: { label: "휴대폰", cls: "bg-blue-100 text-blue-800 border-blue-200" },
  이메일: { label: "이메일", cls: "bg-indigo-100 text-indigo-800 border-indigo-200" },
  아이디: { label: "아이디", cls: "bg-purple-100 text-purple-800 border-purple-200" },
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
      const res = await fetch(`/api/users?${params}`);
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
      <div className="mb-6">
        <h1 className="text-2xl font-bold">이용자 관리</h1>
        <p className="text-muted-foreground mt-1">가입 이용자 조회 및 관리</p>
      </div>

      {/* Search */}
      <form onSubmit={handleSearch} className="flex gap-2 mb-4 max-w-sm">
        <div className="relative flex-1">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" size={16} />
          <input
            type="search"
            placeholder="이름, 이메일, 전화번호 검색..."
            className="w-full pl-9 pr-4 py-2 text-sm border border-input rounded-md bg-background focus:outline-none focus:ring-2 focus:ring-ring"
            value={searchInput}
            onChange={e => setSearchInput(e.target.value)}
          />
        </div>
        <Button type="submit" variant="secondary" size="sm">검색</Button>
      </form>

      {/* Table */}
      <div className="bg-card border border-border rounded-lg overflow-x-auto">
        <table className="w-full min-w-[700px] text-sm">
          <thead className="bg-muted/50 border-b border-border">
            <tr>
              <th className="text-left px-4 py-3 font-medium text-muted-foreground">이름</th>
              <th className="text-left px-4 py-3 font-medium text-muted-foreground">이메일</th>
              <th className="text-left px-4 py-3 font-medium text-muted-foreground">전화번호</th>
              <th className="text-left px-4 py-3 font-medium text-muted-foreground">로그인 수단</th>
              <th className="text-left px-4 py-3 font-medium text-muted-foreground">비밀번호</th>
              <th className="text-left px-4 py-3 font-medium text-muted-foreground">가입일</th>
              <th className="text-right px-4 py-3 font-medium text-muted-foreground">액션</th>
            </tr>
          </thead>
          <tbody>
            {isLoading ? (
              Array.from({ length: 5 }).map((_, i) => (
                <tr key={i} className="border-b border-border">
                  {Array.from({ length: 7 }).map((_, j) => (
                    <td key={j} className="px-4 py-3"><div className="h-4 bg-muted rounded animate-pulse"></div></td>
                  ))}
                </tr>
              ))
            ) : data?.users?.length === 0 ? (
              <tr><td colSpan={7} className="text-center py-12 text-muted-foreground">이용자가 없습니다.</td></tr>
            ) : (
              data?.users?.map((user: any) => {
                const methodCfg = LOGIN_METHOD_CONFIG[user.loginMethod] ?? { label: user.loginMethod, cls: "bg-gray-100 text-gray-700 border-gray-200" };
                return (
                  <tr key={user.id} className="border-b border-border hover:bg-muted/30 transition-colors">
                    <td className="px-4 py-3 font-medium whitespace-nowrap">{user.name}</td>
                    <td className="px-4 py-3 text-muted-foreground whitespace-nowrap">{user.email || "-"}</td>
                    <td className="px-4 py-3 text-muted-foreground whitespace-nowrap">{user.phone || "-"}</td>
                    <td className="px-4 py-3">
                      <span className={`text-xs font-medium px-2 py-0.5 rounded-full border ${methodCfg.cls}`}>
                        {methodCfg.label}
                      </span>
                    </td>
                    <td className="px-4 py-3">
                      {user.hasPassword ? (
                        <span className="text-xs text-green-700 bg-green-50 border border-green-200 px-2 py-0.5 rounded-full">설정됨</span>
                      ) : (
                        <span className="text-xs text-muted-foreground bg-muted border border-border px-2 py-0.5 rounded-full">없음</span>
                      )}
                    </td>
                    <td className="px-4 py-3 text-muted-foreground whitespace-nowrap">{new Date(user.createdAt).toLocaleDateString("ko-KR")}</td>
                    <td className="px-4 py-3 text-right">
                      <Link href={`/users/${user.id}`}>
                        <Button variant="outline" size="sm">상세보기</Button>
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
        <div className="flex items-center justify-between mt-4 text-sm">
          <p className="text-muted-foreground">총 {data.total}명</p>
          <div className="flex gap-1">
            <Button variant="outline" size="sm" disabled={page === 1} onClick={() => setPage(p => p - 1)}>이전</Button>
            <span className="px-3 py-1 text-muted-foreground">{page} / {data.totalPages}</span>
            <Button variant="outline" size="sm" disabled={page === data.totalPages} onClick={() => setPage(p => p + 1)}>다음</Button>
          </div>
        </div>
      )}
    </div>
  );
}
