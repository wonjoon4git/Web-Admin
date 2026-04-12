import React, { useEffect, useState, useCallback, useRef } from "react";
import {
  View,
  Text,
  Image,
  ScrollView,
  Pressable,
  StyleSheet,
  ActivityIndicator,
  Modal,
  Alert,
  TextInput,
  KeyboardAvoidingView,
  Platform,
} from "react-native";
import { router, useFocusEffect } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useAuth } from "@/contexts/AuthContext";
import { hs, vs, ms, useResponsive, CONTENT_MAX_WIDTH } from "@/utils/responsive";
import { getApiBaseUrl } from "@/utils/api";
import { DesktopShell } from "@/components/DesktopShell";
import { Ionicons } from "@expo/vector-icons";

const PRIMARY = "#2DB25E";
const PRIMARY_LIGHT = "#E8F7EE";
const SUNDAY_COLOR = "#E53935";
const SATURDAY_COLOR = "#1565C0";
const DAYS_HEADER = ["일", "월", "화", "수", "목", "금", "토"];
const DAYS_LABEL = ["일", "월", "화", "수", "목", "금", "토"];

const REPAIR_STEPS = ["방문전", "수거완료", "수리중", "수거대기", "수선완료"];
const STEP_DISPLAY: Record<string, string> = {
  방문전: "방문전",
  수거완료: "수거완료",
  수리중: "수리중",
  수거대기: "수거 대기",
  수선완료: "수선완료",
};
const PROGRESS_LABELS = ["방문전", "수거완료", "수리중", "수거 대기", "수선완료"];

interface Reservation {
  id: number;
  customerName: string;
  serviceTitle: string;
  totalPrice: number | null;
  scheduledAt: string | null;
  completionDate: string | null;
  repairStep: string | null;
  repairContent: string | null;
  repairImageUrls: string[] | null;
  status: string;
  paymentRequestStatus: string | null;
}

function daysLeft(iso: string | null): number | null {
  if (!iso) return null;
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const target = new Date(iso);
  target.setHours(0, 0, 0, 0);
  return Math.round((target.getTime() - today.getTime()) / (1000 * 60 * 60 * 24));
}

function formatCompletionDate(iso: string | null): string {
  if (!iso) return "";
  const d = new Date(iso);
  const mm = String(d.getMonth() + 1).padStart(2, "0");
  const dd = String(d.getDate()).padStart(2, "0");
  const day = DAYS_LABEL[d.getDay()];
  return `${mm}.${dd}(${day})`;
}

function formatScheduledAt(iso: string | null): string {
  if (!iso) return "";
  const d = new Date(iso);
  const mm = String(d.getMonth() + 1).padStart(2, "0");
  const dd = String(d.getDate()).padStart(2, "0");
  const day = DAYS_LABEL[d.getDay()];
  const h = d.getHours();
  const min = String(d.getMinutes()).padStart(2, "0");
  const ampm = h < 12 ? "오전" : "오후";
  const h12 = h === 0 ? 12 : h > 12 ? h - 12 : h;
  return `${mm}.${dd}(${day}) ${ampm} ${h12}:${min}`;
}

function isSameDay(a: Date, b: Date) {
  return a.getFullYear() === b.getFullYear() && a.getMonth() === b.getMonth() && a.getDate() === b.getDate();
}

function getKstToday(): Date {
  const now = new Date();
  const kst = new Date(now.getTime() + 9 * 60 * 60 * 1000);
  return new Date(kst.getUTCFullYear(), kst.getUTCMonth(), kst.getUTCDate());
}

function CalendarPicker({
  visible,
  initial,
  onClose,
  onConfirm,
  saving,
}: {
  visible: boolean;
  initial: Date | null;
  onClose: () => void;
  onConfirm: (d: Date) => void;
  saving: boolean;
}) {
  const insets = useSafeAreaInsets();
  const { isDesktop } = useResponsive();
  const kstToday = getKstToday();
  const [viewYear, setViewYear] = useState(initial?.getFullYear() ?? kstToday.getFullYear());
  const [viewMonth, setViewMonth] = useState(initial?.getMonth() ?? kstToday.getMonth());
  const [selected, setSelected] = useState<Date | null>(initial);

  useEffect(() => {
    if (visible) {
      const base = initial ?? kstToday;
      setViewYear(base.getFullYear());
      setViewMonth(base.getMonth());
      setSelected(initial);
    }
  }, [visible]);

  const prevMonth = () => {
    if (viewMonth === 0) { setViewYear(y => y - 1); setViewMonth(11); }
    else setViewMonth(m => m - 1);
  };
  const nextMonth = () => {
    if (viewMonth === 11) { setViewYear(y => y + 1); setViewMonth(0); }
    else setViewMonth(m => m + 1);
  };

  const firstDay = new Date(viewYear, viewMonth, 1).getDay();
  const daysInMonth = new Date(viewYear, viewMonth + 1, 0).getDate();
  const cells: (number | null)[] = [
    ...Array(firstDay).fill(null),
    ...Array.from({ length: daysInMonth }, (_, i) => i + 1),
  ];
  while (cells.length % 7 !== 0) cells.push(null);

  const weeks: (number | null)[][] = [];
  for (let i = 0; i < cells.length; i += 7) weeks.push(cells.slice(i, i + 7));

  const calendarBody = (
    <>
      <View style={cal.monthNav}>
        <Pressable onPress={prevMonth} hitSlop={12}>
          <Image
            source={require("../assets/images/expert-icon-chevron-left.png")}
            style={[cal.navArrow, { tintColor: "#555" }]}
            resizeMode="contain"
          />
        </Pressable>
        <Text style={cal.monthLabel}>{viewYear}년 {viewMonth + 1}월</Text>
        <Pressable onPress={nextMonth} hitSlop={12}>
          <Image
            source={require("../assets/images/expert-icon-chevron-right.png")}
            style={[cal.navArrow, { tintColor: "#555" }]}
            resizeMode="contain"
          />
        </Pressable>
      </View>

      <View style={cal.weekRow}>
        {DAYS_HEADER.map((d, i) => (
          <Text
            key={d}
            style={[cal.weekDay, i === 0 && { color: SUNDAY_COLOR }, i === 6 && { color: SATURDAY_COLOR }]}
          >
            {d}
          </Text>
        ))}
      </View>

      {weeks.map((week, wi) => (
        <View key={wi} style={cal.weekRow}>
          {week.map((day, di) => {
            if (!day) return <View key={di} style={cal.dayCell} />;
            const date = new Date(viewYear, viewMonth, day);
            const isPast = date < kstToday;
            const isToday = isSameDay(date, kstToday);
            const isSelected = selected ? isSameDay(date, selected) : false;
            return (
              <Pressable
                key={di}
                style={cal.dayCell}
                onPress={() => !isPast && setSelected(date)}
                disabled={isPast}
              >
                <View style={[cal.dayCircle, isSelected && cal.dayCircleSelected, isPast && { opacity: 0.25 }]}>
                  <Text style={[
                    cal.dayText,
                    isSelected && cal.dayTextSelected,
                    !isSelected && isToday && { color: PRIMARY, fontWeight: "700" },
                    !isSelected && di === 0 && { color: SUNDAY_COLOR },
                    !isSelected && di === 6 && { color: SATURDAY_COLOR },
                  ]}>
                    {day}
                  </Text>
                </View>
              </Pressable>
            );
          })}
        </View>
      ))}

      <Pressable
        style={[cal.confirmBtn, (!selected || saving) && { opacity: 0.5 }]}
        onPress={() => selected && onConfirm(selected)}
        disabled={!selected || saving}
      >
        {saving ? (
          <ActivityIndicator color="#fff" />
        ) : (
          <Text style={cal.confirmText}>설정하기</Text>
        )}
      </Pressable>
    </>
  );

  if (isDesktop) {
    return (
      <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
        <Pressable style={cal.desktopOverlay} onPress={onClose}>
          <Pressable style={cal.desktopDialog} onPress={e => e.stopPropagation?.()}>
            <View style={cal.desktopHeader}>
              <Text style={cal.desktopTitle}>완료 예정일 선택</Text>
              <Pressable onPress={onClose} hitSlop={12}>
                <Image
                  source={require("../assets/images/icon-x.png")}
                  style={[cal.closeIcon, { tintColor: "#555" }]}
                  resizeMode="contain"
                />
              </Pressable>
            </View>
            {calendarBody}
          </Pressable>
        </Pressable>
      </Modal>
    );
  }

  return (
    <Modal visible={visible} animationType="slide" transparent onRequestClose={onClose}>
      <View style={cal.overlay}>
        <View style={[cal.sheet, { paddingBottom: insets.bottom + 16 }]}>
          <View style={cal.header}>
            <View style={cal.headerSide} />
            <Text style={cal.headerTitle}>일정선택</Text>
            <Pressable onPress={onClose} hitSlop={12} style={cal.headerSide}>
              <Image
                source={require("../assets/images/icon-x.png")}
                style={[cal.closeIcon, { tintColor: "#333" }]}
                resizeMode="contain"
              />
            </Pressable>
          </View>

          <Text style={cal.mainTitle}>완료 예정일을 선택해주세요</Text>

          {calendarBody}
        </View>
      </View>
    </Modal>
  );
}

