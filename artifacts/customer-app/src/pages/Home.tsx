import { useState, useEffect } from "react";
import { Link, useLocation } from "wouter";
import { Search, ChevronDown, Star, SlidersHorizontal, Bell, ShoppingCart } from "lucide-react";
import { apiFetch } from "@/lib/api";
import { CATEGORIES } from "@/lib/constants";
import { useCart } from "@/lib/cart";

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

interface Review {
  id: number;
  userName: string;
  rating: number;
  content: string | null;
  shopName?: string;
  category?: string;
}

const REVIEW_CATEGORIES = ["의류", "가방", "신발", "안경", "시계", "주얼리", "리폼"];

const DEFAULT_ADDRESS = "영등포구 은행로 54";

function getSelectedAddress(): string {
  return localStorage.getItem("selected_address") || DEFAULT_ADDRESS;
}

export default function Home() {
  const [, setLocation] = useLocation();
  const { itemCount: cartItemCount } = useCart();
  const [shops, setShops] = useState<Shop[]>([]);
  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState<"repair" | "laundry">("repair");
  const [reviewCat, setReviewCat] = useState("의류");
  const [reviews, setReviews] = useState<Review[]>([]);
  const [currentAddress, setCurrentAddress] = useState(getSelectedAddress);

  useEffect(() => {
    const handleFocus = () => setCurrentAddress(getSelectedAddress());
    window.addEventListener("focus", handleFocus);
    return () => window.removeEventListener("focus", handleFocus);
  }, []);

  useEffect(() => {
    apiFetch<{ shops: Shop[] }>("/shops")
      .then((data) => {
        setShops(data.shops);
        const mockReviews: Review[] = data.shops.slice(0, 5).map((s, i) => ({
          id: i,
          userName: `고객${i + 1}`,
          rating: 5,
          content: `${s.name}에서 수선 받았는데 정말 만족합니다!`,
          shopName: s.name,
          category: s.categories?.[0] || "clothing",
        }));
        setReviews(mockReviews);
      })
      .catch(() => {})
      .finally(() => setLoading(false));
  }, []);

  const filtered = shops.filter(
    (s) =>
      !search ||
      s.name.toLowerCase().includes(search.toLowerCase()) ||
      s.address?.toLowerCase().includes(search.toLowerCase()),
  );

  const categoryGrid = [
    { id: "clothing", label: "의류", size: "large-left" },
    { id: "bags", label: "가방", size: "medium-right-top" },
    { id: "shoes", label: "신발", size: "medium-right-bottom" },
    { id: "glasses", label: "안경", size: "small" },
    { id: "watches", label: "시계", size: "small" },
    { id: "jewelry", label: "주얼리", size: "small" },
    { id: "reform", label: "리폼", size: "small" },
  ];

  return (
    <div className="bg-white min-h-screen">
      <div className="px-4 pt-12 pb-2">
        <div className="flex items-center justify-between">
          <button
            onClick={() => setLocation("/my/addresses")}
            className="flex items-center gap-1 text-base font-semibold text-gray-900"
          >
            {currentAddress} <ChevronDown size={16} className="text-gray-500" />
          </button>
          <div className="flex items-center gap-3">
            <button onClick={() => setLocation("/search")} className="text-gray-600"><Search size={20} /></button>
            <button className="text-gray-600"><Bell size={20} /></button>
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
      </div>

      <div className="px-4 py-3">
        <div className="relative">
          <Search className="absolute left-4 top-1/2 -translate-y-1/2 text-gray-400" size={18} />
          <input
            placeholder="어떤 내용을 찾으시나요?"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="w-full bg-gray-100 rounded-full pl-11 pr-4 py-3 text-sm focus:outline-none focus:ring-2 focus:ring-[#00C471]"
          />
        </div>
      </div>

      <div className="flex justify-center gap-2 py-2">
        <button
          onClick={() => setActiveTab("repair")}
          className={`px-6 py-2 rounded-full text-sm font-semibold transition ${
            activeTab === "repair"
              ? "bg-[#00C471] text-white"
              : "text-gray-500"
          }`}
        >
          수선/수리
        </button>
        <button
          onClick={() => setActiveTab("laundry")}
          className={`px-6 py-2 rounded-full text-sm font-semibold transition ${
            activeTab === "laundry"
              ? "bg-[#00C471] text-white"
              : "text-gray-500"
          }`}
        >
          세탁
        </button>
      </div>

      {search ? (
        <div className="px-4 py-4">
          <h2 className="text-lg font-bold text-gray-900 mb-3">검색 결과 ({filtered.length})</h2>
          {loading ? (
            <div className="flex justify-center py-12">
              <div className="w-6 h-6 border-2 border-[#00C471] border-t-transparent rounded-full animate-spin" />
            </div>
          ) : filtered.length === 0 ? (
            <div className="text-center py-12 text-gray-400 text-sm">검색 결과가 없습니다.</div>
          ) : (
            <div className="space-y-3">
              {filtered.map((shop) => (
                <Link key={shop.id} href={`/shop/${shop.id}`}>
                  <div className="border border-gray-100 rounded-xl p-4 hover:shadow-sm transition">
                    <div className="flex items-start justify-between">
                      <div className="flex-1 min-w-0">
                        <h3 className="font-semibold text-gray-900 truncate">{shop.name}</h3>
                        {shop.address && <p className="text-xs text-gray-500 mt-0.5 truncate">{shop.address}</p>}
                        {shop.categories?.length > 0 && (
                          <div className="flex flex-wrap gap-1 mt-1.5">
                            {shop.categories.slice(0, 3).map((cat) => (
                              <span key={cat} className="text-[10px] bg-[#E8F8EF] text-[#00C471] px-2 py-0.5 rounded-full">
                                {CATEGORIES.find((c) => c.id === cat)?.label || cat}
                              </span>
                            ))}
                          </div>
                        )}
                      </div>
                      {shop.averageRating != null && Number(shop.averageRating) > 0 && (
                        <div className="flex items-center gap-1 ml-2 shrink-0">
                          <Star size={14} className="text-[#00C471] fill-[#00C471]" />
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
          )}
        </div>
      ) : (
        <>
          <div className="px-4 py-4">
            <div className="grid grid-cols-4 grid-rows-3 gap-2" style={{ height: 280 }}>
              <Link
                href="/category/clothing"
                className="col-span-2 row-span-2 bg-gray-50 rounded-2xl p-4 flex flex-col justify-between"
              >
                <span className="text-base font-bold text-gray-900">의류</span>
                <div className="flex justify-center">
                  <span className="text-5xl">👔</span>
                </div>
              </Link>

              <Link
                href="/category/bags"
                className="col-span-2 row-span-1 bg-gray-50 rounded-2xl p-3 flex items-center justify-between"
              >
                <span className="text-base font-bold text-gray-900">가방</span>
                <span className="text-3xl">👜</span>
              </Link>

              <Link
                href="/category/shoes"
                className="col-span-2 row-span-1 bg-gray-50 rounded-2xl p-3 flex items-center justify-between"
              >
                <span className="text-base font-bold text-gray-900">신발</span>
                <span className="text-3xl">👞</span>
              </Link>

              {categoryGrid.filter(c => c.size === "small").map((cat) => (
                <Link
                  key={cat.id}
                  href={`/category/${cat.id}`}
                  className="col-span-1 row-span-1 bg-gray-50 rounded-2xl flex flex-col items-center justify-center gap-1 py-2"
                >
                  <span className="text-2xl">{CATEGORIES.find(c => c.id === cat.id)?.icon}</span>
                  <span className="text-xs font-medium text-gray-700">{cat.label}</span>
                </Link>
              ))}
            </div>
          </div>

          <div className="px-4 py-6">
            <h2 className="text-lg font-bold text-gray-900 mb-4">수선집 고객들의 실제 리뷰</h2>
            <div className="flex gap-2 overflow-x-auto pb-3 scrollbar-hide">
              {REVIEW_CATEGORIES.map((cat) => (
                <button
                  key={cat}
                  onClick={() => setReviewCat(cat)}
                  className={`shrink-0 px-4 py-1.5 rounded-full text-sm font-medium border transition ${
                    reviewCat === cat
                      ? "bg-[#00C471] text-white border-[#00C471]"
                      : "bg-white text-gray-700 border-gray-300"
                  }`}
                >
                  {cat}
                </button>
              ))}
            </div>
            <div className="space-y-3 mt-3">
              {reviews.length === 0 ? (
                <p className="text-sm text-gray-400 py-4">리뷰가 없습니다.</p>
              ) : (
                reviews.slice(0, 3).map((review) => (
                  <div key={review.id} className="border border-gray-100 rounded-xl p-4">
                    <div className="flex items-center justify-between mb-2">
                      <span className="font-medium text-sm">{review.userName}</span>
                      <div className="flex items-center gap-1">
                        <Star size={14} className="text-[#00C471] fill-[#00C471]" />
                        <span className="text-sm font-medium">{review.rating.toFixed(1)}</span>
                      </div>
                    </div>
                    {review.content && (
                      <p className="text-sm text-gray-600 line-clamp-2">{review.content}</p>
                    )}
                    {review.shopName && (
                      <p className="text-xs text-gray-400 mt-2">{review.shopName}</p>
                    )}
                  </div>
                ))
              )}
            </div>
          </div>
        </>
      )}
    </div>
  );
}
