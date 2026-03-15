import { useState, useEffect } from "react";
import { useLocation } from "wouter";
import { Star } from "lucide-react";
import { apiFetch } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import BackHeader from "@/components/BackHeader";

interface Review {
  id: number;
  shopId: number | null;
  expertId: number | null;
  reservationId: number | null;
  rating: number;
  content: string | null;
  createdAt: string;
}

export default function MyReviewsPage() {
  const { user } = useAuth();
  const [, setLocation] = useLocation();
  const [reviews, setReviews] = useState<Review[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!user) return;
    apiFetch<{ reviews: Review[] }>("/my/reviews")
      .then((data) => setReviews(data.reviews))
      .catch(() => {})
      .finally(() => setLoading(false));
  }, [user]);

  if (!user) {
    return (
      <div>
        <BackHeader title="내 리뷰" />
        <div className="flex flex-col items-center py-20 px-6">
          <p className="text-gray-500 text-sm mb-4">로그인 후 이용 가능합니다.</p>
          <button
            onClick={() => setLocation("/login")}
            className="bg-[#00C471] text-white px-6 py-2.5 rounded-xl font-semibold text-sm"
          >
            로그인
          </button>
        </div>
      </div>
    );
  }

  return (
    <div>
      <BackHeader title="내 리뷰" />

      <div className="px-4 py-4">
        {loading ? (
          <div className="flex justify-center py-16">
            <div className="w-6 h-6 border-2 border-[#00C471] border-t-transparent rounded-full animate-spin" />
          </div>
        ) : reviews.length === 0 ? (
          <div className="text-center py-16 text-gray-400 text-sm">
            작성한 리뷰가 없습니다.
          </div>
        ) : (
          <div className="space-y-4">
            {reviews.map((review) => (
              <div key={review.id} className="border-b border-gray-100 pb-4">
                <div className="flex items-center justify-between mb-2">
                  <div className="flex items-center gap-0.5">
                    {Array.from({ length: 5 }).map((_, i) => (
                      <Star
                        key={i}
                        size={14}
                        className={
                          i < review.rating
                            ? "text-[#00C471] fill-[#00C471]"
                            : "text-gray-200"
                        }
                      />
                    ))}
                  </div>
                  <span className="text-xs text-gray-400">
                    {new Date(review.createdAt).toLocaleDateString("ko-KR")}
                  </span>
                </div>
                {review.content && (
                  <p className="text-sm text-gray-600">{review.content}</p>
                )}
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
