import React, { useCallback, useEffect, useState } from "react";
import {
  ActivityIndicator,
  Image,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { Feather } from "@expo/vector-icons";
import { router } from "expo-router";
import { PngIcon } from "@/components/PngIcon";
import AsyncStorage from "@react-native-async-storage/async-storage";

const PRIMARY = "#2DB25E";
const STORAGE_KEY = "recently_viewed_experts";
const EXPERT_PLACEHOLDER = require("../../assets/images/icon-profile-placeholder.png");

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

export function RecentExpertsPanel() {
  const [experts, setExperts] = useState<RecentExpert[]>([]);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    try {
      const stored = await AsyncStorage.getItem(STORAGE_KEY);
      if (stored) {
        const parsed: RecentExpert[] = JSON.parse(stored);
        parsed.sort((a, b) => new Date(b.viewedAt).getTime() - new Date(a.viewedAt).getTime());
        setExperts(parsed.slice(0, 20));
      }
    } catch {}
    finally { setLoading(false); }
  }, []);

  useEffect(() => { load(); }, [load]);

  if (loading) {
    return (
      <View style={s.center}>
        <ActivityIndicator color={PRIMARY} />
      </View>
    );
  }

  if (experts.length === 0) {
    return (
      <View style={s.center}>
        <Feather name="clock" size={44} color="#DDD" />
        <Text style={s.emptyTxt}>최근 본 전문가가 없습니다</Text>
      </View>
    );
  }

  return (
    <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ padding: 16, gap: 10 }}>
      {experts.map((expert) => (
        <Pressable
          key={expert.id}
          style={s.card}
          onPress={() => router.push(`/expert/${expert.id}`)}
        >
          <View style={s.shopRow}>
            <View style={s.shopBadge}>
              <Image
                source={require("../../assets/images/icon-shop.png")}
                style={{ width: 10, height: 10, tintColor: PRIMARY } as any}
                resizeMode="contain"
              />
              <Text style={s.shopBadgeTxt}>{expert.shopName ?? "수선집"}</Text>
            </View>
          </View>
          <View style={s.expertRow}>
            <Image
              source={expert.profileImageUrl ? { uri: expert.profileImageUrl } : EXPERT_PLACEHOLDER}
              style={s.photo}
              resizeMode="cover"
            />
            <View style={s.expertInfo}>
              <View style={s.nameRow}>
                <Text style={s.expertName}>{expert.name} </Text>
                <PngIcon name="star" size={13} color={PRIMARY} />
                <Text style={s.ratingTxt}>
                  {expert.rating.toFixed(1)} ({expert.reviewCount})
                </Text>
              </View>
              {expert.careerYears != null && (
                <Text style={s.careerTxt}>총 경력 {expert.careerYears}년</Text>
              )}
              {expert.serviceTags.length > 0 && (
                <View style={s.tagRow}>
                  {expert.serviceTags.slice(0, 4).map((tag) => (
                    <View key={tag} style={s.tag}>
                      <Text style={s.tagTxt}>{tag}</Text>
                    </View>
                  ))}
                </View>
              )}
            </View>
          </View>
        </Pressable>
      ))}
      <View style={{ height: 24 }} />
    </ScrollView>
  );
}

const s = StyleSheet.create({
  center: { flex: 1, alignItems: "center", justifyContent: "center", gap: 12 },
  emptyTxt: { fontSize: 15, color: "#BBB" },

  card: {
    backgroundColor: "#fff",
    borderRadius: 12,
    padding: 14,
    gap: 10,
    borderWidth: 1,
    borderColor: "#F0F1F3",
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

  expertRow: { flexDirection: "row", gap: 12 },
  photo: { width: 56, height: 56, borderRadius: 28, backgroundColor: "#E4E6EA", flexShrink: 0 },
  expertInfo: { flex: 1, gap: 4 },
  nameRow: { flexDirection: "row", alignItems: "center", flexWrap: "wrap" },
  expertName: { fontSize: 15, fontWeight: "700", color: "#1A1A1A" },
  ratingTxt: { fontSize: 13, color: PRIMARY, fontWeight: "600" },
  careerTxt: { fontSize: 13, color: "#888" },
  tagRow: { flexDirection: "row", flexWrap: "wrap", gap: 6, marginTop: 4 },
  tag: {
    backgroundColor: "#F5F6F8",
    borderRadius: 8,
    paddingHorizontal: 8,
    paddingVertical: 3,
  },
  tagTxt: { fontSize: 12, color: "#555" },
});
