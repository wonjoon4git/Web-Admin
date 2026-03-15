import { useState, useEffect } from "react";
import { useParams, Link } from "wouter";
import { Star, ChevronRight } from "lucide-react";
import { apiFetch } from "@/lib/api";
import { CATEGORIES } from "@/lib/constants";
import BackHeader from "@/components/BackHeader";

interface Shop {
  id: number;
  name: string;
  address: string | null;
  categories: string[];
  averageRating: number | null;
}

export default function CategoryShops() {
  const params = useParams<{ categoryId: string }>();
  const cat = CATEGORIES.find((c) => c.id === params.categoryId);
  const [shops, setShops] = useState<Shop[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    apiFetch<{ shops: Shop[] }>(`/shops?category=${params.categoryId}`)
      .then((data) => setShops(data.shops))
      .catch(() => {})
      .finally(() => setLoading(false));
  }, [params.categoryId]);

  return (
    <div>
      <BackHeader title={cat?.label || "카테고리"} />
      <div className="px-4 py-4">
        {loading ? (
          <div className="flex justify-center py-12">
            <div className="w-6 h-6 border-2 border-blue-600 border-t-transparent rounded-full animate-spin" />
          </div>
        ) : shops.length === 0 ? (
          <div className="text-center py-16 text-gray-400 text-sm">
            해당 카테고리의 수선집이 없습니다.
          </div>
        ) : (
          <div className="space-y-3">
            {shops.map((shop) => (
              <Link key={shop.id} href={`/shop/${shop.id}`}>
                <div className="border border-gray-100 rounded-xl p-4 hover:shadow-sm transition">
                  <div className="flex items-start justify-between">
                    <div className="flex-1 min-w-0">
                      <h3 className="font-semibold text-gray-900 truncate">{shop.name}</h3>
                      {shop.address && (
                        <p className="text-xs text-gray-500 mt-0.5 truncate">{shop.address}</p>
                      )}
                    </div>
                    <div className="flex items-center gap-1 ml-2 shrink-0">
                      {shop.averageRating != null && Number(shop.averageRating) > 0 && (
                        <>
                          <Star size={14} className="text-yellow-400 fill-yellow-400" />
                          <span className="text-sm font-medium">{Number(shop.averageRating).toFixed(1)}</span>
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
