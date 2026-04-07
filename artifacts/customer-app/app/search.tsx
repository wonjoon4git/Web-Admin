import React, { useState, useCallback } from "react";
import {
  View,
  Text,
  TextInput,
  ScrollView,
  StyleSheet,
  Pressable,
  ActivityIndicator,
  DimensionValue,
} from "react-native";
import { ms, hs, vs } from "@/lib/scale";
import { router } from "expo-router";
import { Feather } from "@expo/vector-icons";
import { PngIcon } from "@/components/PngIcon";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { apiFetch } from "@/lib/api";
import Colors from "@/constants/colors";
import { useResponsive, CONTENT_MAX_WIDTH } from "@/lib/responsive";

const C = Colors.light;

interface SearchResult {
  id: number;
  name: string;
  description: string;
  rating: number;
  reviewCount: number;
  address: string;
}

export default function SearchScreen() {
  const insets = useSafeAreaInsets();
  const { isDesktop } = useResponsive();
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<SearchResult[]>([]);
  const [loading, setLoading] = useState(false);
  const [searched, setSearched] = useState(false);

  const handleSearch = useCallback(async () => {
    if (!query.trim()) return;
    setLoading(true);
    setSearched(true);
    try {
      const data = await apiFetch<{ shops: SearchResult[] }>(`/shops?search=${encodeURIComponent(query.trim())}`);
      setResults(data.shops || []);
    } catch {
      setResults([]);
    } finally {
      setLoading(false);
    }
  }, [query]);

  const centeredStyle = isDesktop
    ? { flex: 1, alignSelf: "center" as const, width: "100%", maxWidth: CONTENT_MAX_WIDTH }
    : { flex: 1 };

  return (
    <View style={[styles.container, { paddingTop: isDesktop ? 0 : insets.top }]}>
      <View style={centeredStyle}>
      <View style={styles.header}>
        <Pressable onPress={() => router.back()} style={styles.backBtn}>
          <PngIcon name="arrow-left" size={22} color={C.text} />
        </Pressable>
        <View style={styles.searchBar}>
          <PngIcon name="search-gray" size={18} color={C.textTertiary} />
          <TextInput
            style={styles.searchInput}
            placeholder="수선집, 서비스 검색"
            placeholderTextColor={C.textTertiary}
            value={query}
            onChangeText={setQuery}
            onSubmitEditing={handleSearch}
            returnKeyType="search"
            autoFocus
          />
          {query.length > 0 && (
            <Pressable onPress={() => { setQuery(""); setResults([]); setSearched(false); }}>
              <Feather name="x-circle" size={18} color={C.textTertiary} />
            </Pressable>
          )}
        </View>
      </View>

      <ScrollView
        contentContainerStyle={isDesktop ? styles.deskGrid : styles.content}
        showsVerticalScrollIndicator={false}
      >
        {loading ? (
          <ActivityIndicator color={C.primary} style={{ marginTop: 40 }} />
        ) : searched && results.length === 0 ? (
          <View style={styles.emptyContainer}>
            <PngIcon name="search-gray" size={48} color={C.textTertiary} />
            <Text style={styles.emptyText}>검색 결과가 없습니다</Text>
          </View>
        ) : (
          results.map((shop) => (
            <View key={shop.id} style={isDesktop ? styles.deskCardWrapper : undefined}>
              <Pressable
                style={styles.card}
                onPress={() => router.push(`/shop/${shop.id}`)}
              >
                <Text style={styles.shopName}>{shop.name}</Text>
                <Text style={styles.shopDesc} numberOfLines={2}>{shop.description}</Text>
                <View style={styles.metaRow}>
                  <PngIcon name="star" size={12} color="#2DB25E" />
                  <Text style={styles.metaText}>{shop.rating?.toFixed(1) || "0.0"} ({shop.reviewCount || 0})</Text>
                  <Text style={styles.metaDot}>·</Text>
                  <PngIcon name="map-pin" size={12} color={C.textTertiary} />
                  <Text style={styles.metaText}>{shop.address || "주소 미등록"}</Text>
                </View>
              </Pressable>
            </View>
          ))
        )}
      </ScrollView>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: C.background },
  header: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: hs(16),
    height: vs(52),
    backgroundColor: C.surface,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: C.border,
    gap: hs(10),
  },
  backBtn: { padding: hs(4) },
  searchBar: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: C.background,
    borderRadius: hs(10),
    paddingHorizontal: hs(12),
    height: vs(40),
    gap: hs(8),
  },
  searchInput: { flex: 1, fontSize: ms(15), color: C.text },
  content: { padding: hs(20) },
  card: {
    backgroundColor: C.surface,
    borderRadius: hs(12),
    padding: hs(16),
    marginBottom: vs(12),
    borderWidth: 1,
    borderColor: C.border,
  },
  shopName: { fontSize: ms(16), fontWeight: "600", color: C.text, marginBottom: vs(6) },
  shopDesc: { fontSize: ms(14), color: C.textSecondary, marginBottom: vs(8), lineHeight: ms(20) },
  metaRow: { flexDirection: "row", alignItems: "center", gap: hs(4) },
  metaText: { fontSize: ms(12), color: C.textTertiary },
  metaDot: { fontSize: ms(12), color: C.textTertiary, marginHorizontal: hs(2) },
  emptyContainer: { alignItems: "center", justifyContent: "center", padding: hs(60), gap: vs(12) },
  emptyText: { fontSize: ms(15), color: C.textSecondary },
  deskGrid: {
    flexDirection: "row" as const,
    flexWrap: "wrap" as const,
    padding: 24,
    alignItems: "flex-start" as const,
  },
  deskCardWrapper: { width: "50%" as DimensionValue, padding: 8 },
});
