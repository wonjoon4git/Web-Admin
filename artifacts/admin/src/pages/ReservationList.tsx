import { useState } from "react";
import { Link } from "wouter";
import { useListReservations, useGetReservation } from "@workspace/api-client-react";
import { Search, X, ExternalLink } from "lucide-react";
import { Button } from "@/components/ui/button";

type Status = "" | "PENDING" | "CONFIRMED" | "COMPLETED" | "CANCELLED";

const statusLabels: Record<string, { label: string; cls: string }> = {
  PENDING: { label: "대기중", cls: "bg-blue-100 text-blue-700 border-blue-200" },
  CONFIRMED: { label: "확인됨", cls: "bg-green-100 text-green-700 border-green-200" },
  COMPLETED: { label: "완료", cls: "bg-gray-100 text-gray-700 border-gray-200" },
  CANCELLED: { label: "취소", cls: "bg-red-100 text-red-700 border-red-200" },
};

function LinkedName({ name, href }: { name: string | null | undefined; href: string }) {
  if (!name) return <span>-</span>;
  return (
    <Link href={href} className="inline-flex items-center gap-1 text-primary hover:underline font-medium">
      {name}
      <ExternalLink size={12} className="opacity-60" />
    </Link>
  );
}

function DetailModal({ reservationId, onClose }: { reservationId: number; onClose: () => void }) {
  const { data, isLoading } = useGetReservation(reservationId);
  const d = data as any;

  return (
    <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
      <div className="bg-card border border-border rounded-lg p-6 w-full max-w-lg shadow-xl">
        <div className="flex items-center justify-between mb-4">
          <h3 className="font-semibold">예약 상세</h3>
          <Button variant="ghost" size="sm" className="h-8 w-8 p-0" onClick={onClose}><X size={16} /></Button>
        </div>
        {isLoading ? (
          <div className="space-y-3">
            {Array.from({ length: 4 }).map((_, i) => <div key={i} className="h-5 bg-muted rounded animate-pulse"></div>)}
          </div>
        ) : d ? (
          <div className="space-y-3 text-sm">
            <div className="grid grid-cols-2 gap-3">
              <div>
                <p className="text-muted-foreground mb-0.5">고객명</p>
                {d.customerId
                  ? <LinkedName name={d.customerName} href={`/users/${d.customerId}`} />
                  : <p className="font-medium">{d.customerName}</p>}
              </div>
              <div>
                <p className="text-muted-foreground mb-0.5">상태</p>
                <span className={`text-xs font-medium px-2 py-1 rounded-full border ${statusLabels[d.status]?.cls}`}>
                  {statusLabels[d.status]?.label}
                </span>
              </div>
              <div>
                <p className="text-muted-foreground mb-0.5">전문가</p>
                {d.expertId
                  ? <LinkedName name={d.expertName} href={`/experts/${d.expertId}`} />
                  : <p>{d.expertName || "-"}</p>}
              </div>
              <div>
                <p className="text-muted-foreground mb-0.5">업장</p>
                {d.shopId
                  ? <LinkedName name={d.shopName} href={`/shops/${d.shopId}/edit`} />
                  : <p>{d.shopName || "-"}</p>}
              </div>
              <div>
                <p className="text-muted-foreground mb-0.5">서비스</p>
                <p>{d.serviceTitle}</p>
              </div>
              <div>
                <p className="text-muted-foreground mb-0.5">예약 일시</p>
                <p>{d.scheduledAt ? new Date(d.scheduledAt).toLocaleString("ko-KR") : "-"}</p>
              </div>
              <div>
                <p className="text-muted-foreground mb-0.5">신청일</p>
                <p>{new Date(d.createdAt).toLocaleString("ko-KR")}</p>
              </div>
            </div>
            {d.adminMemo && (
              <div className="pt-2 border-t border-border">
                <p className="text-muted-foreground mb-0.5">운영자 메모</p>
                <p>{d.adminMemo}</p>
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

export default function ReservationList() {
  const [page, setPage] = useState(1);
  const [status, setStatus] = useState<Status>("");
  const [search, setSearch] = useState("");
  const [searchInput, setSearchInput] = useState("");
  const [selectedId, setSelectedId] = useState<number | null>(null);

  const { data, isLoading } = useListReservations({
    page, limit: 20,
    status: status || undefined,
    search: search || undefined,
  });

  const handleSearch = (e: React.FormEvent) => {
    e.preventDefault();
    setSearch(searchInput);
    setPage(1);
  };

  const tabs: { value: Status; label: string }[] = [
    { value: "", label: "전체" },
    { value: "PENDING", label: "대기중" },
    { value: "CONFIRMED", label: "확인됨" },
    { value: "COMPLETED", label: "완료" },
    { value: "CANCELLED", label: "취소" },
  ];

  return (
    <div>
      <div className="mb-6">
        <h1 className="text-2xl font-bold">예약 모니터링</h1>
        <p className="text-muted-foreground mt-1">예약 현황 확인 (읽기 전용)</p>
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
            placeholder="고객명, 서비스명 검색..."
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
              <th className="text-left px-4 py-3 font-medium text-muted-foreground">고객명</th>
              <th className="text-left px-4 py-3 font-medium text-muted-foreground">전문가</th>
              <th className="text-left px-4 py-3 font-medium text-muted-foreground">업장</th>
              <th className="text-left px-4 py-3 font-medium text-muted-foreground">서비스</th>
              <th className="text-left px-4 py-3 font-medium text-muted-foreground">상태</th>
              <th className="text-left px-4 py-3 font-medium text-muted-foreground">예약 일시</th>
              <th className="text-left px-4 py-3 font-medium text-muted-foreground">신청일</th>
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
            ) : data?.reservations.length === 0 ? (
              <tr><td colSpan={7} className="text-center py-12 text-muted-foreground">예약이 없습니다.</td></tr>
            ) : (
              data?.reservations.map(r => {
                const rv = r as any;
                const st = statusLabels[r.status];
                return (
                  <tr
                    key={r.id}
                    className="border-b border-border hover:bg-muted/30 transition-colors cursor-pointer"
                    onClick={() => setSelectedId(r.id)}
                  >
                    <td className="px-4 py-3 font-medium" onClick={e => rv.customerId && e.stopPropagation()}>
                      {rv.customerId
                        ? <Link href={`/users/${rv.customerId}`} className="inline-flex items-center gap-1 text-primary hover:underline">{r.customerName}<ExternalLink size={11} className="opacity-60" /></Link>
                        : r.customerName}
                    </td>
                    <td className="px-4 py-3 text-muted-foreground" onClick={e => rv.expertId && e.stopPropagation()}>
                      {rv.expertId
                        ? <Link href={`/experts/${rv.expertId}`} className="inline-flex items-center gap-1 text-primary hover:underline">{r.expertName}<ExternalLink size={11} className="opacity-60" /></Link>
                        : (r.expertName || "-")}
                    </td>
                    <td className="px-4 py-3 text-muted-foreground" onClick={e => rv.shopId && e.stopPropagation()}>
                      {rv.shopId
                        ? <Link href={`/shops/${rv.shopId}/edit`} className="inline-flex items-center gap-1 text-primary hover:underline">{r.shopName}<ExternalLink size={11} className="opacity-60" /></Link>
                        : (r.shopName || "-")}
                    </td>
                    <td className="px-4 py-3">{r.serviceTitle}</td>
                    <td className="px-4 py-3">
                      <span className={`text-xs font-medium px-2 py-1 rounded-full border ${st.cls}`}>{st.label}</span>
                    </td>
                    <td className="px-4 py-3 text-muted-foreground">
                      {r.scheduledAt ? new Date(r.scheduledAt).toLocaleDateString("ko-KR") : "-"}
                    </td>
                    <td className="px-4 py-3 text-muted-foreground">{new Date(r.createdAt).toLocaleDateString("ko-KR")}</td>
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
        <DetailModal reservationId={selectedId} onClose={() => setSelectedId(null)} />
      )}
    </div>
  );
}
