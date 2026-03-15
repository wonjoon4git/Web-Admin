import { useState, useEffect } from "react";
import { Link } from "wouter";
import { Search, ChevronRight, Star } from "lucide-react";
import { apiFetch } from "@/lib/api";
import { CATEGORIES } from "@/lib/constants";
import { Input } from "@/components/ui/input";

interface Shop {
  id: number;
  name: string;
  address: string | null;
  phone: string | null;
  description: string | null;
  categories: string[];
  averageRating: number | null;
  reviewCount: number | null;
}

export default function Home() {
  const [shops, setShops] = useState<Shop[]>([]);
  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    apiFetch<{ shops: Shop[] }>("/shops")
      .then((data) => setShops(data.shops))
      .catch(() => {})
      .finally(() => setLoading(false));
  }, []);

  const filtered = shops.filter(
    (s) =>
      !search ||
      s.name.toLowerCase().includes(search.toLowerCase()) ||
      s.address?.toLowerCase().includes(search.toLowerCase()),
  );

  return (
    <div className="bg-white min-h-screen">
      <div className="px-4 pt-12 pb-4">
        <h1 className="text-2xl font-bold text-gray-900">수선집</h1>
        <p className="text-sm text-gray-500 mt-1">내 주변 수선 전문가를 찾아보세요</p>
      </div>

      <div className="px-4 mb-4">
        <div className="relative">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" size={18} />
          <Input
            placeholder="수선집 검색..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="pl-10"
          />
        </div>
      </div>

      <div className="px-4 mb-6">
        <div className="grid grid-cols-4 gap-3">
          {CATEGORIES.map((cat) => (
            <Link
              key={cat.id}
              href={`/category/${cat.id}`}
              className="flex flex-col items-center gap-1 py-3 px-1 rounded-xl bg-gray-50 hover:bg-gray-100 transition"
            >
              <span className="text-2xl">{cat.icon}</span>
              <span className="text-[11px] text-gray-700 font-medium text-center leading-tight">
                {cat.label}
              </span>
            </Link>
          ))}
        </div>
      </div>

      <div className="px-4">
        <div className="flex items-center justify-between mb-3">
          <h2 className="text-lg font-bold text-gray-900">수선집 목록</h2>
          <span className="text-xs text-gray-400">{filtered.length}개</span>
        </div>

        {loading ? (
          <div className="flex justify-center py-12">
            <div className="w-6 h-6 border-2 border-blue-600 border-t-transparent rounded-full animate-spin" />
          </div>
        ) : filtered.length === 0 ? (
          <div className="text-center py-12 text-gray-400 text-sm">
            등록된 수선집이 없습니다.
          </div>
        ) : (
          <div className="space-y-3 pb-4">
            {filtered.map((shop) => (
              <Link key={shop.id} href={`/shop/${shop.id}`}>
                <div className="border border-gray-100 rounded-xl p-4 hover:shadow-sm transition">
                  <div className="flex items-start justify-between">
                    <div className="flex-1 min-w-0">
                      <h3 className="font-semibold text-gray-900 truncate">{shop.name}</h3>
                      {shop.address && (
                        <p className="text-xs text-gray-500 mt-0.5 truncate">{shop.address}</p>
                      )}
                      {shop.categories?.length > 0 && (
                        <div className="flex flex-wrap gap-1 mt-1.5">
                          {shop.categories.slice(0, 2).map((cat) => (
                            <span key={cat} className="text-[10px] bg-blue-50 text-blue-600 px-2 py-0.5 rounded-full">
                              {CATEGORIES.find((c) => c.id === cat)?.label || cat}
                            </span>
                          ))}
                        </div>
                      )}
                    </div>
                    <div className="flex items-center gap-1 ml-2 shrink-0">
                      {shop.averageRating != null && Number(shop.averageRating) > 0 && (
                        <>
                          <Star size={14} className="text-yellow-400 fill-yellow-400" />
                          <span className="text-sm font-medium text-gray-700">
                            {Number(shop.averageRating).toFixed(1)}
                          </span>
                        </>
                      )}
                      <ChevronRight size={16} className="text-gray-300 ml-1" />
                    </div>
                  </div>
                </div>
              </Link>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
