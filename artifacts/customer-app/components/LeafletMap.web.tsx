import React, { useEffect, useRef, forwardRef, useImperativeHandle, useCallback } from "react";
import type { MapShop, LeafletMapHandle } from "./LeafletMap";

export type { MapShop, LeafletMapHandle };

const DEFAULT_LAT = 37.5445;
const DEFAULT_LNG = 127.0558;
const DEFAULT_ZOOM = 15;

const CAT_COLOR: Record<string, string> = {
  의류: "#2DB25E",
  가방: "#4A90D9",
  신발: "#F5A623",
  안경: "#9B5BE0",
  시계: "#E07B3C",
  주얼리: "#E05BA0",
  리폼: "#3CADA8",
};

const CAT_EMOJI: Record<string, string> = {
  의류: "👕",
  가방: "👜",
  신발: "👟",
  안경: "🥽",
  시계: "⌚",
  주얼리: "💎",
  리폼: "✂",
};

function loadLeaflet(): Promise<void> {
  return new Promise((resolve) => {
    if ((window as any).L) { resolve(); return; }
    if (!document.getElementById("leaflet-css")) {
      const link = document.createElement("link");
      link.id = "leaflet-css";
      link.rel = "stylesheet";
      link.href = "https://unpkg.com/leaflet@1.9.4/dist/leaflet.css";
      document.head.appendChild(link);
      const style = document.createElement("style");
      style.textContent = `
        .leaflet-popup-content-wrapper { padding:0!important; background:transparent!important; box-shadow:none!important; border-radius:0!important; }
        .leaflet-popup-tip-container { display:none!important; }
        .leaflet-popup-content { margin:0!important; }
        .leaflet-container { cursor: default; }
      `;
      document.head.appendChild(style);
    }
    if (!document.getElementById("leaflet-js")) {
      const script = document.createElement("script");
      script.id = "leaflet-js";
      script.src = "https://unpkg.com/leaflet@1.9.4/dist/leaflet.js";
      script.onload = () => resolve();
      document.head.appendChild(script);
    } else {
      resolve();
    }
  });
}

function makePinHtml(cat: string, selected: boolean): string {
  const color = CAT_COLOR[cat] ?? "#2DB25E";
  const emoji = CAT_EMOJI[cat] ?? "📍";
  const s = selected ? 46 : 36;
  return `<div style="width:${s}px;height:${s}px;background:${color};border-radius:50% 50% 50% 0;transform:rotate(-45deg);display:flex;align-items:center;justify-content:center;border:2.5px solid white;box-shadow:0 2px 8px rgba(0,0,0,0.28)"><span style="transform:rotate(45deg);font-size:${Math.round(s * 0.42)}px;line-height:1">${emoji}</span></div>`;
}

interface Props {
  shops: MapShop[];
  selectedShopId: number | null;
  onShopSelect: (shop: MapShop) => void;
  onMapMove?: (lat: number, lng: number, zoom: number) => void;
}

const LeafletMap = forwardRef<LeafletMapHandle, Props>(function LeafletMap(
  { shops, selectedShopId, onShopSelect, onMapMove },
  ref,
) {
  const containerRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<any>(null);
  const markersRef = useRef<Map<number, any>>(new Map());
  const shopsRef = useRef<MapShop[]>(shops);
  const onShopSelectRef = useRef(onShopSelect);
  const onMapMoveRef = useRef(onMapMove);

  useEffect(() => { shopsRef.current = shops; }, [shops]);
  useEffect(() => { onShopSelectRef.current = onShopSelect; }, [onShopSelect]);
  useEffect(() => { onMapMoveRef.current = onMapMove; }, [onMapMove]);

  useImperativeHandle(ref, () => ({
    flyToCurrentLocation: () => {
      if (!mapRef.current || !navigator.geolocation) return;
      navigator.geolocation.getCurrentPosition((pos) => {
        mapRef.current.flyTo([pos.coords.latitude, pos.coords.longitude], 15, { animate: true, duration: 1 });
      }, () => {});
    },
    getBoundsCenter: () => {
      if (!mapRef.current) return null;
      const c = mapRef.current.getCenter();
      return { lat: c.lat, lng: c.lng };
    },
    getZoom: () => mapRef.current?.getZoom() ?? null,
  }));

  useEffect(() => {
    let mounted = true;
    loadLeaflet().then(() => {
      if (!mounted || !containerRef.current || mapRef.current) return;
      const L = (window as any).L;
      const map = L.map(containerRef.current, {
        center: [DEFAULT_LAT, DEFAULT_LNG],
        zoom: DEFAULT_ZOOM,
        zoomControl: false,
        attributionControl: false,
      });
      L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
        maxZoom: 19,
        attribution: "© OpenStreetMap",
      }).addTo(map);
      map.on("moveend", () => {
        const c = map.getCenter();
        onMapMoveRef.current?.(c.lat, c.lng, map.getZoom());
      });
      mapRef.current = map;
    });
    return () => {
      mounted = false;
      if (mapRef.current) {
        mapRef.current.remove();
        mapRef.current = null;
      }
      markersRef.current.clear();
    };
  }, []);

  useEffect(() => {
    if (!mapRef.current) return;
    const L = (window as any).L;
    if (!L) return;

    const existingIds = new Set(markersRef.current.keys());
    const newIds = new Set(shops.filter((s) => s.lat && s.lng).map((s) => s.id));

    existingIds.forEach((id) => {
      if (!newIds.has(id)) {
        mapRef.current.removeLayer(markersRef.current.get(id));
        markersRef.current.delete(id);
      }
    });

    shops.forEach((shop) => {
      if (!shop.lat || !shop.lng) return;
      const cat = shop.categories?.[0] ?? "의류";
      const isSelected = shop.id === selectedShopId;
      const iconHtml = makePinHtml(cat, isSelected);
      const size = isSelected ? 46 : 36;
      const icon = L.divIcon({
        className: "",
        html: iconHtml,
        iconSize: [size, size],
        iconAnchor: [size / 2, size],
        popupAnchor: [0, -size + 4],
      });

      if (markersRef.current.has(shop.id)) {
        markersRef.current.get(shop.id).setIcon(icon);
      } else {
        const marker = L.marker([shop.lat, shop.lng], { icon });
        marker.on("click", () => onShopSelectRef.current(shop));
        marker.addTo(mapRef.current);
        markersRef.current.set(shop.id, marker);
      }

      if (isSelected) {
        const popup = L.popup({ closeButton: false, offset: [0, -size + 4] })
          .setContent(`<div style="background:white;border-radius:20px;padding:5px 12px;font-size:13px;font-weight:600;color:#1A1A1A;white-space:nowrap;box-shadow:0 2px 8px rgba(0,0,0,0.15)">${shop.name}</div>`);
        markersRef.current.get(shop.id)?.bindPopup(popup).openPopup();
      } else {
        markersRef.current.get(shop.id)?.closePopup().unbindPopup();
      }
    });
  }, [shops, selectedShopId]);

  return (
    <div
      ref={containerRef}
      style={{ position: "absolute", top: 0, left: 0, width: "100%", height: "100%" }}
    />
  );
});

export default LeafletMap;
