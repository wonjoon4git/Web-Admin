import { useLocation, Link } from "wouter";
import { Home, Map, Heart, ClipboardList, User } from "lucide-react";

const tabs = [
  { path: "/", label: "홈", icon: Home },
  { path: "/map", label: "지도", icon: Map },
  { path: "/favorites", label: "찜", icon: Heart },
  { path: "/reservations", label: "마이수선", icon: ClipboardList },
  { path: "/my", label: "MY", icon: User },
];

export default function MobileLayout({ children }: { children: React.ReactNode }) {
  const [location] = useLocation();

  const isTabRoute = tabs.some(
    (t) => location === t.path || (t.path !== "/" && location.startsWith(t.path)),
  );
  const isAuthRoute = location === "/login" || location === "/register";
  const isChatRoute = location.startsWith("/chat/");

  return (
    <div className="mx-auto max-w-[430px] min-h-screen bg-white relative flex flex-col">
      <div className={`flex-1 overflow-y-auto ${isTabRoute && !isAuthRoute ? "pb-20" : ""}`}>{children}</div>
      {isTabRoute && !isAuthRoute && !isChatRoute && (
        <nav className="fixed bottom-0 left-1/2 -translate-x-1/2 w-full max-w-[430px] bg-white border-t border-gray-200 z-50">
          <div className="flex justify-around items-center h-16">
            {tabs.map((tab) => {
              const active =
                tab.path === "/"
                  ? location === "/"
                  : location.startsWith(tab.path);
              return (
                <Link
                  key={tab.path}
                  href={tab.path}
                  className={`flex flex-col items-center gap-0.5 px-2 py-1 ${
                    active ? "text-[#00C471]" : "text-gray-400"
                  }`}
                >
                  <tab.icon size={22} strokeWidth={active ? 2.5 : 1.5} fill={active && tab.icon === Heart ? "#00C471" : "none"} />
                  <span className="text-[10px] font-medium">{tab.label}</span>
                </Link>
              );
            })}
          </div>
          <div className="h-[env(safe-area-inset-bottom)]" />
        </nav>
      )}
    </div>
  );
}
