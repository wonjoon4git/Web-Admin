import React, { useEffect, useRef, useState, useCallback } from "react";
import {
  View,
  Text,
  ScrollView,
  StyleSheet,
  Pressable,
  Image,
  ActivityIndicator,
  Dimensions,
  Modal,
  TextInput,
  Platform,
  KeyboardAvoidingView,
  TouchableWithoutFeedback,
  Keyboard,
  Alert,
  DimensionValue,
} from "react-native";
import { ms, hs, vs } from "@/lib/scale";
import { router, useLocalSearchParams } from "expo-router";
import { Feather } from "@expo/vector-icons";
import { PngIcon } from "@/components/PngIcon";
import { AppHeader } from "@/components/AppHeader";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { apiFetch } from "@/lib/api";
import { useCart } from "@/contexts/CartContext";
import { useAuth } from "@/contexts/AuthContext";
import { useResponsive, CONTENT_MAX_WIDTH, DESKTOP_NAV_HEIGHT } from "@/lib/responsive";

const PRIMARY = "#2DB25E";
const EXPERT_PLACEHOLDER = require("../../assets/images/icon-profile-placeholder.png");
const SCREEN_W = Dimensions.get("window").width;
const PHOTO_H = Math.round(SCREEN_W * 0.7);
const DESK_STICKY = Platform.select<object>({
  web: { position: "sticky", top: DESKTOP_NAV_HEIGHT },
  default: {},
})!;

