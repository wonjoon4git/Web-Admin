import { useState, useEffect, useCallback } from "react";
import { Search, X, ChevronDown, ChevronUp, ChevronsUpDown, Loader2, Image as ImageIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useQueryClient } from "@tanstack/react-query";

type Status = "" | "PENDING" | "REJECTED" | "HIDDEN";
type SortKey = "createdAt" | "status" | "expertName";
type SortDir = "asc" | "desc";

interface Dispute {
  id: number;
  title: string;
  content: string;
  photos: string[];
  status: string;
  createdAt: string;
  reviewId: number;
  expertId: number;
  reviewRating: number | null;
  reviewContent: string | null;
  reviewCreatedAt: string | null;
  expertName: string | null;
  expertEmail: string | null;
  customerName: string | null;
}

const STATUS_META: Record<string, { label: string; bg: string; color: string }> = {
  PENDING:  { label: "검토 대기",  bg: "hsl(32 95% 48% / 0.12)", color: "hsl(32 80% 35%)" },
  REJECTED: { label: "반려됨",     bg: "hsl(0 84% 58% / 0.1)",   color: "hsl(0 70% 44%)" },
  HIDDEN:   { label: "숨김처리됨", bg: "hsl(142 60% 44% / 0.1)", color: "hsl(142 60% 32%)" },
};

function StarRating({ rating }: { rating: number | null }) {
  if (rating === null) return null;
  return (
    <span className="text-amber-500 text-sm">
      {"★".repeat(rating)}{"☆".repeat(5 - rating)}
      <span className="text-muted-foreground ml-1 text-xs">({rating}/5)</span>
    </span>
  );
}

function SortIcon({ col, sortKey, sortDir }: { col: SortKey; sortKey: SortKey; sortDir: SortDir }) {
  if (col !== sortKey) return <ChevronsUpDown size={13} className="text-muted-foreground/40 ml-1 flex-shrink-0" />;
  return sortDir === "asc"
    ? <ChevronUp size={13} className="ml-1 flex-shrink-0" style={{ color: "hsl(var(--primary))" }} />
    : <ChevronDown size={13} className="ml-1 flex-shrink-0" style={{ color: "hsl(var(--primary))" }} />;
}

