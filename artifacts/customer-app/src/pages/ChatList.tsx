import { useState } from "react";
import { Link, useLocation } from "wouter";
import { ChevronLeft, MessageSquare } from "lucide-react";
import { useAuth } from "@/lib/auth";

interface ChatPreview {
  id: string;
  shopName: string;
  expertName: string;
  lastMessage: string;
  lastTime: string;
  unread: number;
}

const MOCK_CHATS: ChatPreview[] = [
  {
    id: "1",
    shopName: "명품수선 강남점",
    expertName: "김전문가",
    lastMessage: "네, 내일 방문 가능합니다.",
    lastTime: "오후 3:24",
    unread: 2,
  },
  {
    id: "2",
    shopName: "수선왕 서초점",
    expertName: "이장인",
    lastMessage: "감사합니다. 수선 완료되었습니다.",
    lastTime: "어제",
    unread: 0,
  },
];

export default function ChatListPage() {
  const { user } = useAuth();
  const [, setLocation] = useLocation();

  if (!user) {
    return (
      <div className="flex flex-col items-center justify-center min-h-screen px-6">
        <MessageSquare size={48} className="text-gray-300 mb-4" />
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

  return (
    <div className="bg-white min-h-screen">
      <div className="sticky top-0 z-40 bg-white border-b border-gray-100">
        <div className="flex items-center h-12 px-4 pt-8">
          <button onClick={() => window.history.back()} className="p-1 -ml-1 mr-2">
            <ChevronLeft size={22} />
          </button>
          <h1 className="text-base font-semibold">문의</h1>
        </div>
      </div>

      {MOCK_CHATS.length === 0 ? (
        <div className="flex flex-col items-center py-20 px-6">
          <MessageSquare size={48} className="text-gray-200 mb-3" />
          <p className="text-gray-400 text-sm">문의 내역이 없습니다.</p>
        </div>
      ) : (
        <div className="divide-y divide-gray-100">
          {MOCK_CHATS.map((chat) => (
            <Link key={chat.id} href={`/chat/${chat.id}`}>
              <div className="flex items-center gap-3 px-4 py-3.5 hover:bg-gray-50 transition">
                <div className="w-12 h-12 bg-gray-200 rounded-full shrink-0 flex items-center justify-center">
                  <span className="text-gray-400 text-sm font-medium">{chat.expertName.charAt(0)}</span>
                </div>
                <div className="flex-1 min-w-0">
                  <div className="flex items-center justify-between">
                    <h3 className="font-semibold text-sm text-gray-900 truncate">{chat.shopName}</h3>
                    <span className="text-[11px] text-gray-400 shrink-0 ml-2">{chat.lastTime}</span>
                  </div>
                  <p className="text-xs text-gray-500 mt-0.5">{chat.expertName}</p>
                  <p className="text-xs text-gray-500 mt-0.5 truncate">{chat.lastMessage}</p>
                </div>
                {chat.unread > 0 && (
                  <div className="w-5 h-5 bg-[#00C471] rounded-full flex items-center justify-center shrink-0">
                    <span className="text-[10px] text-white font-bold">{chat.unread}</span>
                  </div>
                )}
              </div>
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}
