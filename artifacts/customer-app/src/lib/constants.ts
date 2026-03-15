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

export const CATEGORY_FILTER_OPTIONS: Record<string, string[]> = {
  bags: [
    "부분가죽교체", "전체가죽교체", "손상복원", "유약수선",
    "스티치수선", "접착수선", "지퍼수선", "파이핑수선",
    "각복원(모서리)", "안감수선", "원단수선/교체", "부분염색",
    "전체염색", "장식수선", "장식도금", "핸들교체",
    "스트랩교체", "스트랩길이수선", "리폼", "클리닝",
  ],
  clothing: [
    "기장수선", "허리수선", "통수선", "품/어깨수선",
    "소매수선", "지퍼수선", "단추/스냅수선", "찢김/터짐수선",
    "안감수선", "주머니수선", "밴딩수선", "니트수선",
    "패치수선", "가죽의류수선", "클리닝",
  ],
  shoes: [
    "밑창교체", "힐수선/교체", "밑창보강", "접착수선",
    "봉제수선", "가죽복원", "스웨이드복원", "부분염색",
    "전체염색", "지퍼수선", "끈/부자재교체", "발볼늘림",
    "인솔교체", "내부수선", "클리닝", "방수코팅",
  ],
  glasses: [
    "피팅/정렬", "코패드교체", "다리수선/교체", "나사/부품교체",
    "힌지수선", "프레임교정", "프레임접합", "렌즈교체",
    "세척/클리닝", "코팅/틴트", "체인/스트랩",
  ],
  watches: [
    "배터리교체", "방수점검", "패킹교체", "오버홀",
    "점검/수리", "오차조정", "용두수리", "유리교체",
    "폴리싱", "브러싱", "베젤수리", "다이얼/핸즈수리",
    "줄길이조절", "줄교체", "버클수리", "세척/탈자",
  ],
  jewelry: [
    "사이즈조절", "폴리싱", "도금", "클리닝",
    "체인수리", "잠금장치수리", "스톤세팅", "스톤교체",
    "난집보수", "진주실교체", "귀걸이수리", "길이조절",
    "변형교정", "각인", "리폼/제작",
  ],
  reform: [
    "핏변경", "기장변형", "디자인변경", "지퍼/여밈변경",
    "소재교체", "포인트추가(패치/자수)", "구조변경(주머니/트임)",
    "업사이클링(의류→소품)", "가방리폼", "스트랩변경",
    "하드웨어변경", "커스텀제작",
  ],
};

export const SERVICE_FILTER_OPTIONS = CATEGORY_FILTER_OPTIONS.bags;
