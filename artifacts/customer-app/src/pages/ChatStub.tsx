import { useState } from "react";
import { useParams } from "wouter";
import { Send, Image, Camera, MoreVertical } from "lucide-react";
import BackHeader from "@/components/BackHeader";
import { Button } from "@/components/ui/button";

interface Message {
  id: number;
  text: string;
  isMine: boolean;
  time: string;
}

const DEMO_MESSAGES: Message[] = [
  { id: 1, text: "안녕하세요, 문의드립니다.", isMine: true, time: "오후 2:30" },
  { id: 2, text: "안녕하세요! 어떤 수선이 필요하신가요?", isMine: false, time: "오후 2:31" },
  { id: 3, text: "바지 기장 수선 가능한지 확인하고 싶어요.", isMine: true, time: "오후 2:32" },
];

export default function ChatStubPage() {
  const params = useParams<{ chatId: string }>();
  const [messages] = useState<Message[]>(DEMO_MESSAGES);
  const [input, setInput] = useState("");
  const chatName = params.chatId?.startsWith("shop-") ? "수선집 문의" :
    params.chatId?.startsWith("expert-") ? "전문가 문의" : "채팅";

  const handleSend = () => {
    if (!input.trim()) return;
    alert("Firebase 연동 후 실시간 채팅이 제공될 예정입니다.");
    setInput("");
  };

  return (
    <div className="flex flex-col h-screen">
      <div className="sticky top-0 z-40 bg-white border-b border-gray-100">
        <div className="flex items-center justify-between h-12 px-4">
          <div className="flex items-center gap-2">
            <button
              onClick={() => window.history.back()}
              className="p-1 -ml-1"
            >
              <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <path d="M19 12H5M12 19l-7-7 7-7" />
              </svg>
            </button>
            <div>
              <h1 className="text-base font-semibold">{chatName}</h1>
              <p className="text-[10px] text-gray-400">Firebase 연동 대기중</p>
            </div>
          </div>
          <button className="p-2 text-gray-400">
            <MoreVertical size={18} />
          </button>
        </div>
      </div>

      <div className="flex-1 overflow-y-auto px-4 py-3 bg-gray-50 space-y-3">
        <div className="text-center py-2">
          <span className="text-[10px] text-gray-400 bg-gray-200 rounded-full px-3 py-1">
            채팅 데모 (Firebase 연동 필요)
          </span>
        </div>

        {messages.map((msg) => (
          <div key={msg.id} className={`flex ${msg.isMine ? "justify-end" : "justify-start"}`}>
            <div className={`max-w-[70%] ${msg.isMine ? "order-1" : "order-2"}`}>
              <div
                className={`rounded-2xl px-3.5 py-2.5 text-sm ${
                  msg.isMine
                    ? "bg-blue-600 text-white rounded-br-sm"
                    : "bg-white text-gray-900 rounded-bl-sm border border-gray-100"
                }`}
              >
                {msg.text}
              </div>
              <p className={`text-[10px] text-gray-400 mt-0.5 ${msg.isMine ? "text-right" : "text-left"}`}>
                {msg.time}
              </p>
            </div>
          </div>
        ))}
      </div>

      <div className="bg-white border-t border-gray-100 px-3 py-2">
        <div className="flex items-center gap-2">
          <button className="p-2 text-gray-400 hover:text-gray-600">
            <Camera size={20} />
          </button>
          <button className="p-2 text-gray-400 hover:text-gray-600">
            <Image size={20} />
          </button>
          <div className="flex-1 relative">
            <input
              value={input}
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={(e) => e.key === "Enter" && handleSend()}
              placeholder="메시지 입력..."
              className="w-full bg-gray-100 rounded-full px-4 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
            />
          </div>
          <button
            onClick={handleSend}
            className="p-2 text-blue-600 hover:text-blue-700"
          >
            <Send size={20} />
          </button>
        </div>
        <div className="h-[env(safe-area-inset-bottom)]" />
      </div>
    </div>
  );
}
