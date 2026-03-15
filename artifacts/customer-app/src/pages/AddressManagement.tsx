import { useState, useCallback, useRef, useEffect } from "react";
import { ChevronLeft, MapPin, Plus, Check, X, Search } from "lucide-react";

interface Address {
  id: number;
  label: string;
  address: string;
  isDefault: boolean;
}

declare global {
  interface Window {
    daum: {
      Postcode: new (config: {
        oncomplete: (data: { address: string; roadAddress: string; jibunAddress: string }) => void;
        onclose?: () => void;
        width: string;
        height: string;
      }) => { embed: (el: HTMLElement) => void };
    };
  }
}

const STORAGE_KEY = "selected_address";
const DAUM_POSTCODE_SCRIPT = "//t1.daumcdn.net/mapjsapi/bundle/postcode/prod/postcode.v2.js";

const LABEL_PRESETS = ["집", "회사", "기타"];

function loadAddresses(): Address[] {
  const saved = localStorage.getItem("address_list");
  if (saved) {
    try { return JSON.parse(saved); } catch { /* ignore */ }
  }
  return [
    { id: 1, label: "집", address: "서울시 영등포구 은행로 54", isDefault: true },
    { id: 2, label: "회사", address: "서울시 강남구 테헤란로 123", isDefault: false },
  ];
}

function saveAddresses(addresses: Address[]) {
  localStorage.setItem("address_list", JSON.stringify(addresses));
}

let postcodeScriptPromise: Promise<void> | null = null;

function loadDaumPostcodeScript(): Promise<void> {
  if (postcodeScriptPromise) return postcodeScriptPromise;
  if (window.daum?.Postcode) return Promise.resolve();

  postcodeScriptPromise = new Promise((resolve, reject) => {
    const script = document.createElement("script");
    script.id = "daum-postcode-script";
    script.src = DAUM_POSTCODE_SCRIPT;
    script.onload = () => resolve();
    script.onerror = () => {
      postcodeScriptPromise = null;
      reject(new Error("카카오 우편번호 스크립트 로드 실패"));
    };
    document.head.appendChild(script);
  });

  return postcodeScriptPromise;
}

