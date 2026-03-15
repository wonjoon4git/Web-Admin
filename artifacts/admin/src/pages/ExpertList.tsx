import { useState } from "react";
import { Link } from "wouter";
import { useListExperts, useListShops } from "@workspace/api-client-react";
import { useQueryClient } from "@tanstack/react-query";
import { Search } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { useToast } from "@/hooks/use-toast";

type Status = "" | "PENDING" | "APPROVED" | "REJECTED";

const statusLabels: Record<string, { label: string; cls: string }> = {
  PENDING: { label: "대기중", cls: "bg-amber-100 text-amber-700 border-amber-200" },
  APPROVED: { label: "승인", cls: "bg-green-100 text-green-700 border-green-200" },
  REJECTED: { label: "거절", cls: "bg-red-100 text-red-700 border-red-200" },
};

export default function ExpertList() {
  const [page, setPage] = useState(1);
  const [status, setStatus] = useState<Status>("");
  const [search, setSearch] = useState("");
  const [searchInput, setSearchInput] = useState("");
  const [assigningId, setAssigningId] = useState<number | null>(null);
  const qc = useQueryClient();
  const { toast } = useToast();

  const { data, isLoading } = useListExperts({
    page, limit: 20,
    status: status || undefined,
    search: search || undefined,
  });

  const { data: shopsData } = useListShops({ page: 1, limit: 200 });
  const shops = shopsData?.shops ?? [];
  const shopMap: Record<number, string> = {};
  for (const s of shops) shopMap[s.id] = s.name;

  const handleSearch = (e: React.FormEvent) => {
    e.preventDefault();
    setSearch(searchInput);
    setPage(1);
  };

  const handleShopChange = async (expertId: number, shopId: string) => {
    setAssigningId(expertId);
    try {
      const res = await fetch(`/api/experts/${expertId}/shop`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ shopId: shopId === "" ? null : Number(shopId) }),
      });
      if (!res.ok) throw new Error("소속 변경 실패");
      await qc.invalidateQueries({ queryKey: ["/api/experts"] });
      toast({ title: "소속이 변경되었습니다." });
    } catch {
      toast({ title: "소속 변경에 실패했습니다.", variant: "destructive" });
    } finally {
      setAssigningId(null);
    }
  };

  const tabs: { value: Status; label: string }[] = [
    { value: "", label: "전체" },
    { value: "PENDING", label: "승인대기" },
    { value: "APPROVED", label: "승인" },
    { value: "REJECTED", label: "거절" },
  ];

  return (
    <div>
      <div className="mb-6">
        <h1 className="text-2xl font-bold">전문가 관리</h1>
        <p className="text-muted-foreground mt-1">전문가 가입 승인 및 검수</p>
      </div>

      {/* Tabs */}
      <div className="flex gap-1 border-b border-border mb-4">
        {tabs.map(t => (
          <button
            key={t.value}
            className={`px-4 py-2 text-sm font-medium border-b-2 -mb-px transition-colors ${status === t.value ? "border-primary text-primary" : "border-transparent text-muted-foreground hover:text-foreground"}`}
            onClick={() => { setStatus(t.value); setPage(1); }}
          >
            {t.label}
          </button>
        ))}
      </div>

      {/* Search */}
      <form onSubmit={handleSearch} className="flex gap-2 mb-4 max-w-sm">
        <div className="relative flex-1">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" size={16} />
          <input
            type="search"
            placeholder="이름, 이메일 검색..."
            className="w-full pl-9 pr-4 py-2 text-sm border border-input rounded-md bg-background focus:outline-none focus:ring-2 focus:ring-ring"
            value={searchInput}
            onChange={e => setSearchInput(e.target.value)}
          />
        </div>
        <Button type="submit" variant="secondary" size="sm">검색</Button>
      </form>

      {/* Table */}
      <div className="bg-card border border-border rounded-lg overflow-hidden">
        <table className="w-full text-sm">
          <thead className="bg-muted/50 border-b border-border">
            <tr>
              <th className="text-left px-4 py-3 font-medium text-muted-foreground">이름</th>
              <th className="text-left px-4 py-3 font-medium text-muted-foreground">이메일</th>
              <th className="text-left px-4 py-3 font-medium text-muted-foreground">전화번호</th>
              <th className="text-left px-4 py-3 font-medium text-muted-foreground">전문분야</th>
              <th className="text-left px-4 py-3 font-medium text-muted-foreground">소속</th>
              <th className="text-left px-4 py-3 font-medium text-muted-foreground">상태</th>
              <th className="text-left px-4 py-3 font-medium text-muted-foreground">등록일</th>
              <th className="text-right px-4 py-3 font-medium text-muted-foreground">액션</th>
            </tr>
          </thead>
          <tbody>
            {isLoading ? (
              Array.from({ length: 5 }).map((_, i) => (
                <tr key={i} className="border-b border-border">
                  {Array.from({ length: 8 }).map((_, j) => (
                    <td key={j} className="px-4 py-3"><div className="h-4 bg-muted rounded animate-pulse"></div></td>
                  ))}
                </tr>
              ))
            ) : data?.experts.length === 0 ? (
              <tr><td colSpan={8} className="text-center py-12 text-muted-foreground">전문가가 없습니다.</td></tr>
            ) : (
              data?.experts.map(expert => {
                const st = statusLabels[expert.approvalStatus];
                const currentShopId = (expert as any).shopId ?? "";
                const isAssigning = assigningId === expert.id;
                return (
                  <tr key={expert.id} className="border-b border-border hover:bg-muted/30 transition-colors">
                    <td className="px-4 py-3 font-medium">{expert.name}</td>
                    <td className="px-4 py-3 text-muted-foreground">{expert.email}</td>
                    <td className="px-4 py-3 text-muted-foreground">{expert.phone || "-"}</td>
                    <td className="px-4 py-3">
                      <div className="flex flex-wrap gap-1">
                        {expert.specialties.slice(0, 2).map(s => (
                          <Badge key={s} variant="secondary" className="text-xs">{s}</Badge>
                        ))}
                        {expert.specialties.length > 2 && <Badge variant="secondary" className="text-xs">+{expert.specialties.length - 2}</Badge>}
                      </div>
                    </td>
                    <td className="px-4 py-3">
                      <select
                        disabled={isAssigning}
                        value={String(currentShopId)}
                        onChange={e => handleShopChange(expert.id, e.target.value)}
                        className="text-xs border border-input rounded px-2 py-1 bg-background focus:outline-none focus:ring-1 focus:ring-ring disabled:opacity-50 max-w-[160px]"
                      >
                        <option value="">미지정</option>
                        {shops.map(s => (
                          <option key={s.id} value={String(s.id)}>{s.name}</option>
                        ))}
                      </select>
                    </td>
                    <td className="px-4 py-3">
                      <span className={`text-xs font-medium px-2 py-1 rounded-full border ${st.cls}`}>{st.label}</span>
                    </td>
                    <td className="px-4 py-3 text-muted-foreground">{new Date(expert.createdAt).toLocaleDateString("ko-KR")}</td>
                    <td className="px-4 py-3 text-right">
                      <Link href={`/experts/${expert.id}`}>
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
          <p className="text-muted-foreground">총 {data.total}개</p>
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
