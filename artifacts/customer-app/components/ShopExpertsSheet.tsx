import React, { useEffect, useRef, useState } from "react";
import {
  Animated,
  Dimensions,
  FlatList,
  Image,
  Modal,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  View,
  ActivityIndicator,
} from "react-native";
import { ms, hs, vs } from "@/lib/scale";
import { PngIcon } from "@/components/PngIcon";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { apiFetch } from "@/lib/api";
import { useResponsive } from "@/lib/responsive";

const PRIMARY = "#2DB25E";
const SHEET_HEIGHT = Dimensions.get("window").height * 0.55;
const EXPERT_PLACEHOLDER = require("../assets/images/icon-profile-placeholder.png");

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
      <Image
        source={expert.profileImageUrl ? { uri: expert.profileImageUrl } : EXPERT_PLACEHOLDER}
        style={styles.avatar}
        resizeMode="cover"
      />

      <View style={styles.cardBody}>
        <View style={styles.topRow}>
          <Text style={styles.expertName}>{expert.name}</Text>
          <View style={styles.ratingRow}>
            <PngIcon name="star" size={13} color={PRIMARY} />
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
  const { isDesktop } = useResponsive();
  const slideAnim = useRef(new Animated.Value(SHEET_HEIGHT)).current;
  const fadeAnim = useRef(new Animated.Value(0)).current;
  const [experts, setExperts] = useState<Expert[]>([]);
  const [loading, setLoading] = useState(false);
  const [modalVisible, setModalVisible] = useState(false);
  const prevShopId = useRef<number | null>(null);
  const isAnimating = useRef(false);

  const slideIn = (cb?: () => void) => {
    Animated.timing(slideAnim, {
      toValue: 0,
      duration: 280,
      useNativeDriver: false,
    }).start(cb);
  };

  const slideOut = (cb?: () => void) => {
    Animated.timing(slideAnim, {
      toValue: SHEET_HEIGHT,
      duration: 220,
      useNativeDriver: false,
    }).start(cb);
  };

  const fadeIn = (cb?: () => void) => {
    Animated.timing(fadeAnim, {
      toValue: 1,
      duration: 180,
      useNativeDriver: true,
    }).start(cb);
  };

  const fadeOut = (cb?: () => void) => {
    Animated.timing(fadeAnim, {
      toValue: 0,
      duration: 150,
      useNativeDriver: true,
    }).start(cb);
  };

  const fetchExperts = async (id: number) => {
    setLoading(true);
    setExperts([]);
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

  useEffect(() => {
    if (visible && shopId != null) {
      const isAlreadyOpen = modalVisible && prevShopId.current !== null;
      const shopChanged = prevShopId.current !== shopId;

      if (isAlreadyOpen && shopChanged && !isAnimating.current) {
        isAnimating.current = true;
        if (isDesktop) {
          prevShopId.current = shopId;
          fetchExperts(shopId);
          isAnimating.current = false;
        } else {
          slideOut(() => {
            prevShopId.current = shopId;
            fetchExperts(shopId);
            slideIn(() => { isAnimating.current = false; });
          });
        }
      } else if (!isAlreadyOpen) {
        setModalVisible(true);
        prevShopId.current = shopId;
        fetchExperts(shopId);
        if (isDesktop) {
          fadeIn();
        } else {
          slideIn();
        }
      }
    } else if (!visible) {
      if (isDesktop) {
        fadeOut(() => {
          setModalVisible(false);
          prevShopId.current = null;
        });
      } else {
        slideOut(() => {
          setModalVisible(false);
          prevShopId.current = null;
        });
      }
    }
  }, [visible, shopId]);

  const listContent = loading ? (
    <ActivityIndicator color={PRIMARY} style={{ marginTop: 40 }} />
  ) : experts.length === 0 ? (
    <View style={styles.empty}>
      <PngIcon name="search-gray" size={40} color="#CCC" />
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
  );

  if (isDesktop) {
    return (
      <Modal visible={modalVisible} transparent animationType="none" onRequestClose={onClose}>
        <Pressable style={deskStyles.overlay} onPress={onClose} />
        <Animated.View style={[deskStyles.dialog, { opacity: fadeAnim }]}>
          <View style={deskStyles.header}>
            <Text style={deskStyles.headerTitle}>전문가 선택</Text>
            <Pressable onPress={onClose} style={deskStyles.closeBtn}>
              <PngIcon name="x" size={20} color="#1A1A1A" />
            </Pressable>
          </View>
          <Text style={deskStyles.headline}>수선을 맡길 전문가를 선택해주세요</Text>
          <View style={deskStyles.body}>{listContent}</View>
        </Animated.View>
      </Modal>
    );
  }

  return (
    <Modal visible={modalVisible} transparent animationType="none" onRequestClose={onClose}>
      <Pressable style={styles.overlay} onPress={onClose} />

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
            <PngIcon name="x" size={22} color="#1A1A1A" />
          </Pressable>
        </View>

        <Text style={styles.headline}>수선을 맡길 전문가를 선택해주세요</Text>

        <View style={{ flex: 1 }}>{listContent}</View>
      </Animated.View>
    </Modal>
  );
}

