import { useState } from "react";
import { ChevronLeft } from "lucide-react";
import { useAuth } from "@/lib/auth";
import { showToast } from "@/lib/toast";

export default function ProfileEditPage() {
  const { user } = useAuth();
  const [name, setName] = useState(user?.name || "");
  const [phone, setPhone] = useState("");

  const handleSave = () => {
    showToast("프로필이 저장되었습니다.");
    window.history.back();
  };

  return (
    <div className="bg-white min-h-screen">
      <div className="sticky top-0 z-40 bg-white border-b border-gray-100">
        <div className="flex items-center justify-between h-12 px-4">
          <div className="flex items-center gap-2">
            <button onClick={() => window.history.back()} className="p-1 -ml-1">
              <ChevronLeft size={22} />
            </button>
            <h1 className="text-base font-semibold">프로필 수정</h1>
          </div>
          <button onClick={handleSave} className="text-sm font-semibold text-[#00C471]">
            저장
          </button>
        </div>
      </div>

      <div className="px-4 py-6">
        <div className="flex justify-center mb-8">
          <div className="relative">
            <div className="w-20 h-20 bg-[#E8F8EF] rounded-full flex items-center justify-center">
              <span className="text-[#00C471] font-bold text-2xl">{name.charAt(0) || "?"}</span>
            </div>
            <button className="absolute bottom-0 right-0 w-7 h-7 bg-[#00C471] rounded-full flex items-center justify-center border-2 border-white">
              <span className="text-white text-xs">📷</span>
            </button>
          </div>
        </div>

        <div className="space-y-5">
          <div>
            <label className="text-sm font-medium text-gray-700 block mb-2">이름</label>
            <input
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="w-full border border-gray-300 rounded-xl px-4 py-3 text-sm focus:outline-none focus:ring-2 focus:ring-[#00C471] focus:border-transparent"
            />
          </div>

          <div>
            <label className="text-sm font-medium text-gray-700 block mb-2">이메일</label>
            <input
              type="email"
              value={user?.email || ""}
              disabled
              className="w-full border border-gray-200 rounded-xl px-4 py-3 text-sm bg-gray-50 text-gray-400"
            />
          </div>

          <div>
            <label className="text-sm font-medium text-gray-700 block mb-2">전화번호</label>
            <input
              type="tel"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              placeholder="010-0000-0000"
              className="w-full border border-gray-300 rounded-xl px-4 py-3 text-sm focus:outline-none focus:ring-2 focus:ring-[#00C471] focus:border-transparent"
            />
          </div>
        </div>
      </div>
    </div>
  );
}
