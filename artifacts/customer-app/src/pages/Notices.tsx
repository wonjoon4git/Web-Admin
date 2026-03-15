import { useState } from "react";
import { ChevronLeft, ChevronDown, ChevronUp } from "lucide-react";

interface Notice {
  id: number;
  title: string;
  date: string;
  content: string;
}

const NOTICES: Notice[] = [
  {
    id: 1,
    title: "수선집 서비스 이용약관 변경 안내",
    date: "2025.12.01",
    content: "안녕하세요 수선집입니다. 서비스 이용약관이 일부 변경되었습니다. 자세한 내용은 이용약관 페이지에서 확인해 주세요.",
  },
  {
    id: 2,
    title: "개인정보 처리방침 개정 안내",
    date: "2025.11.15",
    content: "개인정보 처리방침이 개정되었습니다. 변경 사항을 확인해 주시기 바랍니다.",
  },
  {
    id: 3,
    title: "수선집 신규 서비스 오픈 안내",
    date: "2025.10.20",
    content: "시계 수선 서비스가 새롭게 오픈되었습니다. 많은 이용 부탁드립니다.",
  },
];

export default function NoticesPage() {
  const [expandedId, setExpandedId] = useState<number | null>(null);

  return (
    <div className="bg-white min-h-screen">
      <div className="sticky top-0 z-40 bg-white border-b border-gray-100">
        <div className="flex items-center h-12 px-4">
          <button onClick={() => window.history.back()} className="p-1 -ml-1 mr-2">
            <ChevronLeft size={22} />
          </button>
          <h1 className="text-base font-semibold">공지사항 및 이용약관</h1>
        </div>
      </div>

      <div className="divide-y divide-gray-100">
        {NOTICES.map((notice) => (
          <div key={notice.id}>
            <button
              onClick={() => setExpandedId(expandedId === notice.id ? null : notice.id)}
              className="w-full flex items-center justify-between px-4 py-4 text-left hover:bg-gray-50 transition"
            >
              <div>
                <p className="text-sm font-medium text-gray-900">{notice.title}</p>
                <p className="text-xs text-gray-400 mt-1">{notice.date}</p>
              </div>
              {expandedId === notice.id ? (
                <ChevronUp size={18} className="text-gray-400 shrink-0 ml-2" />
              ) : (
                <ChevronDown size={18} className="text-gray-400 shrink-0 ml-2" />
              )}
            </button>
            {expandedId === notice.id && (
              <div className="px-4 pb-4">
                <div className="bg-gray-50 rounded-lg p-4">
                  <p className="text-sm text-gray-600 leading-relaxed">{notice.content}</p>
                </div>
              </div>
            )}
          </div>
        ))}
      </div>
    </div>
  );
}
