import { useState, useEffect } from "react";
import { useParams, useLocation } from "wouter";
import { Calendar, User, Store, MapPin, Phone, X, ChevronDown, ChevronUp } from "lucide-react";
import { apiFetch } from "@/lib/api";
import { RESERVATION_STATUS_LABELS, RESERVATION_STATUS_COLORS } from "@/lib/constants";
import { useAuth } from "@/lib/auth";

interface ReservationInfo {
  id: number;
  serviceTitle: string;
  status: string;
  scheduledAt: string;
  shopName: string | null;
  shopId: number | null;
  expertName: string | null;
  expertId: number | null;
  customerName: string | null;
  adminMemo: string | null;
  createdAt: string;
  updatedAt: string;
}

export default function ReservationDetailPage() {
  const params = useParams<{ reservationId: string }>();
  const [, setLocation] = useLocation();
  const { user } = useAuth();
  const [reservation, setReservation] = useState<ReservationInfo | null>(null);
  const [loading, setLoading] = useState(true);
  const [cancelling, setCancelling] = useState(false);
  const [error, setError] = useState("");
  const [showDetails, setShowDetails] = useState(false);

  useEffect(() => {
    apiFetch<{ reservations: ReservationInfo[] }>("/my/reservations?limit=1000")
      .then((data) => {
        const found = data.reservations.find((r) => r.id === Number(params.reservationId));
        setReservation(found || null);
      })
      .catch((err) => {
        setError(err instanceof Error ? err.message : "예약 정보를 불러올 수 없습니다.");
      })
      .finally(() => setLoading(false));
  }, [params.reservationId]);

  const handleCancel = async () => {
    if (!reservation) return;
    if (!window.confirm("예약을 취소하시겠습니까?")) return;
    setCancelling(true);
    try {
      await apiFetch(`/reservations/${reservation.id}/cancel`, { method: "PATCH" });
      setReservation((prev) => (prev ? { ...prev, status: "CANCELLED" } : null));
    } catch {}
    setCancelling(false);
  };

  if (loading) {
    return (
      <div>
        <div className="sticky top-0 z-40 bg-white border-b border-gray-100 h-12 flex items-center justify-between px-4">
          <span className="text-base font-semibold">예약 상세</span>
          <button onClick={() => window.history.back()}><X size={22} /></button>
        </div>
        <div className="flex justify-center py-20">
          <div className="w-6 h-6 border-2 border-[#00C471] border-t-transparent rounded-full animate-spin" />
        </div>
      </div>
    );
  }

  if (!reservation) {
    return (
      <div>
        <div className="sticky top-0 z-40 bg-white border-b border-gray-100 h-12 flex items-center justify-between px-4">
          <span className="text-base font-semibold">예약 상세</span>
          <button onClick={() => window.history.back()}><X size={22} /></button>
        </div>
        <div className="text-center py-20 text-gray-400">{error || "예약을 찾을 수 없습니다."}</div>
      </div>
    );
  }

  const canCancel = reservation.status !== "COMPLETED" && reservation.status !== "CANCELLED";
  const canReview = reservation.status === "COMPLETED";

  const formatDate = () => {
    const d = new Date(reservation.scheduledAt);
    const DAYS = ["일", "월", "화", "수", "목", "금", "토"];
    return `${d.getFullYear().toString().slice(2)}.${String(d.getMonth() + 1).padStart(2, "0")}.${String(d.getDate()).padStart(2, "0")}(${DAYS[d.getDay()]}) ${d.toLocaleTimeString("ko-KR", { hour: "2-digit", minute: "2-digit", hour12: true })}`;
  };

  return (
    <div className="bg-white min-h-screen">
      <div className="sticky top-0 z-40 bg-white border-b border-gray-100">
        <div className="flex items-center justify-between h-12 px-4">
          <span className="text-base font-semibold">예약 상세</span>
          <button onClick={() => window.history.back()}><X size={22} className="text-gray-500" /></button>
        </div>
      </div>

      <div className="px-4 py-5">
        <h2 className="text-lg font-bold mb-4">예약 내역을 확인해주세요</h2>

        <div className="border border-gray-200 rounded-xl p-4 mb-4">
          <div className="flex items-center gap-3">
            <div className="w-12 h-12 bg-gray-200 rounded-full" />
            <div>
              <p className="font-semibold">{reservation.shopName || "상호명"}</p>
              <p className="text-sm text-gray-500">{formatDate()}</p>
            </div>
          </div>
        </div>

        <div className="border border-gray-200 rounded-xl p-4 mb-4">
          <button
            onClick={() => setShowDetails(!showDetails)}
            className="w-full flex items-center justify-between"
          >
            <div className="flex items-center gap-3">
              <div className="w-8 h-8 bg-gray-100 rounded-full" />
              <span className="font-semibold text-sm">
                {reservation.expertName || "전문가"} 외 N건
              </span>
            </div>
            {showDetails ? <ChevronUp size={18} /> : <ChevronDown size={18} />}
          </button>

          {showDetails && (
            <div className="mt-3 pt-3 border-t border-gray-100">
              <div className="flex items-center gap-2 mb-2">
                <div className="w-6 h-6 bg-gray-100 rounded-full" />
                <span className="text-sm font-semibold">{reservation.expertName || "전문가"}</span>
              </div>
              <div className="space-y-1 text-sm">
                <div className="flex justify-between">
                  <span>{reservation.serviceTitle}</span>
                </div>
              </div>
            </div>
          )}
        </div>

        <div className="border border-gray-200 rounded-xl p-4 mb-4">
          <div className="flex items-center justify-between mb-3">
            <span className="font-semibold text-sm">예약자 정보</span>
            <button className="text-xs border border-gray-300 rounded-lg px-2 py-1">수정하기</button>
          </div>
          <div className="space-y-2 text-sm">
            <div className="flex justify-between">
              <span className="text-gray-500">예약자</span>
              <span>{user?.name || reservation.customerName || "-"}</span>
            </div>
          </div>
        </div>

        {reservation.shopName && (
          <div className="border border-gray-200 rounded-xl p-4 mb-4">
            <h3 className="font-semibold text-sm mb-3">위치</h3>
            <div className="space-y-2 text-sm">
              <div className="flex justify-between">
                <span className="text-gray-500">매장</span>
                <span>{reservation.shopName}</span>
              </div>
            </div>
          </div>
        )}

        {canCancel && (
          <button
            onClick={handleCancel}
            disabled={cancelling}
            className="w-full py-3 rounded-xl border border-[#00C471] text-[#00C471] font-semibold text-sm mt-2"
          >
            {cancelling ? "취소 중..." : "예약 취소하기"}
          </button>
        )}

        {canReview && (
          <button
            onClick={() =>
              setLocation(
                `/review?reservationId=${reservation.id}&shopId=${reservation.shopId || ""}&expertId=${reservation.expertId || ""}`,
              )
            }
            className="w-full py-3 rounded-xl bg-[#00C471] text-white font-semibold text-sm mt-2"
          >
            리뷰 작성
          </button>
        )}
      </div>
    </div>
  );
}
