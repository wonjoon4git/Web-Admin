import { useLocation } from "wouter";
import { useAuth } from "@/lib/auth";
import { User, ClipboardList, Heart, Star, LogOut, ChevronRight } from "lucide-react";
import { Button } from "@/components/ui/button";

export default function MyPage() {
  const { user, logout } = useAuth();
  const [, setLocation] = useLocation();

  if (!user) {
    return (
      <div className="flex flex-col items-center justify-center min-h-screen px-6">
        <User size={48} className="text-gray-300 mb-4" />
        <p className="text-gray-500 text-sm mb-4">로그인 후 이용 가능합니다.</p>
        <Button onClick={() => setLocation("/login")}>로그인</Button>
      </div>
    );
  }

  const handleLogout = () => {
    logout();
    setLocation("/login");
  };

  const menuItems = [
    { label: "내 예약", icon: ClipboardList, path: "/reservations" },
    { label: "찜 목록", icon: Heart, path: "/favorites" },
    { label: "내 리뷰", icon: Star, path: "/my-reviews" },
  ];

  return (
    <div className="bg-white min-h-screen">
      <div className="px-4 pt-12 pb-6">
        <h1 className="text-lg font-bold text-gray-900 mb-4">MY</h1>

        <div className="bg-gray-50 rounded-xl p-4 flex items-center gap-4">
          <div className="w-14 h-14 bg-blue-100 rounded-full flex items-center justify-center">
            <span className="text-blue-600 font-bold text-lg">
              {user.name.charAt(0)}
            </span>
          </div>
          <div>
            <p className="font-bold text-gray-900">{user.name}</p>
            <p className="text-sm text-gray-500">{user.email}</p>
          </div>
        </div>
      </div>

      <div className="px-4 space-y-1">
        {menuItems.map((item) => (
          <button
            key={item.path}
            onClick={() => setLocation(item.path)}
            className="w-full flex items-center justify-between py-3.5 px-2 hover:bg-gray-50 rounded-lg transition"
          >
            <div className="flex items-center gap-3">
              <item.icon size={18} className="text-gray-500" />
              <span className="text-sm font-medium text-gray-800">{item.label}</span>
            </div>
            <ChevronRight size={16} className="text-gray-300" />
          </button>
        ))}
      </div>

      <div className="px-4 mt-8">
        <button
          onClick={handleLogout}
          className="w-full flex items-center gap-3 py-3.5 px-2 text-red-500 hover:bg-red-50 rounded-lg transition"
        >
          <LogOut size={18} />
          <span className="text-sm font-medium">로그아웃</span>
        </button>
      </div>
    </div>
  );
}
