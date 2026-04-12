import React, { useEffect, useRef, useState, forwardRef, useImperativeHandle } from "react";
import type { MapShop, LeafletMapHandle, MapBounds } from "./LeafletMap";
import { PIN_B64 } from "../assets/pin-b64";
import { PIN_ICON_B64 } from "../assets/pin-icon-b64";

export type { MapShop, LeafletMapHandle };

const DEFAULT_LAT = 37.5445;
const DEFAULT_LNG = 127.0558;
const DEFAULT_LEVEL = 3;

const KAKAO_KEY = process.env.EXPO_PUBLIC_KAKAO_MAP_JS_KEY ?? "";
const REPLIT_DOMAIN = process.env.EXPO_PUBLIC_DOMAIN ?? "";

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

/* ── 같은 위치 핀 겹침 방지: 반경 0.00025° (약 25m) 원형 배치 ── */
const CLUSTER_EPS = 0.0001; // 이 범위 안이면 "같은 위치"로 판단
const CLUSTER_R_LAT = 0.00008; // 위도 방향 반경 (≈8m)

function getSpiderfiedPositions(shops: MapShop[]): Map<number, { lat: number; lng: number }> {
  const result = new Map<number, { lat: number; lng: number }>();
  const key = (s: MapShop) =>
    `${Math.round((s.lat ?? 0) / CLUSTER_EPS)}:${Math.round((s.lng ?? 0) / CLUSTER_EPS)}`;

  const groups = new Map<string, MapShop[]>();
  for (const s of shops) {
    if (!s.lat || !s.lng) continue;
    const k = key(s);
    if (!groups.has(k)) groups.set(k, []);
    groups.get(k)!.push(s);
  }

  groups.forEach((group) => {
    if (group.length === 1) {
      result.set(group[0].id, { lat: group[0].lat!, lng: group[0].lng! });
      return;
    }
    const baseLat = group[0].lat!;
    const baseLng = group[0].lng!;
    const cosLat = Math.cos((baseLat * Math.PI) / 180);
    group.forEach((s, i) => {
      const angle = (2 * Math.PI * i) / group.length - Math.PI / 2;
      result.set(s.id, {
        lat: baseLat + CLUSTER_R_LAT * Math.sin(angle),
        lng: baseLng + (CLUSTER_R_LAT / (cosLat || 1)) * Math.cos(angle),
      });
    });
  });

  return result;
}

function loadKakaoMaps(): Promise<void> {
  return new Promise((resolve, reject) => {
    const win = window as any;
    if (win.kakao?.maps?.Map) { resolve(); return; }
    if (document.getElementById("kakao-maps-script")) {
      const wait = () => {
        if (win.kakao?.maps?.Map) { resolve(); return; }
        setTimeout(wait, 100);
      };
      wait();
      return;
    }
    const script = document.createElement("script");
    script.id = "kakao-maps-script";
    console.log("[KakaoMap] key prefix:", KAKAO_KEY ? KAKAO_KEY.slice(0, 6) + "…" : "(empty/missing)");
    script.src = `https://dapi.kakao.com/v2/maps/sdk.js?appkey=${KAKAO_KEY}&autoload=false`;
    script.onload = () => {
      try {
        (window as any).kakao.maps.load(() => resolve());
      } catch (e) {
        reject(new Error("Kakao Maps init failed"));
      }
    };
    script.onerror = () => reject(new Error("SDK_LOAD_FAILED"));
    document.head.appendChild(script);
  });
}

function makePinHtml(cat: string): string {
  const src = PIN_ICON_B64[cat] ?? PIN_ICON_B64["의류"];
  return `<img src="${src}" width="${PIN_W}" height="${PIN_H}" style="display:block;filter:drop-shadow(0 2px 4px rgba(0,0,0,0.25));cursor:pointer"/>`;
}

