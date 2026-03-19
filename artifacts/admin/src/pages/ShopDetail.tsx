import { useParams } from "wouter";
import { Link } from "wouter";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import {
  ArrowLeft, Store, Phone, MapPin, Clock, ExternalLink,
  User, CheckCircle, XCircle, AlertCircle, Tag, Camera, X, ImagePlus
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { useRef, useState } from "react";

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
  imageUrl: string | null;
  galleryImages: string[];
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

async function requestUploadUrl(file: File): Promise<{ uploadURL: string; objectPath: string }> {
  const res = await fetch("/api/storage/uploads/request-url", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ name: file.name, size: file.size, contentType: file.type }),
    credentials: "include",
  });
  if (!res.ok) throw new Error("업로드 URL 생성 실패");
  return res.json();
}

async function uploadFileToStorage(file: File): Promise<string> {
  const { uploadURL, objectPath } = await requestUploadUrl(file);
  const uploadRes = await fetch(uploadURL, {
    method: "PUT",
    body: file,
    headers: { "Content-Type": file.type },
  });
  if (!uploadRes.ok) throw new Error("파일 업로드 실패");
  return objectPath;
}

async function patchShopImages(shopId: number, payload: { imageUrl?: string | null; galleryImages?: string[] }) {
  const res = await fetch(`/api/shops/${shopId}/images`, {
    method: "PATCH",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
    credentials: "include",
  });
  if (!res.ok) throw new Error("이미지 저장 실패");
  return res.json();
}

function getImgSrc(path: string | null | undefined): string | null {
  if (!path) return null;
  if (path.startsWith("http")) return path;
  return `/api/storage/public-objects/${path}`;
}

