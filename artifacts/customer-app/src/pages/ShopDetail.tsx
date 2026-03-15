import { useState, useEffect } from "react";
import { useParams, Link, useLocation } from "wouter";
import { Star, MapPin, Phone, Heart, Search, ShoppingCart, MessageSquare, ChevronLeft } from "lucide-react";
import { apiFetch } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { CATEGORIES } from "@/lib/constants";
import { useCart } from "@/lib/cart";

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
  const [, setLocation] = useLocation();
  const { itemCount: cartItemCount } = useCart();
  const [shop, setShop] = useState<ShopInfo | null>(null);
  const [reviews, setReviews] = useState<Review[]>([]);
  const [isFav, setIsFav] = useState(false);
  const [favId, setFavId] = useState<number | null>(null);
  const [loading, setLoading] = useState(true);
  const [showExpertModal, setShowExpertModal] = useState(false);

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
      <div className="flex justify-center py-20">
        <div className="w-6 h-6 border-2 border-[#00C471] border-t-transparent rounded-full animate-spin" />
      </div>
    );
  }

  if (!shop) {
    return (
      <div>
        <div className="sticky top-0 z-40 bg-white border-b border-gray-100 h-12 flex items-center px-4">
          <button onClick={() => window.history.length > 1 ? window.history.back() : setLocation("/")} className="p-1"><ChevronLeft size={22} /></button>
        </div>
        <div className="text-center py-20 text-gray-400">수선집을 찾을 수 없습니다.</div>
      </div>
    );
  }

  return (
    <div className="bg-white min-h-screen">
      <div className="relative">
        <div className="h-64 bg-gradient-to-b from-[#E8F8EF] to-gray-100 flex items-center justify-center">
          <div className="w-24 h-24 bg-white rounded-full flex items-center justify-center">
            <span className="text-[#00C471] font-bold text-3xl">{shop.name.charAt(0)}</span>
          </div>
        </div>
        <div className="absolute top-12 left-0 right-0 flex items-center justify-between px-4">
          <button onClick={() => window.history.length > 1 ? window.history.back() : setLocation("/")} className="p-2 bg-white/80 rounded-full">
            <ChevronLeft size={22} />
          </button>
          <div className="flex items-center gap-2">
            <button onClick={() => setLocation("/search")} className="p-2 bg-white/80 rounded-full"><Search size={18} /></button>
            <button onClick={toggleFav} className="p-2 bg-white/80 rounded-full">
              <Heart size={18} className={isFav ? "text-red-500 fill-red-500" : ""} />
            </button>
            <button onClick={() => setLocation("/cart")} className="relative p-2 bg-white/80 rounded-full">
              <ShoppingCart size={18} />
              {cartItemCount > 0 && (
                <span className="absolute -top-0.5 -right-0.5 bg-[#00C471] text-white text-[10px] font-bold w-4 h-4 flex items-center justify-center rounded-full">
                  {cartItemCount}
                </span>
              )}
            </button>
          </div>
        </div>
      </div>

      <div className="px-4 py-4">
        <div className="flex items-center justify-between">
          <div>
            <p className="text-sm text-[#00C471] font-medium">🏪 {shop.name}</p>
            <div className="flex items-center gap-2 mt-1">
              {shop.address && (
                <span className="text-xs text-gray-500 flex items-center gap-0.5">
                  <MapPin size={10} /> {shop.address}
                </span>
              )}
            </div>
          </div>
          {user && (
            <button
              onClick={() => setLocation(`/chat/shop-${shop.id}`)}
              className="flex items-center gap-1 border border-gray-300 rounded-lg px-3 py-2 text-sm"
            >
              <MessageSquare size={14} className="text-[#00C471]" /> 문의
            </button>
          )}
        </div>

        <h2 className="text-xl font-bold text-gray-900 mt-3">{shop.name}</h2>
        <div className="flex items-center gap-3 mt-1">
          {shop.averageRating != null && Number(shop.averageRating) > 0 && (
            <span className="flex items-center gap-1 text-sm">
              <Star size={14} className="text-[#00C471] fill-[#00C471]" />
              {Number(shop.averageRating).toFixed(1)}
              {shop.reviewCount != null && (
                <span className="text-gray-400">({shop.reviewCount})</span>
              )}
            </span>
          )}
        </div>

        {shop.categories?.length > 0 && (
          <div className="flex flex-wrap gap-1.5 mt-3">
            {shop.categories.map((cat) => (
              <span key={cat} className="text-[11px] bg-[#E8F8EF] text-[#00C471] px-2.5 py-0.5 rounded-full font-medium">
                {CATEGORIES.find((c) => c.id === cat)?.label || cat}
              </span>
            ))}
          </div>
        )}

        {shop.description && (
          <p className="mt-4 text-sm text-gray-600 leading-relaxed">{shop.description}</p>
        )}
      </div>

      <div className="px-4 py-4 border-t border-gray-100">
        <div className="flex items-center justify-between mb-3">
          <h3 className="text-base font-bold text-gray-900">전문가</h3>
          {shop.experts.length > 1 && (
            <button
              onClick={() => setShowExpertModal(true)}
              className="text-sm text-[#00C471] font-medium"
            >
              전체보기
            </button>
          )}
        </div>
        {shop.experts.length === 0 ? (
          <p className="text-sm text-gray-400 py-4">등록된 전문가가 없습니다.</p>
        ) : (
          <div className="space-y-3">
            {shop.experts.map((expert) => (
              <Link key={expert.id} href={`/expert/${expert.id}`}>
                <div className="border border-gray-100 rounded-xl p-4 flex items-center gap-3">
                  <div className="w-12 h-12 bg-gray-100 rounded-full flex items-center justify-center shrink-0">
                    <span className="text-gray-500 font-semibold">{expert.name.charAt(0)}</span>
                  </div>
                  <div className="flex-1">
                    <p className="font-semibold text-gray-900">{expert.name}</p>
                    {expert.specialties?.length > 0 && (
                      <div className="flex flex-wrap gap-1 mt-1">
                        {expert.specialties.slice(0, 3).map((s) => (
                          <span key={s} className="text-[10px] bg-[#E8F8EF] text-[#00C471] px-2 py-0.5 rounded-full">
                            {s}
                          </span>
                        ))}
                      </div>
                    )}
                  </div>
                </div>
              </Link>
            ))}
          </div>
        )}
      </div>

      {shop.address && (
        <div className="px-4 py-4 border-t border-gray-100">
          <h3 className="text-base font-bold text-gray-900 mb-3">위치</h3>
          <div className="bg-gray-100 rounded-xl h-40 flex items-center justify-center mb-2">
            <MapPin size={24} className="text-gray-400" />
          </div>
          <p className="text-sm text-gray-600">{shop.address}</p>
          {shop.phone && (
            <p className="text-sm text-gray-500 mt-1 flex items-center gap-1">
              <Phone size={12} /> {shop.phone}
            </p>
          )}
        </div>
      )}

      <div className="px-4 py-4 border-t border-gray-100">
        <h3 className="text-base font-bold text-gray-900 mb-3">
          리뷰 {reviews.length > 0 && `(${reviews.length})`}
        </h3>
        {reviews.length === 0 ? (
          <p className="text-sm text-gray-400 py-4">아직 리뷰가 없습니다.</p>
        ) : (
          <div className="space-y-4">
            {reviews.map((review) => (
              <div key={review.id} className="border-b border-gray-100 pb-4">
                <div className="flex items-center justify-between mb-2">
                  <div className="flex items-center gap-2">
                    <span className="font-medium text-sm">{review.userName || "이용자"}</span>
                    <span className="text-xs text-gray-400">
                      {new Date(review.createdAt).toLocaleDateString("ko-KR")}
                    </span>
                  </div>
                  <div className="flex items-center gap-0.5">
                    <Star size={14} className="text-[#00C471] fill-[#00C471]" />
                    <span className="text-sm font-medium">{review.rating.toFixed(1)}</span>
                  </div>
                </div>
                {review.content && (
                  <p className="text-sm text-gray-600">{review.content}</p>
                )}
              </div>
            ))}
          </div>
        )}
      </div>

      {showExpertModal && (
        <div className="fixed inset-0 z-50 flex items-end justify-center">
          <div className="absolute inset-0 bg-black/40" onClick={() => setShowExpertModal(false)} />
          <div className="relative bg-white w-full max-w-[430px] rounded-t-2xl max-h-[80vh] overflow-y-auto">
            <div className="flex items-center justify-between px-5 py-4 border-b border-gray-100">
              <span className="text-base font-bold">전문가 선택</span>
              <button onClick={() => setShowExpertModal(false)} className="text-gray-500">✕</button>
            </div>
            <div className="px-5 py-4">
              <h3 className="text-lg font-bold mb-4">수선을 맡길 전문가를 선택해주세요</h3>
              <div className="space-y-3">
                {shop.experts.map((expert) => (
                  <Link
                    key={expert.id}
                    href={`/expert/${expert.id}`}
                    onClick={() => setShowExpertModal(false)}
                  >
                    <div className="border border-gray-200 rounded-xl p-4">
                      <div className="flex items-start gap-3">
                        <div className="w-14 h-14 bg-gray-100 rounded-full flex items-center justify-center shrink-0">
                          <span className="text-gray-500 font-bold text-lg">{expert.name.charAt(0)}</span>
                        </div>
                        <div className="flex-1">
                          <div className="flex items-center gap-2">
                            <span className="font-bold text-gray-900">{expert.name}</span>
                            <span className="flex items-center gap-0.5 text-sm">
                              <Star size={12} className="text-[#00C471] fill-[#00C471]" /> 5.0 (99)
                            </span>
                          </div>
                          <p className="text-sm text-gray-500 mt-0.5">총 경력 16년</p>
                          {expert.specialties?.length > 0 && (
                            <div className="flex flex-wrap gap-1 mt-2">
                              {expert.specialties.map((s) => (
                                <span key={s} className="text-[11px] bg-[#E8F8EF] text-[#00C471] px-2 py-0.5 rounded-full">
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
          </div>
        </div>
      )}
    </div>
  );
}
