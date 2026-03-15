import { useState, useEffect, useRef } from "react";
import { useParams, Link, useLocation } from "wouter";
import { Star, MapPin, Search, ShoppingCart, SlidersHorizontal, ChevronDown, X, Check } from "lucide-react";
import { apiFetch } from "@/lib/api";
import { CATEGORIES, CATEGORY_FILTER_OPTIONS } from "@/lib/constants";
import BackHeader from "@/components/BackHeader";
import { useCart } from "@/lib/cart";

interface Shop {
  id: number;
  name: string;
  address: string | null;
  categories: string[];
  averageRating: number | null;
  reviewCount: number | null;
}

const SORT_OPTIONS = [
  { key: "default", label: "기본순" },
  { key: "rating", label: "평점순" },
  { key: "reviews", label: "리뷰많은순" },
  { key: "name", label: "이름순" },
] as const;

type SortKey = (typeof SORT_OPTIONS)[number]["key"];

export default function CategoryShops() {
  const params = useParams<{ categoryId: string }>();
  const [, setLocation] = useLocation();
  const { itemCount: cartItemCount } = useCart();
  const [shops, setShops] = useState<Shop[]>([]);
  const [loading, setLoading] = useState(true);
  const [activeCat, setActiveCat] = useState(params.categoryId);
  const [showFilter, setShowFilter] = useState(false);
  const [selectedFilters, setSelectedFilters] = useState<string[]>([]);
  const [appliedFilters, setAppliedFilters] = useState<string[]>([]);
  const [deliveryMethod, setDeliveryMethod] = useState<"visit" | "delivery">("visit");
  const [appliedDeliveryMethod, setAppliedDeliveryMethod] = useState<"visit" | "delivery">("visit");
  const [instantDiscount, setInstantDiscount] = useState(false);
  const [appliedInstantDiscount, setAppliedInstantDiscount] = useState(false);
  const [sortKey, setSortKey] = useState<SortKey>("default");
  const [showSortMenu, setShowSortMenu] = useState(false);
  const scrollRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (params.categoryId && params.categoryId !== activeCat) {
      setActiveCat(params.categoryId);
      setSelectedFilters([]);
      setAppliedFilters([]);
    }
  }, [params.categoryId]);

  useEffect(() => {
    setLoading(true);
    const categoryLabel = CATEGORIES.find((c) => c.id === activeCat)?.label || activeCat;
    const url = new URL("/api/app/shops", window.location.origin);
    url.searchParams.set("category", categoryLabel);
    for (const svc of appliedFilters) {
      url.searchParams.append("services", svc);
    }
    apiFetch<{ shops: Shop[] }>(`/shops?${url.searchParams.toString()}`)
      .then((data) => setShops(data.shops))
      .catch(() => {})
      .finally(() => setLoading(false));
  }, [activeCat, appliedFilters]);

  const toggleFilter = (f: string) => {
    setSelectedFilters((prev) =>
      prev.includes(f) ? prev.filter((x) => x !== f) : [...prev, f]
    );
  };

  const activeFilterCount = appliedFilters.length + (appliedInstantDiscount ? 1 : 0);

  const sortedShops = [...shops].sort((a, b) => {
    switch (sortKey) {
      case "rating":
        return (Number(b.averageRating) || 0) - (Number(a.averageRating) || 0);
      case "reviews":
        return (Number(b.reviewCount) || 0) - (Number(a.reviewCount) || 0);
      case "name":
        return a.name.localeCompare(b.name, "ko");
      default:
        return 0;
    }
  });

  const currentSortLabel = SORT_OPTIONS.find((o) => o.key === sortKey)?.label || "기본순";

  return (
    <div className="bg-white min-h-screen">
      <div className="sticky top-0 z-40 bg-white">
        <div className="flex items-center justify-between h-12 px-4">
          <div className="flex items-center gap-2">
            <button onClick={() => window.history.length > 1 ? window.history.back() : setLocation("/")} className="p-1 -ml-1">
              <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <path d="M19 12H5M12 19l-7-7 7-7" />
              </svg>
            </button>
            <h1 className="text-base font-semibold">수선/수리</h1>
          </div>
          <div className="flex items-center gap-3">
            <button onClick={() => setLocation("/search")} className="text-gray-600"><Search size={20} /></button>
            <button onClick={() => setLocation("/cart")} className="relative text-gray-600">
              <ShoppingCart size={20} />
              {cartItemCount > 0 && (
                <span className="absolute -top-1 -right-1 bg-[#00C471] text-white text-[10px] font-bold w-4 h-4 flex items-center justify-center rounded-full">
                  {cartItemCount}
                </span>
              )}
            </button>
          </div>
        </div>

        <div className="px-4 pb-1">
          <button className="flex items-center gap-1 text-sm text-gray-600">
            영등포구 은행로 54 <ChevronDown size={14} />
          </button>
        </div>

        <div ref={scrollRef} className="flex gap-4 px-4 pt-2 pb-2 overflow-x-auto scrollbar-hide border-b border-gray-100">
          {CATEGORIES.map((cat) => (
            <button
              key={cat.id}
              onClick={() => { setActiveCat(cat.id); setSelectedFilters([]); setAppliedFilters([]); }}
              className={`shrink-0 pb-2 text-sm font-medium transition relative ${
                activeCat === cat.id ? "text-[#00C471]" : "text-gray-400"
              }`}
            >
              {cat.label}
              {activeCat === cat.id && (
                <div className="absolute bottom-0 left-0 right-0 h-0.5 bg-[#00C471] rounded-full" />
              )}
            </button>
          ))}
        </div>
      </div>

      <div className="flex items-center justify-between px-4 py-3">
        <label className="flex items-center gap-2 text-sm text-gray-600">
          <input
            type="checkbox"
            checked={instantDiscount}
            onChange={(e) => setInstantDiscount(e.target.checked)}
            className="w-4 h-4 accent-[#00C471]"
          />
          <span className="text-yellow-500">⚡</span> 즉시할인
        </label>
        <div className="flex items-center gap-2">
          <button
            onClick={() => setShowFilter(true)}
            className={`flex items-center gap-1 border rounded-full px-3 py-1.5 text-xs ${
              activeFilterCount > 0 ? "border-[#00C471] text-[#00C471] bg-[#E8F8EF]" : "border-gray-300 text-gray-600"
            }`}
          >
            필터{activeFilterCount > 0 && ` (${activeFilterCount})`} <SlidersHorizontal size={12} />
          </button>
          <div className="relative">
            <button
              onClick={() => setShowSortMenu(!showSortMenu)}
              className={`flex items-center gap-1 border rounded-full px-3 py-1.5 text-xs ${
                sortKey !== "default" ? "border-[#00C471] text-[#00C471] bg-[#E8F8EF]" : "border-gray-300 text-gray-600"
              }`}
            >
              {currentSortLabel} <ChevronDown size={12} />
            </button>
            {showSortMenu && (
              <>
                <div className="fixed inset-0 z-30" onClick={() => setShowSortMenu(false)} />
                <div className="absolute right-0 top-full mt-1 bg-white border border-gray-200 rounded-xl shadow-lg z-40 py-1 min-w-[120px]">
                  {SORT_OPTIONS.map((opt) => (
                    <button
                      key={opt.key}
                      onClick={() => {
                        setSortKey(opt.key);
                        setShowSortMenu(false);
                      }}
                      className={`w-full text-left px-4 py-2.5 text-sm ${
                        sortKey === opt.key
                          ? "text-[#00C471] font-semibold bg-[#E8F8EF]"
                          : "text-gray-700 hover:bg-gray-50"
                      }`}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
              </>
            )}
          </div>
        </div>
      </div>

      {loading ? (
        <div className="flex justify-center py-12">
          <div className="w-6 h-6 border-2 border-[#00C471] border-t-transparent rounded-full animate-spin" />
        </div>
      ) : sortedShops.length === 0 ? (
        <div className="text-center py-16 text-gray-400 text-sm">
          {appliedFilters.length > 0 ? "선택한 서비스를 제공하는 수선집이 없습니다." : "해당 카테고리의 수선집이 없습니다."}
        </div>
      ) : (
        <div className="px-4 space-y-4 pb-4">
          {sortedShops.map((shop) => (
            <Link key={shop.id} href={`/shop/${shop.id}`}>
              <div className="border-b border-gray-100 pb-4">
                <div className="flex gap-2 mb-3 overflow-x-auto">
                  {[1, 2, 3].map((i) => (
                    <div key={i} className="w-28 h-28 bg-gray-100 rounded-lg shrink-0" />
                  ))}
                </div>
                <div className="flex items-start gap-3">
                  <div className="w-10 h-10 bg-gray-200 rounded-full shrink-0" />
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center justify-between">
                      <h3 className="font-semibold text-gray-900 truncate">{shop.name}</h3>
                      {shop.averageRating != null && Number(shop.averageRating) > 0 && (
                        <div className="flex items-center gap-1 shrink-0 ml-2">
                          <Star size={14} className="text-[#00C471] fill-[#00C471]" />
                          <span className="text-sm font-medium">
                            {Number(shop.averageRating).toFixed(1)}
                          </span>
                          {shop.reviewCount != null && (
                            <span className="text-xs text-gray-400">({shop.reviewCount})</span>
                          )}
                        </div>
                      )}
                    </div>
                    {shop.address && (
                      <div className="flex items-center gap-1 mt-0.5 text-xs text-gray-500">
                        <MapPin size={10} />
                        <span className="truncate">{shop.address}</span>
                      </div>
                    )}
                    {shop.categories?.length > 0 && (
                      <div className="flex flex-wrap gap-1.5 mt-2">
                        {shop.categories.slice(0, 3).map((cat) => (
                          <span key={cat} className="text-[11px] bg-[#E8F8EF] text-[#00C471] px-2.5 py-0.5 rounded-full font-medium">
                            {CATEGORIES.find((c) => c.id === cat)?.label || cat}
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
      )}

      {showFilter && (
        <div className="fixed inset-0 z-50 flex items-end justify-center">
          <div className="absolute inset-0 bg-black/40" onClick={() => setShowFilter(false)} />
          <div className="relative bg-white w-full max-w-[430px] rounded-t-2xl max-h-[85vh] overflow-y-auto">
            <div className="flex items-center justify-between px-5 py-4 border-b border-gray-100">
              <span className="text-base font-bold">필터</span>
              <button onClick={() => setShowFilter(false)}>
                <X size={22} className="text-gray-500" />
              </button>
            </div>
            <div className="px-5 py-5">
              <h3 className="text-lg font-bold mb-1">
                필요한 서비스를 <span className="underline">모두</span> 선택해주세요
              </h3>
              <p className="text-sm text-gray-500 mb-4">제공서비스</p>
              <div className="grid grid-cols-2 gap-3">
                {(CATEGORY_FILTER_OPTIONS[activeCat] ?? []).map((opt) => (
                  <label key={opt} className="flex items-center gap-2 py-2">
                    <div
                      className={`w-5 h-5 rounded flex items-center justify-center shrink-0 ${
                        selectedFilters.includes(opt)
                          ? "bg-[#00C471]"
                          : "border border-gray-300"
                      }`}
                      onClick={() => toggleFilter(opt)}
                    >
                      {selectedFilters.includes(opt) && <Check size={14} className="text-white" />}
                    </div>
                    <span className="text-sm text-gray-700">{opt}</span>
                  </label>
                ))}
              </div>

              <div className="mt-8">
                <p className="text-sm font-semibold text-gray-700 mb-3">수령 방식</p>
                <div className="flex gap-6">
                  <label className="flex items-center gap-2">
                    <div
                      className={`w-5 h-5 rounded flex items-center justify-center ${
                        deliveryMethod === "visit" ? "bg-[#00C471]" : "border border-gray-300"
                      }`}
                      onClick={() => setDeliveryMethod("visit")}
                    >
                      {deliveryMethod === "visit" && <Check size={14} className="text-white" />}
                    </div>
                    <span className="text-sm">방문</span>
                  </label>
                  <label className="flex items-center gap-2">
                    <div
                      className={`w-5 h-5 rounded flex items-center justify-center ${
                        deliveryMethod === "delivery" ? "bg-[#00C471]" : "border border-gray-300"
                      }`}
                      onClick={() => setDeliveryMethod("delivery")}
                    >
                      {deliveryMethod === "delivery" && <Check size={14} className="text-white" />}
                    </div>
                    <span className="text-sm">배달</span>
                  </label>
                </div>
              </div>
            </div>
            <div className="flex gap-3 px-5 py-4 border-t border-gray-100">
              <button
                onClick={() => {
                  setSelectedFilters([]);
                  setDeliveryMethod("visit");
                }}
                className="flex-1 py-3 rounded-xl border border-[#00C471] text-[#00C471] font-semibold text-sm"
              >
                전체 선택 해제
              </button>
              <button
                onClick={() => {
                  setAppliedFilters([...selectedFilters]);
                  setAppliedDeliveryMethod(deliveryMethod);
                  setAppliedInstantDiscount(instantDiscount);
                  setShowFilter(false);
                }}
                className="flex-[2] py-3 rounded-xl bg-[#00C471] text-white font-semibold text-sm"
              >
                적용하기
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
