import { useState, useEffect } from "react";
import { Link } from "wouter";
import { MapPin, Star, Search, List, Map as MapIcon, X } from "lucide-react";
import { MapContainer, TileLayer, Marker, Popup } from "react-leaflet";
import L from "leaflet";
import "leaflet/dist/leaflet.css";
import { apiFetch } from "@/lib/api";
import { CATEGORIES } from "@/lib/constants";

const CATEGORY_COLORS: Record<string, string> = {
  clothing: "#00C471",
  bags: "#FF6B6B",
  shoes: "#4ECDC4",
  glasses: "#9B59B6",
  watches: "#F39C12",
  jewelry: "#E91E63",
  reform: "#2196F3",
  other: "#607D8B",
};

function createColoredIcon(color: string) {
  return L.divIcon({
    className: "custom-pin",
    html: `<div style="width:28px;height:28px;background:${color};border:3px solid white;border-radius:50%;box-shadow:0 2px 6px rgba(0,0,0,.3);"></div>`,
    iconSize: [28, 28],
    iconAnchor: [14, 14],
    popupAnchor: [0, -16],
  });
}

interface Shop {
  id: number;
  name: string;
  address: string | null;
  categories: string[];
  lat: number | null;
  lng: number | null;
  averageRating: number | null;
  reviewCount: number | null;
}

const DEFAULT_CENTER: [number, number] = [37.5665, 126.978];

