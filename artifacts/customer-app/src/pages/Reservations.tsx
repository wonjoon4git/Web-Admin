import { useState, useEffect } from "react";
import { Link, useLocation } from "wouter";
import { ClipboardList, ChevronLeft } from "lucide-react";
import { apiFetch } from "@/lib/api";
import { useAuth } from "@/lib/auth";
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

const STATUS_TABS = [
  { label: "방문예정", filter: ["PENDING", "CONFIRMED", "CHANGE_REQUESTED"] },
  { label: "방문완료", filter: ["COMPLETED"] },
  { label: "예약취소", filter: ["CANCELLED"] },
];

export default function ReservationsPage() {
  const { user } = useAuth();
  const [, setLocation] = useLocation();
  const [reservations, setReservations] = useState<Reservation[]>([]);
  const [loading, setLoading] = useState(true);
  const [mainTab, setMainTab] = useState<"reservations" | "inquiries">("reservations");
  const [statusTab, setStatusTab] = useState(0);

  useEffect(() => {
    if (!user) return;
    apiFetch<{ reservations: Reservation[] }>("/my/reservations?limit=1000")
      .then((data) => setReservations(data.reservations))
      .catch(() => {})
      .finally(() => setLoading(false));
  }, [user]);

  if (!user) {
    return (
      <div className="flex flex-col items-center justify-center min-h-screen px-6">
        <ClipboardList size={48} className="text-gray-300 mb-4" />
        <p className="text-gray-500 text-sm mb-4">로그인 후 이용 가능합니다.</p>
        <button
          onClick={() => setLocation("/login")}
          className="bg-[#00C471] text-white px-6 py-2.5 rounded-xl font-semibold text-sm"
        >
          로그인
        </button>
      </div>
    );
  }

  const tab = STATUS_TABS[statusTab];
  const filtered = reservations.filter((r) => tab.filter.includes(r.status));

  return (
    <div className="bg-white min-h-screen">
      <div className="sticky top-0 z-40 bg-white">
        <div className="flex items-center h-12 px-4 pt-8">
          <button onClick={() => window.history.back()} className="p-1 -ml-1 mr-2">
            <ChevronLeft size={22} />
          </button>
          <h1 className="text-base font-semibold">마이수선</h1>
        </div>

        <div className="flex border-b border-gray-100 mt-2">
          <button
            onClick={() => setMainTab("reservations")}
            className={`flex-1 py-3 text-sm font-semibold text-center relative ${
              mainTab === "reservations" ? "text-[#00C471]" : "text-gray-400"
            }`}
          >
            나의 예약
            {mainTab === "reservations" && <div className="absolute bottom-0 left-0 right-0 h-0.5 bg-[#00C471]" />}
          </button>
          <button
            onClick={() => { setMainTab("inquiries"); setLocation("/chat/list"); }}
            className={`flex-1 py-3 text-sm font-semibold text-center relative ${
              mainTab === "inquiries" ? "text-[#00C471]" : "text-gray-400"
            }`}
          >
            문의
            {mainTab === "inquiries" && <div className="absolute bottom-0 left-0 right-0 h-0.5 bg-[#00C471]" />}
          </button>
        </div>

        <div className="flex gap-2 px-4 py-3">
          {STATUS_TABS.map((t, i) => (
            <button
              key={t.label}
              onClick={() => setStatusTab(i)}
              className={`px-4 py-1.5 rounded-full text-sm font-medium border transition ${
                statusTab === i
                  ? "bg-[#00C471] text-white border-[#00C471]"
                  : "bg-white text-gray-600 border-gray-300"
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>
      </div>

      {loading ? (
        <div className="flex justify-center py-16">
          <div className="w-6 h-6 border-2 border-[#00C471] border-t-transparent rounded-full animate-spin" />
        </div>
      ) : filtered.length === 0 ? (
        <div className="flex flex-col items-center py-20 px-6">
          <ClipboardList size={48} className="text-gray-200 mb-3" />
          <p className="text-gray-400 text-sm">{tab.label} 예약이 없습니다.</p>
        </div>
      ) : (
        <div className="px-4 space-y-3 pb-4">
          {filtered.map((res) => (
            <Link key={res.id} href={`/reservation/${res.id}`}>
              <div className="border border-gray-100 rounded-xl p-4">
                <div className="flex items-center gap-2 mb-2">
                  <span
                    className={`text-[11px] px-2.5 py-0.5 rounded-full font-medium ${
                      RESERVATION_STATUS_COLORS[res.status] || "bg-gray-100 text-gray-600"
                    }`}
                  >
                    {RESERVATION_STATUS_LABELS[res.status] || res.status}
                  </span>
                  <span className="text-[11px] bg-[#E8F8EF] text-[#00C471] px-2 py-0.5 rounded-full">
                    {res.serviceTitle.includes("가방") ? "가방수선" : "의류수선"}
                  </span>
                </div>
                <div className="flex items-start gap-3">
                  <div className="w-12 h-12 bg-gray-100 rounded-full shrink-0 flex items-center justify-center">
                    <span className="text-gray-400 text-sm">{res.expertName?.charAt(0) || "?"}</span>
                  </div>
                  <div className="flex-1 min-w-0">
                    {res.shopName && (
                      <p className="text-xs text-gray-500">{res.shopName}</p>
                    )}
                    {res.expertName && (
                      <p className="font-semibold text-sm text-gray-900">{res.expertName} 전문가</p>
                    )}
                    <p className="text-xs text-gray-500 mt-0.5">
                      {new Date(res.scheduledAt).toLocaleDateString("ko-KR", {
                        year: "2-digit",
                        month: "2-digit",
                        day: "2-digit",
                        weekday: "short",
                      })}{" "}
                      {new Date(res.scheduledAt).toLocaleTimeString("ko-KR", {
                        hour: "2-digit",
                        minute: "2-digit",
                        hour12: true,
                      })}
                    </p>
                  </div>
                </div>
                {res.status === "COMPLETED" && (
                  <button
                    onClick={(e) => {
                      e.preventDefault();
                      e.stopPropagation();
                      setLocation(`/review?reservationId=${res.id}&shopId=&expertId=`);
                    }}
                    className="mt-3 text-sm text-[#00C471] font-medium flex items-center gap-1"
                  >
                    ✏️ 리뷰 작성하기
                  </button>
                )}
              </div>
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}
