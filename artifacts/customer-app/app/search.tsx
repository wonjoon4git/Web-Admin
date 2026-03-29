import React, { useState, useCallback } from "react";
import {
  View,
  Text,
  TextInput,
  ScrollView,
  StyleSheet,
  Pressable,
  ActivityIndicator,
} from "react-native";
import { router } from "expo-router";
import { Feather } from "@expo/vector-icons";
import { PngIcon } from "@/components/PngIcon";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { apiFetch } from "@/lib/api";
import Colors from "@/constants/colors";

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

  return (
    <View style={[styles.container, { paddingTop: insets.top }]}>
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

      <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        {loading ? (
          <ActivityIndicator color={C.primary} style={{ marginTop: 40 }} />
        ) : searched && results.length === 0 ? (
          <View style={styles.emptyContainer}>
            <PngIcon name="search-gray" size={48} color={C.textTertiary} />
            <Text style={styles.emptyText}>검색 결과가 없습니다</Text>
          </View>
        ) : (
          results.map((shop) => (
            <Pressable
              key={shop.id}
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
          ))
        )}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: C.background },
  header: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 16,
    height: 52,
    backgroundColor: C.surface,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: C.border,
    gap: 10,
  },
  backBtn: { padding: 4 },
  searchBar: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: C.background,
    borderRadius: 10,
    paddingHorizontal: 12,
    height: 40,
    gap: 8,
  },
  searchInput: { flex: 1, fontSize: 15, color: C.text },
  content: { padding: 20 },
  card: {
    backgroundColor: C.surface,
    borderRadius: 12,
    padding: 16,
    marginBottom: 12,
    borderWidth: 1,
    borderColor: C.border,
  },
  shopName: { fontSize: 16, fontWeight: "600", color: C.text, marginBottom: 6 },
  shopDesc: { fontSize: 14, color: C.textSecondary, marginBottom: 8, lineHeight: 20 },
  metaRow: { flexDirection: "row", alignItems: "center", gap: 4 },
  metaText: { fontSize: 12, color: C.textTertiary },
  metaDot: { fontSize: 12, color: C.textTertiary, marginHorizontal: 2 },
  emptyContainer: { alignItems: "center", justifyContent: "center", padding: 60, gap: 12 },
  emptyText: { fontSize: 15, color: C.textSecondary },
});
