import React, { useCallback, useEffect, useRef, useState } from "react";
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
import { ms, hs, vs } from "@/lib/scale";
import { router, useFocusEffect, useLocalSearchParams } from "expo-router";
import { Feather } from "@expo/vector-icons";
import { useLoginModal } from "@/contexts/LoginModalContext";
import { PngIcon } from "@/components/PngIcon";

import { useSafeAreaInsets } from "react-native-safe-area-context";
import { TabHeader } from "@/components/TabHeader";

import { apiFetch } from "@/lib/api";
import { useAuth } from "@/contexts/AuthContext";
import { useNotification } from "@/contexts/NotificationContext";
import { LoginGate } from "@/components/LoginGate";
import { useResponsive, CONTENT_MAX_WIDTH } from "@/lib/responsive";
import { DesktopShell } from "@/components/desktop/DesktopShell";
import { DesktopPageHeader } from "@/components/desktop/DesktopPageHeader";
import { DesktopInlineChatPanel } from "@/components/desktop/DesktopInlineChatPanel";
import { D_TOKENS } from "@/lib/desktopStyles";

const ILLUST_EMPTY = require("../../assets/images/illust-empty.png");
const EXPERT_PLACEHOLDER = require("../../assets/images/icon-profile-placeholder.png");

const PRIMARY = "#2DB25E";

type TopTab = "예약" | "문의";
type SubTab = "예약신청" | "예약확정" | "예약취소";

const REPAIR_STEPS = ["방문전", "수거완료", "수리중", "수거대기", "수선완료"] as const;
type RepairStep = (typeof REPAIR_STEPS)[number];

