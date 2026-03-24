import { useState } from "react";
import { useListInquiries, useGetInquiry, useResolveInquiry, useUpdateInquiryMemo } from "@workspace/api-client-react";
import { Search, X, Loader2, Save, SlidersHorizontal, ChevronUp, ChevronDown, ChevronsUpDown, MessageSquare } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useQueryClient, useMutation } from "@tanstack/react-query";

type Status = "" | "OPEN" | "RESOLVED";
type Type   = "" | "INQUIRY" | "REPORT";
type SortKey = "type" | "status" | "reporterName" | "createdAt";
type SortDir = "asc" | "desc";

const statusStyles: Record<string, { label: string; bg: string; color: string }> = {
  OPEN:     { label: "처리중", bg: "hsl(32 95% 48% / 0.12)",  color: "hsl(32 80% 35%)" },
  RESOLVED: { label: "완료",   bg: "hsl(220 14% 90%)",         color: "hsl(220 14% 45%)" },
};
const typeStyles: Record<string, { label: string; bg: string; color: string }> = {
  INQUIRY: { label: "문의", bg: "hsl(213 94% 58% / 0.12)", color: "hsl(213 80% 38%)" },
  REPORT:  { label: "신고", bg: "hsl(0 84% 58% / 0.1)",   color: "hsl(0 70% 44%)" },
};

interface Filters { search: string; type: Type; dateFrom: string; dateTo: string; }
const EMPTY: Filters = { search: "", type: "", dateFrom: "", dateTo: "" };
function activeCount(f: Filters) { return Object.values(f).filter(v => v !== "").length; }

function FilterChip({ label, onRemove }: { label: string; onRemove: () => void }) {
  return (
    <span className="inline-flex items-center gap-1 text-[12px] font-medium px-2.5 py-1 rounded-full" style={{ background: "hsl(var(--primary) / 0.1)", color: "hsl(var(--primary))" }}>
      {label}
      <button onClick={onRemove} className="hover:opacity-70 ml-0.5"><X size={11} /></button>
    </span>
  );
}

function SortIcon({ col, sortKey, sortDir }: { col: SortKey; sortKey: SortKey; sortDir: SortDir }) {
  if (col !== sortKey) return <ChevronsUpDown size={13} className="text-muted-foreground/40 ml-1 flex-shrink-0" />;
  return sortDir === "asc"
    ? <ChevronUp size={13} className="ml-1 flex-shrink-0" style={{ color: "hsl(var(--primary))" }} />
    : <ChevronDown size={13} className="ml-1 flex-shrink-0" style={{ color: "hsl(var(--primary))" }} />;
}

