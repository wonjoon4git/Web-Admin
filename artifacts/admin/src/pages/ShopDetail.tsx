import { useParams, useLocation } from "wouter";
import { Link } from "wouter";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import {
  ArrowLeft, Store, Phone, MapPin, Clock, ExternalLink,
  User, CheckCircle, XCircle, AlertCircle, Tag, Camera, X,
  ImagePlus, Pencil, Loader2, Search, Save,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Switch } from "@/components/ui/switch";
import { useRef, useState, useEffect } from "react";

/* ─── status / color maps ─── */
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

/* ─── types ─── */
interface ExpertData {
  id: number; name: string; email: string; phone: string | null;
  approvalStatus: string; specialties: string[]; serviceCategories: string[];
}
interface ShopData {
  id: number; name: string; address: string; region: string | null;
  phone: string | null; businessHours: string | null; categories: string[];
  tags: string[]; isPublic: boolean; lat: number | null; lng: number | null;
  imageUrl: string | null; galleryImages: string[];
}

/* ─── helpers ─── */
declare global {
  interface Window {
    daum?: { Postcode: new (cfg: { oncomplete: (d: { address: string; jibunAddress: string; zonecode: string }) => void }) => { open(): void } };
  }
}

async function requestUploadUrl(file: File): Promise<{ uploadURL: string; objectPath: string }> {
  const res = await fetch("/api/app/storage/uploads/request-url", {
    method: "POST", credentials: "include",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ name: file.name, size: file.size, contentType: file.type }),
  });
  if (!res.ok) throw new Error("업로드 URL 생성 실패");
  return res.json();
}

async function uploadFileToStorage(file: File): Promise<string> {
  const { uploadURL, objectPath } = await requestUploadUrl(file);
  const r = await fetch(uploadURL, { method: "PUT", body: file, headers: { "Content-Type": file.type } });
  if (!r.ok) throw new Error("파일 업로드 실패");
  return objectPath;
}

async function patchShopImages(shopId: number, payload: { imageUrl?: string | null; galleryImages?: string[] }) {
  const res = await fetch(`/api/shops/${shopId}/images`, {
    method: "PATCH", credentials: "include",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });
  if (!res.ok) throw new Error("이미지 저장 실패");
  return res.json();
}

function getImgSrc(path: string | null | undefined): string | null {
  if (!path) return null;
  if (path.startsWith("http")) return path;
  return `/api/app/storage/public-objects/${path}`;
}

function parseServices(serviceCategories: string[]): Record<string, string[]> {
  const grouped: Record<string, string[]> = {};
  for (const key of serviceCategories) {
    const idx = key.indexOf(":");
    if (idx === -1) continue;
    const sp = key.slice(0, idx), sv = key.slice(idx + 1);
    if (!grouped[sp]) grouped[sp] = [];
    grouped[sp].push(sv);
  }
  return grouped;
}