interface Reservation {
  id: number;
  status: string;
  repairStep: RepairStep | null;
  scheduledAt: string | null;
  completionDate: string | null;
  shopName: string | null;
  expertName: string | null;
  expertId: number | null;
  serviceTitle: string;
  expertProfileImageUrl: string | null;
  customerName: string;
  customerPhone: string | null;
  hasReview: boolean;
  totalPrice: number | null;
  paymentRequestStatus: string | null;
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

function fmtDate(s: string | null | undefined): string {
  if (!s) return "—";
  const d = new Date(s);
  const mm = String(d.getMonth() + 1).padStart(2, "0");
  const dd = String(d.getDate()).padStart(2, "0");
  return `${d.getFullYear()}.${mm}.${dd}`;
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

function getStepIndex(step: RepairStep | null | undefined): number {
  if (!step) return 0;
  const idx = REPAIR_STEPS.indexOf(step as RepairStep);
  return idx === -1 ? 0 : idx;
}

function RepairProgressBar({ repairStep }: { repairStep: RepairStep | null }) {
  const currentIdx = getStepIndex(repairStep);
  const isCompleted = repairStep === "수선완료";

  return (
    <View style={prog.wrap}>
      <Text style={prog.title}>진행중인 수선은 아래 순서로 진행됩니다.</Text>
      <View style={prog.track}>
        {REPAIR_STEPS.map((step, i) => {
          const done = i <= currentIdx;
          const isLast = i === REPAIR_STEPS.length - 1;
          const isCurrent = i === currentIdx;
          return (
            <View key={step} style={prog.stepWrap}>
              {i > 0 && (
                <View style={[prog.lineHalfLeft, { backgroundColor: done ? PRIMARY : "#D4D4D4" }]} />
              )}
              {!isLast && (
                <View style={[prog.lineHalfRight, { backgroundColor: i < currentIdx ? PRIMARY : "#D4D4D4" }]} />
              )}
              <View
                style={[
                  prog.circle,
                  done
                    ? { backgroundColor: PRIMARY }
                    : { backgroundColor: "#D4D4D4" },
                ]}
              >
                {isLast && done ? (
                  <Feather name="check" size={12} color="#fff" />
                ) : (
                  <Text style={prog.circleNum}>{i + 1}</Text>
                )}
              </View>
              <Text
                style={[
                  prog.stepLabel,
                  isCurrent && { color: PRIMARY, fontWeight: "700" },
                ]}
                numberOfLines={1}
              >
                {step === "수거대기" ? "수거 대기" : step}
              </Text>
            </View>
          );
        })}
      </View>
    </View>
  );
}

export default function ReservationsScreen() {
  const insets = useSafeAreaInsets();
  const { token } = useAuth();
  const params = useLocalSearchParams<{ subtab?: string; tab?: string; chatRoomId?: string }>();
  const { isDesktop } = useResponsive();
  const { openLoginModal } = useLoginModal();

  const { chatUnreadCount } = useNotification();
  const [topTab, setTopTab] = useState<TopTab>("예약");
  const [subTab, setSubTab] = useState<SubTab>("예약신청");
  const [reservations, setReservations] = useState<Reservation[]>([]);
  const [chatRooms, setChatRooms] = useState<ChatRoom[]>([]);
  const [loading, setLoading] = useState(true);
  const [chatLoading, setChatLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [selectedReservationId, setSelectedReservationId] = useState<number | null>(null);
  const [selectedChatRoomId, setSelectedChatRoomId] = useState<number | null>(null);

  const [isFocused, setIsFocused] = useState(true);
  useFocusEffect(
    useCallback(() => {
      setIsFocused(true);
      return () => setIsFocused(false);
    }, [])
  );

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

  const chatPollRef = useRef<ReturnType<typeof setInterval> | null>(null);

  useFocusEffect(
    useCallback(() => {
      fetchReservations();
      fetchChatRooms();
      chatPollRef.current = setInterval(fetchChatRooms, 3000);
      return () => {
        if (chatPollRef.current) { clearInterval(chatPollRef.current); chatPollRef.current = null; }
      };
    }, [fetchReservations, fetchChatRooms])
  );

  useEffect(() => {
    if (params.subtab === "cancelled") {
      setSubTab("예약취소");
    }
  }, [params.subtab]);

  useEffect(() => {
    if (params.tab === "문의") {
      setTopTab("문의");
      setSelectedReservationId(null);
      if (params.chatRoomId) {
        setSelectedChatRoomId(Number(params.chatRoomId));
      }
    }
  }, [params.tab, params.chatRoomId]);

  const onRefresh = useCallback(async () => {
    setRefreshing(true);
    await Promise.all([fetchReservations(), fetchChatRooms()]);
    setRefreshing(false);
  }, [fetchReservations, fetchChatRooms]);

  const filtered = reservations.filter((r) => {
    if (subTab === "예약신청") return r.status === "PENDING";
    if (subTab === "예약확정")
      return r.status === "CONFIRMED" || r.status === "COMPLETED";
    return r.status === "CANCELLED";
  });

  if (isDesktop) {
    if (!token) {
      return (
        <DesktopShell isFocused={isFocused} backgroundColor="#F0F2F5" noPad scrollable={false}>
          <View style={dResLogin.wrap}>
            <View style={dResLogin.box}>
              <View style={dResLogin.iconWrap}><Feather name="scissors" size={28} color={PRIMARY} /></View>
              <Text style={dResLogin.title}>{"예약 내역을\n한곳에서 확인하세요"}</Text>
              <Text style={dResLogin.sub}>{"예약 현황, 진행 상태, 전문가와의\n채팅을 한 곳에서 관리할 수 있어요"}</Text>
              <Pressable style={dResLogin.btn} onPress={openLoginModal}>
                <Text style={dResLogin.btnTxt}>로그인하기</Text>
              </Pressable>
            </View>
          </View>
        </DesktopShell>
      );
    }

    const selectedRes = selectedReservationId != null ? reservations.find((r) => r.id === selectedReservationId) ?? null : null;

    return (
      <DesktopShell isFocused={isFocused} backgroundColor="#F0F2F5" noPad scrollable={false}>
        <View style={{ flex: 1 }}>
          {/* 페이지 헤더 */}
          <View style={dRes.pageHeaderArea}>
            <DesktopPageHeader
              noMargin
              icon="scissors"
              title="마이수선"
              subtitle="예약·문의·채팅 내역을 확인하세요"
            />
          </View>

          {/* 마스터-디테일 레이아웃 */}
          <View style={dRes.contentRow}>
        {/* LEFT CARD — 예약 목록 마스터 패널 */}
        <View style={dRes.sidebar}>
          {/* Sidebar header */}
          <View style={dRes.sidebarHeader}>
            {/* Top tabs: 예약 / 채팅 */}
            <View style={dRes.topTabRow}>
              {(["예약", "문의"] as TopTab[]).map((t, i) => (
                <React.Fragment key={t}>
                  {i > 0 && <View style={dRes.topTabDiv} />}
                  <Pressable
                    style={[dRes.topTab, topTab === t && dRes.topTabActive]}
                    onPress={() => { setTopTab(t); setSelectedReservationId(null); setSelectedChatRoomId(null); }}
                  >
                    <Text style={[dRes.topTabTxt, topTab === t && dRes.topTabTxtActive]}>
                      {t === "예약" ? "나의 예약" : "채팅 문의"}
                    </Text>
                    {t === "문의" && chatUnreadCount > 0 && (
                      <View style={dRes.tabBadgeCount}>
                        <Text style={dRes.tabBadgeCountTxt}>{chatUnreadCount > 99 ? "99+" : chatUnreadCount}</Text>
                      </View>
                    )}
                  </Pressable>
                </React.Fragment>
              ))}
            </View>

            {/* Sub-tab filter (예약 탭만) */}
            {topTab === "예약" && (
              <View style={dRes.subTabRow}>
                {(["예약신청", "예약확정", "예약취소"] as SubTab[]).map((s, i) => (
                  <React.Fragment key={s}>
                    {i > 0 && <View style={dRes.subTabDiv} />}
                    <Pressable
                      style={[dRes.subTab, subTab === s && dRes.subTabActive]}
                      onPress={() => { setSubTab(s); setSelectedReservationId(null); }}
                    >
                      <Text style={[dRes.subTabTxt, subTab === s && dRes.subTabTxtActive]}>{s}</Text>
                    </Pressable>
                  </React.Fragment>
                ))}
              </View>
            )}
          </View>

          {/* List */}
          <ScrollView
            showsVerticalScrollIndicator={false}
            refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={PRIMARY} />}
            contentContainerStyle={{ paddingVertical: 8 }}
          >
            {topTab === "예약" ? (
              loading ? (
                <ActivityIndicator color={PRIMARY} style={{ marginTop: 40 }} />
              ) : filtered.length === 0 ? (
                <View style={dRes.sidebarEmpty}>
                  <Image source={ILLUST_EMPTY} style={{ width: 80, height: 80 }} resizeMode="contain" />
                  <Text style={dRes.sidebarEmptyTitle}>예약 내역이 없습니다</Text>
                  <Text style={dRes.sidebarEmptySub}>전문가에게 예약을 신청해보세요</Text>
                </View>
              ) : (
                filtered.map((r) => {
                  const isActive = selectedReservationId === r.id;
                  const statusLabel = (() => {
                    if (r.status === "PENDING") return "예약대기";
                    if (r.status === "CONFIRMED") {
                      switch (r.repairStep) {
                        case "수선완료": return "수선완료";
                        case "수거완료": return "수거완료";
                        case "수리중": return "수리중";
                        case "수거대기": return "수거 대기";
                        default: return "방문전";
                      }
                    }
                    if (r.status === "COMPLETED") return "수선완료";
                    if (r.status === "CANCELLED") return "취소됨";
                    return r.status;
                  })();
                  const badgeActive = r.status === "CONFIRMED" || r.status === "COMPLETED";
                  return (
                    <Pressable
                      key={r.id}
                      style={[dRes.listItem, isActive && dRes.listItemActive]}
                      onPress={() => setSelectedReservationId(r.id)}
                    >
                      <Image
                        source={r.expertProfileImageUrl ? { uri: r.expertProfileImageUrl } : EXPERT_PLACEHOLDER}
                        style={dRes.listAvatar}
                        resizeMode="cover"
                      />
                      <View style={{ flex: 1, gap: 3 }}>
                        <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center" }}>
                          <Text style={dRes.listName} numberOfLines={1}>{r.shopName ?? "—"}</Text>
                          <View style={[dRes.listBadge, badgeActive ? dRes.listBadgeGreen : dRes.listBadgeGray]}>
                            <Text style={[dRes.listBadgeTxt, badgeActive ? dRes.listBadgeTxtGreen : dRes.listBadgeTxtGray]}>{statusLabel}</Text>
                          </View>
                        </View>
                        <Text style={dRes.listService} numberOfLines={1}>{r.serviceTitle}</Text>
                        <Text style={dRes.listDate}>{fmtDateTime(r.scheduledAt)}</Text>
                      </View>
                    </Pressable>
                  );
                })
              )
            ) : (
              chatLoading ? (
                <ActivityIndicator color={PRIMARY} style={{ marginTop: 40 }} />
              ) : chatRooms.length === 0 ? (
                <View style={dRes.sidebarEmpty}>
                  <Feather name="message-circle" size={40} color="#DDD" />
                  <Text style={dRes.sidebarEmptyTitle}>채팅 내역이 없습니다</Text>
                  <Text style={dRes.sidebarEmptySub}>전문가에게 문의하면 여기 표시됩니다</Text>
                </View>
              ) : (
                chatRooms.map((room) => (
                  <Pressable
                    key={room.id}
                    style={[dRes.listItem, selectedChatRoomId === room.id && dRes.listItemActive]}
                    onPress={() => setSelectedChatRoomId(room.id)}
                  >
                    <Image
                      source={room.expertProfileImageUrl ? { uri: room.expertProfileImageUrl } : EXPERT_PLACEHOLDER}
                      style={dRes.listAvatar}
                      resizeMode="cover"
                    />
                    <View style={{ flex: 1, gap: 3 }}>
                      <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center" }}>
                        <Text style={[dRes.listName, room.userUnreadCount > 0 && dRes.listNameUnread]} numberOfLines={1}>{room.expertName ?? "전문가"}</Text>
                        <View style={{ flexDirection: "row", alignItems: "center", gap: 5 }}>
                          {room.userUnreadCount > 0 && (
                            <View style={dRes.unreadBadge}>
                              <Text style={dRes.unreadTxt}>{room.userUnreadCount > 99 ? "99+" : room.userUnreadCount}</Text>
                            </View>
                          )}
                          <Text style={dRes.listDate}>{fmtChatTime(room.lastMessageAt)}</Text>
                        </View>
                      </View>
                      <Text style={dRes.listService} numberOfLines={1}>{room.shopName ?? "수선집"}</Text>
                      <Text style={[dRes.listPreview, room.userUnreadCount > 0 && dRes.listPreviewUnread]} numberOfLines={1}>{room.lastMessage ?? "대화를 시작해보세요"}</Text>
                    </View>
                  </Pressable>
                ))
              )
            )}
          </ScrollView>
        </View>

        {/* RIGHT DETAIL CARD */}
        <View style={dRes.detailPanel}>
          {topTab === "문의" && selectedChatRoomId != null ? (
            <DesktopInlineChatPanel chatRoomId={selectedChatRoomId} />
          ) : selectedRes != null ? (
            <>
              {/* Detail panel header — fixed, outside scroll */}
              <View style={dRes.detailHeader}>
                <Image
                  source={selectedRes.expertProfileImageUrl ? { uri: selectedRes.expertProfileImageUrl } : EXPERT_PLACEHOLDER}
                  style={dRes.detailAvatar}
                  resizeMode="cover"
                />
                <View style={{ flex: 1 }}>
                  <Text style={dRes.detailShopName}>{selectedRes.shopName ?? "—"}</Text>
                  <Text style={dRes.detailExpertName}>{selectedRes.expertName ?? "—"} 전문가</Text>
                </View>
                <Pressable style={dRes.detailLinkBtn} onPress={() => router.push(`/reservation/${selectedRes.id}`)}>
                  <Text style={dRes.detailLinkTxt}>상세 보기</Text>
                  <Feather name="external-link" size={13} color={PRIMARY} />
                </Pressable>
              </View>

              <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={dRes.detailContent}>
              {/* Service info */}
              <View style={dRes.detailCard}>
                <View style={dRes.detailRow}>
                  <Text style={dRes.detailLabel}>서비스</Text>
                  <Text style={dRes.detailValue}>{selectedRes.serviceTitle}</Text>
                </View>
                <View style={dRes.detailDivider} />
                <View style={dRes.detailRow}>
                  <Text style={dRes.detailLabel}>예약 일시</Text>
                  <Text style={dRes.detailValue}>{fmtDateTime(selectedRes.scheduledAt)}</Text>
                </View>
                {selectedRes.totalPrice != null && (
                  <>
                    <View style={dRes.detailDivider} />
                    <View style={dRes.detailRow}>
                      <Text style={dRes.detailLabel}>결제 금액</Text>
                      <Text style={[dRes.detailValue, { color: PRIMARY, fontWeight: "700" }]}>{selectedRes.totalPrice.toLocaleString("ko-KR")}원</Text>
                    </View>
                  </>
                )}
                {selectedRes.completionDate && (
                  <>
                    <View style={dRes.detailDivider} />
                    <View style={dRes.detailRow}>
                      <Text style={dRes.detailLabel}>완료 예정일</Text>
                      <Text style={dRes.detailValue}>{fmtDate(selectedRes.completionDate)}</Text>
                    </View>
                  </>
                )}
              </View>

              {/* Progress bar */}
              {(selectedRes.status === "CONFIRMED" && selectedRes.repairStep !== "수선완료") && (
                <View style={dRes.detailSection}>
                  <Text style={dRes.detailSectionTitle}>수선 진행 상태</Text>
                  <RepairProgressBar repairStep={selectedRes.repairStep} />
                </View>
              )}

              {/* Payment banner */}
              {selectedRes.paymentRequestStatus === "PENDING" && (
                <Pressable style={dRes.payBanner} onPress={() => router.push(`/reservation/${selectedRes.id}`)}>
                  <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
                    <Feather name="credit-card" size={15} color="#E65100" />
                    <Text style={dRes.payBannerTxt}>결제 요청이 도착했습니다</Text>
                  </View>
                  <Feather name="chevron-right" size={15} color="#E65100" />
                </Pressable>
              )}
              {selectedRes.paymentRequestStatus === "PAID" && (
                <View style={dRes.payPaidBanner}>
                  <Feather name="check-circle" size={15} color={PRIMARY} />
                  <Text style={dRes.payPaidTxt}>결제 완료 · 에스크로 보관중</Text>
                </View>
              )}

              {/* Review button */}
              {(selectedRes.status === "COMPLETED" || selectedRes.repairStep === "수선완료") && (
                <View style={dRes.detailSection}>
                  {selectedRes.hasReview ? (
                    <View style={dRes.reviewDone}>
                      <Feather name="check-circle" size={14} color="#AAA" />
                      <Text style={dRes.reviewDoneTxt}>리뷰 작성 완료</Text>
                    </View>
                  ) : (
                    <Pressable
                      style={dRes.reviewBtn}
                      onPress={() => router.push({
                        pathname: "/review",
                        params: {
                          reservationId: String(selectedRes.id),
                          expertName: selectedRes.expertName ?? "",
                          shopName: selectedRes.shopName ?? "",
                          totalPrice: selectedRes.totalPrice != null ? String(selectedRes.totalPrice) : "",
                        },
                      })}
                    >
                      <Feather name="edit-2" size={14} color="#fff" />
                      <Text style={dRes.reviewBtnTxt}>리뷰 작성하기</Text>
                    </Pressable>
                  )}
                </View>
              )}
              </ScrollView>
            </>
          ) : (
            <View style={dRes.detailEmpty}>
              {topTab === "문의" ? (
                <>
                  <View style={dRes.detailEmptyIcon}>
                    <Feather name="message-circle" size={32} color="#D1D5DB" />
                  </View>
                  <Text style={dRes.detailEmptyTitle}>채팅을 선택하세요</Text>
                  <Text style={dRes.detailEmptySub}>왼쪽 목록에서 채팅방을 선택하면{"\n"}대화 내용을 확인할 수 있어요</Text>
                </>
              ) : (
                <>
                  <View style={dRes.detailEmptyIcon}>
                    <Feather name="clipboard" size={32} color="#D1D5DB" />
                  </View>
                  <Text style={dRes.detailEmptyTitle}>예약을 선택하세요</Text>
                  <Text style={dRes.detailEmptySub}>왼쪽 목록에서 예약을 선택하면{"\n"}상세 내역을 확인할 수 있어요</Text>
                </>
              )}
            </View>
          )}
        </View>
          </View>
        </View>
      </DesktopShell>
    );
  }

  if (!token) {
    return (
      <View style={[styles.root, { paddingTop: insets.top }]}>
        <TabHeader title="마이수선" />
        <LoginGate
          iconName="calendar"
          title={"로그인하고 예약 내역을\n확인해보세요"}
          subtitle={"예약 현황, 수선 진행 상태, 전문가와의\n채팅을 한 곳에서 관리할 수 있어요"}
          features={[
            { icon: "calendar", text: "예약신청·확정·취소 내역 확인" },
            { icon: "activity", text: "수선 진행 단계 실시간 추적" },
            { icon: "message-circle", text: "전문가와 1:1 채팅 문의" },
          ]}
        />
      </View>
    );
  }

  return (
    <View style={[styles.root, { paddingTop: insets.top }]}>
      {/* HEADER */}
      <TabHeader title="마이수선" />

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
              {t === "문의" && chatUnreadCount > 0 && topTab !== "문의" && (
                <View style={styles.tabBadgeCount}>
                  <Text style={styles.tabBadgeCountTxt}>{chatUnreadCount > 99 ? "99+" : chatUnreadCount}</Text>
                </View>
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
              {(["예약신청", "예약확정", "예약취소"] as SubTab[]).map((s) => (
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
                  <Image
                    source={room.expertProfileImageUrl ? { uri: room.expertProfileImageUrl } : EXPERT_PLACEHOLDER}
                    style={styles.chatAvatarImg}
                    resizeMode="cover"
                  />
                </View>
                <View style={styles.chatInfo}>
                  <View style={styles.chatTop}>
                    <Text style={[styles.chatName, room.userUnreadCount > 0 && styles.chatNameUnread]} numberOfLines={1}>
                      {room.expertName ?? "전문가"}
                    </Text>
                    <View style={{ flexDirection: "row", alignItems: "center", gap: hs(5) }}>
                      {room.userUnreadCount > 0 && (
                        <View style={styles.unreadBadge}>
                          <Text style={styles.unreadTxt}>
                            {room.userUnreadCount > 99 ? "99+" : room.userUnreadCount}
                          </Text>
                        </View>
                      )}
                      <Text style={styles.chatTime}>{fmtChatTime(room.lastMessageAt)}</Text>
                    </View>
                  </View>
                  <Text style={[styles.chatPreview, room.userUnreadCount > 0 && styles.chatPreviewUnread]} numberOfLines={1}>
                    {room.lastMessage ?? "대화를 시작해보세요"}
                  </Text>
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
  const isStepCompleted = r.repairStep === "수선완료";
  const isInProgress = r.status === "CONFIRMED" && !isStepCompleted;
  const isCompleted  = r.status === "COMPLETED" || isStepCompleted;

  const statusLabel = (() => {
    if (r.status === "PENDING")    return "예약대기";
    if (r.status === "CONFIRMED") {
      switch (r.repairStep) {
        case "수선완료": return "수선완료";
        case "수거완료": return "수거완료";
        case "수리중":   return "수리중";
        case "수거대기": return "수거 대기";
        default:         return "방문전";
      }
    }
    if (r.status === "COMPLETED")  return "수선완료";
    if (r.status === "CANCELLED")  return "예약취소";
    return r.status;
  })();

  const badgeActive = r.status === "CONFIRMED" || r.status === "COMPLETED";

  return (
    <Pressable
      style={styles.card}
      onPress={() => router.push(`/reservation/${r.id}`)}
    >
      {/* Badge row */}
      <View style={styles.cardBadgeRow}>
        <View style={[styles.statusBadge, badgeActive ? styles.statusBadgeActive : styles.statusBadgeInactive]}>
          <Text style={[styles.statusTxt, badgeActive ? styles.statusTxtActive : styles.statusTxtInactive]}>
            {statusLabel}
          </Text>
        </View>
        <Text style={styles.badgeDot}>·</Text>
        <Text style={styles.serviceTxt} numberOfLines={1}>{r.serviceTitle}</Text>
      </View>

      {/* Expert row */}
      <View style={styles.expertRow}>
        <View style={styles.expertAvatar}>
          <Image
            source={r.expertProfileImageUrl ? { uri: r.expertProfileImageUrl } : EXPERT_PLACEHOLDER}
            style={styles.expertAvatarImg}
            resizeMode="cover"
          />
        </View>
        <View style={styles.expertInfo}>
          <Text style={styles.shopNameTxt}>{r.shopName ?? "—"}</Text>
          <Text style={styles.expertNameTxt}>{r.expertName ?? "—"} 전문가</Text>
          <Text style={styles.datetimeTxt}>{fmtDateTime(r.scheduledAt)}</Text>
        </View>
      </View>

      {isInProgress && (
        <View style={styles.progressSection}>
          <RepairProgressBar repairStep={r.repairStep} />
          {r.completionDate && (
            <View style={styles.completionDateRow}>
              <Feather name="calendar" size={13} color={PRIMARY} />
              <Text style={styles.completionDateLabel}>수선 완료 예정일</Text>
              <Text style={styles.completionDateValue}>{fmtDate(r.completionDate)}</Text>
            </View>
          )}
          {r.paymentRequestStatus === "PENDING" && (
            <Pressable
              style={styles.payBanner}
              onPress={(e) => { e.stopPropagation?.(); router.push(`/reservation/${r.id}`); }}
            >
              <View style={styles.payBannerLeft}>
                <Feather name="credit-card" size={14} color="#E65100" />
                <Text style={styles.payBannerText}>결제 요청이 도착했습니다</Text>
              </View>
              <Feather name="chevron-right" size={14} color="#E65100" />
            </Pressable>
          )}
          {r.paymentRequestStatus === "PAID" && (
            <View style={styles.payHeldBanner}>
              <Feather name="check-circle" size={14} color={PRIMARY} />
              <Text style={styles.payHeldBannerText}>결제 완료 · 에스크로 보관중</Text>
            </View>
          )}
        </View>
      )}

      {isCompleted && (
        <>
          {r.completionDate && (
            <View style={[styles.completionDateRow, { marginTop: 14, paddingTop: 14, borderTopWidth: 1, borderTopColor: "#F0F1F3" }]}>
              <Feather name="calendar" size={13} color="#888" />
              <Text style={[styles.completionDateLabel, { color: "#888" }]}>수선 완료일</Text>
              <Text style={[styles.completionDateValue, { color: "#555" }]}>{fmtDate(r.completionDate)}</Text>
            </View>
          )}
          {r.hasReview ? (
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
                    totalPrice: r.totalPrice != null ? String(r.totalPrice) : "",
                  },
                });
              }}
            >
              <Feather name="edit-2" size={13} color="#555" />
              <Text style={styles.reviewBtnTxt}>리뷰 작성하기</Text>
            </Pressable>
          )}
        </>
      )}
    </Pressable>
  );
}

const dRes = StyleSheet.create({
  /* ── 페이지 헤더 영역 ── */
  pageHeaderArea: {
    maxWidth: CONTENT_MAX_WIDTH,
    alignSelf: "center",
    width: "100%",
    paddingHorizontal: 48,
    paddingTop: 40,
    paddingBottom: 28,
  },

  /* ── 컨텐츠 행 ── */
  contentRow: {
    flex: 1,
    flexDirection: "row",
    maxWidth: CONTENT_MAX_WIDTH,
    alignSelf: "center",
    width: "100%",
    paddingHorizontal: 48,
    paddingBottom: 32,
    gap: 20,
  },

  /* ── LEFT CARD ── */
  sidebar: {
    width: 380,
    flexShrink: 0,
    backgroundColor: "#fff",
    borderRadius: 16,
    borderWidth: 1,
    borderColor: "#E4E7EC",
    overflow: "hidden",
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.06,
    shadowRadius: 8,
    elevation: 2,
  },
  sidebarHeader: {
    paddingHorizontal: 20,
    paddingTop: 16,
    paddingBottom: 12,
    borderBottomWidth: 1,
    borderBottomColor: "#F0F2F5",
    gap: 12,
  },

  topTabRow: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#F3F4F6",
    borderRadius: 10,
    padding: 3,
  },
  topTabDiv: { width: 1, height: 14, backgroundColor: "#E4E7EC", marginHorizontal: 2 },
  topTab: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    paddingVertical: 7,
    borderRadius: 8,
    gap: 5,
  },
  topTabActive: { backgroundColor: "#fff", shadowColor: "#000", shadowOffset: { width: 0, height: 1 }, shadowOpacity: 0.07, shadowRadius: 3 },
  topTabTxt: { fontSize: 13, fontWeight: "500", color: "#6B7280" },
  topTabTxtActive: { fontSize: 13, fontWeight: "700", color: "#111827" },
  tabBadgeCount: {
    backgroundColor: "#FF3B30",
    borderRadius: 10,
    minWidth: 18,
    height: 18,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 4,
    marginLeft: 4,
  },
  tabBadgeCountTxt: { fontSize: 11, fontWeight: "700", color: "#fff" },

  subTabRow: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#F9FAFB",
    borderRadius: 8,
    borderWidth: 1,
    borderColor: "#E4E7EC",
    padding: 3,
  },
  subTabDiv: { width: 1, height: 12, backgroundColor: "#E4E7EC", marginHorizontal: 2 },
  subTab: { flex: 1, alignItems: "center", paddingVertical: 5, borderRadius: 6 },
  subTabActive: { backgroundColor: "#fff", shadowColor: "#000", shadowOffset: { width: 0, height: 1 }, shadowOpacity: 0.06, shadowRadius: 3 },
  subTabTxt: { fontSize: 12, fontWeight: "500", color: "#9CA3AF" },
  subTabTxtActive: { color: "#111827", fontWeight: "700" },

  /* List items */
  listItem: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    paddingHorizontal: 16,
    paddingVertical: 14,
    borderBottomWidth: 1,
    borderBottomColor: "#F5F6F8",
  },
  listItemActive: { backgroundColor: "#F0FAF4" },
  listAvatar: { width: 46, height: 46, borderRadius: 23, backgroundColor: "#E4E6EA", flexShrink: 0 },
  listName: { fontSize: 14, fontWeight: "600", color: "#374151", flex: 1 },
  listNameUnread: { fontWeight: "700", color: "#111827" },
  listService: { fontSize: 12, color: "#6B7280" },
  listDate: { fontSize: 11, color: "#9CA3AF" },
  listPreview: { fontSize: 12, color: "#9CA3AF" },
  listPreviewUnread: { color: "#374151", fontWeight: "600" },
  listBadge: { borderRadius: 10, paddingHorizontal: 8, paddingVertical: 2 },
  listBadgeGreen: { backgroundColor: "#D1FAE5" },
  listBadgeGray: { backgroundColor: "#F3F4F6" },
  listBadgeTxt: { fontSize: 11, fontWeight: "700" },
  listBadgeTxtGreen: { color: "#059669" },
  listBadgeTxtGray: { color: "#6B7280" },
  unreadBadge: {
    backgroundColor: "#FF3B30",
    borderRadius: 10,
    minWidth: 20,
    height: 20,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 5,
  },
  unreadTxt: { fontSize: 11, fontWeight: "700", color: "#fff" },

