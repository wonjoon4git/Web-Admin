import { useState } from "react";
import { Link } from "wouter";
import { useListExperts, useListShops } from "@workspace/api-client-react";
import { useQueryClient } from "@tanstack/react-query";
import { Search } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { useToast } from "@/hooks/use-toast";
import { ShopCombobox } from "@/components/ShopCombobox";

type Status = "" | "PENDING" | "APPROVED" | "REJECTED";

const statusStyles: Record<string, { label: string; bg: string; color: string }> = {
  PENDING: { label: "대기중", bg: "hsl(32 95% 48% / 0.12)", color: "hsl(32 80% 35%)" },
  APPROVED: { label: "승인",   bg: "hsl(148 60% 40% / 0.12)", color: "hsl(148 60% 30%)" },
  REJECTED: { label: "거절",   bg: "hsl(0 84% 58% / 0.1)",   color: "hsl(0 70% 45%)" },
};

export default function ExpertList() {
  const [page, setPage] = useState(1);
  const [status, setStatus] = useState<Status>("");
  const [search, setSearch] = useState("");
  const [searchInput, setSearchInput] = useState("");
  const [assigningId, setAssigningId] = useState<number | null>(null);
  const qc = useQueryClient();
  const { toast } = useToast();

  const { data, isLoading } = useListExperts({ page, limit: 20, status: status || undefined, search: search || undefined });
  const { data: shopsData } = useListShops({ page: 1, limit: 200 });
  const shops = shopsData?.shops ?? [];
  const shopMap: Record<number, string> = {};
  for (const s of shops) shopMap[s.id] = s.name;

  const handleSearch = (e: React.FormEvent) => {
    e.preventDefault();
    setSearch(searchInput);
    setPage(1);
  };

  const handleShopChange = async (expertId: number, shopId: number | null) => {
    setAssigningId(expertId);
    try {
      const res = await fetch(`/api/experts/${expertId}/shop`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({ shopId }),
      });
      if (!res.ok) throw new Error();
      await qc.invalidateQueries({ queryKey: ["/api/experts"] });
      await qc.invalidateQueries({ queryKey: ["/api/shops"] });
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
      <div className="page-header">
        <h1>전문가 관리</h1>
        <p className="text-muted-foreground text-[13.5px] mt-1">전문가 가입 승인 및 검수</p>
      </div>

      <div className="tab-bar">
        {tabs.map(t => (
          <button
            key={t.value}
            className={`tab-item ${status === t.value ? "active" : ""}`}
            onClick={() => { setStatus(t.value); setPage(1); }}
          >
            {t.label}
          </button>
        ))}
      </div>

      <form onSubmit={handleSearch} className="flex gap-2 mb-4 max-w-sm">
        <div className="relative flex-1">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" size={15} />
          <input
            type="search"
            placeholder="이름, 이메일 검색..."
            className="filter-input"
            value={searchInput}
            onChange={e => setSearchInput(e.target.value)}
          />
        </div>
        <Button type="submit" variant="secondary" size="sm" className="rounded-xl">검색</Button>
      </form>

      <div className="admin-table-wrap overflow-x-auto">
        <table style={{ minWidth: "900px" }}>
          <thead>
            <tr>
              <th>이름</th>
              <th>이메일</th>
              <th>전화번호</th>
              <th>전문분야</th>
              <th>소속</th>
              <th>상태</th>
              <th>등록일</th>
              <th>액션</th>
            </tr>
          </thead>
          <tbody>
            {isLoading ? (
              Array.from({ length: 5 }).map((_, i) => (
                <tr key={i}>
                  {Array.from({ length: 8 }).map((_, j) => (
                    <td key={j}><div className="h-4 bg-muted rounded animate-pulse" /></td>
                  ))}
                </tr>
              ))
            ) : data?.experts.length === 0 ? (
              <tr><td colSpan={8} className="text-center py-12 text-muted-foreground">전문가가 없습니다.</td></tr>
            ) : (
              data?.experts.map(expert => {
                const st = statusStyles[expert.approvalStatus];
                return (
                  <tr key={expert.id}>
                    <td className="font-medium whitespace-nowrap">{expert.name}</td>
                    <td className="text-muted-foreground whitespace-nowrap">{expert.email}</td>
                    <td className="text-muted-foreground whitespace-nowrap">{expert.phone || "-"}</td>
                    <td>
                      <div className="flex flex-wrap gap-1">
                        {expert.specialties.slice(0, 2).map(s => (
                          <Badge key={s} variant="secondary" className="text-xs rounded-full">{s}</Badge>
                        ))}
                        {expert.specialties.length > 2 && (
                          <Badge variant="secondary" className="text-xs rounded-full">+{expert.specialties.length - 2}</Badge>
                        )}
                      </div>
                    </td>
                    <td>
                      <ShopCombobox
                        shops={shops}
                        value={(expert as any).shopId ?? null}
                        onChange={shopId => handleShopChange(expert.id, shopId)}
                        disabled={assigningId === expert.id}
                      />
                    </td>
                    <td>
                      <span className="text-[12px] font-semibold px-2.5 py-1 rounded-full" style={{ background: st.bg, color: st.color }}>
                        {st.label}
                      </span>
                    </td>
                    <td className="text-muted-foreground whitespace-nowrap">{new Date(expert.createdAt).toLocaleDateString("ko-KR")}</td>
                    <td>
                      <Link href={`/experts/${expert.id}`}>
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
          <p className="text-muted-foreground">총 {data.total}개</p>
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