function ShopImageSection({ shop, onUpdated }: { shop: ShopData; onUpdated: () => void }) {
  const profileInputRef = useRef<HTMLInputElement>(null);
  const galleryInputRefs = [
    useRef<HTMLInputElement>(null),
    useRef<HTMLInputElement>(null),
    useRef<HTMLInputElement>(null),
    useRef<HTMLInputElement>(null),
  ];
  const [loadingIdx, setLoadingIdx] = useState<number | null>(null);
  const [loadingProfile, setLoadingProfile] = useState(false);

  const handleProfileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setLoadingProfile(true);
    try {
      const objectPath = await uploadFileToStorage(file);
      await patchShopImages(shop.id, { imageUrl: objectPath });
      onUpdated();
    } catch (err) {
      alert("프로필 이미지 업로드 실패: " + (err as Error).message);
    } finally {
      setLoadingProfile(false);
      e.target.value = "";
    }
  };

  const handleProfileDelete = async () => {
    if (!confirm("프로필 이미지를 삭제하시겠습니까?")) return;
    setLoadingProfile(true);
    try {
      await patchShopImages(shop.id, { imageUrl: null });
      onUpdated();
    } finally {
      setLoadingProfile(false);
    }
  };

  const handleGalleryUpload = async (idx: number, e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setLoadingIdx(idx);
    try {
      const objectPath = await uploadFileToStorage(file);
      const newGallery = [...(shop.galleryImages ?? [])];
      newGallery[idx] = objectPath;
      await patchShopImages(shop.id, { galleryImages: newGallery });
      onUpdated();
    } catch (err) {
      alert("갤러리 이미지 업로드 실패: " + (err as Error).message);
    } finally {
      setLoadingIdx(null);
      e.target.value = "";
    }
  };

  const handleGalleryDelete = async (idx: number) => {
    if (!confirm("이 이미지를 삭제하시겠습니까?")) return;
    setLoadingIdx(idx);
    try {
      const newGallery = [...(shop.galleryImages ?? [])];
      newGallery.splice(idx, 1);
      await patchShopImages(shop.id, { galleryImages: newGallery });
      onUpdated();
    } finally {
      setLoadingIdx(null);
    }
  };

  const profileSrc = getImgSrc(shop.imageUrl);
  const gallery = shop.galleryImages ?? [];

  return (
    <div className="bg-card rounded-2xl p-5 mb-6" style={{ border: "1px solid hsl(var(--border))" }}>
      <p className="text-[11px] font-semibold uppercase tracking-wide text-muted-foreground/60 mb-4">업장 이미지</p>

      <div className="flex flex-wrap items-end gap-5">
        {/* Circle profile image */}
        <div className="flex flex-col items-center gap-2">
          <p className="text-[11px] text-muted-foreground">프로필 (원형)</p>
          <div className="relative">
            <div
              className="w-20 h-20 rounded-full overflow-hidden flex items-center justify-center cursor-pointer"
              style={{ background: "hsl(var(--muted))", border: "2px dashed hsl(var(--border))" }}
              onClick={() => !loadingProfile && profileInputRef.current?.click()}
            >
              {profileSrc ? (
                <img src={profileSrc} alt="프로필" className="w-full h-full object-cover" />
              ) : loadingProfile ? (
                <div className="w-5 h-5 rounded-full border-2 border-primary border-t-transparent animate-spin" />
              ) : (
                <Camera size={22} className="text-muted-foreground/40" />
              )}
              {!profileSrc && !loadingProfile && (
                <div className="absolute inset-0 rounded-full flex items-center justify-center bg-black/0 hover:bg-black/10 transition-colors" />
              )}
            </div>
            {profileSrc && !loadingProfile && (
              <>
                <button
                  onClick={() => profileInputRef.current?.click()}
                  className="absolute -bottom-1 -right-1 w-6 h-6 rounded-full bg-primary flex items-center justify-center shadow-sm hover:opacity-90"
                >
                  <Camera size={12} color="white" />
                </button>
                <button
                  onClick={handleProfileDelete}
                  className="absolute -top-1 -right-1 w-5 h-5 rounded-full bg-destructive flex items-center justify-center shadow-sm hover:opacity-90"
                >
                  <X size={10} color="white" />
                </button>
              </>
            )}
            {loadingProfile && profileSrc && (
              <div className="absolute inset-0 rounded-full bg-black/30 flex items-center justify-center">
                <div className="w-5 h-5 rounded-full border-2 border-white border-t-transparent animate-spin" />
              </div>
            )}
          </div>
          <input ref={profileInputRef} type="file" accept="image/*" className="hidden" onChange={handleProfileUpload} />
        </div>

        {/* 4 square gallery images */}
        <div className="flex flex-col gap-2 flex-1">
          <p className="text-[11px] text-muted-foreground">갤러리 (정사각형 최대 4장)</p>
          <div className="flex flex-wrap gap-3">
            {[0, 1, 2, 3].map((idx) => {
              const src = getImgSrc(gallery[idx]);
              const isLoading = loadingIdx === idx;
              return (
                <div key={idx} className="relative">
                  <div
                    className="w-20 h-20 rounded-xl overflow-hidden flex items-center justify-center cursor-pointer"
                    style={{ background: "hsl(var(--muted))", border: "2px dashed hsl(var(--border))" }}
                    onClick={() => !isLoading && galleryInputRefs[idx].current?.click()}
                  >
                    {src ? (
                      <img src={src} alt={`갤러리 ${idx + 1}`} className="w-full h-full object-cover" />
                    ) : isLoading ? (
                      <div className="w-5 h-5 rounded-full border-2 border-primary border-t-transparent animate-spin" />
                    ) : (
                      <ImagePlus size={20} className="text-muted-foreground/40" />
                    )}
                  </div>
                  {src && !isLoading && (
                    <>
                      <button
                        onClick={() => galleryInputRefs[idx].current?.click()}
                        className="absolute -bottom-1 -right-1 w-5 h-5 rounded-full bg-primary flex items-center justify-center shadow-sm hover:opacity-90"
                      >
                        <Camera size={10} color="white" />
                      </button>
                      <button
                        onClick={() => handleGalleryDelete(idx)}
                        className="absolute -top-1 -right-1 w-5 h-5 rounded-full bg-destructive flex items-center justify-center shadow-sm hover:opacity-90"
                      >
                        <X size={10} color="white" />
                      </button>
                    </>
                  )}
                  {isLoading && src && (
                    <div className="absolute inset-0 rounded-xl bg-black/30 flex items-center justify-center">
                      <div className="w-4 h-4 rounded-full border-2 border-white border-t-transparent animate-spin" />
                    </div>
                  )}
                  <input
                    ref={galleryInputRefs[idx]}
                    type="file"
                    accept="image/*"
                    className="hidden"
                    onChange={(e) => handleGalleryUpload(idx, e)}
                  />
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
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
  const queryClient = useQueryClient();

  const { data, isLoading, error } = useQuery<{ shop: ShopData; experts: ExpertData[] }>({
    queryKey: ["/api/shops", shopId, "experts"],
    queryFn: async () => {
      const res = await fetch(`/api/shops/${shopId}/experts`, { credentials: "include" });
      if (!res.ok) throw new Error("Failed to fetch shop detail");
      return res.json();
    },
    enabled: !isNaN(shopId),
  });

  const handleImagesUpdated = () => {
    queryClient.invalidateQueries({ queryKey: ["/api/shops", shopId, "experts"] });
  };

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

      {/* Image upload section */}
      <ShopImageSection shop={shop} onUpdated={handleImagesUpdated} />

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
