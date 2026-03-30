import { useState } from "react";
import { useQuery, useQueryClient, useMutation } from "@tanstack/react-query";
import { Plus, Search, X, Loader2, Megaphone, ChevronUp, ChevronDown, ChevronsUpDown } from "lucide-react";
import { Button } from "@/components/ui/button";

interface Notice {
  id: number;
  title: string;
  content: string;
  isPublished: boolean;
  createdAt: string;
}

type SortKey = "title" | "isPublished" | "createdAt";
type SortDir = "asc" | "desc";

function SortIcon({ col, sortKey, sortDir }: { col: SortKey; sortKey: SortKey; sortDir: SortDir }) {
  if (col !== sortKey) return <ChevronsUpDown size={13} className="text-muted-foreground/40 ml-1 flex-shrink-0" />;
  return sortDir === "asc"
    ? <ChevronUp size={13} className="ml-1 flex-shrink-0" style={{ color: "hsl(var(--primary))" }} />
    : <ChevronDown size={13} className="ml-1 flex-shrink-0" style={{ color: "hsl(var(--primary))" }} />;
}

function NoticeModal({
  notice,
  onClose,
  onSaved,
}: {
  notice?: Notice;
  onClose: () => void;
  onSaved: () => void;
}) {
  const [title, setTitle] = useState(notice?.title ?? "");
  const [content, setContent] = useState(notice?.content ?? "");
  const [isPublished, setIsPublished] = useState(notice?.isPublished ?? true);
  const [error, setError] = useState<string | null>(null);

  const isEdit = !!notice;

  const save = useMutation({
    mutationFn: async () => {
      const url = isEdit ? `/api/notices/${notice!.id}` : "/api/notices";
      const method = isEdit ? "PATCH" : "POST";
      const res = await fetch(url, {
        method,
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({ title: title.trim(), content: content.trim(), isPublished }),
      });
      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        throw new Error(data.error ?? "저장 실패");
      }
      return res.json();
    },
    onSuccess: () => { onSaved(); onClose(); },
    onError: (err: Error) => setError(err.message),
  });

  const remove = useMutation({
    mutationFn: async () => {
      const res = await fetch(`/api/notices/${notice!.id}`, {
        method: "DELETE",
        credentials: "include",
      });
      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        throw new Error(data.error ?? "삭제 실패");
      }
    },
    onSuccess: () => { onSaved(); onClose(); },
    onError: (err: Error) => setError(err.message),
  });

  const isPending = save.isPending || remove.isPending;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/40"
      onClick={(e) => { if (e.target === e.currentTarget) onClose(); }}
    >
      <div
        className="bg-card rounded-xl shadow-2xl w-full max-w-lg mx-4"
        style={{ border: "1px solid hsl(var(--border))" }}
      >
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4" style={{ borderBottom: "1px solid hsl(var(--border))" }}>
          <h2 className="font-semibold text-[15px]">{isEdit ? "공지사항 수정" : "새 공지 작성"}</h2>
          <button onClick={onClose} className="text-muted-foreground hover:text-foreground transition-colors">
            <X size={18} />
          </button>
        </div>

        {/* Body */}
        <div className="px-6 py-5 space-y-4">
          {error && (
            <div className="text-sm text-red-600 bg-red-50 border border-red-200 rounded-lg px-4 py-2.5">
              {error}
            </div>
          )}

          <div>
            <label className="block text-[12.5px] font-medium mb-1.5 text-muted-foreground">제목</label>
            <input
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="공지사항 제목"
              className="w-full px-3 py-2 text-sm rounded-lg border outline-none focus:ring-2"
              style={{
                borderColor: "hsl(var(--border))",
                background: "hsl(var(--background))",
                color: "hsl(var(--foreground))",
              }}
              disabled={isPending}
            />
          </div>

          <div>
            <label className="block text-[12.5px] font-medium mb-1.5 text-muted-foreground">내용</label>
            <textarea
              value={content}
              onChange={(e) => setContent(e.target.value)}
              placeholder="공지사항 내용을 입력하세요."
              rows={6}
              className="w-full px-3 py-2 text-sm rounded-lg border outline-none focus:ring-2 resize-none"
              style={{
                borderColor: "hsl(var(--border))",
                background: "hsl(var(--background))",
                color: "hsl(var(--foreground))",
              }}
              disabled={isPending}
            />
          </div>

          <div className="flex items-center gap-3">
            <label className="text-[12.5px] font-medium text-muted-foreground">공개여부</label>
            <button
              type="button"
              onClick={() => setIsPublished((v) => !v)}
              disabled={isPending}
              className="relative inline-flex h-6 w-11 items-center rounded-full transition-colors focus:outline-none"
              style={{ background: isPublished ? "hsl(var(--primary))" : "hsl(var(--border))" }}
            >
              <span
                className="inline-block h-4 w-4 transform rounded-full bg-white transition-transform"
                style={{ transform: isPublished ? "translateX(22px)" : "translateX(4px)" }}
              />
            </button>
            <span className="text-[12.5px]" style={{ color: isPublished ? "hsl(var(--primary))" : "hsl(var(--muted-foreground))" }}>
              {isPublished ? "공개" : "비공개"}
            </span>
          </div>
        </div>

        {/* Footer */}
        <div className="flex items-center justify-between px-6 py-4" style={{ borderTop: "1px solid hsl(var(--border))" }}>
          <div>
            {isEdit && (
              <Button
                variant="destructive"
                size="sm"
                onClick={() => {
                  if (window.confirm("공지사항을 삭제하시겠습니까?")) remove.mutate();
                }}
                disabled={isPending}
              >
                {remove.isPending ? <Loader2 size={14} className="animate-spin mr-1" /> : null}
                삭제
              </Button>
            )}
          </div>
          <div className="flex items-center gap-2">
            <Button variant="ghost" size="sm" onClick={onClose} disabled={isPending}>취소</Button>
            <Button size="sm" onClick={() => save.mutate()} disabled={isPending || !title.trim() || !content.trim()}>
              {save.isPending ? <Loader2 size={14} className="animate-spin mr-1" /> : null}
              저장
            </Button>
          </div>
        </div>
      </div>
    </div>
  );
}

