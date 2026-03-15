export const CATEGORIES = [
  { id: "clothing", label: "의류", icon: "👔" },
  { id: "bags", label: "가방", icon: "👜" },
  { id: "shoes", label: "신발", icon: "👞" },
  { id: "glasses", label: "안경", icon: "👓" },
  { id: "watches", label: "시계", icon: "⌚" },
  { id: "jewelry", label: "주얼리", icon: "💍" },
  { id: "reform", label: "리폼", icon: "✂️" },
  { id: "other", label: "기타", icon: "🔧" },
] as const;

export const RESERVATION_STATUS_LABELS: Record<string, string> = {
  PENDING: "예약대기",
  CONFIRMED: "예약확정",
  COMPLETED: "방문완료",
  CANCELLED: "예약취소",
  CHANGE_REQUESTED: "변경요청",
};

export const RESERVATION_STATUS_COLORS: Record<string, string> = {
  PENDING: "bg-gray-100 text-gray-600",
  CONFIRMED: "bg-[#00C471] text-white",
  COMPLETED: "border border-[#00C471] text-[#00C471] bg-white",
  CANCELLED: "border border-gray-300 text-gray-400 bg-white",
  CHANGE_REQUESTED: "bg-orange-100 text-orange-800",
};

export const SERVICE_FILTER_OPTIONS = [
  "부분가죽교체", "전체가죽교체", "손상복원", "유약수선",
  "스티치수선", "접착수선", "지퍼수선", "파이핑수선",
  "각복원(모서리)", "안감수선", "원단수선/교체", "부분염색",
  "전체염색", "장식수선", "장식도금", "핸들교체",
  "스트랩교체", "스트랩길이수선", "리폼", "클리닝",
] as const;
