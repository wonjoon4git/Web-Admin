import { Link } from "wouter";
import { useGetDashboardStats } from "@workspace/api-client-react";
import { Users, Store, CalendarCheck, MessageSquare, CheckCircle, Eye, UserCircle, UserPlus } from "lucide-react";

interface StatCardProps {
  label: string;
  value: number;
  icon: React.ReactNode;
  iconBg: string;
  link: string;
  highlight?: boolean;
  sub?: string;
}

function StatCard({ label, value, icon, iconBg, link, highlight, sub }: StatCardProps) {
  return (
    <Link
      href={link}
      className={`block bg-card border border-border rounded-lg p-5 hover:shadow-md transition-shadow cursor-pointer ${highlight && value > 0 ? "border-amber-300 bg-amber-50" : ""}`}
    >
      <div className="flex items-start justify-between">
        <div>
          <p className="text-sm text-muted-foreground mb-1">{label}</p>
          <p className={`text-3xl font-bold ${highlight && value > 0 ? "text-amber-600" : "text-foreground"}`}>{value}</p>
          {sub && <p className="text-xs text-muted-foreground mt-1">{sub}</p>}
        </div>
        <div className={`w-10 h-10 rounded-lg flex items-center justify-center ${iconBg}`}>
          {icon}
        </div>
      </div>
    </Link>
  );
}

export default function Dashboard() {
  const { data: stats, isLoading } = useGetDashboardStats();

  if (isLoading) {
    return (
      <div>
        <div className="mb-6">
          <h1 className="text-2xl font-bold text-foreground">대시보드</h1>
          <p className="text-muted-foreground mt-1">운영 현황 요약</p>
        </div>
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          {Array.from({ length: 9 }).map((_, i) => (
            <div key={i} className="bg-card border border-border rounded-lg p-5 animate-pulse">
              <div className="h-4 bg-muted rounded w-3/4 mb-3"></div>
              <div className="h-8 bg-muted rounded w-1/2"></div>
            </div>
          ))}
        </div>
      </div>
    );
  }

  const s = stats as any;

  return (
    <div>
      <div className="mb-6">
        <h1 className="text-2xl font-bold text-foreground">대시보드</h1>
        <p className="text-muted-foreground mt-1">운영 현황 요약</p>
      </div>

      {/* Action required */}
      <h2 className="text-sm font-semibold text-muted-foreground uppercase tracking-wide mb-3">조치 필요</h2>
      <div className="grid grid-cols-2 lg:grid-cols-3 gap-4 mb-8">
        <StatCard
          label="전문가 승인대기"
          value={s?.pendingExperts ?? 0}
          icon={<Users size={20} className="text-amber-600" />}
          iconBg="bg-amber-100"
          link="/experts?status=PENDING"
          highlight
        />
        <StatCard
          label="처리중 문의·신고"
          value={s?.openInquiries ?? 0}
          icon={<MessageSquare size={20} className="text-red-600" />}
          iconBg="bg-red-100"
          link="/inquiries?status=OPEN"
          highlight
        />
        <StatCard
          label="신규 예약"
          value={s?.newReservations ?? 0}
          icon={<CalendarCheck size={20} className="text-blue-600" />}
          iconBg="bg-blue-100"
          link="/reservations?status=PENDING"
          highlight
        />
      </div>

      {/* Overview */}
      <h2 className="text-sm font-semibold text-muted-foreground uppercase tracking-wide mb-3">업장·전문가 현황</h2>
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 mb-8">
        <StatCard
          label="전체 업장"
          value={s?.totalShops ?? 0}
          icon={<Store size={20} className="text-indigo-600" />}
          iconBg="bg-indigo-100"
          link="/shops"
          sub={`공개 ${s?.publicShops ?? 0}개`}
        />
        <StatCard
          label="공개 업장"
          value={s?.publicShops ?? 0}
          icon={<Eye size={20} className="text-green-600" />}
          iconBg="bg-green-100"
          link="/shops?isPublic=true"
        />
        <StatCard
          label="전체 전문가"
          value={s?.totalExperts ?? 0}
          icon={<Users size={20} className="text-purple-600" />}
          iconBg="bg-purple-100"
          link="/experts"
          sub={`승인 ${s?.approvedExperts ?? 0}명`}
        />
        <StatCard
          label="승인 전문가"
          value={s?.approvedExperts ?? 0}
          icon={<CheckCircle size={20} className="text-teal-600" />}
          iconBg="bg-teal-100"
          link="/experts?status=APPROVED"
        />
      </div>

      {/* Users */}
      <h2 className="text-sm font-semibold text-muted-foreground uppercase tracking-wide mb-3">이용자 현황</h2>
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard
          label="전체 이용자"
          value={s?.totalUsers ?? 0}
          icon={<UserCircle size={20} className="text-sky-600" />}
          iconBg="bg-sky-100"
          link="/users"
        />
        <StatCard
          label="신규 가입 (7일)"
          value={s?.newUsers ?? 0}
          icon={<UserPlus size={20} className="text-emerald-600" />}
          iconBg="bg-emerald-100"
          link="/users"
          highlight
        />
      </div>
    </div>
  );
}