/* ─── Desktop dialog styles ─── */
const deskStyles = StyleSheet.create({
  overlay: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: "rgba(0,0,0,0.5)",
  },
  dialog: {
    position: "absolute",
    top: "50%" as any,
    left: "50%" as any,
    transform: [{ translateX: "-50%" as any }, { translateY: "-50%" as any }],
    width: 520,
    maxHeight: "75%" as any,
    backgroundColor: "#fff",
    borderRadius: 20,
    overflow: "hidden",
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.18,
    shadowRadius: 24,
    elevation: 16,
  },
  header: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 24,
    paddingVertical: 18,
    borderBottomWidth: 1,
    borderBottomColor: "#F2F3F5",
    position: "relative",
  },
  headerTitle: { fontSize: 17, fontWeight: "700", color: "#1A1A1A" },
  closeBtn: {
    position: "absolute",
    right: 16,
    padding: 6,
    borderRadius: 8,
    backgroundColor: "#F5F5F5",
  },
  headline: {
    fontSize: 14,
    color: "#666",
    paddingHorizontal: 24,
    paddingTop: 16,
    paddingBottom: 8,
  },
  body: { flex: 1 },
});

/* ─── Mobile sheet styles ─── */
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
    borderTopLeftRadius: hs(20),
    borderTopRightRadius: hs(20),
    overflow: "hidden",
  },
  handle: {
    width: hs(36),
    height: vs(4),
    borderRadius: hs(2),
    backgroundColor: "#E0E0E0",
    alignSelf: "center",
    marginTop: vs(10),
    marginBottom: vs(4),
  },
  header: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: hs(20),
    paddingVertical: vs(14),
    borderBottomWidth: 1,
    borderBottomColor: "#F2F3F5",
    position: "relative",
  },
  headerTitle: { fontSize: ms(16), fontWeight: "700", color: "#1A1A1A" },
  closeBtn: { position: "absolute", right: hs(14), padding: hs(6) },
  headline: {
    fontSize: ms(16),
    fontWeight: "600",
    color: "#1A1A1A",
    paddingHorizontal: hs(20),
    paddingTop: vs(16),
    paddingBottom: vs(8),
  },
  list: { paddingHorizontal: hs(16), paddingTop: vs(4), paddingBottom: vs(16) },
  card: {
    flexDirection: "row",
    gap: hs(14),
    padding: hs(14),
    borderRadius: hs(14),
    borderWidth: 1,
    borderColor: "#EFEFEF",
    marginBottom: vs(12),
    backgroundColor: "#fff",
    shadowColor: "#000",
    shadowOpacity: 0.04,
    shadowRadius: 6,
    shadowOffset: { width: 0, height: 2 },
    elevation: 1,
  },
  avatar: {
    width: hs(60),
    height: hs(60),
    borderRadius: hs(30),
    backgroundColor: "#F2F3F5",
  },
  cardBody: { flex: 1, gap: vs(5) },
  topRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  expertName: { fontSize: ms(15), fontWeight: "700", color: "#1A1A1A" },
  ratingRow: { flexDirection: "row", alignItems: "center", gap: hs(3) },
  ratingText: { fontSize: ms(13), fontWeight: "600", color: "#1A1A1A" },
  reviewCount: { fontSize: ms(12), color: "#888" },
  career: { fontSize: ms(13), color: "#555" },
  tagRow: { flexDirection: "row", flexWrap: "wrap", gap: hs(6) },
  tag: {
    paddingHorizontal: hs(9),
    paddingVertical: vs(4),
    borderRadius: hs(20),
    backgroundColor: "#EAF6EE",
  },
  tagText: { fontSize: ms(12), color: PRIMARY, fontWeight: "500" },
  bio: { fontSize: ms(13), color: "#777", lineHeight: ms(19) },
  empty: { alignItems: "center", paddingTop: vs(60), gap: vs(12) },
  emptyText: { fontSize: ms(14), color: "#AAA" },
});
