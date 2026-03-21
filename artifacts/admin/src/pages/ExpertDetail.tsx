import { useState, useEffect } from "react";
import { useLocation, useParams, Link } from "wouter";
import {
  useGetExpert,
  useApproveExpert,
  useRejectExpert,
  useUpdateExpertMemo,
  useUpdateExpertProfile,
} from "@workspace/api-client-react";
import { Button } from "@/components/ui/button";
import { ArrowLeft, CheckCircle, XCircle, Loader2, Save, Eye, EyeOff, ChevronDown, ChevronUp, Star, Store, User, Wrench, Tag, Briefcase, MessageSquare } from "lucide-react";
import { useQueryClient, useQuery } from "@tanstack/react-query";

const SPECIALTIES = ["의류", "가방", "신발", "안경", "시계", "주얼리", "리폼"] as const;
type Specialty = typeof SPECIALTIES[number];

const SERVICE_MAP: Record<Specialty, string[]> = {
  가방: ["부분가죽교체","전체가죽교체","손상복원","유약수선","스티치수선","접착수선","지퍼수선","파이핑수선","각복원(모서리)","안감수선","원단수선/교체","부분염색","전체염색","장식수선","장식도금","핸들교체","스트랩교체","스트랩길이수선","리폼","클리닝"],
  의류: ["기장수선","허리수선","통수선","품/어깨수선","소매수선","지퍼수선","단추/스냅수선","찢김/터짐수선","안감수선","주머니수선","밴딩수선","니트수선","패치수선","가죽의류수선","클리닝"],
  신발: ["밑창교체","힐수선/교체","밑창보강","접착수선","봉제수선","가죽복원","스웨이드복원","부분염색","전체염색","지퍼수선","끈/부자재교체","발볼늘림","인솔교체","내부수선","클리닝","방수코팅"],
  안경: ["피팅/정렬","코패드교체","다리수선/교체","나사/부품교체","힌지수선","프레임교정","프레임접합","렌즈교체","세척/클리닝","코팅/틴트","체인/스트랩"],
  시계: ["배터리교체","방수점검","패킹교체","오버홀","점검/수리","오차조정","용두수리","유리교체","폴리싱","브러싱","베젤수리","다이얼/핸즈수리","줄길이조절","줄교체","버클수리","세척/탈자"],
  주얼리: ["사이즈조절","폴리싱","도금","클리닝","체인수리","잠금장치수리","스톤세팅","스톤교체","난집보수","진주실교체","귀걸이수리","길이조절","변형교정","각인","리폼/제작"],
  리폼: ["핏변경","기장변형","디자인변경","지퍼/여밈변경","소재교체","포인트추가(패치/자수)","구조변경(주머니/트임)","업사이클링(의류→소품)","가방리폼","스트랩변경","하드웨어변경","커스텀제작"],
};

const statusLabels: Record<string, { label: string; cls: string }> = {
  PENDING: { label: "대기중", cls: "bg-amber-100 text-amber-700 border-amber-200" },
  APPROVED: { label: "승인", cls: "bg-green-100 text-green-700 border-green-200" },
  REJECTED: { label: "거절", cls: "bg-red-100 text-red-700 border-red-200" },
};