function ProgressBar({ currentStep, paymentStatus }: { currentStep: string; paymentStatus: string | null }) {
  const idx = REPAIR_STEPS.indexOf(currentStep);
  const paymentSubLabel =
    paymentStatus === "PENDING" ? "결제요청" :
    paymentStatus === "PAID" ? "결제완료" :
    null;
  return (
    <View style={prog.container}>
      <Text style={prog.title}>진행중인 수선은 아래 순서로 진행됩니다.</Text>
      <View style={prog.row}>
        {PROGRESS_LABELS.map((label, i) => {
          const done = i <= idx;
          const isLast = i === PROGRESS_LABELS.length - 1;
          const isCollectionStep = label === "수거완료";
          return (
            <View key={label} style={prog.stepWrap}>
              {/* 왼쪽 반 선: 이전 원 끝 → 이 원 왼쪽 */}
              {i > 0 && (
                <View style={[prog.lineHalfLeft, { backgroundColor: done ? PRIMARY : "#D0EED9" }]} />
              )}
              {/* 오른쪽 반 선: 이 원 오른쪽 → 다음 원 시작 */}
              {!isLast && (
                <View style={[prog.lineHalfRight, { backgroundColor: i < idx ? PRIMARY : "#D0EED9" }]} />
              )}
              <View style={[prog.circle, done ? prog.circleDone : prog.circleEmpty]}>
                <Text style={[prog.circleText, done ? prog.circleTextDone : prog.circleTextEmpty]}>
                  {isLast ? "✓" : i + 1}
                </Text>
              </View>
              <Text style={[prog.stepLabel, done && { color: PRIMARY }]}>{label}</Text>
              {isCollectionStep && paymentSubLabel && (
                <Text style={paymentStatus === "PAID" ? prog.paySubLabelHeld : prog.paySubLabel}>
                  {paymentSubLabel}
                </Text>
              )}
            </View>
          );
        })}
      </View>
    </View>
  );
}

function formatPrice(n: number): string {
  return n.toLocaleString("ko-KR") + "원";
}

