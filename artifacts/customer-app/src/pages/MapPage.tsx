import { useState, useEffect } from "react";
import { Link } from "wouter";
import { MapPin, Star } from "lucide-react";
import { MapContainer, TileLayer, Marker, Popup } from "react-leaflet";
import L from "leaflet";
import "leaflet/dist/leaflet.css";
import { apiFetch } from "@/lib/api";
import { CATEGORIES } from "@/lib/constants";

const defaultIcon = L.divIcon({
  className: "custom-pin",
  html: `<div style="width:28px;height:28px;background:#3B82F6;border:3px solid white;border-radius:50%;box-shadow:0 2px 6px rgba(0,0,0,.3);"></div>`,
  iconSize: [28, 28],
  iconAnchor: [14, 14],
  popupAnchor: [0, -16],
});

interface Shop {
  id: number;
  name: string;
  address: string | null;
  categories: string[];
  lat: number | null;
  lng: number | null;
  averageRating: number | null;
}

const DEFAULT_CENTER: [number, number] = [37.5665, 126.978];

export default function MapPage() {
  const [shops, setShops] = useState<Shop[]>([]);
  const [selectedCat, setSelectedCat] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [fetchError, setFetchError] = useState("");

  useEffect(() => {
    const url = selectedCat ? `/shops?category=${selectedCat}&limit=100` : "/shops?limit=100";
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
      <div className="sticky top-0 z-[1000] bg-white border-b border-gray-100">
        <div className="px-4 pt-12 pb-3">
          <h1 className="text-lg font-bold text-gray-900">지도</h1>
        </div>
        <div className="px-4 pb-3 overflow-x-auto">
          <div className="flex gap-2">
            <button
              onClick={() => setSelectedCat(null)}
              className={`shrink-0 px-3 py-1.5 rounded-full text-xs font-medium transition ${
                !selectedCat ? "bg-blue-600 text-white" : "bg-gray-100 text-gray-600"
              }`}
            >
              전체
            </button>
            {CATEGORIES.map((cat) => (
              <button
                key={cat.id}
                onClick={() => setSelectedCat(cat.id)}
                className={`shrink-0 px-3 py-1.5 rounded-full text-xs font-medium transition ${
                  selectedCat === cat.id
                    ? "bg-blue-600 text-white"
                    : "bg-gray-100 text-gray-600"
                }`}
              >
                {cat.icon} {cat.label}
              </button>
            ))}
          </div>
        </div>
      </div>

      <div style={{ height: "45vh", position: "relative", zIndex: 1 }}>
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
          {geoShops.map((shop) => (
            <Marker key={shop.id} position={[shop.lat!, shop.lng!]} icon={defaultIcon}>
              <Popup>
                <Link href={`/shop/${shop.id}`} className="text-sm font-semibold text-blue-600 hover:underline">
                  {shop.name}
                </Link>
                {shop.address && <p className="text-xs text-gray-500 mt-0.5">{shop.address}</p>}
                {shop.averageRating != null && Number(shop.averageRating) > 0 && (
                  <p className="text-xs mt-0.5">⭐ {Number(shop.averageRating).toFixed(1)}</p>
                )}
              </Popup>
            </Marker>
          ))}
        </MapContainer>
        {geoShops.length > 0 && (
          <div className="absolute bottom-3 left-3 bg-white rounded-lg px-3 py-1.5 text-xs text-gray-600 shadow-sm z-[500]">
            <MapPin size={12} className="inline mr-1" />
            {geoShops.length}개 수선집
          </div>
        )}
      </div>

      <div className="px-4 py-3">
        <h3 className="text-sm font-semibold text-gray-700 mb-3">
          수선집 목록 ({shops.length})
        </h3>
        {fetchError ? (
          <div className="text-center py-8 text-red-500 text-sm">{fetchError}</div>
        ) : loading ? (
          <div className="flex justify-center py-8">
            <div className="w-5 h-5 border-2 border-blue-600 border-t-transparent rounded-full animate-spin" />
          </div>
        ) : shops.length === 0 ? (
          <div className="text-center py-8 text-gray-400 text-sm">
            해당 카테고리의 수선집이 없습니다.
          </div>
        ) : (
          <div className="space-y-2">
            {shops.map((shop) => (
              <Link key={shop.id} href={`/shop/${shop.id}`}>
                <div className="border border-gray-100 rounded-xl p-3 flex items-center gap-3 hover:shadow-sm transition">
                  <div className="w-9 h-9 bg-blue-50 rounded-full flex items-center justify-center shrink-0">
                    <MapPin size={16} className="text-blue-600" />
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="font-medium text-sm text-gray-900 truncate">{shop.name}</p>
                    {shop.address && (
                      <p className="text-xs text-gray-500 truncate">{shop.address}</p>
                    )}
                  </div>
                  {shop.averageRating != null && Number(shop.averageRating) > 0 && (
                    <div className="flex items-center gap-0.5 shrink-0">
                      <Star size={12} className="text-yellow-400 fill-yellow-400" />
                      <span className="text-xs font-medium">{Number(shop.averageRating).toFixed(1)}</span>
                    </div>
                  )}
                </div>
              </Link>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
