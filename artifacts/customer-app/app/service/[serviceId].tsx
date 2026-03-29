import React, { useEffect, useState, useCallback } from "react";
import {
  View,
  Text,
  ScrollView,
  StyleSheet,
  Pressable,
  Image,
  ActivityIndicator,
  Dimensions,
} from "react-native";
import { router, useLocalSearchParams } from "expo-router";
import { Feather } from "@expo/vector-icons";
import { PngIcon } from "@/components/PngIcon";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { apiFetch } from "@/lib/api";
import { useCart } from "@/contexts/CartContext";

const PRIMARY = "#2DB25E";
const EXPERT_PLACEHOLDER = require("../../assets/images/icon-profile-placeholder.png");
const SCREEN_W = Dimensions.get("window").width;
const PHOTO_H = Math.round(SCREEN_W * 0.7);

interface ServiceOption {
  title: string;
  price: number;
  description: string;
}

interface ServiceDetail {
  id: number;
  expertId: number;
  category: string;
  title: string;
  description: string | null;
  priceMin: number;
  priceMax: number;
  priceType?: string;
  imageUrl: string | null;
  estimatedDuration: string | null;
  options: ServiceOption[];
  expert: { id: number; name: string; profileImageUrl: string | null } | null;
  shop: { id: number; name: string } | null;
  reviewCount: number;
  avgRating: number | null;
}

