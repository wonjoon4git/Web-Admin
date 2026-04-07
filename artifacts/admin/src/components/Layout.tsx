import { Link, useLocation } from "wouter";
import { useGetDashboardStats, DashboardStats } from "@workspace/api-client-react";
import { useAuth } from "@/contexts/AuthContext";
import { useQuery } from "@tanstack/react-query";
import {
  LayoutDashboard, Store, Users, UserCircle,
  CalendarCheck, MessageSquare, LogOut, Flag, Megaphone, Banknote, ClipboardList, Bell
} from "lucide-react";
import logoIcon from "@assets/image_1774114291521.png";
import logoText from "@assets/Untitled-1_1774114262685.png";

interface NavItem {
  path: string;
  label: string;
  icon: React.ReactNode;
  badgeKey?: keyof DashboardStats;
}

const navItems: NavItem[] = [
  { path: "/", label: "대시보드", icon: <LayoutDashboard size={16} /> },
  { path: "/shops", label: "업장 관리", icon: <Store size={16} /> },
  { path: "/experts", label: "전문가 관리", icon: <Users size={16} />, badgeKey: "pendingExperts" },
  { path: "/users", label: "이용자 관리", icon: <UserCircle size={16} /> },
  { path: "/reservations", label: "예약 모니터링", icon: <CalendarCheck size={16} /> },
  { path: "/inquiries", label: "문의·신고", icon: <MessageSquare size={16} />, badgeKey: "openInquiries" },
  { path: "/review-disputes", label: "리뷰 검토 요청", icon: <Flag size={16} />, badgeKey: "pendingDisputes" },
  { path: "/settlements", label: "정산 관리", icon: <Banknote size={16} />, badgeKey: "pendingSettlements" },
  { path: "/shop-applications", label: "입점 신청", icon: <ClipboardList size={16} />, badgeKey: "pendingApplications" },
  { path: "/notify-signups", label: "런칭 알림 신청", icon: <Bell size={16} /> },
  { path: "/notices", label: "공지사항", icon: <Megaphone size={16} /> },
];

const sectionLabels: Record<string, string> = {
  "/": "대시보드",
  "/shops": "업장 관리",
  "/experts": "전문가 관리",
  "/users": "이용자 관리",
  "/reservations": "예약 모니터링",
  "/inquiries": "문의·신고",
  "/review-disputes": "리뷰 검토 요청",
  "/settlements": "정산 관리",
  "/shop-applications": "입점 신청",
  "/notify-signups": "런칭 알림 신청",
  "/notices": "공지사항",
};

