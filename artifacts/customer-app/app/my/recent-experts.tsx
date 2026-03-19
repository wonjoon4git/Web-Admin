import React, { useCallback, useEffect, useState } from "react";
import {
  Image,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { router } from "expo-router";
import { Feather } from "@expo/vector-icons";
import { PngIcon } from "@/components/PngIcon";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import AsyncStorage from "@react-native-async-storage/async-storage";

const PRIMARY = "#2DB25E";
const STORAGE_KEY = "recently_viewed_experts";

interface RecentExpert {
  id: number;
  name: string;
  shopName: string | null;
  profileImageUrl: string | null;
  rating: number;
  reviewCount: number;
  careerYears: number | null;
  serviceTags: string[];
  viewedAt: string;
}

export default function RecentExpertsScreen() {
  const insets = useSafeAreaInsets();
  const [experts, setExperts] = useState<RecentExpert[]>([]);

  const load = useCallback(async () => {
    try {
      const stored = await AsyncStorage.getItem(STORAGE_KEY);
      if (stored) {
        const parsed: RecentExpert[] = JSON.parse(stored);
        parsed.sort((a, b) => new Date(b.viewedAt).getTime() - new Date(a.viewedAt).getTime());
        setExperts(parsed.slice(0, 20));
      }
    } catch {}
  }, []);

  useEffect(() => { load(); }, [load]);

  return (
    <View style={[styles.root, { paddingTop: insets.top }]}>
      <View style={styles.header}>
        <Pressable onPress={() => router.back()} hitSlop={8}>
          <PngIcon name="chevron-left" size={22} color="#1A1A1A" />
        </Pressable>
        <Text style={styles.headerTitle}>최근 본 전문가</Text>
        <View style={{ width: 22 }} />
      </View>

      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.content}>
        {experts.length === 0 ? (
          <View style={styles.empty}>
            <Feather name="clock" size={44} color="#DDD" />
            <Text style={styles.emptyTxt}>최근 본 전문가가 없습니다</Text>
          </View>
        ) : (
          experts.map((expert) => (
            <Pressable
              key={expert.id}
              style={styles.card}
              onPress={() => router.push(`/expert/${expert.id}`)}
            >
              {/* Shop badge row */}
              <View style={styles.shopRow}>
                <View style={styles.shopBadge}>
                  <Feather name="home" size={11} color={PRIMARY} />
                  <Text style={styles.shopBadgeTxt}>{expert.shopName ?? "수선집"}</Text>
                </View>
              </View>

              {/* Expert info row */}
              <View style={styles.expertRow}>
                <View style={styles.photoWrap}>
                  {expert.profileImageUrl ? (
                    <Image source={{ uri: expert.profileImageUrl }} style={styles.photo} />
                  ) : (
                    <View style={[styles.photo, styles.photoPlaceholder]}>
                      <Feather name="user" size={24} color="#AAA" />
                    </View>
                  )}
                </View>
                <View style={styles.expertInfo}>
                  <View style={styles.nameRow}>
                    <Text style={styles.expertName}>{expert.name} </Text>
                    <PngIcon name="star" size={13} color={PRIMARY} />
                    <Text style={styles.ratingTxt}>
                      {expert.rating.toFixed(1)} ({expert.reviewCount})
                    </Text>
                  </View>
                  {expert.careerYears != null && (
                    <Text style={styles.careerTxt}>총 경력 {expert.careerYears}년</Text>
                  )}
                  {expert.serviceTags.length > 0 && (
                    <View style={styles.tagRow}>
                      {expert.serviceTags.slice(0, 4).map((tag) => (
                        <View key={tag} style={styles.tag}>
                          <Text style={styles.tagTxt}>{tag}</Text>
                        </View>
                      ))}
                    </View>
                  )}
                </View>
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
  root: { flex: 1, backgroundColor: "#F5F6F8" },
  header: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 16,
    paddingVertical: 14,
    backgroundColor: "#fff",
    borderBottomWidth: 1,
    borderBottomColor: "#F0F1F3",
  },
  headerTitle: { flex: 1, textAlign: "center", fontSize: 16, fontWeight: "700", color: "#1A1A1A" },
  content: { padding: 16, gap: 10 },

  card: {
    backgroundColor: "#fff",
    borderRadius: 14,
    padding: 16,
    gap: 12,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.05,
    shadowRadius: 4,
    elevation: 1,
  },
  shopRow: { flexDirection: "row", alignItems: "center" },
  shopBadge: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    backgroundColor: "#E8F5EE",
    borderRadius: 10,
    paddingHorizontal: 8,
    paddingVertical: 3,
  },
  shopBadgeTxt: { fontSize: 11, fontWeight: "600", color: PRIMARY },

  expertRow: { flexDirection: "row", gap: 14 },
  photoWrap: {},
  photo: { width: 64, height: 64, borderRadius: 32, backgroundColor: "#E4E6EA" },
  photoPlaceholder: { alignItems: "center", justifyContent: "center" },
  expertInfo: { flex: 1, gap: 4 },
  nameRow: { flexDirection: "row", alignItems: "center", flexWrap: "wrap" },
  expertName: { fontSize: 16, fontWeight: "700", color: "#1A1A1A" },
  ratingTxt: { fontSize: 13, color: PRIMARY, fontWeight: "600" },
  careerTxt: { fontSize: 13, color: "#888" },
  tagRow: { flexDirection: "row", flexWrap: "wrap", gap: 6, marginTop: 4 },
  tag: {
    backgroundColor: "#F5F6F8",
    borderRadius: 8,
    paddingHorizontal: 10,
    paddingVertical: 4,
  },
  tagTxt: { fontSize: 12, color: "#555" },

  empty: { alignItems: "center", paddingVertical: 80, gap: 12 },
  emptyTxt: { fontSize: 15, color: "#BBB" },
});
