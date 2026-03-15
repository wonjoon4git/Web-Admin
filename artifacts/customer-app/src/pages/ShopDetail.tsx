import { useState, useEffect } from "react";
import { useParams, Link } from "wouter";
import { Star, MapPin, Phone, Heart, ChevronRight, MessageCircle } from "lucide-react";
import { apiFetch } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { Button } from "@/components/ui/button";
import BackHeader from "@/components/BackHeader";

interface Expert {
  id: number;
  name: string;
  specialties: string[];
  profileImageUrl: string | null;
}

interface Review {
  id: number;
  userName: string;
  rating: number;
  content: string | null;
  createdAt: string;
}

interface ShopInfo {
  id: number;
  name: string;
  address: string | null;
  phone: string | null;
  description: string | null;
  categories: string[];
  lat: number | null;
  lng: number | null;
  averageRating: number | null;
  reviewCount: number | null;
  experts: Expert[];
}

export default function ShopDetailPage() {
  const params = useParams<{ shopId: string }>();
  const { user } = useAuth();
  const [shop, setShop] = useState<ShopInfo | null>(null);
  const [reviews, setReviews] = useState<Review[]>([]);
  const [isFav, setIsFav] = useState(false);
  const [favId, setFavId] = useState<number | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    Promise.all([
      apiFetch<ShopInfo>(`/shops/${params.shopId}`),
      apiFetch<{ reviews: Review[] }>(`/shops/${params.shopId}/reviews`),
    ])
      .then(([s, r]) => {
        setShop(s);
        setReviews(r.reviews);
      })
      .catch(() => {})
      .finally(() => setLoading(false));
  }, [params.shopId]);

  useEffect(() => {
    if (!user) return;
    apiFetch<{ favorites: Array<{ id: number; shopId: number | null }> }>("/my/favorites")
      .then((data) => {
        const match = data.favorites.find((f) => f.shopId === Number(params.shopId));
        if (match) {
          setIsFav(true);
          setFavId(match.id);
        }
      })
      .catch(() => {});
  }, [user, params.shopId]);

  const toggleFav = async () => {
    if (!user) return;
    try {
      if (isFav && favId) {
        await apiFetch(`/favorites/${favId}`, { method: "DELETE" });
        setIsFav(false);
        setFavId(null);
      } else {
        const res = await apiFetch<{ id: number }>("/favorites", {
          method: "POST",
          body: JSON.stringify({ shopId: Number(params.shopId) }),
        });
        setIsFav(true);
        setFavId(res.id);
      }
    } catch {}
  };

  if (loading) {
    return (
      <div>
        <BackHeader title="수선집" />
        <div className="flex justify-center py-20">
          <div className="w-6 h-6 border-2 border-blue-600 border-t-transparent rounded-full animate-spin" />
        </div>
      </div>
    );
  }

  if (!shop) {
    return (
      <div>
        <BackHeader title="수선집" />
        <div className="text-center py-20 text-gray-400">수선집을 찾을 수 없습니다.</div>
      </div>
    );
  }

  return (
    <div>
      <BackHeader title={shop.name} />

      <div className="px-4 py-4">
        <div className="flex items-start justify-between">
          <div>
            <h2 className="text-xl font-bold text-gray-900">{shop.name}</h2>
            {shop.address && (
              <div className="flex items-center gap-1 mt-1 text-sm text-gray-500">
                <MapPin size={14} />
                <span>{shop.address}</span>
              </div>
            )}
            {shop.phone && (
              <div className="flex items-center gap-1 mt-0.5 text-sm text-gray-500">
                <Phone size={14} />
                <span>{shop.phone}</span>
              </div>
            )}
          </div>
          {user && (
            <button onClick={toggleFav} className="p-2">
              <Heart
                size={22}
                className={isFav ? "text-red-500 fill-red-500" : "text-gray-300"}
              />
            </button>
          )}
        </div>

        {shop.description && (
          <p className="mt-3 text-sm text-gray-600 leading-relaxed">{shop.description}</p>
        )}
      </div>

      <div className="px-4 py-2">
        <h3 className="text-base font-bold text-gray-900 mb-3">전문가</h3>
        {shop.experts.length === 0 ? (
          <p className="text-sm text-gray-400 py-4">등록된 전문가가 없습니다.</p>
        ) : (
          <div className="space-y-2">
            {shop.experts.map((expert) => (
              <Link key={expert.id} href={`/expert/${expert.id}`}>
                <div className="border border-gray-100 rounded-xl p-3 flex items-center justify-between hover:shadow-sm transition">
                  <div className="flex items-center gap-3">
                    <div className="w-10 h-10 bg-blue-50 rounded-full flex items-center justify-center">
                      <span className="text-blue-600 font-semibold text-sm">
                        {expert.name.charAt(0)}
                      </span>
                    </div>
                    <div>
                      <p className="font-medium text-gray-900 text-sm">{expert.name}</p>
                      {expert.specialties?.length > 0 && (
                        <p className="text-xs text-gray-500">{expert.specialties.join(", ")}</p>
                      )}
                    </div>
                  </div>
                  <ChevronRight size={16} className="text-gray-300" />
                </div>
              </Link>
            ))}
          </div>
        )}
      </div>

      {user && (
        <div className="px-4 py-3">
          <Link href={`/chat/shop-${shop.id}`}>
            <Button variant="outline" className="w-full">
              <MessageCircle size={16} className="mr-2" />
              채팅 문의
            </Button>
          </Link>
        </div>
      )}

      <div className="px-4 py-4">
        <h3 className="text-base font-bold text-gray-900 mb-3">
          리뷰 {reviews.length > 0 && `(${reviews.length})`}
        </h3>
        {reviews.length === 0 ? (
          <p className="text-sm text-gray-400 py-4">아직 리뷰가 없습니다.</p>
        ) : (
          <div className="space-y-3">
            {reviews.map((review) => (
              <div key={review.id} className="border border-gray-100 rounded-xl p-3">
                <div className="flex items-center justify-between mb-1">
                  <span className="font-medium text-sm text-gray-900">
                    {review.userName || "이용자"}
                  </span>
                  <div className="flex items-center gap-0.5">
                    {Array.from({ length: 5 }).map((_, i) => (
                      <Star
                        key={i}
                        size={12}
                        className={
                          i < review.rating
                            ? "text-yellow-400 fill-yellow-400"
                            : "text-gray-200"
                        }
                      />
                    ))}
                  </div>
                </div>
                {review.content && (
                  <p className="text-sm text-gray-600">{review.content}</p>
                )}
                <p className="text-[10px] text-gray-400 mt-1">
                  {new Date(review.createdAt).toLocaleDateString("ko-KR")}
                </p>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
