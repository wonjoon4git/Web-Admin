import React, { useState } from "react";
import {
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { router } from "expo-router";
import { Feather } from "@expo/vector-icons";
import { useSafeAreaInsets } from "react-native-safe-area-context";

const PRIMARY = "#2DB25E";

interface AddressResult {
  roadAddr: string;
  jibunAddr: string;
}

function mockSearch(query: string): AddressResult[] {
  if (!query.trim()) return [];
  return [
    { roadAddr: `서울 성동구 ${query} 221-5`, jibunAddr: `서울 성동구 ${query} 221-5` },
    { roadAddr: `서울 성동구 ${query} 221-8`, jibunAddr: `서울 성동구 ${query} 221-8` },
    { roadAddr: `서울 마포구 ${query} 14`, jibunAddr: `서울 마포구 ${query} 14` },
  ];
}

export default function AddressSearchScreen() {
  const insets = useSafeAreaInsets();
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<AddressResult[]>([]);

  const handleSearch = (text: string) => {
    setQuery(text);
    if (text.trim().length >= 2) {
      setResults(mockSearch(text.trim()));
    } else {
      setResults([]);
    }
  };

  const selectAddress = (addr: AddressResult) => {
    router.push({
      pathname: "/my/address-register",
      params: { address: addr.roadAddr },
    });
  };

  return (
    <View style={[styles.root, { paddingTop: insets.top }]}>
      <View style={styles.header}>
        <Pressable onPress={() => router.back()} hitSlop={8}>
          <Feather name="chevron-left" size={22} color="#1A1A1A" />
        </Pressable>
        <Text style={styles.headerTitle}>주소 검색</Text>
        <View style={{ width: 22 }} />
      </View>

      <View style={styles.content}>
        <Text style={styles.pageTitle}>찾고 싶은 주소를 검색해주세요</Text>

        <View style={styles.searchRow}>
          <Feather name="search" size={16} color="#AAA" />
          <TextInput
            style={styles.searchInput}
            value={query}
            onChangeText={handleSearch}
            placeholder="지번, 도로명, 건물명으로 검색"
            placeholderTextColor="#AAA"
            autoFocus
            returnKeyType="search"
          />
          {query.length > 0 && (
            <Pressable onPress={() => { setQuery(""); setResults([]); }} hitSlop={8}>
              <Feather name="x" size={16} color="#AAA" />
            </Pressable>
          )}
        </View>

        <Pressable style={styles.gpsBtn}>
          <Feather name="crosshair" size={16} color="#1A1A1A" />
          <Text style={styles.gpsBtnTxt}>현재 위치로 찾기</Text>
        </Pressable>

        <ScrollView showsVerticalScrollIndicator={false}>
          {results.map((r, idx) => (
            <Pressable
              key={idx}
              style={[styles.resultRow, idx < results.length - 1 && styles.resultDivider]}
              onPress={() => selectAddress(r)}
            >
              <Text style={styles.resultMain}>{r.roadAddr}</Text>
              <Text style={styles.resultSub}>{r.jibunAddr}</Text>
            </Pressable>
          ))}
        </ScrollView>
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

  content: { flex: 1, padding: 20 },
  pageTitle: { fontSize: 17, fontWeight: "700", color: "#1A1A1A", marginBottom: 20 },

  searchRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    backgroundColor: "#F5F6F8",
    borderRadius: 10,
    paddingHorizontal: 14,
    paddingVertical: 12,
    marginBottom: 10,
  },
  searchInput: {
    flex: 1,
    fontSize: 14,
    color: "#1A1A1A",
    outlineStyle: "none" as any,
  },

  gpsBtn: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    borderWidth: 1,
    borderColor: "#D0D2D6",
    borderRadius: 10,
    paddingVertical: 12,
    marginBottom: 20,
  },
  gpsBtnTxt: { fontSize: 14, color: "#1A1A1A" },

  resultRow: { paddingVertical: 16 },
  resultDivider: { borderBottomWidth: 1, borderBottomColor: "#F0F1F3" },
  resultMain: { fontSize: 15, fontWeight: "600", color: "#1A1A1A", marginBottom: 3 },
  resultSub: { fontSize: 13, color: "#888" },
});
