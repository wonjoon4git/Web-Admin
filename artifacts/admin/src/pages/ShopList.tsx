import { useState } from "react";
import { Link } from "wouter";
import { useListShops, useDeleteShop, useToggleShopPublic } from "@workspace/api-client-react";
import { Plus, Search, Pencil, Trash2, X, SlidersHorizontal, ChevronUp, ChevronDown, ChevronsUpDown } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";
import { Badge } from "@/components/ui/badge";
import { useQueryClient } from "@tanstack/react-query";

const CATEGORIES = ["의류", "가방", "신발", "안경", "시계", "주얼리", "리폼"] as const;

type SortKey = "name" | "region" | "isPublic" | "createdAt";
type SortDir = "asc" | "desc";

interface Filters {
  search: string;
  category: string;
  region: string;
  isPublic: string;
  dateFrom: string;
  dateTo: string;
}

const EMPTY: Filters = { search: "", category: "", region: "", isPublic: "", dateFrom: "", dateTo: "" };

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

function SortIcon({ col, sortKey, sortDir }: { col: SortKey; sortKey: SortKey; sortDir: SortDir }) {
  if (col !== sortKey) return <ChevronsUpDown size={13} className="text-muted-foreground/40 ml-1 flex-shrink-0" />;
  return sortDir === "asc"
    ? <ChevronUp size={13} className="ml-1 flex-shrink-0" style={{ color: "hsl(var(--primary))" }} />
    : <ChevronDown size={13} className="ml-1 flex-shrink-0" style={{ color: "hsl(var(--primary))" }} />;
}