function DetailModal({ dispute, onClose, onStatusChange }: {
  dispute: Dispute;
  onClose: () => void;
  onStatusChange: (id: number, status: string) => Promise<void>;
}) {
  const [changingTo, setChangingTo] = useState<string | null>(null);

  const handleStatusChange = async (toStatus: string) => {
    setChangingTo(toStatus);
    try {
      await onStatusChange(dispute.id, toStatus);
    } finally {
      setChangingTo(null);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
      <div className="bg-background rounded-xl shadow-xl w-full max-w-2xl max-h-[90vh] flex flex-col">
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b">
          <h2 className="text-base font-semibold">검토 요청 상세</h2>
          <button onClick={onClose} className="text-muted-foreground hover:text-foreground transition-colors">
            <X size={18} />
          </button>
        </div>

        <div className="overflow-y-auto flex-1 px-6 py-5 space-y-5">
          {/* Status badge */}
          <div className="flex items-center gap-3">
            {STATUS_META[dispute.status] && (
              <span className="text-xs font-semibold px-2.5 py-1 rounded-full" style={{
                background: STATUS_META[dispute.status].bg,
                color: STATUS_META[dispute.status].color,
              }}>
                {STATUS_META[dispute.status].label}
              </span>
            )}
            <span className="text-xs text-muted-foreground">
              {new Date(dispute.createdAt).toLocaleString("ko-KR")}
            </span>
          </div>

          {/* 요청 정보 */}
          <section>
            <p className="text-xs font-semibold text-muted-foreground mb-2 uppercase tracking-wider">검토 요청 내용</p>
            <p className="text-sm font-semibold mb-1">{dispute.title}</p>
            <p className="text-sm text-muted-foreground whitespace-pre-wrap leading-relaxed">{dispute.content}</p>
          </section>

          {/* 첨부 사진 */}
          {dispute.photos.length > 0 && (
            <section>
              <p className="text-xs font-semibold text-muted-foreground mb-2 uppercase tracking-wider">첨부 사진</p>
              <div className="flex flex-wrap gap-2">
                {dispute.photos.map((url, i) => (
                  <a key={i} href={url} target="_blank" rel="noreferrer">
                    <img src={url} alt="" className="w-20 h-20 object-cover rounded-lg border hover:opacity-80 transition-opacity" />
                  </a>
                ))}
              </div>
            </section>
          )}

          {/* 원본 리뷰 */}
          <section className="rounded-lg p-4" style={{ background: "hsl(var(--muted))" }}>
            <p className="text-xs font-semibold text-muted-foreground mb-2 uppercase tracking-wider">원본 리뷰</p>
            <div className="space-y-1.5">
              <StarRating rating={dispute.reviewRating} />
              {dispute.reviewContent && (
                <p className="text-sm text-foreground whitespace-pre-wrap leading-relaxed">{dispute.reviewContent}</p>
              )}
              {dispute.reviewCreatedAt && (
                <p className="text-xs text-muted-foreground">{new Date(dispute.reviewCreatedAt).toLocaleDateString("ko-KR")} 작성</p>
              )}
              <p className="text-xs text-muted-foreground">작성자: {dispute.customerName ?? "알 수 없음"}</p>
            </div>
          </section>

          {/* 전문가 정보 */}
          <section>
            <p className="text-xs font-semibold text-muted-foreground mb-2 uppercase tracking-wider">요청 전문가</p>
            <p className="text-sm font-medium">{dispute.expertName ?? "-"}</p>
            <p className="text-xs text-muted-foreground">{dispute.expertEmail ?? "-"}</p>
          </section>
        </div>

        {/* Footer */}
        <div className="px-6 py-4 border-t flex items-center justify-between">
          <div>
            {(dispute.status === "REJECTED" || dispute.status === "HIDDEN") && (
              <Button
                variant="ghost"
                className="text-muted-foreground text-xs"
                onClick={() => handleStatusChange("PENDING")}
                disabled={changingTo !== null}
              >
                {changingTo === "PENDING" ? <Loader2 size={13} className="animate-spin mr-1" /> : null}
                대기로 되돌리기
              </Button>
            )}
          </div>
          <div className="flex gap-2">
            <Button variant="outline" onClick={onClose}>닫기</Button>
            {dispute.status === "PENDING" && (
              <>
                <Button
                  variant="outline"
                  className="border-red-300 text-red-600 hover:bg-red-50"
                  onClick={() => handleStatusChange("REJECTED")}
                  disabled={changingTo !== null}
                >
                  {changingTo === "REJECTED" ? <Loader2 size={14} className="animate-spin mr-1.5" /> : null}
                  반려
                </Button>
                <Button
                  onClick={() => handleStatusChange("HIDDEN")}
                  disabled={changingTo !== null}
                >
                  {changingTo === "HIDDEN" ? <Loader2 size={14} className="animate-spin mr-1.5" /> : null}
                  숨김처리
                </Button>
              </>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

export default function ReviewDisputeList() {
  const qc = useQueryClient();
  const [disputes, setDisputes] = useState<Dispute[]>([]);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [searchInput, setSearchInput] = useState("");
  const [status, setStatus] = useState<Status>("");
  const [sortKey, setSortKey] = useState<SortKey>("createdAt");
  const [sortDir, setSortDir] = useState<SortDir>("desc");
  const [page, setPage] = useState(1);
  const [selected, setSelected] = useState<Dispute | null>(null);
  const LIMIT = 20;

  const fetchDisputes = useCallback(async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams();
      if (status) params.set("status", status);
      if (search) params.set("search", search);
      params.set("page", String(page));
      params.set("limit", String(LIMIT));
      const res = await fetch(`/api/review-disputes?${params}`, { credentials: "include" });
      if (res.ok) {
        const data = await res.json() as { disputes: Dispute[]; total: number };
        const sorted = [...data.disputes].sort((a, b) => {
          const dir = sortDir === "asc" ? 1 : -1;
          if (sortKey === "createdAt") return dir * (new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime());
          if (sortKey === "status") return dir * a.status.localeCompare(b.status);
          if (sortKey === "expertName") return dir * ((a.expertName ?? "").localeCompare(b.expertName ?? ""));
          return 0;
        });
        setDisputes(sorted);
        setTotal(data.total);
      }
    } finally {
      setLoading(false);
    }
  }, [status, search, page, sortKey, sortDir]);

  useEffect(() => { void fetchDisputes(); }, [fetchDisputes]);

  const handleSort = (key: SortKey) => {
    if (sortKey === key) setSortDir(d => d === "asc" ? "desc" : "asc");
    else { setSortKey(key); setSortDir("desc"); }
  };

  const handleStatusChange = async (id: number, newStatus: string) => {
    const res = await fetch(`/api/review-disputes/${id}/status`, {
      method: "PATCH",
      credentials: "include",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ status: newStatus }),
    });
    if (res.ok) {
      qc.invalidateQueries({ queryKey: ["/api/dashboard/stats"] });
      await fetchDisputes();
      setSelected(prev => prev?.id === id ? { ...prev, status: newStatus } : prev);
    }
  };

  const totalPages = Math.max(1, Math.ceil(total / LIMIT));

  const statusCounts: Record<string, number> = { PENDING: 0, REJECTED: 0, HIDDEN: 0 };
  disputes.forEach(d => { if (statusCounts[d.status] !== undefined) statusCounts[d.status]++; });

  return (
    <div className="flex flex-col h-full p-6 gap-4">
      {/* Toolbar */}
      <div className="flex items-center gap-3 flex-wrap">
        {/* Search */}
        <div className="relative flex-1 min-w-[200px]">
          <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" />
          <input
            className="w-full pl-8 pr-3 py-2 text-sm rounded-lg border bg-background outline-none focus:ring-1 focus:ring-primary/30"
            placeholder="전문가명, 이메일, 제목 검색"
            value={searchInput}
            onChange={e => setSearchInput(e.target.value)}
            onKeyDown={e => { if (e.key === "Enter") { setSearch(searchInput); setPage(1); } }}
          />
        </div>

        {/* Status filter */}
        <div className="flex items-center gap-1.5">
          {(["", "PENDING", "REJECTED", "HIDDEN"] as const).map(s => (
            <button
              key={s}
              onClick={() => { setStatus(s); setPage(1); }}
              className="text-xs px-3 py-1.5 rounded-full font-medium transition-colors"
              style={status === s ? {
                background: "hsl(var(--primary))",
                color: "#fff",
              } : {
                background: "hsl(var(--muted))",
                color: "hsl(var(--muted-foreground))",
              }}
            >
              {s === "" ? "전체" : STATUS_META[s]?.label}
            </button>
          ))}
        </div>

        {search && (
          <button onClick={() => { setSearch(""); setSearchInput(""); setPage(1); }}
            className="flex items-center gap-1 text-xs text-muted-foreground hover:text-foreground">
            <X size={12} />검색 초기화
          </button>
        )}
      </div>

      {/* Summary row */}
      <div className="flex gap-3 text-xs text-muted-foreground">
        <span>총 {total}건</span>
        <span>|</span>
        <span className="text-amber-600 font-medium">대기 {statusCounts.PENDING}건</span>
        <span className="text-red-500">반려 {statusCounts.REJECTED}건</span>
        <span className="text-green-600">숨김처리 {statusCounts.HIDDEN}건</span>
      </div>

      {/* Table */}
      <div className="flex-1 overflow-auto rounded-xl border">
        <table className="w-full text-sm">
          <thead>
            <tr className="border-b" style={{ background: "hsl(var(--muted))" }}>
              <th className="text-left px-4 py-3 text-xs font-semibold text-muted-foreground w-10">#</th>
              <th
                className="text-left px-4 py-3 text-xs font-semibold text-muted-foreground cursor-pointer select-none"
                onClick={() => handleSort("expertName")}
              >
                <span className="flex items-center">전문가 <SortIcon col="expertName" sortKey={sortKey} sortDir={sortDir} /></span>
              </th>
              <th className="text-left px-4 py-3 text-xs font-semibold text-muted-foreground">요청 제목</th>
              <th className="text-left px-4 py-3 text-xs font-semibold text-muted-foreground">리뷰 별점</th>
              <th
                className="text-left px-4 py-3 text-xs font-semibold text-muted-foreground cursor-pointer select-none"
                onClick={() => handleSort("status")}
              >
                <span className="flex items-center">상태 <SortIcon col="status" sortKey={sortKey} sortDir={sortDir} /></span>
              </th>
              <th
                className="text-left px-4 py-3 text-xs font-semibold text-muted-foreground cursor-pointer select-none"
                onClick={() => handleSort("createdAt")}
              >
                <span className="flex items-center">요청일 <SortIcon col="createdAt" sortKey={sortKey} sortDir={sortDir} /></span>
              </th>
              <th className="px-4 py-3 text-xs font-semibold text-muted-foreground text-center">첨부</th>
            </tr>
          </thead>
          <tbody>
            {loading ? (
              <tr><td colSpan={7} className="text-center py-16 text-muted-foreground">
                <Loader2 size={22} className="animate-spin mx-auto" />
              </td></tr>
            ) : disputes.length === 0 ? (
              <tr><td colSpan={7} className="text-center py-16 text-muted-foreground text-sm">검토 요청이 없습니다.</td></tr>
            ) : disputes.map((d, i) => (
              <tr
                key={d.id}
                className="border-b last:border-0 hover:bg-muted/40 cursor-pointer transition-colors"
                onClick={() => setSelected(d)}
              >
                <td className="px-4 py-3 text-muted-foreground text-xs">{(page - 1) * LIMIT + i + 1}</td>
                <td className="px-4 py-3">
                  <p className="font-medium text-sm">{d.expertName ?? "-"}</p>
                  <p className="text-xs text-muted-foreground">{d.expertEmail ?? ""}</p>
                </td>
                <td className="px-4 py-3">
                  <p className="text-sm font-medium truncate max-w-[220px]">{d.title}</p>
                </td>
                <td className="px-4 py-3">
                  {d.reviewRating !== null
                    ? <span className="text-amber-500">{"★".repeat(d.reviewRating)}{"☆".repeat(5 - d.reviewRating)}</span>
                    : <span className="text-muted-foreground">-</span>}
                </td>
                <td className="px-4 py-3">
                  {STATUS_META[d.status] && (
                    <span className="text-xs font-semibold px-2.5 py-1 rounded-full" style={{
                      background: STATUS_META[d.status].bg,
                      color: STATUS_META[d.status].color,
                    }}>
                      {STATUS_META[d.status].label}
                    </span>
                  )}
                </td>
                <td className="px-4 py-3 text-xs text-muted-foreground whitespace-nowrap">
                  {new Date(d.createdAt).toLocaleDateString("ko-KR")}
                </td>
                <td className="px-4 py-3 text-center text-muted-foreground">
                  {d.photos.length > 0
                    ? <span className="flex items-center justify-center gap-0.5"><ImageIcon size={13} /><span className="text-xs">{d.photos.length}</span></span>
                    : <span className="text-xs">-</span>}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* Pagination */}
      {totalPages > 1 && (
        <div className="flex items-center justify-center gap-2 pt-1">
          <Button variant="outline" size="sm" onClick={() => setPage(p => Math.max(1, p - 1))} disabled={page === 1}>이전</Button>
          <span className="text-sm text-muted-foreground">{page} / {totalPages}</span>
          <Button variant="outline" size="sm" onClick={() => setPage(p => Math.min(totalPages, p + 1))} disabled={page === totalPages}>다음</Button>
        </div>
      )}

      {/* Detail Modal */}
      {selected && (
        <DetailModal
          dispute={selected}
          onClose={() => setSelected(null)}
          onStatusChange={handleStatusChange}
        />
      )}
    </div>
  );
}
