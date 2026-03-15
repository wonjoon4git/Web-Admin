import { useParams } from "wouter";
import { Link } from "wouter";
import { useQuery } from "@tanstack/react-query";
import {
  ArrowLeft, Store, Phone, MapPin, Clock, ExternalLink,
  User, CheckCircle, XCircle, AlertCircle, Tag
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";

const statusStyles: Record<string, { label: string; bg: string; color: string; icon: React.ReactNode }> = {
  PENDING:  { label: "승인대기", bg: "hsl(32 95% 48% / 0.12)",  color: "hsl(32 80% 35%)",  icon: <AlertCircle size={12} /> },
  APPROVED: { label: "승인",    bg: "hsl(148 60% 40% / 0.12)", color: "hsl(148 60% 30%)", icon: <CheckCircle size={12} /> },
  REJECTED: { label: "거절",   bg: "hsl(0 84% 58% / 0.1)",    color: "hsl(0 70% 44%)",   icon: <XCircle size={12} /> },
};

const specialtyColors: Record<string, { bg: string; color: string }> = {
  의류: { bg: "hsl(243 75% 62% / 0.1)", color: "hsl(243 60% 45%)" },
  가방: { bg: "hsl(32 95% 48% / 0.12)", color: "hsl(32 80% 35%)" },
  신발: { bg: "hsl(148 60% 40% / 0.12)", color: "hsl(148 60% 30%)" },
  안경: { bg: "hsl(199 80% 50% / 0.12)", color: "hsl(199 80% 35%)" },
  시계: { bg: "hsl(263 70% 58% / 0.1)", color: "hsl(263 55% 42%)" },
  주얼리: { bg: "hsl(320 70% 55% / 0.1)", color: "hsl(320 55% 40%)" },
  리폼: { bg: "hsl(160 60% 42% / 0.12)", color: "hsl(160 60% 30%)" },
};

interface ExpertData {
  id: number;
  name: string;
  email: string;
  phone: string | null;
  approvalStatus: string;
  specialties: string[];
  serviceCategories: string[];
}

interface ShopData {
  id: number;
  name: string;
  address: string;
  region: string | null;
  phone: string | null;
  businessHours: string | null;
  categories: string[];
  isPublic: boolean;
}

function parseServices(serviceCategories: string[]): Record<string, string[]> {
  const grouped: Record<string, string[]> = {};
  for (const key of serviceCategories) {
    const colonIdx = key.indexOf(":");
    if (colonIdx === -1) continue;
    const specialty = key.slice(0, colonIdx);
    const service = key.slice(colonIdx + 1);
    if (!grouped[specialty]) grouped[specialty] = [];
    grouped[specialty].push(service);
  }
  return grouped;
}

function ExpertCard({ expert }: { expert: ExpertData }) {
  const st = statusStyles[expert.approvalStatus] ?? statusStyles.PENDING;
  const servicesBySpecialty = parseServices(expert.serviceCategories);
  const allSpecialties = Array.from(new Set([...expert.specialties, ...Object.keys(servicesBySpecialty)]));

  return (
    <div className="bg-card rounded-2xl p-5" style={{ border: "1px solid hsl(var(--border))", boxShadow: "0 1px 4px rgba(0,0,0,0.04)" }}>
      {/* Expert header */}
      <div className="flex items-start justify-between mb-4">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl flex items-center justify-center flex-shrink-0" style={{ background: "hsl(243 75% 62% / 0.1)" }}>
            <User size={18} style={{ color: "hsl(243 60% 45%)" }} />
          </div>
          <div>
            <Link href={`/experts/${expert.id}`} className="font-semibold text-[15px] hover:text-primary flex items-center gap-1.5">
              {expert.name}
              <ExternalLink size={12} className="opacity-40" />
            </Link>
            <p className="text-[12.5px] text-muted-foreground">{expert.email}</p>
          </div>
        </div>
        <span className="flex items-center gap-1 text-[12px] font-semibold px-2.5 py-1 rounded-full" style={{ background: st.bg, color: st.color }}>
          {st.icon}{st.label}
        </span>
      </div>

      {/* Specialties */}
      {allSpecialties.length > 0 && (
        <div className="mb-4">
          <p className="text-[11px] font-semibold uppercase tracking-wide text-muted-foreground/60 mb-2">전문분야</p>
          <div className="flex flex-wrap gap-1.5">
            {allSpecialties.map(s => {
              const c = specialtyColors[s] ?? { bg: "hsl(220 14% 90%)", color: "hsl(220 14% 45%)" };
              return (
                <span key={s} className="text-[12px] font-semibold px-2.5 py-1 rounded-full" style={{ background: c.bg, color: c.color }}>
                  {s}
                </span>
              );
            })}
          </div>
        </div>
      )}

      {/* Services by specialty */}
      {Object.keys(servicesBySpecialty).length > 0 && (
        <div>
          <p className="text-[11px] font-semibold uppercase tracking-wide text-muted-foreground/60 mb-3">제공 서비스</p>
          <div className="space-y-3">
            {Object.entries(servicesBySpecialty).map(([specialty, services]) => {
              const c = specialtyColors[specialty] ?? { bg: "hsl(220 14% 92%)", color: "hsl(220 14% 45%)" };
              return (
                <div key={specialty}>
                  <div className="flex items-center gap-1.5 mb-1.5">
                    <Tag size={11} style={{ color: c.color }} />
                    <span className="text-[12px] font-semibold" style={{ color: c.color }}>{specialty}</span>
                    <span className="text-[11px] text-muted-foreground/50">({services.length}개)</span>
                  </div>
                  <div className="flex flex-wrap gap-1">
                    {services.map(sv => (
                      <span
                        key={sv}
                        className="text-[11.5px] px-2 py-0.5 rounded-lg"
                        style={{ background: "hsl(var(--muted) / 0.7)", color: "hsl(var(--foreground) / 0.7)" }}
                      >
                        {sv}
                      </span>
                    ))}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {allSpecialties.length === 0 && expert.serviceCategories.length === 0 && (
        <p className="text-[13px] text-muted-foreground/60 italic">등록된 전문분야 및 서비스가 없습니다.</p>
      )}
    </div>
  );
}

export default function ShopDetail() {
  const params = useParams<{ id: string }>();
  const shopId = Number(params.id);

  const { data, isLoading, error } = useQuery<{ shop: ShopData; experts: ExpertData[] }>({
    queryKey: ["/api/shops", shopId, "experts"],
    queryFn: async () => {
      const res = await fetch(`/api/shops/${shopId}/experts`, { credentials: "include" });
      if (!res.ok) throw new Error("Failed to fetch shop detail");
      return res.json();
    },
    enabled: !isNaN(shopId),
  });

  if (isLoading) {
    return (
      <div>
        <div className="flex items-center gap-3 mb-7">
          <div className="w-7 h-7 bg-muted rounded-lg animate-pulse" />
          <div className="h-6 bg-muted rounded w-40 animate-pulse" />
        </div>
        <div className="grid gap-4 sm:grid-cols-2">
          {Array.from({ length: 3 }).map((_, i) => (
            <div key={i} className="bg-card rounded-2xl p-5 animate-pulse" style={{ border: "1px solid hsl(var(--border))" }}>
              <div className="flex items-center gap-3 mb-4">
                <div className="w-10 h-10 bg-muted rounded-xl" />
                <div className="space-y-1.5 flex-1">
                  <div className="h-4 bg-muted rounded w-24" />
                  <div className="h-3 bg-muted rounded w-36" />
                </div>
              </div>
              <div className="h-3 bg-muted rounded w-16 mb-2" />
              <div className="flex gap-1.5">
                {Array.from({ length: 2 }).map((_, j) => <div key={j} className="h-6 w-14 bg-muted rounded-full" />)}
              </div>
            </div>
          ))}
        </div>
      </div>
    );
  }

  if (error || !data) {
    return (
      <div>
        <Link href="/shops">
          <Button variant="ghost" className="gap-2 mb-4 rounded-xl"><ArrowLeft size={15} />업장 목록</Button>
        </Link>
        <p className="text-muted-foreground">업장 정보를 불러오지 못했습니다.</p>
      </div>
    );
  }

  const { shop, experts } = data;

  return (
    <div>
      {/* Back + header */}
      <div className="flex items-center gap-3 mb-1">
        <Link href="/shops">
          <Button variant="ghost" size="sm" className="gap-1.5 rounded-xl text-muted-foreground hover:text-foreground"><ArrowLeft size={14} />업장 목록</Button>
        </Link>
      </div>

      <div className="flex items-start justify-between mb-6">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl flex items-center justify-center flex-shrink-0" style={{ background: "hsl(243 75% 62% / 0.1)" }}>
            <Store size={18} style={{ color: "hsl(243 60% 45%)" }} />
          </div>
          <div>
            <h1 className="text-[20px] font-bold tracking-tight flex items-center gap-2">
              {shop.name}
              <span className="text-[12px] font-semibold px-2 py-0.5 rounded-full" style={shop.isPublic ? { background: "hsl(148 60% 40% / 0.12)", color: "hsl(148 60% 30%)" } : { background: "hsl(220 14% 90%)", color: "hsl(220 14% 45%)" }}>
                {shop.isPublic ? "공개" : "비공개"}
              </span>
            </h1>
            <p className="text-[13px] text-muted-foreground flex items-center gap-1 mt-0.5">
              <MapPin size={12} className="flex-shrink-0" />
              {shop.address}{shop.region && ` · ${shop.region}`}
            </p>
          </div>
        </div>
        <Link href={`/shops/${shop.id}/edit`}>
          <Button variant="outline" size="sm" className="rounded-xl gap-2">업장 수정</Button>
        </Link>
      </div>

      {/* Shop meta */}
      <div className="bg-card rounded-2xl p-5 mb-7 flex flex-wrap gap-x-8 gap-y-3" style={{ border: "1px solid hsl(var(--border))" }}>
        {shop.phone && (
          <div className="flex items-center gap-2 text-[13px]">
            <Phone size={13} className="text-muted-foreground" />
            <span>{shop.phone}</span>
          </div>
        )}
        {shop.businessHours && (
          <div className="flex items-center gap-2 text-[13px]">
            <Clock size={13} className="text-muted-foreground" />
            <span>{shop.businessHours}</span>
          </div>
        )}
        {shop.categories.length > 0 && (
          <div className="flex items-center gap-2">
            <Tag size={13} className="text-muted-foreground" />
            <div className="flex flex-wrap gap-1">
              {shop.categories.map(c => (
                <Badge key={c} variant="secondary" className="text-xs rounded-full">{c}</Badge>
              ))}
            </div>
          </div>
        )}
      </div>

      {/* Experts section */}
      <div className="flex items-center justify-between mb-4">
        <h2 className="text-[15px] font-semibold">
          소속 전문가
          <span className="ml-2 text-[13px] font-normal text-muted-foreground">{experts.length}명</span>
        </h2>
      </div>

      {experts.length === 0 ? (
        <div className="bg-card rounded-2xl p-12 text-center" style={{ border: "1px solid hsl(var(--border))" }}>
          <User size={32} className="mx-auto mb-3 text-muted-foreground/30" />
          <p className="text-muted-foreground">소속된 전문가가 없습니다.</p>
          <p className="text-[12.5px] text-muted-foreground/60 mt-1">전문가 관리 페이지에서 소속을 지정할 수 있습니다.</p>
        </div>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {experts.map(expert => (
            <ExpertCard key={expert.id} expert={expert} />
          ))}
        </div>
      )}
    </div>
  );
}
