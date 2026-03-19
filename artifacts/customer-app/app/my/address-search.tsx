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
import { PngIcon } from "@/components/PngIcon";
import { useSafeAreaInsets } from "react-native-safe-area-context";

const PRIMARY = "#2DB25E";

export default function AddressSearchScreen() {
  const insets = useSafeAreaInsets();
  const iframeRef = useRef<HTMLIFrameElement>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (Platform.OS !== "web") return;

    const handler = (e: MessageEvent) => {
      if (e.data?.type === "DAUM_POSTCODE_RESULT" && e.data.address) {
        router.push({
          pathname: "/my/address-register",
          params: { address: e.data.address },
        });
      }
    };
    window.addEventListener("message", handler);
    return () => window.removeEventListener("message", handler);
  }, []);

  if (Platform.OS !== "web") {
    return (
      <View style={[styles.root, { paddingTop: insets.top }]}>
        <View style={styles.header}>
          <Pressable onPress={() => router.back()} hitSlop={8}>
            <PngIcon name="chevron-left" size={22} color="#1A1A1A" />
          </Pressable>
          <Text style={styles.headerTitle}>주소 검색</Text>
          <View style={{ width: 22 }} />
        </View>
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
      <View style={styles.header}>
        <Pressable onPress={() => router.back()} hitSlop={8}>
          <PngIcon name="chevron-left" size={22} color="#1A1A1A" />
        </Pressable>
        <Text style={styles.headerTitle}>주소 검색</Text>
        <View style={{ width: 22 }} />
      </View>

      <View style={styles.body}>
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
  body: { flex: 1, position: "relative" },
  loadingOverlay: {
    position: "absolute",
    top: 0, left: 0, right: 0, bottom: 0,
    alignItems: "center",
    justifyContent: "center",
    gap: 12,
    backgroundColor: "#fff",
    zIndex: 10,
  },
  loadingTxt: { fontSize: 14, color: "#AAA" },
  center: { flex: 1, alignItems: "center", justifyContent: "center", gap: 12 },
  errorTxt: { fontSize: 14, color: "#AAA", textAlign: "center" },
});