function PaymentRequestModal({
  visible,
  reservation,
  onClose,
  onConfirm,
  loading,
}: {
  visible: boolean;
  reservation: Reservation | null;
  onClose: () => void;
  onConfirm: (extraAmount: number, extraReason: string) => void;
  loading: boolean;
}) {
  const insets = useSafeAreaInsets();
  const [extraAmountText, setExtraAmountText] = useState("");
  const [extraReason, setExtraReason] = useState("");

  useEffect(() => {
    if (visible) {
      setExtraAmountText("");
      setExtraReason("");
    }
  }, [visible]);

  const basePrice = reservation?.totalPrice ?? 0;
  const extraAmount = parseInt(extraAmountText.replace(/[^0-9]/g, ""), 10) || 0;
  const totalAmount = basePrice + extraAmount;
  const needsReason = extraAmount > 0;
  const canSubmit = !loading && (!needsReason || extraReason.trim().length > 0);

  const handleAmountChange = (text: string) => {
    const digits = text.replace(/[^0-9]/g, "");
    setExtraAmountText(digits ? parseInt(digits, 10).toLocaleString("ko-KR") : "");
  };

  const { isDesktop } = useResponsive();

  const modalContent = (
    <>
      <View style={pm.row}>
        <Text style={pm.rowLabel}>기본 금액</Text>
        <Text style={pm.rowValue}>{formatPrice(basePrice)}</Text>
      </View>

      <View style={pm.divider} />

      <View style={pm.inputGroup}>
        <Text style={pm.inputLabel}>추가 금액 <Text style={pm.optional}>(선택)</Text></Text>
        <View style={pm.inputWrap}>
          <TextInput
            style={pm.input}
            value={extraAmountText}
            onChangeText={handleAmountChange}
            keyboardType="numeric"
            placeholder="0"
            placeholderTextColor="#CCC"
          />
          <Text style={pm.inputSuffix}>원</Text>
        </View>
      </View>

      {needsReason && (
        <View style={pm.inputGroup}>
          <Text style={pm.inputLabel}>추가 사유 <Text style={pm.required}>*</Text></Text>
          <TextInput
            style={[pm.input, pm.reasonInput]}
            value={extraReason}
            onChangeText={setExtraReason}
            placeholder="추가 금액 발생 사유를 입력해주세요"
            placeholderTextColor="#CCC"
            multiline
            numberOfLines={3}
            textAlignVertical="top"
          />
        </View>
      )}

      <View style={pm.divider} />

      <View style={[pm.row, pm.totalRow]}>
        <Text style={pm.totalLabel}>최종 결제 금액</Text>
        <Text style={pm.totalValue}>{formatPrice(totalAmount)}</Text>
      </View>

      <Pressable
        style={[pm.confirmBtn, !canSubmit && pm.confirmBtnDisabled]}
        onPress={() => canSubmit && onConfirm(extraAmount, extraReason.trim())}
        disabled={!canSubmit}
      >
        {loading
          ? <ActivityIndicator color="#fff" />
          : <Text style={pm.confirmBtnText}>결제 요청 보내기</Text>
        }
      </Pressable>
    </>
  );

  if (isDesktop) {
    return (
      <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
        <Pressable style={pm.desktopOverlay} onPress={onClose}>
          <Pressable style={pm.desktopDialog} onPress={e => e.stopPropagation?.()}>
            <View style={pm.desktopHeader}>
              <Text style={pm.desktopTitle}>결제 요청 금액</Text>
              <Pressable onPress={onClose} hitSlop={12}>
                <Image
                  source={require("../assets/images/icon-x.png")}
                  style={[pm.closeIcon, { tintColor: "#555" }]}
                  resizeMode="contain"
                />
              </Pressable>
            </View>
            {modalContent}
          </Pressable>
        </Pressable>
      </Modal>
    );
  }

  return (
    <Modal visible={visible} animationType="slide" transparent onRequestClose={onClose}>
      <KeyboardAvoidingView
        style={{ flex: 1 }}
        behavior={Platform.OS === "ios" ? "padding" : "height"}
      >
        <Pressable style={pm.overlay} onPress={onClose} />
        <View style={[pm.sheet, { paddingBottom: insets.bottom + 24 }]}>
          <View style={pm.dragBar} />

          <View style={pm.header}>
            <Text style={pm.headerTitle}>결제 요청 금액</Text>
            <Pressable onPress={onClose} hitSlop={12}>
              <Image
                source={require("../assets/images/icon-x.png")}
                style={[pm.closeIcon, { tintColor: "#333" }]}
                resizeMode="contain"
              />
            </Pressable>
          </View>

          {modalContent}
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

export default function InProgressScreen() {
  const insets = useSafeAreaInsets();
  const { token } = useAuth();
  const { isDesktop } = useResponsive();
  const [reservations, setReservations] = useState<Reservation[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedId, setSelectedId] = useState<number | null>(null);
  const [calTarget, setCalTarget] = useState<{ id: number; current: Date | null } | null>(null);
  const [saving, setSaving] = useState(false);
  const [paymentLoading, setPaymentLoading] = useState<number | null>(null);
  const [paymentModalTarget, setPaymentModalTarget] = useState<Reservation | null>(null);

  const BASE_URL = getApiBaseUrl();

  const fetchReservations = useCallback(async () => {
    try {
      const res = await fetch(`${BASE_URL}/expert/reservations?status=CONFIRMED&limit=100`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (res.ok) {
        const data = await res.json() as { reservations: Reservation[] };
        setReservations(data.reservations);
        setSelectedId((prev) => {
          if (prev !== null && data.reservations.some((r) => r.id === prev)) return prev;
          return data.reservations[0]?.id ?? null;
        });
      }
    } catch {
      // ignore
    } finally {
      setLoading(false);
    }
  }, [token]);

  useEffect(() => {
    if (token) fetchReservations();
  }, [token, fetchReservations]);

  useFocusEffect(
    useCallback(() => {
      if (token) fetchReservations();
    }, [token, fetchReservations])
  );

  const changeStep = async (r: Reservation, direction: "next" | "prev") => {
    const currentIdx = REPAIR_STEPS.indexOf(r.repairStep ?? "방문전");
    const newIdx = direction === "next" ? currentIdx + 1 : currentIdx - 1;
    if (newIdx < 0 || newIdx >= REPAIR_STEPS.length) return;
    const newStep = REPAIR_STEPS[newIdx];
    try {
      const res = await fetch(`${BASE_URL}/expert/reservations/${r.id}/repair-step`, {
        method: "PATCH",
        headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
        body: JSON.stringify({ repairStep: newStep }),
      });
      if (res.ok) {
        if (newStep === "수선완료") {
          router.replace("/(tabs)");
          router.push("/completed-repairs");
        } else {
          await fetchReservations();
        }
      } else {
        const data = await res.json().catch(() => ({}));
        Alert.alert("오류", data?.error ?? "단계 변경에 실패했습니다.");
      }
    } catch {
      Alert.alert("오류", "네트워크 오류가 발생했습니다.");
    }
  };

  const handleConfirmDate = async (date: Date) => {
    if (!calTarget) return;
    setSaving(true);
    try {
      const res = await fetch(`${BASE_URL}/expert/reservations/${calTarget.id}/completion-date`, {
        method: "PATCH",
        headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
        body: JSON.stringify({ completionDate: date.toISOString() }),
      });
      if (res.ok) {
        setCalTarget(null);
        await fetchReservations();
      } else {
        Alert.alert("오류", "날짜 저장에 실패했습니다.");
      }
    } catch {
      Alert.alert("오류", "네트워크 오류가 발생했습니다.");
    } finally {
      setSaving(false);
    }
  };

  const handlePaymentRequest = async (r: Reservation, extraAmount: number, extraReason: string) => {
    setPaymentLoading(r.id);
    try {
      const body: Record<string, unknown> = {};
      if (extraAmount > 0) {
        body.extraAmount = extraAmount;
        body.extraReason = extraReason;
      }
      const res = await fetch(`${BASE_URL}/expert/reservations/${r.id}/payment-request`, {
        method: "POST",
        headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });
      if (res.ok) {
        setPaymentModalTarget(null);
        await fetchReservations();
      } else {
        const d = await res.json() as { error?: string };
        Alert.alert("오류", d.error ?? "결제 요청에 실패했습니다.");
      }
    } catch {
      Alert.alert("오류", "네트워크 오류가 발생했습니다.");
    } finally {
      setPaymentLoading(null);
    }
  };

  const handleCancelPaymentRequest = async (r: Reservation) => {
    setPaymentLoading(r.id);
    try {
      const res = await fetch(`${BASE_URL}/expert/reservations/${r.id}/payment-request`, {
        method: "DELETE",
        headers: { Authorization: `Bearer ${token}` },
      });
      if (res.ok) {
        await fetchReservations();
      } else {
        const d = await res.json() as { error?: string };
        Alert.alert("오류", d.error ?? "요청 취소에 실패했습니다.");
      }
    } catch {
      Alert.alert("오류", "네트워크 오류가 발생했습니다.");
    } finally {
      setPaymentLoading(null);
    }
  };

  const currentStepOf = (r: Reservation) => r.repairStep ?? "방문전";

  const selectedReservation = reservations.find((r) => r.id === selectedId) ?? reservations[0];

  /* ── 카드 렌더러 (공통) ──────────────────────── */
  const renderCard = (r: Reservation) => {
    const step = currentStepOf(r);
    const stepIdx = REPAIR_STEPS.indexOf(step);
    const left = daysLeft(r.completionDate);
    const hasPrev = stepIdx > 0;
    const paymentNotDone =
      step === "수거완료" &&
      r.paymentRequestStatus !== "PAID" &&
      r.paymentRequestStatus !== "RELEASED";
    const dateNotSet = step === "수거완료" && !r.completionDate;
    const hasNext = stepIdx < REPAIR_STEPS.length - 1 && !paymentNotDone && !dateNotSet;
    const isSelected = r.id === selectedId;

    return (
      <Pressable key={r.id} onPress={() => setSelectedId(r.id)} style={isDesktop ? dStyles.cardWrap : undefined}>
        <View style={styles.dateHeaderRow}>
          <Text style={styles.completionLabel}>완료 예정일</Text>
          {left !== null && (
            <Text style={[styles.daysLeft, left <= 0 && { color: "#E53935" }]}>
              {left <= 0 ? "오늘 만료" : `${left}일 남음`}
            </Text>
          )}
        </View>
        <View style={[styles.card, isSelected && styles.cardSelected]}>
          <View style={styles.cardTopRow}>
            <View style={styles.avatarRow}>
              <View style={styles.avatarWrap}>
                <Image source={require("../assets/images/icon-profile-placeholder.png")} style={styles.avatar} resizeMode="cover" />
              </View>
              <View>
                <Text style={styles.customerName}>{r.customerName}</Text>
                <Text style={styles.reservationNo}>#{r.id}</Text>
                <Pressable onPress={() => router.push(`/reservation/${r.id}`)}>
                  <Text style={[styles.serviceTitle, styles.serviceTitleLink]}>{r.serviceTitle}</Text>
                </Pressable>
              </View>
            </View>
            <Text style={styles.stepBadge}>{STEP_DISPLAY[step] ?? step}</Text>
          </View>

          {r.scheduledAt ? (
            <View style={styles.visitRow}>
              <Image source={require("../assets/images/expert-icon-calendar-gray.png")} style={[styles.calIcon, { tintColor: "#888" }]} resizeMode="contain" />
              <Text style={styles.completionDateLabel}>방문예정일</Text>
              <Text style={styles.completionDateDot}> · </Text>
              <Text style={styles.completionDateValue}>{formatScheduledAt(r.scheduledAt)}</Text>
            </View>
          ) : null}

          <View style={styles.dateRow}>
            <View style={styles.dateLeft}>
              <Image source={require("../assets/images/expert-icon-calendar-gray.png")} style={[styles.calIcon, { tintColor: "#888" }]} resizeMode="contain" />
              <Text style={styles.completionDateLabel}>완료예정일</Text>
              <Text style={styles.completionDateDot}> · </Text>
              {r.completionDate ? (
                <Text style={styles.completionDateValue}>{formatCompletionDate(r.completionDate)}</Text>
              ) : (
                <Text style={styles.completionDateEmpty}>입력 필요</Text>
              )}
            </View>
            <Pressable style={styles.editBtn} onPress={() => setCalTarget({ id: r.id, current: r.completionDate ? new Date(r.completionDate) : null })}>
              <Text style={styles.editBtnText}>{r.completionDate ? "수정" : "추가"}</Text>
            </Pressable>
          </View>

          <View style={styles.btnRow}>
            <Pressable style={[styles.prevBtn, !hasPrev && styles.btnDisabled]} onPress={() => hasPrev && changeStep(r, "prev")} disabled={!hasPrev}>
              <Text style={styles.prevBtnText}>이전 단계로 변경</Text>
            </Pressable>
            <Pressable style={[styles.nextBtn, !hasNext && styles.btnDisabled]} onPress={() => hasNext && changeStep(r, "next")} disabled={!hasNext}>
              <Text style={styles.nextBtnText}>다음 단계로 변경</Text>
            </Pressable>
          </View>
          {dateNotSet && <Text style={styles.dateBlockNote}>완료 예정일 기입 후 다음 단계로 진행할 수 있습니다.</Text>}
          {paymentNotDone && (
            <View style={styles.paymentBlockBanner}>
              <Ionicons name="warning-outline" size={ms(22)} color="#B45309" />
              <Text style={styles.paymentBlockBannerText}>결제 요청 및 이용자 결제 완료 후{"\n"}다음 단계로 진행할 수 있습니다.</Text>
            </View>
          )}

          {stepIdx >= 1 && (
            <View style={styles.paymentSection}>
              {r.paymentRequestStatus == null && (
                <Pressable style={styles.payRequestBtn} onPress={() => setPaymentModalTarget(r)}>
                  <Text style={styles.payRequestBtnText}>결제 요청 보내기</Text>
                </Pressable>
              )}
              {r.paymentRequestStatus === "PENDING" && (
                <View style={styles.payPendingRow}>
                  <View style={styles.payPendingChip}><Text style={styles.payPendingChipText}>결제 대기중</Text></View>
                  <Pressable style={[styles.payCancelBtn, paymentLoading === r.id && { opacity: 0.6 }]} onPress={() => handleCancelPaymentRequest(r)} disabled={paymentLoading === r.id}>
                    {paymentLoading === r.id ? <ActivityIndicator color="#555" size="small" /> : <Text style={styles.payCancelBtnText}>요청 취소</Text>}
                  </Pressable>
                </View>
              )}
              {r.paymentRequestStatus === "PAID" && <View style={styles.payHeldChip}><Text style={styles.payHeldChipText}>✓ 결제 완료 · 에스크로 보관중</Text></View>}
              {r.paymentRequestStatus === "RELEASED" && <View style={styles.payReleasedChip}><Text style={styles.payReleasedChipText}>정산 완료</Text></View>}
            </View>
          )}

          {step === "수거대기" && (
            <Pressable style={styles.repairResultBtn} onPress={() => router.push(`/repair-result/${r.id}` as never)}>
              <Text style={styles.repairResultBtnText}>
                {r.repairContent || (Array.isArray(r.repairImageUrls) && r.repairImageUrls.length > 0) ? "수선 결과 수정" : "수선 결과 입력"}
              </Text>
            </Pressable>
          )}
        </View>
      </Pressable>
    );
  };

  const modals = (
    <>
      <CalendarPicker visible={!!calTarget} initial={calTarget?.current ?? null} onClose={() => setCalTarget(null)} onConfirm={handleConfirmDate} saving={saving} />
      <PaymentRequestModal
        visible={!!paymentModalTarget}
        reservation={paymentModalTarget}
        onClose={() => setPaymentModalTarget(null)}
        onConfirm={(extraAmount, extraReason) => { if (paymentModalTarget) handlePaymentRequest(paymentModalTarget, extraAmount, extraReason); }}
        loading={paymentModalTarget !== null && paymentLoading === paymentModalTarget.id}
      />
    </>
  );

  /* ── 데스크탑 왼쪽 컴팩트 카드 ─ */
  const renderDesktopListItem = (r: Reservation) => {
    const step = currentStepOf(r);
    const left = daysLeft(r.completionDate);
    const isSelected = r.id === selectedId;
    return (
      <Pressable
        key={r.id}
        style={[dStyles.listItem, isSelected && dStyles.listItemSelected]}
        onPress={() => setSelectedId(r.id)}
      >
        <View style={dStyles.listItemInner}>
          <View style={dStyles.listAvatar}>
            <Image source={require("../assets/images/icon-profile-placeholder.png")} style={{ width: 38, height: 38 }} resizeMode="cover" />
          </View>
          <View style={{ flex: 1 }}>
            <Text style={[dStyles.listName, isSelected && { color: PRIMARY }]}>{r.customerName}</Text>
            <Text style={dStyles.listResvNo}>#{r.id}</Text>
            <Text style={dStyles.listSub} numberOfLines={1}>{r.serviceTitle}</Text>
          </View>
          <View style={{ alignItems: "flex-end" as any, gap: 4 }}>
            <View style={[dStyles.stepPill, { backgroundColor: step === "수선완료" ? "#E8F7EE" : "#F3F4F6" }]}>
              <Text style={[dStyles.stepPillText, { color: step === "수선완료" ? PRIMARY : "#555" }]}>
                {STEP_DISPLAY[step] ?? step}
              </Text>
            </View>
            {left !== null && (
              <Text style={[dStyles.listDaysLeft, left <= 0 && { color: "#E53935" }]}>
                {left <= 0 ? "D-day" : `D-${left}`}
              </Text>
            )}
          </View>
        </View>
        {isSelected && <View style={dStyles.listSelectedBar} />}
      </Pressable>
    );
  };

  /* ── 데스크탑 오른쪽 상세 패널 ─ */
  const renderDesktopDetail = (r: Reservation | undefined) => {
    if (!r) {
      return (
        <View style={dStyles.detailCenter}>
          <Text style={dStyles.emptyIcon}>🪡</Text>
          <Text style={dStyles.emptyTitle}>수선 건을 선택하세요</Text>
          <Text style={dStyles.emptySub}>왼쪽 목록에서 수선 건을 클릭하면{"\n"}상세 정보와 진행 현황을 확인할 수 있습니다.</Text>
        </View>
      );
    }
    const step = currentStepOf(r);
    const stepIdx = REPAIR_STEPS.indexOf(step);
    const left = daysLeft(r.completionDate);
    const hasPrev = stepIdx > 0;
    const paymentNotDone = step === "수거완료" && r.paymentRequestStatus !== "PAID" && r.paymentRequestStatus !== "RELEASED";
    const dateNotSet = step === "수거완료" && !r.completionDate;
    const hasNext = stepIdx < REPAIR_STEPS.length - 1 && !paymentNotDone && !dateNotSet;

    return (
      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingBottom: 40 }}>

        {/* 고객 정보 카드 */}
        <View style={dStyles.detailCard}>
          <View style={dStyles.detailCustomerRow}>
            <View style={dStyles.detailAvatar}>
              <Image source={require("../assets/images/icon-profile-placeholder.png")} style={{ width: 52, height: 52 }} resizeMode="cover" />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={dStyles.detailName}>{r.customerName}</Text>
              <Text style={dStyles.detailResvNo}>#{r.id}</Text>
              <Pressable onPress={() => router.push(`/reservation/${r.id}`)}>
                <Text style={dStyles.detailServiceLink}>{r.serviceTitle}</Text>
              </Pressable>
            </View>
            <View style={[dStyles.detailStepBadge, { backgroundColor: step === "수선완료" ? "#E8F7EE" : "#F3F4F6" }]}>
              <Text style={[dStyles.detailStepText, { color: step === "수선완료" ? PRIMARY : "#555" }]}>
                {STEP_DISPLAY[step] ?? step}
              </Text>
            </View>
          </View>

          {r.scheduledAt ? (
            <View style={dStyles.detailInfoRow}>
              <Image source={require("../assets/images/expert-icon-calendar-gray.png")} style={[{ width: 14, height: 14, tintColor: "#888" }]} resizeMode="contain" />
              <Text style={dStyles.detailInfoLabel}>방문예정일</Text>
              <Text style={dStyles.detailInfoValue}>{formatScheduledAt(r.scheduledAt)}</Text>
            </View>
          ) : null}

          <View style={dStyles.detailInfoRow}>
            <Image source={require("../assets/images/expert-icon-calendar-gray.png")} style={[{ width: 14, height: 14, tintColor: left !== null && left <= 0 ? "#E53935" : "#888" }]} resizeMode="contain" />
            <Text style={dStyles.detailInfoLabel}>완료예정일</Text>
            {r.completionDate ? (
              <Text style={[dStyles.detailInfoValue, left !== null && left <= 0 && { color: "#E53935", fontWeight: "700" }]}>
                {formatCompletionDate(r.completionDate)}
                {left !== null ? (left <= 0 ? "  만료" : `  D-${left}`) : ""}
              </Text>
            ) : (
              <Text style={[dStyles.detailInfoValue, { color: "#E53935" }]}>입력 필요</Text>
            )}
            <Pressable
              style={dStyles.detailEditBtn}
              onPress={() => setCalTarget({ id: r.id, current: r.completionDate ? new Date(r.completionDate) : null })}
            >
              <Text style={dStyles.detailEditBtnText}>{r.completionDate ? "수정" : "추가"}</Text>
            </Pressable>
          </View>
        </View>

        {/* 단계 변경 */}
        <View style={dStyles.detailCard}>
          <Text style={dStyles.detailSectionTitle}>단계 변경</Text>
          {dateNotSet && (
            <View style={dStyles.warnBanner}>
              <Text style={dStyles.warnText}>완료 예정일 기입 후 다음 단계로 진행할 수 있습니다.</Text>
            </View>
          )}
          {paymentNotDone && (
            <View style={dStyles.warnBanner}>
              <Text style={dStyles.warnText}>결제 요청 및 이용자 결제 완료 후 다음 단계로 진행할 수 있습니다.</Text>
            </View>
          )}
          <View style={dStyles.stepBtnRow}>
            <Pressable
              style={[dStyles.prevStepBtn, !hasPrev && dStyles.stepBtnDisabled]}
              onPress={() => hasPrev && changeStep(r, "prev")}
              disabled={!hasPrev}
            >
              <Text style={dStyles.prevStepBtnText}>← 이전 단계</Text>
            </Pressable>
            <Pressable
              style={[dStyles.nextStepBtn, !hasNext && dStyles.stepBtnDisabled]}
              onPress={() => hasNext && changeStep(r, "next")}
              disabled={!hasNext}
            >
              <Text style={dStyles.nextStepBtnText}>다음 단계 →</Text>
            </Pressable>
          </View>
        </View>

        {/* 결제 */}
        {stepIdx >= 1 && (
          <View style={dStyles.detailCard}>
            <Text style={dStyles.detailSectionTitle}>결제 처리</Text>
            <View style={{ marginTop: 12 }}>
              {r.paymentRequestStatus == null && (
                <Pressable style={dStyles.payReqBtn} onPress={() => setPaymentModalTarget(r)}>
                  <Text style={dStyles.payReqBtnText}>결제 요청 보내기</Text>
                </Pressable>
              )}
              {r.paymentRequestStatus === "PENDING" && (
                <View style={dStyles.payStatusRow}>
                  <View style={dStyles.payPendingBadge}><Text style={dStyles.payPendingText}>결제 대기중</Text></View>
                  <Pressable
                    style={[dStyles.payCancelBtn, paymentLoading === r.id && { opacity: 0.6 }]}
                    onPress={() => handleCancelPaymentRequest(r)}
                    disabled={paymentLoading === r.id}
                  >
                    {paymentLoading === r.id
                      ? <ActivityIndicator color="#555" size="small" />
                      : <Text style={dStyles.payCancelText}>요청 취소</Text>}
                  </Pressable>
                </View>
              )}
              {r.paymentRequestStatus === "PAID" && (
                <View style={dStyles.payPaidBadge}><Text style={dStyles.payPaidText}>✓ 결제 완료 · 에스크로 보관중</Text></View>
              )}
              {r.paymentRequestStatus === "RELEASED" && (
                <View style={dStyles.payReleasedBadge}><Text style={dStyles.payReleasedText}>정산 완료</Text></View>
              )}
            </View>
          </View>
        )}

        {/* 수선 결과 입력 */}
        {step === "수거대기" && (
          <View style={dStyles.detailCard}>
            <Text style={dStyles.detailSectionTitle}>수선 결과</Text>
            <Pressable
              style={dStyles.repairResultBtn}
              onPress={() => router.push(`/repair-result/${r.id}` as never)}
            >
              <Text style={dStyles.repairResultBtnText}>
                {r.repairContent || (Array.isArray(r.repairImageUrls) && r.repairImageUrls.length > 0)
                  ? "수선 결과 수정"
                  : "수선 결과 입력"}
              </Text>
            </Pressable>
          </View>
        )}
      </ScrollView>
    );
  };

  /* ── 데스크탑 ─────────────────────────────────── */
  if (isDesktop) {
    return (
      <DesktopShell fullBleed backgroundColor="#F5F6F8">
        <View style={{ flex: 1, display: "flex" as any, flexDirection: "column" as any }}>
          {/* 헤더 */}
          <View style={dStyles.pageHeader}>
            <Pressable onPress={() => router.canGoBack() ? router.back() : router.replace("/(tabs)")} style={dStyles.backBtn}>
              <Image source={require("../assets/images/expert-icon-chevron-left.png")} style={[dStyles.backIcon, { tintColor: "#222" }]} resizeMode="contain" />
            </Pressable>
            <Text style={dStyles.pageTitle}>진행중인 수선내역</Text>
            <View style={dStyles.countBadge}>
              <Text style={dStyles.countText}>{reservations.length}건</Text>
            </View>
          </View>

          {/* 좌우 분할 */}
          <View style={dStyles.splitLayout}>
            {/* 왼쪽: 리스트 */}
            <View style={dStyles.listCol}>
              {loading ? (
                <View style={dStyles.detailCenter}><ActivityIndicator color={PRIMARY} size="large" /></View>
              ) : reservations.length === 0 ? (
                <View style={dStyles.detailCenter}><Text style={dStyles.emptyTitle}>진행 중인 수선이 없습니다.</Text></View>
              ) : (
                <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingBottom: 20 }}>
                  {reservations.map(renderDesktopListItem)}
                </ScrollView>
              )}
            </View>

            {/* 오른쪽: 상세 */}
            <View style={dStyles.detailCol}>
              {selectedReservation && (
                <ProgressBar currentStep={currentStepOf(selectedReservation)} paymentStatus={selectedReservation.paymentRequestStatus ?? null} />
              )}
              {renderDesktopDetail(selectedReservation)}
            </View>
          </View>
        </View>
        {modals}
      </DesktopShell>
    );
  }

  /* ── 모바일 ─────────────────────────────────── */
  return (
    <View style={[styles.container, { paddingTop: insets.top }]}>
      <View style={styles.header}>
        <Pressable onPress={() => router.canGoBack() ? router.back() : router.replace("/(tabs)")} hitSlop={12} style={styles.backBtn}>
          <Image source={require("../assets/images/expert-icon-chevron-left.png")} style={[styles.backIcon, { tintColor: "#222" }]} resizeMode="contain" />
        </Pressable>
        <Text style={styles.headerTitle}>진행중인 수선내역</Text>
        <View style={styles.backBtn} />
      </View>

      {!loading && selectedReservation && (
        <ProgressBar currentStep={currentStepOf(selectedReservation)} paymentStatus={selectedReservation.paymentRequestStatus ?? null} />
      )}
      {loading ? (
        <View style={styles.center}><ActivityIndicator color={PRIMARY} /></View>
      ) : (
        <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={[styles.scroll, { paddingBottom: insets.bottom + 24 }]}>
          {reservations.length === 0 && (
            <View style={styles.empty}><Text style={styles.emptyText}>진행 중인 수선이 없습니다.</Text></View>
          )}
          {reservations.map(renderCard)}
        </ScrollView>
      )}

      {modals}
    </View>
  );
}

