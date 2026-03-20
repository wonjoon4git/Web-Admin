import React, { useCallback, useEffect, useState } from "react";
import {
  ActivityIndicator,
  Image,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { router, useFocusEffect, useLocalSearchParams } from "expo-router";
import { Feather } from "@expo/vector-icons";
import { PngIcon } from "@/components/PngIcon";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { apiFetch } from "@/lib/api";
import { useAuth } from "@/contexts/AuthContext";
import { useNotification } from "@/contexts/NotificationContext";

const ILLUST_EMPTY = require("../../assets/images/illust-empty.png");

const PRIMARY = "#2DB25E";

type TopTab = "예약" | "문의";
type SubTab = "방문예정" | "방문완료" | "예약취소";

const STATUS_LABEL: Record<string, string> = {
  PENDING: "예약대기",
  CONFIRMED: "예약확정",
  COMPLETED: "방문완료",
  CANCELLED: "예약취소",
};

const STATUS_ACTIVE: Record<string, boolean> = {
  PENDING: false,
  CONFIRMED: true,
  COMPLETED: true,
  CANCELLED: false,
};

interface Reservation {
  id: number;
  status: string;
  scheduledAt: string | null;
  shopName: string | null;
  expertName: string | null;
  expertId: number | null;
  serviceTitle: string;
  expertProfileImageUrl: string | null;
  customerName: string;
  customerPhone: string | null;
  hasReview: boolean;
}

interface ChatRoom {
  id: number;
  expertId: number;
  expertName: string | null;
  shopName: string | null;
  lastMessage: string | null;
  lastMessageAt: string | null;
  userUnreadCount: number;
  expertProfileImageUrl: string | null;
}

function fmtDateTime(s: string | null | undefined): string {
  if (!s) return "—";
  const d = new Date(s);
  const days = ["일", "월", "화", "수", "목", "금", "토"];
  const yy = String(d.getFullYear()).slice(2);
  const mm = String(d.getMonth() + 1).padStart(2, "0");
  const dd = String(d.getDate()).padStart(2, "0");
  const day = days[d.getDay()];
  const hours = d.getHours();
  const mins = String(d.getMinutes()).padStart(2, "0");
  const ampm = hours < 12 ? "오전" : "오후";
  const h = hours % 12 || 12;
  return `${yy}.${mm}.${dd}(${day}) ${ampm} ${h}:${mins}`;
}

function fmtChatTime(s: string | null | undefined): string {
  if (!s) return "";
  const d = new Date(s);
  const hours = d.getHours();
  const mins = String(d.getMinutes()).padStart(2, "0");
  const ampm = hours < 12 ? "오전" : "오후";
  const h = hours % 12 || 12;
  return `${ampm} ${h}:${mins}`;
}

export default function ReservationsScreen() {
  const insets = useSafeAreaInsets();
  const { token } = useAuth();
  const params = useLocalSearchParams<{ subtab?: string }>();

  const { unreadCount } = useNotification();
  const [topTab, setTopTab] = useState<TopTab>("예약");
  const [subTab, setSubTab] = useState<SubTab>("방문예정");
  const [reservations, setReservations] = useState<Reservation[]>([]);
  const [chatRooms, setChatRooms] = useState<ChatRoom[]>([]);
  const [loading, setLoading] = useState(true);
  const [chatLoading, setChatLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const fetchReservations = useCallback(async () => {
    if (!token) { setReservations([]); setLoading(false); return; }
    try {
      const data = await apiFetch<{ reservations: Reservation[] }>("/my/reservations");
      setReservations(data.reservations || []);
    } catch { setReservations([]); } finally { setLoading(false); }
  }, [token]);

  const fetchChatRooms = useCallback(async () => {
    if (!token) { setChatRooms([]); setChatLoading(false); return; }
    try {
      const data = await apiFetch<{ chatRooms: ChatRoom[] }>("/chat/rooms");
      setChatRooms(data.chatRooms || []);
    } catch { setChatRooms([]); } finally { setChatLoading(false); }
  }, [token]);

  useFocusEffect(
    useCallback(() => {
      fetchReservations();
      fetchChatRooms();
    }, [fetchReservations, fetchChatRooms])
  );

  useEffect(() => {
    if (params.subtab === "cancelled") {
      setSubTab("예약취소");
    }
  }, [params.subtab]);

  const onRefresh = useCallback(async () => {
    setRefreshing(true);
    await Promise.all([fetchReservations(), fetchChatRooms()]);
    setRefreshing(false);
  }, [fetchReservations, fetchChatRooms]);

  const filtered = reservations.filter((r) => {
    if (subTab === "방문예정") return r.status === "PENDING" || r.status === "CONFIRMED";
    if (subTab === "방문완료") return r.status === "COMPLETED";
    return r.status === "CANCELLED";
  });

  if (!token) {
    return (
      <View style={[styles.root, { paddingTop: insets.top }]}>
        <View style={styles.header}>
          <Text style={styles.headerTitle}>마이수선</Text>
        </View>
        <View style={styles.center}>
          <Feather name="calendar" size={48} color="#CCC" />
          <Text style={styles.emptyTitle}>로그인이 필요합니다</Text>
          <Pressable style={styles.loginBtn} onPress={() => router.push("/login")}>
            <Text style={styles.loginBtnTxt}>로그인</Text>
          </Pressable>
        </View>
      </View>
    );
  }

  return (
    <View style={[styles.root, { paddingTop: insets.top }]}>
      {/* HEADER */}
      <View style={styles.header}>
        <Pressable style={styles.backBtn} onPress={() => router.back()} hitSlop={8}>
          <PngIcon name="arrow-left" size={22} color="#1A1A1A" />
        </Pressable>
        <Text style={styles.headerTitle}>마이수선</Text>
        <View style={styles.headerRight} />
      </View>

      {/* TOP TABS */}
      <View style={styles.tabRow}>
        {(["예약", "문의"] as TopTab[]).map((t) => (
          <Pressable
            key={t}
            style={styles.tabItem}
            onPress={() => setTopTab(t)}
          >
            <View style={{ flexDirection: "row", alignItems: "center", gap: 4 }}>
              <Text style={[styles.tabLabel, topTab === t && styles.tabLabelActive]}>
                {t === "예약" ? "나의 예약" : "문의"}
              </Text>
              {t === "문의" && unreadCount > 0 && topTab !== "문의" && (
                <View style={styles.tabBadgeDot} />
              )}
            </View>
            {topTab === t && <View style={styles.tabUnderline} />}
          </Pressable>
        ))}
      </View>

      {topTab === "예약" ? (
        <>
          {/* SUB-TAB CHIPS */}
          <View style={styles.chipWrap}>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chipRow}>
              {(["방문예정", "방문완료", "예약취소"] as SubTab[]).map((s) => (
                <Pressable
                  key={s}
                  style={[styles.chip, subTab === s && styles.chipActive]}
                  onPress={() => setSubTab(s)}
                >
                  <Text style={[styles.chipTxt, subTab === s && styles.chipTxtActive]}>{s}</Text>
                </Pressable>
              ))}
            </ScrollView>
          </View>

          <ScrollView
            showsVerticalScrollIndicator={false}
            refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={PRIMARY} />}
            contentContainerStyle={styles.listContent}
          >
            {loading ? (
              <ActivityIndicator color={PRIMARY} style={{ marginTop: 60 }} />
            ) : filtered.length === 0 ? (
              <View style={styles.center}>
                <Image source={ILLUST_EMPTY} style={styles.emptyIllust} resizeMode="contain" />
                <Text style={styles.emptyTitle}>예약 내역이 없습니다</Text>
              </View>
            ) : (
              filtered.map((r) => <ReservationCard key={r.id} r={r} />)
            )}
            <View style={{ height: 40 }} />
          </ScrollView>
        </>
      ) : (
        <ScrollView
          showsVerticalScrollIndicator={false}
          refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={PRIMARY} />}
          contentContainerStyle={styles.listContent}
        >
          {chatLoading ? (
            <ActivityIndicator color={PRIMARY} style={{ marginTop: 60 }} />
          ) : chatRooms.length === 0 ? (
            <View style={styles.center}>
              <Feather name="message-circle" size={44} color="#DDD" />
              <Text style={styles.emptyTitle}>채팅 내역이 없습니다</Text>
              <Text style={styles.emptySub}>전문가에게 문의하면 여기 표시됩니다</Text>
            </View>
          ) : (
            chatRooms.map((room) => (
              <Pressable
                key={room.id}
                style={styles.chatRow}
                onPress={() => router.push(`/chat/${room.id}`)}
              >
                <View style={styles.chatAvatar}>
                  {room.expertProfileImageUrl ? (
                    <Image source={{ uri: room.expertProfileImageUrl }} style={styles.chatAvatarImg} />
                  ) : (
                    <View style={[styles.chatAvatarImg, styles.chatAvatarPlaceholder]}>
                      <Feather name="user" size={20} color="#AAA" />
                    </View>
                  )}
                </View>
                <View style={styles.chatInfo}>
                  <View style={styles.chatTop}>
                    <Text style={styles.chatName} numberOfLines={1}>
                      {room.expertName ?? "전문가"}
                    </Text>
                    <Text style={styles.chatTime}>{fmtChatTime(room.lastMessageAt)}</Text>
                  </View>
                  <View style={styles.chatBottom}>
                    <Text style={styles.chatPreview} numberOfLines={1}>
                      {room.lastMessage ?? "대화를 시작해보세요"}
                    </Text>
                    {room.userUnreadCount > 0 && (
                      <View style={styles.unreadBadge}>
                        <Text style={styles.unreadTxt}>
                          {room.userUnreadCount > 9 ? "9+" : room.userUnreadCount}
                        </Text>
                      </View>
                    )}
                  </View>
                </View>
              </Pressable>
            ))
          )}
          <View style={{ height: 40 }} />
        </ScrollView>
      )}
    </View>
  );
}

