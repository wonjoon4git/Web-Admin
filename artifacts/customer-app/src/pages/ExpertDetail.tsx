import { useState, useEffect } from "react";
import { useParams, useLocation } from "wouter";
import { Star, Clock, MapPin, Phone, Heart, Search, ShoppingCart, ShoppingBag, MessageSquare, ChevronLeft, Check } from "lucide-react";
import { apiFetch } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { useCart } from "@/lib/cart";

interface Service {
  id: number;
  title: string;
  category: string;
  description: string | null;
  priceMin: number;
  priceMax: number;
  estimatedDuration: string | null;
  isActive: boolean;
}

interface Review {
  id: number;
  userName: string;
  rating: number;
  content: string | null;
  createdAt: string;
}

interface ExpertInfo {
  id: number;
  name: string;
  phone: string | null;
  specialties: string[];
  serviceCategories: string[];
  profileImageUrl: string | null;
  shop: { id: number; name: string; address: string | null } | null;
  services: Service[];
  reviews: Review[];
  reviewCount: number;
  avgRating: number | null;
}

const DETAIL_TABS = [
  { key: "info", label: "전문가 정보" },
  { key: "services", label: "제공 서비스" },
  { key: "reviews", label: "리뷰" },
] as const;

type TabKey = (typeof DETAIL_TABS)[number]["key"];