const cal = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: "rgba(0,0,0,0.3)",
    justifyContent: "flex-end",
  },
  sheet: {
    backgroundColor: "#fff",
    borderTopLeftRadius: hs(20),
    borderTopRightRadius: hs(20),
    paddingHorizontal: hs(24),
    paddingTop: vs(16),
  },
  header: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: vs(20),
  },
  headerSide: { width: hs(28), alignItems: "flex-end" },
  headerTitle: { fontSize: ms(16), fontWeight: "600", color: "#111" },
  closeIcon: { width: hs(18), height: hs(18) },

  mainTitle: { fontSize: ms(20), fontWeight: "700", color: "#111", marginBottom: vs(24) },

  monthNav: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: hs(24),
    marginBottom: vs(20),
  },
  navArrow: { width: hs(8), height: vs(14) },
  monthLabel: { fontSize: ms(16), fontWeight: "600", color: "#111" },

  weekRow: {
    flexDirection: "row",
    justifyContent: "space-around",
    marginBottom: vs(6),
  },
  weekDay: {
    width: hs(36),
    textAlign: "center",
    fontSize: ms(13),
    fontWeight: "500",
    color: "#555",
  },

  dayCell: {
    width: hs(36),
    height: vs(40),
    alignItems: "center",
    justifyContent: "center",
  },
  dayCircle: {
    width: hs(34),
    height: hs(34),
    borderRadius: hs(17),
    alignItems: "center",
    justifyContent: "center",
  },
  dayCircleSelected: { backgroundColor: PRIMARY },
  dayText: { fontSize: ms(14), color: "#222" },
  dayTextSelected: { color: "#fff", fontWeight: "700" },

  confirmBtn: {
    height: vs(54),
    borderRadius: hs(12),
    backgroundColor: PRIMARY,
    alignItems: "center",
    justifyContent: "center",
    marginTop: vs(24),
  },
  confirmText: { fontSize: ms(16), fontWeight: "700", color: "#fff" },

  desktopOverlay: {
    flex: 1,
    backgroundColor: "rgba(0,0,0,0.45)",
    justifyContent: "center",
    alignItems: "center",
  },
  desktopDialog: {
    backgroundColor: "#fff",
    borderRadius: 20,
    padding: 32,
    width: 480,
    maxWidth: "90%" as any,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.15,
    shadowRadius: 24,
    elevation: 10,
  },
  desktopHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: 20,
  },
  desktopTitle: { fontSize: 20, fontWeight: "700", color: "#111" },
});