async function uploadPhoto(file: File): Promise<string> {
  const { uploadURL, objectPath } = await apiFetch<{ uploadURL: string; objectPath: string }>(
    "/storage/uploads/request-url",
    { method: "POST", body: JSON.stringify({ name: file.name, size: file.size, contentType: file.type }) },
  );
  await fetch(uploadURL, { method: "PUT", headers: { "Content-Type": file.type }, body: file });
  return objectPath;
}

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
  const { isDesktop } = useResponsive();
  const insets = useSafeAreaInsets();
  const { serviceId, expertId: expertIdParam } = useLocalSearchParams<{
    serviceId: string;
    expertId: string;
  }>();
  const { addItem, hasItem, itemCount } = useCart();
  const { token } = useAuth();

  const [service, setService] = useState<ServiceDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [selectedOptions, setSelectedOptions] = useState<number[]>([]);
  const [liked, setLiked] = useState(false);
  const [adding, setAdding] = useState(false);

  /* ─── 견적 요청 sheet 상태 ─── */
  const [quoteSheetVisible, setQuoteSheetVisible] = useState(false);
  const [quoteDesc, setQuoteDesc] = useState("");
  const [quotePhotos, setQuotePhotos] = useState<File[]>([]);
  const [quotePreviews, setQuotePreviews] = useState<string[]>([]);
  const [quoteSubmitting, setQuoteSubmitting] = useState(false);
  const [quoteDone, setQuoteDone] = useState(false);
  const [quoteChatRoomId, setQuoteChatRoomId] = useState<number | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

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

  /* ─── 정찰제 장바구니 추가 ─── */
  const handleAddToCart = () => {
    if (!service) return;
    setAdding(true);
    addItem({
      serviceId: service.id,
      serviceTitle: service.title,
      category: service.category,
      basePrice: service.priceMin,
      price: totalPrice,
      priceType: "FIXED",
      expertId: service.expertId,
      expertName: service.expert?.name ?? "전문가",
      expertProfileImageUrl: service.expert?.profileImageUrl ?? null,
      shopId: service.shop?.id ?? null,
      shopName: service.shop?.name ?? null,
      imageUrl: service.imageUrl ?? null,
      options: selectedOptions.map((idx) => ({
        title: service.options[idx].title,
        price: service.options[idx].price,
      })),
      quoteStatus: null,
      quotedPrice: null,
    });
    setTimeout(() => {
      setAdding(false);
    }, 300);
  };

  /* ─── 견적 요청 사진 선택 ─── */
  const handlePickPhoto = () => {
    if (Platform.OS === "web") {
      fileInputRef.current?.click();
    }
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files ?? []);
    if (files.length === 0) return;
    const newFiles = [...quotePhotos, ...files].slice(0, 5);
    setQuotePhotos(newFiles);
    const previews = newFiles.map((f) => URL.createObjectURL(f));
    setQuotePreviews(previews);
    if (e.target) e.target.value = "";
  };

  const removePhoto = (idx: number) => {
    setQuotePhotos((prev) => prev.filter((_, i) => i !== idx));
    setQuotePreviews((prev) => prev.filter((_, i) => i !== idx));
  };

  /* ─── 견적 요청 제출 ─── */
  const handleSubmitQuote = async () => {
    if (!service) return;
    if (!quoteDesc.trim()) {
      Alert.alert("알림", "견적 요청 내용을 입력해주세요.");
      return;
    }
    if (!token) {
      Alert.alert("로그인 필요", "로그인 후 이용해주세요.", [
        { text: "확인", onPress: () => router.push("/login") },
      ]);
      return;
    }

    setQuoteSubmitting(true);
    try {
      /* 1. 채팅방 생성 or 기존 방 조회 */
      const roomData = await apiFetch<{ id: number }>("/chat/rooms", {
        method: "POST",
        body: JSON.stringify({ expertId: service.expertId }),
      });
      const roomId = roomData.id;

      /* 2. 사진 먼저 업로드하여 URL 수집 */
      const photoUrls: string[] = [];
      for (const file of quotePhotos) {
        try {
          const objectPath = await uploadPhoto(file);
          photoUrls.push(objectPath);
        } catch {
          /* 사진 업로드 실패 시 무시 */
        }
      }

      /* 3. 견적 요청 메시지 전송 (QUOTE_REQUEST 타입 + 메타데이터, photoUrls 포함) */
      const quoteMetadata = {
        serviceId: service.id,
        serviceTitle: service.title,
        category: service.category,
        priceType: service.priceType ?? "QUOTE",
        priceMin: service.priceMin,
        priceMax: service.priceMax,
        serviceImageUrl: service.imageUrl ?? null,
        photoCount: quotePhotos.length,
        photoUrls,
      };
      await apiFetch(`/chat/rooms/${roomId}/messages`, {
        method: "POST",
        body: JSON.stringify({
          content: quoteDesc.trim(),
          msgType: "QUOTE_REQUEST",
          metadata: quoteMetadata,
        }),
      });

      /* 4. 장바구니에 추가 */
      addItem({
        serviceId: service.id,
        serviceTitle: service.title,
        category: service.category,
        basePrice: 0,
        price: 0,
        priceType: "QUOTE",
        expertId: service.expertId,
        expertName: service.expert?.name ?? "전문가",
        expertProfileImageUrl: service.expert?.profileImageUrl ?? null,
        shopId: service.shop?.id ?? null,
        shopName: service.shop?.name ?? null,
        imageUrl: service.imageUrl ?? null,
        options: [],
        quoteStatus: "REQUESTED",
        quotedPrice: null,
        chatRoomId: roomId,
      });

      setQuoteChatRoomId(roomId);
      setQuoteDone(true);
    } catch (err) {
      Alert.alert("오류", "견적 요청 중 오류가 발생했습니다. 다시 시도해주세요.");
    } finally {
      setQuoteSubmitting(false);
    }
  };

  const closeQuoteSheet = () => {
    setQuoteSheetVisible(false);
    setQuoteDesc("");
    setQuotePhotos([]);
    setQuotePreviews([]);
    setQuoteDone(false);
    setQuoteChatRoomId(null);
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

  const quoteModalJSX = (
    <Modal
      visible={quoteSheetVisible}
      transparent
      animationType="slide"
      onRequestClose={closeQuoteSheet}
    >
      <TouchableWithoutFeedback onPress={quoteDone ? undefined : closeQuoteSheet}>
        <View style={styles.sheetOverlay} />
      </TouchableWithoutFeedback>
      <KeyboardAvoidingView
        behavior={Platform.OS === "ios" ? "padding" : undefined}
        style={styles.sheetWrapper}
      >
        <View style={styles.sheet}>
          <View style={styles.sheetHandle} />
          {quoteDone ? (
            <View style={styles.doneContainer}>
              <View style={styles.doneIcon}>
                <Feather name="check" size={32} color="#fff" />
              </View>
              <Text style={styles.doneTitle}>견적 요청 완료!</Text>
              <Text style={styles.doneDesc}>
                전문가에게 견적 요청을 보냈습니다.{"\n"}채팅에서 견적 내용을 확인해 보세요.
              </Text>
              <View style={styles.doneBtnRow}>
                <Pressable
                  style={styles.doneBtnSecondary}
                  onPress={() => { closeQuoteSheet(); router.push("/cart"); }}
                >
                  <PngIcon name="cart" size={16} color={PRIMARY} />
                  <Text style={styles.doneBtnSecondaryTxt}>장바구니 보기</Text>
                </Pressable>
                <Pressable
                  style={styles.doneBtnPrimary}
                  onPress={() => { const rid = quoteChatRoomId; closeQuoteSheet(); if (rid) router.push(`/chat/${rid}`); }}
                >
                  <Text style={styles.doneBtnPrimaryTxt}>채팅 보기</Text>
                </Pressable>
              </View>
            </View>
          ) : (
            <ScrollView
              showsVerticalScrollIndicator={false}
              keyboardShouldPersistTaps="handled"
              contentContainerStyle={{ paddingBottom: 20 }}
            >
              <View style={styles.sheetHeader}>
                <Text style={styles.sheetTitle}>견적 요청하기</Text>
                <Pressable onPress={closeQuoteSheet} hitSlop={10}>
                  <Feather name="x" size={22} color="#888" />
                </Pressable>
              </View>
              <Text style={styles.sheetServiceName}>{service?.title}</Text>
              <Text style={styles.inputLabel}>요청 내용 <Text style={styles.required}>*</Text></Text>
              <TextInput
                style={styles.textArea}
                placeholder="수선/수리가 필요한 부분을 자세히 설명해 주세요. (예: 지퍼가 열리지 않아요, 뒷굽이 닳았어요)"
                placeholderTextColor="#BABABA"
                multiline
                numberOfLines={5}
                value={quoteDesc}
                onChangeText={setQuoteDesc}
                textAlignVertical="top"
                maxLength={500}
              />
              <Text style={styles.charCount}>{quoteDesc.length}/500</Text>
              <Text style={styles.inputLabel}>사진 첨부 <Text style={styles.optional}>(선택, 최대 5장)</Text></Text>
              <ScrollView
                horizontal
                showsHorizontalScrollIndicator={false}
                style={styles.photoRow}
                contentContainerStyle={{ gap: 8, paddingRight: 4 }}
              >
                {quotePreviews.map((uri, idx) => (
                  <View key={idx} style={styles.photoThumbWrap}>
                    <Image source={{ uri }} style={styles.photoThumb} resizeMode="cover" />
                    <Pressable style={styles.photoRemove} onPress={() => removePhoto(idx)}>
                      <Feather name="x" size={11} color="#fff" />
                    </Pressable>
                  </View>
                ))}
                {quotePhotos.length < 5 && (
                  <Pressable style={styles.photoAdd} onPress={handlePickPhoto}>
                    <Feather name="camera" size={22} color="#AAA" />
                    <Text style={styles.photoAddTxt}>{quotePhotos.length}/5</Text>
                  </Pressable>
                )}
              </ScrollView>
              <Pressable
                style={[styles.submitBtn, (!quoteDesc.trim() || quoteSubmitting) && styles.submitBtnDisabled]}
                onPress={handleSubmitQuote}
                disabled={!quoteDesc.trim() || quoteSubmitting}
              >
                {quoteSubmitting ? (
                  <ActivityIndicator color="#fff" size="small" />
                ) : (
                  <Text style={styles.submitBtnTxt}>견적 요청하기</Text>
                )}
              </Pressable>
            </ScrollView>
          )}
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );

  /* ─── DESKTOP 2-column layout ─── */
  if (isDesktop) {
    return (
      <View style={styles.container}>
        {Platform.OS === "web" && (
          <input
            ref={fileInputRef as React.RefObject<HTMLInputElement>}
            type="file"
            accept="image/*"
            multiple
            style={{ display: "none" }}
            onChange={(e) => handleFileChange(e as React.ChangeEvent<HTMLInputElement>)}
          />
        )}
        <AppHeader title={service?.title ?? ""} onBack={() => router.back()} />
        <View style={styles.deskOuter}>
          {/* LEFT: 서비스 정보 */}
          <ScrollView
            style={styles.deskLeft}
            showsVerticalScrollIndicator={false}
            contentContainerStyle={{ paddingBottom: 60 }}
          >
            <View style={styles.deskHero}>
              {service.imageUrl ? (
                <Image source={{ uri: service.imageUrl }} style={styles.deskHeroImg} resizeMode="cover" />
              ) : (
                <View style={[styles.deskHero, styles.deskHeroPlaceholder]}>
                  <Feather name="image" size={48} color="#CCC" />
                </View>
              )}
            </View>
            <View style={styles.deskBody}>
              <View style={[styles.titleRow, { marginBottom: 8 }]}>
                <Text style={styles.title}>{service.title}</Text>
                {isQuote && (
                  <View style={styles.quoteBadge}>
                    <Text style={styles.quoteBadgeTxt}>견적요청</Text>
                  </View>
                )}
              </View>
              {service.description ? (
                <Text style={[styles.desc, { marginBottom: 20 }]}>{service.description}</Text>
              ) : null}
              <View style={[styles.reviewRow, { marginBottom: 28 }]}>
                <Text style={styles.reviewCount}>
                  리뷰 {service.reviewCount > 999 ? "999+" : service.reviewCount}개
                </Text>
                <Pressable onPress={() => router.push(`/expert/${service.expertId}?tab=reviews`)}>
                  <Text style={styles.reviewLink}>리뷰보기</Text>
                </Pressable>
              </View>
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

          {/* RIGHT: 가격·옵션·CTA 패널 */}
          <View style={[styles.deskSideCol, DESK_STICKY]}>
            <View style={styles.deskActionPanel}>
              {/* Price */}
              {isQuote ? (
                <>
                  <Text style={styles.deskPriceLabel}>가격</Text>
                  <Text style={[styles.deskPriceValue, { color: "#1565C0", fontSize: 18 }]}>
                    전문가 견적 후 확정
                  </Text>
                </>
              ) : (
                <>
                  <Text style={styles.deskPriceLabel}>가격</Text>
                  <Text style={styles.deskPriceValue}>{priceText}</Text>
                  {selectedOptions.length > 0 && (
                    <Text style={styles.deskTotalPrice}>총 {totalPrice.toLocaleString()}원</Text>
                  )}
                </>
              )}

              {/* Duration */}
              {service.estimatedDuration ? (
                <View style={[styles.durationRow, { marginTop: 12 }]}>
                  <Feather name="clock" size={14} color="#AAA" />
                  <Text style={styles.durationText}>예상 소요: {service.estimatedDuration}</Text>
                </View>
              ) : null}

              {/* Options */}
              {!isQuote && service.options.length > 0 && (
                <>
                  <View style={styles.deskDivider} />
                  <Text style={styles.deskOptionsTitle}>옵션 선택</Text>
                  <View style={styles.optionsList}>
                    {service.options.map((opt, idx) => {
                      const checked = selectedOptions.includes(idx);
                      return (
                        <Pressable key={idx} style={styles.optionRow} onPress={() => toggleOption(idx)}>
                          <View style={styles.optionLeft}>
                            <View style={[styles.checkbox, checked && styles.checkboxChecked]}>
                              {checked && <Feather name="check" size={11} color="#fff" />}
                            </View>
                            <View style={styles.optionInfo}>
                              <View style={styles.optionTitleRow}>
                                <Text style={styles.optionTitle}>{opt.title}</Text>
                                <Text style={styles.optionPrice}>+{opt.price.toLocaleString()}원</Text>
                              </View>
                              {opt.description ? (
                                <Text style={styles.optionDesc} numberOfLines={2}>{opt.description}</Text>
                              ) : null}
                            </View>
                          </View>
                        </Pressable>
                      );
                    })}
                  </View>
                </>
              )}

              {/* Quote info */}
              {isQuote && (
                <View style={[styles.quoteInfoBox, { marginTop: 16 }]}>
                  <Feather name="info" size={15} color="#1565C0" />
                  <Text style={styles.quoteInfoTxt}>
                    사진과 상황 설명을 남기면 전문가가 견적을 제안드립니다. 견적 확정 후 예약할 수 있습니다.
                  </Text>
                </View>
              )}

              <View style={styles.deskDivider} />

              {/* CTA */}
              {alreadyInCart ? (
                <Pressable style={styles.cartBtn} onPress={() => router.push("/cart")}>
                  <PngIcon name="cart" size={18} color="#fff" />
                  <Text style={styles.cartBtnText}>장바구니 보기</Text>
                </Pressable>
              ) : isQuote ? (
                <Pressable style={styles.quoteBtn} onPress={() => setQuoteSheetVisible(true)}>
                  <Feather name="file-text" size={18} color="#fff" />
                  <Text style={styles.cartBtnText}>견적 요청하기</Text>
                </Pressable>
              ) : (
                <Pressable
                  style={[styles.cartBtn, adding && styles.cartBtnAdding]}
                  onPress={handleAddToCart}
                  disabled={adding}
                >
                  <Text style={styles.cartBtnText}>{totalPrice.toLocaleString()}원 추가하기</Text>
                </Pressable>
              )}
            </View>
          </View>
        </View>
        {quoteModalJSX}
      </View>
    );
  }

  /* ─── MOBILE layout ─── */
  return (
    <View style={styles.container}>
      <View style={{ flex: 1 }}>
      {/* 웹 전용 파일 input */}
      {Platform.OS === "web" && (
        <input
          ref={fileInputRef as React.RefObject<HTMLInputElement>}
          type="file"
          accept="image/*"
          multiple
          style={{ display: "none" }}
          onChange={(e) => handleFileChange(e as React.ChangeEvent<HTMLInputElement>)}
        />
      )}

      <View style={[styles.headerOverlay, { top: insets.top + 8 }]}>
        <Pressable onPress={() => router.back()} style={styles.overlayBtn}>
          <PngIcon name="chevron-left" size={24} color="#fff" />
        </Pressable>
        <View style={styles.overlayRight}>
          <Pressable style={styles.overlayBtn}>
            <PngIcon name="search" size={20} color="#fff" />
          </Pressable>
          <Pressable style={styles.overlayBtn} onPress={() => setLiked(!liked)}>
            <Feather name="heart" size={20} color={liked ? "#FF3B5C" : "#fff"} />
          </Pressable>
          <Pressable style={styles.overlayBtn} onPress={() => router.push("/cart")}>
            <PngIcon name="cart" size={20} color="#fff" />
            {itemCount > 0 && (
              <View style={styles.cartBadge}>
                <Text style={styles.cartBadgeTxt}>{itemCount > 9 ? "9+" : itemCount}</Text>
              </View>
            )}
          </Pressable>
        </View>
      </View>

      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={{ paddingBottom: 100 }}
      >
        <View style={[styles.photo, { height: PHOTO_H }]}>
          {service.imageUrl ? (
            <Image source={{ uri: service.imageUrl }} style={styles.photoImg} resizeMode="cover" />
          ) : (
            <View style={styles.photoPlaceholder}>
              <Feather name="image" size={40} color="#CCC" />
            </View>
          )}
        </View>

        <View style={styles.body}>
          <View style={styles.titleRow}>
            <Text style={styles.title}>{service.title}</Text>
            {isQuote && (
              <View style={styles.quoteBadge}>
                <Text style={styles.quoteBadgeTxt}>견적요청</Text>
              </View>
            )}
          </View>

          {service.description ? (
            <Text style={styles.desc}>{service.description}</Text>
          ) : null}

          <View style={styles.reviewRow}>
            <Text style={styles.reviewCount}>
              리뷰 {service.reviewCount > 999 ? "999+" : service.reviewCount}개
            </Text>
            <Pressable onPress={() => router.push(`/expert/${service.expertId}?tab=reviews`)}>
              <Text style={styles.reviewLink}>리뷰보기</Text>
            </Pressable>
          </View>

          <View style={styles.divider} />

          <View style={styles.priceRow}>
            <Text style={styles.priceLabel}>가격</Text>
            {isQuote ? (
              <Text style={[styles.priceValue, styles.priceQuote]}>전문가 견적 후 확정</Text>
            ) : (
              <Text style={styles.priceValue}>{priceText}</Text>
            )}
          </View>

          {service.estimatedDuration ? (
            <View style={styles.durationRow}>
              <Feather name="clock" size={14} color="#AAA" />
              <Text style={styles.durationText}>예상 소요: {service.estimatedDuration}</Text>
            </View>
          ) : null}

          {!isQuote && service.options.length > 0 && (
            <>
              <View style={styles.divider} />
              <View style={styles.optionsList}>
                {service.options.map((opt, idx) => {
                  const checked = selectedOptions.includes(idx);
                  return (
                    <Pressable key={idx} style={styles.optionRow} onPress={() => toggleOption(idx)}>
                      <View style={styles.optionLeft}>
                        <View style={[styles.checkbox, checked && styles.checkboxChecked]}>
                          {checked && <Feather name="check" size={11} color="#fff" />}
                        </View>
                        <View style={styles.optionInfo}>
                          <View style={styles.optionTitleRow}>
                            <Text style={styles.optionTitle}>{opt.title}</Text>
                            <Text style={styles.optionPrice}>+{opt.price.toLocaleString()}원</Text>
                          </View>
                          {opt.description ? (
                            <Text style={styles.optionDesc} numberOfLines={2}>{opt.description}</Text>
                          ) : null}
                        </View>
                      </View>
                    </Pressable>
                  );
                })}
              </View>
            </>
          )}

          {isQuote && (
            <View style={styles.quoteInfoBox}>
              <Feather name="info" size={15} color="#1565C0" />
              <Text style={styles.quoteInfoTxt}>
                사진과 상황 설명을 남기면 전문가가 견적을 제안드립니다. 견적 확정 후 예약할 수 있습니다.
              </Text>
            </View>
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
          <Pressable style={styles.cartBtn} onPress={() => router.push("/cart")}>
            <PngIcon name="cart" size={18} color="#fff" />
            <Text style={styles.cartBtnText}>장바구니 보기</Text>
          </Pressable>
        ) : isQuote ? (
          <Pressable style={styles.quoteBtn} onPress={() => setQuoteSheetVisible(true)}>
            <Feather name="file-text" size={18} color="#fff" />
            <Text style={styles.cartBtnText}>견적 요청하기</Text>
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

      {quoteModalJSX}
      </View>
    </View>
  );
}


const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: "#fff" },
  loadingContainer: { flex: 1, alignItems: "center", justifyContent: "center", backgroundColor: "#fff" },

  headerOverlay: {
    position: "absolute", left: 0, right: 0,
    flexDirection: "row", alignItems: "center", justifyContent: "space-between",
    paddingHorizontal: hs(8), zIndex: 30,
  },
  overlayBtn: {
    width: hs(38), height: hs(38), borderRadius: hs(19),
    backgroundColor: "rgba(0,0,0,0.28)",
    alignItems: "center", justifyContent: "center",
  },
  overlayRight: { flexDirection: "row", gap: hs(8) },
  cartBadge: {
    position: "absolute", top: vs(2), right: hs(2),
    minWidth: hs(16), height: vs(16), borderRadius: hs(8),
    backgroundColor: "#FF3B30",
    alignItems: "center", justifyContent: "center",
    paddingHorizontal: hs(3),
  },
  cartBadgeTxt: { color: "#fff", fontSize: ms(10), fontWeight: "700", lineHeight: ms(14) },

  photo: { width: SCREEN_W, backgroundColor: "#E8EAED" },
  photoImg: { width: "100%", height: "100%" },
  photoPlaceholder: { flex: 1, alignItems: "center", justifyContent: "center", backgroundColor: "#E8EAED" },

  body: { paddingHorizontal: hs(20), paddingTop: vs(20) },

  titleRow: { flexDirection: "row", alignItems: "center", gap: hs(10), marginBottom: vs(8) },
  title: { fontSize: ms(22), fontWeight: "800", color: "#1A1A1A", flex: 1 },
  quoteBadge: { backgroundColor: "#E8F0FE", paddingHorizontal: hs(9), paddingVertical: vs(4), borderRadius: hs(8) },
  quoteBadgeTxt: { fontSize: ms(12), fontWeight: "700", color: "#1565C0" },

  desc: { fontSize: ms(14), color: "#666", lineHeight: ms(22), marginBottom: vs(10) },

  reviewRow: { flexDirection: "row", alignItems: "center", gap: hs(6), marginBottom: vs(16) },
  reviewCount: { fontSize: ms(14), color: "#888" },
  reviewLink: { fontSize: ms(14), color: "#555", textDecorationLine: "underline", fontWeight: "500" },

  divider: { height: 1, backgroundColor: "#F2F3F5", marginVertical: vs(16) },

  priceRow: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", marginBottom: vs(8) },
  priceLabel: { fontSize: ms(15), fontWeight: "600", color: "#1A1A1A" },
  priceValue: { fontSize: ms(17), fontWeight: "800", color: "#1A1A1A" },
  priceQuote: { fontSize: ms(14), fontWeight: "600", color: "#1565C0" },

  durationRow: { flexDirection: "row", alignItems: "center", gap: hs(5), marginTop: vs(4) },
  durationText: { fontSize: ms(13), color: "#AAA" },

  optionsList: { gap: 0 },
  optionRow: { paddingVertical: vs(14), borderBottomWidth: 1, borderBottomColor: "#F8F8F8" },
  optionLeft: { flexDirection: "row", gap: hs(12), alignItems: "flex-start" },
  checkbox: { width: hs(22), height: hs(22), borderRadius: hs(5), borderWidth: 1.5, borderColor: "#CCC", backgroundColor: "#fff", alignItems: "center", justifyContent: "center", marginTop: vs(1), flexShrink: 0 },
  checkboxChecked: { backgroundColor: PRIMARY, borderColor: PRIMARY },
  optionInfo: { flex: 1, gap: vs(4) },
  optionTitleRow: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: hs(8) },
  optionTitle: { fontSize: ms(15), fontWeight: "600", color: "#1A1A1A", flex: 1 },
  optionPrice: { fontSize: ms(14), fontWeight: "700", color: "#1A1A1A" },
  optionDesc: { fontSize: ms(13), color: "#777", lineHeight: ms(18) },

  quoteInfoBox: {
    flexDirection: "row", alignItems: "flex-start", gap: hs(8),
    backgroundColor: "#EEF4FF", borderRadius: hs(10),
    padding: hs(14), marginTop: vs(16),
  },
  quoteInfoTxt: { fontSize: ms(13), color: "#1565C0", lineHeight: ms(19), flex: 1 },

  expertChip: { flexDirection: "row", alignItems: "center", gap: hs(8), marginTop: vs(20), paddingVertical: vs(12), paddingHorizontal: hs(14), backgroundColor: "#F8F9FA", borderRadius: hs(10) },
  expertAvatar: { width: hs(28), height: hs(28), borderRadius: hs(14), backgroundColor: "#E0E0E0" },
  expertChipName: { fontSize: ms(13), fontWeight: "600", color: "#1A1A1A" },
  expertChipShop: { fontSize: ms(13), color: "#888" },

  bottomBar: { position: "absolute", bottom: 0, left: 0, right: 0, paddingHorizontal: hs(16), paddingTop: vs(12), backgroundColor: "#fff", borderTopWidth: 1, borderTopColor: "#F2F3F5" },
  cartBtn: { flexDirection: "row", alignItems: "center", justifyContent: "center", gap: hs(8), height: vs(54), borderRadius: hs(14), backgroundColor: PRIMARY },
  quoteBtn: { flexDirection: "row", alignItems: "center", justifyContent: "center", gap: hs(8), height: vs(54), borderRadius: hs(14), backgroundColor: "#1565C0" },
  cartBtnAdding: { opacity: 0.7 },
  cartBtnText: { color: "#fff", fontSize: ms(16), fontWeight: "700" },

  /* ─── Sheet ─── */
  sheetOverlay: { flex: 1, backgroundColor: "rgba(0,0,0,0.45)" },
  sheetWrapper: { position: "absolute", bottom: 0, left: 0, right: 0 },
  sheet: { backgroundColor: "#fff", borderTopLeftRadius: hs(24), borderTopRightRadius: hs(24), padding: hs(20), maxHeight: "90%" },
  sheetHandle: { width: hs(40), height: vs(4), backgroundColor: "#E0E0E0", borderRadius: hs(2), alignSelf: "center", marginBottom: vs(16) },
  sheetHeader: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", marginBottom: vs(6) },
  sheetTitle: { fontSize: ms(18), fontWeight: "800", color: "#1A1A1A" },
  sheetServiceName: { fontSize: ms(13), color: "#888", marginBottom: vs(18) },

  inputLabel: { fontSize: ms(13), fontWeight: "600", color: "#555", marginBottom: vs(8) },
  required: { color: "#E53935" },
  optional: { fontWeight: "400", color: "#AAA" },
  textArea: {
    borderWidth: 1.5, borderColor: "#E0E0E0", borderRadius: hs(12),
    padding: hs(14), fontSize: ms(14), color: "#1A1A1A",
    minHeight: vs(120), lineHeight: ms(22),
  },
  charCount: { fontSize: ms(11), color: "#BABABA", textAlign: "right", marginTop: vs(4), marginBottom: vs(16) },

  photoRow: { marginBottom: vs(20) },
  photoThumbWrap: { position: "relative" },
  photoThumb: { width: hs(80), height: hs(80), borderRadius: hs(10) },
  photoRemove: {
    position: "absolute", top: -vs(6), right: -hs(6),
    width: hs(20), height: hs(20), borderRadius: hs(10),
    backgroundColor: "#333", alignItems: "center", justifyContent: "center",
  },
  photoAdd: {
    width: hs(80), height: hs(80), borderRadius: hs(10),
    borderWidth: 1.5, borderColor: "#E0E0E0", borderStyle: "dashed",
    alignItems: "center", justifyContent: "center", gap: vs(4),
  },
  photoAddTxt: { fontSize: ms(11), color: "#AAA" },

  submitBtn: { height: vs(52), borderRadius: hs(14), backgroundColor: "#1565C0", alignItems: "center", justifyContent: "center", marginTop: vs(4) },
  submitBtnDisabled: { backgroundColor: "#BDBDBD" },
  submitBtnTxt: { color: "#fff", fontSize: ms(16), fontWeight: "700" },

  /* ─── 완료 화면 ─── */
  doneContainer: { alignItems: "center", paddingVertical: vs(24), paddingHorizontal: hs(8) },
  doneIcon: { width: hs(72), height: hs(72), borderRadius: hs(36), backgroundColor: PRIMARY, alignItems: "center", justifyContent: "center", marginBottom: vs(16) },
  doneTitle: { fontSize: ms(20), fontWeight: "800", color: "#1A1A1A", marginBottom: vs(8) },
  doneDesc: { fontSize: ms(14), color: "#666", lineHeight: ms(22), textAlign: "center", marginBottom: vs(28) },
  doneBtnRow: { flexDirection: "row", gap: hs(10), width: "100%" },
  doneBtnSecondary: { flex: 1, height: vs(50), borderRadius: hs(12), borderWidth: 1.5, borderColor: PRIMARY, alignItems: "center", justifyContent: "center", flexDirection: "row", gap: hs(6) },
  doneBtnSecondaryTxt: { color: PRIMARY, fontSize: ms(14), fontWeight: "700" },
  doneBtnPrimary: { flex: 1, height: vs(50), borderRadius: hs(12), backgroundColor: PRIMARY, alignItems: "center", justifyContent: "center" },
  doneBtnPrimaryTxt: { color: "#fff", fontSize: ms(14), fontWeight: "700" },

  /* ─── Desktop 2-column ─── */
  deskOuter: {
    alignSelf: "center" as const, width: "100%", maxWidth: CONTENT_MAX_WIDTH,
    flex: 1, flexDirection: "row", paddingHorizontal: 40,
    paddingTop: 32, gap: 32, alignItems: "flex-start",
  },
  deskLeft: { flex: 3 },
  deskHero: { borderRadius: 14, overflow: "hidden", height: 380, backgroundColor: "#F2F3F5", marginBottom: 28 },
  deskHeroImg: { width: "100%" as DimensionValue, height: "100%" as DimensionValue },
  deskHeroPlaceholder: { flex: 1, alignItems: "center", justifyContent: "center" },
  deskBody: { gap: 4 },
  deskSideCol: { width: 320, alignSelf: "flex-start" as const },
  deskActionPanel: {
    backgroundColor: "#fff", borderRadius: 16, padding: 24,
    shadowColor: "#000", shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.08, shadowRadius: 16, elevation: 4,
  },
  deskPriceLabel: { fontSize: 13, color: "#888", marginBottom: 4 },
  deskPriceValue: { fontSize: 26, fontWeight: "800" as const, color: "#1A1A1A", marginBottom: 4 },
  deskTotalPrice: { fontSize: 14, color: PRIMARY, marginBottom: 12 },
  deskDivider: { height: 1, backgroundColor: "#F2F3F5", marginVertical: 16 },
  deskOptionsTitle: { fontSize: 14, fontWeight: "700" as const, color: "#1A1A1A", marginBottom: 12 },
});
