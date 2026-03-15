import { Link } from "wouter";
import { useGetDashboardStats } from "@workspace/api-client-react";
import { Users, Store, CalendarCheck, MessageSquare, CheckCircle, Eye, UserCircle, UserPlus, TrendingUp, AlertCircle } from "lucide-react";

interface StatCardProps {
  label: string;
  value: number;
  icon: React.ReactNode;
  iconBg: string;
  iconColor: string;
  link: string;
  highlight?: boolean;
  sub?: string;
  badge?: string;
}

function StatCard({ label, value, icon, iconBg, iconColor, link, highlight, sub, badge }: StatCardProps) {
  return (
    <Link
      href={link}
      className="block bg-card rounded-2xl p-5 hover:shadow-md transition-all duration-200 cursor-pointer group"
      style={{ border: `1px solid hsl(var(--border))`, boxShadow: "0 1px 4px rgba(0,0,0,0.04)" }}
    >
      <div className="flex items-start justify-between mb-3">
        <div className={`w-10 h-10 rounded-xl flex items-center justify-center`} style={{ background: iconBg }}>
          <span style={{ color: iconColor }}>{icon}</span>
        </div>
        {highlight && value > 0 && (
          <span className="flex items-center gap-1 text-[11px] font-semibold px-2 py-0.5 rounded-full" style={{ background: "hsl(32 95% 48% / 0.12)", color: "hsl(32 95% 38%)" }}>
            <AlertCircle size={10} />
            조치 필요
          </span>
        )}
        {badge && (
          <span className="text-[11px] font-medium text-muted-foreground">{badge}</span>
        )}
      </div>
      <p className={`text-[28px] font-bold tracking-tight leading-none mb-1 ${highlight && value > 0 ? "text-amber-600" : "text-foreground"}`}>
        {value.toLocaleString()}
      </p>
      <p className="text-[13px] text-muted-foreground font-medium">{label}</p>
      {sub && <p className="text-[12px] text-muted-foreground/70 mt-0.5">{sub}</p>}
    </Link>
  );
}

function SectionTitle({ children }: { children: React.ReactNode }) {
  return (
    <h2 className="text-[11px] font-semibold uppercase tracking-[0.08em] text-muted-foreground/60 mb-3 px-0.5">{children}</h2>
  );
}

export default function Dashboard() {
  const { data: stats, isLoading } = useGetDashboardStats();

  if (isLoading) {
    return (
      <div>
        <div className="mb-7">
          <h1 className="text-[22px] font-bold tracking-tight">대시보드</h1>
          <p className="text-[13.5px] text-muted-foreground mt-1">운영 현황 요약</p>
        </div>
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          {Array.from({ length: 9 }).map((_, i) => (
            <div key={i} className="bg-card rounded-2xl p-5 animate-pulse" style={{ border: "1px solid hsl(var(--border))" }}>
              <div className="w-10 h-10 bg-muted rounded-xl mb-3"></div>
              <div className="h-7 bg-muted rounded w-1/3 mb-1.5"></div>
              <div className="h-4 bg-muted rounded w-2/3"></div>
            </div>
          ))}
        </div>
      </div>
    );
  }

  const s = stats as any;

  return (
    <div>
      <div className="mb-7">
        <h1 className="text-[22px] font-bold tracking-tight">대시보드</h1>
        <p className="text-[13.5px] text-muted-foreground mt-1">운영 현황 요약</p>
      </div>

      {/* Action required */}
      <SectionTitle>조치 필요</SectionTitle>
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 mb-8">
        <StatCard
          label="전문가 승인대기"
          value={s?.pendingExperts ?? 0}
          icon={<Users size={18} />}
          iconBg="hsl(32 95% 48% / 0.12)"
          iconColor="hsl(32 95% 40%)"
          link="/experts?status=PENDING"
          highlight
        />
        <StatCard
          label="처리중 문의·신고"
          value={s?.openInquiries ?? 0}
          icon={<MessageSquare size={18} />}
          iconBg="hsl(0 84% 58% / 0.1)"
          iconColor="hsl(0 84% 50%)"
          link="/inquiries?status=OPEN"
          highlight
        />
        <StatCard
          label="신규 예약"
          value={s?.newReservations ?? 0}
          icon={<CalendarCheck size={18} />}
          iconBg="hsl(213 94% 58% / 0.1)"
          iconColor="hsl(213 94% 45%)"
          link="/reservations?status=PENDING"
          highlight
        />
      </div>

      {/* Shop & Expert */}
      <SectionTitle>업장·전문가 현황</SectionTitle>
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 mb-8">
        <StatCard
          label="전체 업장"
          value={s?.totalShops ?? 0}
          icon={<Store size={18} />}
          iconBg="hsl(243 75% 62% / 0.1)"
          iconColor="hsl(243 75% 55%)"
          link="/shops"
          sub={`공개 ${s?.publicShops ?? 0}개`}
        />
        <StatCard
          label="공개 업장"
          value={s?.publicShops ?? 0}
          icon={<Eye size={18} />}
          iconBg="hsl(148 60% 40% / 0.1)"
          iconColor="hsl(148 60% 35%)"
          link="/shops?isPublic=true"
        />
        <StatCard
          label="전체 전문가"
          value={s?.totalExperts ?? 0}
          icon={<TrendingUp size={18} />}
          iconBg="hsl(263 70% 58% / 0.1)"
          iconColor="hsl(263 70% 52%)"
          link="/experts"
          sub={`승인 ${s?.approvedExperts ?? 0}명`}
        />
        <StatCard
          label="승인 전문가"
          value={s?.approvedExperts ?? 0}
          icon={<CheckCircle size={18} />}
          iconBg="hsl(160 60% 42% / 0.1)"
          iconColor="hsl(160 60% 36%)"
          link="/experts?status=APPROVED"
        />
      </div>

      {/* Users */}
      <SectionTitle>이용자 현황</SectionTitle>
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard
          label="전체 이용자"
          value={s?.totalUsers ?? 0}
          icon={<UserCircle size={18} />}
          iconBg="hsl(199 80% 50% / 0.1)"
          iconColor="hsl(199 80% 42%)"
          link="/users"
        />
        <StatCard
          label="신규 가입 (7일)"
          value={s?.newUsers ?? 0}
          icon={<UserPlus size={18} />}
          iconBg="hsl(148 60% 40% / 0.12)"
          iconColor="hsl(148 60% 35%)"
          link="/users"
          highlight
        />
      </div>
    </div>
  );
}