const prog = StyleSheet.create({
  container: {
    backgroundColor: PRIMARY_LIGHT,
    borderRadius: hs(12),
    padding: hs(16),
    marginBottom: vs(20),
  },
  title: { fontSize: ms(14), fontWeight: "600", color: "#111", marginBottom: vs(16) },
  row: {
    flexDirection: "row",
    alignItems: "flex-start",
    justifyContent: "space-between",
  },
  stepWrap: {
    alignItems: "center",
    flex: 1,
    position: "relative",
  },
  lineHalfLeft: {
    position: "absolute",
    top: vs(11),
    left: 0,
    right: "50%",
    height: 2,
    marginRight: hs(14),
  },
  lineHalfRight: {
    position: "absolute",
    top: vs(11),
    left: "50%",
    right: 0,
    height: 2,
    marginLeft: hs(14),
  },
  circle: {
    width: hs(24),
    height: hs(24),
    borderRadius: hs(12),
    alignItems: "center",
    justifyContent: "center",
    zIndex: 1,
    marginBottom: vs(4),
  },
  circleDone: { backgroundColor: PRIMARY },
  circleEmpty: { backgroundColor: "#D0EED9" },
  circleText: { fontSize: ms(10), fontWeight: "700" },
  circleTextDone: { color: "#fff" },
  circleTextEmpty: { color: "#999" },
  stepLabel: { fontSize: ms(9), color: "#999", textAlign: "center" },
  paySubLabel: { fontSize: ms(9), fontWeight: "700", color: "#F7931A", textAlign: "center", marginTop: vs(2) },
  paySubLabelHeld: { fontSize: ms(9), fontWeight: "700", color: PRIMARY, textAlign: "center", marginTop: vs(2) },
});

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: "#fff" },

  header: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: hs(16),
    paddingVertical: vs(14),
  },
  backBtn: { width: hs(32) },
  backIcon: { width: hs(10), height: vs(18) },
  headerTitle: { fontSize: ms(16), fontWeight: "600", color: "#111" },

  center: { flex: 1, alignItems: "center", justifyContent: "center" },
  empty: { paddingTop: vs(80), alignItems: "center" },
  emptyText: { fontSize: ms(15), color: "#999" },

  scroll: { paddingHorizontal: hs(20), paddingTop: vs(8) },

  dateHeaderRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: vs(8),
    marginTop: vs(4),
  },
  completionLabel: { fontSize: ms(14), fontWeight: "500", color: "#333" },
  daysLeft: { fontSize: ms(14), fontWeight: "600", color: PRIMARY },

  card: {
    borderWidth: 1,
    borderColor: "#E5E5E5",
    borderRadius: hs(12),
    padding: hs(16),
    marginBottom: vs(20),
    backgroundColor: "#fff",
  },
  cardSelected: {
    borderColor: PRIMARY,
    borderWidth: 2,
  },
  cardTopRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: vs(14),
  },
  avatarRow: { flexDirection: "row", alignItems: "center", gap: hs(10) },
  avatarWrap: {
    width: hs(44),
    height: hs(44),
    borderRadius: hs(22),
    overflow: "hidden",
    backgroundColor: "#F0F0F0",
  },
  avatar: { width: hs(44), height: hs(44) },
  customerName: { fontSize: ms(15), fontWeight: "600", color: "#111" },
  reservationNo: { fontSize: ms(11), color: "#AAAAAA", marginTop: 1 },
  serviceTitle: { fontSize: ms(12), color: "#888", marginTop: vs(2) },
  serviceTitleLink: { color: "#2DB25E", textDecorationLine: "underline" },
  stepBadge: { fontSize: ms(13), fontWeight: "600", color: PRIMARY },

  visitRow: {
    flexDirection: "row",
    alignItems: "center",
    marginBottom: vs(6),
  },
  dateRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: vs(14),
  },
  dateLeft: { flexDirection: "row", alignItems: "center", flex: 1 },
  calIcon: { width: hs(16), height: hs(16), marginRight: hs(6) },
  completionDateLabel: { fontSize: ms(12), color: "#666" },
  completionDateDot: { fontSize: ms(12), color: "#aaa" },
  completionDateValue: { fontSize: ms(12), color: "#333" },
  completionDateEmpty: { fontSize: ms(12), color: "#aaa" },
  editBtn: {
    borderWidth: 1,
    borderColor: "#D0D0D0",
    borderRadius: hs(6),
    paddingHorizontal: hs(10),
    paddingVertical: vs(4),
    marginLeft: hs(8),
  },
  editBtnText: { fontSize: ms(12), color: "#555" },

  btnRow: { flexDirection: "row", gap: hs(10) },
  prevBtn: {
    flex: 1,
    height: vs(44),
    borderRadius: hs(8),
    borderWidth: 1,
    borderColor: PRIMARY,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "#fff",
  },
  prevBtnText: { fontSize: ms(13), fontWeight: "600", color: PRIMARY },
  nextBtn: {
    flex: 1,
    height: vs(44),
    borderRadius: hs(8),
    backgroundColor: PRIMARY,
    alignItems: "center",
    justifyContent: "center",
  },
  nextBtnText: { fontSize: ms(13), fontWeight: "700", color: "#fff" },
  btnDisabled: { opacity: 0.3 },

  paymentBlockBanner: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#FFF3E0",
    borderWidth: 1,
    borderColor: "#FFB74D",
    borderRadius: hs(8),
    paddingVertical: vs(10),
    paddingHorizontal: hs(12),
    marginTop: vs(10),
    gap: hs(8),
  },
  paymentBlockBannerIcon: {
    fontSize: ms(16),
  },
  paymentBlockBannerText: {
    flex: 1,
    fontSize: ms(12),
    color: "#E65100",
    fontWeight: "600",
    lineHeight: ms(18),
  },
  dateBlockNote: {
    fontSize: ms(12),
    color: "#1565C0",
    marginTop: vs(6),
    textAlign: "center",
  },
  paymentSection: {
    marginTop: vs(12),
    paddingTop: vs(12),
    borderTopWidth: 1,
    borderTopColor: "#F0F0F0",
  },
  payRequestBtn: {
    height: vs(44),
    borderRadius: hs(8),
    backgroundColor: PRIMARY,
    alignItems: "center",
    justifyContent: "center",
  },
  payRequestBtnText: { fontSize: ms(14), fontWeight: "700", color: "#fff" },

  repairResultBtn: {
    marginTop: vs(10),
    height: vs(44),
    borderRadius: hs(8),
    borderWidth: 1.5,
    borderColor: PRIMARY,
    alignItems: "center",
    justifyContent: "center",
  },
  repairResultBtnText: { fontSize: ms(14), fontWeight: "700", color: PRIMARY },
  payPendingRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  payPendingChip: {
    paddingHorizontal: hs(12),
    paddingVertical: vs(6),
    borderRadius: hs(20),
    backgroundColor: "#FFF3E0",
  },
  payPendingChipText: { fontSize: ms(13), fontWeight: "600", color: "#E65100" },
  payCancelBtn: {
    paddingHorizontal: hs(12),
    paddingVertical: vs(6),
    borderRadius: hs(8),
    borderWidth: 1,
    borderColor: "#DDD",
  },
  payCancelBtnText: { fontSize: ms(13), color: "#555" },
  payHeldChip: {
    paddingHorizontal: hs(12),
    paddingVertical: vs(8),
    borderRadius: hs(8),
    backgroundColor: "#E8F7EE",
    alignItems: "center",
  },
  payHeldChipText: { fontSize: ms(13), fontWeight: "600", color: PRIMARY },
  payReleasedChip: {
    paddingHorizontal: hs(12),
    paddingVertical: vs(8),
    borderRadius: hs(8),
    backgroundColor: "#F5F5F5",
    alignItems: "center",
  },
  payReleasedChipText: { fontSize: ms(13), color: "#888" },
});

