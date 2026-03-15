import React, { useEffect, useState, useCallback } from "react";
import {
  View,
  Text,
  ScrollView,
  StyleSheet,
  Pressable,
  RefreshControl,
  ActivityIndicator,
} from "react-native";
import { router } from "expo-router";
import { Feather } from "@expo/vector-icons";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { apiFetch } from "@/lib/api";
import { useAuth } from "@/contexts/AuthContext";
import Colors from "@/constants/colors";

const C = Colors.light;

interface FavoriteShop {
  id: number;
  shopId: number;
  shop: { id: number; name: string; description: string; rating: number; reviewCount: number; address: string };
}

export default function FavoritesScreen() {
  const insets = useSafeAreaInsets();
  const { token } = useAuth();
  const [favorites, setFavorites] = useState<FavoriteShop[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const fetchFavorites = useCallback(async () => {
    if (!token) {
      setFavorites([]);
      setLoading(false);
      return;
    }
    try {
      const data = await apiFetch<{ favorites: FavoriteShop[] }>("/favorites");
      setFavorites(data.favorites || []);
    } catch {
      setFavorites([]);
    } finally {
      setLoading(false);
    }
  }, [token]);

  useEffect(() => {
    fetchFavorites();
  }, [fetchFavorites]);

  const onRefresh = useCallback(async () => {
    setRefreshing(true);
    await fetchFavorites();
    setRefreshing(false);
  }, [fetchFavorites]);

  if (!token) {
    return (
      <View style={[styles.container, { paddingTop: insets.top }]}>
        <View style={styles.header}>
          <Text style={styles.headerTitle}>찜 목록</Text>
        </View>
        <View style={styles.emptyContainer}>
          <Feather name="heart" size={48} color={C.textTertiary} />
          <Text style={styles.emptyTitle}>로그인이 필요합니다</Text>
          <Pressable style={styles.loginBtn} onPress={() => router.push("/login")}>
            <Text style={styles.loginBtnText}>로그인</Text>
          </Pressable>
        </View>
      </View>
    );
  }

  return (
    <View style={[styles.container, { paddingTop: insets.top }]}>
      <View style={styles.header}>
        <Text style={styles.headerTitle}>찜 목록</Text>
      </View>
      <ScrollView
        showsVerticalScrollIndicator={false}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={C.primary} />}
        contentContainerStyle={styles.listContent}
      >
        {loading ? (
          <ActivityIndicator color={C.primary} style={{ marginTop: 40 }} />
        ) : favorites.length === 0 ? (
          <View style={styles.emptyContainer}>
            <Feather name="heart" size={48} color={C.textTertiary} />
            <Text style={styles.emptyTitle}>찜한 수선집이 없습니다</Text>
            <Text style={styles.emptySub}>마음에 드는 수선집을 찜해보세요</Text>
          </View>
        ) : (
          favorites.map((fav) => (
            <Pressable
              key={fav.id}
              style={styles.card}
              onPress={() => router.push(`/shop/${fav.shopId}`)}
            >
              <View style={styles.cardHeader}>
                <Text style={styles.shopName}>{fav.shop?.name}</Text>
                <Feather name="heart" size={18} color={C.danger} />
              </View>
              {fav.shop?.description ? (
                <Text style={styles.shopDesc} numberOfLines={2}>{fav.shop.description}</Text>
              ) : null}
              <View style={styles.metaRow}>
                <Feather name="star" size={12} color="#F59E0B" />
                <Text style={styles.metaText}>
                  {fav.shop?.rating?.toFixed(1) || "0.0"} ({fav.shop?.reviewCount || 0})
                </Text>
                <Text style={styles.metaDot}>·</Text>
                <Feather name="map-pin" size={12} color={C.textTertiary} />
                <Text style={styles.metaText} numberOfLines={1}>
                  {fav.shop?.address || "주소 미등록"}
                </Text>
              </View>
            </Pressable>
          ))
        )}
        <View style={{ height: 40 }} />
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: C.background },
  header: {
    paddingHorizontal: 20,
    paddingVertical: 14,
    backgroundColor: C.surface,
    borderBottomWidth: 1,
    borderBottomColor: C.border,
  },
  headerTitle: { fontSize: 18, fontWeight: "700", color: C.text },
  listContent: { padding: 20 },
  card: {
    backgroundColor: C.surface,
    borderRadius: 12,
    padding: 16,
    marginBottom: 12,
    borderWidth: 1,
    borderColor: C.border,
  },
  cardHeader: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", marginBottom: 8 },
  shopName: { fontSize: 16, fontWeight: "600", color: C.text, flex: 1 },
  shopDesc: { fontSize: 14, color: C.textSecondary, marginBottom: 8, lineHeight: 20 },
  metaRow: { flexDirection: "row", alignItems: "center", gap: 4 },
  metaText: { fontSize: 12, color: C.textTertiary },
  metaDot: { fontSize: 12, color: C.textTertiary, marginHorizontal: 2 },
  emptyContainer: { flex: 1, alignItems: "center", justifyContent: "center", padding: 40, gap: 12, minHeight: 400 },
  emptyTitle: { fontSize: 16, fontWeight: "600", color: C.textSecondary },
  emptySub: { fontSize: 14, color: C.textTertiary },
  loginBtn: {
    backgroundColor: C.primary,
    paddingHorizontal: 32,
    paddingVertical: 12,
    borderRadius: 8,
    marginTop: 8,
  },
  loginBtnText: { color: "#fff", fontWeight: "600", fontSize: 15 },
});
