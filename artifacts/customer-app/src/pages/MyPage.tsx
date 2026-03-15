import { useLocation } from "wouter";
import { useAuth } from "@/lib/auth";
import { User, ClipboardList, Heart, Star, LogOut, ChevronRight, Bell, MapPin, Eye, FileText } from "lucide-react";
import { showToast } from "@/lib/toast";

export default function MyPage() {
  const { user, logout } = useAuth();
  const [, setLocation] = useLocation();

  if (!user) {
    return (
      <div className="flex flex-col items-center justify-center min-h-screen px-6">
        <User size={48} className="text-gray-300 mb-4" />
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

  const handleLogout = () => {
    logout();
    setLocation("/login");
  };

  const menuItems = [
    { label: "마이수선", icon: ClipboardList, path: "/reservations" },
    { label: "찜", icon: Heart, path: "/favorites" },
    { label: "나의 리뷰", icon: Star, path: "/my-reviews" },
    { label: "알림설정", icon: Bell, path: null },
    { label: "주소관리", icon: MapPin, path: "/my/addresses" },
    { label: "최근 본 전문가", icon: Eye, path: "/my/recent-experts" },
    { label: "공지사항 및 이용약관", icon: FileText, path: "/my/notices" },
  ];

  return (
    <div className="bg-white min-h-screen">
      <div className="px-4 pt-12 pb-4">
        <h1 className="text-lg font-bold text-gray-900 mb-4">MY</h1>

        <div className="bg-gray-50 rounded-xl p-4 flex items-center gap-4">
          <div className="w-14 h-14 bg-[#E8F8EF] rounded-full flex items-center justify-center">
            <span className="text-[#00C471] font-bold text-lg">{user.name.charAt(0)}</span>
          </div>
          <div className="flex-1">
            <p className="font-bold text-gray-900">{user.name}</p>
            <p className="text-sm text-gray-500">{user.email}</p>
          </div>
          <button
            onClick={() => setLocation("/my/profile")}
            className="text-xs text-gray-500 border border-gray-300 rounded-lg px-2.5 py-1"
          >
            프로필 수정
          </button>
        </div>
      </div>

      <div className="px-4 space-y-0.5">
        {menuItems.map((item) => (
          <button
            key={item.label}
            onClick={() => item.path ? setLocation(item.path) : showToast("준비 중입니다.")}
            className="w-full flex items-center justify-between py-4 px-2 hover:bg-gray-50 rounded-lg transition"
          >
            <div className="flex items-center gap-3">
              <item.icon size={18} className="text-gray-500" />
              <span className="text-sm font-medium text-gray-800">{item.label}</span>
            </div>
            <ChevronRight size={16} className="text-gray-300" />
          </button>
        ))}
      </div>

      <div className="px-4 mt-4 pt-4 border-t border-gray-100">
        <div className="bg-gray-50 rounded-xl p-4">
          <p className="text-xs text-gray-500 mb-2">1:1 문의</p>
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm font-medium text-gray-700">불편한 점이 있으시면 문의해주세요</p>
              <p className="text-xs text-gray-400 mt-0.5">평일 10:00 ~ 18:00</p>
            </div>
          </div>
        </div>
      </div>

      <div className="px-4 mt-4 mb-8">
        <button
          onClick={handleLogout}
          className="w-full flex items-center gap-3 py-3.5 px-2 text-gray-500 hover:bg-gray-50 rounded-lg transition"
        >
          <LogOut size={18} />
          <span className="text-sm font-medium">로그아웃</span>
        </button>
      </div>
    </div>
  );
}