export default function ServiceDetailScreen() {
  const insets = useSafeAreaInsets();
  const { serviceId, expertId } = useLocalSearchParams<{
    serviceId: string;
    expertId: string;
  }>();
  const { addItem, hasItem } = useCart();

  const [service, setService] = useState<ServiceDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [selectedOptions, setSelectedOptions] = useState<number[]>([]);
  const [liked, setLiked] = useState(false);
  const [adding, setAdding] = useState(false);

  useEffect(() => {
    if (!serviceId) return;
    apiFetch<ServiceDetail>(`/services/${serviceId}`)
      .then((data) => setService(data))
      .catch(() => {})
      .finally(() => setLoading(false));
  }, [serviceId]);

  const toggleOption = useCallback((idx: number) => {
    setSelectedOptions((prev) =>
      prev.includes(idx) ? prev.filter((i) => i !== idx) : [...prev, idx]
    );
  }, []);

  const totalPrice = service
    ? service.priceMin +
      selectedOptions.reduce(
        (sum, idx) => sum + (service.options[idx]?.price ?? 0),
        0
      )
    : 0;

  const alreadyInCart = service ? hasItem(service.id) : false;

  const isQuote = service?.priceType === "QUOTE";

  const handleAddToCart = () => {
    if (!service) return;
    setAdding(true);
    addItem({
      serviceId: service.id,
      serviceTitle: service.title,
      basePrice: isQuote ? 0 : service.priceMin,
      price: isQuote ? 0 : totalPrice,
      priceType: isQuote ? "QUOTE" : "FIXED",
      expertId: service.expertId,
      expertName: service.expert?.name ?? "전문가",
      expertProfileImageUrl: service.expert?.profileImageUrl ?? null,
      shopId: service.shop?.id ?? null,
      shopName: service.shop?.name ?? null,
      imageUrl: service.imageUrl ?? null,
      options: isQuote ? [] : selectedOptions.map((idx) => ({
        title: service.options[idx].title,
        price: service.options[idx].price,
      })),
      quoteStatus: isQuote ? ("REQUESTED" as const) : null,
      quotedPrice: null,
    });
    setTimeout(() => {
      setAdding(false);
      router.push("/cart");
    }, 300);
  };

  if (loading) {
    return (
      <View style={styles.loadingContainer}>
        <ActivityIndicator color={PRIMARY} size="large" />
      </View>
    );
  }

  if (!service) {
    return (
      <View style={styles.loadingContainer}>
        <Text style={{ color: "#AAA" }}>서비스를 찾을 수 없습니다</Text>
        <Pressable onPress={() => router.back()} style={{ marginTop: 16 }}>
          <Text style={{ color: PRIMARY }}>뒤로 가기</Text>
        </Pressable>
      </View>
    );
  }

  const priceText = isQuote
    ? "견적요청"
    : service.priceMin === service.priceMax
      ? `${service.priceMin.toLocaleString()}원`
      : `${service.priceMin.toLocaleString()}원~`;

  return (
    <View style={styles.container}>
      <View style={[styles.headerOverlay, { top: insets.top + 8 }]}>
        <Pressable onPress={() => router.back()} style={styles.overlayBtn}>
          <PngIcon name="chevron-left" size={24} color="#fff" />
        </Pressable>
        <View style={styles.overlayRight}>
          <Pressable style={styles.overlayBtn}>
            <PngIcon name="search" size={20} color="#fff" />
          </Pressable>
          <Pressable style={styles.overlayBtn} onPress={() => setLiked(!liked)}>
            <Feather
              name="heart"
              size={20}
              color={liked ? "#FF3B5C" : "#fff"}
            />
          </Pressable>
          <Pressable style={styles.overlayBtn} onPress={() => router.push("/cart")}>
            <PngIcon name="cart" size={20} color="#fff" />
          </Pressable>
        </View>
      </View>

      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={{ paddingBottom: 100 }}
      >
        <View style={[styles.photo, { height: PHOTO_H }]}>
          {service.imageUrl ? (
            <Image
              source={{ uri: service.imageUrl }}
              style={styles.photoImg}
              resizeMode="cover"
            />
          ) : (
            <View style={styles.photoPlaceholder}>
              <Feather name="image" size={40} color="#CCC" />
            </View>
          )}
        </View>

        <View style={styles.body}>
          <Text style={styles.title}>{service.title}</Text>

          {service.description ? (
            <Text style={styles.desc}>{service.description}</Text>
          ) : null}

          <View style={styles.reviewRow}>
            <Text style={styles.reviewCount}>
              리뷰 {service.reviewCount > 999 ? "999+" : service.reviewCount}개
            </Text>
            <Pressable
              onPress={() => router.push(`/expert/${service.expertId}?tab=reviews`)}
            >
              <Text style={styles.reviewLink}>리뷰보기</Text>
            </Pressable>
          </View>

          <View style={styles.divider} />

          <View style={styles.priceRow}>
            <Text style={styles.priceLabel}>가격</Text>
            <Text style={styles.priceValue}>{priceText}</Text>
          </View>

          {service.estimatedDuration ? (
            <View style={styles.durationRow}>
              <Feather name="clock" size={14} color="#AAA" />
              <Text style={styles.durationText}>
                예상 소요: {service.estimatedDuration}
              </Text>
            </View>
          ) : null}

          {service.options.length > 0 && (
            <>
              <View style={styles.divider} />
              <View style={styles.optionsList}>
                {service.options.map((opt, idx) => {
                  const checked = selectedOptions.includes(idx);
                  return (
                    <Pressable
                      key={idx}
                      style={styles.optionRow}
                      onPress={() => toggleOption(idx)}
                    >
                      <View style={styles.optionLeft}>
                        <View
                          style={[
                            styles.checkbox,
                            checked && styles.checkboxChecked,
                          ]}
                        >
                          {checked && (
                            <Feather name="check" size={11} color="#fff" />
                          )}
                        </View>
                        <View style={styles.optionInfo}>
                          <View style={styles.optionTitleRow}>
                            <Text style={styles.optionTitle}>{opt.title}</Text>
                            <Text style={styles.optionPrice}>
                              +{opt.price.toLocaleString()}원
                            </Text>
                          </View>
                          {opt.description ? (
                            <Text style={styles.optionDesc} numberOfLines={2}>
                              {opt.description}
                            </Text>
                          ) : null}
                        </View>
                      </View>
                    </Pressable>
                  );
                })}
              </View>
            </>
          )}

          {service.expert && (
            <View style={styles.expertChip}>
              <Image
                source={service.expert.profileImageUrl ? { uri: service.expert.profileImageUrl } : EXPERT_PLACEHOLDER}
                style={styles.expertAvatar}
                resizeMode="cover"
              />
              <Text style={styles.expertChipName}>{service.expert.name} 전문가</Text>
              {service.shop && (
                <Text style={styles.expertChipShop}> · {service.shop.name}</Text>
              )}
            </View>
          )}
        </View>
      </ScrollView>

      <View style={[styles.bottomBar, { paddingBottom: insets.bottom + 12 }]}>
        {alreadyInCart ? (
          <Pressable
            style={styles.cartBtn}
            onPress={() => router.push("/cart")}
          >
            <PngIcon name="cart" size={18} color="#fff" />
            <Text style={styles.cartBtnText}>장바구니 보기</Text>
          </Pressable>
        ) : isQuote ? (
          <Pressable
            style={[styles.cartBtn, adding && styles.cartBtnAdding]}
            onPress={handleAddToCart}
            disabled={adding}
          >
            <Text style={styles.cartBtnText}>견적 요청 담기</Text>
          </Pressable>
        ) : (
          <Pressable
            style={[styles.cartBtn, adding && styles.cartBtnAdding]}
            onPress={handleAddToCart}
            disabled={adding}
          >
            <Text style={styles.cartBtnText}>
              {totalPrice.toLocaleString()}원 추가하기
            </Text>
          </Pressable>
        )}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: "#fff" },
  loadingContainer: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "#fff",
  },

  headerOverlay: {
    position: "absolute",
    left: 0,
    right: 0,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 8,
    zIndex: 30,
  },
  overlayBtn: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: "rgba(0,0,0,0.28)",
    alignItems: "center",
    justifyContent: "center",
  },
  overlayRight: { flexDirection: "row", gap: 8 },

  photo: { width: SCREEN_W, backgroundColor: "#E8EAED" },
  photoImg: { width: "100%", height: "100%" },
  photoPlaceholder: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "#E8EAED",
  },

  body: { paddingHorizontal: 20, paddingTop: 20 },

  title: {
    fontSize: 22,
    fontWeight: "800",
    color: "#1A1A1A",
    marginBottom: 8,
  },
  desc: {
    fontSize: 14,
    color: "#666",
    lineHeight: 22,
    marginBottom: 10,
  },

  reviewRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    marginBottom: 16,
  },
  reviewCount: { fontSize: 14, color: "#888" },
  reviewLink: {
    fontSize: 14,
    color: "#555",
    textDecorationLine: "underline",
    fontWeight: "500",
  },

  divider: {
    height: 1,
    backgroundColor: "#F2F3F5",
    marginVertical: 16,
  },

  priceRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: 8,
  },
  priceLabel: { fontSize: 15, fontWeight: "600", color: "#1A1A1A" },
  priceValue: { fontSize: 17, fontWeight: "800", color: "#1A1A1A" },

  durationRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
    marginTop: 4,
  },
  durationText: { fontSize: 13, color: "#AAA" },

  optionsList: { gap: 0 },
  optionRow: {
    paddingVertical: 14,
    borderBottomWidth: 1,
    borderBottomColor: "#F8F8F8",
  },
  optionLeft: { flexDirection: "row", gap: 12, alignItems: "flex-start" },
  checkbox: {
    width: 22,
    height: 22,
    borderRadius: 5,
    borderWidth: 1.5,
    borderColor: "#CCC",
    backgroundColor: "#fff",
    alignItems: "center",
    justifyContent: "center",
    marginTop: 1,
    flexShrink: 0,
  },
  checkboxChecked: { backgroundColor: PRIMARY, borderColor: PRIMARY },
  optionInfo: { flex: 1, gap: 4 },
  optionTitleRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 8,
  },
  optionTitle: { fontSize: 15, fontWeight: "600", color: "#1A1A1A", flex: 1 },
  optionPrice: { fontSize: 14, fontWeight: "700", color: "#1A1A1A" },
  optionDesc: { fontSize: 13, color: "#777", lineHeight: 18 },

  expertChip: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    marginTop: 20,
    paddingVertical: 12,
    paddingHorizontal: 14,
    backgroundColor: "#F8F9FA",
    borderRadius: 10,
  },
  expertAvatar: {
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: "#E0E0E0",
  },
  expertAvatarPlaceholder: {
    alignItems: "center",
    justifyContent: "center",
  },
  expertChipName: { fontSize: 13, fontWeight: "600", color: "#1A1A1A" },
  expertChipShop: { fontSize: 13, color: "#888" },

  bottomBar: {
    position: "absolute",
    bottom: 0,
    left: 0,
    right: 0,
    paddingHorizontal: 16,
    paddingTop: 12,
    backgroundColor: "#fff",
    borderTopWidth: 1,
    borderTopColor: "#F2F3F5",
  },
  cartBtn: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    height: 54,
    borderRadius: 14,
    backgroundColor: PRIMARY,
  },
  cartBtnAdding: { opacity: 0.7 },
  cartBtnText: {
    color: "#fff",
    fontSize: 16,
    fontWeight: "700",
  },
});
