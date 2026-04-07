import React, { useEffect, useRef, useState } from "react";
import {
  ActivityIndicator,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { ms, hs, vs } from "@/lib/scale";
import { router } from "expo-router";
import { Feather } from "@expo/vector-icons";
import { PngIcon } from "@/components/PngIcon";
import { AppHeader } from "@/components/AppHeader";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useResponsive } from "@/lib/responsive";

const PRIMARY = "#2DB25E";

export default function AddressSearchScreen() {
  const insets = useSafeAreaInsets();
  const { isDesktop } = useResponsive();
  const iframeRef = useRef<HTMLIFrameElement>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (Platform.OS !== "web") return;

    const handler = (e: MessageEvent) => {
      if (e.data?.type === "DAUM_POSTCODE_RESULT" && e.data.address) {
        router.push({
          pathname: "/my/address-register",
          params: {
            address: e.data.address,
            lat: e.data.lat != null ? String(e.data.lat) : "",
            lng: e.data.lng != null ? String(e.data.lng) : "",
          },
        });
      }
    };
    window.addEventListener("message", handler);
    return () => window.removeEventListener("message", handler);
  }, []);

  if (Platform.OS !== "web") {
    return (
      <View style={[styles.root, { paddingTop: insets.top }]}>
        <AppHeader title="주소 검색" onBack={() => router.back()} />
        <View style={styles.center}>
          <PngIcon name="map-pin" size={36} color="#DDD" />
          <Text style={styles.errorTxt}>앱에서는 주소 검색을 지원하지 않습니다.</Text>
        </View>
      </View>
    );
  }

  const basePath =
    typeof window !== "undefined"
      ? window.location.pathname.split("/").slice(0, 2).join("/")
      : "/customer-app";
  const iframeSrc = `${basePath}/daum-postcode.html`;

  return (
    <View style={[styles.root, { paddingTop: insets.top }]}>
      <AppHeader title="주소 검색" onBack={() => router.back()} />

      <View style={[styles.body, isDesktop && styles.deskBody]}>
        <View style={isDesktop ? styles.deskInner : { flex: 1 }}>
          {loading && (
            <View style={styles.loadingOverlay}>
              <ActivityIndicator color={PRIMARY} />
              <Text style={styles.loadingTxt}>주소 검색을 불러오는 중...</Text>
            </View>
          )}
          {/* @ts-ignore – web-only iframe */}
          <iframe
            ref={iframeRef}
            src={iframeSrc}
            style={{
              flex: 1,
              width: "100%",
              height: "100%",
              border: "none",
              display: loading ? "none" : "block",
            }}
            onLoad={() => setLoading(false)}
          />
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: "#fff" },
  body: { flex: 1, position: "relative" },
  deskBody: { backgroundColor: "#F0F2F5", alignItems: "center" },
  deskInner: { width: "100%", maxWidth: 720, flex: 1, backgroundColor: "#fff" },
  loadingOverlay: {
    position: "absolute",
    top: 0, left: 0, right: 0, bottom: 0,
    alignItems: "center",
    justifyContent: "center",
    gap: vs(12),
    backgroundColor: "#fff",
    zIndex: 10,
  },
  loadingTxt: { fontSize: ms(14), color: "#AAA" },
  center: { flex: 1, alignItems: "center", justifyContent: "center", gap: vs(12) },
  errorTxt: { fontSize: ms(14), color: "#AAA", textAlign: "center" },
});
