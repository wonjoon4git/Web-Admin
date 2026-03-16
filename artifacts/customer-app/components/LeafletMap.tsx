import React, { forwardRef, useImperativeHandle } from "react";
import { View, Text } from "react-native";

export interface MapShop {
  id: number;
  name: string;
  lat: number | null;
  lng: number | null;
  categories: string[];
}

export interface LeafletMapHandle {
  flyToCurrentLocation: () => void;
  getBoundsCenter: () => { lat: number; lng: number } | null;
  getZoom: () => number | null;
}

interface Props {
  shops: MapShop[];
  selectedShopId: number | null;
  onShopSelect: (shop: MapShop) => void;
  onMapMove?: (lat: number, lng: number, zoom: number) => void;
}

const LeafletMap = forwardRef<LeafletMapHandle, Props>(function LeafletMap(
  _props,
  ref,
) {
  useImperativeHandle(ref, () => ({
    flyToCurrentLocation: () => {},
    getBoundsCenter: () => null,
    getZoom: () => null,
  }));

  return (
    <View style={{ flex: 1, alignItems: "center", justifyContent: "center" }}>
      <Text style={{ color: "#AAA" }}>지도는 웹에서 지원됩니다</Text>
    </View>
  );
});

export default LeafletMap;
