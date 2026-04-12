import React, { useCallback, useEffect, useState } from "react";
import {
  Image,
  Pressable,
  ScrollView,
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
import AsyncStorage from "@react-native-async-storage/async-storage";
import { useResponsive, DESKTOP_NAV_HEIGHT } from "@/lib/responsive";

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

export default function RecentExpertsScreen() {
  const insets = useSafeAreaInsets();
  const { isDesktop } = useResponsive();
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
    <View style={[styles.root, isDesktop && { paddingTop: DESKTOP_NAV_HEIGHT }, isDesktop && styles.deskBg]}>
      {!isDesktop && <View style={{ height: insets.top, backgroundColor: "#fff" }} />}
      {!isDesktop && <AppHeader title="최근 본 전문가" onBack={() => router.back()} />}

      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={[styles.content, isDesktop && styles.deskScrollContent]}
      >
        {isDesktop && (
          <View style={styles.deskPageHeader}>
            <View style={styles.deskPageIconWrap}>
              <Feather name="clock" size={24} color={PRIMARY} />
            </View>
            <View style={styles.deskPageHeaderText}>
              <Text style={styles.deskPageTitle}>최근 본 전문가</Text>
              <Text style={styles.deskPageSub}>최근에 방문한 전문가 프로필을 확인하세요</Text>
            </View>
          </View>
        )}
        <View style={isDesktop ? styles.deskCard : undefined}>
          {experts.length === 0 ? (
            <View style={styles.empty}>
              <Feather name="clock" size={44} color="#DDD" />
              <Text style={styles.emptyTxt}>최근 본 전문가가 없습니다</Text>
            </View>
          ) : (
            <View style={isDesktop ? { padding: 16, gap: vs(10) } : { gap: vs(10) }}>
              {experts.map((expert) => (
                <Pressable
                  key={expert.id}
                  style={styles.card}
                  onPress={() => router.push(`/expert/${expert.id}`)}
                >
                  <View style={styles.shopRow}>
                    <View style={styles.shopBadge}>
                      <Image source={require("../../assets/images/icon-shop.png")} style={[{ width: 11, height: 11 }, { tintColor: PRIMARY }]} resizeMode="contain" />
                      <Text style={styles.shopBadgeTxt}>{expert.shopName ?? "수선집"}</Text>
                    </View>
                  </View>

                  <View style={styles.expertRow}>
                    <View style={styles.photoWrap}>
                      <Image
                        source={expert.profileImageUrl ? { uri: expert.profileImageUrl } : EXPERT_PLACEHOLDER}
                        style={styles.photo}
                        resizeMode="cover"
                      />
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
              ))}
            </View>
          )}
        </View>
        <View style={{ height: 40 }} />
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: "#F5F6F8" },
  deskBg: { backgroundColor: "#F0F2F5" },
  content: { padding: hs(16) },
  deskScrollContent: { alignItems: "center", paddingVertical: 32, paddingHorizontal: 24, flexGrow: 1 },

  deskPageHeader: {
    width: "100%",
    maxWidth: 720,
    flexDirection: "row",
    alignItems: "center",
    gap: 16,
    marginBottom: 20,
    paddingHorizontal: 4,
  },
  deskPageIconWrap: {
    width: 52,
    height: 52,
    borderRadius: 14,
    backgroundColor: "#E8F5EE",
    alignItems: "center",
    justifyContent: "center",
  },
  deskPageHeaderText: { gap: 3 },
  deskPageTitle: { fontSize: 20, fontWeight: "700" as const, color: "#1A1A1A" },
  deskPageSub: { fontSize: 13, color: "#888" },

  deskCard: {
    width: "100%",
    maxWidth: 720,
    backgroundColor: "#fff",
    borderRadius: 16,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.06,
    shadowRadius: 8,
    elevation: 2,
    overflow: "hidden",
  },

  card: {
    backgroundColor: "#fff",
    borderRadius: hs(14),
    padding: hs(16),
    gap: vs(12),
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
    gap: hs(4),
    backgroundColor: "#E8F5EE",
    borderRadius: hs(10),
    paddingHorizontal: hs(8),
    paddingVertical: vs(3),
  },
  shopBadgeTxt: { fontSize: ms(11), fontWeight: "600", color: PRIMARY },

  expertRow: { flexDirection: "row", gap: hs(14) },
  photoWrap: {},
  photo: { width: hs(64), height: hs(64), borderRadius: hs(32), backgroundColor: "#E4E6EA" },
  expertInfo: { flex: 1, gap: vs(4) },
  nameRow: { flexDirection: "row", alignItems: "center", flexWrap: "wrap" },
  expertName: { fontSize: ms(16), fontWeight: "700", color: "#1A1A1A" },
  ratingTxt: { fontSize: ms(13), color: PRIMARY, fontWeight: "600" },
  careerTxt: { fontSize: ms(13), color: "#888" },
  tagRow: { flexDirection: "row", flexWrap: "wrap", gap: hs(6), marginTop: vs(4) },
  tag: {
    backgroundColor: "#F5F6F8",
    borderRadius: hs(8),
    paddingHorizontal: hs(10),
    paddingVertical: vs(4),
  },
  tagTxt: { fontSize: ms(12), color: "#555" },

  empty: { alignItems: "center", paddingVertical: vs(80), gap: vs(12) },
  emptyTxt: { fontSize: ms(15), color: "#BBB" },
});
