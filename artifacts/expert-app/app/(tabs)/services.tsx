import React from "react";
import {
  View,
  Text,
  StyleSheet,
  FlatList,
  Pressable,
  ActivityIndicator,
  RefreshControl,
  Switch,
  Alert,
} from "react-native";
import { Feather } from "@expo/vector-icons";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { router } from "expo-router";

import Colors from "@/constants/colors";
import { authFetch } from "@/lib/api";
import { Header } from "@/components/Header";

const C = Colors.light;

interface Service {
  id: number;
  title: string;
  category: string;
  description: string | null;
  minPrice: number | null;
  maxPrice: number | null;
  durationMinutes: number | null;
  isActive: boolean;
}

function formatPrice(min: number | null, max: number | null): string {
  if (min == null && max == null) return "가격 미정";
  if (min != null && max != null) {
    return `${min.toLocaleString()}원 ~ ${max.toLocaleString()}원`;
  }
  if (min != null) return `${min.toLocaleString()}원~`;
  return `~${max!.toLocaleString()}원`;
}

function formatDuration(minutes: number | null): string {
  if (!minutes) return "";
  if (minutes < 60) return `${minutes}분`;
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  return m > 0 ? `${h}시간 ${m}분` : `${h}시간`;
}

export default function ServicesScreen() {
  const insets = useSafeAreaInsets();
  const qc = useQueryClient();

  const { data, isLoading, refetch, isRefetching } = useQuery<Service[]>({
    queryKey: ["expertServices"],
    queryFn: () => authFetch("/api/app/expert/services"),
  });

  const toggleMutation = useMutation({
    mutationFn: ({ id, isActive }: { id: number; isActive: boolean }) =>
      authFetch(`/api/app/expert/services/${id}`, {
        method: "PATCH",
        body: JSON.stringify({ isActive }),
      }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["expertServices"] }),
    onError: () => Alert.alert("오류", "서비스 상태 변경에 실패했습니다."),
  });

  const deleteMutation = useMutation({
    mutationFn: (id: number) =>
      authFetch(`/api/app/expert/services/${id}`, { method: "DELETE" }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["expertServices"] }),
    onError: () => Alert.alert("오류", "삭제에 실패했습니다."),
  });

  const handleDelete = (id: number, title: string) => {
    Alert.alert(
      "서비스 삭제",
      `'${title}' 서비스를 삭제하시겠어요?`,
      [
        { text: "취소", style: "cancel" },
        {
          text: "삭제",
          style: "destructive",
          onPress: () => deleteMutation.mutate(id),
        },
      ]
    );
  };

  return (
    <View style={styles.container}>
      <Header
        title="서비스 관리"
        onBack={() => router.back()}
        right={
          <Pressable
            onPress={() => router.push("/service-form" as any)}
            style={styles.addBtn}
          >
            <Feather name="plus" size={22} color={C.primary} />
          </Pressable>
        }
      />

      {isLoading ? (
        <ActivityIndicator style={{ flex: 1 }} color={C.primary} />
      ) : (
        <FlatList
          data={data}
          keyExtractor={(item) => String(item.id)}
          refreshControl={
            <RefreshControl refreshing={isRefetching} onRefresh={refetch} />
          }
          contentContainerStyle={{ padding: 16, gap: 12, paddingBottom: 100 }}
          ListEmptyComponent={
            <View style={styles.emptyBox}>
              <Feather name="tool" size={44} color={C.textTertiary} />
              <Text style={styles.emptyTitle}>등록된 서비스가 없어요</Text>
              <Text style={styles.emptyDesc}>
                제공하는 수선 서비스를 등록해보세요
              </Text>
              <Pressable
                style={styles.emptyAddBtn}
                onPress={() => router.push("/service-form" as any)}
              >
                <Feather name="plus" size={16} color="#fff" />
                <Text style={styles.emptyAddBtnText}>서비스 추가</Text>
              </Pressable>
            </View>
          }
          renderItem={({ item }) => (
            <View style={[styles.card, !item.isActive && styles.cardInactive]}>
              <View style={styles.cardTop}>
                <View style={styles.cardMeta}>
                  <View style={styles.categoryChip}>
                    <Text style={styles.categoryChipText}>{item.category}</Text>
                  </View>
                  <Switch
                    value={item.isActive}
                    onValueChange={(v) =>
                      toggleMutation.mutate({ id: item.id, isActive: v })
                    }
                    trackColor={{ false: C.border, true: C.primary }}
                    thumbColor="#fff"
                  />
                </View>
                <Text
                  style={[
                    styles.cardTitle,
                    !item.isActive && { color: C.textSecondary },
                  ]}
                >
                  {item.title}
                </Text>
                {item.description ? (
                  <Text style={styles.cardDesc} numberOfLines={2}>
                    {item.description}
                  </Text>
                ) : null}
                <View style={styles.cardInfo}>
                  <Text style={styles.cardPrice}>
                    {formatPrice(item.minPrice, item.maxPrice)}
                  </Text>
                  {item.durationMinutes ? (
                    <Text style={styles.cardDuration}>
                      {formatDuration(item.durationMinutes)}
                    </Text>
                  ) : null}
                </View>
              </View>
              <View style={styles.cardActions}>
                <Pressable
                  style={styles.editBtn}
                  onPress={() =>
                    router.push({
                      pathname: "/service-form",
                      params: { id: item.id },
                    } as any)
                  }
                >
                  <Feather name="edit-2" size={14} color={C.primary} />
                  <Text style={styles.editBtnText}>수정</Text>
                </Pressable>
                <View style={styles.actionSep} />
                <Pressable
                  style={styles.deleteBtn}
                  onPress={() => handleDelete(item.id, item.title)}
                >
                  <Feather name="trash-2" size={14} color={C.danger} />
                  <Text style={styles.deleteBtnText}>삭제</Text>
                </Pressable>
              </View>
            </View>
          )}
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: C.background },
  addBtn: { padding: 4 },

  card: {
    backgroundColor: "#fff",
    borderRadius: 14,
    borderWidth: 1,
    borderColor: C.border,
    overflow: "hidden",
  },
  cardInactive: { opacity: 0.6 },
  cardTop: { padding: 16 },
  cardMeta: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: 8,
  },
  categoryChip: {
    backgroundColor: C.primaryBg,
    borderRadius: 8,
    paddingHorizontal: 10,
    paddingVertical: 4,
  },
  categoryChipText: {
    fontSize: 12,
    fontFamily: "Inter_500Medium",
    color: C.primary,
  },
  cardTitle: {
    fontSize: 16,
    fontFamily: "Inter_700Bold",
    color: C.text,
    marginBottom: 4,
  },
  cardDesc: {
    fontSize: 13,
    fontFamily: "Inter_400Regular",
    color: C.textSecondary,
    lineHeight: 18,
    marginBottom: 8,
  },
  cardInfo: { flexDirection: "row", alignItems: "center", gap: 12 },
  cardPrice: {
    fontSize: 14,
    fontFamily: "Inter_600SemiBold",
    color: C.text,
  },
  cardDuration: {
    fontSize: 13,
    fontFamily: "Inter_400Regular",
    color: C.textSecondary,
  },
  cardActions: {
    flexDirection: "row",
    borderTopWidth: 1,
    borderTopColor: C.borderLight,
  },
  editBtn: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
    paddingVertical: 12,
  },
  editBtnText: {
    fontSize: 13,
    fontFamily: "Inter_500Medium",
    color: C.primary,
  },
  actionSep: { width: 1, backgroundColor: C.borderLight },
  deleteBtn: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
    paddingVertical: 12,
  },
  deleteBtnText: {
    fontSize: 13,
    fontFamily: "Inter_500Medium",
    color: C.danger,
  },

  emptyBox: {
    alignItems: "center",
    justifyContent: "center",
    paddingTop: 80,
    gap: 8,
  },
  emptyTitle: {
    fontSize: 16,
    fontFamily: "Inter_600SemiBold",
    color: C.text,
    marginTop: 8,
  },
  emptyDesc: {
    fontSize: 14,
    fontFamily: "Inter_400Regular",
    color: C.textSecondary,
    textAlign: "center",
  },
  emptyAddBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    marginTop: 8,
    backgroundColor: C.primary,
    paddingHorizontal: 20,
    paddingVertical: 10,
    borderRadius: 10,
  },
  emptyAddBtnText: {
    fontSize: 14,
    fontFamily: "Inter_600SemiBold",
    color: "#fff",
  },
});