export default function MapPage() {
  const [shops, setShops] = useState<Shop[]>([]);
  const [selectedCat, setSelectedCat] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [fetchError, setFetchError] = useState("");
  const [viewMode, setViewMode] = useState<"map" | "list">("map");
  const [selectedShop, setSelectedShop] = useState<Shop | null>(null);

  useEffect(() => {
    const categoryLabel = selectedCat ? (CATEGORIES.find((c) => c.id === selectedCat)?.label || selectedCat) : null;
    const url = categoryLabel ? `/shops?category=${encodeURIComponent(categoryLabel)}&limit=100` : "/shops?limit=100";
    setLoading(true);
    setFetchError("");
    apiFetch<{ shops: Shop[] }>(url)
      .then((data) => setShops(data.shops))
      .catch(() => setFetchError("수선집 목록을 불러올 수 없습니다."))
      .finally(() => setLoading(false));
  }, [selectedCat]);

  const geoShops = shops.filter((s) => s.lat != null && s.lng != null);

  return (
    <div className="bg-white min-h-screen">
      <div className="sticky top-0 z-[1000] bg-white">
        <div className="px-4 pt-12 pb-2">
          <div className="relative">
            <Search className="absolute left-4 top-1/2 -translate-y-1/2 text-gray-400" size={18} />
            <input
              placeholder="어떤 내용을 찾으시나요?"
              className="w-full bg-gray-100 rounded-full pl-11 pr-4 py-3 text-sm focus:outline-none focus:ring-2 focus:ring-[#00C471]"
            />
          </div>
        </div>
        <div className="px-4 pb-3 overflow-x-auto">
          <div className="flex gap-2">
            {CATEGORIES.slice(0, 5).map((cat) => (
              <button
                key={cat.id}
                onClick={() => setSelectedCat(selectedCat === cat.id ? null : cat.id)}
                className={`shrink-0 flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-medium transition ${
                  selectedCat === cat.id
                    ? "text-white"
                    : "bg-white border border-gray-300 text-gray-600"
                }`}
                style={selectedCat === cat.id ? { backgroundColor: CATEGORY_COLORS[cat.id] || "#00C471" } : {}}
              >
                <span style={{ color: selectedCat === cat.id ? "white" : CATEGORY_COLORS[cat.id] }}>{cat.icon}</span>
                {cat.label}
              </button>
            ))}
          </div>
        </div>
      </div>

      {viewMode === "map" ? (
        <div style={{ height: "50vh", position: "relative", zIndex: 1 }}>
          <MapContainer
            center={geoShops.length > 0 ? [geoShops[0].lat!, geoShops[0].lng!] : DEFAULT_CENTER}
            zoom={13}
            style={{ height: "100%", width: "100%" }}
            zoomControl={false}
          >
            <TileLayer
              attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
              url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
            />
            {geoShops.map((shop) => {
              const color = CATEGORY_COLORS[shop.categories?.[0]] || "#00C471";
              return (
                <Marker
                  key={shop.id}
                  position={[shop.lat!, shop.lng!]}
                  icon={createColoredIcon(color)}
                  eventHandlers={{ click: () => setSelectedShop(shop) }}
                >
                  <Popup>
                    <Link href={`/shop/${shop.id}`} className="text-sm font-semibold text-[#00C471] hover:underline">
                      {shop.name}
                    </Link>
                    {shop.address && <p className="text-xs text-gray-500 mt-0.5">{shop.address}</p>}
                  </Popup>
                </Marker>
              );
            })}
          </MapContainer>

          {!selectedShop && (
            <button
              onClick={() => setViewMode("list")}
              className="absolute bottom-4 left-1/2 -translate-x-1/2 z-[500] bg-white rounded-full px-4 py-2 shadow-lg flex items-center gap-2 text-sm font-medium"
            >
              <List size={16} /> 목록보기
            </button>
          )}

          {geoShops.length > 0 && (
            <div className="absolute top-3 left-3 bg-white rounded-lg px-3 py-1.5 text-xs text-gray-600 shadow-sm z-[500]">
              {shops.length}건
            </div>
          )}

          {selectedShop && (
            <div className="absolute bottom-0 left-0 right-0 z-[500] bg-white rounded-t-2xl shadow-[0_-4px_20px_rgba(0,0,0,0.15)] p-4">
              <Link href={`/shop/${selectedShop.id}`}>
                <div className="flex items-start gap-3">
                  <div className="w-14 h-14 bg-gray-200 rounded-lg shrink-0" />
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center justify-between">
                      <h3 className="font-semibold text-sm text-gray-900 truncate">{selectedShop.name}</h3>
                      {selectedShop.averageRating != null && Number(selectedShop.averageRating) > 0 && (
                        <div className="flex items-center gap-1 shrink-0 ml-2">
                          <Star size={14} className="text-[#00C471] fill-[#00C471]" />
                          <span className="text-sm font-medium">{Number(selectedShop.averageRating).toFixed(1)}</span>
                          {selectedShop.reviewCount != null && (
                            <span className="text-xs text-gray-400">({selectedShop.reviewCount})</span>
                          )}
                        </div>
                      )}
                    </div>
                    {selectedShop.address && (
                      <p className="text-xs text-gray-500 mt-0.5 flex items-center gap-0.5">
                        <MapPin size={10} /> {selectedShop.address}
                      </p>
                    )}
                    {selectedShop.categories?.length > 0 && (
                      <div className="flex flex-wrap gap-1 mt-1.5">
                        {selectedShop.categories.slice(0, 3).map((cat) => (
                          <span key={cat} className="text-[11px] bg-[#E8F8EF] text-[#00C471] px-2 py-0.5 rounded-full font-medium">
                            {CATEGORIES.find((c) => c.id === cat)?.label || cat}
                          </span>
                        ))}
                      </div>
                    )}
                  </div>
                </div>
              </Link>
              <button
                onClick={() => setSelectedShop(null)}
                className="absolute top-2 right-2 p-1 text-gray-400"
              >
                <X size={18} />
              </button>
            </div>
          )}
        </div>
      ) : (
        <div className="px-4 py-3">
          <div className="flex items-center justify-between mb-3">
            <span className="text-sm font-semibold text-gray-700">
              {shops.length}건
            </span>
            <button
              onClick={() => setViewMode("map")}
              className="flex items-center gap-1 text-sm text-[#00C471] font-medium"
            >
              <MapIcon size={14} /> 지도보기
            </button>
          </div>
        </div>
      )}

      {viewMode === "list" && (
        <div className="px-4 py-3">
          {fetchError ? (
            <div className="text-center py-8 text-red-500 text-sm">{fetchError}</div>
          ) : loading ? (
            <div className="flex justify-center py-8">
              <div className="w-5 h-5 border-2 border-[#00C471] border-t-transparent rounded-full animate-spin" />
            </div>
          ) : shops.length === 0 ? (
            <div className="text-center py-8 text-gray-400 text-sm">
              해당 카테고리의 수선집이 없습니다.
            </div>
          ) : (
            <div className="space-y-4">
              {shops.map((shop) => (
                <Link key={shop.id} href={`/shop/${shop.id}`}>
                  <div className="border-b border-gray-100 pb-4">
                    <div className="flex gap-2 mb-2 overflow-x-auto">
                      {[1, 2, 3].map((i) => (
                        <div key={i} className="w-24 h-24 bg-gray-100 rounded-lg shrink-0" />
                      ))}
                    </div>
                    <div className="flex items-start gap-3">
                      <div className="w-10 h-10 bg-gray-200 rounded-full shrink-0" />
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center justify-between">
                          <h3 className="font-semibold text-sm text-gray-900 truncate">{shop.name}</h3>
                          {shop.averageRating != null && Number(shop.averageRating) > 0 && (
                            <div className="flex items-center gap-1 shrink-0 ml-2">
                              <Star size={14} className="text-[#00C471] fill-[#00C471]" />
                              <span className="text-sm font-medium">{Number(shop.averageRating).toFixed(1)}</span>
                              {shop.reviewCount != null && (
                                <span className="text-xs text-gray-400">({shop.reviewCount})</span>
                              )}
                            </div>
                          )}
                        </div>
                        {shop.address && (
                          <p className="text-xs text-gray-500 mt-0.5 flex items-center gap-0.5">
                            <MapPin size={10} /> {shop.address}
                          </p>
                        )}
                        {shop.categories?.length > 0 && (
                          <div className="flex flex-wrap gap-1 mt-1.5">
                            {shop.categories.slice(0, 3).map((cat) => (
                              <span key={cat} className="text-[11px] bg-[#E8F8EF] text-[#00C471] px-2 py-0.5 rounded-full font-medium">
                                {CATEGORIES.find((c) => c.id === cat)?.label || cat}
                              </span>
                            ))}
                          </div>
                        )}
                      </div>
                    </div>
                  </div>
                </Link>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
