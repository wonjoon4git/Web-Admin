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
  Platform,
} from "react-native";
import { Feather } from "@expo/vector-icons";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { router } from "expo-router";
import * as Haptics from "expo-haptics";

import Colors from "@/constants/colors";
import { authFetch } from "@/lib/api";

interface ExpertService {
  id: number;
  category: string;
  title: string;
  description: string | null;
  priceMin: number;
  priceMax: number;
  estimatedDuration: string | null;
  isActive: boolean;
  createdAt: string;
}

function formatPrice(n: number) {
  return n.toLocaleString("ko-KR") + "원";
}

export default function ServicesScreen() {
  const insets = useSafeAreaInsets();
  const queryClient = useQueryClient();
  const webTopInset = Platform.OS === "web" ? 67 : 0;

  const { data, isLoading, refetch, isRefetching } = useQuery({
    queryKey: ["expertServices"],
    queryFn: () => authFetch<{ services: ExpertService[] }>("/api/app/expert/services"),
  });

  const toggleMutation = useMutation({
    mutationFn: (params: { id: number; isActive: boolean }) =>
      authFetch(`/api/app/expert/services/${params.id}`, {
        method: "PATCH",
        body: JSON.stringify({ isActive: params.isActive }),
      }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["expertServices"] }),
    onError: (err: Error) => Alert.alert("오류", err.message),
  });

  const deleteMutation = useMutation({
    mutationFn: (id: number) =>
      authFetch(`/api/app/expert/services/${id}`, { method: "DELETE" }),
    onSuccess: () => {
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      queryClient.invalidateQueries({ queryKey: ["expertServices"] });
    },
    onError: (err: Error) => Alert.alert("오류", err.message),
  });

  const handleDelete = (item: ExpertService) => {
    Alert.alert(
      "서비스 삭제",
      `"${item.title}" 서비스를 삭제하시겠습니까?`,
      [
        { text: "취소", style: "cancel" },
        { text: "삭제", style: "destructive", onPress: () => deleteMutation.mutate(item.id) },
      ]
    );
  };

  const grouped = React.useMemo(() => {
    const services = data?.services ?? [];
    const map = new Map<string, ExpertService[]>();
    for (const s of services) {
      const list = map.get(s.category) ?? [];
      list.push(s);
      map.set(s.category, list);
    }
    return Array.from(map.entries()).map(([category, items]) => ({ category, items }));
  }, [data?.services]);

  const renderItem = ({ item }: { item: ExpertService }) => (
    <View style={styles.card}>
      <View style={styles.cardRow}>
        <View style={{ flex: 1 }}>
          <Text style={styles.cardTitle}>{item.title}</Text>
          {item.description ? (
            <Text style={styles.cardDesc} numberOfLines={2}>{item.description}</Text>
          ) : null}
          <Text style={styles.cardPrice}>
            {formatPrice(item.priceMin)} ~ {formatPrice(item.priceMax)}
          </Text>
          {item.estimatedDuration ? (
            <Text style={styles.cardDuration}>
              <Feather name="clock" size={12} color={Colors.light.textTertiary} /> {item.estimatedDuration}
            </Text>
          ) : null}
        </View>
        <View style={styles.cardActions}>
          <Switch
            value={item.isActive}
            onValueChange={(val) => {
              Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
              toggleMutation.mutate({ id: item.id, isActive: val });
            }}
            trackColor={{ false: "#D1D5DB", true: Colors.light.primaryLight }}
            thumbColor={item.isActive ? Colors.light.primary : "#f4f3f4"}
          />
        </View>
      </View>
      <View style={styles.cardButtons}>
        <Pressable
          style={({ pressed }) => [styles.editBtn, pressed && { opacity: 0.7 }]}
          onPress={() =>
            router.push({
              pathname: "/service-form",
              params: { serviceId: String(item.id) },
            })
          }
        >
          <Feather name="edit-2" size={14} color={Colors.light.primary} />
          <Text style={styles.editBtnText}>편집</Text>
        </Pressable>
        <Pressable
          style={({ pressed }) => [styles.deleteBtn, pressed && { opacity: 0.7 }]}
          onPress={() => handleDelete(item)}
        >
          <Feather name="trash-2" size={14} color={Colors.light.danger} />
        </Pressable>
      </View>
    </View>
  );

  const allServices = grouped.flatMap((g) =>
    [{ type: "header" as const, category: g.category }, ...g.items.map((item) => ({ type: "item" as const, ...item }))]
  );

  return (
    <View style={[styles.container, { paddingTop: insets.top + webTopInset }]}>
      <View style={styles.headerRow}>
        <Text style={styles.screenTitle}>서비스 관리</Text>
        <Pressable
          style={({ pressed }) => [styles.addBtn, pressed && { opacity: 0.8 }]}
          onPress={() => router.push("/service-form")}
        >
          <Feather name="plus" size={18} color="#fff" />
          <Text style={styles.addBtnText}>추가</Text>
        </Pressable>
      </View>

      {isLoading ? (
        <ActivityIndicator style={{ marginTop: 40 }} color={Colors.light.primary} />
      ) : (
        <FlatList
          data={allServices}
          keyExtractor={(item, idx) =>
            item.type === "header" ? `h-${item.category}` : `s-${(item as ExpertService).id}`
          }
          renderItem={({ item }) => {
            if (item.type === "header") {
              return (
                <Text style={styles.categoryHeader}>{item.category}</Text>
              );
            }
            return renderItem({ item: item as ExpertService });
          }}
          contentContainerStyle={{ paddingHorizontal: 20, paddingBottom: 100 }}
          refreshControl={<RefreshControl refreshing={isRefetching} onRefresh={refetch} />}
          scrollEnabled={allServices.length > 0}
          ListEmptyComponent={
            <View style={styles.empty}>
              <Feather name="tool" size={40} color={Colors.light.textTertiary} />
              <Text style={styles.emptyText}>등록된 서비스가 없습니다</Text>
              <Pressable
                style={({ pressed }) => [styles.emptyBtn, pressed && { opacity: 0.8 }]}
                onPress={() => router.push("/service-form")}
              >
                <Feather name="plus" size={16} color="#fff" />
                <Text style={styles.emptyBtnText}>서비스 추가하기</Text>
              </Pressable>
            </View>
          }
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: Colors.light.background,
  },
  headerRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    paddingHorizontal: 20,
    paddingTop: 12,
    paddingBottom: 14,
  },
  screenTitle: {
    fontSize: 22,
    fontFamily: "Inter_700Bold",
    color: Colors.light.text,
  },
  addBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    backgroundColor: Colors.light.primary,
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 10,
  },
  addBtnText: {
    fontSize: 14,
    fontFamily: "Inter_600SemiBold",
    color: "#fff",
  },
  categoryHeader: {
    fontSize: 15,
    fontFamily: "Inter_600SemiBold",
    color: Colors.light.textSecondary,
    paddingTop: 16,
    paddingBottom: 8,
  },
  card: {
    backgroundColor: Colors.light.surface,
    borderRadius: 14,
    padding: 16,
    marginBottom: 10,
    borderWidth: 1,
    borderColor: Colors.light.borderLight,
  },
  cardRow: {
    flexDirection: "row",
  },
  cardTitle: {
    fontSize: 16,
    fontFamily: "Inter_600SemiBold",
    color: Colors.light.text,
    marginBottom: 4,
  },
  cardDesc: {
    fontSize: 13,
    fontFamily: "Inter_400Regular",
    color: Colors.light.textSecondary,
    marginBottom: 6,
  },
  cardPrice: {
    fontSize: 14,
    fontFamily: "Inter_600SemiBold",
    color: Colors.light.primary,
    marginBottom: 2,
  },
  cardDuration: {
    fontSize: 12,
    fontFamily: "Inter_400Regular",
    color: Colors.light.textTertiary,
  },
  cardActions: {
    justifyContent: "flex-start",
    paddingLeft: 8,
  },
  cardButtons: {
    flexDirection: "row",
    justifyContent: "flex-end",
    gap: 8,
    marginTop: 10,
    borderTopWidth: 1,
    borderTopColor: Colors.light.borderLight,
    paddingTop: 10,
  },
  editBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 8,
    backgroundColor: Colors.light.primaryBg,
  },
  editBtnText: {
    fontSize: 13,
    fontFamily: "Inter_500Medium",
    color: Colors.light.primary,
  },
  deleteBtn: {
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 8,
    backgroundColor: Colors.light.dangerBg,
  },
  empty: {
    alignItems: "center",
    marginTop: 60,
    gap: 12,
  },
  emptyText: {
    fontSize: 15,
    fontFamily: "Inter_500Medium",
    color: Colors.light.textTertiary,
  },
  emptyBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    backgroundColor: Colors.light.primary,
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: 10,
    marginTop: 4,
  },
  emptyBtnText: {
    fontSize: 14,
    fontFamily: "Inter_600SemiBold",
    color: "#fff",
  },
});