function ReservationCard({ r }: { r: Reservation }) {
  const isActive = STATUS_ACTIVE[r.status] ?? false;
  const label = STATUS_LABEL[r.status] ?? r.status;
  const isCompleted = r.status === "COMPLETED";

  return (
    <Pressable
      style={styles.card}
      onPress={() => router.push(`/reservation/${r.id}`)}
    >
      {/* Badge row */}
      <View style={styles.cardBadgeRow}>
        <View style={[styles.statusBadge, isActive ? styles.statusBadgeActive : styles.statusBadgeInactive]}>
          <Text style={[styles.statusTxt, isActive ? styles.statusTxtActive : styles.statusTxtInactive]}>
            {label}
          </Text>
        </View>
        <Text style={styles.badgeDot}>·</Text>
        <Text style={styles.serviceTxt} numberOfLines={1}>{r.serviceTitle}</Text>
      </View>

      {/* Expert row */}
      <View style={styles.expertRow}>
        <View style={styles.expertAvatar}>
          {r.expertProfileImageUrl ? (
            <Image source={{ uri: r.expertProfileImageUrl }} style={styles.expertAvatarImg} />
          ) : (
            <View style={[styles.expertAvatarImg, styles.avatarPlaceholder]}>
              <Feather name="user" size={22} color="#CCC" />
            </View>
          )}
        </View>
        <View style={styles.expertInfo}>
          <Text style={styles.shopNameTxt}>{r.shopName ?? "—"}</Text>
          <Text style={styles.expertNameTxt}>{r.expertName ?? "—"} 전문가</Text>
          <Text style={styles.datetimeTxt}>{fmtDateTime(r.scheduledAt)}</Text>
        </View>
      </View>

      {/* 방문완료: review button */}
      {isCompleted && (
        r.hasReview ? (
          <View style={[styles.reviewBtn, styles.reviewBtnDone]}>
            <Feather name="check-circle" size={13} color="#AAA" />
            <Text style={[styles.reviewBtnTxt, styles.reviewBtnDoneTxt]}>리뷰 완료</Text>
          </View>
        ) : (
          <Pressable
            style={styles.reviewBtn}
            onPress={(e) => {
              e.stopPropagation?.();
              router.push({
                pathname: "/review",
                params: {
                  reservationId: String(r.id),
                  expertName: r.expertName ?? "",
                  shopName: r.shopName ?? "",
                },
              });
            }}
          >
            <Feather name="edit-2" size={13} color="#555" />
            <Text style={styles.reviewBtnTxt}>리뷰 작성하기</Text>
          </Pressable>
        )
      )}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: "#fff" },
  header: {
    flexDirection: "row",
    alignItems: "center",
    height: 52,
    paddingHorizontal: 16,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: "#E8E8E8",
  },
  backBtn: { width: 32, alignItems: "flex-start" },
  headerRight: { width: 32 },
  headerTitle: {
    flex: 1,
    textAlign: "center",
    fontSize: 17,
    fontWeight: "700",
    color: "#1A1A1A",
  },

  tabRow: {
    flexDirection: "row",
    borderBottomWidth: 1,
    borderBottomColor: "#EBEBEB",
  },
  tabItem: {
    flex: 1,
    alignItems: "center",
    paddingVertical: 12,
    position: "relative",
  },
  tabLabel: { fontSize: 14, fontWeight: "500", color: "#AAA" },
  tabLabelActive: { color: "#1A1A1A", fontWeight: "700" },
  tabBadgeDot: {
    width: 7, height: 7, borderRadius: 3.5,
    backgroundColor: "#FF3B30",
    marginTop: 1,
  },
  tabUnderline: {
    position: "absolute",
    bottom: 0,
    left: "10%",
    right: "10%",
    height: 2,
    borderRadius: 1,
    backgroundColor: PRIMARY,
  },

  chipWrap: { borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: "#EBEBEB" },
  chipRow: {
    paddingHorizontal: 16,
    paddingVertical: 10,
    gap: 8,
  },
  chip: {
    paddingHorizontal: 13,
    paddingVertical: 6,
    borderRadius: 20,
    backgroundColor: "#F0F1F3",
  },
  chipActive: { backgroundColor: PRIMARY },
  chipTxt: { fontSize: 13, fontWeight: "500", color: "#666" },
  chipTxtActive: { color: "#fff" },

  listContent: { paddingHorizontal: 16, paddingTop: 4, paddingBottom: 20 },

  card: {
    borderWidth: 1,
    borderColor: "#EBEBEB",
    borderRadius: 14,
    padding: 16,
    marginBottom: 12,
    backgroundColor: "#fff",
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.04,
    shadowRadius: 4,
    elevation: 1,
  },
  cardBadgeRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    marginBottom: 14,
  },
  statusBadge: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 20,
  },
  statusBadgeActive: { backgroundColor: PRIMARY },
  statusBadgeInactive: { backgroundColor: "#F0F1F3" },
  statusTxt: { fontSize: 12, fontWeight: "600" },
  statusTxtActive: { color: "#fff" },
  statusTxtInactive: { color: "#555" },
  badgeDot: { fontSize: 13, color: "#AAA" },
  serviceTxt: { fontSize: 13, color: "#555", flex: 1 },

  expertRow: { flexDirection: "row", alignItems: "center", gap: 14 },
  expertAvatar: {},
  expertAvatarImg: {
    width: 60,
    height: 60,
    borderRadius: 30,
    backgroundColor: "#E4E6EA",
  },
  avatarPlaceholder: { alignItems: "center", justifyContent: "center" },
  expertInfo: { flex: 1, gap: 2 },
  shopNameTxt: { fontSize: 12, color: "#999" },
  expertNameTxt: { fontSize: 16, fontWeight: "700", color: "#1A1A1A" },
  datetimeTxt: { fontSize: 13, color: "#777", marginTop: 2 },

  reviewBtn: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
    marginTop: 14,
    paddingVertical: 10,
    borderTopWidth: 1,
    borderTopColor: "#F0F1F3",
  },
  reviewBtnTxt: { fontSize: 14, fontWeight: "500", color: "#444" },
  reviewBtnDone: { backgroundColor: "#F8F9FA" },
  reviewBtnDoneTxt: { color: "#AAA", fontWeight: "400" },

  chatRow: {
    flexDirection: "row",
    alignItems: "center",
    paddingVertical: 14,
    borderBottomWidth: 1,
    borderBottomColor: "#F2F3F5",
    gap: 14,
  },
  chatAvatar: {},
  chatAvatarImg: { width: 52, height: 52, borderRadius: 26 },
  chatAvatarPlaceholder: {
    backgroundColor: "#E4E6EA",
    alignItems: "center",
    justifyContent: "center",
  },
  chatInfo: { flex: 1 },
  chatTop: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 4,
  },
  chatName: { fontSize: 15, fontWeight: "700", color: "#1A1A1A", flex: 1 },
  chatTime: { fontSize: 12, color: "#AAA", marginLeft: 8 },
  chatBottom: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  chatPreview: { fontSize: 14, color: "#777", flex: 1 },
  unreadBadge: {
    backgroundColor: PRIMARY,
    borderRadius: 12,
    minWidth: 22,
    height: 22,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 5,
    marginLeft: 8,
  },
  unreadTxt: { fontSize: 12, fontWeight: "700", color: "#fff" },

  center: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    padding: 48,
    gap: 12,
    minHeight: 300,
  },
  emptyIllust: { width: 140, height: 140, marginBottom: 8 },
  emptyTitle: { fontSize: 16, fontWeight: "600", color: "#888" },
  emptySub: { fontSize: 14, color: "#BBB" },
  loginBtn: {
    backgroundColor: PRIMARY,
    paddingHorizontal: 32,
    paddingVertical: 12,
    borderRadius: 10,
    marginTop: 8,
  },
  loginBtnTxt: { color: "#fff", fontWeight: "600", fontSize: 15 },
});
