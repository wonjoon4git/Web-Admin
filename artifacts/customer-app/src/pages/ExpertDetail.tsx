import { useState, useEffect } from "react";
import { useParams, useLocation } from "wouter";
import { Star, Clock } from "lucide-react";
import { apiFetch } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { Button } from "@/components/ui/button";
import BackHeader from "@/components/BackHeader";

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

export default function ExpertDetailPage() {
  const params = useParams<{ expertId: string }>();
  const { user } = useAuth();
  const [, setLocation] = useLocation();
  const [expert, setExpert] = useState<ExpertInfo | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    apiFetch<ExpertInfo>(`/experts/${params.expertId}`)
      .then(setExpert)
      .catch(() => {})
      .finally(() => setLoading(false));
  }, [params.expertId]);

  if (loading) {
    return (
      <div>
        <BackHeader title="전문가" />
        <div className="flex justify-center py-20">
          <div className="w-6 h-6 border-2 border-blue-600 border-t-transparent rounded-full animate-spin" />
        </div>
      </div>
    );
  }

  if (!expert) {
    return (
      <div>
        <BackHeader title="전문가" />
        <div className="text-center py-20 text-gray-400">전문가를 찾을 수 없습니다.</div>
      </div>
    );
  }

  const activeServices = expert.services.filter((s) => s.isActive);

  return (
    <div>
      <BackHeader title={expert.name} />

      <div className="px-4 py-5">
        <div className="flex items-center gap-4">
          <div className="w-16 h-16 bg-blue-50 rounded-full flex items-center justify-center shrink-0">
            <span className="text-blue-600 font-bold text-xl">
              {expert.name.charAt(0)}
            </span>
          </div>
          <div>
            <h2 className="text-lg font-bold text-gray-900">{expert.name}</h2>
            {expert.specialties?.length > 0 && (
              <p className="text-sm text-gray-500">{expert.specialties.join(", ")}</p>
            )}
            {expert.shop && (
              <p className="text-xs text-gray-400 mt-0.5">{expert.shop.name}</p>
            )}
          </div>
        </div>

        {expert.avgRating != null && (
          <div className="flex items-center gap-1 mt-3">
            <Star size={16} className="text-yellow-400 fill-yellow-400" />
            <span className="font-semibold">{expert.avgRating}</span>
            <span className="text-sm text-gray-400">({expert.reviewCount}개 리뷰)</span>
          </div>
        )}
      </div>

      <div className="px-4 py-2">
        <h3 className="text-base font-bold text-gray-900 mb-3">서비스</h3>
        {activeServices.length === 0 ? (
          <p className="text-sm text-gray-400 py-4">등록된 서비스가 없습니다.</p>
        ) : (
          <div className="space-y-2">
            {activeServices.map((svc) => (
              <div key={svc.id} className="border border-gray-100 rounded-xl p-4">
                <div className="flex items-start justify-between">
                  <div className="flex-1 min-w-0">
                    <h4 className="font-semibold text-gray-900 text-sm">{svc.title}</h4>
                    {svc.description && (
                      <p className="text-xs text-gray-500 mt-0.5">{svc.description}</p>
                    )}
                    <div className="flex items-center gap-3 mt-2">
                      <span className="text-sm font-semibold text-blue-600">
                        {svc.priceMin === svc.priceMax
                          ? `${svc.priceMin.toLocaleString()}원`
                          : `${svc.priceMin.toLocaleString()}~${svc.priceMax.toLocaleString()}원`}
                      </span>
                      {svc.estimatedDuration && (
                        <span className="flex items-center gap-0.5 text-xs text-gray-400">
                          <Clock size={12} />
                          {svc.estimatedDuration}
                        </span>
                      )}
                    </div>
                  </div>
                  {user && (
                    <Button
                      size="sm"
                      onClick={() =>
                        setLocation(
                          `/booking?expertId=${expert.id}&shopId=${expert.shop?.id || ""}&serviceTitle=${encodeURIComponent(svc.title)}&price=${svc.priceMin}`,
                        )
                      }
                    >
                      예약
                    </Button>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}

        {!user && activeServices.length > 0 && (
          <div className="mt-4">
            <Button className="w-full" onClick={() => setLocation("/login")}>
              로그인하고 예약하기
            </Button>
          </div>
        )}
      </div>

      {expert.reviews.length > 0 && (
        <div className="px-4 py-4">
          <h3 className="text-base font-bold text-gray-900 mb-3">
            리뷰 ({expert.reviews.length})
          </h3>
          <div className="space-y-3">
            {expert.reviews.map((review) => (
              <div key={review.id} className="border border-gray-100 rounded-xl p-3">
                <div className="flex items-center justify-between mb-1">
                  <span className="font-medium text-sm text-gray-900">
                    {review.userName}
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
        </div>
      )}
    </div>
  );
}