/* ─── Image upload section ─── */
function ShopImageSection({ shop, onUpdated }: { shop: ShopData; onUpdated: () => void }) {
  const profileRef = useRef<HTMLInputElement>(null);
  const galleryRefs = [useRef<HTMLInputElement>(null), useRef<HTMLInputElement>(null), useRef<HTMLInputElement>(null), useRef<HTMLInputElement>(null)];
  const [loadingProfile, setLoadingProfile] = useState(false);
  const [loadingIdx, setLoadingIdx] = useState<number | null>(null);

  const handleProfileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]; if (!file) return;
    setLoadingProfile(true);
    try {
      const p = await uploadFileToStorage(file);
      await patchShopImages(shop.id, { imageUrl: p });
      onUpdated();
    } catch (err) { alert((err as Error).message); }
    finally { setLoadingProfile(false); e.target.value = ""; }
  };

  const handleProfileDelete = async () => {
    if (!confirm("프로필 이미지를 삭제하시겠습니까?")) return;
    setLoadingProfile(true);
    try { await patchShopImages(shop.id, { imageUrl: null }); onUpdated(); }
    finally { setLoadingProfile(false); }
  };

  const handleGalleryUpload = async (idx: number, e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]; if (!file) return;
    setLoadingIdx(idx);
    try {
      const p = await uploadFileToStorage(file);
      const g = [...(shop.galleryImages ?? [])]; g[idx] = p;
      await patchShopImages(shop.id, { galleryImages: g }); onUpdated();
    } catch (err) { alert((err as Error).message); }
    finally { setLoadingIdx(null); e.target.value = ""; }
  };

  const handleGalleryDelete = async (idx: number) => {
    if (!confirm("이 이미지를 삭제하시겠습니까?")) return;
    setLoadingIdx(idx);
    try {
      const g = [...(shop.galleryImages ?? [])]; g.splice(idx, 1);
      await patchShopImages(shop.id, { galleryImages: g }); onUpdated();
    } finally { setLoadingIdx(null); }
  };

  const profileSrc = getImgSrc(shop.imageUrl);
  const gallery = shop.galleryImages ?? [];

  return (
    <div className="bg-card rounded-2xl p-5 mb-6" style={{ border: "1px solid hsl(var(--border))" }}>
      <p className="text-[11px] font-semibold uppercase tracking-wide text-muted-foreground/60 mb-4">업장 이미지</p>
      <div className="flex flex-wrap items-end gap-5">
        {/* Profile circle */}
        <div className="flex flex-col items-center gap-2">
          <p className="text-[11px] text-muted-foreground">프로필 (원형)</p>
          <div className="relative">
            <div className="w-20 h-20 rounded-full overflow-hidden flex items-center justify-center cursor-pointer"
              style={{ background: "hsl(var(--muted))", border: "2px dashed hsl(var(--border))" }}
              onClick={() => !loadingProfile && profileRef.current?.click()}>
              {profileSrc ? <img src={profileSrc} alt="프로필" className="w-full h-full object-cover" />
                : loadingProfile ? <div className="w-5 h-5 rounded-full border-2 border-primary border-t-transparent animate-spin" />
                : <Camera size={22} className="text-muted-foreground/40" />}
            </div>
            {profileSrc && !loadingProfile && (<>
              <button onClick={() => profileRef.current?.click()} className="absolute -bottom-1 -right-1 w-6 h-6 rounded-full bg-primary flex items-center justify-center shadow-sm hover:opacity-90"><Camera size={12} color="white" /></button>
              <button onClick={handleProfileDelete} className="absolute -top-1 -right-1 w-5 h-5 rounded-full bg-destructive flex items-center justify-center shadow-sm hover:opacity-90"><X size={10} color="white" /></button>
            </>)}
            {loadingProfile && profileSrc && <div className="absolute inset-0 rounded-full bg-black/30 flex items-center justify-center"><div className="w-5 h-5 rounded-full border-2 border-white border-t-transparent animate-spin" /></div>}
          </div>
          <input ref={profileRef} type="file" accept="image/*" className="hidden" onChange={handleProfileUpload} />
        </div>

        {/* Gallery 4 squares */}
        <div className="flex flex-col gap-2 flex-1">
          <p className="text-[11px] text-muted-foreground">갤러리 (정사각형 최대 4장)</p>
          <div className="flex flex-wrap gap-3">
            {[0, 1, 2, 3].map((idx) => {
              const src = getImgSrc(gallery[idx]);
              const isLoading = loadingIdx === idx;
              return (
                <div key={idx} className="relative">
                  <div className="w-20 h-20 rounded-xl overflow-hidden flex items-center justify-center cursor-pointer"
                    style={{ background: "hsl(var(--muted))", border: "2px dashed hsl(var(--border))" }}
                    onClick={() => !isLoading && galleryRefs[idx].current?.click()}>
                    {src ? <img src={src} alt={`갤러리 ${idx + 1}`} className="w-full h-full object-cover" />
                      : isLoading ? <div className="w-5 h-5 rounded-full border-2 border-primary border-t-transparent animate-spin" />
                      : <ImagePlus size={20} className="text-muted-foreground/40" />}
                  </div>
                  {src && !isLoading && (<>
                    <button onClick={() => galleryRefs[idx].current?.click()} className="absolute -bottom-1 -right-1 w-5 h-5 rounded-full bg-primary flex items-center justify-center shadow-sm hover:opacity-90"><Camera size={10} color="white" /></button>
                    <button onClick={() => handleGalleryDelete(idx)} className="absolute -top-1 -right-1 w-5 h-5 rounded-full bg-destructive flex items-center justify-center shadow-sm hover:opacity-90"><X size={10} color="white" /></button>
                  </>)}
                  {isLoading && src && <div className="absolute inset-0 rounded-xl bg-black/30 flex items-center justify-center"><div className="w-4 h-4 rounded-full border-2 border-white border-t-transparent animate-spin" /></div>}
                  <input ref={galleryRefs[idx]} type="file" accept="image/*" className="hidden" onChange={(e) => handleGalleryUpload(idx, e)} />
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
}

/* ─── extract district (구/군) from Korean address ─── */
function extractRegion(address: string): string {
  const parts = address.split(" ");
  const gu = parts.find(p => p.endsWith("구") || p.endsWith("군"));
  return gu ?? "";
}

/* ─── Edit form (inline) ─── */
function ShopEditForm({ shop, onSaved, onCancel }: { shop: ShopData; onSaved: () => void; onCancel: () => void }) {
  const [form, setForm] = useState({
    name: shop.name, address: shop.address,
    phone: shop.phone ?? "", businessHours: shop.businessHours ?? "",
    lat: shop.lat?.toString() ?? "", lng: shop.lng?.toString() ?? "",
    region: shop.region ?? "", isPublic: shop.isPublic,
    categories: [...shop.categories], tags: [...shop.tags],
  });
  const [catInput, setCatInput] = useState("");
  const [tagInput, setTagInput] = useState("");
  const [geocoding, setGeocoding] = useState(false);
  const [geocodeError, setGeocodeError] = useState("");
  const [saving, setSaving] = useState(false);

  const handleAddressSearch = () => {
    if (!window.daum?.Postcode) { alert("주소 검색 서비스를 불러오는 중입니다."); return; }
    new window.daum.Postcode({
      oncomplete: (d) => {
        const region = extractRegion(d.address);
        setForm(f => ({ ...f, address: d.address, region }));
        handleGeocodeAddress(d.address);
      }
    }).open();
  };

  const handleGeocodeAddress = async (addr: string) => {
    if (!addr) return;
    setGeocoding(true); setGeocodeError("");
    try {
      const res = await fetch(`/api/public/geocode?address=${encodeURIComponent(addr)}`, { credentials: "include" });
      if (res.ok) {
        const data = await res.json() as { lat: number; lng: number };
        setForm(f => ({ ...f, lat: String(data.lat), lng: String(data.lng) }));
      } else {
        setGeocodeError("좌표를 자동으로 가져오지 못했습니다. 직접 입력해주세요.");
      }
    } catch { setGeocodeError("좌표 조회 중 오류가 발생했습니다."); }
    finally { setGeocoding(false); }
  };

  const addChip = (list: string[], val: string, setter: (v: string[]) => void, inputSetter: (v: string) => void) => {
    const t = val.trim(); if (t && !list.includes(t)) setter([...list, t]); inputSetter("");
  };
  const removeChip = (list: string[], val: string, setter: (v: string[]) => void) => setter(list.filter(v => v !== val));

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.address) { alert("주소를 입력해주세요."); return; }
    setSaving(true);
    try {
      const res = await fetch(`/api/shops/${shop.id}`, {
        method: "PUT", credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: form.name, address: form.address,
          phone: form.phone || undefined, businessHours: form.businessHours || undefined,
          lat: form.lat ? parseFloat(form.lat) : undefined,
          lng: form.lng ? parseFloat(form.lng) : undefined,
          region: form.region || undefined, isPublic: form.isPublic,
          categories: form.categories, tags: form.tags,
        }),
      });
      if (!res.ok) throw new Error("저장 실패");
      onSaved();
    } catch (err) { alert((err as Error).message); }
    finally { setSaving(false); }
  };

  const inputCls = "w-full px-3 py-2 text-sm border border-input rounded-md bg-background focus:outline-none focus:ring-2 focus:ring-ring";
  const labelCls = "block text-[11px] font-semibold uppercase tracking-wide text-muted-foreground/70 mb-1.5";

  return (
    <form onSubmit={handleSubmit} className="bg-card rounded-2xl p-5 mb-6" style={{ border: "1px solid hsl(var(--border))" }}>
      <p className="text-[11px] font-semibold uppercase tracking-wide text-muted-foreground/60 mb-4">기본 정보 수정</p>
      <div className="grid grid-cols-2 gap-4">
        <div className="col-span-2">
          <label className={labelCls}>업장명 *</label>
          <input required className={inputCls} value={form.name} onChange={e => setForm(f => ({ ...f, name: e.target.value }))} placeholder="업장명" />
        </div>

        <div className="col-span-2">
          <label className={labelCls}>주소 *</label>
          <div className="flex gap-2">
            <div className={`${inputCls} flex-1 cursor-pointer flex items-center gap-2 text-muted-foreground`} onClick={handleAddressSearch}>
              <Search size={13} className="shrink-0" />
              <span className={form.address ? "text-foreground" : ""}>{form.address || "클릭하여 주소 검색"}</span>
            </div>
            <Button type="button" variant="secondary" size="sm" onClick={handleAddressSearch} className="gap-1 whitespace-nowrap"><Search size={13} />검색</Button>
          </div>
          {form.address && (
            <div className="flex items-center gap-2 mt-1">
              <p className="text-xs text-muted-foreground flex-1 truncate">{form.address}</p>
              <Button type="button" variant="ghost" size="sm" onClick={() => handleGeocodeAddress(form.address)} disabled={geocoding} className="gap-1 h-6 px-2 text-xs whitespace-nowrap">
                {geocoding ? <Loader2 size={12} className="animate-spin" /> : <MapPin size={12} />}
                좌표 재조회
              </Button>
            </div>
          )}
          {geocodeError && <p className="text-xs text-destructive mt-1">{geocodeError}</p>}
        </div>

        <div>
          <label className={labelCls}>위도 (lat)</label>
          <input className={inputCls} value={form.lat} onChange={e => setForm(f => ({ ...f, lat: e.target.value }))} placeholder="37.5665" />
        </div>
        <div>
          <label className={labelCls}>경도 (lng)</label>
          <input className={inputCls} value={form.lng} onChange={e => setForm(f => ({ ...f, lng: e.target.value }))} placeholder="126.9780" />
        </div>

        <div>
          <label className={labelCls}>전화번호</label>
          <input className={inputCls} value={form.phone} onChange={e => setForm(f => ({ ...f, phone: e.target.value }))} placeholder="02-1234-5678" />
        </div>
        <div>
          <label className={labelCls}>지역</label>
          <input className={inputCls} value={form.region} onChange={e => setForm(f => ({ ...f, region: e.target.value }))} placeholder="강남, 마포..." />
        </div>

        <div className="col-span-2">
          <label className={labelCls}>영업시간</label>
          <input className={inputCls} value={form.businessHours} onChange={e => setForm(f => ({ ...f, businessHours: e.target.value }))} placeholder="09:00-20:00" />
        </div>

        <div className="col-span-2">
          <label className={labelCls}>카테고리</label>
          <div className="flex flex-wrap gap-1 mb-2">
            {form.categories.map(c => (
              <span key={c} className="flex items-center gap-1 bg-primary/10 text-primary text-xs px-2 py-1 rounded-full">
                {c}<button type="button" onClick={() => removeChip(form.categories, c, v => setForm(f => ({ ...f, categories: v })))}><X size={11} /></button>
              </span>
            ))}
          </div>
          <div className="flex gap-2">
            <input className={`${inputCls} flex-1`} value={catInput} onChange={e => setCatInput(e.target.value)}
              onKeyDown={e => { if (e.key === "Enter") { e.preventDefault(); addChip(form.categories, catInput, v => setForm(f => ({ ...f, categories: v })), setCatInput); } }}
              placeholder="카테고리 입력 후 Enter" />
            <Button type="button" variant="secondary" size="sm" onClick={() => addChip(form.categories, catInput, v => setForm(f => ({ ...f, categories: v })), setCatInput)}>추가</Button>
          </div>
        </div>

        <div className="col-span-2">
          <label className={labelCls}>태그</label>
          <div className="flex flex-wrap gap-1 mb-2">
            {form.tags.map(t => (
              <span key={t} className="flex items-center gap-1 bg-secondary text-secondary-foreground text-xs px-2 py-1 rounded-full">
                {t}<button type="button" onClick={() => removeChip(form.tags, t, v => setForm(f => ({ ...f, tags: v })))}><X size={11} /></button>
              </span>
            ))}
          </div>
          <div className="flex gap-2">
            <input className={`${inputCls} flex-1`} value={tagInput} onChange={e => setTagInput(e.target.value)}
              onKeyDown={e => { if (e.key === "Enter") { e.preventDefault(); addChip(form.tags, tagInput, v => setForm(f => ({ ...f, tags: v })), setTagInput); } }}
              placeholder="태그 입력 후 Enter" />
            <Button type="button" variant="secondary" size="sm" onClick={() => addChip(form.tags, tagInput, v => setForm(f => ({ ...f, tags: v })), setTagInput)}>추가</Button>
          </div>
        </div>

        <div className="col-span-2 flex items-center gap-3">
          <Switch checked={form.isPublic} onCheckedChange={v => setForm(f => ({ ...f, isPublic: v }))} />
          <div>
            <p className="text-sm font-medium">공개 여부</p>
            <p className="text-xs text-muted-foreground">{form.isPublic ? "고객앱에 노출됩니다" : "현재 비공개 상태입니다"}</p>
          </div>
        </div>
      </div>

      <div className="flex gap-2 mt-5">
        <Button type="submit" disabled={saving} className="gap-1.5">
          {saving ? <Loader2 size={13} className="animate-spin" /> : <Save size={13} />}수정 완료
        </Button>
        <Button type="button" variant="outline" onClick={onCancel}>취소</Button>
      </div>
    </form>
  );
}

