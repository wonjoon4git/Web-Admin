import { useState } from "react";
import { Link } from "wouter";
import { useListShops, useDeleteShop, useToggleShopPublic } from "@workspace/api-client-react";
import { Plus, Search, Pencil, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";
import { Badge } from "@/components/ui/badge";
import { useQueryClient } from "@tanstack/react-query";

export default function ShopList() {
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState("");
  const [isPublicFilter, setIsPublicFilter] = useState("");
  const [searchInput, setSearchInput] = useState("");

  const qc = useQueryClient();

  const { data, isLoading } = useListShops({
    page, limit: 20,
    search: search || undefined,
    isPublic: isPublicFilter === "" ? undefined : isPublicFilter === "true",
  });

  const { mutate: deleteShop } = useDeleteShop({
    mutation: { onSuccess: () => qc.invalidateQueries({ queryKey: ["/api/shops"] }) }
  });

  const { mutate: togglePublic } = useToggleShopPublic({
    mutation: { onSuccess: () => qc.invalidateQueries({ queryKey: ["/api/shops"] }) }
  });

  const handleSearch = (e: React.FormEvent) => {
    e.preventDefault();
    setSearch(searchInput);
    setPage(1);
  };

  const handleDelete = (id: number, name: string) => {
    if (confirm(`"${name}" 업장을 삭제하시겠습니까?`)) {
      deleteShop({ shopId: id });
    }
  };

  return (
    <div>
      <div className="flex items-center justify-between mb-6">
        <div>
          <h1 className="text-2xl font-bold">업장 관리</h1>
          <p className="text-muted-foreground mt-1">업장 등록 및 공개 관리</p>
        </div>
        <Link href="/shops/new">
          <Button className="gap-2"><Plus size={16} />업장 등록</Button>
        </Link>
      </div>

      {/* Filters */}
      <div className="flex gap-3 mb-4">
        <form onSubmit={handleSearch} className="flex gap-2 flex-1">
          <div className="relative flex-1 max-w-sm">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" size={16} />
            <input
              type="search"
              placeholder="업장명, 주소 검색..."
              className="w-full pl-9 pr-4 py-2 text-sm border border-input rounded-md bg-background focus:outline-none focus:ring-2 focus:ring-ring"
              value={searchInput}
              onChange={e => setSearchInput(e.target.value)}
            />
          </div>
          <Button type="submit" variant="secondary" size="sm">검색</Button>
        </form>
        <select
          className="text-sm border border-input rounded-md px-3 py-2 bg-background focus:outline-none focus:ring-2 focus:ring-ring"
          value={isPublicFilter}
          onChange={e => { setIsPublicFilter(e.target.value); setPage(1); }}
        >
          <option value="">전체</option>
          <option value="true">공개</option>
          <option value="false">비공개</option>
        </select>
      </div>

      {/* Table */}
      <div className="bg-card border border-border rounded-lg overflow-hidden">
        <table className="w-full text-sm">
          <thead className="bg-muted/50 border-b border-border">
            <tr>
              <th className="text-left px-4 py-3 font-medium text-muted-foreground">업장명</th>
              <th className="text-left px-4 py-3 font-medium text-muted-foreground">주소</th>
              <th className="text-left px-4 py-3 font-medium text-muted-foreground">카테고리</th>
              <th className="text-left px-4 py-3 font-medium text-muted-foreground">지역</th>
              <th className="text-center px-4 py-3 font-medium text-muted-foreground">공개</th>
              <th className="text-left px-4 py-3 font-medium text-muted-foreground">등록일</th>
              <th className="text-right px-4 py-3 font-medium text-muted-foreground">액션</th>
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
            ) : data?.shops.length === 0 ? (
              <tr><td colSpan={7} className="text-center py-12 text-muted-foreground">업장이 없습니다.</td></tr>
            ) : (
              data?.shops.map(shop => (
                <tr key={shop.id} className="border-b border-border hover:bg-muted/30 transition-colors">
                  <td className="px-4 py-3 font-medium">{shop.name}</td>
                  <td className="px-4 py-3 text-muted-foreground max-w-[200px] truncate">{shop.address}</td>
                  <td className="px-4 py-3">
                    <div className="flex flex-wrap gap-1">
                      {shop.categories.slice(0, 2).map(c => (
                        <Badge key={c} variant="secondary" className="text-xs">{c}</Badge>
                      ))}
                      {shop.categories.length > 2 && <Badge variant="secondary" className="text-xs">+{shop.categories.length - 2}</Badge>}
                    </div>
                  </td>
                  <td className="px-4 py-3 text-muted-foreground">{shop.region || "-"}</td>
                  <td className="px-4 py-3 text-center">
                    <Switch
                      checked={shop.isPublic}
                      onCheckedChange={() => togglePublic({ shopId: shop.id })}
                    />
                  </td>
                  <td className="px-4 py-3 text-muted-foreground">
                    {new Date(shop.createdAt).toLocaleDateString("ko-KR")}
                  </td>
                  <td className="px-4 py-3">
                    <div className="flex items-center justify-end gap-2">
                      <Link href={`/shops/${shop.id}/edit`}>
                        <Button variant="ghost" size="sm" className="h-8 w-8 p-0"><Pencil size={14} /></Button>
                      </Link>
                      <Button
                        variant="ghost"
                        size="sm"
                        className="h-8 w-8 p-0 text-destructive hover:text-destructive"
                        onClick={() => handleDelete(shop.id, shop.name)}
                      >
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

      {/* Pagination */}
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
    </div>
  );
}
