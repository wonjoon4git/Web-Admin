import { useState, useEffect } from "react";
import { useLocation } from "wouter";
import { Star } from "lucide-react";
import { apiFetch } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { Button } from "@/components/ui/button";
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
          <Button onClick={() => setLocation("/login")}>로그인</Button>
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
            <div className="w-6 h-6 border-2 border-blue-600 border-t-transparent rounded-full animate-spin" />
          </div>
        ) : reviews.length === 0 ? (
          <div className="text-center py-16 text-gray-400 text-sm">
            작성한 리뷰가 없습니다.
          </div>
        ) : (
          <div className="space-y-3">
            {reviews.map((review) => (
              <div key={review.id} className="border border-gray-100 rounded-xl p-4">
                <div className="flex items-center justify-between mb-2">
                  <div className="flex items-center gap-0.5">
                    {Array.from({ length: 5 }).map((_, i) => (
                      <Star
                        key={i}
                        size={14}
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
                <p className="text-[10px] text-gray-400 mt-2">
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
