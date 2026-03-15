import { useState } from "react";
import { useLocation } from "wouter";
import { ChevronLeft, MapPin, Plus, Check } from "lucide-react";

interface Address {
  id: number;
  label: string;
  address: string;
  isDefault: boolean;
}

const STORAGE_KEY = "selected_address";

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

export default function AddressManagementPage() {
  const [, setLocation] = useLocation();
  const [addresses, setAddresses] = useState<Address[]>(loadAddresses);

  const setDefault = (id: number) => {
    const updated = addresses.map((a) => ({ ...a, isDefault: a.id === id }));
    const selected = updated.find((a) => a.isDefault);
    setAddresses(updated);
    saveAddresses(updated);
    if (selected) {
      localStorage.setItem(STORAGE_KEY, selected.address);
    }
    setLocation("/");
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

        <button className="w-full flex items-center justify-center gap-2 border border-dashed border-gray-300 rounded-xl py-4 text-sm text-gray-500 hover:bg-gray-50 transition">
          <Plus size={16} />
          새 주소 추가
        </button>
      </div>
    </div>
  );
}
