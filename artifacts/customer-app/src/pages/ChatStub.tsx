import { useParams } from "wouter";
import { MessageCircle } from "lucide-react";
import BackHeader from "@/components/BackHeader";

export default function ChatStubPage() {
  const params = useParams<{ chatId: string }>();

  return (
    <div>
      <BackHeader title="채팅" />
      <div className="flex flex-col items-center justify-center px-6" style={{ height: "70vh" }}>
        <div className="w-16 h-16 bg-gray-100 rounded-full flex items-center justify-center mb-4">
          <MessageCircle size={32} className="text-gray-400" />
        </div>
        <h2 className="text-lg font-bold text-gray-900 mb-2">채팅 기능 준비 중</h2>
        <p className="text-sm text-gray-500 text-center leading-relaxed">
          Firebase 연동 후 실시간 채팅이<br />
          제공될 예정입니다.
        </p>
        <p className="text-xs text-gray-300 mt-4">채팅방: {params.chatId}</p>
      </div>
    </div>
  );
}
