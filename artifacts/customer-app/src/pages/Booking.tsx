import { useState } from "react";
import { useLocation, useSearch } from "wouter";
import { Calendar, Clock, ChevronLeft, ChevronRight, Check, X } from "lucide-react";
import { apiFetch } from "@/lib/api";
import { useAuth } from "@/lib/auth";

const TIME_SLOTS_AM = ["9:00", "10:30", "11:00", "11:30"];
const TIME_SLOTS_PM = ["12:00", "16:00", "16:30", "17:00", "17:40"];

const DAYS = ["일", "월", "화", "수", "목", "금", "토"];

function getDaysInMonth(year: number, month: number) {
  return new Date(year, month + 1, 0).getDate();
}

function getFirstDayOfMonth(year: number, month: number) {
  return new Date(year, month, 1).getDay();
}

export default function BookingPage() {
  const search = useSearch();
  const sp = new URLSearchParams(search);
  const expertId = sp.get("expertId");
  const shopId = sp.get("shopId");
  const serviceTitle = sp.get("serviceTitle") || "";
  const price = sp.get("price") || "0";

  const { user } = useAuth();
  const [, setLocation] = useLocation();
  const [selectedDate, setSelectedDate] = useState<Date | null>(null);
  const [selectedTime, setSelectedTime] = useState<string>("");
  const [note, setNote] = useState("");
  const [loading, setLoading] = useState(false);
  const [success, setSuccess] = useState(false);
  const [error, setError] = useState("");
  const [showScheduleModal, setShowScheduleModal] = useState(false);
  const [showConfirmModal, setShowConfirmModal] = useState(false);
  const [calendarMonth, setCalendarMonth] = useState(new Date().getMonth());
  const [calendarYear, setCalendarYear] = useState(new Date().getFullYear());
  const [showDateSection, setShowDateSection] = useState(true);
  const [showTimeSection, setShowTimeSection] = useState(false);

  const today = new Date();
  today.setHours(0, 0, 0, 0);

  const handleBook = async () => {
    const parsedExpertId = Number(expertId);
    if (!expertId || !Number.isFinite(parsedExpertId) || parsedExpertId <= 0) {
      setError("전문가 정보가 올바르지 않습니다.");
      return;
    }
    if (!serviceTitle) {
      setError("서비스 정보가 없습니다.");
      return;
    }
    if (!selectedDate || !selectedTime) {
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
      const [hours, minutes] = selectedTime.split(":").map(Number);
      const scheduledAt = new Date(selectedDate);
      scheduledAt.setHours(hours, minutes, 0, 0);
      await apiFetch("/reservations", {
        method: "POST",
        body: JSON.stringify({
          expertId: parsedExpertId,
          shopId: shopId && shopId !== "" ? Number(shopId) : undefined,
          serviceTitle,
          scheduledAt: scheduledAt.toISOString(),
          note: note || undefined,
        }),
      });
      setSuccess(true);
      setShowConfirmModal(false);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "예약에 실패했습니다.");
    } finally {
      setLoading(false);
    }
  };

  if (success) {
    return (
      <div className="flex flex-col items-center justify-center min-h-screen px-6 bg-white">
        <div className="w-32 h-32 bg-[#E8F8EF] rounded-full flex items-center justify-center mb-6">
          <span className="text-6xl">🧑‍🔧</span>
        </div>
        <h2 className="text-xl font-bold text-gray-900 mb-3">예약 신청이 완료되었습니다</h2>
        <p className="text-sm text-gray-500 text-center mb-2">
          전문가가 예약을 확인 중입니다.
        </p>
        <p className="text-sm text-gray-500 text-center mb-8">
          예약이 확정되면 알림으로 안내드릴게요.
        </p>
        <button
          onClick={() => setLocation("/")}
          className="w-full max-w-xs bg-[#00C471] text-white font-semibold py-4 rounded-xl"
        >
          돌아가기
        </button>
      </div>
    );
  }

  const daysInMonth = getDaysInMonth(calendarYear, calendarMonth);
  const firstDay = getFirstDayOfMonth(calendarYear, calendarMonth);

  const formatSelectedDate = () => {
    if (!selectedDate) return "일정 선택";
    const y = selectedDate.getFullYear().toString().slice(2);
    const m = String(selectedDate.getMonth() + 1).padStart(2, "0");
    const d = String(selectedDate.getDate()).padStart(2, "0");
    const dayName = DAYS[selectedDate.getDay()];
    return `${y}년 ${m}월 ${d}일(${dayName})`;
  };

  const formatSelectedTime = () => {
    if (!selectedTime) return "시간 선택";
    const [h, m] = selectedTime.split(":").map(Number);
    const period = h < 12 ? "오전" : "오후";
    const displayH = h <= 12 ? h : h - 12;
    return `${period} ${displayH}시 ${m > 0 ? m + "분" : ""}`.trim();
  };

  const formatSlotLabel = (slot: string) => {
    const [h, m] = slot.split(":").map(Number);
    const displayH = h <= 12 ? h : h - 12;
    return `${displayH}:${String(m).padStart(2, "0")}`;
  };

  return (
    <div className="bg-white min-h-screen">
      <div className="sticky top-0 z-40 bg-white border-b border-gray-100">
        <div className="flex items-center justify-between h-12 px-4">
          <div className="flex items-center gap-2">
            <button onClick={() => window.history.length > 1 ? window.history.back() : setLocation("/")} className="p-1 -ml-1">
              <ChevronLeft size={22} />
            </button>
            <h1 className="text-base font-semibold">장바구니</h1>
          </div>
        </div>
      </div>

      <div className="flex border-b border-gray-100">
        <button className="flex-1 py-3 text-sm font-semibold text-[#00C471] border-b-2 border-[#00C471] text-center">
          방문예약
        </button>
        <button className="flex-1 py-3 text-sm font-medium text-gray-400 text-center">
          픽업서비스
        </button>
      </div>

      <div className="px-4 py-4">
        <div className="flex items-center justify-between bg-gray-50 rounded-xl p-4">
          <div className="flex items-center gap-3">
            <div className="w-12 h-12 bg-gray-200 rounded-full" />
            <div>
              <p className="font-semibold text-gray-900">상호명</p>
              {selectedDate ? (
                <p className="text-xs text-gray-500 mt-0.5">
                  {formatSelectedDate()} {selectedTime && formatSelectedTime()}
                </p>
              ) : (
                <p className="text-xs text-gray-400 mt-0.5">예약 일정을 선택해주세요</p>
              )}
            </div>
          </div>
          <button
            onClick={() => setShowScheduleModal(true)}
            className="px-3 py-1.5 border border-gray-300 rounded-lg text-sm text-gray-600"
          >
            일정 선택
          </button>
        </div>
      </div>

      <div className="px-4 py-2">
        <div className="border-l-2 border-[#00C471] pl-4">
          <div className="flex items-center gap-2 mb-3">
            <div className="w-8 h-8 bg-gray-100 rounded-full" />
            <span className="font-semibold text-sm">전문가</span>
          </div>
          <div className="bg-gray-50 rounded-xl p-4">
            <div className="flex items-start justify-between">
              <div className="flex items-center gap-3">
                <div className="w-12 h-12 bg-gray-200 rounded-lg" />
                <div>
                  <p className="font-semibold text-sm">{serviceTitle}</p>
                  <p className="text-sm text-gray-700">{Number(price).toLocaleString()}원</p>
                </div>
              </div>
              <button className="text-gray-400"><X size={16} /></button>
            </div>
            <div className="mt-3 space-y-1 text-xs text-gray-500 bg-gray-100 rounded-lg p-3">
              <div className="flex justify-between">
                <span>옵션 변경</span>
                <span className="font-semibold text-gray-900">가격 {Number(price).toLocaleString()}원</span>
              </div>
            </div>
          </div>
        </div>
      </div>

      <div className="px-4 py-6">
        <div className="flex items-center justify-between">
          <span className="font-bold text-lg">최종 결제금액</span>
          <span className="text-lg font-bold text-[#00C471]">{Number(price).toLocaleString()}원</span>
        </div>
      </div>

      {error && <p className="text-sm text-red-500 px-4 mb-2">{error}</p>}

      <div className="px-4 pb-8">
        <button
          onClick={() => {
            if (!selectedDate || !selectedTime) {
              setShowScheduleModal(true);
            } else {
              setShowConfirmModal(true);
            }
          }}
          className={`w-full py-4 rounded-xl font-semibold text-sm ${
            selectedDate && selectedTime
              ? "bg-[#00C471] text-white"
              : "bg-gray-300 text-white"
          }`}
        >
          예약하기
        </button>
      </div>

      {showScheduleModal && (
        <div className="fixed inset-0 z-50 flex items-end justify-center">
          <div className="absolute inset-0 bg-black/40" onClick={() => setShowScheduleModal(false)} />
          <div className="relative bg-white w-full max-w-[430px] rounded-t-2xl max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between px-5 py-4 border-b border-gray-100">
              <span className="text-base font-bold">일정선택</span>
              <button onClick={() => setShowScheduleModal(false)}><X size={22} className="text-gray-500" /></button>
            </div>
            <div className="px-5 py-4">
              <h3 className="text-lg font-bold mb-4">예약할 일정을 선택해주세요</h3>

              <button
                onClick={() => { setShowDateSection(!showDateSection); setShowTimeSection(false); }}
                className="w-full flex items-center justify-between py-3 border-b border-gray-100"
              >
                <div className="flex items-center gap-2">
                  <Calendar size={18} className="text-[#00C471]" />
                  <span className="font-semibold text-sm">예약 날짜</span>
                </div>
                <span className="text-sm text-gray-500">{formatSelectedDate()}</span>
              </button>

              {showDateSection && (
                <div className="py-4">
                  <div className="flex items-center justify-between mb-4">
                    <button onClick={() => {
                      if (calendarMonth === 0) { setCalendarMonth(11); setCalendarYear(calendarYear - 1); }
                      else setCalendarMonth(calendarMonth - 1);
                    }}>
                      <ChevronLeft size={20} className="text-gray-500" />
                    </button>
                    <span className="font-semibold">{calendarYear}년 {calendarMonth + 1}월</span>
                    <button onClick={() => {
                      if (calendarMonth === 11) { setCalendarMonth(0); setCalendarYear(calendarYear + 1); }
                      else setCalendarMonth(calendarMonth + 1);
                    }}>
                      <ChevronRight size={20} className="text-gray-500" />
                    </button>
                  </div>
                  <div className="grid grid-cols-7 gap-1 text-center text-sm mb-2">
                    {DAYS.map((d, i) => (
                      <span key={d} className={`py-1 text-xs font-medium ${i === 0 ? "text-red-400" : i === 6 ? "text-blue-400" : "text-gray-500"}`}>
                        {d}
                      </span>
                    ))}
                  </div>
                  <div className="grid grid-cols-7 gap-1 text-center">
                    {Array.from({ length: firstDay }).map((_, i) => (
                      <div key={`empty-${i}`} />
                    ))}
                    {Array.from({ length: daysInMonth }).map((_, i) => {
                      const day = i + 1;
                      const date = new Date(calendarYear, calendarMonth, day);
                      const isPast = date < today;
                      const isSelected = selectedDate && date.toDateString() === selectedDate.toDateString();
                      return (
                        <button
                          key={day}
                          disabled={isPast}
                          onClick={() => {
                            setSelectedDate(date);
                            setShowDateSection(false);
                            setShowTimeSection(true);
                          }}
                          className={`w-9 h-9 mx-auto rounded-full text-sm flex items-center justify-center ${
                            isPast ? "text-gray-300" :
                            isSelected ? "bg-[#00C471] text-white font-bold" :
                            "text-gray-700 hover:bg-gray-100"
                          }`}
                        >
                          {day}
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}

              <button
                onClick={() => { setShowTimeSection(!showTimeSection); setShowDateSection(false); }}
                className="w-full flex items-center justify-between py-3 border-b border-gray-100"
              >
                <div className="flex items-center gap-2">
                  <Clock size={18} className="text-[#00C471]" />
                  <span className="font-semibold text-sm">예약 시간</span>
                </div>
                <span className="text-sm text-gray-500">{formatSelectedTime()}</span>
              </button>

              {showTimeSection && selectedDate && (
                <div className="py-4">
                  <p className="text-sm text-gray-500 mb-3">오전</p>
                  <div className="grid grid-cols-4 gap-2 mb-4">
                    {TIME_SLOTS_AM.map((t) => (
                      <button
                        key={t}
                        onClick={() => setSelectedTime(t)}
                        className={`py-2.5 rounded-lg text-sm font-medium border ${
                          selectedTime === t
                            ? "bg-[#00C471] text-white border-[#00C471]"
                            : "border-gray-300 text-gray-700"
                        }`}
                      >
                        {formatSlotLabel(t)}
                      </button>
                    ))}
                  </div>
                  <p className="text-sm text-gray-500 mb-3">오후</p>
                  <div className="grid grid-cols-4 gap-2">
                    {TIME_SLOTS_PM.map((t) => (
                      <button
                        key={t}
                        onClick={() => setSelectedTime(t)}
                        className={`py-2.5 rounded-lg text-sm font-medium border ${
                          selectedTime === t
                            ? "bg-[#00C471] text-white border-[#00C471]"
                            : "border-gray-300 text-gray-700"
                        }`}
                      >
                        {formatSlotLabel(t)}
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </div>
            <div className="px-5 py-4 border-t border-gray-100">
              <button
                onClick={() => setShowScheduleModal(false)}
                disabled={!selectedDate || !selectedTime}
                className={`w-full py-4 rounded-xl font-semibold text-sm ${
                  selectedDate && selectedTime
                    ? "bg-[#00C471] text-white"
                    : "bg-gray-300 text-white"
                }`}
              >
                설정하기
              </button>
            </div>
          </div>
        </div>
      )}

      {showConfirmModal && (
        <div className="fixed inset-0 z-50 flex items-end justify-center">
          <div className="absolute inset-0 bg-black/40" onClick={() => setShowConfirmModal(false)} />
          <div className="relative bg-white w-full max-w-[430px] rounded-t-2xl max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between px-5 py-4 border-b border-gray-100">
              <span className="text-base font-bold">예약하기</span>
              <button onClick={() => setShowConfirmModal(false)}><X size={22} className="text-gray-500" /></button>
            </div>
            <div className="px-5 py-4">
              <h3 className="text-lg font-bold mb-4">아래 내용이 맞는지 확인해주세요</h3>

              <div className="border border-gray-200 rounded-xl p-4 mb-4">
                <div className="flex items-center gap-3">
                  <div className="w-12 h-12 bg-gray-200 rounded-full" />
                  <div>
                    <p className="font-semibold">상호명</p>
                    <p className="text-sm text-gray-500">{formatSelectedDate()} {formatSelectedTime()}</p>
                  </div>
                </div>
              </div>

              <div className="border border-gray-200 rounded-xl p-4 mb-4">
                <div className="flex items-center gap-3 mb-2">
                  <div className="w-8 h-8 bg-gray-100 rounded-full" />
                  <span className="font-semibold text-sm">전문가</span>
                </div>
                <div className="flex justify-between text-sm">
                  <span>{serviceTitle}</span>
                  <span className="font-semibold">{Number(price).toLocaleString()}원</span>
                </div>
                <div className="flex justify-between mt-2 pt-2 border-t border-gray-100">
                  <span className="text-sm">가격</span>
                  <span className="text-[#00C471] font-bold">{Number(price).toLocaleString()}원</span>
                </div>
              </div>

              <div className="border border-gray-200 rounded-xl p-4 mb-4">
                <div className="flex items-center justify-between mb-3">
                  <span className="font-semibold text-sm">예약자 정보</span>
                  <button className="text-xs border border-gray-300 rounded-lg px-2 py-1">수정하기</button>
                </div>
                <div className="space-y-2 text-sm">
                  <div className="flex justify-between">
                    <span className="text-gray-500">예약자</span>
                    <span>{user?.name || "홍길동"}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-gray-500">연락처</span>
                    <span>010-1234-1234</span>
                  </div>
                </div>
              </div>
            </div>
            <div className="flex gap-3 px-5 py-4 border-t border-gray-100">
              <button
                onClick={() => setShowConfirmModal(false)}
                className="flex-1 py-3 rounded-xl border border-[#00C471] text-[#00C471] font-semibold text-sm"
              >
                수정하기
              </button>
              <button
                onClick={handleBook}
                disabled={loading}
                className="flex-[2] py-3 rounded-xl bg-[#00C471] text-white font-semibold text-sm disabled:opacity-50"
              >
                {loading ? "예약 중..." : "예약 신청하기"}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
