import React, { useEffect, useRef, useState } from "react";
import {
  Animated,
  Dimensions,
  FlatList,
  Image,
  Modal,
  Pressable,
  StyleSheet,
  Text,
  TouchableWithoutFeedback,
  View,
  ActivityIndicator,
} from "react-native";
import { Feather } from "@expo/vector-icons";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { apiFetch } from "@/lib/api";

const PRIMARY = "#2DB25E";
const SHEET_HEIGHT = Dimensions.get("window").height * 0.82;

interface Expert {
  id: number;
  name: string;
  profileImageUrl: string | null;
  avgRating: number | null;
  reviewCount: number;
  careerYears: number | null;
  serviceTags: string[];
  bio: string | null;
}

function ExpertCard({
  expert,
  onPress,
}: {
  expert: Expert;
  onPress: () => void;
}) {
  return (
    <Pressable style={styles.card} onPress={onPress}>
      {expert.profileImageUrl ? (
        <Image source={{ uri: expert.profileImageUrl }} style={styles.avatar} />
      ) : (
        <View style={[styles.avatar, styles.avatarPlaceholder]}>
          <Feather name="user" size={26} color="#CCC" />
        </View>
      )}

      <View style={styles.cardBody}>
        <View style={styles.topRow}>
          <Text style={styles.expertName}>{expert.name}</Text>
          <View style={styles.ratingRow}>
            <Feather name="star" size={13} color={PRIMARY} />
            <Text style={styles.ratingText}>
              {expert.avgRating != null ? expert.avgRating.toFixed(1) : "신규"}
            </Text>
            {expert.reviewCount > 0 && (
              <Text style={styles.reviewCount}>
                ({expert.reviewCount > 999 ? "999+" : expert.reviewCount})
              </Text>
            )}
          </View>
        </View>

        {expert.careerYears != null && (
          <Text style={styles.career}>총 경력 {expert.careerYears}년</Text>
        )}

        {expert.serviceTags.length > 0 && (
          <View style={styles.tagRow}>
            {expert.serviceTags.slice(0, 3).map((tag, i) => (
              <View key={i} style={styles.tag}>
                <Text style={styles.tagText}>{tag}</Text>
              </View>
            ))}
          </View>
        )}

        {expert.bio ? (
          <Text style={styles.bio} numberOfLines={2}>
            {expert.bio}
          </Text>
        ) : null}
      </View>
    </Pressable>
  );
}

interface ShopExpertsSheetProps {
  visible: boolean;
  shopId: number | null;
  onClose: () => void;
  onSelectExpert: (expertId: number) => void;
}

