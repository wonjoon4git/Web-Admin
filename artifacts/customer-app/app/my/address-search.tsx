import React, { useEffect, useRef, useState } from "react";
import {
  ActivityIndicator,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { router } from "expo-router";
import { Feather } from "@expo/vector-icons";
import { useSafeAreaInsets } from "react-native-safe-area-context";

const PRIMARY = "#2DB25E";

declare global {
  interface Window {
    daum?: {
      Postcode: new (cfg: {
        oncomplete: (d: { address: string; jibunAddress: string; zonecode: string }) => void;
        width?: string | number;
        height?: string | number;
      }) => { open(): void; embed(el: HTMLElement): void };
    };
  }
}

function loadDaumScript(): Promise<void> {
  return new Promise((resolve, reject) => {
    if (window.daum?.Postcode) { resolve(); return; }
    const prev = document.getElementById("daum-pc-script");
    if (prev) { prev.addEventListener("load", () => resolve()); return; }
    const s = document.createElement("script");
    s.id = "daum-pc-script";
    s.src = "//t1.daumcdn.net/mapjsapi/bundle/postcode/prod/postcode.v2.js";
    s.onload = () => resolve();
    s.onerror = () => reject();
    document.head.appendChild(s);
  });
}

export default function AddressSearchScreen() {
  const insets = useSafeAreaInsets();
  const containerRef = useRef<View>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);

  const handleComplete = (data: { address: string }) => {
    router.push({
      pathname: "/my/address-register",
      params: { address: data.address },
    });
  };

  useEffect(() => {
    if (Platform.OS !== "web") { setLoading(false); return; }

    loadDaumScript()
      .then(() => {
        setLoading(false);
        const el = (containerRef.current as any)?._nativeTag ?? (containerRef.current as any);
        const domNode = el instanceof HTMLElement ? el : document.getElementById("daum-embed-container");
        if (domNode && window.daum?.Postcode) {
          new window.daum.Postcode({
            oncomplete: handleComplete,
            width: "100%",
            height: "100%",
          }).embed(domNode);
        }
      })
      .catch(() => { setLoading(false); setError(true); });
  }, []);

  return (
    <View style={[styles.root, { paddingTop: insets.top }]}>
      <View style={styles.header}>
        <Pressable onPress={() => router.back()} hitSlop={8}>
          <Feather name="chevron-left" size={22} color="#1A1A1A" />
        </Pressable>
        <Text style={styles.headerTitle}>주소 검색</Text>
        <View style={{ width: 22 }} />
      </View>

      <View style={styles.body}>
        {loading && (
          <View style={styles.center}>
            <ActivityIndicator color={PRIMARY} />
            <Text style={styles.loadingTxt}>주소 검색을 불러오는 중...</Text>
          </View>
        )}

        {error && (
          <View style={styles.center}>
            <Feather name="alert-circle" size={36} color="#DDD" />
            <Text style={styles.errorTxt}>주소 검색을 불러올 수 없습니다.</Text>
          </View>
        )}

        {!loading && !error && Platform.OS === "web" && (
          <View
            ref={containerRef}
            style={styles.embedContainer}
            nativeID="daum-embed-container"
          />
        )}

        {Platform.OS !== "web" && !loading && (
          <View style={styles.center}>
            <Feather name="map-pin" size={36} color="#DDD" />
            <Text style={styles.errorTxt}>앱에서는 주소 검색을 지원하지 않습니다.</Text>
          </View>
        )}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: "#fff" },
  header: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 16,
    paddingVertical: 14,
    borderBottomWidth: 1,
    borderBottomColor: "#F0F1F3",
  },
  headerTitle: { flex: 1, textAlign: "center", fontSize: 16, fontWeight: "700", color: "#1A1A1A" },
  body: { flex: 1 },
  embedContainer: { flex: 1 },
  center: { flex: 1, alignItems: "center", justifyContent: "center", gap: 12 },
  loadingTxt: { fontSize: 14, color: "#AAA" },
  errorTxt: { fontSize: 14, color: "#AAA", textAlign: "center" },
});
