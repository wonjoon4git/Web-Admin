import { useState } from "react";
import { Link } from "wouter";
import { useListExperts, useListShops } from "@workspace/api-client-react";
import { useQueryClient } from "@tanstack/react-query";
import { Search, X, SlidersHorizontal } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { useToast } from "@/hooks/use-toast";
import { ShopCombobox } from "@/components/ShopCombobox";

type Status = "" | "PENDING" | "APPROVED" | "REJECTED";

const SPECIALTIES = ["의류", "가방", "신발", "안경", "시계", "주얼리", "리폼"] as const;

const statusStyles: Record<string, { label: string; bg: string; color: string }> = {
  PENDING:  { label: "대기중", bg: "hsl(32 95% 48% / 0.12)",  color: "hsl(32 80% 35%)" },
  APPROVED: { label: "승인",   bg: "hsl(148 60% 40% / 0.12)", color: "hsl(148 60% 30%)" },
  REJECTED: { label: "거절",   bg: "hsl(0 84% 58% / 0.1)",    color: "hsl(0 70% 45%)" },
};

interface Filters {
  search: string;
  specialty: string;
  shopId: string;
  dateFrom: string;
  dateTo: string;
}

const EMPTY: Filters = { search: "", specialty: "", shopId: "", dateFrom: "", dateTo: "" };

function activeCount(f: Filters) {
  return Object.values(f).filter(v => v !== "").length;
}

function FilterChip({ label, onRemove }: { label: string; onRemove: () => void }) {
  return (
    <span className="inline-flex items-center gap-1 text-[12px] font-medium px-2.5 py-1 rounded-full" style={{ background: "hsl(var(--primary) / 0.1)", color: "hsl(var(--primary))" }}>
      {label}
      <button onClick={onRemove} className="hover:opacity-70 ml-0.5"><X size={11} /></button>
    </span>
  );
}