  sidebarEmpty: { alignItems: "center", paddingVertical: 60, gap: 12 },
  sidebarEmptyTitle: { fontSize: 15, fontWeight: "600", color: "#9CA3AF" },
  sidebarEmptySub: { fontSize: 13, color: "#C0C2C6", textAlign: "center" },

  /* ── RIGHT DETAIL CARD ── */
  detailPanel: {
    flex: 1,
    backgroundColor: "#fff",
    borderRadius: 16,
    borderWidth: 1,
    borderColor: "#E4E7EC",
    overflow: "hidden",
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.06,
    shadowRadius: 8,
    elevation: 2,
  },
  detailContent: {
    padding: 28,
    gap: 20,
    paddingBottom: 40,
  },
  detailHeader: {
    flexDirection: "row",
    alignItems: "center",
    gap: 16,
    paddingHorizontal: 24,
    paddingVertical: 20,
    borderBottomWidth: 1,
    borderBottomColor: "#F0F2F5",
    backgroundColor: "#fff",
  },
  detailAvatar: { width: 56, height: 56, borderRadius: 28, backgroundColor: "#E4E6EA", flexShrink: 0 },
  detailShopName: { fontSize: 18, fontWeight: "800", color: "#111827", letterSpacing: -0.3 },
  detailExpertName: { fontSize: 14, color: "#6B7280", marginTop: 3 },
  detailLinkBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
    paddingHorizontal: 14,
    paddingVertical: 8,
    backgroundColor: "#F0FDF4",
    borderRadius: 10,
    borderWidth: 1,
    borderColor: "#86EFAC",
  },
  detailLinkTxt: { fontSize: 13, color: PRIMARY, fontWeight: "600" },

  detailCard: {
    backgroundColor: "#fff",
    borderRadius: 16,
    borderWidth: 1,
    borderColor: "#E4E7EC",
    overflow: "hidden",
  },
  detailRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    paddingHorizontal: 20,
    paddingVertical: 14,
  },
  detailLabel: { fontSize: 13, color: "#6B7280" },
  detailValue: { fontSize: 14, fontWeight: "600", color: "#111827", textAlign: "right", flex: 1, marginLeft: 12 },
  detailDivider: { height: 1, backgroundColor: "#F0F2F5", marginHorizontal: 0 },

  detailSection: { gap: 10 },
  detailSectionTitle: { fontSize: 14, fontWeight: "700", color: "#374151" },

  payBanner: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    backgroundColor: "#FFF7ED",
    borderRadius: 14,
    paddingHorizontal: 18,
    paddingVertical: 14,
    borderWidth: 1,
    borderColor: "#FED7AA",
  },
  payBannerTxt: { fontSize: 14, fontWeight: "600", color: "#E65100" },
  payPaidBanner: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    backgroundColor: "#F0FDF4",
    borderRadius: 14,
    paddingHorizontal: 18,
    paddingVertical: 14,
    borderWidth: 1,
    borderColor: "#86EFAC",
  },
  payPaidTxt: { fontSize: 14, fontWeight: "600", color: PRIMARY },

  reviewBtn: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    backgroundColor: PRIMARY,
    borderRadius: 12,
    paddingVertical: 14,
  },
  reviewBtnTxt: { fontSize: 15, fontWeight: "700", color: "#fff" },
  reviewDone: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    backgroundColor: "#F9FAFB",
    borderRadius: 12,
    paddingVertical: 14,
    borderWidth: 1,
    borderColor: "#E5E7EB",
  },
  reviewDoneTxt: { fontSize: 14, color: "#AAA" },

  detailEmpty: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    gap: 16,
  },
  detailEmptyIcon: {
    width: 80,
    height: 80,
    borderRadius: 24,
    backgroundColor: "#F9FAFB",
    borderWidth: 1,
    borderColor: "#E5E7EB",
    alignItems: "center",
    justifyContent: "center",
  },
  detailEmptyTitle: { fontSize: 18, fontWeight: "600", color: "#9CA3AF" },
  detailEmptySub: { fontSize: 14, color: "#C0C2C6", textAlign: "center", lineHeight: 22 },

  loginWrap: { flex: 1, alignItems: "center", justifyContent: "center", padding: 24 },
  loginBox: {
    alignItems: "center",
    gap: 14,
    backgroundColor: D_TOKENS.cardBg,
    borderRadius: 20,
    padding: 48,
    maxWidth: 480,
    width: "100%",
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.07,
    shadowRadius: 16,
    elevation: 4,
  },
  loginTitle: { fontSize: 20, fontWeight: "700", color: "#1A1A1A", textAlign: "center", lineHeight: 30 },
  loginSub: { fontSize: 14, color: "#888", textAlign: "center", lineHeight: 22 },
  loginBtn: { backgroundColor: PRIMARY, paddingHorizontal: 48, paddingVertical: 13, borderRadius: 10, marginTop: 8 },
  loginBtnTxt: { color: "#fff", fontWeight: "700", fontSize: 15 },
});

