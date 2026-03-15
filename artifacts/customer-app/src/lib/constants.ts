export const CATEGORIES = [
  { id: "clothing", label: "의류 수선", icon: "👔" },
  { id: "shoes", label: "신발 수선", icon: "👞" },
  { id: "bags", label: "가방 수선", icon: "👜" },
  { id: "watches", label: "시계 수리", icon: "⌚" },
  { id: "electronics", label: "전자기기", icon: "📱" },
  { id: "furniture", label: "가구 수리", icon: "🪑" },
  { id: "jewelry", label: "귀금속", icon: "💍" },
  { id: "other", label: "기타", icon: "🔧" },
] as const;

export const RESERVATION_STATUS_LABELS: Record<string, string> = {
  PENDING: "대기중",
  CONFIRMED: "확정",
  COMPLETED: "완료",
  CANCELLED: "취소",
  CHANGE_REQUESTED: "변경요청",
};

export const RESERVATION_STATUS_COLORS: Record<string, string> = {
  PENDING: "bg-yellow-100 text-yellow-800",
  CONFIRMED: "bg-blue-100 text-blue-800",
  COMPLETED: "bg-green-100 text-green-800",
  CANCELLED: "bg-gray-100 text-gray-500",
  CHANGE_REQUESTED: "bg-orange-100 text-orange-800",
};
