import { useState } from "react";
import { useParams } from "wouter";
import { Send, Image, ChevronLeft } from "lucide-react";
import { showToast } from "@/lib/toast";

interface Message {
  id: number;
  text: string;
  isMine: boolean;
  time: string;
  isSystem?: boolean;
  systemAction?: string;
}

const DEMO_MESSAGES: Message[] = [
  {
    id: 1,
    text: "[알림] 방문 예약 신청이 완료되었습니다.\n일정 : 1월 27일(화) 오전 11시",
    isMine: false,
    time: "오전 10:12",
    isSystem: true,
    systemAction: "예약 상세보기",
  },
  {
    id: 2,
    text: "[알림] 예약이 확정되었습니다.",
    isMine: false,
    time: "오전 10:12",
    isSystem: true,
  },
  { id: 3, text: "전문가님 안녕하세요", isMine: true, time: "오전 10:12" },
  { id: 4, text: "예약에 대해 문의드릴 사항이 있습니다.", isMine: true, time: "오전 10:12" },
  { id: 5, text: "네 안녕하세요!", isMine: false, time: "오전 10:12" },
];

export default function ChatStubPage() {
  const params = useParams<{ chatId: string }>();
  const [messages] = useState<Message[]>(DEMO_MESSAGES);
  const [input, setInput] = useState("");
  const chatName = params.chatId?.startsWith("shop-") ? "홍길동 전문가" :
    params.chatId?.startsWith("expert-") ? "홍길동 전문가" : "채팅";
  const shopName = "상호명";

  const handleSend = () => {
    if (!input.trim()) return;
    showToast("준비 중입니다.");
    setInput("");
  };

  return (
    <div className="flex flex-col h-screen bg-white">
      <div className="sticky top-0 z-40 bg-white border-b border-gray-100">
        <div className="flex items-center justify-between h-12 px-4">
          <div className="flex items-center gap-2">
            <button onClick={() => window.history.back()} className="p-1 -ml-1">
              <ChevronLeft size={22} />
            </button>
            <h1 className="text-base font-semibold">{chatName}</h1>
          </div>
          <div className="flex items-center gap-1 bg-[#E8F8EF] rounded-full px-3 py-1">
            <span className="text-xs text-[#00C471] font-medium">🏪 {shopName}</span>
          </div>
        </div>
      </div>

      <div className="flex-1 overflow-y-auto px-4 py-3 space-y-4">
        <div className="text-center py-2">
          <span className="text-[11px] text-gray-400 bg-gray-100 rounded-full px-3 py-1">
            2026년 1월 27일
          </span>
        </div>

        {messages.map((msg) => {
          if (msg.isSystem) {
            return (
              <div key={msg.id} className="flex justify-start">
                <div className="max-w-[80%]">
                  <div className="bg-gray-100 rounded-2xl rounded-bl-sm px-4 py-3">
                    <div className="flex items-start gap-2">
                      <div className="w-5 h-5 bg-[#00C471] rounded-full flex items-center justify-center shrink-0 mt-0.5">
                        <span className="text-white text-[10px]">!</span>
                      </div>
                      <p className="text-sm text-gray-700 whitespace-pre-line">{msg.text}</p>
                    </div>
                    {msg.systemAction && (
                      <button className="mt-2 bg-[#00C471] text-white text-xs font-medium px-4 py-2 rounded-lg">
                        {msg.systemAction}
                      </button>
                    )}
                  </div>
                  <p className="text-[10px] text-gray-400 mt-0.5">{msg.time}</p>
                </div>
              </div>
            );
          }

          return (
            <div key={msg.id} className={`flex ${msg.isMine ? "justify-end" : "justify-start"}`}>
              {!msg.isMine && (
                <div className="w-8 h-8 bg-gray-200 rounded-full mr-2 shrink-0" />
              )}
              <div className="max-w-[70%]">
                <div
                  className={`rounded-2xl px-3.5 py-2.5 text-sm ${
                    msg.isMine
                      ? "bg-[#00C471] text-white rounded-br-sm"
                      : "bg-gray-100 text-gray-900 rounded-bl-sm"
                  }`}
                >
                  {msg.text}
                </div>
                <p className={`text-[10px] text-gray-400 mt-0.5 ${msg.isMine ? "text-right" : "text-left"}`}>
                  {msg.time}
                </p>
              </div>
            </div>
          );
        })}

        <div className="bg-gray-50 border border-gray-200 rounded-xl p-4 flex items-center justify-between">
          <div>
            <p className="text-sm text-gray-700">이용하신 서비스는 어떠셨나요?</p>
            <p className="text-xs text-gray-500">이용 후기를 남겨주세요</p>
          </div>
          <button className="bg-white border border-gray-300 rounded-lg px-3 py-1.5 text-sm font-medium">
            리뷰 작성하기
          </button>
        </div>
      </div>

      <div className="bg-white border-t border-gray-100 px-3 py-2">
        <div className="flex items-center gap-2">
          <div className="flex-1 relative">
            <input
              value={input}
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={(e) => e.key === "Enter" && handleSend()}
              placeholder="내용을 입력하세요"
              className="w-full bg-gray-100 rounded-full px-4 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-[#00C471]"
            />
          </div>
          <button className="p-2 text-gray-400"><Image size={20} /></button>
          <button onClick={handleSend} className="w-9 h-9 bg-[#00C471] rounded-full flex items-center justify-center">
            <Send size={16} className="text-white" />
          </button>
        </div>
        <div className="h-[env(safe-area-inset-bottom)]" />
      </div>
    </div>
  );
}
