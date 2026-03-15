import { useState } from "react";
import { useLocation, useSearch } from "wouter";
import { Star, Camera, X } from "lucide-react";
import { apiFetch } from "@/lib/api";

const RATING_CATEGORIES = [
  { key: "repair", label: "수선" },
  { key: "price", label: "가격" },
  { key: "service", label: "서비스" },
];

export default function ReviewWritePage() {
  const search = useSearch();
  const sp = new URLSearchParams(search);
  const reservationId = sp.get("reservationId");
  const shopId = sp.get("shopId");
  const expertId = sp.get("expertId");

  const [, setLocation] = useLocation();
  const [ratings, setRatings] = useState<Record<string, number>>({ repair: 0, price: 0, service: 0 });
  const [content, setContent] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState(false);

  const overallRating = Math.round(
    Object.values(ratings).reduce((a, b) => a + b, 0) / Object.values(ratings).length
  );

  const isValid = Object.values(ratings).every((r) => r > 0) && content.length >= 20;

  const handleSubmit = async () => {
    if (!isValid) return;
    setLoading(true);
    setError("");
    try {
      await apiFetch("/reviews", {
        method: "POST",
        body: JSON.stringify({
          reservationId: reservationId ? Number(reservationId) : undefined,
          shopId: shopId ? Number(shopId) : undefined,
          expertId: expertId ? Number(expertId) : undefined,
          rating: overallRating,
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
        <div className="w-20 h-20 bg-[#E8F8EF] rounded-full flex items-center justify-center mb-4">
          <span className="text-[#00C471] text-3xl">✓</span>
        </div>
        <h2 className="text-xl font-bold text-gray-900 mb-2">리뷰 등록 완료!</h2>
        <p className="text-sm text-gray-500 mb-6">소중한 리뷰 감사합니다.</p>
        <button
          onClick={() => setLocation("/reservations")}
          className="bg-[#00C471] text-white px-8 py-3 rounded-xl font-semibold"
        >
          돌아가기
        </button>
      </div>
    );
  }

  return (
    <div className="bg-white min-h-screen">
      <div className="sticky top-0 z-40 bg-white border-b border-gray-100">
        <div className="flex items-center justify-between h-12 px-4">
          <span className="text-base font-semibold">리뷰 작성</span>
          <button onClick={() => window.history.back()}><X size={22} className="text-gray-500" /></button>
        </div>
      </div>

      <div className="px-4 py-5 space-y-6">
        <div className="flex items-center gap-3">
          <div className="w-12 h-12 bg-gray-100 rounded-full flex items-center justify-center">
            <span className="text-gray-400">👤</span>
          </div>
          <div>
            <p className="text-xs text-gray-500">상호명 상호명</p>
            <p className="font-semibold">홍길동 전문가</p>
          </div>
        </div>

        <div>
          <h3 className="font-bold text-gray-900 mb-4">
            전문가님의 서비스는 어떠셨나요? <span className="text-red-400 text-sm">(필수)</span>
          </h3>
          <div className="space-y-4">
            {RATING_CATEGORIES.map((cat) => (
              <div key={cat.key} className="flex items-center justify-between">
                <span className="text-sm font-medium text-gray-700 w-16">{cat.label}</span>
                <div className="flex gap-1">
                  {[1, 2, 3, 4, 5].map((n) => (
                    <button
                      key={n}
                      onClick={() => setRatings((prev) => ({ ...prev, [cat.key]: n }))}
                      className="p-0.5"
                    >
                      <Star
                        size={28}
                        className={
                          n <= ratings[cat.key]
                            ? "text-[#00C471] fill-[#00C471]"
                            : "text-gray-200"
                        }
                      />
                    </button>
                  ))}
                </div>
              </div>
            ))}
          </div>
        </div>

        <div>
          <h3 className="font-bold text-gray-900 mb-2">
            자세한 후기를 작성해주세요 <span className="text-red-400 text-sm">(필수)</span>
          </h3>
          <textarea
            value={content}
            onChange={(e) => setContent(e.target.value)}
            placeholder="최소 20자 이상 작성해주세요"
            className="w-full border border-gray-200 rounded-xl p-4 text-sm resize-none h-32 focus:outline-none focus:ring-2 focus:ring-[#00C471]"
          />
          <p className="text-xs text-gray-400 mt-1 text-right">{content.length}자</p>
        </div>

        <div>
          <h3 className="font-bold text-gray-900 mb-2">
            사진을 첨부해주세요 <span className="text-gray-400 text-sm font-normal">(선택)</span>
          </h3>
          <button className="w-20 h-20 border-2 border-dashed border-gray-300 rounded-xl flex flex-col items-center justify-center gap-1 text-gray-400">
            <Camera size={20} />
            <span className="text-[10px]">사진 업로드</span>
          </button>
        </div>

        {error && <p className="text-sm text-red-500">{error}</p>}

        <button
          onClick={handleSubmit}
          disabled={!isValid || loading}
          className={`w-full py-4 rounded-xl font-semibold text-sm ${
            isValid ? "bg-[#00C471] text-white" : "bg-gray-300 text-white"
          }`}
        >
          {loading ? "등록 중..." : "작성완료"}
        </button>
      </div>
    </div>
  );
}