export default function ShopExpertsSheet({
  visible,
  shopId,
  onClose,
  onSelectExpert,
}: ShopExpertsSheetProps) {
  const insets = useSafeAreaInsets();
  const slideAnim = useRef(new Animated.Value(SHEET_HEIGHT)).current;
  const [experts, setExperts] = useState<Expert[]>([]);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (visible && shopId != null) {
      Animated.spring(slideAnim, {
        toValue: 0,
        useNativeDriver: true,
        tension: 75,
        friction: 11,
      }).start();
      fetchExperts(shopId);
    } else {
      Animated.timing(slideAnim, {
        toValue: SHEET_HEIGHT,
        duration: 240,
        useNativeDriver: true,
      }).start();
    }
  }, [visible, shopId]);

  const fetchExperts = async (id: number) => {
    setLoading(true);
    try {
      const data = await apiFetch<{ experts: Expert[] }>(
        `/experts?shopId=${id}&limit=20`
      );
      setExperts(data.experts || []);
    } catch {
      setExperts([]);
    } finally {
      setLoading(false);
    }
  };

  return (
    <Modal visible={visible} transparent animationType="none" onRequestClose={onClose}>
      <TouchableWithoutFeedback onPress={onClose}>
        <View style={styles.overlay} />
      </TouchableWithoutFeedback>

      <Animated.View
        style={[
          styles.sheet,
          {
            height: SHEET_HEIGHT,
            paddingBottom: insets.bottom + 8,
            transform: [{ translateY: slideAnim }],
          },
        ]}
      >
        <View style={styles.handle} />

        <View style={styles.header}>
          <Text style={styles.headerTitle}>전문가 선택</Text>
          <Pressable onPress={onClose} style={styles.closeBtn}>
            <Feather name="x" size={22} color="#1A1A1A" />
          </Pressable>
        </View>

        <Text style={styles.headline}>수선을 맡길 전문가를 선택해주세요</Text>

        {loading ? (
          <ActivityIndicator color={PRIMARY} style={{ marginTop: 40 }} />
        ) : experts.length === 0 ? (
          <View style={styles.empty}>
            <Feather name="users" size={40} color="#CCC" />
            <Text style={styles.emptyText}>소속 전문가가 없습니다</Text>
          </View>
        ) : (
          <FlatList
            data={experts}
            keyExtractor={(item) => String(item.id)}
            contentContainerStyle={styles.list}
            showsVerticalScrollIndicator={false}
            renderItem={({ item }) => (
              <ExpertCard
                expert={item}
                onPress={() => {
                  onSelectExpert(item.id);
                  onClose();
                }}
              />
            )}
          />
        )}
      </Animated.View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  overlay: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: "rgba(0,0,0,0.45)",
  },
  sheet: {
    position: "absolute",
    bottom: 0,
    left: 0,
    right: 0,
    backgroundColor: "#fff",
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    overflow: "hidden",
  },
  handle: {
    width: 36,
    height: 4,
    borderRadius: 2,
    backgroundColor: "#E0E0E0",
    alignSelf: "center",
    marginTop: 10,
    marginBottom: 4,
  },
  header: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 20,
    paddingVertical: 14,
    borderBottomWidth: 1,
    borderBottomColor: "#F2F3F5",
    position: "relative",
  },
  headerTitle: { fontSize: 16, fontWeight: "700", color: "#1A1A1A" },
  closeBtn: { position: "absolute", right: 14, padding: 6 },
  headline: {
    fontSize: 16,
    fontWeight: "600",
    color: "#1A1A1A",
    paddingHorizontal: 20,
    paddingTop: 16,
    paddingBottom: 8,
  },
  list: { paddingHorizontal: 16, paddingTop: 4, paddingBottom: 16 },
  card: {
    flexDirection: "row",
    gap: 14,
    padding: 14,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: "#EFEFEF",
    marginBottom: 12,
    backgroundColor: "#fff",
    shadowColor: "#000",
    shadowOpacity: 0.04,
    shadowRadius: 6,
    shadowOffset: { width: 0, height: 2 },
    elevation: 1,
  },
  avatar: {
    width: 60,
    height: 60,
    borderRadius: 30,
    backgroundColor: "#F2F3F5",
  },
  avatarPlaceholder: {
    alignItems: "center",
    justifyContent: "center",
  },
  cardBody: { flex: 1, gap: 5 },
  topRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  expertName: { fontSize: 15, fontWeight: "700", color: "#1A1A1A" },
  ratingRow: { flexDirection: "row", alignItems: "center", gap: 3 },
  ratingText: { fontSize: 13, fontWeight: "600", color: "#1A1A1A" },
  reviewCount: { fontSize: 12, color: "#888" },
  career: { fontSize: 13, color: "#555" },
  tagRow: { flexDirection: "row", flexWrap: "wrap", gap: 6 },
  tag: {
    paddingHorizontal: 9,
    paddingVertical: 4,
    borderRadius: 20,
    backgroundColor: "#EAF6EE",
  },
  tagText: { fontSize: 12, color: PRIMARY, fontWeight: "500" },
  bio: { fontSize: 13, color: "#777", lineHeight: 19 },
  empty: { alignItems: "center", paddingTop: 60, gap: 12 },
  emptyText: { fontSize: 14, color: "#AAA" },
});
