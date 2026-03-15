import { useState } from "react";
import { useListInquiries, useGetInquiry, useResolveInquiry, useUpdateInquiryMemo } from "@workspace/api-client-react";
import { Search, X, Loader2, Save } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useQueryClient } from "@tanstack/react-query";

type Status = "" | "OPEN" | "RESOLVED";
type Type = "" | "INQUIRY" | "REPORT";

const statusStyles: Record<string, { label: string; bg: string; color: string }> = {
  OPEN:     { label: "처리중", bg: "hsl(32 95% 48% / 0.12)",  color: "hsl(32 80% 35%)" },
  RESOLVED: { label: "완료",   bg: "hsl(220 14% 90%)",         color: "hsl(220 14% 45%)" },
};
const typeStyles: Record<string, { label: string; bg: string; color: string }> = {
  INQUIRY: { label: "문의", bg: "hsl(213 94% 58% / 0.12)", color: "hsl(213 80% 38%)" },
  REPORT:  { label: "신고", bg: "hsl(0 84% 58% / 0.1)",   color: "hsl(0 70% 44%)" },
};

function DetailModal({ inquiryId, onClose }: { inquiryId: number; onClose: () => void }) {
  const { data, isLoading } = useGetInquiry(inquiryId);
  const [memo, setMemo] = useState(data?.adminMemo || "");
  const qc = useQueryClient();

  const invalidate = () => {
    qc.invalidateQueries({ queryKey: [`/api/inquiries/${inquiryId}`] });
    qc.invalidateQueries({ queryKey: ["/api/inquiries"] });
    qc.invalidateQueries({ queryKey: ["/api/dashboard/stats"] });
  };

  const { mutate: resolve, isPending: resolving } = useResolveInquiry({ mutation: { onSuccess: invalidate } });
  const { mutate: saveMemo, isPending: savingMemo } = useUpdateInquiryMemo({ mutation: { onSuccess: invalidate } });

  if (data && memo === "" && data.adminMemo) setMemo(data.adminMemo);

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

            <div>
              <p className="text-[11px] font-semibold uppercase tracking-wide text-muted-foreground/70 mb-2">운영자 메모</p>
              <textarea
                rows={3}
                className="w-full px-3.5 py-2.5 text-sm rounded-xl bg-background resize-none outline-none transition-shadow"
                style={{ border: "1px solid hsl(var(--border))" }}
                placeholder="내부 메모..."
                value={memo}
                onChange={e => setMemo(e.target.value)}
                onFocus={e => { e.target.style.borderColor = "hsl(var(--ring) / 0.6)"; e.target.style.boxShadow = "0 0 0 3px hsl(var(--ring) / 0.12)"; }}
                onBlur={e => { e.target.style.borderColor = "hsl(var(--border))"; e.target.style.boxShadow = "none"; }}
              />
              <Button size="sm" variant="secondary" className="mt-2 gap-2 rounded-xl" onClick={() => saveMemo({ inquiryId, data: { adminMemo: memo } })} disabled={savingMemo}>
                {savingMemo ? <Loader2 size={12} className="animate-spin" /> : <Save size={12} />}
                메모 저장
              </Button>
            </div>

            {data.status === "OPEN" && (
              <div className="pt-3 border-t border-border">
                <Button className="gap-2 rounded-xl" onClick={() => resolve({ inquiryId, data: { adminMemo: memo } })} disabled={resolving}>
                  {resolving && <Loader2 size={14} className="animate-spin" />}
                  처리 완료로 변경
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
  const [page, setPage] = useState(1);
  const [status, setStatus] = useState<Status>("OPEN");
  const [type, setType] = useState<Type>("");
  const [search, setSearch] = useState("");
  const [searchInput, setSearchInput] = useState("");
  const [selectedId, setSelectedId] = useState<number | null>(null);

  const { data, isLoading } = useListInquiries({ page, limit: 20, status: status || undefined, type: type || undefined, search: search || undefined });
  const handleSearch = (e: React.FormEvent) => { e.preventDefault(); setSearch(searchInput); setPage(1); };

  const statusTabs: { value: Status; label: string }[] = [
    { value: "OPEN", label: "처리중" },
    { value: "", label: "전체" },
    { value: "RESOLVED", label: "완료" },
  ];

  return (
    <div>
      <div className="page-header">
        <h1>문의·신고</h1>
        <p className="text-muted-foreground text-[13.5px] mt-1">CS 처리 및 신고 관리</p>
      </div>

      <div className="flex items-center justify-between" style={{ borderBottom: "1px solid hsl(var(--border))", marginBottom: "1.25rem" }}>
        <div className="flex gap-0.5">
          {statusTabs.map(t => (
            <button key={t.value} className={`tab-item ${status === t.value ? "active" : ""}`} onClick={() => { setStatus(t.value); setPage(1); }}>
              {t.label}
            </button>
          ))}
        </div>
        <div className="pb-2">
          <select className="filter-select text-sm py-1.5" value={type} onChange={e => { setType(e.target.value as Type); setPage(1); }}>
            <option value="">전체 유형</option>
            <option value="INQUIRY">문의</option>
            <option value="REPORT">신고</option>
          </select>
        </div>
      </div>

      <form onSubmit={handleSearch} className="flex gap-2 mb-4 max-w-sm">
        <div className="relative flex-1">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" size={15} />
          <input type="search" placeholder="제목, 내용 검색..." className="filter-input" value={searchInput} onChange={e => setSearchInput(e.target.value)} />
        </div>
        <Button type="submit" variant="secondary" size="sm" className="rounded-xl">검색</Button>
      </form>

      <div className="admin-table-wrap">
        <table>
          <thead>
            <tr>
              <th>제목</th>
              <th>유형</th>
              <th>상태</th>
              <th>신고자</th>
              <th>등록일</th>
            </tr>
          </thead>
          <tbody>
            {isLoading ? (
              Array.from({ length: 5 }).map((_, i) => (
                <tr key={i}>{Array.from({ length: 5 }).map((_, j) => <td key={j}><div className="h-4 bg-muted rounded animate-pulse" /></td>)}</tr>
              ))
            ) : data?.inquiries.length === 0 ? (
              <tr><td colSpan={5} className="text-center py-12 text-muted-foreground">문의/신고가 없습니다.</td></tr>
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
