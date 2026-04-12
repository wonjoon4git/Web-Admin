import React, {
  forwardRef,
  useImperativeHandle,
  useRef,
  useState,
  useEffect,
} from "react";
import { View } from "react-native";
import WebView, { WebViewMessageEvent } from "react-native-webview";
import { PIN_B64 } from "../assets/pin-b64";
import { PIN_ICON_B64 } from "../assets/pin-icon-b64";

export interface MapShop {
  id: number;
  name: string;
  lat: number | null;
  lng: number | null;
  categories: string[];
}

export interface MapBounds {
  sw: { lat: number; lng: number };
  ne: { lat: number; lng: number };
}

export interface LeafletMapHandle {
  flyToCurrentLocation: () => void;
  flyToCoords: (lat: number, lng: number) => void;
  getBoundsCenter: () => { lat: number; lng: number } | null;
  getZoom: () => number | null;
  getBounds: () => MapBounds | null;
}

interface Props {
  shops: MapShop[];
  selectedShopId: number | null;
  onShopSelect: (shop: MapShop) => void;
  onMapMove?: (lat: number, lng: number, zoom: number) => void;
}

const KAKAO_KEY = process.env.EXPO_PUBLIC_KAKAO_MAP_JS_KEY ?? "";
const _EXPO_DOMAIN = process.env.EXPO_PUBLIC_DOMAIN;
const BASE_URL: string | undefined = _EXPO_DOMAIN ? `https://${_EXPO_DOMAIN}` : undefined;

const CAT_COLOR_JSON = JSON.stringify({
  의류: "#1FA86A",
  가방: "#4D87D9",
  신발: "#D5A42E",
  안경: "#8563C3",
  시계: "#D77C48",
  주얼리: "#C569BB",
  리폼: "#45A0BF",
});

const MAP_HTML = `<!DOCTYPE html>
<html>
<head>
<meta charset="utf-8"/>
<meta name="viewport" content="width=device-width,initial-scale=1,maximum-scale=1,user-scalable=no"/>
<style>
*{margin:0;padding:0;box-sizing:border-box}
html,body{width:100%;height:100%;overflow:hidden}
#map{width:100%;height:100%}
</style>
</head>
<body>
<div id="map"></div>
<script>
var PIN_B64=${JSON.stringify(PIN_B64)};
var PIN_ICON_B64=${JSON.stringify(PIN_ICON_B64)};
var CAT_COLOR=${CAT_COLOR_JSON};
var map,overlays={};

function post(data){
  try{window.ReactNativeWebView&&window.ReactNativeWebView.postMessage(JSON.stringify(data));}catch(e){}
}

function esc(s){return String(s).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;');}

function makePin(cat){
  var src=PIN_ICON_B64[cat]||PIN_ICON_B64['\uC758\uB958'];
  return '<img src="'+src+'" width="36" height="46" style="display:block;filter:drop-shadow(0 2px 4px rgba(0,0,0,0.25));cursor:pointer"/>';
}

function makeSelected(cat,name){
  var bSrc=PIN_B64[cat]||PIN_B64['\uC758\uB958'];
  var pSrc=PIN_ICON_B64[cat]||PIN_ICON_B64['\uC758\uB958'];
  var tc=CAT_COLOR[cat]||'#333';
  return '<div style="position:relative;width:140px;height:108px;cursor:pointer">'+
    '<div style="position:absolute;top:0;left:0;width:140px;height:58px">'+
      '<img src="'+bSrc+'" width="140" height="58" style="display:block;filter:drop-shadow(0 3px 8px rgba(0,0,0,0.3))"/>'+
      '<div style="position:absolute;top:0;left:0;right:0;height:42px;display:flex;align-items:center;justify-content:center;padding:0 10px;">'+
        '<span style="font-size:13px;font-weight:700;color:'+tc+';white-space:nowrap;overflow:hidden;text-overflow:ellipsis;max-width:120px;line-height:1.2">'+esc(name)+'</span>'+
      '</div>'+
    '</div>'+
    '<img src="'+pSrc+'" width="36" height="46" style="position:absolute;bottom:0;left:52px;display:block;filter:drop-shadow(0 2px 6px rgba(0,0,0,0.35))"/>'+
  '</div>';
}

function updateShops(shops,selectedId){
  if(!map)return;
  var ids=shops.map(function(s){return s.id;});
  Object.keys(overlays).forEach(function(id){
    if(ids.indexOf(parseInt(id))===-1){overlays[id].setMap(null);delete overlays[id];}
  });
  shops.forEach(function(shop){
    if(!shop.lat||!shop.lng)return;
    var isSel=shop.id===selectedId;
    var existed=!!overlays[shop.id];
    var wasSel=existed&&overlays[shop.id].__sel;
    if(!existed||isSel!==wasSel){
      if(existed){overlays[shop.id].setMap(null);}
      var cat=(shop.categories&&shop.categories[0])||'\uC758\uB958';
      var div=document.createElement('div');
      div.innerHTML=isSel?makeSelected(cat,shop.name):makePin(cat);
      (function(s){
        div.addEventListener('click',function(e){
          e.stopPropagation();
          post({type:'shopSelect',shopId:s.id});
        });
      })(shop);
      var ov=new kakao.maps.CustomOverlay({
        position:new kakao.maps.LatLng(shop.lat,shop.lng),
        content:div,
        yAnchor:1.0
      });
      ov.__sel=isSel;
      ov.setMap(map);
      overlays[shop.id]=ov;
    }
  });
}

function flyToCurrentLocation(){
  if(!navigator.geolocation||!map)return;
  navigator.geolocation.getCurrentPosition(function(p){
    var ll=new kakao.maps.LatLng(p.coords.latitude,p.coords.longitude);
    map.panTo(ll);
    post({type:'centerChange',lat:p.coords.latitude,lng:p.coords.longitude,zoom:map.getLevel()});
  },function(){});
}

function handleNativeMsg(data){
  try{
    var m=JSON.parse(data);
    if(m.type==='updateShops')updateShops(m.shops,m.selectedId);
    else if(m.type==='flyToCurrentLocation')flyToCurrentLocation();
  }catch(e){}
}
document.addEventListener('message',function(e){handleNativeMsg(e.data);});
window.addEventListener('message',function(e){handleNativeMsg(e.data);});
</script>
<script src="https://dapi.kakao.com/v2/maps/sdk.js?appkey=${KAKAO_KEY}&autoload=false"
  onerror="post({type:'sdkError',msg:'Kakao SDK load failed'})"
  onload="kakao.maps.load(function(){
  map=new kakao.maps.Map(document.getElementById('map'),{
    center:new kakao.maps.LatLng(37.5445,127.0558),
    level:3
  });
  function postBounds(){
    var c=map.getCenter();var b=map.getBounds();
    var sw=b.getSouthWest();var ne=b.getNorthEast();
    post({type:'centerChange',lat:c.getLat(),lng:c.getLng(),zoom:map.getLevel(),
      sw:{lat:sw.getLat(),lng:sw.getLng()},ne:{lat:ne.getLat(),lng:ne.getLng()}});
  }
  kakao.maps.event.addListener(map,'dragend',postBounds);
  kakao.maps.event.addListener(map,'zoom_changed',postBounds);
  var initC=map.getCenter();var initB=map.getBounds();
  var initSw=initB.getSouthWest();var initNe=initB.getNorthEast();
  post({type:'mapReady',lat:initC.getLat(),lng:initC.getLng(),zoom:map.getLevel(),
    sw:{lat:initSw.getLat(),lng:initSw.getLng()},ne:{lat:initNe.getLat(),lng:initNe.getLng()}});
})"></script>
</body>
</html>`;