export default function ShopList() {
  const [page, setPage] = useState(1);
  const [applied, setApplied] = useState<Filters>(EMPTY);
  const [draft, setDraft] = useState<Filters>(EMPTY);
  const [sortKey, setSortKey] = useState<SortKey>("name");
  const [sortDir, setSortDir] = useState<SortDir>("asc");
  const qc = useQueryClient();

  const { data, isLoading } = useListShops({
    page, limit: 20,
    search: applied.search || undefined,
    category: applied.category || undefined,
    region: applied.region || undefined,
    isPublic: applied.isPublic === "" ? undefined : applied.isPublic === "true",
    dateFrom: applied.dateFrom || undefined,
    dateTo: applied.dateTo || undefined,
    sortBy: sortKey,
    sortDir,
  } as any);

  const { mutate: deleteShop } = useDeleteShop({
    mutation: { onSuccess: () => qc.invalidateQueries({ queryKey: ["/api/shops"] }) }
  });
  const { mutate: togglePublic } = useToggleShopPublic({
    mutation: { onSuccess: () => qc.invalidateQueries({ queryKey: ["/api/shops"] }) }
  });

  const applyFilters = () => { setApplied({ ...draft }); setPage(1); };
  const resetFilters = () => { setDraft(EMPTY); setApplied(EMPTY); setPage(1); };
  const set = (key: keyof Filters, val: string) => setDraft(d => ({ ...d, [key]: val }));

  const handleSort = (key: SortKey) => {
    if (sortKey === key) {
      setSortDir(d => d === "asc" ? "desc" : "asc");
    } else {
      setSortKey(key);
      setSortDir("asc");
    }
    setPage(1);
  };

  const handleDelete = (id: number, name: string) => {
    if (confirm(`"${name}" 업장을 삭제하시겠습니까?`)) deleteShop({ shopId: id });
  };

  const ac = activeCount(applied);
  const thClass = "cursor-pointer select-none hover:bg-muted/60 transition-colors";

  return (
    <div>
      <div className="page-header flex items-start justify-between">
        <div>
          <h1>업장 관리</h1>
          <p className="text-muted-foreground text-[13.5px] mt-1">업장 등록 및 공개 관리</p>
        </div>
        <Link href="/shops/new">
          <Button className="gap-2 rounded-xl"><Plus size={15} />업장 등록</Button>
        </Link>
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

        <div className="p-5 grid grid-cols-2 md:grid-cols-3 xl:grid-cols-6 gap-3">
          <div className="xl:col-span-2">
            <label className="filter-label">업장명 · 주소</label>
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

          <div>
            <label className="filter-label">카테고리</label>
            <select className="filter-select w-full text-[13px]" value={draft.category} onChange={e => set("category", e.target.value)}>
              <option value="">전체</option>
              {CATEGORIES.map(c => <option key={c} value={c}>{c}</option>)}
            </select>
          </div>

          <div>
            <label className="filter-label">지역</label>
            <input
              type="text"
              placeholder="지역 입력..."
              className="filter-input w-full text-[13px]"
              value={draft.region}
              onChange={e => set("region", e.target.value)}
              onKeyDown={e => e.key === "Enter" && applyFilters()}
            />
          </div>

          <div>
            <label className="filter-label">공개 여부</label>
            <select className="filter-select w-full text-[13px]" value={draft.isPublic} onChange={e => set("isPublic", e.target.value)}>
              <option value="">전체</option>
              <option value="true">공개</option>
              <option value="false">비공개</option>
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

      {/* Active filter chips */}
      {ac > 0 && (
        <div className="flex flex-wrap gap-1.5 mb-4">
          {applied.search && <FilterChip label={`검색: "${applied.search}"`} onRemove={() => { setApplied(a => ({...a, search:""})); setDraft(d => ({...d, search:""})); setPage(1); }} />}
          {applied.category && <FilterChip label={`카테고리: ${applied.category}`} onRemove={() => { setApplied(a => ({...a, category:""})); setDraft(d => ({...d, category:""})); setPage(1); }} />}
          {applied.region && <FilterChip label={`지역: ${applied.region}`} onRemove={() => { setApplied(a => ({...a, region:""})); setDraft(d => ({...d, region:""})); setPage(1); }} />}
          {applied.isPublic && <FilterChip label={applied.isPublic === "true" ? "공개" : "비공개"} onRemove={() => { setApplied(a => ({...a, isPublic:""})); setDraft(d => ({...d, isPublic:""})); setPage(1); }} />}
          {(applied.dateFrom || applied.dateTo) && <FilterChip label={`등록일: ${applied.dateFrom || "~"} ~ ${applied.dateTo || "~"}`} onRemove={() => { setApplied(a => ({...a, dateFrom:"", dateTo:""})); setDraft(d => ({...d, dateFrom:"", dateTo:""})); setPage(1); }} />}
        </div>
      )}

      <div className="admin-table-wrap">
        <table>
          <thead>
            <tr>
              <th className={thClass} onClick={() => handleSort("name")}>
                <span className="inline-flex items-center">업장명 <SortIcon col="name" sortKey={sortKey} sortDir={sortDir} /></span>
              </th>
              <th>주소</th>
              <th>카테고리</th>
              <th className={thClass} onClick={() => handleSort("region")}>
                <span className="inline-flex items-center">지역 <SortIcon col="region" sortKey={sortKey} sortDir={sortDir} /></span>
              </th>
              <th className={`text-center ${thClass}`} onClick={() => handleSort("isPublic")}>
                <span className="inline-flex items-center justify-center">공개 <SortIcon col="isPublic" sortKey={sortKey} sortDir={sortDir} /></span>
              </th>
              <th className={thClass} onClick={() => handleSort("createdAt")}>
                <span className="inline-flex items-center">등록일 <SortIcon col="createdAt" sortKey={sortKey} sortDir={sortDir} /></span>
              </th>
              <th>액션</th>
            </tr>
          </thead>
          <tbody>
            {isLoading ? (
              Array.from({ length: 5 }).map((_, i) => (
                <tr key={i}>{Array.from({ length: 7 }).map((_, j) => <td key={j}><div className="h-4 bg-muted rounded animate-pulse" /></td>)}</tr>
              ))
            ) : data?.shops.length === 0 ? (
              <tr><td colSpan={7} className="text-center py-12 text-muted-foreground">조건에 맞는 업장이 없습니다.</td></tr>
            ) : (
              data?.shops.map(shop => (
                <tr key={shop.id}>
                  <td className="font-medium">
                    <Link href={`/shops/${shop.id}`} className="hover:text-primary hover:underline">{shop.name}</Link>
                  </td>
                  <td className="text-muted-foreground max-w-[180px] truncate">{shop.address}</td>
                  <td>
                    <div className="flex flex-wrap gap-1">
                      {shop.categories.slice(0, 2).map(c => (
                        <Badge key={c} variant="secondary" className="text-xs rounded-full">{c}</Badge>
                      ))}
                      {shop.categories.length > 2 && <Badge variant="secondary" className="text-xs rounded-full">+{shop.categories.length - 2}</Badge>}
                    </div>
                  </td>
                  <td className="text-muted-foreground">{shop.region || "-"}</td>
                  <td className="text-center">
                    <Switch checked={shop.isPublic} onCheckedChange={() => togglePublic({ shopId: shop.id })} />
                  </td>
                  <td className="text-muted-foreground whitespace-nowrap">{new Date(shop.createdAt).toLocaleDateString("ko-KR")}</td>
                  <td>
                    <div className="flex items-center justify-end gap-1.5">
                      <Link href={`/shops/${shop.id}/edit`}>
                        <Button variant="ghost" size="sm" className="h-8 w-8 p-0 rounded-lg"><Pencil size={14} /></Button>
                      </Link>
                      <Button variant="ghost" size="sm" className="h-8 w-8 p-0 rounded-lg text-destructive hover:text-destructive" onClick={() => handleDelete(shop.id, shop.name)}>
                        <Trash2 size={14} />
                      </Button>
                    </div>
                  </td>
                </tr>
              ))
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
