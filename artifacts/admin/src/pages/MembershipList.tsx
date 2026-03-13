import { useState } from "react";
import { useListMemberships, useApproveMembership, useRejectMembership } from "@workspace/api-client-react";
import { Search, CheckCircle, XCircle, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useQueryClient } from "@tanstack/react-query";

type Status = "" | "PENDING" | "APPROVED" | "REJECTED";

const statusLabels: Record<string, { label: string; cls: string }> = {
  PENDING: { label: "대기중", cls: "bg-amber-100 text-amber-700 border-amber-200" },
  APPROVED: { label: "승인", cls: "bg-green-100 text-green-700 border-green-200" },
  REJECTED: { label: "거절", cls: "bg-red-100 text-red-700 border-red-200" },
};

export default function MembershipList() {
  const [page, setPage] = useState(1);
  const [status, setStatus] = useState<Status>("PENDING");
  const [search, setSearch] = useState("");
  const [searchInput, setSearchInput] = useState("");
  const [rejectId, setRejectId] = useState<number | null>(null);
  const [rejectReason, setRejectReason] = useState("");
  const qc = useQueryClient();

  const { data, isLoading } = useListMemberships({
    page, limit: 20,
    status: status || undefined,
    search: search || undefined,
  });

  const invalidate = () => {
    qc.invalidateQueries({ queryKey: ["/api/memberships"] });
    qc.invalidateQueries({ queryKey: ["/api/dashboard/stats"] });
  };

  const { mutate: approve, isPending: approving } = useApproveMembership({ mutation: { onSuccess: invalidate } });
  const { mutate: reject, isPending: rejecting } = useRejectMembership({
    mutation: {
      onSuccess: () => { invalidate(); setRejectId(null); setRejectReason(""); }
    }
  });

  const handleSearch = (e: React.FormEvent) => {
    e.preventDefault();
    setSearch(searchInput);
    setPage(1);
  };

  const tabs: { value: Status; label: string }[] = [
    { value: "PENDING", label: "승인대기" },
    { value: "", label: "전체" },
    { value: "APPROVED", label: "승인" },
    { value: "REJECTED", label: "거절" },
  ];

  return (
    <div>
      <div className="mb-6">
        <h1 className="text-2xl font-bold">소속 승인</h1>
        <p className="text-muted-foreground mt-1">전문가의 업장 합류 요청 관리</p>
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
            placeholder="전문가명, 업장명 검색..."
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
              <th className="text-left px-4 py-3 font-medium text-muted-foreground">전문가</th>
              <th className="text-left px-4 py-3 font-medium text-muted-foreground">업장</th>
              <th className="text-left px-4 py-3 font-medium text-muted-foreground">상태</th>
              <th className="text-left px-4 py-3 font-medium text-muted-foreground">신청일</th>
              <th className="text-right px-4 py-3 font-medium text-muted-foreground">액션</th>
            </tr>
          </thead>
          <tbody>
            {isLoading ? (
              Array.from({ length: 5 }).map((_, i) => (
                <tr key={i} className="border-b border-border">
                  {Array.from({ length: 5 }).map((_, j) => (
                    <td key={j} className="px-4 py-3"><div className="h-4 bg-muted rounded animate-pulse"></div></td>
                  ))}
                </tr>
              ))
            ) : data?.memberships.length === 0 ? (
              <tr><td colSpan={5} className="text-center py-12 text-muted-foreground">합류 요청이 없습니다.</td></tr>
            ) : (
              data?.memberships.map(m => {
                const st = statusLabels[m.status];
                return (
                  <tr key={m.id} className="border-b border-border hover:bg-muted/30 transition-colors">
                    <td className="px-4 py-3">
                      <p className="font-medium">{m.expert?.name}</p>
                      <p className="text-xs text-muted-foreground">{m.expert?.email}</p>
                    </td>
                    <td className="px-4 py-3">
                      <p className="font-medium">{m.shop?.name}</p>
                      <p className="text-xs text-muted-foreground">{m.shop?.address}</p>
                    </td>
                    <td className="px-4 py-3">
                      <span className={`text-xs font-medium px-2 py-1 rounded-full border ${st.cls}`}>{st.label}</span>
                    </td>
                    <td className="px-4 py-3 text-muted-foreground">{new Date(m.createdAt).toLocaleDateString("ko-KR")}</td>
                    <td className="px-4 py-3">
                      {m.status === "PENDING" && (
                        <div className="flex items-center justify-end gap-2">
                          <Button
                            size="sm"
                            className="gap-1 h-8"
                            onClick={() => approve({ membershipId: m.id })}
                            disabled={approving}
                          >
                            <CheckCircle size={12} />승인
                          </Button>
                          <Button
                            size="sm"
                            variant="destructive"
                            className="gap-1 h-8"
                            onClick={() => setRejectId(m.id)}
                          >
                            <XCircle size={12} />거절
                          </Button>
                        </div>
                      )}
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

      {/* Reject Modal */}
      {rejectId !== null && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
          <div className="bg-card border border-border rounded-lg p-6 w-full max-w-md shadow-xl">
            <h3 className="font-semibold mb-3">합류 요청 거절</h3>
            <p className="text-sm text-muted-foreground mb-4">거절 사유를 입력해 주세요 (선택).</p>
            <textarea
              rows={3}
              className="w-full px-3 py-2 text-sm border border-input rounded-md bg-background resize-none focus:outline-none focus:ring-2 focus:ring-ring mb-4"
              placeholder="거절 사유..."
              value={rejectReason}
              onChange={e => setRejectReason(e.target.value)}
            />
            <div className="flex gap-3">
              <Button
                variant="destructive"
                onClick={() => reject({ membershipId: rejectId, data: { reason: rejectReason } })}
                disabled={rejecting}
                className="gap-2"
              >
                {rejecting && <Loader2 size={14} className="animate-spin" />}거절 확인
              </Button>
              <Button variant="outline" onClick={() => { setRejectId(null); setRejectReason(""); }}>취소</Button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
