import { useState, useEffect, useCallback } from "react";
import { Link, useLocation } from "wouter";
import { Heart, Search, Star, MapPin } from "lucide-react";
import { apiFetch } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { CATEGORIES } from "@/lib/constants";
import BackHeader from "@/components/BackHeader";

interface Favorite {
  id: number;
  shopId: number | null;
  expertId: number | null;
  shop: { id: number; name: string; address: string; categories?: string[] } | null;
  expert: { id: number; name: string } | null;
  createdAt: string;
}

const FILTER_CATEGORIES = ["의류", "가방", "신발", "안경", "시계", "주얼리", "리폼"];

export default function FavoritesPage() {
  const { user } = useAuth();
  const [, setLocation] = useLocation();
  const [favorites, setFavorites] = useState<Favorite[]>([]);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState<"repair" | "laundry">("repair");
  const [selectedCat, setSelectedCat] = useState<string>("의류");

  const loadFavorites = useCallback(() => {
    if (!user) return;
    setLoading(true);
    apiFetch<{ favorites: Favorite[] }>("/my/favorites")
      .then((data) => setFavorites(data.favorites))
      .catch(() => {})
      .finally(() => setLoading(false));
  }, [user]);

  useEffect(() => {
    loadFavorites();
  }, [loadFavorites]);

  const removeFav = async (id: number) => {
    try {
      await apiFetch(`/favorites/${id}`, { method: "DELETE" });
      setFavorites((prev) => prev.filter((f) => f.id !== id));
    } catch {}
  };

  if (!user) {
    return (
      <div className="flex flex-col items-center justify-center min-h-screen px-6">
        <Heart size={48} className="text-gray-300 mb-4" />
        <p className="text-gray-500 text-sm mb-4">로그인 후 이용 가능합니다.</p>
        <button
          onClick={() => setLocation("/login")}
          className="bg-[#00C471] text-white px-6 py-2.5 rounded-xl font-semibold text-sm"
        >
          로그인
        </button>
      </div>
    );
  }

  return (
    <div className="bg-white min-h-screen">
      <div className="sticky top-0 z-40 bg-white">
        <div className="flex items-center justify-between px-4 pt-12 pb-2">
          <h1 className="text-lg font-bold text-gray-900">찜</h1>
          <button className="text-gray-600"><Search size={20} /></button>
        </div>

        <div className="flex border-b border-gray-100">
          <button
            onClick={() => setActiveTab("repair")}
            className={`flex-1 py-3 text-sm font-semibold text-center relative ${
              activeTab === "repair" ? "text-[#00C471]" : "text-gray-400"
            }`}
          >
            수선/수리
            {activeTab === "repair" && <div className="absolute bottom-0 left-0 right-0 h-0.5 bg-[#00C471]" />}
          </button>
          <button
            onClick={() => setActiveTab("laundry")}
            className={`flex-1 py-3 text-sm font-semibold text-center relative ${
              activeTab === "laundry" ? "text-[#00C471]" : "text-gray-400"
            }`}
          >
            세탁
            {activeTab === "laundry" && <div className="absolute bottom-0 left-0 right-0 h-0.5 bg-[#00C471]" />}
          </button>
        </div>

        <div className="flex gap-2 px-4 py-3 overflow-x-auto scrollbar-hide">
          {FILTER_CATEGORIES.map((cat) => (
            <button
              key={cat}
              onClick={() => setSelectedCat(cat)}
              className={`shrink-0 px-4 py-1.5 rounded-full text-sm font-medium border transition ${
                selectedCat === cat
                  ? "bg-gray-900 text-white border-gray-900"
                  : "bg-white text-gray-700 border-gray-300"
              }`}
            >
              {cat}
            </button>
          ))}
        </div>
      </div>

      {loading ? (
        <div className="flex justify-center py-16">
          <div className="w-6 h-6 border-2 border-[#00C471] border-t-transparent rounded-full animate-spin" />
        </div>
      ) : favorites.length === 0 ? (
        <div className="flex flex-col items-center py-20 px-6">
          <Heart size={48} className="text-gray-200 mb-3" />
          <p className="text-gray-400 text-sm">찜한 수선집이 없습니다.</p>
          <p className="text-gray-400 text-xs mt-1">마음에 드는 수선집을 찜해보세요!</p>
        </div>
      ) : (
        <div className="px-4 space-y-4 pb-4 pt-2">
          {favorites.map((fav) => (
            <div key={fav.id} className="border-b border-gray-100 pb-4">
              <div className="flex gap-2 mb-2 overflow-x-auto">
                {[1, 2, 3].map((i) => (
                  <div key={i} className="w-24 h-24 bg-gray-100 rounded-lg shrink-0" />
                ))}
              </div>
              <div className="flex items-start gap-3">
                <Link
                  href={fav.shopId ? `/shop/${fav.shopId}` : fav.expertId ? `/expert/${fav.expertId}` : "/"}
                  className="flex items-start gap-3 flex-1 min-w-0"
                >
                  <div className="w-10 h-10 bg-gray-200 rounded-full shrink-0" />
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center justify-between">
                      <h3 className="font-semibold text-sm truncate">
                        {fav.shop?.name || fav.expert?.name || "알 수 없음"}
                      </h3>
                      <div className="flex items-center gap-1 shrink-0 ml-2">
                        <Star size={14} className="text-[#00C471] fill-[#00C471]" />
                        <span className="text-sm font-medium">5.0</span>
                        <span className="text-xs text-gray-400">(99)</span>
                      </div>
                    </div>
                    {fav.shop?.address && (
                      <p className="text-xs text-gray-500 mt-0.5 flex items-center gap-0.5">
                        <MapPin size={10} /> {fav.shop.address}
                      </p>
                    )}
                    <div className="flex flex-wrap gap-1 mt-1.5">
                      <span className="text-[11px] bg-[#E8F8EF] text-[#00C471] px-2 py-0.5 rounded-full font-medium">부분가죽교체</span>
                      <span className="text-[11px] bg-[#E8F8EF] text-[#00C471] px-2 py-0.5 rounded-full font-medium">손상복원</span>
                      <span className="text-[11px] bg-[#E8F8EF] text-[#00C471] px-2 py-0.5 rounded-full font-medium">스티치수선</span>
                    </div>
                  </div>
                </Link>
                <button
                  onClick={() => removeFav(fav.id)}
                  className="p-1.5 text-red-400 hover:text-red-500 shrink-0 mt-1"
                >
                  <Heart size={18} className="fill-red-400" />
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
