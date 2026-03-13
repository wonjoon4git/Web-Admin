import { Link, useLocation } from "wouter";
import { useGetDashboardStats } from "@workspace/api-client-react";
import {
  LayoutDashboard, Store, Users, UserCheck, FileText,
  CalendarCheck, MessageSquare, Settings, ChevronRight
} from "lucide-react";

interface NavItem {
  path: string;
  label: string;
  icon: React.ReactNode;
  badgeKey?: keyof ReturnType<typeof useGetDashboardStats>["data"];
}

const navItems: NavItem[] = [
  { path: "/", label: "대시보드", icon: <LayoutDashboard size={18} /> },
  { path: "/shops", label: "업장 관리", icon: <Store size={18} /> },
  { path: "/experts", label: "전문가 관리", icon: <Users size={18} />, badgeKey: "pendingExperts" },
  { path: "/memberships", label: "소속 승인", icon: <UserCheck size={18} />, badgeKey: "pendingMemberships" },
  { path: "/service-templates", label: "서비스 템플릿", icon: <FileText size={18} /> },
  { path: "/reservations", label: "예약 모니터링", icon: <CalendarCheck size={18} /> },
  { path: "/inquiries", label: "문의·신고", icon: <MessageSquare size={18} />, badgeKey: "openInquiries" },
];

export default function Layout({ children }: { children: React.ReactNode }) {
  const [location] = useLocation();
  const { data: stats } = useGetDashboardStats();

  return (
    <div className="flex h-screen bg-background overflow-hidden">
      {/* Sidebar */}
      <aside className="w-60 flex-shrink-0 bg-sidebar text-sidebar-foreground flex flex-col border-r border-sidebar-border">
        {/* Logo */}
        <div className="h-14 flex items-center px-5 border-b border-sidebar-border">
          <span className="text-base font-bold text-white">수선집 어드민</span>
        </div>

        {/* Navigation */}
        <nav className="flex-1 overflow-y-auto py-3 px-2">
          {navItems.map((item) => {
            const isActive = item.path === "/"
              ? location === "/"
              : location.startsWith(item.path);
            const badgeCount = item.badgeKey ? (stats as any)?.[item.badgeKey] : 0;

            return (
              <Link
                key={item.path}
                href={item.path}
                className={`flex items-center gap-3 px-3 py-2 rounded-md text-sm mb-0.5 transition-colors cursor-pointer ${
                  isActive
                    ? "bg-sidebar-primary text-sidebar-primary-foreground"
                    : "text-sidebar-foreground hover:bg-sidebar-accent"
                }`}
              >
                {item.icon}
                <span className="flex-1">{item.label}</span>
                {badgeCount > 0 && (
                  <span className="bg-red-500 text-white text-xs font-semibold px-1.5 py-0.5 rounded-full min-w-[20px] text-center">
                    {badgeCount}
                  </span>
                )}
              </Link>
            );
          })}
        </nav>

        {/* Footer */}
        <div className="p-4 border-t border-sidebar-border">
          <p className="text-xs text-sidebar-foreground/50">수선집 어드민 v1.0</p>
        </div>
      </aside>

      {/* Main area */}
      <div className="flex-1 flex flex-col overflow-hidden">
        {/* Top header */}
        <header className="h-14 bg-card border-b border-border flex items-center px-6 gap-2 flex-shrink-0">
          {/* Breadcrumb */}
          <div className="flex items-center gap-1 text-sm text-muted-foreground">
            {navItems.find(n => n.path === "/" ? location === "/" : location.startsWith(n.path))?.label || "페이지"}
          </div>
        </header>

        {/* Page content */}
        <main className="flex-1 overflow-y-auto p-6">
          {children}
        </main>
      </div>
    </div>
  );
}