function DetailModal({ inquiryId, onClose }: { inquiryId: number; onClose: () => void }) {
  const { data, isLoading } = useGetInquiry(inquiryId);
  const [memo, setMemo] = useState(data?.adminMemo || "");
  const [reply, setReply] = useState(data?.adminReply || "");
  const qc = useQueryClient();

  const invalidate = () => {
    qc.invalidateQueries({ queryKey: [`/api/inquiries/${inquiryId}`] });
    qc.invalidateQueries({ queryKey: ["/api/inquiries"] });
    qc.invalidateQueries({ queryKey: ["/api/dashboard/stats"] });
  };

  const { mutate: resolve, isPending: resolving } = useResolveInquiry({ mutation: { onSuccess: invalidate } });
  const { mutate: saveMemo, isPending: savingMemo } = useUpdateInquiryMemo({ mutation: { onSuccess: invalidate } });
  const { mutate: saveReply, isPending: savingReply } = useMutation({
    mutationFn: async (adminReply: string) => {
      const res = await fetch(`/api/inquiries/${inquiryId}/reply`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({ adminReply }),
      });
      if (!res.ok) throw new Error("Failed to save reply");
      return res.json();
    },
    onSuccess: invalidate,
  });

  if (data && memo === "" && data.adminMemo) setMemo(data.adminMemo);
  if (data && reply === "" && data.adminReply) setReply(data.adminReply);

  const st = statusStyles[data?.status ?? ""];
  const tp = typeStyles[data?.type ?? ""];

  return (
    <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4 backdrop-blur-sm">
      <div className="bg-card rounded-2xl p-6 w-full max-w-lg shadow-2xl" style={{ border: "1px solid hsl(var(--border))" }}>
        <div className="flex items-center justify-between mb-5">
          <h3 className="text-base font-semibold">문의·신고 상세</h3>
          <Button variant="ghost" size="sm" className="h-8 w-8 p-0 rounded-xl" onClick={onClose}><X size={15} /></Button>
        </div>

        {isLoading ? (
          <div className="space-y-3">{Array.from({ length: 4 }).map((_, i) => <div key={i} className="h-5 bg-muted rounded animate-pulse" />)}</div>
        ) : data ? (
          <div className="space-y-4 text-sm">
            <div className="flex items-center gap-2">
              {tp && <span className="text-[12px] font-semibold px-2.5 py-1 rounded-full" style={{ background: tp.bg, color: tp.color }}>{tp.label}</span>}
              {st && <span className="text-[12px] font-semibold px-2.5 py-1 rounded-full" style={{ background: st.bg, color: st.color }}>{st.label}</span>}
            </div>
            <h4 className="font-semibold text-[15px]">{data.title}</h4>
            <div className="rounded-xl p-3.5 text-[13px] text-muted-foreground" style={{ background: "hsl(var(--muted) / 0.6)" }}>
              <p className="whitespace-pre-wrap">{data.content}</p>
            </div>
            <div className="grid grid-cols-2 gap-x-4 gap-y-3">
              {data.reporterName && (
                <div>
                  <p className="text-[11px] font-semibold uppercase tracking-wide text-muted-foreground/70 mb-1">신고자</p>
                  <p>{data.reporterName}</p>
                </div>
              )}
              <div>
                <p className="text-[11px] font-semibold uppercase tracking-wide text-muted-foreground/70 mb-1">등록일</p>
                <p>{new Date(data.createdAt).toLocaleString("ko-KR")}</p>
              </div>
            </div>
            <div className="rounded-xl p-4 space-y-2" style={{ background: "hsl(var(--primary) / 0.06)", border: "1px solid hsl(var(--primary) / 0.2)" }}>
              <p className="text-[11px] font-semibold uppercase tracking-wide mb-1 flex items-center gap-1.5" style={{ color: "hsl(var(--primary))" }}>
                <MessageSquare size={12} />답변 (사용자에게 표시)
              </p>
              <textarea
                rows={3}
                className="w-full px-3.5 py-2.5 text-sm rounded-xl bg-background resize-none outline-none transition-shadow"
                style={{ border: "1px solid hsl(var(--primary) / 0.3)" }}
                placeholder="사용자에게 전달할 답변을 입력하세요..."
                value={reply}
                onChange={e => setReply(e.target.value)}
                onFocus={e => { e.target.style.borderColor = "hsl(var(--primary) / 0.7)"; e.target.style.boxShadow = "0 0 0 3px hsl(var(--primary) / 0.12)"; }}
                onBlur={e => { e.target.style.borderColor = "hsl(var(--primary) / 0.3)"; e.target.style.boxShadow = "none"; }}
              />
              <Button size="sm" className="gap-2 rounded-xl"
                onClick={() => saveReply(reply)} disabled={savingReply}>
                {savingReply ? <Loader2 size={12} className="animate-spin" /> : <MessageSquare size={12} />}답변 저장
              </Button>
            </div>
            <div>
              <p className="text-[11px] font-semibold uppercase tracking-wide text-muted-foreground/70 mb-2">운영자 내부 메모</p>
              <textarea
                rows={2}
                className="w-full px-3.5 py-2.5 text-sm rounded-xl bg-background resize-none outline-none transition-shadow"
                style={{ border: "1px solid hsl(var(--border))" }}
                placeholder="내부 메모..."
                value={memo}
                onChange={e => setMemo(e.target.value)}
                onFocus={e => { e.target.style.borderColor = "hsl(var(--ring) / 0.6)"; e.target.style.boxShadow = "0 0 0 3px hsl(var(--ring) / 0.12)"; }}
                onBlur={e => { e.target.style.borderColor = "hsl(var(--border))"; e.target.style.boxShadow = "none"; }}
              />
              <Button size="sm" variant="secondary" className="mt-2 gap-2 rounded-xl"
                onClick={() => saveMemo({ inquiryId, data: { adminMemo: memo } })} disabled={savingMemo}>
                {savingMemo ? <Loader2 size={12} className="animate-spin" /> : <Save size={12} />}메모 저장
              </Button>
            </div>
            {data.status === "OPEN" && (
              <div className="pt-3 border-t border-border">
                <Button className="gap-2 rounded-xl" onClick={() => resolve({ inquiryId, data: { adminMemo: memo } })} disabled={resolving}>
                  {resolving && <Loader2 size={14} className="animate-spin" />}처리 완료로 변경
                </Button>
              </div>
            )}
          </div>
        ) : null}

        <div className="mt-5 flex justify-end">
          <Button variant="outline" size="sm" className="rounded-xl" onClick={onClose}>닫기</Button>
        </div>
      </div>
    </div>
  );
}