export default function NoticeList() {
  const qc = useQueryClient();
  const [search, setSearch] = useState("");
  const [sortKey, setSortKey] = useState<SortKey>("createdAt");
  const [sortDir, setSortDir] = useState<SortDir>("desc");
  const [modalNotice, setModalNotice] = useState<Notice | null | "new">(null);

  const { data, isLoading } = useQuery<{ notices: Notice[] }>({
    queryKey: ["/api/notices"],
    queryFn: async () => {
      const res = await fetch("/api/notices", { credentials: "include" });
      if (!res.ok) throw new Error("조회 실패");
      return res.json();
    },
  });

  const togglePublished = useMutation({
    mutationFn: async ({ id, isPublished }: { id: number; isPublished: boolean }) => {
      const res = await fetch(`/api/notices/${id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({ isPublished }),
      });
      if (!res.ok) throw new Error("업데이트 실패");
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ["/api/notices"] }),
  });

  const handleSort = (key: SortKey) => {
    if (sortKey === key) {
      setSortDir((d) => (d === "asc" ? "desc" : "asc"));
    } else {
      setSortKey(key);
      setSortDir("asc");
    }
  };

  const notices = data?.notices ?? [];

  const filtered = notices
    .filter((n) =>
      !search.trim() ||
      n.title.toLowerCase().includes(search.toLowerCase()) ||
      n.content.toLowerCase().includes(search.toLowerCase())
    )
    .sort((a, b) => {
      let cmp = 0;
      if (sortKey === "title") cmp = a.title.localeCompare(b.title);
      else if (sortKey === "isPublished") cmp = Number(b.isPublished) - Number(a.isPublished);
      else cmp = new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime();
      return sortDir === "asc" ? cmp : -cmp;
    });

  const invalidate = () => qc.invalidateQueries({ queryKey: ["/api/notices"] });

  return (
    <div className="space-y-5">
      {/* Page header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-[20px] font-semibold tracking-tight">공지사항 관리</h1>
          <p className="text-[13px] text-muted-foreground mt-0.5">공지사항을 작성하고 관리합니다.</p>
        </div>
        <Button size="sm" className="gap-1.5" onClick={() => setModalNotice("new")}>
          <Plus size={14} />
          새 공지 작성
        </Button>
      </div>

      {/* Search */}
      <div className="flex items-center gap-3">
        <div className="relative flex-1 max-w-xs">
          <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="제목·내용 검색"
            className="w-full pl-9 pr-3 py-2 text-sm rounded-lg border outline-none focus:ring-2"
            style={{
              borderColor: "hsl(var(--border))",
              background: "hsl(var(--background))",
              color: "hsl(var(--foreground))",
            }}
          />
          {search && (
            <button
              onClick={() => setSearch("")}
              className="absolute right-2 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground"
            >
              <X size={13} />
            </button>
          )}
        </div>
        <span className="text-[13px] text-muted-foreground">총 {filtered.length}건</span>
      </div>

      {/* Table */}
      <div className="bg-card rounded-xl overflow-hidden" style={{ border: "1px solid hsl(var(--border))" }}>
        {isLoading ? (
          <div className="flex items-center justify-center py-16 gap-2 text-muted-foreground">
            <Loader2 size={18} className="animate-spin" />
            <span className="text-sm">불러오는 중...</span>
          </div>
        ) : filtered.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-16 gap-2 text-muted-foreground">
            <Megaphone size={36} className="opacity-20" />
            <p className="text-sm">{search ? "검색 결과가 없습니다." : "공지사항이 없습니다."}</p>
          </div>
        ) : (
          <table className="w-full text-[13px]">
            <thead>
              <tr style={{ borderBottom: "1px solid hsl(var(--border))", background: "hsl(var(--muted) / 0.4)" }}>
                <th
                  className="text-left px-5 py-3 font-medium text-muted-foreground cursor-pointer select-none"
                  onClick={() => handleSort("title")}
                >
                  <span className="flex items-center">
                    제목
                    <SortIcon col="title" sortKey={sortKey} sortDir={sortDir} />
                  </span>
                </th>
                <th
                  className="text-center px-4 py-3 font-medium text-muted-foreground cursor-pointer select-none w-28"
                  onClick={() => handleSort("isPublished")}
                >
                  <span className="flex items-center justify-center">
                    공개여부
                    <SortIcon col="isPublished" sortKey={sortKey} sortDir={sortDir} />
                  </span>
                </th>
                <th
                  className="text-right px-5 py-3 font-medium text-muted-foreground cursor-pointer select-none w-36"
                  onClick={() => handleSort("createdAt")}
                >
                  <span className="flex items-center justify-end">
                    작성일
                    <SortIcon col="createdAt" sortKey={sortKey} sortDir={sortDir} />
                  </span>
                </th>
              </tr>
            </thead>
            <tbody>
              {filtered.map((notice, i) => (
                <tr
                  key={notice.id}
                  className="cursor-pointer transition-colors hover:bg-muted/30"
                  style={{ borderBottom: i < filtered.length - 1 ? "1px solid hsl(var(--border) / 0.6)" : "none" }}
                  onClick={() => setModalNotice(notice)}
                >
                  <td className="px-5 py-3.5">
                    <span className="font-medium text-foreground">{notice.title}</span>
                    <p className="text-[11.5px] text-muted-foreground mt-0.5 line-clamp-1">{notice.content}</p>
                  </td>
                  <td className="px-4 py-3.5 text-center" onClick={(e) => e.stopPropagation()}>
                    <button
                      type="button"
                      onClick={() => togglePublished.mutate({ id: notice.id, isPublished: !notice.isPublished })}
                      className="relative inline-flex h-5 w-9 items-center rounded-full transition-colors focus:outline-none"
                      style={{ background: notice.isPublished ? "hsl(var(--primary))" : "hsl(var(--border))" }}
                    >
                      <span
                        className="inline-block h-3.5 w-3.5 transform rounded-full bg-white transition-transform"
                        style={{ transform: notice.isPublished ? "translateX(18px)" : "translateX(3px)" }}
                      />
                    </button>
                  </td>
                  <td className="px-5 py-3.5 text-right text-muted-foreground whitespace-nowrap">
                    {new Date(notice.createdAt).toLocaleDateString("ko-KR", { year: "numeric", month: "2-digit", day: "2-digit" })}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>

      {modalNotice !== null && (
        <NoticeModal
          notice={modalNotice === "new" ? undefined : modalNotice}
          onClose={() => setModalNotice(null)}
          onSaved={invalidate}
        />
      )}
    </div>
  );
}
