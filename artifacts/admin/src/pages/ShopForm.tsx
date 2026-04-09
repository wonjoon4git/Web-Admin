import { useState, useEffect } from "react";
import { useLocation, useParams } from "wouter";
import { useGetShop, useCreateShop, useUpdateShop } from "@workspace/api-client-react";
import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";
import { ArrowLeft, MapPin, Loader2, Search, X } from "lucide-react";
import { useQueryClient } from "@tanstack/react-query";

declare global {
  interface Window {
    daum?: {
      Postcode: new (cfg: {
        oncomplete: (d: { address: string; jibunAddress: string; zonecode: string }) => void;
      }) => { open(): void };
    };
    kakao?: {
      maps: {
        services: {
          Geocoder: new () => {
            addressSearch(
              addr: string,
              cb: (result: Array<{ x: string; y: string }>, status: string) => void,
            ): void;
          };
          Status: { OK: string };
        };
      };
    };
  }
}

export default function ShopForm() {
  const params = useParams<{ id?: string }>();
  const isEdit = !!params.id;
  const shopId = isEdit ? Number(params.id) : undefined;
  const [, navigate] = useLocation();
  const qc = useQueryClient();

  const { data: existing } = useGetShop(shopId!);

  const [form, setForm] = useState({
    name: "", address: "", phone: "", businessHours: "",
    lat: "", lng: "", region: "", isPublic: false,
    categories: [] as string[], tags: [] as string[],
  });
  const [catInput, setCatInput] = useState("");
  const [tagInput, setTagInput] = useState("");
  const [geocoding, setGeocoding] = useState(false);
  const [geocodeError, setGeocodeError] = useState("");

  useEffect(() => {
    if (existing) {
      setForm({
        name: existing.name, address: existing.address,
        phone: existing.phone ?? "", businessHours: existing.businessHours ?? "",
        lat: existing.lat?.toString() ?? "", lng: existing.lng?.toString() ?? "",
        region: existing.region ?? "", isPublic: existing.isPublic,
        categories: existing.categories, tags: existing.tags,
      });
    }
  }, [existing]);

  const { mutate: createShop, isPending: creating } = useCreateShop({
    mutation: {
      onSuccess: () => { qc.invalidateQueries({ queryKey: ["/api/shops"] }); navigate("/shops"); }
    }
  });

  const { mutate: updateShop, isPending: updating } = useUpdateShop({
    mutation: {
      onSuccess: () => { qc.invalidateQueries({ queryKey: ["/api/shops"] }); navigate("/shops"); }
    }
  });

  const extractRegion = (address: string): string => {
    const parts = address.split(" ");
    return parts.find(p => p.endsWith("구") || p.endsWith("군")) ?? "";
  };

  const handleAddressSearch = () => {
    if (!window.daum?.Postcode) {
      alert("주소 검색 서비스를 불러오는 중입니다. 잠시 후 다시 시도해주세요.");
      return;
    }
    new window.daum.Postcode({
      oncomplete: (data) => {
        const region = extractRegion(data.address);
        setGeocodeError("");
        setForm(f => ({ ...f, address: data.address, region }));

        /* Kakao Maps JS SDK Geocoder — 백엔드 인증 없이 직접 좌표 조회 */
        if (window.kakao?.maps?.services) {
          setGeocoding(true);
          const geocoder = new window.kakao.maps.services.Geocoder();
          geocoder.addressSearch(data.address, (result, status) => {
            setGeocoding(false);
            if (status === window.kakao!.maps.services.Status.OK && result[0]) {
              setForm(f => ({ ...f, lat: result[0].y, lng: result[0].x }));
            } else {
              handleGeocodeAddress(data.address);
            }
          });
        } else {
          handleGeocodeAddress(data.address);
        }
      },
    }).open();
  };

  const handleGeocodeAddress = async (addr: string) => {
    if (!addr) return;
    setGeocoding(true);
    setGeocodeError("");
    try {
      const res = await fetch(`/api/public/geocode?address=${encodeURIComponent(addr)}`);
      if (res.ok) {
        const data = await res.json() as { lat: number; lng: number };
        setForm(f => ({ ...f, lat: String(data.lat), lng: String(data.lng) }));
      } else {
        setGeocodeError("좌표를 자동으로 가져오지 못했습니다. 직접 입력해주세요.");
      }
    } catch {
      setGeocodeError("좌표 조회 중 오류가 발생했습니다.");
    } finally {
      setGeocoding(false);
    }
  };

  const handleGeocode = async () => {
    handleGeocodeAddress(form.address);
  };

  const addChip = (list: string[], val: string, setter: (v: string[]) => void, inputSetter: (v: string) => void) => {
    const trimmed = val.trim();
    if (trimmed && !list.includes(trimmed)) setter([...list, trimmed]);
    inputSetter("");
  };

  const removeChip = (list: string[], val: string, setter: (v: string[]) => void) => {
    setter(list.filter(v => v !== val));
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.address) {
      alert("주소를 검색하여 입력해주세요.");
      return;
    }
    const body = {
      name: form.name, address: form.address,
      phone: form.phone || undefined, businessHours: form.businessHours || undefined,
      lat: form.lat ? parseFloat(form.lat) : undefined,
      lng: form.lng ? parseFloat(form.lng) : undefined,
      region: form.region || undefined, isPublic: form.isPublic,
      categories: form.categories, tags: form.tags,
    };
    if (isEdit) {
      updateShop({ shopId: shopId!, data: body });
    } else {
      createShop({ data: body as any });
    }
  };

  const inputCls = "w-full px-3 py-2 text-sm border border-input rounded-md bg-background focus:outline-none focus:ring-2 focus:ring-ring";
  const labelCls = "block text-sm font-medium text-foreground mb-1";

  return (
    <div className="max-w-2xl">
      <div className="flex items-center gap-3 mb-6">
        <Button variant="ghost" size="sm" className="gap-1" onClick={() => navigate("/shops")}>
          <ArrowLeft size={16} />뒤로
        </Button>
        <div>
          <h1 className="text-2xl font-bold">{isEdit ? "업장 수정" : "업장 등록"}</h1>
        </div>
      </div>

      <form onSubmit={handleSubmit} className="bg-card border border-border rounded-lg p-6 space-y-5">
        <div className="grid grid-cols-2 gap-4">
          <div className="col-span-2">
            <label className={labelCls}>업장명 <span className="text-destructive">*</span></label>
            <input required className={inputCls} value={form.name} onChange={e => setForm(f => ({ ...f, name: e.target.value }))} placeholder="업장명을 입력하세요" />
          </div>

          <div className="col-span-2">
            <label className={labelCls}>주소 <span className="text-destructive">*</span></label>
            <div className="flex gap-2">
              <div
                className={`${inputCls} flex-1 cursor-pointer flex items-center gap-2 text-muted-foreground`}
                onClick={handleAddressSearch}
              >
                <Search size={14} className="shrink-0" />
                <span className={form.address ? "text-foreground" : ""}>
                  {form.address || "주소 검색을 클릭해 한국 주소를 검색하세요"}
                </span>
              </div>
              <Button type="button" variant="secondary" size="sm" onClick={handleAddressSearch} className="gap-1 whitespace-nowrap">
                <Search size={14} />
                주소 검색
              </Button>
            </div>
            {form.address && (
              <div className="flex items-center gap-2 mt-1">
                <p className="text-xs text-muted-foreground flex-1">{form.address}</p>
                <Button type="button" variant="ghost" size="sm" onClick={handleGeocode} disabled={geocoding} className="gap-1 h-6 px-2 text-xs whitespace-nowrap">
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

          {form.lat && form.lng && (
            <div className="col-span-2 bg-blue-50 border border-blue-200 rounded-md p-3 text-sm text-blue-700">
              📍 좌표: {form.lat}, {form.lng}
            </div>
          )}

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
                  {c}
                  <button type="button" onClick={() => removeChip(form.categories, c, v => setForm(f => ({ ...f, categories: v })))}><X size={12} /></button>
                </span>
              ))}
            </div>
            <div className="flex gap-2">
              <input
                className={`${inputCls} flex-1`}
                value={catInput}
                onChange={e => setCatInput(e.target.value)}
                onKeyDown={e => { if (e.key === "Enter") { e.preventDefault(); addChip(form.categories, catInput, v => setForm(f => ({ ...f, categories: v })), setCatInput); } }}
                placeholder="카테고리 입력 후 Enter"
              />
              <Button type="button" variant="secondary" size="sm" onClick={() => addChip(form.categories, catInput, v => setForm(f => ({ ...f, categories: v })), setCatInput)}>추가</Button>
            </div>
          </div>

          <div className="col-span-2">
            <label className={labelCls}>태그</label>
            <div className="flex flex-wrap gap-1 mb-2">
              {form.tags.map(t => (
                <span key={t} className="flex items-center gap-1 bg-secondary text-secondary-foreground text-xs px-2 py-1 rounded-full">
                  {t}
                  <button type="button" onClick={() => removeChip(form.tags, t, v => setForm(f => ({ ...f, tags: v })))}><X size={12} /></button>
                </span>
              ))}
            </div>
            <div className="flex gap-2">
              <input
                className={`${inputCls} flex-1`}
                value={tagInput}
                onChange={e => setTagInput(e.target.value)}
                onKeyDown={e => { if (e.key === "Enter") { e.preventDefault(); addChip(form.tags, tagInput, v => setForm(f => ({ ...f, tags: v })), setTagInput); } }}
                placeholder="태그 입력 후 Enter"
              />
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

        <div className="flex gap-3 pt-2">
          <Button type="submit" disabled={creating || updating} className="gap-2">
            {(creating || updating) && <Loader2 size={14} className="animate-spin" />}
            {isEdit ? "수정 완료" : "업장 등록"}
          </Button>
          <Button type="button" variant="outline" onClick={() => navigate("/shops")}>취소</Button>
        </div>
      </form>
    </div>
  );
}