export default function AddressManagementPage() {
  const [addresses, setAddresses] = useState<Address[]>(loadAddresses);
  const [showForm, setShowForm] = useState(false);
  const [selectedLabel, setSelectedLabel] = useState("집");
  const [customLabel, setCustomLabel] = useState("");
  const [selectedAddress, setSelectedAddress] = useState("");
  const [detailAddress, setDetailAddress] = useState("");
  const [showPostcode, setShowPostcode] = useState(false);
  const postcodeRef = useRef<HTMLDivElement>(null);

  const setDefault = (id: number) => {
    const updated = addresses.map((a) => ({ ...a, isDefault: a.id === id }));
    const selected = updated.find((a) => a.isDefault);
    setAddresses(updated);
    saveAddresses(updated);
    if (selected) {
      localStorage.setItem(STORAGE_KEY, selected.address);
    }
    window.history.back();
  };

  const resetForm = useCallback(() => {
    setSelectedLabel("집");
    setCustomLabel("");
    setSelectedAddress("");
    setDetailAddress("");
    setShowPostcode(false);
    setShowForm(false);
  }, []);

  useEffect(() => {
    if (!showForm) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") resetForm();
    };
    document.addEventListener("keydown", handleKeyDown);
    document.body.style.overflow = "hidden";
    return () => {
      document.removeEventListener("keydown", handleKeyDown);
      document.body.style.overflow = "";
    };
  }, [showForm, resetForm]);

  const openPostcodeSearch = useCallback(async () => {
    try {
      await loadDaumPostcodeScript();
      setShowPostcode(true);
    } catch {
      alert("주소 검색 서비스를 불러올 수 없습니다. 잠시 후 다시 시도해주세요.");
    }
  }, []);

  useEffect(() => {
    if (!showPostcode || !postcodeRef.current) return;
    if (!window.daum?.Postcode) return;

    const el = postcodeRef.current;
    el.innerHTML = "";

    new window.daum.Postcode({
      oncomplete: (data) => {
        setSelectedAddress(data.roadAddress || data.address);
        setShowPostcode(false);
      },
      width: "100%",
      height: "100%",
    }).embed(el);
  }, [showPostcode]);

  const handleSave = () => {
    const label = selectedLabel === "기타" ? customLabel.trim() : selectedLabel;
    if (!label) {
      alert("별명을 입력해주세요.");
      return;
    }
    if (!selectedAddress) {
      alert("주소를 검색해주세요.");
      return;
    }

    const fullAddress = detailAddress.trim()
      ? `${selectedAddress} ${detailAddress.trim()}`
      : selectedAddress;

    const newId = addresses.length > 0 ? Math.max(...addresses.map((a) => a.id)) + 1 : 1;
    const newAddress: Address = {
      id: newId,
      label,
      address: fullAddress,
      isDefault: false,
    };

    const updated = [...addresses, newAddress];
    setAddresses(updated);
    saveAddresses(updated);
    resetForm();
  };

  return (
    <div className="bg-white min-h-screen">
      <div className="sticky top-0 z-40 bg-white border-b border-gray-100">
        <div className="flex items-center h-12 px-4">
          <button onClick={() => window.history.back()} className="p-1 -ml-1 mr-2">
            <ChevronLeft size={22} />
          </button>
          <h1 className="text-base font-semibold">주소관리</h1>
        </div>
      </div>

      <div className="px-4 py-4 space-y-3">
        {addresses.map((addr) => (
          <button
            key={addr.id}
            onClick={() => setDefault(addr.id)}
            className={`w-full text-left border rounded-xl p-4 transition ${
              addr.isDefault ? "border-[#00C471] bg-[#E8F8EF]/30" : "border-gray-200"
            }`}
          >
            <div className="flex items-start justify-between">
              <div className="flex items-start gap-3">
                <MapPin size={18} className={addr.isDefault ? "text-[#00C471] mt-0.5" : "text-gray-400 mt-0.5"} />
                <div>
                  <div className="flex items-center gap-2">
                    <span className="font-semibold text-sm">{addr.label}</span>
                    {addr.isDefault && (
                      <span className="text-[10px] bg-[#00C471] text-white px-1.5 py-0.5 rounded">기본</span>
                    )}
                  </div>
                  <p className="text-xs text-gray-500 mt-1">{addr.address}</p>
                </div>
              </div>
              {addr.isDefault && <Check size={18} className="text-[#00C471] shrink-0" />}
            </div>
          </button>
        ))}

        <button
          onClick={() => setShowForm(true)}
          className="w-full flex items-center justify-center gap-2 border border-dashed border-gray-300 rounded-xl py-4 text-sm text-gray-500 hover:bg-gray-50 transition"
        >
          <Plus size={16} />
          새 주소 추가
        </button>
      </div>

      {showForm && (
        <div className="fixed inset-0 z-50 flex items-end justify-center">
          <div className="absolute inset-0 bg-black/40" onClick={resetForm} />

          <div className="relative w-full max-w-md bg-white rounded-t-2xl shadow-xl animate-slide-up max-h-[90vh] flex flex-col">
            <div className="flex items-center justify-between px-4 py-3 border-b border-gray-100">
              <h2 className="text-base font-semibold">새 주소 추가</h2>
              <button onClick={resetForm} className="p-1 text-gray-400 hover:text-gray-600">
                <X size={20} />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto px-4 py-4 space-y-5">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">별명</label>
                <div className="flex gap-2 mb-2">
                  {LABEL_PRESETS.map((preset) => (
                    <button
                      key={preset}
                      onClick={() => setSelectedLabel(preset)}
                      className={`px-3 py-1.5 rounded-full text-sm border transition ${
                        selectedLabel === preset
                          ? "border-[#00C471] bg-[#E8F8EF] text-[#00C471] font-medium"
                          : "border-gray-200 text-gray-500 hover:border-gray-300"
                      }`}
                    >
                      {preset}
                    </button>
                  ))}
                </div>
                {selectedLabel === "기타" && (
                  <input
                    type="text"
                    value={customLabel}
                    onChange={(e) => setCustomLabel(e.target.value)}
                    placeholder="별명을 입력하세요"
                    maxLength={10}
                    className="w-full border border-gray-200 rounded-lg px-3 py-2 text-sm focus:outline-none focus:border-[#00C471] transition"
                  />
                )}
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">주소</label>
                <div className="flex gap-2 mb-2">
                  <div className="flex-1 border border-gray-200 rounded-lg px-3 py-2 text-sm text-gray-500 bg-gray-50 min-h-[38px] flex items-center">
                    {selectedAddress || "주소를 검색해주세요"}
                  </div>
                  <button
                    onClick={openPostcodeSearch}
                    className="flex items-center gap-1 px-3 py-2 bg-[#00C471] text-white rounded-lg text-sm font-medium hover:bg-[#00B368] transition shrink-0"
                  >
                    <Search size={14} />
                    검색
                  </button>
                </div>

                {showPostcode && (
                  <div
                    ref={postcodeRef}
                    className="w-full border border-gray-200 rounded-lg overflow-hidden"
                    style={{ height: 400 }}
                  />
                )}

                {selectedAddress && (
                  <input
                    type="text"
                    value={detailAddress}
                    onChange={(e) => setDetailAddress(e.target.value)}
                    placeholder="상세주소 입력 (선택)"
                    className="w-full border border-gray-200 rounded-lg px-3 py-2 text-sm focus:outline-none focus:border-[#00C471] transition mt-2"
                  />
                )}
              </div>
            </div>

            <div className="px-4 py-3 border-t border-gray-100 flex gap-2">
              <button
                onClick={resetForm}
                className="flex-1 py-2.5 border border-gray-200 rounded-xl text-sm text-gray-500 font-medium hover:bg-gray-50 transition"
              >
                취소
              </button>
              <button
                onClick={handleSave}
                className="flex-1 py-2.5 bg-[#00C471] text-white rounded-xl text-sm font-medium hover:bg-[#00B368] transition"
              >
                저장
              </button>
            </div>
          </div>
        </div>
      )}

      <style>{`
        @keyframes slide-up {
          from { transform: translateY(100%); }
          to { transform: translateY(0); }
        }
        .animate-slide-up {
          animation: slide-up 0.3s ease-out;
        }
      `}</style>
    </div>
  );
}
