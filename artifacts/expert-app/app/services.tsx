import React, { useCallback, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  Image,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { router, useFocusEffect } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useAuth } from "@/contexts/AuthContext";

const PRIMARY = "#2DB25E";
const TEXT_MAIN = "#111111";
const TEXT_SUB = "#999999";
const BORDER = "#EBEBEB";

const ICON_BACK = require("../assets/images/expert-icon-chevron-left.png");
const ICON_ALERT = require("../assets/images/icon-alert-hex.png");

const BASE_URL = `https://${process.env.EXPO_PUBLIC_DOMAIN}/api/app`;

interface Service {
  id: number;
  category: string;
  title: string;
  description: string | null;
  priceMin: number;
  priceMax: number;
  imageUrl: string | null;
  isActive: boolean;
}

function formatPrice(min: number, max: number): string {
  const fmt = (n: number) => n.toLocaleString("ko-KR");
  if (min === max) return `${fmt(min)}원`;
  return `${fmt(min)}원 ~ ${fmt(max)}원`;
}

export default function ServicesScreen() {
  const insets = useSafeAreaInsets();
  const { token } = useAuth();

  const [services, setServices] = useState<Service[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [deleting, setDeleting] = useState<number | null>(null);

  const fetchServices = useCallback(async () => {
    if (!token) return;
    try {
      const res = await fetch(`${BASE_URL}/expert/services`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (res.ok) {
        const data = await res.json() as { services: Service[] };
        setServices(data.services ?? []);
      }
    } catch {
      // ignore
    }
  }, [token]);

  useFocusEffect(
    useCallback(() => {
      async function load() {
        setLoading(true);
        await fetchServices();
        setLoading(false);
      }
      load();
    }, [fetchServices])
  );

  const onRefresh = useCallback(async () => {
    setRefreshing(true);
    await fetchServices();
    setRefreshing(false);
  }, [fetchServices]);

  const handleDelete = (service: Service) => {
    Alert.alert(
      "서비스 삭제",
      `"${service.title}"을(를) 삭제할까요?`,
      [
        { text: "취소", style: "cancel" },
        {
          text: "삭제",
          style: "destructive",
          onPress: async () => {
            setDeleting(service.id);
            try {
              await fetch(`${BASE_URL}/expert/services/${service.id}`, {
                method: "DELETE",
                headers: { Authorization: `Bearer ${token}` },
              });
              setServices((prev) => prev.filter((s) => s.id !== service.id));
            } catch {
              // ignore
            } finally {
              setDeleting(null);
            }
          },
        },
      ]
    );
  };

  return (
    <View style={[styles.container, { paddingTop: insets.top }]}>
      {/* HEADER — expert-profile.tsx와 동일한 구조 */}
      <View style={styles.header}>
        <Pressable
          style={styles.headerSide}
          hitSlop={12}
          onPress={() => {
            if (router.canGoBack()) router.back();
            else router.replace("/(tabs)/my");
          }}
        >
          <Image source={ICON_BACK} style={styles.backIcon} resizeMode="contain" />
        </Pressable>
        <Text style={styles.headerTitle}>제공 서비스 관리</Text>
        <View style={styles.headerSide} />
      </View>

      {loading ? (
        <View style={styles.center}>
          <ActivityIndicator color={PRIMARY} />
        </View>
      ) : (
        <ScrollView
          style={styles.scroll}
          showsVerticalScrollIndicator={false}
          contentContainerStyle={{ paddingBottom: 24 }}
          refreshControl={
            <RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={PRIMARY} />
          }
        >
          {/* 서비스 헤더 행 */}
          <View style={styles.listHeader}>
            <Text style={styles.listHeaderTitle}>서비스</Text>
            <Text style={styles.listHeaderCount}>{services.length}개</Text>
          </View>

          {services.length === 0 ? (
            /* 빈 상태 */
            <View style={styles.emptyCard}>
              <Image source={ICON_ALERT} style={styles.alertIcon} resizeMode="contain" />
              <Text style={styles.emptyText}>서비스 항목을 추가해주세요</Text>
            </View>
          ) : (
            /* 서비스 목록 */
            <View style={styles.serviceList}>
              {services.map((service, index) => (
                <View key={service.id}>
                  <View style={styles.serviceCard}>
                    {/* 썸네일 */}
                    <View style={styles.thumbWrap}>
                      {service.imageUrl ? (
                        <Image
                          source={{ uri: service.imageUrl }}
                          style={styles.thumb}
                          resizeMode="cover"
                        />
                      ) : (
                        <View style={[styles.thumb, styles.thumbPlaceholder]} />
                      )}
                    </View>

                    {/* 내용 */}
                    <View style={styles.serviceInfo}>
                      <Text style={styles.serviceTitle} numberOfLines={1}>{service.title}</Text>
                      <Text style={styles.servicePrice}>{formatPrice(service.priceMin, service.priceMax)}</Text>
                      {!!service.description && (
                        <Text style={styles.serviceDesc} numberOfLines={2}>{service.description}</Text>
                      )}

                      {/* 수정 | 삭제 */}
                      <View style={styles.actionRow}>
                        <Pressable
                          onPress={() =>
                            router.push(`/service-form?serviceId=${service.id}`)
                          }
                          hitSlop={8}
                        >
                          <Text style={styles.actionEdit}>수정</Text>
                        </Pressable>
                        <Text style={styles.actionSep}>|</Text>
                        <Pressable
                          onPress={() => handleDelete(service)}
                          hitSlop={8}
                          disabled={deleting === service.id}
                        >
                          {deleting === service.id ? (
                            <ActivityIndicator size="small" color={TEXT_SUB} />
                          ) : (
                            <Text style={styles.actionDelete}>삭제</Text>
                          )}
                        </Pressable>
                      </View>
                    </View>
                  </View>
                  {index < services.length - 1 && <View style={styles.divider} />}
                </View>
              ))}
            </View>
          )}
        </ScrollView>
      )}

      {/* FOOTER — 추가하기 버튼 */}
      <View style={[styles.footer, { paddingBottom: Math.max(insets.bottom, 16) }]}>
        <Pressable
          style={styles.addBtn}
          onPress={() => router.push("/service-form")}
        >
          <Text style={styles.addBtnText}>추가하기</Text>
        </Pressable>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: "#fff" },

  /* 헤더 */
  header: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 16,
    paddingVertical: 14,
  },
  headerSide: { width: 32 },
  backIcon: { width: 10, height: 18, tintColor: "#222" },
  headerTitle: { fontSize: 16, fontWeight: "600", color: TEXT_MAIN },

  center: { flex: 1, alignItems: "center", justifyContent: "center" },
  scroll: { flex: 1 },

  /* 리스트 헤더 */
  listHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 20,
    paddingVertical: 16,
  },
  listHeaderTitle: { fontSize: 17, fontWeight: "700", color: TEXT_MAIN },
  listHeaderCount: { fontSize: 15, fontWeight: "700", color: PRIMARY },

  /* 빈 상태 */
  emptyCard: {
    flexDirection: "row",
    alignItems: "center",
    marginHorizontal: 20,
    backgroundColor: "#F5F6F8",
    borderRadius: 12,
    paddingVertical: 18,
    paddingHorizontal: 20,
    gap: 10,
  },
  alertIcon: { width: 20, height: 20 },
  emptyText: { fontSize: 14, color: TEXT_SUB },

  /* 서비스 목록 */
  serviceList: { paddingHorizontal: 20 },
  serviceCard: {
    flexDirection: "row",
    paddingVertical: 16,
    gap: 14,
    alignItems: "flex-start",
  },
  thumbWrap: { flexShrink: 0 },
  thumb: { width: 80, height: 80, borderRadius: 10 },
  thumbPlaceholder: { backgroundColor: "#E4E6EA" },

  serviceInfo: { flex: 1, gap: 3 },
  serviceTitle: { fontSize: 15, fontWeight: "700", color: TEXT_MAIN },
  servicePrice: { fontSize: 14, fontWeight: "600", color: TEXT_MAIN },
  serviceDesc: { fontSize: 13, color: TEXT_SUB, lineHeight: 20 },

  actionRow: { flexDirection: "row", alignItems: "center", gap: 8, marginTop: 4 },
  actionEdit: { fontSize: 13, fontWeight: "600", color: PRIMARY },
  actionSep: { fontSize: 13, color: "#CCCCCC" },
  actionDelete: { fontSize: 13, fontWeight: "600", color: TEXT_SUB },

  divider: { height: StyleSheet.hairlineWidth, backgroundColor: BORDER },

  /* FOOTER */
  footer: {
    paddingHorizontal: 20,
    paddingTop: 12,
    backgroundColor: "#fff",
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: BORDER,
  },
  addBtn: {
    backgroundColor: PRIMARY,
    borderRadius: 14,
    paddingVertical: 16,
    alignItems: "center",
  },
  addBtnText: { fontSize: 16, fontWeight: "700", color: "#fff" },
});