const LeafletMap = forwardRef<LeafletMapHandle, Props>(function LeafletMap(
  { shops, selectedShopId, onShopSelect, onMapMove },
  ref,
) {
  const webViewRef = useRef<WebView>(null);
  const [mapReady, setMapReady] = useState(false);
  const centerRef = useRef<{ lat: number; lng: number } | null>(null);
  const zoomRef = useRef<number | null>(null);
  const boundsRef = useRef<MapBounds | null>(null);
  const onShopSelectRef = useRef(onShopSelect);
  const onMapMoveRef = useRef(onMapMove);
  const shopsRef = useRef(shops);

  useEffect(() => { onShopSelectRef.current = onShopSelect; }, [onShopSelect]);
  useEffect(() => { onMapMoveRef.current = onMapMove; }, [onMapMove]);
  useEffect(() => { shopsRef.current = shops; }, [shops]);

  useImperativeHandle(ref, () => ({
    flyToCurrentLocation: () => {
      webViewRef.current?.injectJavaScript("flyToCurrentLocation(); true;");
    },
    flyToCoords: (lat: number, lng: number) => {
      const js = `(function(){if(!map)return;var ll=new kakao.maps.LatLng(${lat},${lng});map.panTo(ll);})(); true;`;
      webViewRef.current?.injectJavaScript(js);
    },
    getBoundsCenter: () => centerRef.current,
    getZoom: () => zoomRef.current,
    getBounds: () => boundsRef.current,
  }));

  useEffect(() => {
    if (!mapReady) return;
    const js = `updateShops(${JSON.stringify(shops)}, ${JSON.stringify(selectedShopId)}); true;`;
    webViewRef.current?.injectJavaScript(js);
  }, [mapReady, shops, selectedShopId]);

  const handleMessage = (event: WebViewMessageEvent) => {
    try {
      const msg = JSON.parse(event.nativeEvent.data);
      if (msg.type === "mapReady") {
        setMapReady(true);
        if (msg.lat != null && msg.lng != null) {
          centerRef.current = { lat: msg.lat, lng: msg.lng };
        }
        if (msg.zoom != null) zoomRef.current = msg.zoom;
        if (msg.sw && msg.ne) boundsRef.current = { sw: msg.sw, ne: msg.ne };
      } else if (msg.type === "centerChange") {
        centerRef.current = { lat: msg.lat, lng: msg.lng };
        zoomRef.current = msg.zoom;
        if (msg.sw && msg.ne) boundsRef.current = { sw: msg.sw, ne: msg.ne };
        onMapMoveRef.current?.(msg.lat, msg.lng, msg.zoom);
      } else if (msg.type === "sdkError") {
        console.warn("[KakaoMap] SDK 로드 실패:", msg.msg);
      } else if (msg.type === "shopSelect") {
        const shop = shopsRef.current.find((s) => s.id === msg.shopId);
        if (shop) onShopSelectRef.current(shop);
      }
    } catch {}
  };

  return (
    <View style={{ flex: 1 }}>
      <WebView
        ref={webViewRef}
        source={BASE_URL ? { html: MAP_HTML, baseUrl: BASE_URL } : { html: MAP_HTML }}
        onMessage={handleMessage}
        geolocationEnabled
        javaScriptEnabled
        domStorageEnabled
        originWhitelist={["*"]}
        style={{ flex: 1 }}
        scrollEnabled={false}
        mixedContentMode="compatibility"
      />
    </View>
  );
});

export default LeafletMap;
