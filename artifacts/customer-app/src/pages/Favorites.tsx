import { useState, useEffect, useCallback } from "react";
import { Link, useLocation } from "wouter";
import { Heart, Trash2 } from "lucide-react";
import { apiFetch } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { Button } from "@/components/ui/button";

interface Favorite {
  id: number;
  shopId: number | null;
  expertId: number | null;
  shop: { id: number; name: string; address: string } | null;
  expert: { id: number; name: string } | null;
  createdAt: string;
}

export default function FavoritesPage() {
  const { user } = useAuth();
  const [, setLocation] = useLocation();
  const [favorites, setFavorites] = useState<Favorite[]>([]);
  const [loading, setLoading] = useState(true);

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
        <Button onClick={() => setLocation("/login")}>로그인</Button>
      </div>
    );
  }

  return (
    <div className="bg-white min-h-screen">
      <div className="px-4 pt-12 pb-4">
        <h1 className="text-lg font-bold text-gray-900">찜 목록</h1>
      </div>

      {loading ? (
        <div className="flex justify-center py-16">
          <div className="w-6 h-6 border-2 border-blue-600 border-t-transparent rounded-full animate-spin" />
        </div>
      ) : favorites.length === 0 ? (
        <div className="flex flex-col items-center py-20 px-6">
          <Heart size={48} className="text-gray-200 mb-3" />
          <p className="text-gray-400 text-sm">찜한 수선집이 없습니다.</p>
          <p className="text-gray-400 text-xs mt-1">마음에 드는 수선집을 찜해보세요!</p>
        </div>
      ) : (
        <div className="px-4 space-y-3 pb-4">
          {favorites.map((fav) => (
            <div
              key={fav.id}
              className="border border-gray-100 rounded-xl p-4 flex items-center justify-between"
            >
              <Link
                href={fav.shopId ? `/shop/${fav.shopId}` : fav.expertId ? `/expert/${fav.expertId}` : "/"}
                className="flex-1 min-w-0"
              >
                <p className="font-medium text-gray-900 text-sm truncate">
                  {fav.shop?.name || fav.expert?.name || "알 수 없음"}
                </p>
                {fav.shop?.address && (
                  <p className="text-xs text-gray-500 truncate mt-0.5">{fav.shop.address}</p>
                )}
                <p className="text-[10px] text-gray-400 mt-1">
                  {new Date(fav.createdAt).toLocaleDateString("ko-KR")}
                </p>
              </Link>
              <button
                onClick={() => removeFav(fav.id)}
                className="p-2 text-gray-400 hover:text-red-500 transition shrink-0"
              >
                <Trash2 size={16} />
              </button>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