const pm = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: "rgba(0,0,0,0.3)",
  },
  sheet: {
    backgroundColor: "#fff",
    borderTopLeftRadius: hs(24),
    borderTopRightRadius: hs(24),
    paddingHorizontal: hs(24),
    paddingTop: vs(12),
  },
  dragBar: {
    width: hs(40),
    height: vs(4),
    borderRadius: hs(2),
    backgroundColor: "#DDD",
    alignSelf: "center",
    marginBottom: vs(20),
  },
  header: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: vs(24),
  },
  headerTitle: { fontSize: ms(18), fontWeight: "700", color: "#111" },
  closeIcon: { width: hs(18), height: hs(18) },

  row: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingVertical: vs(12),
  },
  rowLabel: { fontSize: ms(14), color: "#666" },
  rowValue: { fontSize: ms(16), fontWeight: "600", color: "#111" },

  totalRow: { paddingVertical: vs(16) },
  totalLabel: { fontSize: ms(15), fontWeight: "700", color: "#111" },
  totalValue: { fontSize: ms(20), fontWeight: "800", color: PRIMARY },

  divider: { height: 1, backgroundColor: "#F0F0F0", marginVertical: vs(4) },

  inputGroup: { marginBottom: vs(16) },
  inputLabel: { fontSize: ms(13), fontWeight: "600", color: "#444", marginBottom: vs(8) },
  optional: { fontSize: ms(12), fontWeight: "400", color: "#999" },
  required: { color: "#E53935" },
  inputWrap: {
    flexDirection: "row",
    alignItems: "center",
    borderWidth: 1,
    borderColor: "#E0E0E0",
    borderRadius: hs(10),
    paddingHorizontal: hs(14),
    height: vs(48),
    backgroundColor: "#FAFAFA",
  },
  input: {
    flex: 1,
    fontSize: ms(16),
    color: "#111",
    height: vs(48),
  },
  inputSuffix: { fontSize: ms(14), color: "#666", marginLeft: hs(4) },
  reasonInput: {
    height: vs(80),
    borderWidth: 1,
    borderColor: "#E0E0E0",
    borderRadius: hs(10),
    paddingHorizontal: hs(14),
    paddingTop: vs(12),
    backgroundColor: "#FAFAFA",
  },

  confirmBtn: {
    height: vs(54),
    borderRadius: hs(12),
    backgroundColor: PRIMARY,
    alignItems: "center",
    justifyContent: "center",
    marginTop: vs(8),
  },
  confirmBtnDisabled: { opacity: 0.4 },
  confirmBtnText: { fontSize: ms(16), fontWeight: "700", color: "#fff" },

  desktopOverlay: {
    flex: 1,
    backgroundColor: "rgba(0,0,0,0.45)",
    justifyContent: "center",
    alignItems: "center",
  },
  desktopDialog: {
    backgroundColor: "#fff",
    borderRadius: 20,
    padding: 32,
    width: 520,
    maxWidth: "90%" as any,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.15,
    shadowRadius: 24,
    elevation: 10,
  },
  desktopHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: 24,
  },
  desktopTitle: { fontSize: 22, fontWeight: "700", color: "#111" },
});

