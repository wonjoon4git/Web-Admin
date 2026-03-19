import React, { useEffect, useRef, forwardRef, useImperativeHandle } from "react";
import type { MapShop, LeafletMapHandle } from "./LeafletMap";
import { PIN_B64 } from "../assets/pin-b64";

export type { MapShop, LeafletMapHandle };

const DEFAULT_LAT = 37.5445;
const DEFAULT_LNG = 127.0558;
const DEFAULT_ZOOM = 15;

const CAT_TEXT_COLOR: Record<string, string> = {
  의류: "#1FA86A",
  가방: "#4D87D9",
  신발: "#D5A42E",
  안경: "#8563C3",
  시계: "#D77C48",
  주얼리: "#C569BB",
  리폼: "#45A0BF",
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
        .shop-balloon { position:relative; cursor:pointer; }
        .shop-balloon img { display:block; }
        .shop-balloon-label {
          position:absolute;
          top:0; left:0; right:0;
          height:75%;
          display:flex;
          align-items:center;
          justify-content:center;
          font-size:11px;
          font-weight:700;
          color:#1A1A1A;
          padding:0 8px;
          white-space:nowrap;
          overflow:hidden;
          text-overflow:ellipsis;
          pointer-events:none;
          line-height:1.2;
        }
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

const W_NORMAL = 120;
const H_NORMAL = 52;
const W_SELECTED = 148;
const H_SELECTED = 64;

function makeBalloonIcon(L: any, cat: string, name: string, selected: boolean) {
  const imgSrc = PIN_B64[cat] ?? PIN_B64["의류"];
  const w = selected ? W_SELECTED : W_NORMAL;
  const h = selected ? H_SELECTED : H_NORMAL;
  const fontSize = selected ? 12 : 11;
  const labelH = Math.round(h * 0.72);
  const textColor = CAT_TEXT_COLOR[cat] ?? "#333";
  const html = `<div class="shop-balloon" style="width:${w}px;height:${h}px">
    <img src="${imgSrc}" width="${w}" height="${h}" style="filter:${selected ? "drop-shadow(0 3px 8px rgba(0,0,0,0.35))" : "drop-shadow(0 2px 4px rgba(0,0,0,0.22))"}"/>
    <div class="shop-balloon-label" style="height:${labelH}px;font-size:${fontSize}px;max-width:${w - 16}px;color:${textColor}">${name}</div>
  </div>`;
  return L.divIcon({
    className: "",
    html,
    iconSize: [w, h],
    iconAnchor: [Math.round(w * 0.22), h],
    popupAnchor: [0, -h],
  });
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
      const icon = makeBalloonIcon(L, cat, shop.name, isSelected);

      if (markersRef.current.has(shop.id)) {
        markersRef.current.get(shop.id).setIcon(icon);
      } else {
        const marker = L.marker([shop.lat, shop.lng], { icon });
        marker.on("click", () => onShopSelectRef.current(shop));
        marker.addTo(mapRef.current);
        markersRef.current.set(shop.id, marker);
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
