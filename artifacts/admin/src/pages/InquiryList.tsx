import { useState } from "react";
import {
  useListInquiries,
  useGetInquiry,
  useResolveInquiry,
  useUpdateInquiryMemo,
} from "@workspace/api-client-react";
import { Search, X, Loader2, Save } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useQueryClient } from "@tanstack/react-query";

type Status = "" | "OPEN" | "RESOLVED";
type Type = "" | "INQUIRY" | "REPORT";

const statusLabels: Record<string, { label: string; cls: string }> = {
  OPEN: { label: "처리중", cls: "bg-orange-100 text-orange-700 border-orange-200" },
  RESOLVED: { label: "완료", cls: "bg-gray-100 text-gray-600 border-gray-200" },
};

const typeLabels: Record<string, { label: string; cls: string }> = {
  INQUIRY: { label: "문의", cls: "bg-blue-100 text-blue-700 border-blue-200" },
  REPORT: { label: "신고", cls: "bg-red-100 text-red-700 border-red-200" },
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

  const { mutate: resolve, isPending: resolving } = useResolveInquiry({ mutation: { onSuccess: () => { invalidate(); } } });
  const { mutate: saveMemo, isPending: savingMemo } = useUpdateInquiryMemo({ mutation: { onSuccess: invalidate } });

  if (data && memo === "" && data.adminMemo) setMemo(data.adminMemo);

  return (
    <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
      <div className="bg-card border border-border rounded-lg p-6 w-full max-w-lg shadow-xl">
        <div className="flex items-center justify-between mb-4">
          <h3 className="font-semibold">문의·신고 상세</h3>
          <Button variant="ghost" size="sm" className="h-8 w-8 p-0" onClick={onClose}><X size={16} /></Button>
        </div>

        {isLoading ? (
          <div className="space-y-3">
            {Array.from({ length: 4 }).map((_, i) => <div key={i} className="h-5 bg-muted rounded animate-pulse"></div>)}
          </div>
        ) : data ? (
          <div className="space-y-4 text-sm">
            <div className="flex items-start gap-3">
              <div className="flex-1">
                <div className="flex items-center gap-2 mb-1">
                  <span className={`text-xs font-medium px-2 py-0.5 rounded-full border ${typeLabels[data.type]?.cls}`}>{typeLabels[data.type]?.label}</span>
                  <span className={`text-xs font-medium px-2 py-0.5 rounded-full border ${statusLabels[data.status]?.cls}`}>{statusLabels[data.status]?.label}</span>
                </div>
                <h4 className="font-semibold text-base">{data.title}</h4>
              </div>
            </div>

            <div className="bg-muted/50 rounded-md p-3">
              <p className="whitespace-pre-wrap">{data.content}</p>
            </div>

            <div className="grid grid-cols-2 gap-3">
              {data.reporterName && (
                <div>
                  <p className="text-muted-foreground mb-0.5">신고자</p>
                  <p>{data.reporterName}</p>
                </div>
              )}
              <div>
                <p className="text-muted-foreground mb-0.5">등록일</p>
                <p>{new Date(data.createdAt).toLocaleString("ko-KR")}</p>
              </div>
            </div>

            <div>
              <p className="font-medium mb-1">운영자 메모</p>
              <textarea
                rows={3}
                className="w-full px-3 py-2 text-sm border border-input rounded-md bg-background resize-none focus:outline-none focus:ring-2 focus:ring-ring"
                placeholder="내부 메모..."
                value={memo}
                onChange={e => setMemo(e.target.value)}
              />
              <Button
                size="sm"
                variant="secondary"
                className="mt-1 gap-2"
                onClick={() => saveMemo({ inquiryId, data: { adminMemo: memo } })}
                disabled={savingMemo}
              >
                {savingMemo ? <Loader2 size={12} className="animate-spin" /> : <Save size={12} />}
                메모 저장
              </Button>
            </div>

            {data.status === "OPEN" && (
              <div className="pt-2 border-t border-border">
                <Button
                  className="gap-2"
                  onClick={() => resolve({ inquiryId, data: { adminMemo: memo } })}
                  disabled={resolving}
                >
                  {resolving && <Loader2 size={14} className="animate-spin" />}
                  처리 완료로 변경
                </Button>
              </div>
            )}
          </div>
        ) : null}

        <div className="mt-4 flex justify-end">
          <Button variant="outline" size="sm" onClick={onClose}>닫기</Button>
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

  const { data, isLoading } = useListInquiries({
    page, limit: 20,
    status: status || undefined,
    type: type || undefined,
    search: search || undefined,
  });

  const handleSearch = (e: React.FormEvent) => {
    e.preventDefault();
    setSearch(searchInput);
    setPage(1);
  };

  const statusTabs: { value: Status; label: string }[] = [
    { value: "OPEN", label: "처리중" },
    { value: "", label: "전체" },
    { value: "RESOLVED", label: "완료" },
  ];

  return (
    <div>
      <div className="mb-6">
        <h1 className="text-2xl font-bold">문의·신고</h1>
        <p className="text-muted-foreground mt-1">CS 처리 및 신고 관리</p>
      </div>

      {/* Status tabs + type filter */}
      <div className="flex items-center justify-between border-b border-border mb-4">
        <div className="flex gap-1">
          {statusTabs.map(t => (
            <button
              key={t.value}
              className={`px-4 py-2 text-sm font-medium border-b-2 -mb-px transition-colors ${status === t.value ? "border-primary text-primary" : "border-transparent text-muted-foreground hover:text-foreground"}`}
              onClick={() => { setStatus(t.value); setPage(1); }}
            >
              {t.label}
            </button>
          ))}
        </div>
        <div className="pb-2">
          <select
            className="text-sm border border-input rounded-md px-3 py-1.5 bg-background focus:outline-none focus:ring-2 focus:ring-ring"
            value={type}
            onChange={e => { setType(e.target.value as Type); setPage(1); }}
          >
            <option value="">전체 유형</option>
            <option value="INQUIRY">문의</option>
            <option value="REPORT">신고</option>
          </select>
        </div>
      </div>

      {/* Search */}
      <form onSubmit={handleSearch} className="flex gap-2 mb-4 max-w-sm">
        <div className="relative flex-1">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" size={16} />
          <input
            type="search"
            placeholder="제목, 내용 검색..."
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
              <th className="text-left px-4 py-3 font-medium text-muted-foreground">제목</th>
              <th className="text-left px-4 py-3 font-medium text-muted-foreground">유형</th>
              <th className="text-left px-4 py-3 font-medium text-muted-foreground">상태</th>
              <th className="text-left px-4 py-3 font-medium text-muted-foreground">신고자</th>
              <th className="text-left px-4 py-3 font-medium text-muted-foreground">등록일</th>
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
            ) : data?.inquiries.length === 0 ? (
              <tr><td colSpan={5} className="text-center py-12 text-muted-foreground">문의/신고가 없습니다.</td></tr>
            ) : (
              data?.inquiries.map(inq => {
                const st = statusLabels[inq.status];
                const tp = typeLabels[inq.type];
                return (
                  <tr
                    key={inq.id}
                    className="border-b border-border hover:bg-muted/30 transition-colors cursor-pointer"
                    onClick={() => setSelectedId(inq.id)}
                  >
                    <td className="px-4 py-3 font-medium max-w-xs truncate">{inq.title}</td>
                    <td className="px-4 py-3">
                      <span className={`text-xs font-medium px-2 py-0.5 rounded-full border ${tp.cls}`}>{tp.label}</span>
                    </td>
                    <td className="px-4 py-3">
                      <span className={`text-xs font-medium px-2 py-0.5 rounded-full border ${st.cls}`}>{st.label}</span>
                    </td>
                    <td className="px-4 py-3 text-muted-foreground">{inq.reporterName || "-"}</td>
                    <td className="px-4 py-3 text-muted-foreground">{new Date(inq.createdAt).toLocaleDateString("ko-KR")}</td>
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

      {selectedId !== null && (
        <DetailModal inquiryId={selectedId} onClose={() => setSelectedId(null)} />
      )}
    </div>
  );
}