const prog = StyleSheet.create({
  wrap: {
    backgroundColor: "#F0FAF4",
    borderRadius: 12,
    padding: 14,
    marginTop: 14,
  },
  title: {
    fontSize: 13,
    fontWeight: "600",
    color: "#1A1A1A",
    marginBottom: 14,
  },
  track: {
    flexDirection: "row",
    alignItems: "flex-start",
    justifyContent: "space-between",
  },
  stepWrap: {
    flex: 1,
    alignItems: "center",
    position: "relative",
  },
  lineHalfLeft: {
    position: "absolute",
    top: 12,
    left: 0,
    right: "50%",
    height: 2,
    marginRight: 14,
  },
  lineHalfRight: {
    position: "absolute",
    top: 12,
    left: "50%",
    right: 0,
    height: 2,
    marginLeft: 14,
  },
  circle: {
    width: 26,
    height: 26,
    borderRadius: 13,
    alignItems: "center",
    justifyContent: "center",
    zIndex: 1,
  },
  circleNum: {
    fontSize: 11,
    fontWeight: "700",
    color: "#fff",
  },
  stepLabel: {
    fontSize: 10,
    fontWeight: "500",
    color: "#999",
    marginTop: 5,
    textAlign: "center",
  },
});

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: "#fff" },
  header: {
    flexDirection: "row",
    alignItems: "center",
    height: vs(52),
    paddingHorizontal: hs(16),
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: "#E8E8E8",
  },
  backBtn: { width: hs(32), alignItems: "flex-start" },
  headerRight: { width: hs(32) },
  headerTitle: {
    flex: 1,
    textAlign: "center",
    fontSize: ms(17),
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
    paddingVertical: vs(12),
    position: "relative",
  },
  tabLabel: { fontSize: ms(14), fontWeight: "500", color: "#AAA" },
  tabLabelActive: { color: "#1A1A1A", fontWeight: "700" },
  tabBadgeCount: {
    backgroundColor: "#FF3B30",
    borderRadius: hs(10),
    minWidth: hs(18),
    height: hs(18),
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: hs(4),
  },
  tabBadgeCountTxt: { fontSize: ms(11), fontWeight: "700", color: "#fff" },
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
    paddingHorizontal: hs(16),
    paddingVertical: vs(10),
    gap: hs(8),
  },
  chip: {
    paddingHorizontal: hs(13),
    paddingVertical: vs(6),
    borderRadius: hs(20),
    backgroundColor: "#F0F1F3",
  },
  chipActive: { backgroundColor: PRIMARY },
  chipTxt: { fontSize: ms(13), fontWeight: "500", color: "#666" },
  chipTxtActive: { color: "#fff" },

  listContent: { paddingHorizontal: hs(16), paddingTop: vs(4), paddingBottom: vs(20) },

  card: {
    borderWidth: 1,
    borderColor: "#EBEBEB",
    borderRadius: hs(14),
    padding: hs(16),
    marginBottom: vs(12),
    marginTop: vs(8),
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
    gap: hs(6),
    marginBottom: vs(14),
  },
  statusBadge: {
    paddingHorizontal: hs(10),
    paddingVertical: vs(4),
    borderRadius: hs(20),
  },
  statusBadgeActive: { backgroundColor: PRIMARY },
  statusBadgeInactive: { backgroundColor: "#F0F1F3" },
  statusTxt: { fontSize: ms(12), fontWeight: "600" },
  statusTxtActive: { color: "#fff" },
  statusTxtInactive: { color: "#555" },
  badgeDot: { fontSize: ms(13), color: "#AAA" },
  serviceTxt: { fontSize: ms(13), color: "#555", flex: 1 },

  expertRow: { flexDirection: "row", alignItems: "center", gap: hs(14) },
  expertAvatar: {},
  expertAvatarImg: {
    width: hs(60),
    height: hs(60),
    borderRadius: hs(30),
    backgroundColor: "#E4E6EA",
  },
  expertInfo: { flex: 1, gap: vs(2) },
  shopNameTxt: { fontSize: ms(12), color: "#999" },
  expertNameTxt: { fontSize: ms(16), fontWeight: "700", color: "#1A1A1A" },
  datetimeTxt: { fontSize: ms(13), color: "#777", marginTop: vs(2) },

  progressSection: {},

  completionDateRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: hs(6),
    marginTop: vs(10),
    paddingHorizontal: hs(2),
  },
  completionDateLabel: {
    fontSize: ms(12),
    color: "#444",
    fontWeight: "500",
  },
  completionDateValue: {
    fontSize: ms(12),
    fontWeight: "700",
    color: PRIMARY,
    marginLeft: "auto",
  },

  reviewBtn: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: hs(6),
    marginTop: vs(14),
    paddingVertical: vs(10),
    borderTopWidth: 1,
    borderTopColor: "#F0F1F3",
  },
  reviewBtnTxt: { fontSize: ms(14), fontWeight: "500", color: "#444" },
  reviewBtnDone: { backgroundColor: "#F8F9FA" },
  reviewBtnDoneTxt: { color: "#AAA", fontWeight: "400" },

  payBanner: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    backgroundColor: "#FFF3E0",
    borderRadius: hs(8),
    paddingHorizontal: hs(12),
    paddingVertical: vs(10),
    marginTop: vs(10),
  },
  payBannerLeft: { flexDirection: "row", alignItems: "center", gap: hs(6) },
  payBannerText: { fontSize: ms(13), fontWeight: "600", color: "#E65100" },
  payHeldBanner: {
    flexDirection: "row",
    alignItems: "center",
    gap: hs(6),
    backgroundColor: "#E8F7EE",
    borderRadius: hs(8),
    paddingHorizontal: hs(12),
    paddingVertical: vs(10),
    marginTop: vs(10),
  },
  payHeldBannerText: { fontSize: ms(13), fontWeight: "600", color: PRIMARY },

  chatRow: {
    flexDirection: "row",
    alignItems: "center",
    paddingVertical: vs(14),
    borderBottomWidth: 1,
    borderBottomColor: "#F2F3F5",
    gap: hs(14),
  },
  chatAvatar: {},
  chatAvatarImg: { width: hs(52), height: hs(52), borderRadius: hs(26) },
  chatInfo: { flex: 1 },
  chatTop: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: vs(4),
  },
  chatName: { fontSize: ms(15), fontWeight: "600", color: "#333", flex: 1 },
  chatNameUnread: { fontWeight: "700", color: "#1A1A1A" },
  chatTime: { fontSize: ms(12), color: "#BBB" },
  chatPreview: { fontSize: ms(13), color: "#999", marginTop: vs(3) },
  chatPreviewUnread: { color: "#555", fontWeight: "600" },
  unreadBadge: {
    backgroundColor: "#FF3B30",
    borderRadius: hs(10),
    minWidth: hs(20),
    height: hs(20),
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: hs(5),
  },
  unreadTxt: { fontSize: ms(11), fontWeight: "700", color: "#fff" },

  center: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    padding: hs(48),
    gap: vs(12),
    minHeight: vs(300),
  },
  emptyIllust: { width: hs(140), height: hs(140), marginBottom: vs(8) },
  emptyTitle: { fontSize: ms(16), fontWeight: "600", color: "#888" },
  emptySub: { fontSize: ms(14), color: "#BBB" },
  loginBtn: {
    backgroundColor: PRIMARY,
    paddingHorizontal: hs(32),
    paddingVertical: vs(12),
    borderRadius: hs(10),
    marginTop: vs(8),
  },
  loginBtnTxt: { color: "#fff", fontWeight: "600", fontSize: ms(15) },
});

const dResLogin = StyleSheet.create({
  wrap: { flex: 1, alignItems: "center", justifyContent: "center", padding: 24 },
  box: { alignItems: "center", gap: 14, backgroundColor: "#fff", borderRadius: 20, padding: 48, maxWidth: 480, width: "100%", shadowColor: "#000", shadowOffset: { width: 0, height: 4 }, shadowOpacity: 0.07, shadowRadius: 16 },
  iconWrap: { width: 64, height: 64, borderRadius: 20, backgroundColor: "#ECFDF5", alignItems: "center", justifyContent: "center" },
  title: { fontSize: 20, fontWeight: "700", color: "#1A1A1A", textAlign: "center", lineHeight: 30 },
  sub: { fontSize: 14, color: "#888", textAlign: "center", lineHeight: 22 },
  btn: { backgroundColor: "#2DB25E", paddingHorizontal: 48, paddingVertical: 13, borderRadius: 10, marginTop: 8 },
  btnTxt: { color: "#fff", fontWeight: "700", fontSize: 15 },
});
