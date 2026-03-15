import { useState, useEffect } from "react";
import { Link, useLocation } from "wouter";
import { ClipboardList, ChevronRight } from "lucide-react";
import { apiFetch } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { Button } from "@/components/ui/button";
import { RESERVATION_STATUS_LABELS, RESERVATION_STATUS_COLORS } from "@/lib/constants";

interface Reservation {
  id: number;
  serviceTitle: string;
  status: string;
  scheduledAt: string;
  shopName: string | null;
  expertName: string | null;
  createdAt: string;
}

export default function ReservationsPage() {
  const { user } = useAuth();
  const [, setLocation] = useLocation();
  const [reservations, setReservations] = useState<Reservation[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!user) return;
    apiFetch<{ reservations: Reservation[] }>("/my/reservations")
      .then((data) => setReservations(data.reservations))
      .catch(() => {})
      .finally(() => setLoading(false));
  }, [user]);

  if (!user) {
    return (
      <div className="flex flex-col items-center justify-center min-h-screen px-6">
        <ClipboardList size={48} className="text-gray-300 mb-4" />
        <p className="text-gray-500 text-sm mb-4">로그인 후 이용 가능합니다.</p>
        <Button onClick={() => setLocation("/login")}>로그인</Button>
      </div>
    );
  }

  return (
    <div className="bg-white min-h-screen">
      <div className="px-4 pt-12 pb-4">
        <h1 className="text-lg font-bold text-gray-900">마이수선</h1>
      </div>

      {loading ? (
        <div className="flex justify-center py-16">
          <div className="w-6 h-6 border-2 border-blue-600 border-t-transparent rounded-full animate-spin" />
        </div>
      ) : reservations.length === 0 ? (
        <div className="flex flex-col items-center py-20 px-6">
          <ClipboardList size={48} className="text-gray-200 mb-3" />
          <p className="text-gray-400 text-sm">아직 예약 내역이 없습니다.</p>
          <Button variant="outline" className="mt-4" onClick={() => setLocation("/")}>
            수선집 둘러보기
          </Button>
        </div>
      ) : (
        <div className="px-4 space-y-3 pb-4">
          {reservations.map((res) => (
            <Link key={res.id} href={`/reservation/${res.id}`}>
              <div className="border border-gray-100 rounded-xl p-4 hover:shadow-sm transition">
                <div className="flex items-start justify-between">
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2">
                      <h3 className="font-semibold text-gray-900 text-sm truncate">
                        {res.serviceTitle}
                      </h3>
                      <span
                        className={`shrink-0 text-[10px] px-2 py-0.5 rounded-full font-medium ${
                          RESERVATION_STATUS_COLORS[res.status] || "bg-gray-100 text-gray-600"
                        }`}
                      >
                        {RESERVATION_STATUS_LABELS[res.status] || res.status}
                      </span>
                    </div>
                    {res.shopName && (
                      <p className="text-xs text-gray-500 mt-0.5">{res.shopName}</p>
                    )}
                    {res.expertName && (
                      <p className="text-xs text-gray-400 mt-0.5">전문가: {res.expertName}</p>
                    )}
                    <p className="text-xs text-gray-400 mt-1">
                      {new Date(res.scheduledAt).toLocaleDateString("ko-KR", {
                        year: "numeric",
                        month: "long",
                        day: "numeric",
                        hour: "2-digit",
                        minute: "2-digit",
                      })}
                    </p>
                  </div>
                  <ChevronRight size={16} className="text-gray-300 shrink-0 mt-1" />
                </div>
              </div>
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}