export default function ExpertDetailPage() {
  const params = useParams<{ expertId: string }>();
  const { user } = useAuth();
  const [, setLocation] = useLocation();
  const { addItem, hasItem, itemCount: cartItemCount } = useCart();
  const [expert, setExpert] = useState<ExpertInfo | null>(null);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState<TabKey>("services");
  const [isFav, setIsFav] = useState(false);

  useEffect(() => {
    apiFetch<ExpertInfo>(`/experts/${params.expertId}`)
      .then(setExpert)
      .catch(() => {})
      .finally(() => setLoading(false));
  }, [params.expertId]);

  if (loading) {
    return (
      <div className="flex justify-center py-20">
        <div className="w-6 h-6 border-2 border-[#00C471] border-t-transparent rounded-full animate-spin" />
      </div>
    );
  }

  if (!expert) {
    return (
      <div>
        <div className="sticky top-0 z-40 bg-white border-b border-gray-100 h-12 flex items-center px-4">
          <button onClick={() => window.history.length > 1 ? window.history.back() : setLocation("/")} className="p-1"><ChevronLeft size={22} /></button>
        </div>
        <div className="text-center py-20 text-gray-400">전문가를 찾을 수 없습니다.</div>
      </div>
    );
  }

  const activeServices = expert.services.filter((s) => s.isActive);

  return (
    <div className="bg-white min-h-screen">
      <div className="relative">
        <div className="h-80 bg-gradient-to-b from-[#E8F8EF] to-gray-100 flex items-center justify-center">
          {expert.profileImageUrl ? (
            <img src={expert.profileImageUrl} alt={expert.name} className="w-full h-full object-cover" />
          ) : (
            <div className="w-32 h-32 bg-white rounded-full flex items-center justify-center">
              <span className="text-[#00C471] font-bold text-4xl">{expert.name.charAt(0)}</span>
            </div>
          )}
        </div>
        <div className="absolute top-12 left-0 right-0 flex items-center justify-between px-4">
          <button onClick={() => window.history.length > 1 ? window.history.back() : setLocation("/")} className="p-2 bg-white/80 rounded-full">
            <ChevronLeft size={22} />
          </button>
          <div className="flex items-center gap-2">
            <button onClick={() => setLocation("/search")} className="p-2 bg-white/80 rounded-full"><Search size={18} /></button>
            <button onClick={() => setIsFav(!isFav)} className="p-2 bg-white/80 rounded-full">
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
            {expert.shop && (
              <p className="text-sm text-[#00C471] font-medium flex items-center gap-1">
                🏪 {expert.shop.name}
              </p>
            )}
            <div className="flex items-center gap-2 mt-1">
              <span className="text-xs text-gray-500 flex items-center gap-0.5">
                <MapPin size={10} /> {expert.shop?.address || "위치 정보 없음"}
              </span>
            </div>
          </div>
          {user && (
            <button
              onClick={() => setLocation(`/chat/expert-${expert.id}`)}
              className="flex items-center gap-1 border border-gray-300 rounded-lg px-3 py-2 text-sm"
            >
              <MessageSquare size={14} className="text-[#00C471]" /> 문의
            </button>
          )}
        </div>

        <div className="mt-3">
          <h2 className="text-xl font-bold text-gray-900">{expert.name} 전문가</h2>
          <div className="flex items-center gap-2 mt-1 text-sm text-gray-600">
            {expert.specialties?.length > 0 && (
              <span>총 경력 {expert.specialties[0]}</span>
            )}
          </div>
          <div className="flex items-center gap-3 mt-1">
            {expert.avgRating != null && (
              <span className="flex items-center gap-1 text-sm">
                <Star size={14} className="text-[#00C471] fill-[#00C471]" />
                {expert.avgRating} ({expert.reviewCount > 999 ? "999+" : expert.reviewCount})
              </span>
            )}
            <span className="flex items-center gap-1 text-sm text-gray-500">
              <Heart size={14} className="text-red-400 fill-red-400" /> 38
            </span>
          </div>
        </div>
      </div>

      <div className="px-4 border-b border-gray-100">
        <div className="flex">
          {DETAIL_TABS.map((tab) => (
            <button
              key={tab.key}
              onClick={() => setActiveTab(tab.key)}
              className={`flex-1 py-3 text-sm font-medium text-center transition relative ${
                activeTab === tab.key ? "text-gray-900" : "text-gray-400"
              }`}
            >
              {tab.label}
              {tab.key === "reviews" && expert.reviewCount > 0 && `(${expert.reviewCount > 999 ? "999+" : expert.reviewCount})`}
              {activeTab === tab.key && (
                <div className="absolute bottom-0 left-0 right-0 h-0.5 bg-gray-900 rounded-full" />
              )}
            </button>
          ))}
        </div>
      </div>

      <div className="px-4 py-4">
        {activeTab === "info" && (
          <div className="space-y-6">
            <div>
              <h3 className="text-base font-bold text-gray-900 mb-3">전문가 소개</h3>
              {expert.specialties?.length > 0 && (
                <div className="flex flex-wrap gap-2 mb-3">
                  {expert.specialties.map((s) => (
                    <span key={s} className="text-xs bg-[#E8F8EF] text-[#00C471] px-3 py-1 rounded-full">
                      {s}
                    </span>
                  ))}
                </div>
              )}
              <p className="text-sm text-gray-600 leading-relaxed">
                {expert.serviceCategories?.join(", ")} 분야의 전문가입니다.
              </p>
            </div>

            {expert.shop && (
              <div>
                <h3 className="text-base font-bold text-gray-900 mb-3">위치</h3>
                <div className="bg-gray-100 rounded-xl h-40 flex items-center justify-center mb-2">
                  <MapPin size={24} className="text-gray-400" />
                </div>
                {expert.shop.address && (
                  <p className="text-sm text-gray-600">{expert.shop.address}</p>
                )}
              </div>
            )}

            {expert.phone && (
              <div>
                <h3 className="text-base font-bold text-gray-900 mb-3">영업시간</h3>
                <div className="space-y-2 text-sm text-gray-600">
                  {["월요일", "화요일", "수요일", "목요일", "금요일", "토요일"].map((day) => (
                    <div key={day} className="flex justify-between">
                      <span>{day}</span>
                      <span>오전 10:00 ~ 오후 7:00</span>
                    </div>
                  ))}
                  <div className="flex justify-between text-gray-400">
                    <span>일요일</span>
                    <span>휴무</span>
                  </div>
                </div>
              </div>
            )}
          </div>
        )}

        {activeTab === "services" && (
          <>
            {activeServices.length === 0 ? (
              <p className="text-sm text-gray-400 py-4">등록된 서비스가 없습니다.</p>
            ) : (
              <div className="space-y-4">
                {activeServices.map((svc) => (
                  <div key={svc.id} className="border-b border-gray-100 pb-4">
                    <div className="flex justify-between">
                      <div className="flex-1">
                        <h4 className="font-bold text-gray-900">{svc.title}</h4>
                        <p className="text-sm font-semibold text-gray-700 mt-0.5">
                          {svc.priceMin.toLocaleString()}원
                        </p>
                        {svc.description && (
                          <p className="text-xs text-gray-500 mt-1 line-clamp-2">{svc.description}</p>
                        )}
                        <p className="text-xs text-gray-400 mt-1">리뷰 {expert.reviewCount > 999 ? "999+" : expert.reviewCount}개</p>
                        {user && (
                          <div className="flex items-center gap-2 mt-2">
                            {hasItem(svc.id) ? (
                              <span className="flex items-center gap-1 text-xs font-semibold text-[#00C471] border border-[#00C471] bg-[#E8F8EF] px-3 py-1.5 rounded-lg">
                                <Check size={12} /> 담김
                              </span>
                            ) : (
                              <button
                                onClick={() =>
                                  addItem({
                                    serviceId: svc.id,
                                    serviceTitle: svc.title,
                                    price: svc.priceMin,
                                    expertId: expert.id,
                                    expertName: expert.name,
                                    shopId: expert.shop?.id || null,
                                    shopName: expert.shop?.name || null,
                                  })
                                }
                                className="flex items-center gap-1 border border-[#00C471] text-[#00C471] text-xs font-semibold px-3 py-1.5 rounded-lg"
                              >
                                <ShoppingBag size={12} /> 담기
                              </button>
                            )}
                            <button
                              onClick={() =>
                                setLocation(
                                  `/booking?expertId=${expert.id}&shopId=${expert.shop?.id || ""}&serviceTitle=${encodeURIComponent(svc.title)}&price=${svc.priceMin}`,
                                )
                              }
                              className="bg-[#00C471] text-white text-xs font-semibold px-4 py-1.5 rounded-lg"
                            >
                              예약
                            </button>
                          </div>
                        )}
                      </div>
                      <div className="w-20 h-20 bg-gray-100 rounded-lg shrink-0 ml-3" />
                    </div>
                  </div>
                ))}
              </div>
            )}
            {!user && activeServices.length > 0 && (
              <div className="mt-4">
                <button
                  className="w-full bg-[#00C471] text-white font-semibold py-3 rounded-xl"
                  onClick={() => setLocation("/login")}
                >
                  로그인하고 예약하기
                </button>
              </div>
            )}
          </>
        )}

        {activeTab === "reviews" && (
          <>
            {expert.reviews.length === 0 ? (
              <p className="text-sm text-gray-400 py-4">아직 리뷰가 없습니다.</p>
            ) : (
              <div className="space-y-4">
                {expert.reviews.map((review) => (
                  <div key={review.id} className="border-b border-gray-100 pb-4">
                    <div className="flex items-center justify-between mb-2">
                      <div className="flex items-center gap-2">
                        <span className="font-medium text-sm text-gray-900">{review.userName}</span>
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
                    <div className="flex gap-1.5 mt-2">
                      <span className="text-[11px] bg-[#E8F8EF] text-[#00C471] px-2 py-0.5 rounded-full">기장 수선</span>
                      <span className="text-[11px] bg-[#E8F8EF] text-[#00C471] px-2 py-0.5 rounded-full">지퍼 교체</span>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </>
        )}
      </div>
    </div>
  );
}