function ServiceCategorySection({
  specialty,
  selected,
  onChange,
}: {
  specialty: Specialty;
  selected: string[];
  onChange: (updated: string[]) => void;
}) {
  const [expanded, setExpanded] = useState(true);
  const items = SERVICE_MAP[specialty] ?? [];
  const checkedCount = items.filter(i => selected.includes(`${specialty}:${i}`)).length;

  const toggle = (item: string) => {
    const key = `${specialty}:${item}`;
    if (selected.includes(key)) {
      onChange(selected.filter(s => s !== key));
    } else {
      onChange([...selected, key]);
    }
  };

  const toggleAll = () => {
    const allKeys = items.map(i => `${specialty}:${i}`);
    const allSelected = items.every(i => selected.includes(`${specialty}:${i}`));
    if (allSelected) {
      onChange(selected.filter(s => !allKeys.includes(s)));
    } else {
      const existing = selected.filter(s => !allKeys.includes(s));
      onChange([...existing, ...allKeys]);
    }
  };

  return (
    <div className="border border-border rounded-lg overflow-hidden">
      <button
        type="button"
        className="w-full flex items-center justify-between px-4 py-3 bg-muted/50 hover:bg-muted transition-colors"
        onClick={() => setExpanded(!expanded)}
      >
        <div className="flex items-center gap-2">
          <span className="font-medium text-sm">{specialty}</span>
          <span className="text-xs text-muted-foreground bg-background border border-border px-1.5 py-0.5 rounded">
            {checkedCount}/{items.length}
          </span>
        </div>
        {expanded ? <ChevronUp size={16} className="text-muted-foreground" /> : <ChevronDown size={16} className="text-muted-foreground" />}
      </button>

      {expanded && (
        <div className="p-4">
          <div className="flex items-center gap-2 mb-3">
            <input
              type="checkbox"
              id={`all-${specialty}`}
              checked={items.every(i => selected.includes(`${specialty}:${i}`))}
              onChange={toggleAll}
              className="h-4 w-4 rounded border-gray-300 text-primary"
            />
            <label htmlFor={`all-${specialty}`} className="text-sm font-medium cursor-pointer select-none">전체선택</label>
          </div>
          <div className="grid grid-cols-3 gap-2">
            {items.map(item => {
              const key = `${specialty}:${item}`;
              return (
                <label key={item} className="flex items-center gap-2 text-sm cursor-pointer select-none">
                  <input
                    type="checkbox"
                    checked={selected.includes(key)}
                    onChange={() => toggle(item)}
                    className="h-4 w-4 rounded border-gray-300 text-primary flex-shrink-0"
                  />
                  <span className="text-foreground">{item}</span>
                </label>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}

export default function ExpertDetail() {
  const params = useParams<{ id: string }>();
  const expertId = Number(params.id);
  const [, navigate] = useLocation();
  const qc = useQueryClient();

  const { data: expert, isLoading } = useGetExpert(expertId);

  const [memo, setMemo] = useState("");
  const [rejectReason, setRejectReason] = useState("");
  const [showRejectModal, setShowRejectModal] = useState(false);
  const [showPassword, setShowPassword] = useState(false);

  const [profileForm, setProfileForm] = useState({
    name: "", email: "", phone: "", password: "",
    specialties: [] as string[],
    serviceCategories: [] as string[],
  });
  const [profileDirty, setProfileDirty] = useState(false);

  const invalidate = () => {
    qc.invalidateQueries({ queryKey: [`/api/experts/${expertId}`] });
    qc.invalidateQueries({ queryKey: ["/api/experts"] });
    qc.invalidateQueries({ queryKey: ["/api/dashboard/stats"] });
  };

  const { mutate: approve, isPending: approving } = useApproveExpert({ mutation: { onSuccess: invalidate } });
  const { mutate: reject, isPending: rejecting } = useRejectExpert({ mutation: { onSuccess: () => { invalidate(); setShowRejectModal(false); } } });
  const { mutate: saveMemo, isPending: savingMemo } = useUpdateExpertMemo({ mutation: { onSuccess: invalidate } });
  const { mutate: saveProfile, isPending: savingProfile } = useUpdateExpertProfile({ mutation: { onSuccess: () => { invalidate(); setProfileDirty(false); } } });

  useEffect(() => {
    if (expert) {
      const validSpecialties = (expert.specialties ?? []).filter(s => s in SERVICE_MAP);
      setProfileForm({
        name: expert.name,
        email: expert.email,
        phone: expert.phone ?? "",
        password: "",
        specialties: validSpecialties,
        serviceCategories: (expert as any).serviceCategories ?? [],
      });
      setMemo(expert.adminMemo ?? "");
    }
  }, [expert]);

  const handleSpecialtyToggle = (sp: string) => {
    const current = profileForm.specialties;
    let next: string[];
    if (current.includes(sp)) {
      next = current.filter(s => s !== sp);
      // Remove service categories for this specialty
      const prefix = `${sp}:`;
      const nextServices = profileForm.serviceCategories.filter(s => !s.startsWith(prefix));
      setProfileForm(f => ({ ...f, specialties: next, serviceCategories: nextServices }));
    } else {
      next = [...current, sp];
      setProfileForm(f => ({ ...f, specialties: next }));
    }
    setProfileDirty(true);
  };

  const handleServiceCategoryChange = (updated: string[]) => {
    setProfileForm(f => ({ ...f, serviceCategories: updated }));
    setProfileDirty(true);
  };

  const handleProfileField = (field: string, value: string) => {
    setProfileForm(f => ({ ...f, [field]: value }));
    setProfileDirty(true);
  };

  const handleProfileSave = () => {
    saveProfile({
      expertId,
      data: {
        name: profileForm.name,
        email: profileForm.email,
        phone: profileForm.phone || undefined,
        password: profileForm.password || undefined,
        specialties: profileForm.specialties,
        serviceCategories: profileForm.serviceCategories,
      }
    });
  };

  if (isLoading) {
    return (
      <div className="animate-pulse">
        <div className="h-8 bg-muted rounded w-32 mb-6"></div>
        <div className="grid grid-cols-1 lg:grid-cols-[1fr_400px] gap-6">
          <div className="bg-card border border-border rounded-lg p-6 space-y-4">
            {Array.from({ length: 4 }).map((_, i) => <div key={i} className="h-6 bg-muted rounded"></div>)}
          </div>
          <div className="bg-card border border-border rounded-lg p-6 space-y-4">
            {Array.from({ length: 3 }).map((_, i) => <div key={i} className="h-6 bg-muted rounded"></div>)}
          </div>
        </div>
      </div>
    );
  }

  if (!expert) return null;

  const st = statusLabels[expert.approvalStatus];
  const inputCls = "w-full px-3 py-2 text-sm border border-input rounded-md bg-background focus:outline-none focus:ring-2 focus:ring-ring";
  const labelCls = "block text-sm font-medium text-foreground mb-1";

  return (
    <div>
      <div className="flex items-center gap-3 mb-6">
        <Button variant="ghost" size="sm" className="gap-1" onClick={() => navigate("/experts")}>
          <ArrowLeft size={16} />뒤로
        </Button>
        <h1 className="text-2xl font-bold">전문가 상세</h1>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-[1fr_400px] gap-6 items-start">
        {/* Left Column: Profile / Specialties / Memo */}
        <div>
          {/* Status & Actions */}
          <div className="bg-card border border-border rounded-lg p-6 mb-4">
            <div className="flex items-start justify-between mb-4">
              <div>
                <h2 className="text-xl font-semibold">{expert.name}</h2>
                <p className="text-muted-foreground">{expert.email}</p>
                <p className="text-sm text-rose-500 mt-1 flex items-center gap-1">
                  <span>♥</span>
                  <span className="font-semibold">{(expert as any).favoriteCount ?? 0}</span>
                  <span className="text-muted-foreground font-normal">명이 찜했습니다</span>
                </p>
              </div>
              <span className={`text-sm font-medium px-3 py-1 rounded-full border ${st.cls}`}>{st.label}</span>
            </div>

            {expert.approvalStatus === "PENDING" && (
              <div className="flex gap-3 pt-2 border-t border-border">
                <Button className="gap-2" onClick={() => approve({ expertId })} disabled={approving}>
                  {approving ? <Loader2 size={14} className="animate-spin" /> : <CheckCircle size={14} />}승인
                </Button>
                <Button variant="destructive" className="gap-2" onClick={() => setShowRejectModal(true)}>
                  <XCircle size={14} />거절
                </Button>
              </div>
            )}
            {expert.approvalStatus === "REJECTED" && expert.rejectReason && (
              <p className="text-sm text-destructive mt-2">거절 사유: {expert.rejectReason}</p>
            )}
          </div>

          {/* Career & Bio */}
          {((expert as any).careerStartYear || (expert as any).bio) && (
            <div className="bg-card border border-border rounded-lg p-6 mb-4">
              <div className="flex items-center gap-2 mb-4">
                <Briefcase size={16} className="text-muted-foreground" />
                <h3 className="font-semibold">경력 및 소개</h3>
              </div>
              <div className="space-y-4">
                {(expert as any).careerStartYear && (
                  <div>
                    <p className="text-xs font-medium text-muted-foreground uppercase tracking-wide mb-1">경력</p>
                    <p className="text-sm text-foreground">
                      {(expert as any).careerStartYear}년 시작
                      <span className="ml-2 inline-flex items-center px-2 py-0.5 rounded-full text-xs font-medium bg-primary/10 text-primary">
                        {new Date().getFullYear() - (expert as any).careerStartYear}년 경력
                      </span>
                    </p>
                  </div>
                )}
                {(expert as any).bio && (
                  <div>
                    <p className="text-xs font-medium text-muted-foreground uppercase tracking-wide mb-1">소개글</p>
                    <p className="text-sm text-foreground leading-relaxed whitespace-pre-wrap">{(expert as any).bio}</p>
                  </div>
                )}
              </div>
            </div>
          )}

          {/* Profile Edit */}
          <div className="bg-card border border-border rounded-lg p-6 mb-4">
            <h3 className="font-semibold mb-4">기본 정보 수정</h3>
            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className={labelCls}>이름</label>
                <input
                  className={inputCls}
                  value={profileForm.name}
                  onChange={e => handleProfileField("name", e.target.value)}
                />
              </div>
              <div>
                <label className={labelCls}>이메일</label>
                <input
                  type="email"
                  className={inputCls}
                  value={profileForm.email}
                  onChange={e => handleProfileField("email", e.target.value)}
                />
              </div>
              <div>
                <label className={labelCls}>전화번호</label>
                <input
                  className={inputCls}
                  value={profileForm.phone}
                  onChange={e => handleProfileField("phone", e.target.value)}
                  placeholder="010-0000-0000"
                />
              </div>
              <div>
                <label className={labelCls}>비밀번호</label>
                <div className="relative">
                  <input
                    type={showPassword ? "text" : "password"}
                    className={`${inputCls} pr-10`}
                    value={profileForm.password}
                    onChange={e => handleProfileField("password", e.target.value)}
                    placeholder="변경하려면 입력하세요"
                  />
                  <button
                    type="button"
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground"
                    onClick={() => setShowPassword(!showPassword)}
                  >
                    {showPassword ? <EyeOff size={16} /> : <Eye size={16} />}
                  </button>
                </div>
              </div>
            </div>
          </div>

          {/* Specialties */}
          <div className="bg-card border border-border rounded-lg p-6 mb-4">
            <h3 className="font-semibold mb-4">전문분야 선택 <span className="text-muted-foreground font-normal text-sm">(복수 선택 가능)</span></h3>
            <div className="flex flex-wrap gap-2 mb-6">
              {SPECIALTIES.map(sp => {
                const checked = profileForm.specialties.includes(sp);
                return (
                  <button
                    key={sp}
                    type="button"
                    onClick={() => handleSpecialtyToggle(sp)}
                    className={`px-4 py-2 rounded-full text-sm font-medium border transition-colors ${
                      checked
                        ? "bg-primary text-primary-foreground border-primary"
                        : "bg-background text-foreground border-border hover:border-primary hover:text-primary"
                    }`}
                  >
                    {sp}
                  </button>
                );
              })}
            </div>

            {/* Service categories per selected specialty */}
            {profileForm.specialties.filter(sp => sp in SERVICE_MAP).length > 0 && (
              <div>
                <h4 className="text-sm font-semibold text-muted-foreground uppercase tracking-wide mb-3">제공 서비스</h4>
                <div className="space-y-3">
                  {profileForm.specialties
                    .filter(sp => sp in SERVICE_MAP)
                    .map(sp => (
                      <ServiceCategorySection
                        key={sp}
                        specialty={sp as Specialty}
                        selected={profileForm.serviceCategories}
                        onChange={handleServiceCategoryChange}
                      />
                    ))}
                </div>
              </div>
            )}
          </div>

          {/* Save Profile Button */}
          <div className="mb-4">
            <Button
              onClick={handleProfileSave}
              disabled={savingProfile || !profileDirty}
              className="gap-2"
            >
              {savingProfile ? <Loader2 size={14} className="animate-spin" /> : <Save size={14} />}
              변경사항 저장
            </Button>
            {profileDirty && <span className="ml-3 text-sm text-amber-600">저장하지 않은 변경사항이 있습니다</span>}
          </div>

          {/* Admin Memo */}
          <div className="bg-card border border-border rounded-lg p-6">
            <h3 className="font-medium mb-3">운영자 메모</h3>
            <textarea
              rows={4}
              className="w-full px-3 py-2 text-sm border border-input rounded-md bg-background resize-none focus:outline-none focus:ring-2 focus:ring-ring"
              placeholder="내부 메모를 입력하세요..."
              value={memo}
              onChange={e => setMemo(e.target.value)}
            />
            <Button
              size="sm"
              variant="secondary"
              className="mt-2 gap-2"
              onClick={() => saveMemo({ expertId, data: { adminMemo: memo } })}
              disabled={savingMemo}
            >
              {savingMemo ? <Loader2 size={12} className="animate-spin" /> : <Save size={12} />}
              메모 저장
            </Button>
          </div>
        </div>

        {/* Right Column: Reviews */}
        <div className="lg:sticky lg:top-4 lg:max-h-[calc(100vh-2rem)] lg:overflow-y-auto">
          <ExpertReviews expertId={expertId} specialties={expert.specialties ?? []} />
        </div>
      </div>

      {/* Reject Modal */}
      {showRejectModal && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
          <div className="bg-card border border-border rounded-lg p-6 w-full max-w-md shadow-xl">
            <h3 className="font-semibold mb-3">전문가 거절</h3>
            <p className="text-sm text-muted-foreground mb-4">거절 사유를 입력해 주세요 (선택).</p>
            <textarea
              rows={3}
              className="w-full px-3 py-2 text-sm border border-input rounded-md bg-background resize-none focus:outline-none focus:ring-2 focus:ring-ring mb-4"
              placeholder="거절 사유..."
              value={rejectReason}
              onChange={e => setRejectReason(e.target.value)}
            />
            <div className="flex gap-3">
              <Button
                variant="destructive"
                onClick={() => reject({ expertId, data: { reason: rejectReason } })}
                disabled={rejecting}
                className="gap-2"
              >
                {rejecting && <Loader2 size={14} className="animate-spin" />}거절 확인
              </Button>
              <Button variant="outline" onClick={() => setShowRejectModal(false)}>취소</Button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

function ExpertReviews({ expertId, specialties }: { expertId: number; specialties: string[] }) {
  const [categoryFilter, setCategoryFilter] = useState<string>("");
  const [serviceFilter, setServiceFilter] = useState<string>("");

  const queryParams = new URLSearchParams();
  if (categoryFilter) queryParams.set("category", categoryFilter);
  if (serviceFilter) queryParams.set("service", serviceFilter);
  const qs = queryParams.toString();

  const { data, isLoading } = useQuery({
    queryKey: [`/api/experts/${expertId}/reviews`, categoryFilter, serviceFilter],
    queryFn: async () => {
      const res = await fetch(`/api/experts/${expertId}/reviews${qs ? `?${qs}` : ""}`);
      if (!res.ok) return { totalCount: 0, reviews: [] };
      return res.json();
    },
  });

  const totalCount = data?.totalCount ?? 0;
  const reviews: any[] = data?.reviews ?? [];

  const serviceTitles = [...new Set(reviews.map((r: any) => r.serviceTitle).filter(Boolean))];

  return (
    <div className="bg-card border border-border rounded-lg p-6 mb-4">
      <div className="flex items-center justify-between mb-4">
        <div className="flex items-center gap-2">
          <MessageSquare size={18} className="text-muted-foreground" />
          <h3 className="font-semibold">리뷰</h3>
          <span className="text-sm text-muted-foreground">총 {totalCount}건</span>
        </div>
      </div>

      <div className="flex flex-wrap gap-2 mb-4">
        <button
          onClick={() => { setCategoryFilter(""); setServiceFilter(""); }}
          className={`px-3 py-1.5 rounded-full text-xs font-medium border transition-colors ${
            !categoryFilter ? "bg-primary text-primary-foreground border-primary" : "bg-background text-foreground border-border hover:border-primary"
          }`}
        >
          전체
        </button>
        {specialties.filter(s => SPECIALTIES.includes(s as Specialty)).map(sp => (
          <button
            key={sp}
            onClick={() => { setCategoryFilter(categoryFilter === sp ? "" : sp); setServiceFilter(""); }}
            className={`px-3 py-1.5 rounded-full text-xs font-medium border transition-colors ${
              categoryFilter === sp ? "bg-primary text-primary-foreground border-primary" : "bg-background text-foreground border-border hover:border-primary"
            }`}
          >
            {sp}
          </button>
        ))}
      </div>

      {serviceTitles.length > 0 && (
        <div className="flex flex-wrap gap-1.5 mb-4">
          {serviceTitles.map(svc => (
            <button
              key={svc}
              onClick={() => setServiceFilter(serviceFilter === svc ? "" : svc)}
              className={`px-2.5 py-1 rounded text-xs border transition-colors ${
                serviceFilter === svc ? "bg-primary/10 text-primary border-primary/30" : "bg-muted text-muted-foreground border-border hover:text-foreground"
              }`}
            >
              {svc}
            </button>
          ))}
        </div>
      )}

      {isLoading ? (
        <div className="flex justify-center py-8">
          <Loader2 size={20} className="animate-spin text-muted-foreground" />
        </div>
      ) : reviews.length === 0 ? (
        <div className="text-center py-8 text-muted-foreground text-sm">리뷰가 없습니다.</div>
      ) : (
        <div className="space-y-2">
          {reviews.map((r: any) => (
            <div key={r.id} className="border border-border rounded-lg p-4">
              <div className="flex items-center justify-between mb-2">
                <div className="flex items-center gap-1">
                  {Array.from({ length: 5 }).map((_, i) => (
                    <Star key={i} size={14} className={i < r.rating ? "fill-amber-400 text-amber-400" : "text-muted-foreground/30"} />
                  ))}
                  <span className="text-sm font-medium ml-1">{r.rating}점</span>
                </div>
                <span className="text-xs text-muted-foreground">{new Date(r.createdAt).toLocaleDateString("ko-KR")}</span>
              </div>
              <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-muted-foreground mb-2">
                {r.category && (
                  <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-primary/10 text-primary font-medium">
                    <Tag size={10} />
                    {r.category}
                  </span>
                )}
                {r.serviceTitle && (
                  <span className="inline-flex items-center gap-1">
                    <Wrench size={12} />
                    <span>{r.serviceTitle}</span>
                  </span>
                )}
                {r.shopName && (
                  <Link href={`/shops/${r.shopId}`} className="inline-flex items-center gap-1 hover:text-foreground transition-colors">
                    <Store size={12} />
                    <span>{r.shopName}</span>
                  </Link>
                )}
                {r.userName && (
                  <Link href={`/users/${r.userId}`} className="inline-flex items-center gap-1 hover:text-foreground transition-colors">
                    <User size={12} />
                    <span>{r.userName}</span>
                  </Link>
                )}
              </div>
              {r.content && <p className="text-sm text-foreground">{r.content}</p>}
              {r.photos && r.photos.length > 0 && (
                <div className="flex gap-2 mt-2 overflow-x-auto">
                  {r.photos.map((objectPath: string, idx: number) => (
                    <img
                      key={idx}
                      src={`/api/app/storage${objectPath}`}
                      alt={`리뷰 사진 ${idx + 1}`}
                      className="w-20 h-20 rounded-md object-cover border border-border flex-shrink-0"
                      onError={(e) => { (e.target as HTMLImageElement).style.display = 'none'; }}
                    />
                  ))}
                </div>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
