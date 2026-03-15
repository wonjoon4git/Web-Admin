import { useState, useEffect, useCallback } from "react";
import { Link } from "wouter";
import { Search as SearchIcon, Star, MapPin, ArrowLeft } from "lucide-react";
import { useLocation } from "wouter";
import { apiFetch } from "@/lib/api";
import { CATEGORIES } from "@/lib/constants";

interface Shop {
  id: number;
  name: string;
  address: string | null;
  categories: string[];
  averageRating: number | null;
  reviewCount: number | null;
}

interface Expert {
  id: number;
  name: string;
  specialties: string[];
  profileImageUrl: string | null;
  shop: { id: number; name: string } | null;
}

export default function SearchPage() {
  const [, setLocation] = useLocation();
  const [query, setQuery] = useState("");
  const [shops, setShops] = useState<Shop[]>([]);
  const [experts, setExperts] = useState<Expert[]>([]);
  const [loading, setLoading] = useState(false);
  const [searched, setSearched] = useState(false);

  const doSearch = useCallback(async (q: string) => {
    if (!q.trim()) {
      setShops([]);
      setExperts([]);
      setSearched(false);
      return;
    }
    setLoading(true);
    setSearched(true);
    try {
      const [shopResult, expertResult] = await Promise.allSettled([
        apiFetch<{ shops: Shop[] }>(`/shops?search=${encodeURIComponent(q)}`),
        apiFetch<{ experts: Expert[] }>(`/experts?search=${encodeURIComponent(q)}`),
      ]);
      setShops(shopResult.status === "fulfilled" ? shopResult.value.shops ?? [] : []);
      setExperts(expertResult.status === "fulfilled" ? expertResult.value.experts ?? [] : []);
    } catch {
      setShops([]);
      setExperts([]);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    const timer = setTimeout(() => doSearch(query), 300);
    return () => clearTimeout(timer);
  }, [query, doSearch]);

  const totalResults = shops.length + experts.length;

  return (
    <div className="bg-white min-h-screen">
      <div className="sticky top-0 z-40 bg-white border-b border-gray-100">
        <div className="flex items-center gap-2 h-12 px-4">
          <button
            onClick={() =>
              window.history.length > 1
                ? window.history.back()
                : setLocation("/")
            }
            className="p-1 -ml-1 shrink-0"
          >
            <ArrowLeft size={22} />
          </button>
          <div className="relative flex-1">
            <SearchIcon
              className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400"
              size={16}
            />
            <input
              autoFocus
              placeholder="업장명, 전문가명으로 검색"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              className="w-full bg-gray-100 rounded-full pl-9 pr-4 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-[#00C471]"
            />
          </div>
        </div>
      </div>

      {loading ? (
        <div className="flex justify-center py-12">
          <div className="w-6 h-6 border-2 border-[#00C471] border-t-transparent rounded-full animate-spin" />
        </div>
      ) : !searched ? (
        <div className="px-4 py-8 text-center text-sm text-gray-400">
          검색어를 입력해주세요.
        </div>
      ) : totalResults === 0 ? (
        <div className="px-4 py-12 text-center text-sm text-gray-400">
          검색 결과가 없습니다.
        </div>
      ) : (
        <div className="px-4 py-4">
          {shops.length > 0 && (
            <div className="mb-6">
              <h3 className="text-sm font-bold text-gray-900 mb-3">
                업장 ({shops.length})
              </h3>
              <div className="space-y-3">
                {shops.map((shop) => (
                  <Link key={shop.id} href={`/shop/${shop.id}`}>
                    <div className="border border-gray-100 rounded-xl p-4 hover:shadow-sm transition">
                      <div className="flex items-start justify-between">
                        <div className="flex-1 min-w-0">
                          <h4 className="font-semibold text-gray-900 truncate">
                            {shop.name}
                          </h4>
                          {shop.address && (
                            <p className="text-xs text-gray-500 mt-0.5 truncate flex items-center gap-0.5">
                              <MapPin size={10} /> {shop.address}
                            </p>
                          )}
                          {shop.categories?.length > 0 && (
                            <div className="flex flex-wrap gap-1 mt-1.5">
                              {shop.categories.slice(0, 3).map((cat) => (
                                <span
                                  key={cat}
                                  className="text-[10px] bg-[#E8F8EF] text-[#00C471] px-2 py-0.5 rounded-full"
                                >
                                  {CATEGORIES.find((c) => c.id === cat)?.label ||
                                    cat}
                                </span>
                              ))}
                            </div>
                          )}
                        </div>
                        {shop.averageRating != null &&
                          Number(shop.averageRating) > 0 && (
                            <div className="flex items-center gap-1 ml-2 shrink-0">
                              <Star
                                size={14}
                                className="text-[#00C471] fill-[#00C471]"
                              />
                              <span className="text-sm font-medium text-gray-700">
                                {Number(shop.averageRating).toFixed(1)}
                              </span>
                            </div>
                          )}
                      </div>
                    </div>
                  </Link>
                ))}
              </div>
            </div>
          )}

          {experts.length > 0 && (
            <div>
              <h3 className="text-sm font-bold text-gray-900 mb-3">
                전문가 ({experts.length})
              </h3>
              <div className="space-y-3">
                {experts.map((expert) => (
                  <Link key={expert.id} href={`/expert/${expert.id}`}>
                    <div className="border border-gray-100 rounded-xl p-4 hover:shadow-sm transition">
                      <div className="flex items-center gap-3">
                        <div className="w-12 h-12 bg-gray-100 rounded-full flex items-center justify-center shrink-0">
                          <span className="text-gray-500 font-semibold">
                            {expert.name.charAt(0)}
                          </span>
                        </div>
                        <div className="flex-1 min-w-0">
                          <h4 className="font-semibold text-gray-900 truncate">
                            {expert.name}
                          </h4>
                          {expert.shop && (
                            <p className="text-xs text-[#00C471] mt-0.5">
                              {expert.shop.name}
                            </p>
                          )}
                          {expert.specialties?.length > 0 && (
                            <div className="flex flex-wrap gap-1 mt-1">
                              {expert.specialties.slice(0, 3).map((s) => (
                                <span
                                  key={s}
                                  className="text-[10px] bg-[#E8F8EF] text-[#00C471] px-2 py-0.5 rounded-full"
                                >
                                  {s}
                                </span>
                              ))}
                            </div>
                          )}
                        </div>
                      </div>
                    </div>
                  </Link>
                ))}
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
