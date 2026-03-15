import { useState, useEffect } from "react";
import { useParams, useLocation } from "wouter";
import { Calendar, User, Store, MessageCircle, XCircle } from "lucide-react";
import { apiFetch } from "@/lib/api";
import { Button } from "@/components/ui/button";
import BackHeader from "@/components/BackHeader";
import { RESERVATION_STATUS_LABELS, RESERVATION_STATUS_COLORS } from "@/lib/constants";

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
  const [reservation, setReservation] = useState<ReservationInfo | null>(null);
  const [loading, setLoading] = useState(true);
  const [cancelling, setCancelling] = useState(false);
  const [error, setError] = useState("");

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
        <BackHeader title="예약 상세" />
        <div className="flex justify-center py-20">
          <div className="w-6 h-6 border-2 border-blue-600 border-t-transparent rounded-full animate-spin" />
        </div>
      </div>
    );
  }

  if (!reservation) {
    return (
      <div>
        <BackHeader title="예약 상세" />
        <div className="text-center py-20 text-gray-400">
          {error || "예약을 찾을 수 없습니다."}
        </div>
      </div>
    );
  }

  const canCancel = reservation.status !== "COMPLETED" && reservation.status !== "CANCELLED";
  const canReview = reservation.status === "COMPLETED";

  return (
    <div>
      <BackHeader title="예약 상세" />

      <div className="px-4 py-5 space-y-5">
        <div className="flex items-center justify-between">
          <h2 className="text-lg font-bold text-gray-900">{reservation.serviceTitle}</h2>
          <span
            className={`text-xs px-3 py-1 rounded-full font-medium ${
              RESERVATION_STATUS_COLORS[reservation.status] || "bg-gray-100"
            }`}
          >
            {RESERVATION_STATUS_LABELS[reservation.status] || reservation.status}
          </span>
        </div>

        <div className="space-y-3">
          <div className="flex items-center gap-3 text-sm">
            <Calendar size={16} className="text-gray-400 shrink-0" />
            <span className="text-gray-700">
              {new Date(reservation.scheduledAt).toLocaleDateString("ko-KR", {
                year: "numeric",
                month: "long",
                day: "numeric",
                weekday: "short",
                hour: "2-digit",
                minute: "2-digit",
              })}
            </span>
          </div>
          {reservation.shopName && (
            <div className="flex items-center gap-3 text-sm">
              <Store size={16} className="text-gray-400 shrink-0" />
              <span className="text-gray-700">{reservation.shopName}</span>
            </div>
          )}
          {reservation.expertName && (
            <div className="flex items-center gap-3 text-sm">
              <User size={16} className="text-gray-400 shrink-0" />
              <span className="text-gray-700">{reservation.expertName}</span>
            </div>
          )}
        </div>

        {reservation.adminMemo && (
          <div className="bg-gray-50 rounded-xl p-3">
            <p className="text-xs font-medium text-gray-500 mb-1">메모</p>
            <p className="text-sm text-gray-700">{reservation.adminMemo}</p>
          </div>
        )}

        <div className="text-xs text-gray-400">
          접수일: {new Date(reservation.createdAt).toLocaleDateString("ko-KR")}
        </div>

        <div className="space-y-2 pt-2">
          {reservation.expertId && (
            <Button
              variant="outline"
              className="w-full"
              onClick={() => setLocation(`/chat/expert-${reservation.expertId}`)}
            >
              <MessageCircle size={16} className="mr-2" />
              채팅 문의
            </Button>
          )}
          {canReview && (
            <Button
              className="w-full"
              onClick={() =>
                setLocation(
                  `/review?reservationId=${reservation.id}&shopId=${reservation.shopId || ""}&expertId=${reservation.expertId || ""}`,
                )
              }
            >
              리뷰 작성
            </Button>
          )}
          {canCancel && (
            <Button
              variant="destructive"
              className="w-full"
              onClick={handleCancel}
              disabled={cancelling}
            >
              <XCircle size={16} className="mr-2" />
              {cancelling ? "취소 중..." : "예약 취소"}
            </Button>
          )}
        </div>
      </div>
    </div>
  );
}