const dStyles = StyleSheet.create({
  pageHeader: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    paddingHorizontal: 32,
    paddingTop: 24,
    paddingBottom: 20,
    borderBottomWidth: 1,
    borderBottomColor: "#EBEBEB",
    backgroundColor: "#fff",
  },
  backBtn: { padding: 4 },
  backIcon: { width: 10, height: 18 },
  pageTitle: { fontSize: 22, fontWeight: "800", color: "#111", flex: 1 },
  countBadge: { backgroundColor: "#E8F7EE", borderRadius: 20, paddingHorizontal: 12, paddingVertical: 4 },
  countText: { fontSize: 14, fontWeight: "700", color: PRIMARY },

  splitLayout: { flex: 1, flexDirection: "row", overflow: "hidden" as any },
  listCol: {
    width: 300,
    borderRightWidth: 1,
    borderRightColor: "#EBEBEB",
    backgroundColor: "#fff",
    overflow: "hidden" as any,
  },
  detailCol: {
    flex: 1,
    backgroundColor: "#F5F6F8",
    padding: 20,
    overflow: "hidden" as any,
  },

  listItem: {
    paddingHorizontal: 14,
    paddingVertical: 13,
    borderBottomWidth: 1,
    borderBottomColor: "#F2F2F2",
    position: "relative",
    backgroundColor: "#fff",
  },
  listItemSelected: { backgroundColor: "#F0FAF5" },
  listItemInner: { flexDirection: "row", alignItems: "center", gap: 10 },
  listAvatar: { width: 38, height: 38, borderRadius: 19, overflow: "hidden", backgroundColor: "#F0F0F0", flexShrink: 0 },
  listName: { fontSize: 13, fontWeight: "700", color: "#111", marginBottom: 1 },
  listResvNo: { fontSize: 10, color: "#AAAAAA", marginBottom: 2 },
  listSub: { fontSize: 11, color: "#888" },
  stepPill: { borderRadius: 10, paddingHorizontal: 8, paddingVertical: 2 },
  stepPillText: { fontSize: 11, fontWeight: "700" },
  listDaysLeft: { fontSize: 11, color: "#AAA" },
  listSelectedBar: { position: "absolute", left: 0, top: 0, bottom: 0, width: 3, backgroundColor: PRIMARY, borderRadius: 2 },

  detailCenter: { flex: 1, alignItems: "center", justifyContent: "center", padding: 40 },
  emptyIcon: { fontSize: 48, marginBottom: 16 },
  emptyTitle: { fontSize: 17, fontWeight: "700", color: "#333", marginBottom: 8, textAlign: "center" as any },
  emptySub: { fontSize: 14, color: "#999", textAlign: "center" as any, lineHeight: 22 },

  detailCard: {
    backgroundColor: "#fff", borderRadius: 16, borderWidth: 1, borderColor: "#E5E5E5",
    padding: 20, marginBottom: 14,
  },
  detailCustomerRow: { flexDirection: "row", alignItems: "center", gap: 12, marginBottom: 14 },
  detailAvatar: { width: 52, height: 52, borderRadius: 26, overflow: "hidden", backgroundColor: "#F0F0F0", flexShrink: 0 },
  detailName: { fontSize: 18, fontWeight: "800", color: "#111", marginBottom: 1 },
  detailResvNo: { fontSize: 11, color: "#AAAAAA", marginBottom: 3 },
  detailServiceLink: { fontSize: 13, color: PRIMARY, fontWeight: "600", textDecorationLine: "underline" as any },
  detailStepBadge: { borderRadius: 12, paddingHorizontal: 10, paddingVertical: 4 },
  detailStepText: { fontSize: 12, fontWeight: "700" },

  detailInfoRow: { flexDirection: "row", alignItems: "center", gap: 6, marginTop: 8 },
  detailInfoLabel: { fontSize: 13, color: "#888", marginRight: 2 },
  detailInfoValue: { fontSize: 13, color: "#111", fontWeight: "600", flex: 1 },
  detailEditBtn: { backgroundColor: "#F3F4F6", borderRadius: 8, paddingHorizontal: 10, paddingVertical: 4 },
  detailEditBtnText: { fontSize: 12, fontWeight: "600", color: "#555" },

  detailSectionTitle: { fontSize: 15, fontWeight: "700", color: "#111", marginBottom: 10 },
  warnBanner: { backgroundColor: "#FEF3C7", borderRadius: 10, padding: 12, marginBottom: 10 },
  warnText: { fontSize: 13, color: "#B45309" },
  stepBtnRow: { flexDirection: "row", gap: 10 },
  prevStepBtn: {
    flex: 1, height: 42, borderRadius: 10, backgroundColor: "#F5F5F5",
    borderWidth: 1, borderColor: "#E0E0E0", alignItems: "center", justifyContent: "center",
  },
  prevStepBtnText: { fontSize: 13, fontWeight: "600", color: "#555" },
  nextStepBtn: {
    flex: 1, height: 42, borderRadius: 10, backgroundColor: PRIMARY,
    alignItems: "center", justifyContent: "center",
  },
  nextStepBtnText: { fontSize: 13, fontWeight: "700", color: "#fff" },
  stepBtnDisabled: { opacity: 0.4 },

  payReqBtn: {
    height: 44, borderRadius: 10, backgroundColor: PRIMARY,
    alignItems: "center", justifyContent: "center",
  },
  payReqBtnText: { color: "#fff", fontSize: 14, fontWeight: "700" },
  payStatusRow: { flexDirection: "row", alignItems: "center", gap: 10 },
  payPendingBadge: { backgroundColor: "#FEF3C7", borderRadius: 20, paddingHorizontal: 12, paddingVertical: 6 },
  payPendingText: { fontSize: 13, fontWeight: "700", color: "#D97706" },
  payCancelBtn: {
    borderRadius: 8, borderWidth: 1, borderColor: "#E0E0E0",
    paddingHorizontal: 12, paddingVertical: 6, backgroundColor: "#F5F5F5",
  },
  payCancelText: { fontSize: 13, color: "#555" },
  payPaidBadge: { backgroundColor: "#DBEAFE", borderRadius: 10, padding: 12 },
  payPaidText: { fontSize: 13, fontWeight: "700", color: "#2563EB" },
  payReleasedBadge: { backgroundColor: "#E8F7EE", borderRadius: 10, padding: 12 },
  payReleasedText: { fontSize: 13, fontWeight: "700", color: PRIMARY },

  repairResultBtn: {
    marginTop: 10, height: 44, borderRadius: 10,
    borderWidth: 1, borderColor: PRIMARY,
    alignItems: "center", justifyContent: "center",
  },
  repairResultBtnText: { fontSize: 14, fontWeight: "700", color: PRIMARY },

  cardWrap: { flex: 1, minWidth: 300 },
  cardGrid: { flexDirection: "row", flexWrap: "wrap", gap: 24 },
});
