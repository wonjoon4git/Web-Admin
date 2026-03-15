import { useState } from "react";
import { useLocation, useSearch } from "wouter";
import { Calendar, CheckCircle } from "lucide-react";
import { apiFetch } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import BackHeader from "@/components/BackHeader";

export default function BookingPage() {
  const search = useSearch();
  const sp = new URLSearchParams(search);
  const expertId = sp.get("expertId");
  const shopId = sp.get("shopId");
  const serviceTitle = sp.get("serviceTitle") || "";
  const price = sp.get("price") || "0";

  const { user } = useAuth();
  const [, setLocation] = useLocation();
  const [date, setDate] = useState("");
  const [time, setTime] = useState("10:00");
  const [note, setNote] = useState("");
  const [loading, setLoading] = useState(false);
  const [success, setSuccess] = useState(false);
  const [error, setError] = useState("");

  const handleBook = async () => {
    const parsedExpertId = Number(expertId);
    if (!expertId || !Number.isFinite(parsedExpertId) || parsedExpertId <= 0) {
      setError("전문가 정보가 올바르지 않습니다. 다시 시도해주세요.");
      return;
    }
    if (!serviceTitle) {
      setError("서비스 정보가 없습니다. 다시 시도해주세요.");
      return;
    }
    if (!date || !time) {
      setError("날짜와 시간을 선택해주세요.");
      return;
    }
    if (!user) {
      setLocation("/login");
      return;
    }
    setLoading(true);
    setError("");
    try {
      const scheduledAt = new Date(`${date}T${time}:00`).toISOString();
      await apiFetch("/reservations", {
        method: "POST",
        body: JSON.stringify({
          expertId: parsedExpertId,
          shopId: shopId && shopId !== "" ? Number(shopId) : undefined,
          serviceTitle,
          scheduledAt,
          note: note || undefined,
        }),
      });
      setSuccess(true);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "예약에 실패했습니다.");
    } finally {
      setLoading(false);
    }
  };

  if (success) {
    return (
      <div className="flex flex-col items-center justify-center min-h-screen px-6 bg-white">
        <CheckCircle size={64} className="text-green-500 mb-4" />
        <h2 className="text-xl font-bold text-gray-900 mb-2">예약 완료!</h2>
        <p className="text-sm text-gray-500 text-center mb-6">
          예약이 성공적으로 접수되었습니다.<br />
          전문가 확인 후 확정됩니다.
        </p>
        <div className="flex gap-3">
          <Button variant="outline" onClick={() => setLocation("/reservations")}>
            내 예약 보기
          </Button>
          <Button onClick={() => setLocation("/")}>홈으로</Button>
        </div>
      </div>
    );
  }

  return (
    <div>
      <BackHeader title="예약하기" />

      <div className="px-4 py-5 space-y-5">
        <div className="bg-blue-50 rounded-xl p-4">
          <p className="text-sm font-semibold text-blue-900">
            {serviceTitle}
          </p>
          {Number(price) > 0 && (
            <p className="text-lg font-bold text-blue-600 mt-1">
              {Number(price).toLocaleString()}원
            </p>
          )}
        </div>

        <div>
          <label className="block text-sm font-medium text-gray-700 mb-1.5">
            <Calendar size={14} className="inline mr-1" />
            예약 날짜
          </label>
          <Input
            type="date"
            value={date}
            onChange={(e) => setDate(e.target.value)}
            min={new Date().toISOString().split("T")[0]}
          />
        </div>

        <div>
          <label className="block text-sm font-medium text-gray-700 mb-1.5">
            예약 시간
          </label>
          <div className="grid grid-cols-4 gap-2">
            {["09:00", "10:00", "11:00", "13:00", "14:00", "15:00", "16:00", "17:00"].map(
              (t) => (
                <button
                  key={t}
                  onClick={() => setTime(t)}
                  className={`py-2 rounded-lg text-sm font-medium transition ${
                    time === t
                      ? "bg-blue-600 text-white"
                      : "bg-gray-50 text-gray-700 hover:bg-gray-100"
                  }`}
                >
                  {t}
                </button>
              ),
            )}
          </div>
        </div>

        <div>
          <label className="block text-sm font-medium text-gray-700 mb-1.5">
            요청사항 (선택)
          </label>
          <textarea
            value={note}
            onChange={(e) => setNote(e.target.value)}
            placeholder="수선 관련 요청사항을 적어주세요"
            className="w-full border border-gray-200 rounded-lg p-3 text-sm resize-none h-24 focus:outline-none focus:ring-2 focus:ring-blue-500"
          />
        </div>

        {error && <p className="text-sm text-red-500">{error}</p>}

        <Button className="w-full" onClick={handleBook} disabled={loading}>
          {loading ? "예약 중..." : "예약하기"}
        </Button>
      </div>
    </div>
  );
}
