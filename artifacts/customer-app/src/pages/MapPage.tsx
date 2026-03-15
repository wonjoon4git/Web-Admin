import { useState, useEffect } from "react";
import { Link } from "wouter";
import { MapPin, Star, Navigation } from "lucide-react";
import { apiFetch } from "@/lib/api";
import { CATEGORIES } from "@/lib/constants";

interface Shop {
  id: number;
  name: string;
  address: string | null;
  categories: string[];
  lat: number | null;
  lng: number | null;
  averageRating: number | null;
}

export default function MapPage() {
  const [shops, setShops] = useState<Shop[]>([]);
  const [selectedCat, setSelectedCat] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const url = selectedCat ? `/shops?category=${selectedCat}` : "/shops";
    setLoading(true);
    apiFetch<{ shops: Shop[] }>(url)
      .then((data) => setShops(data.shops))
      .catch(() => {})
      .finally(() => setLoading(false));
  }, [selectedCat]);

  return (
    <div className="bg-white min-h-screen">
      <div className="sticky top-0 z-40 bg-white border-b border-gray-100">
        <div className="px-4 pt-12 pb-3">
          <h1 className="text-lg font-bold text-gray-900">지도</h1>
        </div>
        <div className="px-4 pb-3 overflow-x-auto">
          <div className="flex gap-2">
            <button
              onClick={() => setSelectedCat(null)}
              className={`shrink-0 px-3 py-1.5 rounded-full text-xs font-medium transition ${
                !selectedCat ? "bg-blue-600 text-white" : "bg-gray-100 text-gray-600"
              }`}
            >
              전체
            </button>
            {CATEGORIES.map((cat) => (
              <button
                key={cat.id}
                onClick={() => setSelectedCat(cat.id)}
                className={`shrink-0 px-3 py-1.5 rounded-full text-xs font-medium transition ${
                  selectedCat === cat.id
                    ? "bg-blue-600 text-white"
                    : "bg-gray-100 text-gray-600"
                }`}
              >
                {cat.icon} {cat.label}
              </button>
            ))}
          </div>
        </div>
      </div>

      <div className="relative bg-gray-100" style={{ height: "40vh" }}>
        <div className="absolute inset-0 flex items-center justify-center">
          <div className="text-center text-gray-400">
            <Navigation size={40} className="mx-auto mb-2 opacity-50" />
            <p className="text-sm">지도를 표시하려면</p>
            <p className="text-sm">Google Maps API 키가 필요합니다</p>
          </div>
        </div>
        {shops.filter((s) => s.lat && s.lng).length > 0 && (
          <div className="absolute bottom-3 left-3 bg-white rounded-lg px-3 py-1.5 text-xs text-gray-600 shadow-sm">
            <MapPin size={12} className="inline mr-1" />
            {shops.filter((s) => s.lat && s.lng).length}개 수선집
          </div>
        )}
      </div>

      <div className="px-4 py-3">
        <h3 className="text-sm font-semibold text-gray-700 mb-3">
          수선집 목록 ({shops.length})
        </h3>
        {loading ? (
          <div className="flex justify-center py-8">
            <div className="w-5 h-5 border-2 border-blue-600 border-t-transparent rounded-full animate-spin" />
          </div>
        ) : shops.length === 0 ? (
          <div className="text-center py-8 text-gray-400 text-sm">
            해당 카테고리의 수선집이 없습니다.
          </div>
        ) : (
          <div className="space-y-2">
            {shops.map((shop) => (
              <Link key={shop.id} href={`/shop/${shop.id}`}>
                <div className="border border-gray-100 rounded-xl p-3 flex items-center gap-3 hover:shadow-sm transition">
                  <div className="w-9 h-9 bg-blue-50 rounded-full flex items-center justify-center shrink-0">
                    <MapPin size={16} className="text-blue-600" />
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="font-medium text-sm text-gray-900 truncate">{shop.name}</p>
                    {shop.address && (
                      <p className="text-xs text-gray-500 truncate">{shop.address}</p>
                    )}
                  </div>
                  {shop.averageRating != null && Number(shop.averageRating) > 0 && (
                    <div className="flex items-center gap-0.5 shrink-0">
                      <Star size={12} className="text-yellow-400 fill-yellow-400" />
                      <span className="text-xs font-medium">{Number(shop.averageRating).toFixed(1)}</span>
                    </div>
                  )}
                </div>
              </Link>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