/* ─── Expert card ─── */
function ExpertCard({ expert }: { expert: ExpertData }) {
  const st = statusStyles[expert.approvalStatus] ?? statusStyles.PENDING;
  const servicesBySpecialty = parseServices(expert.serviceCategories);
  const allSpecialties = Array.from(new Set([...expert.specialties, ...Object.keys(servicesBySpecialty)]));

  return (
    <div className="bg-card rounded-2xl p-5" style={{ border: "1px solid hsl(var(--border))", boxShadow: "0 1px 4px rgba(0,0,0,0.04)" }}>
      <div className="flex items-start justify-between mb-4">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl flex items-center justify-center flex-shrink-0" style={{ background: "hsl(243 75% 62% / 0.1)" }}>
            <User size={18} style={{ color: "hsl(243 60% 45%)" }} />
          </div>
          <div>
            <Link href={`/experts/${expert.id}`} className="font-semibold text-[15px] hover:text-primary flex items-center gap-1.5">
              {expert.name}<ExternalLink size={12} className="opacity-40" />
            </Link>
            <p className="text-[12.5px] text-muted-foreground">{expert.email}</p>
          </div>
        </div>
        <span className="flex items-center gap-1 text-[12px] font-semibold px-2.5 py-1 rounded-full" style={{ background: st.bg, color: st.color }}>
          {st.icon}{st.label}
        </span>
      </div>
      {allSpecialties.length > 0 && (
        <div className="mb-4">
          <p className="text-[11px] font-semibold uppercase tracking-wide text-muted-foreground/60 mb-2">전문분야</p>
          <div className="flex flex-wrap gap-1.5">
            {allSpecialties.map(s => {
              const c = specialtyColors[s] ?? { bg: "hsl(220 14% 90%)", color: "hsl(220 14% 45%)" };
              return <span key={s} className="text-[12px] font-semibold px-2.5 py-1 rounded-full" style={{ background: c.bg, color: c.color }}>{s}</span>;
            })}
          </div>
        </div>
      )}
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
                      <span key={sv} className="text-[11.5px] px-2 py-0.5 rounded-lg" style={{ background: "hsl(var(--muted) / 0.7)", color: "hsl(var(--foreground) / 0.7)" }}>{sv}</span>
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

/* ─── Main page ─── */
export default function ShopDetail() {
  const params = useParams<{ id: string }>();
  const shopId = Number(params.id);
  const qc = useQueryClient();
  const [editMode, setEditMode] = useState(false);

  const { data, isLoading, error } = useQuery<{ shop: ShopData; experts: ExpertData[] }>({
    queryKey: ["/api/shops", shopId, "experts"],
    queryFn: async () => {
      const res = await fetch(`/api/shops/${shopId}/experts`, { credentials: "include" });
      if (!res.ok) throw new Error("Failed to fetch");
      return res.json();
    },
    enabled: !isNaN(shopId),
  });

  const refresh = () => qc.invalidateQueries({ queryKey: ["/api/shops", shopId, "experts"] });

  const handleSaved = () => { refresh(); setEditMode(false); };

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
                <div className="space-y-1.5 flex-1"><div className="h-4 bg-muted rounded w-24" /><div className="h-3 bg-muted rounded w-36" /></div>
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
        <Link href="/shops"><Button variant="ghost" className="gap-2 mb-4 rounded-xl"><ArrowLeft size={15} />업장 목록</Button></Link>
        <p className="text-muted-foreground">업장 정보를 불러오지 못했습니다.</p>
      </div>
    );
  }

  const { shop, experts } = data;

  return (
    <div>
      {/* Back */}
      <div className="flex items-center gap-3 mb-1">
        <Link href="/shops">
          <Button variant="ghost" size="sm" className="gap-1.5 rounded-xl text-muted-foreground hover:text-foreground"><ArrowLeft size={14} />업장 목록</Button>
        </Link>
      </div>

      {/* Header */}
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
        <Button
          variant={editMode ? "secondary" : "outline"}
          size="sm"
          className="rounded-xl gap-1.5"
          onClick={() => setEditMode(v => !v)}
        >
          <Pencil size={13} />
          {editMode ? "수정 닫기" : "수정"}
        </Button>
      </div>

      {/* Edit form (inline, toggleable) */}
      {editMode && <ShopEditForm shop={shop} onSaved={handleSaved} onCancel={() => setEditMode(false)} />}

      {/* Image upload */}
      <ShopImageSection shop={shop} onUpdated={refresh} />

      {/* Shop meta (read-only) */}
      <div className="bg-card rounded-2xl p-5 mb-7 flex flex-wrap gap-x-8 gap-y-3" style={{ border: "1px solid hsl(var(--border))" }}>
        {shop.phone && <div className="flex items-center gap-2 text-[13px]"><Phone size={13} className="text-muted-foreground" /><span>{shop.phone}</span></div>}
        {shop.businessHours && <div className="flex items-center gap-2 text-[13px]"><Clock size={13} className="text-muted-foreground" /><span>{shop.businessHours}</span></div>}
        {shop.categories.length > 0 && (
          <div className="flex items-center gap-2">
            <Tag size={13} className="text-muted-foreground" />
            <div className="flex flex-wrap gap-1">
              {shop.categories.map(c => <Badge key={c} variant="secondary" className="text-xs rounded-full">{c}</Badge>)}
            </div>
          </div>
        )}
      </div>

      {/* Experts */}
      <div className="flex items-center justify-between mb-4">
        <h2 className="text-[15px] font-semibold">소속 전문가<span className="ml-2 text-[13px] font-normal text-muted-foreground">{experts.length}명</span></h2>
      </div>
      {experts.length === 0 ? (
        <div className="bg-card rounded-2xl p-12 text-center" style={{ border: "1px solid hsl(var(--border))" }}>
          <User size={32} className="mx-auto mb-3 text-muted-foreground/30" />
          <p className="text-muted-foreground">소속된 전문가가 없습니다.</p>
          <p className="text-[12.5px] text-muted-foreground/60 mt-1">전문가 관리 페이지에서 소속을 지정할 수 있습니다.</p>
        </div>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {experts.map(expert => <ExpertCard key={expert.id} expert={expert} />)}
        </div>
      )}
    </div>
  );
}