function makeSelectedHtml(cat: string, name: string): string {
  const balloonSrc = PIN_B64[cat] ?? PIN_B64["의류"];
  const pinSrc = PIN_ICON_B64[cat] ?? PIN_ICON_B64["의류"];
  const textColor = CAT_TEXT_COLOR[cat] ?? "#333";
  const totalW = Math.max(BALLOON_W, PIN_W);
  const totalH = BALLOON_H + GAP + PIN_H;
  const balloonLeft = Math.round((totalW - BALLOON_W) / 2);
  const pinLeft = Math.round((totalW - PIN_W) / 2);
  const safeName = name.replace(/</g, "&lt;").replace(/>/g, "&gt;");

  return `<div style="position:relative;width:${totalW}px;height:${totalH}px;cursor:pointer">
    <div style="position:absolute;top:0;left:${balloonLeft}px;width:${BALLOON_W}px;height:${BALLOON_H}px">
      <img src="${balloonSrc}" width="${BALLOON_W}" height="${BALLOON_H}" style="display:block;filter:drop-shadow(0 3px 8px rgba(0,0,0,0.3))"/>
      <div style="position:absolute;top:0;left:0;right:0;height:${Math.round(BALLOON_H * 0.72)}px;display:flex;align-items:center;justify-content:center;padding:0 10px;">
        <span style="font-size:13px;font-weight:700;color:${textColor};white-space:nowrap;overflow:hidden;text-overflow:ellipsis;max-width:${BALLOON_W - 20}px;line-height:1.2">${safeName}</span>
      </div>
    </div>
    <img src="${pinSrc}" width="${PIN_W}" height="${PIN_H}" style="position:absolute;bottom:0;left:${pinLeft}px;display:block;filter:drop-shadow(0 2px 6px rgba(0,0,0,0.35))"/>
  </div>`;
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
  const overlaysRef = useRef<Map<number, any>>(new Map());
  const selStateRef = useRef<Map<number, boolean>>(new Map());
  const [mapReady, setMapReady] = useState(false);
  const [sdkError, setSdkError] = useState<string | null>(null);
  const onShopSelectRef = useRef(onShopSelect);
  const onMapMoveRef = useRef(onMapMove);

  useEffect(() => { onShopSelectRef.current = onShopSelect; }, [onShopSelect]);
  useEffect(() => { onMapMoveRef.current = onMapMove; }, [onMapMove]);

  useImperativeHandle(ref, () => ({
    flyToCurrentLocation: () => {
      if (!mapRef.current || !navigator.geolocation) return;
      navigator.geolocation.getCurrentPosition((pos) => {
        const kakao = (window as any).kakao;
        if (!kakao?.maps) return;
        mapRef.current.panTo(new kakao.maps.LatLng(pos.coords.latitude, pos.coords.longitude));
      }, () => {});
    },
    flyToCoords: (lat: number, lng: number) => {
      const kakao = (window as any).kakao;
      if (!mapRef.current || !kakao?.maps) return;
      mapRef.current.panTo(new kakao.maps.LatLng(lat, lng));
    },
    getBoundsCenter: () => {
      if (!mapRef.current) return null;
      const c = mapRef.current.getCenter();
      return { lat: c.getLat(), lng: c.getLng() };
    },
    getZoom: () => mapRef.current?.getLevel() ?? null,
    getBounds: (): MapBounds | null => {
      if (!mapRef.current) return null;
      const bounds = mapRef.current.getBounds();
      if (!bounds) return null;
      const sw = bounds.getSouthWest();
      const ne = bounds.getNorthEast();
      return {
        sw: { lat: sw.getLat(), lng: sw.getLng() },
        ne: { lat: ne.getLat(), lng: ne.getLng() },
      };
    },
  }));

  useEffect(() => {
    let mounted = true;
    setSdkError(null);
    loadKakaoMaps()
      .then(() => {
        if (!mounted || !containerRef.current || mapRef.current) return;
        const { kakao } = window as any;
        const map = new kakao.maps.Map(containerRef.current, {
          center: new kakao.maps.LatLng(DEFAULT_LAT, DEFAULT_LNG),
          level: DEFAULT_LEVEL,
        });
        const fireMove = () => {
          const c = map.getCenter();
          onMapMoveRef.current?.(c.getLat(), c.getLng(), map.getLevel());
        };
        kakao.maps.event.addListener(map, "dragend", fireMove);
        kakao.maps.event.addListener(map, "zoom_changed", fireMove);
        mapRef.current = map;
        if (mounted) setMapReady(true);
      })
      .catch((err: Error) => {
        console.error("[KakaoMap] SDK 로드 실패:", err.message);
        if (mounted) setSdkError(err.message);
      });

    return () => {
      mounted = false;
      if (mapRef.current) {
        overlaysRef.current.forEach((ov) => ov.setMap(null));
        overlaysRef.current.clear();
        selStateRef.current.clear();
        mapRef.current = null;
        setMapReady(false);
      }
    };
  }, []);

  useEffect(() => {
    if (!mapReady || !mapRef.current) return;
    const { kakao } = window as any;
    if (!kakao?.maps) return;

    const newIds = new Set(shops.filter((s) => s.lat && s.lng).map((s) => s.id));

    overlaysRef.current.forEach((ov, id) => {
      if (!newIds.has(id)) {
        ov.setMap(null);
        overlaysRef.current.delete(id);
        selStateRef.current.delete(id);
      }
    });

    const positions = getSpiderfiedPositions(shops);

    shops.forEach((shop) => {
      if (!shop.lat || !shop.lng) return;
      const isSelected = shop.id === selectedShopId;
      const existed = overlaysRef.current.has(shop.id);
      const wasSelected = selStateRef.current.get(shop.id) ?? false;

      if (!existed || isSelected !== wasSelected) {
        if (existed) {
          overlaysRef.current.get(shop.id)!.setMap(null);
          overlaysRef.current.delete(shop.id);
        }
        const cat = shop.categories?.[0] ?? "의류";
        const content = document.createElement("div");
        content.innerHTML = isSelected
          ? makeSelectedHtml(cat, shop.name)
          : makePinHtml(cat);
        content.addEventListener("click", (e) => {
          e.stopPropagation();
          onShopSelectRef.current(shop);
        });

        const pos = positions.get(shop.id) ?? { lat: shop.lat, lng: shop.lng };
        const overlay = new kakao.maps.CustomOverlay({
          position: new kakao.maps.LatLng(pos.lat, pos.lng),
          content,
          yAnchor: 1.0,
        });
        overlay.setMap(mapRef.current);
        overlaysRef.current.set(shop.id, overlay);
        selStateRef.current.set(shop.id, isSelected);
      }
    });
  }, [mapReady, shops, selectedShopId]);

  /* ── Error state: SDK failed to load ── */
  if (sdkError) {
    const currentDomain = REPLIT_DOMAIN || (typeof window !== "undefined" ? window.location.hostname : "");
    const isDomainError = sdkError === "SDK_LOAD_FAILED";
    return (
      <div style={{
        position: "absolute", top: 0, left: 0, width: "100%", height: "100%",
        background: "#F0F4F0",
        display: "flex", flexDirection: "column",
        alignItems: "center", justifyContent: "center",
        fontFamily: "sans-serif",
        padding: "32px",
        boxSizing: "border-box",
      }}>
        <div style={{
          background: "#fff",
          borderRadius: "16px",
          padding: "32px 28px",
          maxWidth: "460px",
          width: "100%",
          boxShadow: "0 4px 24px rgba(0,0,0,0.08)",
          textAlign: "center",
        }}>
          <div style={{ fontSize: "36px", marginBottom: "12px" }}>🗺️</div>
          <div style={{ fontSize: "16px", fontWeight: "700", color: "#1A1A1A", marginBottom: "8px" }}>
            카카오 지도를 불러올 수 없어요
          </div>
          {isDomainError ? (
            <>
              <div style={{ fontSize: "13px", color: "#666", lineHeight: "1.7", marginBottom: "20px" }}>
                현재 도메인이 카카오 앱에 등록되지 않아 지도 SDK 로드가 차단됐습니다.
              </div>
              <div style={{
                background: "#F5F6F8",
                borderRadius: "10px",
                padding: "12px 16px",
                marginBottom: "20px",
                textAlign: "left",
              }}>
                <div style={{ fontSize: "11px", color: "#888", fontWeight: "600", marginBottom: "6px" }}>
                  카카오 개발자 콘솔에 아래 도메인을 추가해주세요
                </div>
                <div style={{
                  fontSize: "12px", color: "#2DB25E", fontWeight: "700",
                  wordBreak: "break-all", fontFamily: "monospace",
                }}>
                  https://{currentDomain}
                </div>
              </div>
              <div style={{ fontSize: "12px", color: "#888", lineHeight: "1.6" }}>
                developers.kakao.com → 내 애플리케이션 → 앱 설정 → 플랫폼 → Web<br/>
                사이트 도메인에 위 주소 추가 후 저장
              </div>
            </>
          ) : (
            <div style={{ fontSize: "13px", color: "#666" }}>
              네트워크 상태를 확인하고 새로고침해 주세요.
            </div>
          )}
        </div>
      </div>
    );
  }

  return (
    <div
      ref={containerRef}
      style={{ position: "absolute", top: 0, left: 0, width: "100%", height: "100%" }}
    />
  );
});

export default LeafletMap;
