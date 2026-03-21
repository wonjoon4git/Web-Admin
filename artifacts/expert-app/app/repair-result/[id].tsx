import React, { useCallback, useEffect, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  Image,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from "react-native";
import { useLocalSearchParams, useRouter } from "expo-router";
import { useAuth } from "../../contexts/AuthContext";

const PRIMARY = "#2DB25E";
const GRAY_BG = "#F5F5F5";
const BORDER = "#E0E0E0";
const TEXT_MAIN = "#111111";
const TEXT_SUB = "#888888";

interface Reservation {
  id: number;
  serviceTitle: string;
  customerName: string;
  customerPhone?: string;
  repairContent?: string;
  repairImageUrls?: string[];
}

export default function RepairResultScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const { token } = useAuth();
  const BASE_URL = `https://${process.env.EXPO_PUBLIC_DOMAIN}/api/app`;

  const [reservation, setReservation] = useState<Reservation | null>(null);
  const [loading, setLoading] = useState(true);
  const [serviceOpen, setServiceOpen] = useState(false);

  const fetchReservation = useCallback(async () => {
    if (!token) { setLoading(false); return; }
    try {
      const res = await fetch(`${BASE_URL}/expert/reservations/${id}`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (!res.ok) throw new Error("Not found");
      const data = await res.json();
      setReservation(data);
    } catch {
      Alert.alert("오류", "예약 정보를 불러올 수 없습니다.");
    } finally {
      setLoading(false);
    }
  }, [id, token, BASE_URL]);

  useEffect(() => { fetchReservation(); }, [fetchReservation]);

  const refresh = useCallback(() => { fetchReservation(); }, [fetchReservation]);

  if (loading) {
    return (
      <View style={styles.center}>
        <ActivityIndicator size="large" color={PRIMARY} />
      </View>
    );
  }

  const imageUrls: string[] = reservation?.repairImageUrls ?? [];

  return (
    <View style={styles.container}>
      <View style={styles.header}>
        <View style={{ width: 36 }} />
        <Text style={styles.headerTitle}>수선 완료</Text>
        <Pressable onPress={() => router.back()} hitSlop={8} style={styles.closeBtn}>
          <Text style={styles.closeText}>✕</Text>
        </Pressable>
      </View>

      <ScrollView contentContainerStyle={styles.body} showsVerticalScrollIndicator={false}>
        <Text style={styles.pageTitle}>수선 결과를 입력해주세요</Text>

        <View style={styles.card}>
          <TouchableOpacity
            style={styles.sectionRow}
            onPress={() => setServiceOpen((o) => !o)}
            activeOpacity={0.7}
          >
            <View style={styles.sectionLeft}>
              <Image
                source={require("../../assets/images/expert-icon-service.png")}
                style={styles.sectionIcon}
                resizeMode="contain"
              />
              <Text style={styles.sectionTitle}>요청 서비스</Text>
            </View>
            <Text style={styles.chevron}>{serviceOpen ? "▲" : "▼"}</Text>
          </TouchableOpacity>
          {serviceOpen && (
            <View style={styles.sectionContent}>
              <Text style={styles.sectionValue}>{reservation?.serviceTitle ?? "-"}</Text>
            </View>
          )}
        </View>

        <View style={styles.card}>
          <View style={styles.sectionRow}>
            <View style={styles.sectionLeft}>
              <Image
                source={require("../../assets/images/expert-icon-person.png")}
                style={styles.sectionIcon}
                resizeMode="contain"
              />
              <Text style={styles.sectionTitle}>예약자 정보</Text>
            </View>
          </View>
          <View style={styles.sectionContent}>
            <View style={styles.infoRow}>
              <Text style={styles.infoLabel}>예약자</Text>
              <Text style={styles.infoValue}>{reservation?.customerName ?? "-"}</Text>
            </View>
            {reservation?.customerPhone ? (
              <View style={styles.infoRow}>
                <Text style={styles.infoLabel}>연락처</Text>
                <Text style={styles.infoValue}>{reservation.customerPhone}</Text>
              </View>
            ) : null}
          </View>
        </View>

        <View style={styles.card}>
          <View style={styles.sectionRow}>
            <View style={styles.sectionLeft}>
              <Image
                source={require("../../assets/images/expert-icon-scissors.png")}
                style={styles.sectionIcon}
                resizeMode="contain"
              />
              <Text style={styles.sectionTitle}>수선 내용</Text>
            </View>
            <TouchableOpacity
              style={styles.editBtn}
              onPress={() => router.push(`/repair-content/${id}`)}
              activeOpacity={0.75}
            >
              <Text style={styles.editBtnText}>내용 수정</Text>
            </TouchableOpacity>
          </View>
          <View style={styles.sectionContent}>
            <Text style={styles.subLabel}>작업 내용</Text>
            {reservation?.repairContent ? (
              <Text style={styles.contentText}>{reservation.repairContent}</Text>
            ) : (
              <Text style={styles.emptyText}>아직 입력된 수선 내용이 없습니다.</Text>
            )}

            <Text style={[styles.subLabel, { marginTop: 16 }]}>수선 결과 사진</Text>
            {imageUrls.length > 0 ? (
              <View style={styles.imageGrid}>
                {imageUrls.map((url, idx) => (
                  <Image
                    key={url + idx}
                    source={{ uri: url }}
                    style={styles.thumbImage}
                    resizeMode="cover"
                  />
                ))}
              </View>
            ) : (
              <View style={styles.imageGrid}>
                {[0, 1, 2].map((i) => (
                  <View key={i} style={styles.thumbPlaceholder} />
                ))}
              </View>
            )}
          </View>
        </View>

        <View style={{ height: 40 }} />
      </ScrollView>
    </View>
  );
}

const THUMB = 100;

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: "#fff" },
  center: { flex: 1, alignItems: "center", justifyContent: "center" },
  header: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 16,
    paddingTop: 52,
    paddingBottom: 14,
    borderBottomWidth: 1,
    borderBottomColor: BORDER,
    backgroundColor: "#fff",
  },
  closeBtn: { width: 36, height: 36, alignItems: "center", justifyContent: "center" },
  closeText: { fontSize: 18, color: TEXT_MAIN },
  headerTitle: { fontSize: 17, fontWeight: "700", color: TEXT_MAIN },
  body: { padding: 20, gap: 12 },
  pageTitle: { fontSize: 20, fontWeight: "700", color: TEXT_MAIN, marginBottom: 8 },
  card: {
    backgroundColor: "#fff",
    borderRadius: 12,
    borderWidth: 1,
    borderColor: BORDER,
    overflow: "hidden",
  },
  sectionRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 16,
    paddingVertical: 16,
  },
  sectionLeft: { flexDirection: "row", alignItems: "center", gap: 10 },
  sectionIcon: { width: 22, height: 22 },
  sectionTitle: { fontSize: 15, fontWeight: "600", color: TEXT_MAIN },
  chevron: { fontSize: 12, color: TEXT_SUB },
  editBtn: {
    borderWidth: 1,
    borderColor: BORDER,
    borderRadius: 8,
    paddingHorizontal: 12,
    paddingVertical: 6,
    backgroundColor: "#fff",
  },
  editBtnText: { fontSize: 13, color: TEXT_MAIN },
  sectionContent: {
    paddingHorizontal: 16,
    paddingBottom: 16,
    gap: 4,
    borderTopWidth: 1,
    borderTopColor: GRAY_BG,
  },
  sectionValue: { fontSize: 14, color: TEXT_MAIN, paddingTop: 4 },
  infoRow: { flexDirection: "row", alignItems: "center", paddingTop: 6 },
  infoLabel: { fontSize: 14, color: TEXT_SUB, flex: 1 },
  infoValue: { fontSize: 14, color: TEXT_MAIN, textAlign: "right" },
  subLabel: { fontSize: 14, fontWeight: "600", color: TEXT_MAIN, marginTop: 8, marginBottom: 4 },
  contentText: { fontSize: 14, color: TEXT_MAIN, lineHeight: 22 },
  emptyText: { fontSize: 14, color: TEXT_SUB },
  imageGrid: { flexDirection: "row", flexWrap: "wrap", gap: 8, marginTop: 4 },
  thumbImage: { width: THUMB, height: THUMB, borderRadius: 8 },
  thumbPlaceholder: {
    width: THUMB,
    height: THUMB,
    borderRadius: 8,
    backgroundColor: GRAY_BG,
  },
});