export default function ExpertList() {
  const [page, setPage] = useState(1);
  const [status, setStatus] = useState<Status>("");
  const [applied, setApplied] = useState<Filters>(EMPTY);
  const [draft, setDraft] = useState<Filters>(EMPTY);
  const [assigningId, setAssigningId] = useState<number | null>(null);
  const qc = useQueryClient();
  const { toast } = useToast();

  const { data, isLoading } = useListExperts({
    page, limit: 20,
    status: status || undefined,
    search: applied.search || undefined,
    specialty: applied.specialty || undefined,
    shopId: applied.shopId || undefined,
    dateFrom: applied.dateFrom || undefined,
    dateTo: applied.dateTo || undefined,
  } as any);

  const { data: shopsData } = useListShops({ page: 1, limit: 200 });
  const shops = shopsData?.shops ?? [];

  const applyFilters = () => { setApplied({ ...draft }); setPage(1); };
  const resetFilters = () => { setDraft(EMPTY); setApplied(EMPTY); setPage(1); };
  const set = (key: keyof Filters, val: string) => setDraft(d => ({ ...d, [key]: val }));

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

  const ac = activeCount(applied);

  return (
    <div>
      <div className="page-header">
        <h1>전문가 관리</h1>
        <p className="text-muted-foreground text-[13.5px] mt-1">전문가 가입 승인 및 검수</p>
      </div>

      {/* Status tabs */}
      <div className="tab-bar">
        {tabs.map(t => (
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
            {ac > 0 && (
              <span className="text-[11px] font-bold px-1.5 py-0.5 rounded-full text-white" style={{ background: "hsl(var(--primary))" }}>
                {ac}
              </span>
            )}
          </div>
          {ac > 0 && (
            <button onClick={resetFilters} className="text-[12px] text-muted-foreground hover:text-foreground flex items-center gap-1 transition-colors">
              <X size={12} />전체 초기화
            </button>
          )}
        </div>

        <div className="p-5 grid grid-cols-2 md:grid-cols-3 xl:grid-cols-5 gap-3">
          {/* 이름/이메일/전화번호 */}
          <div className="xl:col-span-2">
            <label className="filter-label">이름 · 이메일 · 전화번호</label>
            <div className="relative">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" size={14} />
              <input
                type="search"
                placeholder="검색..."
                className="filter-input w-full text-[13px]"
                value={draft.search}
                onChange={e => set("search", e.target.value)}
                onKeyDown={e => e.key === "Enter" && applyFilters()}
              />
            </div>
          </div>

          {/* 전문분야 */}
          <div>
            <label className="filter-label">전문분야</label>
            <select className="filter-select w-full text-[13px]" value={draft.specialty} onChange={e => set("specialty", e.target.value)}>
              <option value="">전체</option>
              {SPECIALTIES.map(s => <option key={s} value={s}>{s}</option>)}
            </select>
          </div>

          {/* 소속 */}
          <div>
            <label className="filter-label">소속 업장</label>
            <select className="filter-select w-full text-[13px]" value={draft.shopId} onChange={e => set("shopId", e.target.value)}>
              <option value="">전체</option>
              <option value="none">소속 없음</option>
              {shops.map(s => <option key={s.id} value={String(s.id)}>{s.name}</option>)}
            </select>
          </div>

          {/* 등록일 */}
          <div>
            <label className="filter-label">등록일</label>
            <div className="flex gap-1.5 items-center">
              <input
                type="date"
                className="filter-input flex-1 text-[12px] px-2"
                value={draft.dateFrom}
                onChange={e => set("dateFrom", e.target.value)}
              />
              <span className="text-muted-foreground/50 text-xs flex-shrink-0">~</span>
              <input
                type="date"
                className="filter-input flex-1 text-[12px] px-2"
                value={draft.dateTo}
                onChange={e => set("dateTo", e.target.value)}
              />
            </div>
          </div>
        </div>

        <div className="px-5 pb-4 flex justify-end">
          <Button size="sm" className="rounded-xl px-5 gap-2" onClick={applyFilters}>
            <Search size={13} />필터 적용
          </Button>
        </div>
      </div>

      {/* Active filter chips */}
      {ac > 0 && (
        <div className="flex flex-wrap gap-1.5 mb-4">
          {applied.search && <FilterChip label={`검색: "${applied.search}"`} onRemove={() => { setApplied(a => ({...a, search:""})); setDraft(d => ({...d, search:""})); setPage(1); }} />}
          {applied.specialty && <FilterChip label={`전문분야: ${applied.specialty}`} onRemove={() => { setApplied(a => ({...a, specialty:""})); setDraft(d => ({...d, specialty:""})); setPage(1); }} />}
          {applied.shopId && <FilterChip label={applied.shopId === "none" ? "소속 없음" : `소속: ${shops.find(s => String(s.id) === applied.shopId)?.name ?? applied.shopId}`} onRemove={() => { setApplied(a => ({...a, shopId:""})); setDraft(d => ({...d, shopId:""})); setPage(1); }} />}
          {(applied.dateFrom || applied.dateTo) && <FilterChip label={`등록일: ${applied.dateFrom || "~"} ~ ${applied.dateTo || "~"}`} onRemove={() => { setApplied(a => ({...a, dateFrom:"", dateTo:""})); setDraft(d => ({...d, dateFrom:"", dateTo:""})); setPage(1); }} />}
        </div>
      )}

      {/* Table */}
      <div className="admin-table-wrap overflow-x-auto">
        <table style={{ minWidth: "920px" }}>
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
                <tr key={i}>{Array.from({ length: 8 }).map((_, j) => <td key={j}><div className="h-4 bg-muted rounded animate-pulse" /></td>)}</tr>
              ))
            ) : data?.experts.length === 0 ? (
              <tr><td colSpan={8} className="text-center py-12 text-muted-foreground">조건에 맞는 전문가가 없습니다.</td></tr>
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
                      <span className="text-[12px] font-semibold px-2.5 py-1 rounded-full whitespace-nowrap" style={{ background: st.bg, color: st.color }}>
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
          <p className="text-muted-foreground">총 {data.total}명</p>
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