export default function Layout({ children }: { children: React.ReactNode }) {
  const [location] = useLocation();
  const { data: stats } = useGetDashboardStats();
  const { username, logout } = useAuth();

  const { data: careerPendingData } = useQuery({
    queryKey: ["/api/career-verifications", "pending", "layout"],
    queryFn: async () => {
      const res = await fetch("/api/career-verifications?status=pending", { credentials: "include" });
      if (!res.ok) return { requests: [] };
      return res.json() as Promise<{ requests: { id: number }[] }>;
    },
    staleTime: 30_000,
  });
  const pendingCareerCount = careerPendingData?.requests.length ?? 0;

  const activeItem = navItems.find(n =>
    n.path === "/" ? location === "/" : location.startsWith(n.path)
  );
  const pageTitle = activeItem?.label ?? "페이지";

  return (
    <div className="flex h-screen bg-background overflow-hidden">
      {/* Sidebar */}
      <aside className="w-[220px] flex-shrink-0 flex flex-col" style={{
        background: "hsl(var(--sidebar))",
        borderRight: "1px solid hsl(var(--sidebar-border))",
      }}>
        {/* Logo */}
        <div className="h-[60px] flex items-center gap-3 px-4" style={{ borderBottom: "1px solid hsl(var(--sidebar-border))" }}>
          <img src={logoIcon} alt="수선집" style={{ height: 36, width: 36, objectFit: "contain", flexShrink: 0 }} />
          <img
            src={logoText}
            alt="수선집"
            style={{ height: 28, objectFit: "contain", objectPosition: "left", mixBlendMode: "screen" }}
          />
        </div>

        {/* Nav label */}
        <div className="px-4 pt-5 pb-2">
          <p className="text-[10px] font-semibold uppercase tracking-widest" style={{ color: "hsl(var(--sidebar-foreground) / 0.35)" }}>메뉴</p>
        </div>

        {/* Navigation */}
        <nav className="flex-1 overflow-y-auto px-3 space-y-0.5">
          {navItems.map((item) => {
            const isActive = item.path === "/"
              ? location === "/"
              : location.startsWith(item.path);
            const badgeCount = item.badgeKey ? (stats as any)?.[item.badgeKey] : 0;

            return (
              <Link
                key={item.path}
                href={item.path}
                className={`flex items-center gap-2.5 px-3 py-2 rounded-lg text-[13.5px] font-medium transition-all duration-150 relative group ${
                  isActive
                    ? "text-white"
                    : "hover:text-white"
                }`}
                style={{
                  background: isActive ? "hsl(var(--sidebar-primary) / 0.18)" : "transparent",
                  color: isActive ? "white" : "hsl(var(--sidebar-foreground) / 0.65)",
                }}
              >
                {isActive && (
                  <span className="absolute left-0 top-1/2 -translate-y-1/2 w-[3px] h-5 rounded-r-full" style={{ background: "hsl(var(--sidebar-primary))" }} />
                )}
                <span className={`flex items-center justify-center w-6 h-6 rounded-md flex-shrink-0 transition-colors ${isActive ? "bg-white/15" : "group-hover:bg-white/10"}`}>
                  {item.icon}
                </span>
                <span className="flex-1">{item.label}</span>
                {badgeCount > 0 && (
                  <span className="text-[10px] font-bold px-1.5 py-0.5 rounded-full min-w-[18px] text-center text-white" style={{ background: "hsl(0 84% 58%)" }}>
                    {badgeCount}
                  </span>
                )}
                {item.path === "/experts" && pendingCareerCount > 0 && (
                  <span className="text-[10px] font-bold px-1.5 py-0.5 rounded-full min-w-[18px] text-center text-white" style={{ background: "hsl(32 95% 48%)" }} title="경력 인증 대기">
                    +{pendingCareerCount}
                  </span>
                )}
              </Link>
            );
          })}
        </nav>

        {/* Footer */}
        <div className="p-4" style={{ borderTop: "1px solid hsl(var(--sidebar-border))" }}>
          <div className="flex items-center gap-3">
            <div className="w-7 h-7 rounded-full flex items-center justify-center flex-shrink-0 text-[11px] font-bold text-white" style={{ background: "hsl(var(--sidebar-primary))" }}>
              {username?.charAt(0).toUpperCase()}
            </div>
            <div className="flex-1 min-w-0">
              <p className="text-[12.5px] font-medium truncate" style={{ color: "hsl(var(--sidebar-foreground) / 0.85)" }}>{username}</p>
              <p className="text-[11px]" style={{ color: "hsl(var(--sidebar-foreground) / 0.4)" }}>관리자</p>
            </div>
            <button
              onClick={logout}
              className="p-1.5 rounded-md transition-colors flex-shrink-0"
              style={{ color: "hsl(var(--sidebar-foreground) / 0.4)" }}
              onMouseEnter={e => (e.currentTarget.style.color = "hsl(var(--sidebar-foreground) / 0.9)")}
              onMouseLeave={e => (e.currentTarget.style.color = "hsl(var(--sidebar-foreground) / 0.4)")}
              title="로그아웃"
            >
              <LogOut size={14} />
            </button>
          </div>
        </div>
      </aside>

      {/* Main area */}
      <div className="flex-1 flex flex-col overflow-hidden">
        {/* Top header */}
        <header className="h-[60px] bg-card flex items-center justify-between px-7 flex-shrink-0" style={{ borderBottom: "1px solid hsl(var(--border))" }}>
          <div className="flex items-center gap-2 text-sm">
            <span className="text-muted-foreground text-[13px]">수선집 어드민</span>
            <span className="text-muted-foreground/40 text-xs">/</span>
            <span className="text-foreground font-medium text-[13px]">{pageTitle}</span>
          </div>
        </header>

        {/* Page content */}
        <main className="flex-1 overflow-y-auto p-7">
          {children}
        </main>
      </div>
    </div>
  );
}
