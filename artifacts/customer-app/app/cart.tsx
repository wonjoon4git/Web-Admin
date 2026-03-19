import React, { useState, useMemo } from "react";
import {
  View,
  Text,
  ScrollView,
  StyleSheet,
  Pressable,
  Image,
  Alert,
} from "react-native";
import { router } from "expo-router";
import { Feather } from "@expo/vector-icons";
import { PngIcon } from "@/components/PngIcon";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useCart, CartItem } from "@/contexts/CartContext";
import { useAuth } from "@/contexts/AuthContext";
import ScheduleSheet from "@/components/ScheduleSheet";
import BookingConfirmSheet from "@/components/BookingConfirmSheet";

const PRIMARY = "#2DB25E";

const TABS = ["방문예약", "픽업서비스"] as const;
type Tab = (typeof TABS)[number];

export default function CartScreen() {
  const insets = useSafeAreaInsets();
  const { items, removeItem } = useCart();
  const { token } = useAuth();

  const [activeTab, setActiveTab] = useState<Tab>("방문예약");
  const [scheduledAt, setScheduledAt] = useState<string | null>(null);
  const [scheduledAtISO, setScheduledAtISO] = useState<string | null>(null);
  const [scheduleSheetVisible, setScheduleSheetVisible] = useState(false);
  const [bookingSheetVisible, setBookingSheetVisible] = useState(false);

  const total = useMemo(
    () => items.reduce((sum, i) => sum + i.price, 0),
    [items],
  );

  const expertGroups = useMemo(() => {
    const map = new Map<number, CartItem[]>();
    for (const item of items) {
      const arr = map.get(item.expertId) ?? [];
      arr.push(item);
      map.set(item.expertId, arr);
    }
    return Array.from(map.entries()).map(([expertId, groupItems]) => ({
      expertId,
      expertName: groupItems[0].expertName,
      expertProfileImageUrl: groupItems[0].expertProfileImageUrl,
      items: groupItems,
    }));
  }, [items]);

  const handleBooking = () => {
    if (!token) {
      Alert.alert("알림", "로그인이 필요합니다.", [
        { text: "취소", style: "cancel" },
        { text: "로그인", onPress: () => router.push("/login") },
      ]);
      return;
    }
    if (items.length === 0) {
      Alert.alert("알림", "장바구니가 비어있습니다.");
      return;
    }
    setBookingSheetVisible(true);
  };

  const handleRemove = (serviceId: number, title: string) => {
    Alert.alert("삭제", `"${title}"을(를) 장바구니에서 삭제할까요?`, [
      { text: "취소", style: "cancel" },
      {
        text: "삭제",
        style: "destructive",
        onPress: () => removeItem(serviceId),
      },
    ]);
  };

  return (
    <View style={[styles.container, { paddingTop: insets.top }]}>
      <View style={styles.header}>
        <Pressable onPress={() => router.back()} style={styles.backBtn}>
          <PngIcon name="chevron-left" size={24} color="#1A1A1A" />
        </Pressable>
        <Text style={styles.headerTitle}>장바구니</Text>
        <View style={{ width: 32 }} />
      </View>

      <View style={styles.tabRow}>
        {TABS.map((t) => (
          <Pressable
            key={t}
            style={[styles.tabItem, activeTab === t && styles.tabItemActive]}
            onPress={() => setActiveTab(t)}
          >
            <Text
              style={[
                styles.tabText,
                activeTab === t && styles.tabTextActive,
              ]}
            >
              {t}
            </Text>
          </Pressable>
        ))}
      </View>

      {items.length === 0 ? (
        <View style={styles.emptyContainer}>
          <PngIcon name="cart" size={48} color="#CCC" />
          <Text style={styles.emptyTitle}>장바구니가 비어있습니다</Text>
          <Text style={styles.emptySub}>수선 서비스를 추가해보세요</Text>
          <Pressable style={styles.browseBtn} onPress={() => router.push("/")}>
            <Text style={styles.browseBtnText}>서비스 보러가기</Text>
          </Pressable>
        </View>
      ) : (
        <>
          <ScrollView
            showsVerticalScrollIndicator={false}
            contentContainerStyle={{ paddingBottom: 120 }}
          >
            <View style={styles.scheduleRow}>
              <View style={styles.scheduleAvatar}>
                <Feather name="user" size={18} color="#AAA" />
              </View>
              <View style={styles.scheduleInfo}>
                <Text style={styles.scheduleName}>상호명</Text>
                {scheduledAt ? (
                  <Text style={styles.scheduleDate}>{scheduledAt}</Text>
                ) : (
                  <Text style={styles.schedulePlaceholder}>
                    예약 일정을 선택해주세요
                  </Text>
                )}
              </View>
              <Pressable
                style={styles.scheduleBtn}
                onPress={() => setScheduleSheetVisible(true)}
              >
                <Text style={styles.scheduleBtnText}>일정 선택</Text>
              </Pressable>
            </View>

            {expertGroups.map((group) => (
              <View key={group.expertId} style={styles.expertSection}>
                <View style={styles.expertHeader}>
                  {group.expertProfileImageUrl ? (
                    <Image
                      source={{ uri: group.expertProfileImageUrl }}
                      style={styles.expertAvatar}
                    />
                  ) : (
                    <View style={[styles.expertAvatar, styles.expertAvatarPlaceholder]}>
                      <Feather name="user" size={14} color="#AAA" />
                    </View>
                  )}
                  <Text style={styles.expertName}>{group.expertName} 전문가</Text>
                </View>

                {group.items.map((item, idx) => (
                  <View key={item.serviceId}>
                    {idx > 0 && <View style={styles.itemDivider} />}
                    <View style={styles.serviceCard}>
                      <View style={styles.serviceTopRow}>
                        <View style={styles.serviceThumbnail}>
                          {item.imageUrl ? (
                            <Image
                              source={{ uri: item.imageUrl }}
                              style={styles.serviceThumbnailImg}
                              resizeMode="cover"
                            />
                          ) : null}
                        </View>
                        <View style={styles.serviceInfo}>
                          <View style={styles.serviceNameRow}>
                            <Text style={styles.serviceName} numberOfLines={2}>
                              {item.serviceTitle}
                            </Text>
                            <Pressable
                              onPress={() =>
                                handleRemove(item.serviceId, item.serviceTitle)
                              }
                              style={styles.removeBtn}
                              hitSlop={8}
                            >
                              <Feather name="x" size={18} color="#999" />
                            </Pressable>
                          </View>
                          <Text style={styles.basePrice}>
                            {item.basePrice.toLocaleString()}원
                          </Text>
                        </View>
                      </View>

                      {item.options.length > 0 && (
                        <View style={styles.optionsBlock}>
                          {item.options.map((opt, oi) => (
                            <View key={oi} style={styles.optionRow}>
                              <Text style={styles.optionTitle}>{opt.title}</Text>
                              <Text style={styles.optionPrice}>
                                +{opt.price.toLocaleString()}원
                              </Text>
                            </View>
                          ))}
                        </View>
                      )}

                      <View style={styles.cardFooter}>
                        <Pressable
                          onPress={() =>
                            router.push(
                              `/service/${item.serviceId}?expertId=${item.expertId}`,
                            )
                          }
                        >
                          <Text style={styles.changeOptions}>옵션 변경</Text>
                        </Pressable>
                        <Text style={styles.itemTotal}>
                          가격{" "}
                          <Text style={styles.itemTotalBold}>
                            {item.price.toLocaleString()}원
                          </Text>
                        </Text>
                      </View>
                    </View>
                  </View>
                ))}
              </View>
            ))}
          </ScrollView>

          <View style={[styles.bottomBar, { paddingBottom: insets.bottom + 12 }]}>
            <View style={styles.totalRow}>
              <Text style={styles.totalLabel}>최종 결제금액</Text>
              <Text style={styles.totalAmount}>
                {total.toLocaleString()}원
              </Text>
            </View>
            <Pressable
              style={[
                styles.bookingBtn,
                (items.length === 0 || !scheduledAt) && styles.bookingBtnDisabled,
              ]}
              onPress={handleBooking}
              disabled={items.length === 0 || !scheduledAt}
            >
              <Text style={styles.bookingBtnText}>예약하기</Text>
            </Pressable>
          </View>
        </>
      )}

      <ScheduleSheet
        visible={scheduleSheetVisible}
        onClose={() => setScheduleSheetVisible(false)}
        onConfirm={(label, isoDate) => {
          setScheduledAt(label);
          setScheduledAtISO(isoDate);
        }}
      />

      <BookingConfirmSheet
        visible={bookingSheetVisible}
        scheduledAt={scheduledAt}
        scheduledAtISO={scheduledAtISO}
        onClose={() => setBookingSheetVisible(false)}
        onEdit={() => setBookingSheetVisible(false)}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: "#fff" },

  header: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 16,
    paddingVertical: 14,
    backgroundColor: "#fff",
  },
  backBtn: { padding: 4 },
  headerTitle: { fontSize: 17, fontWeight: "700", color: "#1A1A1A" },

  tabRow: {
    flexDirection: "row",
    borderBottomWidth: 1.5,
    borderBottomColor: "#E8E9EC",
    backgroundColor: "#fff",
  },
  tabItem: {
    flex: 1,
    alignItems: "center",
    paddingVertical: 12,
    borderBottomWidth: 2,
    borderBottomColor: "transparent",
    marginBottom: -1.5,
  },
  tabItemActive: { borderBottomColor: PRIMARY },
  tabText: { fontSize: 15, fontWeight: "500", color: "#999" },
  tabTextActive: { color: PRIMARY, fontWeight: "700" },

  emptyContainer: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    gap: 10,
    paddingBottom: 60,
  },
  emptyTitle: { fontSize: 16, fontWeight: "600", color: "#555" },
  emptySub: { fontSize: 14, color: "#AAA" },
  browseBtn: {
    marginTop: 8,
    paddingHorizontal: 24,
    paddingVertical: 12,
    backgroundColor: PRIMARY,
    borderRadius: 10,
  },
  browseBtnText: { color: "#fff", fontSize: 14, fontWeight: "700" },

  scheduleRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    paddingHorizontal: 20,
    paddingVertical: 16,
    backgroundColor: "#fff",
    borderBottomWidth: 1,
    borderBottomColor: "#F0F1F3",
  },
  scheduleAvatar: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: "#E8EAED",
    alignItems: "center",
    justifyContent: "center",
  },
  scheduleInfo: { flex: 1 },
  scheduleName: { fontSize: 14, fontWeight: "700", color: "#1A1A1A" },
  scheduleDate: { fontSize: 13, color: "#555", marginTop: 2 },
  schedulePlaceholder: { fontSize: 13, color: "#BBB", marginTop: 2 },
  scheduleBtn: {
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: "#DDD",
  },
  scheduleBtnText: { fontSize: 13, fontWeight: "600", color: "#1A1A1A" },

  expertSection: {
    marginTop: 12,
    backgroundColor: "#fff",
    borderTopWidth: 1,
    borderTopColor: "#F0F1F3",
  },
  expertHeader: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    paddingHorizontal: 20,
    paddingVertical: 14,
  },
  expertAvatar: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: "#E0E0E0",
  },
  expertAvatarPlaceholder: { alignItems: "center", justifyContent: "center" },
  expertName: { fontSize: 14, fontWeight: "700", color: "#1A1A1A" },

  itemDivider: { height: 1, backgroundColor: "#F5F5F5", marginHorizontal: 20 },

  serviceCard: { paddingHorizontal: 20, paddingBottom: 14 },

  serviceTopRow: { flexDirection: "row", gap: 12, alignItems: "flex-start" },
  serviceThumbnail: {
    width: 72,
    height: 72,
    borderRadius: 8,
    backgroundColor: "#E8EAED",
    overflow: "hidden",
    flexShrink: 0,
  },
  serviceThumbnailImg: { width: "100%", height: "100%" },

  serviceInfo: { flex: 1 },
  serviceNameRow: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 6,
  },
  serviceName: {
    flex: 1,
    fontSize: 15,
    fontWeight: "600",
    color: "#1A1A1A",
    lineHeight: 20,
  },
  removeBtn: { padding: 2 },
  basePrice: { fontSize: 14, color: "#555", marginTop: 6, fontWeight: "500" },

  optionsBlock: { marginTop: 10, gap: 6 },
  optionRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },
  optionTitle: { fontSize: 13, color: "#666" },
  optionPrice: { fontSize: 13, color: "#444", fontWeight: "500" },

  cardFooter: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginTop: 12,
    paddingTop: 10,
    borderTopWidth: 1,
    borderTopColor: "#F2F3F5",
  },
  changeOptions: {
    fontSize: 13,
    color: "#777",
    textDecorationLine: "underline",
  },
  itemTotal: { fontSize: 13, color: "#555" },
  itemTotalBold: { fontWeight: "800", color: "#1A1A1A", fontSize: 14 },

  bottomBar: {
    position: "absolute",
    bottom: 0,
    left: 0,
    right: 0,
    paddingHorizontal: 20,
    paddingTop: 14,
    backgroundColor: "#fff",
    borderTopWidth: 1,
    borderTopColor: "#F0F1F3",
  },
  totalRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 12,
  },
  totalLabel: { fontSize: 15, fontWeight: "600", color: "#1A1A1A" },
  totalAmount: {
    fontSize: 18,
    fontWeight: "800",
    color: PRIMARY,
  },
  bookingBtn: {
    height: 54,
    backgroundColor: PRIMARY,
    borderRadius: 14,
    alignItems: "center",
    justifyContent: "center",
  },
  bookingBtnDisabled: { backgroundColor: "#C8C9CC" },
  bookingBtnText: { color: "#fff", fontSize: 16, fontWeight: "700" },
});
