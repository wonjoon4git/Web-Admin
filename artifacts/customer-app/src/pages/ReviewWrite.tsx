import { useState } from "react";
import { useLocation, useSearch } from "wouter";
import { Star, CheckCircle } from "lucide-react";
import { apiFetch } from "@/lib/api";
import { Button } from "@/components/ui/button";
import BackHeader from "@/components/BackHeader";

export default function ReviewWritePage() {
  const search = useSearch();
  const sp = new URLSearchParams(search);
  const reservationId = sp.get("reservationId");
  const shopId = sp.get("shopId");
  const expertId = sp.get("expertId");

  const [, setLocation] = useLocation();
  const [rating, setRating] = useState(5);
  const [content, setContent] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState(false);

  const handleSubmit = async () => {
    if (rating < 1) {
      setError("별점을 선택해주세요.");
      return;
    }
    setLoading(true);
    setError("");
    try {
      await apiFetch("/reviews", {
        method: "POST",
        body: JSON.stringify({
          reservationId: reservationId ? Number(reservationId) : undefined,
          shopId: shopId ? Number(shopId) : undefined,
          expertId: expertId ? Number(expertId) : undefined,
          rating,
          content: content || undefined,
        }),
      });
      setSuccess(true);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "리뷰 작성에 실패했습니다.");
    } finally {
      setLoading(false);
    }
  };

  if (success) {
    return (
      <div className="flex flex-col items-center justify-center min-h-screen px-6">
        <CheckCircle size={64} className="text-green-500 mb-4" />
        <h2 className="text-xl font-bold text-gray-900 mb-2">리뷰 등록 완료!</h2>
        <p className="text-sm text-gray-500 mb-6">소중한 리뷰 감사합니다.</p>
        <Button onClick={() => setLocation("/reservations")}>돌아가기</Button>
      </div>
    );
  }

  return (
    <div>
      <BackHeader title="리뷰 작성" />

      <div className="px-4 py-5 space-y-6">
        <div>
          <label className="block text-sm font-medium text-gray-700 mb-3">별점</label>
          <div className="flex gap-2 justify-center">
            {[1, 2, 3, 4, 5].map((n) => (
              <button key={n} onClick={() => setRating(n)} className="p-1">
                <Star
                  size={36}
                  className={
                    n <= rating
                      ? "text-yellow-400 fill-yellow-400"
                      : "text-gray-200"
                  }
                />
              </button>
            ))}
          </div>
          <p className="text-center text-sm text-gray-500 mt-2">{rating}점</p>
        </div>

        <div>
          <label className="block text-sm font-medium text-gray-700 mb-1.5">
            리뷰 내용 (선택)
          </label>
          <textarea
            value={content}
            onChange={(e) => setContent(e.target.value)}
            placeholder="수선 서비스는 어떠셨나요?"
            className="w-full border border-gray-200 rounded-lg p-3 text-sm resize-none h-32 focus:outline-none focus:ring-2 focus:ring-blue-500"
          />
        </div>

        {error && <p className="text-sm text-red-500">{error}</p>}

        <Button className="w-full" onClick={handleSubmit} disabled={loading}>
          {loading ? "등록 중..." : "리뷰 등록"}
        </Button>
      </div>
    </div>
  );
}