export default function InquiryList() {
  const [page, setPage]         = useState(1);
  const [status, setStatus]     = useState<Status>("OPEN");
  const [applied, setApplied]   = useState<Filters>(EMPTY);
  const [draft, setDraft]       = useState<Filters>(EMPTY);
  const [selectedId, setSelectedId] = useState<number | null>(null);
  const [sortKey, setSortKey]   = useState<SortKey>("createdAt");
  const [sortDir, setSortDir]   = useState<SortDir>("desc");

  const { data, isLoading } = useListInquiries({
    page, limit: 20,
    status: status || undefined,
    type:   applied.type   || undefined,
    search: applied.search || undefined,
    dateFrom: applied.dateFrom || undefined,
    dateTo:   applied.dateTo   || undefined,
    sortBy:   sortKey,
    sortDir,
  } as any);

  const set = (k: keyof Filters, v: string) => setDraft(d => ({ ...d, [k]: v }));
  const applyFilters = () => { setApplied({ ...draft }); setPage(1); };
  const resetFilters = () => { setDraft(EMPTY); setApplied(EMPTY); setPage(1); };

  const handleSort = (key: SortKey) => {
    if (sortKey === key) {
      setSortDir(d => d === "asc" ? "desc" : "asc");
    } else {
      setSortKey(key);
      setSortDir("desc");
    }
    setPage(1);
  };

  const statusTabs: { value: Status; label: string }[] = [
    { value: "OPEN",     label: "처리중" },
    { value: "",         label: "전체"   },
    { value: "RESOLVED", label: "완료"   },
  ];

  const ac = activeCount(applied);
  const thClass = "cursor-pointer select-none hover:bg-muted/60 transition-colors";

  return (
    <div>
      <div className="page-header">
        <h1>문의·신고</h1>
        <p className="text-muted-foreground text-[13.5px] mt-1">CS 처리 및 신고 관리</p>
      </div>

      {/* Status tabs */}
      <div className="tab-bar">
        {statusTabs.map(t => (
          <button key={t.value} className={`tab-item ${status === t.value ? "active" : ""}`} onClick={() => { setStatus(t.value); setPage(1); }}>
            {t.label}
          </button>
        ))}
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

        <div className="p-5 grid grid-cols-2 md:grid-cols-3 xl:grid-cols-4 gap-3">
          <div className="col-span-2">
            <label className="filter-label">제목 · 신고자</label>
            <div className="relative">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" size={14} />
              <input type="search" placeholder="검색..." className="filter-input w-full text-[13px]"
                value={draft.search} onChange={e => set("search", e.target.value)}
                onKeyDown={e => e.key === "Enter" && applyFilters()} />
            </div>
          </div>

          <div>
            <label className="filter-label">유형</label>
            <select className="filter-select w-full text-[13px]" value={draft.type} onChange={e => set("type", e.target.value as Type)}>
              <option value="">전체</option>
              <option value="INQUIRY">문의</option>
              <option value="REPORT">신고</option>
            </select>
          </div>

          <div>
            <label className="filter-label">등록일</label>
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
          {applied.search && <FilterChip label={`검색: "${applied.search}"`} onRemove={() => { setApplied(a => ({...a, search:""})); setDraft(d => ({...d, search:""})); setPage(1); }} />}
          {applied.type && <FilterChip label={applied.type === "INQUIRY" ? "유형: 문의" : "유형: 신고"} onRemove={() => { setApplied(a => ({...a, type:""})); setDraft(d => ({...d, type:""})); setPage(1); }} />}
          {(applied.dateFrom || applied.dateTo) && <FilterChip label={`등록일: ${applied.dateFrom || "~"} ~ ${applied.dateTo || "~"}`} onRemove={() => { setApplied(a => ({...a, dateFrom:"", dateTo:""})); setDraft(d => ({...d, dateFrom:"", dateTo:""})); setPage(1); }} />}
        </div>
      )}

      <div className="admin-table-wrap">
        <table>
          <thead>
            <tr>
              <th>제목</th>
              <th className={thClass} onClick={() => handleSort("type")}>
                <span className="inline-flex items-center">유형 <SortIcon col="type" sortKey={sortKey} sortDir={sortDir} /></span>
              </th>
              <th className={thClass} onClick={() => handleSort("status")}>
                <span className="inline-flex items-center">상태 <SortIcon col="status" sortKey={sortKey} sortDir={sortDir} /></span>
              </th>
              <th className={thClass} onClick={() => handleSort("reporterName")}>
                <span className="inline-flex items-center">신고자 <SortIcon col="reporterName" sortKey={sortKey} sortDir={sortDir} /></span>
              </th>
              <th className={thClass} onClick={() => handleSort("createdAt")}>
                <span className="inline-flex items-center">등록일 <SortIcon col="createdAt" sortKey={sortKey} sortDir={sortDir} /></span>
              </th>
            </tr>
          </thead>
          <tbody>
            {isLoading ? (
              Array.from({ length: 5 }).map((_, i) => (
                <tr key={i}>{Array.from({ length: 5 }).map((_, j) => <td key={j}><div className="h-4 bg-muted rounded animate-pulse" /></td>)}</tr>
              ))
            ) : data?.inquiries.length === 0 ? (
              <tr><td colSpan={5} className="text-center py-12 text-muted-foreground">조건에 맞는 문의/신고가 없습니다.</td></tr>
            ) : (
              data?.inquiries.map(inq => {
                const st = statusStyles[inq.status];
                const tp = typeStyles[inq.type];
                return (
                  <tr key={inq.id} className="cursor-pointer" onClick={() => setSelectedId(inq.id)}>
                    <td className="font-medium max-w-xs truncate">{inq.title}</td>
                    <td>
                      <span className="text-[12px] font-semibold px-2.5 py-1 rounded-full whitespace-nowrap" style={{ background: tp.bg, color: tp.color }}>{tp.label}</span>
                    </td>
                    <td>
                      <span className="text-[12px] font-semibold px-2.5 py-1 rounded-full whitespace-nowrap" style={{ background: st.bg, color: st.color }}>{st.label}</span>
                    </td>
                    <td className="text-muted-foreground">{inq.reporterName || "-"}</td>
                    <td className="text-muted-foreground whitespace-nowrap">{new Date(inq.createdAt).toLocaleDateString("ko-KR")}</td>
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

      {selectedId !== null && <DetailModal inquiryId={selectedId} onClose={() => setSelectedId(null)} />}
    </div>
  );
}
