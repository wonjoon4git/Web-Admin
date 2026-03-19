import React, { useEffect, useRef, forwardRef, useImperativeHandle } from "react";
import type { MapShop, LeafletMapHandle } from "./LeafletMap";
import { PIN_B64 } from "../assets/pin-b64";
import { PIN_ICON_B64 } from "../assets/pin-icon-b64";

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

const PIN_W = 36;
const PIN_H = 46;
const BALLOON_W = 140;
const BALLOON_H = 58;
const GAP = 4;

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

function makePinIcon(L: any, cat: string) {
  const src = PIN_ICON_B64[cat] ?? PIN_ICON_B64["의류"];
  const html = `<img src="${src}" width="${PIN_W}" height="${PIN_H}" style="display:block;filter:drop-shadow(0 2px 4px rgba(0,0,0,0.25))"/>`;
  return L.divIcon({
    className: "",
    html,
    iconSize: [PIN_W, PIN_H],
    iconAnchor: [PIN_W / 2, PIN_H],
    popupAnchor: [0, -PIN_H],
  });
}

function makeSelectedIcon(L: any, cat: string, name: string) {
  const balloonSrc = PIN_B64[cat] ?? PIN_B64["의류"];
  const pinSrc = PIN_ICON_B64[cat] ?? PIN_ICON_B64["의류"];
  const textColor = CAT_TEXT_COLOR[cat] ?? "#333";
  const totalW = Math.max(BALLOON_W, PIN_W);
  const totalH = BALLOON_H + GAP + PIN_H;
  const balloonLeft = Math.round((totalW - BALLOON_W) / 2);
  const pinLeft = Math.round((totalW - PIN_W) / 2);

  const html = `<div style="position:relative;width:${totalW}px;height:${totalH}px">
    <div style="position:absolute;top:0;left:${balloonLeft}px;width:${BALLOON_W}px;height:${BALLOON_H}px">
      <img src="${balloonSrc}" width="${BALLOON_W}" height="${BALLOON_H}" style="display:block;filter:drop-shadow(0 3px 8px rgba(0,0,0,0.3))"/>
      <div style="position:absolute;top:0;left:0;right:0;height:${Math.round(BALLOON_H * 0.72)}px;display:flex;align-items:center;justify-content:center;padding:0 10px;">
        <span style="font-size:13px;font-weight:700;color:${textColor};white-space:nowrap;overflow:hidden;text-overflow:ellipsis;max-width:${BALLOON_W - 20}px;line-height:1.2">${name}</span>
      </div>
    </div>
    <img src="${pinSrc}" width="${PIN_W}" height="${PIN_H}" style="position:absolute;bottom:0;left:${pinLeft}px;display:block;filter:drop-shadow(0 2px 6px rgba(0,0,0,0.35))"/>
  </div>`;

  return L.divIcon({
    className: "",
    html,
    iconSize: [totalW, totalH],
    iconAnchor: [totalW / 2, totalH],
    popupAnchor: [0, -totalH],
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
      const icon = isSelected
        ? makeSelectedIcon(L, cat, shop.name)
        : makePinIcon(L, cat);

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
