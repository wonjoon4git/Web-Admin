import React, { useCallback, useEffect, useMemo, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  Image,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { router } from "expo-router";

const PRIMARY = "#2DB25E";
const DAYS = ["일", "월", "화", "수", "목", "금", "토"];
const REPAIR_STEPS = ["방문전", "수거완료", "수리중", "수거대기", "수선완료"];
const STEP_DISPLAY: Record<string, string> = {
  방문전: "방문전", 수거완료: "수거완료", 수리중: "수리중", 수거대기: "수거 대기", 수선완료: "수선완료",
};
const PROGRESS_LABELS = ["방문전", "수거완료", "수리중", "수거 대기", "수선완료"];

export type SectionType = "pending" | "inProgress" | "completed";

interface PendingRes {
  id: number;
  customerName: string;
  serviceTitle: string;
  totalPrice: number | null;
  scheduledAt: string | null;
  createdAt: string;
  status: string;
}

interface PendingDetail {
  id: number;
  customerName: string;
  customerPhone: string | null;
  serviceTitle: string;
  serviceItems: { name: string; price: number }[] | null;
  totalPrice: number | null;
  scheduledAt: string | null;
  status: string;
  createdAt: string;
}

interface InProgressRes {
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

interface CompletedRes {
  id: number;
  customerName: string;
  serviceTitle: string;
  totalPrice: number | null;
  completionDate: string | null;
  updatedAt: string;
  status: string;
}

interface CompletedDetail {
  id: number;
  customerName: string;
  customerPhone?: string | null;
  serviceTitle: string;
  repairContent?: string | null;
  repairImageUrls?: string[] | null;
  completionDate?: string | null;
  totalPrice?: number | null;
  paymentRequest?: { status: string; totalAmount: number; settlementRequestedAt: string | null } | null;
  updatedAt?: string;
}

function fmtScheduled(iso: string | null): string {
  if (!iso) return "날짜 미정";
  const d = new Date(iso);
  const mm = String(d.getMonth() + 1).padStart(2, "0");
  const dd = String(d.getDate()).padStart(2, "0");
  const day = DAYS[d.getDay()];
  const h = d.getHours();
  const m = String(d.getMinutes()).padStart(2, "0");
  return `${mm}.${dd}(${day}) ${h < 12 ? "오전" : "오후"} ${(h % 12 || 12)}:${m}`;
}

function fmtDate(iso: string | null | undefined): string {
  if (!iso) return "—";
  const d = new Date(iso);
  return `${d.getFullYear()}년 ${d.getMonth() + 1}월 ${d.getDate()}일`;
}

function fmtCompletionDate(iso: string | null): string {
  if (!iso) return "";
  const d = new Date(iso);
  return `${String(d.getMonth() + 1).padStart(2, "0")}.${String(d.getDate()).padStart(2, "0")}(${DAYS[d.getDay()]})`;
}

function fmtGroupDate(iso: string): string {
  const d = new Date(iso);
  return `${d.getMonth() + 1}월 ${d.getDate()}일 요청`;
}

function fmtCompletionGroup(iso: string): string {
  const d = new Date(iso);
  return `${d.getMonth() + 1}월 ${d.getDate()}일 완료`;
}

function fmtPrice(p: number | null | undefined): string {
  if (p == null) return "금액 미정";
  return p.toLocaleString("ko-KR") + "원";
}

function daysLeft(iso: string | null): number | null {
  if (!iso) return null;
  const today = new Date(); today.setHours(0, 0, 0, 0);
  const target = new Date(iso); target.setHours(0, 0, 0, 0);
  return Math.round((target.getTime() - today.getTime()) / (1000 * 60 * 60 * 24));
}

function currentStepOf(r: InProgressRes): string {
  return r.repairStep ?? "방문전";
}

function groupByDate<T extends { createdAt?: string; updatedAt?: string }>(
  items: T[],
  keyFn: (item: T) => string,
  labelFn: (item: T) => string,
): { key: string; label: string; items: T[] }[] {
  const map = new Map<string, T[]>();
  for (const item of items) {
    const k = keyFn(item);
    if (!map.has(k)) map.set(k, []);
    map.get(k)!.push(item);
  }
  return Array.from(map.entries()).map(([key, items]) => ({
    key,
    label: labelFn(items[0]),
    items,
  }));
}

/* ── ProgressBar (같은 로직 복사) ── */
function ProgressBar({ currentStep, paymentStatus }: { currentStep: string; paymentStatus: string | null }) {
  const idx = REPAIR_STEPS.indexOf(currentStep);
  return (
    <View style={s.progressWrap}>
      {PROGRESS_LABELS.map((label, i) => {
        const done = i < idx || (i === idx && currentStep === "수선완료");
        const active = i === idx && currentStep !== "수선완료";
        const isLast = i === PROGRESS_LABELS.length - 1;
        const isPaid = isLast && (paymentStatus === "PAID" || paymentStatus === "RELEASED");
        return (
          <React.Fragment key={label}>
            <View style={s.progressStep}>
              <View style={[
                s.progressDot,
                done && s.progressDotDone,
                active && s.progressDotActive,
                isPaid && { backgroundColor: "#2563EB", borderColor: "#2563EB" },
              ]}>
                {(done || active) && <View style={[s.progressDotInner, isPaid && { backgroundColor: "#fff" }]} />}
              </View>
              <Text style={[s.progressLabel, (done || active) && s.progressLabelActive]}>{label}</Text>
            </View>
            {!isLast && <View style={[s.progressLine, done && s.progressLineDone]} />}
          </React.Fragment>
        );
      })}
    </View>
  );
}

function formatPrice(n: number): string {
  return n.toLocaleString("ko-KR") + "원";
}

/* ── 결제 요청 모달 (데스크탑 전용) ── */
function PaymentRequestModal({
  visible,
  reservation,
  onClose,
  onConfirm,
  loading,
}: {
  visible: boolean;
  reservation: InProgressRes | null;
  onClose: () => void;
  onConfirm: (extraAmount: number, extraReason: string) => void;
  loading: boolean;
}) {
  const [extraAmountText, setExtraAmountText] = useState("");
  const [extraReason, setExtraReason] = useState("");

  useEffect(() => {
    if (visible) { setExtraAmountText(""); setExtraReason(""); }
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

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      <Pressable style={pm.overlay} onPress={onClose}>
        <Pressable style={pm.dialog} onPress={e => e.stopPropagation?.()}>
          <View style={pm.header}>
            <Text style={pm.title}>결제 요청 금액</Text>
            <Pressable onPress={onClose} hitSlop={12}>
              <Text style={pm.closeX}>✕</Text>
            </Pressable>
          </View>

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
              : <Text style={pm.confirmBtnText}>결제 요청 보내기</Text>}
          </Pressable>
        </Pressable>
      </Pressable>
    </Modal>
  );
}

const pm = StyleSheet.create({
  overlay: { flex: 1, backgroundColor: "rgba(0,0,0,0.45)", justifyContent: "center", alignItems: "center" },
  dialog: { backgroundColor: "#fff", borderRadius: 16, padding: 24, width: 420, maxWidth: "90%" as any },
  header: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", marginBottom: 20 },
  title: { fontSize: 16, fontWeight: "700", color: "#111" },
  closeX: { fontSize: 18, color: "#888", lineHeight: 22 },
  row: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", marginBottom: 8 },
  rowLabel: { fontSize: 14, color: "#555" },
  rowValue: { fontSize: 14, color: "#111", fontWeight: "600" },
  divider: { height: 1, backgroundColor: "#F0F1F3", marginVertical: 12 },
  inputGroup: { marginBottom: 12 },
  inputLabel: { fontSize: 13, color: "#555", marginBottom: 6, fontWeight: "600" },
  optional: { color: "#AAA", fontWeight: "400" },
  required: { color: "#E53935" },
  inputWrap: { flexDirection: "row", alignItems: "center", borderWidth: 1, borderColor: "#E0E0E0", borderRadius: 10, paddingHorizontal: 12, backgroundColor: "#FAFAFA" },
  input: { flex: 1, fontSize: 15, color: "#111", paddingVertical: 10 },
  reasonInput: { height: 80, paddingTop: 10, borderWidth: 0 },
  inputSuffix: { fontSize: 14, color: "#888", marginLeft: 4 },
  totalRow: { marginTop: 4 },
  totalLabel: { fontSize: 15, fontWeight: "700", color: "#111" },
  totalValue: { fontSize: 17, fontWeight: "800", color: PRIMARY },
  confirmBtn: { backgroundColor: PRIMARY, borderRadius: 12, paddingVertical: 14, alignItems: "center", marginTop: 16 },
  confirmBtnDisabled: { opacity: 0.45 },
  confirmBtnText: { color: "#fff", fontSize: 15, fontWeight: "700" },
});

/* ── PROPS ── */
interface Props {
  section: SectionType;
  token: string | null;
  baseUrl: string;
  onBack: () => void;
  desktopOverlay?: boolean;
}

export function InlineSectionPanel({ section, token, baseUrl, onBack, desktopOverlay = false }: Props) {
  /* ── Pending state ── */
  const [pendingList, setPendingList] = useState<PendingRes[]>([]);
  const [pendingDetail, setPendingDetail] = useState<PendingDetail | null>(null);
  const [pendingDetailLoading, setPendingDetailLoading] = useState(false);
  const [actionLoading, setActionLoading] = useState(false);

  /* ── InProgress state ── */
  const [inProgressList, setInProgressList] = useState<InProgressRes[]>([]);
  const [stepLoading, setStepLoading] = useState(false);
  const [completionDateEdit, setCompletionDateEdit] = useState<{ id: number; value: string } | null>(null);
  const [completionDateSaving, setCompletionDateSaving] = useState(false);
  const [paymentModalTarget, setPaymentModalTarget] = useState<InProgressRes | null>(null);
  const [paymentLoading, setPaymentLoading] = useState<number | null>(null);

  /* ── Completed state ── */
  const [completedList, setCompletedList] = useState<CompletedRes[]>([]);
  const [completedDetail, setCompletedDetail] = useState<CompletedDetail | null>(null);
  const [completedDetailLoading, setCompletedDetailLoading] = useState(false);
  const [settlementLoading, setSettlementLoading] = useState(false);
  const [completedLightboxUrl, setCompletedLightboxUrl] = useState<string | null>(null);

  /* ── Inline repair result state ── */
  const [inlineRepairOpen, setInlineRepairOpen] = useState(false);
  const [inlineRepairContent, setInlineRepairContent] = useState("");
  const [inlineRepairImages, setInlineRepairImages] = useState<string[]>([]);
  const [inlineRepairSaving, setInlineRepairSaving] = useState(false);
  const [inlineUploadingCount, setInlineUploadingCount] = useState(0);
  const inlineFileInputRef = React.useRef<HTMLInputElement | null>(null);

  const [completedSearch, setCompletedSearch] = useState("");
  const [completedDateFrom, setCompletedDateFrom] = useState("");
  const [completedDateTo, setCompletedDateTo] = useState("");
  const [completedPage, setCompletedPage] = useState(0);

  /* ── Shared state ── */
  const [loading, setLoading] = useState(true);
  const [selectedId, setSelectedId] = useState<number | null>(null);

  const SECTION_TITLES = {
    pending: "신규 예약대기",
    inProgress: "수선 진행 중",
    completed: "수선 완료",
  };

  const API_STATUS = {
    pending: "PENDING",
    inProgress: "CONFIRMED",
    completed: "COMPLETED",
  };

  /* ── Fetch list ── */
  const fetchList = useCallback(async (silent = false) => {
    if (!token) return;
    if (!silent) setLoading(true);
    try {
      const res = await fetch(`${baseUrl}/expert/reservations?status=${API_STATUS[section]}&limit=100`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (!res.ok) return;
      const data = await res.json();
      const items = data.reservations ?? [];
      if (section === "pending") setPendingList(items);
      else if (section === "inProgress") {
        setInProgressList(items);
        if (items.length > 0 && !selectedId && !desktopOverlay) setSelectedId(items[0].id);
      }
      else setCompletedList(items);
    } catch { } finally {
      if (!silent) setLoading(false);
    }
  }, [token, baseUrl, section, desktopOverlay]);

  useEffect(() => {
    setSelectedId(null);
    setPendingDetail(null);
    setCompletedDetail(null);
    fetchList();
  }, [fetchList]);

  /* ── Polling (silent) for inProgress section – catches payment updates ── */
  useEffect(() => {
    if (section !== "inProgress") return;
    const interval = setInterval(() => fetchList(true), 6000);
    return () => clearInterval(interval);
  }, [section, fetchList]);

  /* ── Fetch pending detail ── */
  useEffect(() => {
    if (section !== "pending" || !selectedId || !token) { setPendingDetail(null); return; }
    setPendingDetailLoading(true);
    fetch(`${baseUrl}/expert/reservations/${selectedId}`, {
      headers: { Authorization: `Bearer ${token}` },
    })
      .then(r => r.ok ? r.json() : null)
      .then(d => setPendingDetail(d ?? null))
      .catch(() => setPendingDetail(null))
      .finally(() => setPendingDetailLoading(false));
  }, [selectedId, section, token, baseUrl]);

  /* ── selectedId 변경 시 편집 상태 리셋 ── */
  useEffect(() => {
    setCompletionDateEdit(null);
    setInlineRepairOpen(false);
    setInlineRepairContent("");
    setInlineRepairImages([]);
    setInlineUploadingCount(0);
  }, [selectedId]);

  /* ── Fetch completed detail ── */
  useEffect(() => {
    if (section !== "completed" || !selectedId || !token) { setCompletedDetail(null); return; }
    setCompletedDetailLoading(true);
    fetch(`${baseUrl}/expert/reservations/${selectedId}`, {
      headers: { Authorization: `Bearer ${token}` },
    })
      .then(r => r.ok ? r.json() : null)
      .then(d => setCompletedDetail(d ?? null))
      .catch(() => setCompletedDetail(null))
      .finally(() => setCompletedDetailLoading(false));
  }, [selectedId, section, token, baseUrl]);

  /* ── Pending: confirm / reject ── */
  const handlePendingAction = async (status: "CONFIRMED" | "CANCELLED") => {
    if (!selectedId || actionLoading) return;
    setActionLoading(true);
    try {
      const res = await fetch(`${baseUrl}/expert/reservations/${selectedId}/status`, {
        method: "PATCH",
        headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
        body: JSON.stringify({ status }),
      });
      if (!res.ok) { Alert.alert("오류", "처리에 실패했습니다."); return; }
      setPendingList(prev => prev.filter(r => r.id !== selectedId));
      setSelectedId(null);
      setPendingDetail(null);
    } catch { Alert.alert("오류", "네트워크 오류"); } finally {
      setActionLoading(false);
    }
  };

  /* ── InProgress: save completion date ── */
  const handleSaveCompletionDate = async () => {
    if (!completionDateEdit || !completionDateEdit.value || completionDateSaving) return;
    setCompletionDateSaving(true);
    try {
      const dateIso = new Date(completionDateEdit.value).toISOString();
      const res = await fetch(`${baseUrl}/expert/reservations/${completionDateEdit.id}/completion-date`, {
        method: "PATCH",
        headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
        body: JSON.stringify({ completionDate: dateIso }),
      });
      if (!res.ok) { Alert.alert("오류", "저장에 실패했습니다."); return; }
      setInProgressList(prev => prev.map(r =>
        r.id === completionDateEdit.id ? { ...r, completionDate: dateIso } : r
      ));
      setCompletionDateEdit(null);
    } catch { Alert.alert("오류", "네트워크 오류"); } finally {
      setCompletionDateSaving(false);
    }
  };

  /* ── InProgress: payment request ── */
  const handlePaymentRequest = async (r: InProgressRes, extraAmount: number, extraReason: string) => {
    setPaymentLoading(r.id);
    try {
      const body: Record<string, unknown> = {};
      if (extraAmount > 0) { body.extraAmount = extraAmount; body.extraReason = extraReason; }
      const res = await fetch(`${baseUrl}/expert/reservations/${r.id}/payment-request`, {
        method: "POST",
        headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });
      if (res.ok) {
        setPaymentModalTarget(null);
        setInProgressList(prev => prev.map(x =>
          x.id === r.id ? { ...x, paymentRequestStatus: "PENDING" } : x
        ));
      } else {
        const d = await res.json() as { error?: string };
        Alert.alert("오류", d.error ?? "결제 요청에 실패했습니다.");
      }
    } catch { Alert.alert("오류", "네트워크 오류가 발생했습니다."); } finally { setPaymentLoading(null); }
  };

  const handleCancelPaymentRequest = async (r: InProgressRes) => {
    setPaymentLoading(r.id);
    try {
      const res = await fetch(`${baseUrl}/expert/reservations/${r.id}/payment-request`, {
        method: "DELETE",
        headers: { Authorization: `Bearer ${token}` },
      });
      if (res.ok) {
        setInProgressList(prev => prev.map(x =>
          x.id === r.id ? { ...x, paymentRequestStatus: null } : x
        ));
      } else {
        const d = await res.json() as { error?: string };
        Alert.alert("오류", d.error ?? "요청 취소에 실패했습니다.");
      }
    } catch { Alert.alert("오류", "네트워크 오류가 발생했습니다."); } finally { setPaymentLoading(null); }
  };

  /* ── InProgress: change step ── */
  const handleStepChange = async (r: InProgressRes, delta: 1 | -1) => {
    const currentIdx = REPAIR_STEPS.indexOf(r.repairStep ?? "방문전");
    const newIdx = currentIdx + delta;
    if (newIdx < 0 || newIdx >= REPAIR_STEPS.length) return;
    const newStep = REPAIR_STEPS[newIdx];
    setStepLoading(true);
    try {
      const res = await fetch(`${baseUrl}/expert/reservations/${r.id}/repair-step`, {
        method: "PATCH",
        headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
        body: JSON.stringify({ repairStep: newStep }),
      });
      if (!res.ok) { Alert.alert("오류", "단계 변경에 실패했습니다."); return; }
      setInProgressList(prev => prev.map(item =>
        item.id === r.id ? { ...item, repairStep: newStep } : item
      ));
    } catch { Alert.alert("오류", "네트워크 오류"); } finally {
      setStepLoading(false);
    }
  };

  /* ── Inline repair result ── */
  const openInlineRepair = (r: InProgressRes) => {
    setInlineRepairContent(r.repairContent ?? "");
    setInlineRepairImages(r.repairImageUrls ?? []);
    setInlineRepairOpen(true);
  };

  const closeInlineRepair = () => {
    setInlineRepairOpen(false);
    setInlineRepairContent("");
    setInlineRepairImages([]);
    setInlineUploadingCount(0);
  };

  const handleInlineRepairPickImage = () => {
    const total = inlineRepairImages.length + inlineUploadingCount;
    if (total >= 10) { Alert.alert("알림", "최대 10장까지 첨부할 수 있습니다."); return; }
    if (!inlineFileInputRef.current) {
      const input = document.createElement("input");
      input.type = "file";
      input.accept = "image/*";
      input.multiple = true;
      inlineFileInputRef.current = input;
    }
    inlineFileInputRef.current.value = "";
    inlineFileInputRef.current.onchange = (e) => {
      const files = Array.from((e.target as HTMLInputElement).files ?? []);
      const remaining = 10 - inlineRepairImages.length - inlineUploadingCount;
      files.slice(0, remaining).forEach(handleInlineUploadFile);
    };
    inlineFileInputRef.current.click();
  };

  const handleInlineUploadFile = (file: File) => {
    setInlineUploadingCount(prev => prev + 1);
    const reader = new FileReader();
    reader.onload = async (evt) => {
      const dataUrl = evt.target?.result as string;
      const base64 = dataUrl.split(",")[1];
      try {
        const res = await fetch(`${baseUrl}/expert/upload`, {
          method: "POST",
          headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
          body: JSON.stringify({ base64, mimeType: file.type, fileName: file.name }),
        });
        if (!res.ok) { Alert.alert("오류", "이미지 업로드 실패"); return; }
        const { url } = await res.json();
        setInlineRepairImages(prev => [...prev, url]);
      } catch { Alert.alert("오류", "업로드 중 오류가 발생했습니다."); } finally {
        setInlineUploadingCount(prev => prev - 1);
      }
    };
    reader.readAsDataURL(file);
  };

  const handleInlineRepairSave = async (r: InProgressRes) => {
    if (inlineRepairSaving || inlineUploadingCount > 0) return;
    setInlineRepairSaving(true);
    try {
      const res = await fetch(`${baseUrl}/expert/reservations/${r.id}/repair-result`, {
        method: "PUT",
        headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
        body: JSON.stringify({ content: inlineRepairContent, imageUrls: inlineRepairImages }),
      });
      if (!res.ok) { Alert.alert("오류", "저장에 실패했습니다."); return; }
      setInProgressList(prev => prev.map(item =>
        item.id === r.id
          ? { ...item, repairContent: inlineRepairContent, repairImageUrls: inlineRepairImages }
          : item
      ));
      Alert.alert("완료", "수선 결과가 저장되었습니다.");
      closeInlineRepair();
    } catch { Alert.alert("오류", "네트워크 오류가 발생했습니다."); } finally {
      setInlineRepairSaving(false);
    }
  };

  /* ── Completed: settlement ── */
  const handleSettlement = async () => {
    if (!selectedId || settlementLoading) return;
    setSettlementLoading(true);
    try {
      const res = await fetch(`${baseUrl}/expert/reservations/${selectedId}/settlement-request`, {
        method: "POST",
        headers: { Authorization: `Bearer ${token}` },
      });
      if (!res.ok) {
        const d = await res.json().catch(() => ({}));
        Alert.alert("오류", (d as any).error ?? "정산 신청 실패");
        return;
      }
      Alert.alert("완료", "정산 신청이 완료되었습니다.");
      await fetchList();
      if (selectedId) {
        setCompletedDetailLoading(true);
        fetch(`${baseUrl}/expert/reservations/${selectedId}`, {
          headers: { Authorization: `Bearer ${token}` },
        }).then(r => r.ok ? r.json() : null).then(d => setCompletedDetail(d)).finally(() => setCompletedDetailLoading(false));
      }
    } catch { Alert.alert("오류", "네트워크 오류"); } finally {
      setSettlementLoading(false);
    }
  };

  /* ── Count label ── */
  const count = section === "pending" ? pendingList.length
    : section === "inProgress" ? inProgressList.length
    : completedList.length;

  /* ── Render list items ── */
  const renderPendingList = () => {
    if (loading) return <View style={s.center}><ActivityIndicator color={PRIMARY} /></View>;
    if (pendingList.length === 0) return <View style={s.center}><Text style={s.emptyTitle}>대기 중인 예약이 없습니다</Text></View>;
    const groups = groupByDate(
      pendingList,
      r => { const d = new Date(r.createdAt); return `${d.getFullYear()}-${d.getMonth()}-${d.getDate()}`; },
      r => fmtGroupDate(r.createdAt),
    );
    return (
      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingBottom: 20 }}>
        {groups.map(g => (
          <View key={g.key}>
            <Text style={s.groupLabel}>{g.label}</Text>
            {g.items.map(r => {
              const isSelected = r.id === selectedId;
              return (
                <Pressable key={r.id} style={[s.listItem, isSelected && s.listItemSelected]} onPress={() => setSelectedId(r.id)}>
                  {isSelected && <View style={s.selectedBar} />}
                  <View style={s.listAvatar}>
                    <Image source={require("../assets/images/icon-profile-placeholder.png")} style={{ width: 38, height: 38 }} resizeMode="cover" />
                  </View>
                  <View style={{ flex: 1 }}>
                    <Text style={[s.listName, isSelected && { color: PRIMARY }]}>{r.customerName}</Text>
                    <Text style={s.listSub} numberOfLines={1}>{r.serviceTitle}</Text>
                    <Text style={s.listResvNo}>#{r.id}</Text>
                  </View>
                  <View style={s.newBadge}><Text style={s.newBadgeText}>신규</Text></View>
                </Pressable>
              );
            })}
          </View>
        ))}
      </ScrollView>
    );
  };

  const renderInProgressList = () => {
    if (loading) return <View style={s.center}><ActivityIndicator color={PRIMARY} /></View>;
    if (inProgressList.length === 0) return <View style={s.center}><Text style={s.emptyTitle}>진행 중인 수선이 없습니다</Text></View>;
    return (
      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingBottom: 20 }}>
        {inProgressList.map(r => {
          const step = currentStepOf(r);
          const left = daysLeft(r.completionDate);
          const isSelected = r.id === selectedId;
          return (
            <Pressable key={r.id} style={[s.listItem, isSelected && s.listItemSelected]} onPress={() => setSelectedId(r.id)}>
              {isSelected && <View style={s.selectedBar} />}
              <View style={s.listAvatar}>
                <Image source={require("../assets/images/icon-profile-placeholder.png")} style={{ width: 38, height: 38 }} resizeMode="cover" />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={[s.listName, isSelected && { color: PRIMARY }]}>{r.customerName}</Text>
                <Text style={s.listSub} numberOfLines={1}>{r.serviceTitle}</Text>
                <Text style={s.listResvNo}>#{r.id}</Text>
              </View>
              <View style={{ alignItems: "flex-end" as any, gap: 4 }}>
                <View style={[s.stepPill, { backgroundColor: step === "수선완료" ? "#E8F7EE" : "#F3F4F6" }]}>
                  <Text style={[s.stepPillText, { color: step === "수선완료" ? PRIMARY : "#555" }]}>{STEP_DISPLAY[step] ?? step}</Text>
                </View>
                {left !== null && (
                  <Text style={[s.listDaysLeft, left <= 0 && { color: "#E53935" }]}>
                    {left <= 0 ? "D-day" : `D-${left}`}
                  </Text>
                )}
              </View>
            </Pressable>
          );
        })}
      </ScrollView>
    );
  };

  const COMPLETED_PAGE_SIZE = 4;

  const filteredCompleted = useMemo(() => {
    const q = completedSearch.trim().toLowerCase();
    return completedList.filter(r => {
      if (q) {
        const matchName = r.customerName.toLowerCase().includes(q);
        const matchId = String(r.id).includes(q);
        if (!matchName && !matchId) return false;
      }
      const dateStr = (r.completionDate || r.updatedAt || "").slice(0, 10);
      if (completedDateFrom && dateStr < completedDateFrom) return false;
      if (completedDateTo && dateStr > completedDateTo) return false;
      return true;
    });
  }, [completedList, completedSearch, completedDateFrom, completedDateTo]);

  const completedTotalPages = Math.ceil(filteredCompleted.length / COMPLETED_PAGE_SIZE);
  const pagedCompleted = filteredCompleted.slice(
    completedPage * COMPLETED_PAGE_SIZE,
    (completedPage + 1) * COMPLETED_PAGE_SIZE,
  );

  const renderCompletedList = () => {
    if (loading) return <View style={s.center}><ActivityIndicator color={PRIMARY} /></View>;

    const hasFilter = completedSearch.trim() || completedDateFrom || completedDateTo;

    return (
      <View style={{ flex: 1 }}>
        {/* ── Filter bar ── */}
        <View style={s.cFilterBar}>
          <View style={s.cSearchRow}>
            <View style={s.cSearchWrap}>
              <Ionicons name="search-outline" size={16} color="#BABABA" />
              <TextInput
                style={s.cSearchInput}
                placeholder="고객명 또는 예약번호"
                placeholderTextColor="#BABABA"
                value={completedSearch}
                onChangeText={v => { setCompletedSearch(v); setCompletedPage(0); }}
              />
            </View>
            {hasFilter ? (
              <Pressable style={s.cResetBtn} onPress={() => {
                setCompletedSearch(""); setCompletedDateFrom(""); setCompletedDateTo(""); setCompletedPage(0);
              }}>
                <Text style={s.cResetBtnText}>초기화</Text>
              </Pressable>
            ) : null}
          </View>
          <View style={s.cDateRow}>
            <TextInput
              style={s.cDateInput}
              placeholder="시작일 YYYY-MM-DD"
              placeholderTextColor="#BABABA"
              value={completedDateFrom}
              onChangeText={v => { setCompletedDateFrom(v); setCompletedPage(0); }}
              maxLength={10}
            />
            <Text style={s.cDateSep}>~</Text>
            <TextInput
              style={s.cDateInput}
              placeholder="종료일 YYYY-MM-DD"
              placeholderTextColor="#BABABA"
              value={completedDateTo}
              onChangeText={v => { setCompletedDateTo(v); setCompletedPage(0); }}
              maxLength={10}
            />
          </View>
          <Text style={s.cCountText}>
            {hasFilter ? `${filteredCompleted.length}건 / 전체 ${completedList.length}건` : `전체 ${completedList.length}건`}
          </Text>
        </View>

        {/* ── List ── */}
        <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingBottom: 8 }}>
          {pagedCompleted.length === 0 ? (
            <View style={[s.center, { paddingVertical: 40 }]}>
              <Text style={s.emptyTitle}>{hasFilter ? "검색 결과가 없습니다" : "완료된 수선이 없습니다"}</Text>
            </View>
          ) : (
            pagedCompleted.map(r => {
              const isSelected = r.id === selectedId;
              return (
                <Pressable
                  key={r.id}
                  style={[s.cCard, isSelected && s.cCardSelected]}
                  onPress={() => setSelectedId(r.id)}
                >
                  {isSelected && <View style={s.selectedBar} />}
                  <View style={s.cCardInner}>
                    <View style={s.listAvatar}>
                      <Image
                        source={require("../assets/images/icon-profile-placeholder.png")}
                        style={{ width: 38, height: 38 }}
                        resizeMode="cover"
                      />
                    </View>
                    <View style={{ flex: 1, minWidth: 0 }}>
                      <View style={{ flexDirection: "row", alignItems: "center", gap: 6 }}>
                        <Text style={[s.listName, isSelected && { color: PRIMARY }]} numberOfLines={1}>{r.customerName}</Text>
                        <View style={s.cCompletedBadge}>
                          <Text style={s.cCompletedBadgeText}>완료</Text>
                        </View>
                      </View>
                      <Text style={s.listSub} numberOfLines={1}>{r.serviceTitle}</Text>
                      <View style={{ flexDirection: "row", alignItems: "center", gap: 6, marginTop: 3 }}>
                        <Text style={s.listResvNo}>#{r.id}</Text>
                        {r.totalPrice != null && (
                          <Text style={s.cPriceText}>{r.totalPrice.toLocaleString("ko-KR")}원</Text>
                        )}
                      </View>
                    </View>
                    <Text style={s.listDateRight}>{fmtCompletionDate(r.completionDate)}</Text>
                  </View>
                </Pressable>
              );
            })
          )}
        </ScrollView>

        {/* ── Pagination ── */}
        {completedTotalPages > 1 && (
          <View style={s.cPagination}>
            <Pressable
              style={[s.cPageBtn, completedPage === 0 && s.cPageBtnDisabled]}
              onPress={() => setCompletedPage(p => Math.max(0, p - 1))}
              disabled={completedPage === 0}
            >
              <Text style={[s.cPageBtnText, completedPage === 0 && { color: "#CCC" }]}>‹</Text>
            </Pressable>
            {Array.from({ length: completedTotalPages }, (_, i) => (
              <Pressable
                key={i}
                style={[s.cPageNum, i === completedPage && s.cPageNumActive]}
                onPress={() => setCompletedPage(i)}
              >
                <Text style={[s.cPageNumText, i === completedPage && s.cPageNumTextActive]}>{i + 1}</Text>
              </Pressable>
            ))}
            <Pressable
              style={[s.cPageBtn, completedPage >= completedTotalPages - 1 && s.cPageBtnDisabled]}
              onPress={() => setCompletedPage(p => Math.min(completedTotalPages - 1, p + 1))}
              disabled={completedPage >= completedTotalPages - 1}
            >
              <Text style={[s.cPageBtnText, completedPage >= completedTotalPages - 1 && { color: "#CCC" }]}>›</Text>
            </Pressable>
          </View>
        )}
      </View>
    );
  };

  /* ── Render detail ── */
  const renderPendingDetail = () => {
    if (!selectedId) return (
      <View style={s.center}>
        <Ionicons name="clipboard-outline" size={40} color="#D1D5DB" />
        <Text style={s.emptyTitle}>예약 건을 선택하세요</Text>
        <Text style={s.emptySub}>왼쪽 목록에서 예약 건을 클릭하면{"\n"}상세 정보를 확인할 수 있습니다.</Text>
      </View>
    );
    if (pendingDetailLoading) return <View style={s.center}><ActivityIndicator color={PRIMARY} size="large" /></View>;
    if (!pendingDetail) return <View style={s.center}><Text style={s.emptySub}>정보를 불러올 수 없습니다.</Text></View>;
    return (
      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingBottom: 40 }}>
        <View style={s.detailCard}>
          <View style={s.detailCustomerRow}>
            <View style={s.detailAvatar}>
              <Image source={require("../assets/images/icon-profile-placeholder.png")} style={{ width: 52, height: 52 }} resizeMode="cover" />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={s.detailName}>{pendingDetail.customerName}</Text>
              {pendingDetail.customerPhone ? <Text style={s.detailPhone}>{pendingDetail.customerPhone}</Text> : null}
            </View>
            <View style={s.pendingBadge}><Text style={s.pendingBadgeText}>확정 대기</Text></View>
          </View>
          <View style={s.detailDivider} />
          <View style={s.detailRow}>
            <Text style={s.detailLabel}>희망 예약일</Text>
            <Text style={s.detailValue}>{fmtScheduled(pendingDetail.scheduledAt)}</Text>
          </View>
          <View style={[s.detailRow, { marginBottom: 0 }]}>
            <Text style={s.detailLabel}>요청일</Text>
            <Text style={s.detailValue}>{fmtGroupDate(pendingDetail.createdAt)}</Text>
          </View>
        </View>

        <View style={s.detailCard}>
          <Text style={s.detailSectionTitle}>요청 서비스</Text>
          <View style={{ gap: 8, marginTop: 12 }}>
            {pendingDetail.serviceItems && pendingDetail.serviceItems.length > 0
              ? pendingDetail.serviceItems.map((item, i) => (
                <View key={i} style={s.serviceItemRow}>
                  <Text style={s.serviceItemName}>{item.name}</Text>
                  <Text style={s.serviceItemPrice}>{fmtPrice(item.price)}</Text>
                </View>
              ))
              : pendingDetail.serviceTitle.split(", ").filter(Boolean).map((sv, i) => (
                <View key={i} style={s.serviceItemRow}>
                  <Text style={s.serviceItemName}>{sv}</Text>
                  <Text style={s.serviceItemPrice}>-</Text>
                </View>
              ))}
            <View style={s.detailDivider} />
            <View style={s.serviceItemRow}>
              <Text style={[s.serviceItemName, { fontWeight: "700" }]}>합계</Text>
              <Text style={[s.serviceItemPrice, { color: PRIMARY, fontWeight: "800", fontSize: 16 }]}>{fmtPrice(pendingDetail.totalPrice)}</Text>
            </View>
          </View>
        </View>

        <View style={s.detailCard}>
          <Text style={s.detailSectionTitle}>예약 처리</Text>
          <Text style={s.detailHint}>예약을 확정하거나 거절하실 수 있습니다.</Text>
          <View style={s.actionRow}>
            <Pressable style={[s.rejectBtn, actionLoading && { opacity: 0.6 }]} onPress={() => handlePendingAction("CANCELLED")} disabled={actionLoading}>
              {actionLoading ? <ActivityIndicator color="#666" size="small" /> : <Text style={s.rejectBtnText}>거절</Text>}
            </Pressable>
            <Pressable style={[s.confirmBtn, actionLoading && { opacity: 0.6 }]} onPress={() => handlePendingAction("CONFIRMED")} disabled={actionLoading}>
              {actionLoading ? <ActivityIndicator color="#fff" size="small" /> : <Text style={s.confirmBtnText}>예약 확정</Text>}
            </Pressable>
          </View>
        </View>
      </ScrollView>
    );
  };

  const renderInProgressDetail = () => {
    const r = inProgressList.find(item => item.id === selectedId);
    if (!r) return (
      <View style={s.center}>
        <Text style={s.emptyIcon}>🪡</Text>
        <Text style={s.emptyTitle}>수선 건을 선택하세요</Text>
        <Text style={s.emptySub}>왼쪽 목록에서 수선 건을 클릭하면{"\n"}상세 정보와 진행 현황을 확인할 수 있습니다.</Text>
      </View>
    );
    const step = currentStepOf(r);
    const stepIdx = REPAIR_STEPS.indexOf(step);
    const left = daysLeft(r.completionDate);
    const paymentNotDone = step === "수거완료" && r.paymentRequestStatus !== "PAID" && r.paymentRequestStatus !== "RELEASED";
    const dateNotSet = step === "수거완료" && !r.completionDate;
    const hasNext = stepIdx < REPAIR_STEPS.length - 1 && !paymentNotDone && !dateNotSet;
    const hasPrev = stepIdx > 0;

    return (
      <>
      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingBottom: 40 }}>
        <ProgressBar currentStep={step} paymentStatus={r.paymentRequestStatus ?? null} />

        <View style={s.detailCard}>
          <View style={s.detailCustomerRow}>
            <View style={s.detailAvatar}>
              <Image source={require("../assets/images/icon-profile-placeholder.png")} style={{ width: 52, height: 52 }} resizeMode="cover" />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={s.detailName}>{r.customerName}</Text>
              <Pressable onPress={() => router.push(`/reservation/${r.id}` as never)}>
                <Text style={s.detailServiceLink}>{r.serviceTitle}</Text>
              </Pressable>
            </View>
            <View style={[s.detailStepBadge, { backgroundColor: step === "수선완료" ? "#E8F7EE" : "#F3F4F6" }]}>
              <Text style={[s.detailStepText, { color: step === "수선완료" ? PRIMARY : "#555" }]}>{STEP_DISPLAY[step] ?? step}</Text>
            </View>
          </View>
          {r.scheduledAt && (
            <View style={s.detailInfoRow}>
              <Text style={s.detailInfoLabel}>방문예정일</Text>
              <Text style={s.detailInfoValue}>{fmtScheduled(r.scheduledAt)}</Text>
            </View>
          )}
          {desktopOverlay && completionDateEdit?.id === r.id ? (
            /* ── 인라인 날짜 편집 ── */
            <View style={s.completionEditWrap}>
              <Text style={s.detailInfoLabel}>완료예정일</Text>
              {React.createElement("input", {
                type: "date",
                value: completionDateEdit.value,
                onChange: (e: any) => setCompletionDateEdit(prev => prev ? { ...prev, value: e.target.value } : null),
                style: {
                  flex: 1, fontSize: 13, padding: "5px 10px",
                  border: "1px solid #D1D5DB", borderRadius: 8,
                  outline: "none", cursor: "pointer", color: "#111",
                  backgroundColor: "#fff",
                },
              } as any)}
              <Pressable
                style={[s.completionSaveBtn, (!completionDateEdit.value || completionDateSaving) && { opacity: 0.5 }]}
                onPress={handleSaveCompletionDate}
                disabled={!completionDateEdit.value || completionDateSaving}
              >
                {completionDateSaving
                  ? <ActivityIndicator size="small" color="#fff" />
                  : <Text style={s.completionSaveBtnTxt}>저장</Text>}
              </Pressable>
              <Pressable style={s.completionCancelBtn} onPress={() => setCompletionDateEdit(null)}>
                <Text style={s.completionCancelBtnTxt}>취소</Text>
              </Pressable>
            </View>
          ) : (
            <View style={s.detailInfoRow}>
              <Text style={[s.detailInfoLabel, !r.completionDate && { color: "#E53935" }]}>완료예정일</Text>
              {r.completionDate ? (
                <Text style={[s.detailInfoValue, left !== null && left <= 0 && { color: "#E53935", fontWeight: "700" }]}>
                  {fmtCompletionDate(r.completionDate)}
                  {left !== null ? (left <= 0 ? "  만료" : `  D-${left}`) : ""}
                </Text>
              ) : (
                <Text style={[s.detailInfoValue, { color: "#E53935" }]}>미설정</Text>
              )}
              <Pressable
                style={s.detailEditBtn}
                onPress={() => desktopOverlay
                  ? setCompletionDateEdit({ id: r.id, value: r.completionDate ? r.completionDate.slice(0, 10) : new Date().toISOString().slice(0, 10) })
                  : router.push("/in-progress" as never)
                }
              >
                <Text style={s.detailEditBtnText}>{r.completionDate ? "수정" : "추가"}</Text>
              </Pressable>
            </View>
          )}
        </View>

        {/* ── 결제 섹션 (수거완료 단계) ── */}
        {step === "수거완료" && (
          <View style={s.detailCard}>
            <Text style={s.detailSectionTitle}>결제 요청</Text>
            {r.paymentRequestStatus == null && (
              <Pressable
                style={s.payReqBtn}
                onPress={() => setPaymentModalTarget(r)}
                disabled={paymentLoading === r.id}
              >
                {paymentLoading === r.id
                  ? <ActivityIndicator color="#fff" size="small" />
                  : <Text style={s.payReqBtnText}>결제 요청 보내기</Text>}
              </Pressable>
            )}
            {r.paymentRequestStatus === "PENDING" && (
              <View style={s.payPendingRow}>
                <View style={s.payPendingChip}>
                  <Text style={s.payPendingChipText}>결제 대기중</Text>
                </View>
                <Pressable
                  style={[s.payCancelBtn, paymentLoading === r.id && { opacity: 0.6 }]}
                  onPress={() => handleCancelPaymentRequest(r)}
                  disabled={paymentLoading === r.id}
                >
                  {paymentLoading === r.id
                    ? <ActivityIndicator color="#555" size="small" />
                    : <Text style={s.payCancelBtnText}>요청 취소</Text>}
                </Pressable>
              </View>
            )}
            {r.paymentRequestStatus === "PAID" && (
              <View style={s.payHeldChip}>
                <Text style={s.payHeldChipText}>✓ 결제 완료 · 에스크로 보관중</Text>
              </View>
            )}
            {r.paymentRequestStatus === "RELEASED" && (
              <View style={s.payReleasedChip}>
                <Text style={s.payReleasedChipText}>정산 완료</Text>
              </View>
            )}
          </View>
        )}

        <View style={s.detailCard}>
          <Text style={s.detailSectionTitle}>단계 변경</Text>
          {dateNotSet && <View style={s.warnBanner}><Text style={s.warnText}>완료 예정일 기입 후 다음 단계로 진행할 수 있습니다.</Text></View>}
          {paymentNotDone && <View style={s.warnBanner}><Text style={s.warnText}>결제 처리 후 다음 단계로 진행할 수 있습니다.</Text></View>}
          <View style={s.stepBtnRow}>
            <Pressable
              style={[s.stepPrevBtn, (!hasPrev || stepLoading) && s.stepBtnDisabled]}
              onPress={() => hasPrev && !stepLoading && handleStepChange(r, -1)}
              disabled={!hasPrev || stepLoading}
            >
              {stepLoading ? <ActivityIndicator color="#666" size="small" /> : <Text style={s.stepPrevBtnText}>← 이전</Text>}
            </Pressable>
            <Pressable
              style={[s.stepNextBtn, (!hasNext || stepLoading) && s.stepBtnDisabled]}
              onPress={() => hasNext && !stepLoading && handleStepChange(r, 1)}
              disabled={!hasNext || stepLoading}
            >
              {stepLoading ? <ActivityIndicator color="#fff" size="small" /> : <Text style={s.stepNextBtnText}>다음 →</Text>}
            </Pressable>
          </View>
        </View>

        {step === "수거대기" && (
          <View style={s.detailCard}>
            <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between", marginBottom: 12 }}>
              <Text style={s.detailSectionTitle}>수선 결과</Text>
              {!inlineRepairOpen && (
                <Pressable style={s.irEditBtn} onPress={() => openInlineRepair(r)}>
                  <Text style={s.irEditBtnText}>
                    {r.repairContent || (Array.isArray(r.repairImageUrls) && r.repairImageUrls.length > 0) ? "수정" : "+ 입력"}
                  </Text>
                </Pressable>
              )}
            </View>

            {!inlineRepairOpen ? (
              /* ── Preview mode ── */
              <View>
                {r.repairContent ? (
                  <Text style={{ fontSize: 14, color: "#333", lineHeight: 21 }}>{r.repairContent}</Text>
                ) : (
                  <Text style={{ fontSize: 13, color: "#AAA" }}>수선 결과 내용이 없습니다.</Text>
                )}
                {Array.isArray(r.repairImageUrls) && r.repairImageUrls.length > 0 && (
                  <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8, marginTop: 10 }}>
                    {r.repairImageUrls.map((url, i) => (
                      <Image key={i} source={{ uri: url }} style={s.irThumb} resizeMode="cover" />
                    ))}
                  </View>
                )}
              </View>
            ) : (
              /* ── Edit mode ── */
              <View style={{ gap: 12 }}>
                <TextInput
                  style={s.irContentInput}
                  placeholder="수선 결과 내용을 입력하세요"
                  placeholderTextColor="#BABABA"
                  value={inlineRepairContent}
                  onChangeText={setInlineRepairContent}
                  multiline
                  textAlignVertical="top"
                />

                <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
                  {inlineRepairImages.map((url, i) => (
                    <View key={i} style={{ position: "relative" }}>
                      <Image source={{ uri: url }} style={s.irThumb} resizeMode="cover" />
                      <Pressable
                        style={s.irThumbRemove}
                        onPress={() => setInlineRepairImages(prev => prev.filter((_, idx) => idx !== i))}
                      >
                        <Text style={s.irThumbRemoveText}>✕</Text>
                      </Pressable>
                    </View>
                  ))}
                  {inlineUploadingCount > 0 && (
                    <View style={[s.irThumb, { alignItems: "center", justifyContent: "center" }]}>
                      <ActivityIndicator color={PRIMARY} size="small" />
                    </View>
                  )}
                  {inlineRepairImages.length + inlineUploadingCount < 10 && (
                    <Pressable style={[s.irThumb, s.irAddBtn]} onPress={handleInlineRepairPickImage}>
                      <Text style={s.irAddBtnText}>+ 사진</Text>
                    </Pressable>
                  )}
                </View>

                <View style={{ flexDirection: "row", gap: 8 }}>
                  <Pressable
                    style={[s.irSaveBtn, (inlineRepairSaving || inlineUploadingCount > 0) && { opacity: 0.5 }]}
                    onPress={() => handleInlineRepairSave(r)}
                    disabled={inlineRepairSaving || inlineUploadingCount > 0}
                  >
                    {inlineRepairSaving ? <ActivityIndicator color="#fff" size="small" /> : <Text style={s.irSaveBtnText}>저장</Text>}
                  </Pressable>
                  <Pressable style={s.irCancelBtn} onPress={closeInlineRepair}>
                    <Text style={s.irCancelBtnText}>취소</Text>
                  </Pressable>
                </View>
              </View>
            )}
          </View>
        )}

        {!desktopOverlay && (
          <Pressable style={s.viewFullBtn} onPress={() => router.push("/in-progress" as never)}>
            <Text style={s.viewFullBtnText}>전체 화면에서 보기 →</Text>
          </Pressable>
        )}
      </ScrollView>

      <PaymentRequestModal
        visible={!!paymentModalTarget}
        reservation={paymentModalTarget}
        onClose={() => setPaymentModalTarget(null)}
        onConfirm={(extraAmount, extraReason) => {
          if (paymentModalTarget) handlePaymentRequest(paymentModalTarget, extraAmount, extraReason);
        }}
        loading={paymentModalTarget !== null && paymentLoading === paymentModalTarget.id}
      />
    </>
    );
  };

  const renderCompletedDetail = () => {
    if (!selectedId) return (
      <View style={s.center}>
        <Ionicons name="checkmark-circle-outline" size={40} color="#D1D5DB" />
        <Text style={s.emptyTitle}>수선 건을 선택하세요</Text>
        <Text style={s.emptySub}>왼쪽 목록에서 수선 건을 클릭하면{"\n"}상세 정보를 확인할 수 있습니다.</Text>
      </View>
    );
    if (completedDetailLoading) return <View style={s.center}><ActivityIndicator color={PRIMARY} size="large" /></View>;
    if (!completedDetail) return <View style={s.center}><Text style={s.emptySub}>정보를 불러올 수 없습니다.</Text></View>;

    const pr = completedDetail.paymentRequest;
    const payLabel = !pr ? "결제 없음" : pr.status === "PAID" ? "결제 완료" : pr.status === "RELEASED" ? "정산 완료" : pr.status === "SETTLEMENT_REQUESTED" ? "정산 신청됨" : "결제 대기";
    const payColor = !pr ? "#888" : pr.status === "PAID" ? "#2563EB" : pr.status === "RELEASED" ? PRIMARY : pr.status === "SETTLEMENT_REQUESTED" ? "#D97706" : "#888";
    const imgs = Array.isArray(completedDetail.repairImageUrls) ? completedDetail.repairImageUrls : [];

    return (
      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingBottom: 40 }}>
        {/* ── 고객 & 기본 정보 ── */}
        <View style={s.detailCard}>
          <View style={s.detailCustomerRow}>
            <View style={s.detailAvatar}>
              <Image source={require("../assets/images/icon-profile-placeholder.png")} style={{ width: 52, height: 52 }} resizeMode="cover" />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={s.detailName}>{completedDetail.customerName}</Text>
              <Text style={s.detailSub}>{completedDetail.serviceTitle}</Text>
              <Text style={[s.detailSub, { color: "#BBBBBB", fontSize: 11, marginTop: 2 }]}>#{completedDetail.id}</Text>
            </View>
            <View style={[s.payStatusBadge, { backgroundColor: payColor + "18", alignSelf: "flex-start" as any }]}>
              <Text style={[s.payStatusText, { color: payColor }]}>{payLabel}</Text>
            </View>
          </View>
          <View style={s.detailDivider} />
          <View style={s.detailRow}>
            <Text style={s.detailLabel}>완료일</Text>
            <Text style={s.detailValue}>{fmtDate(completedDetail.completionDate)}</Text>
          </View>
          <View style={[s.detailRow, { marginBottom: 0 }]}>
            <Text style={s.detailLabel}>결제 금액</Text>
            <Text style={[s.detailValue, { fontWeight: "800", fontSize: 16 }]}>{fmtPrice(pr?.totalAmount ?? completedDetail.totalPrice)}</Text>
          </View>
        </View>

        {/* ── 수선 내용 & 사진 ── */}
        {(completedDetail.repairContent || imgs.length > 0) ? (
          <View style={s.detailCard}>
            <Text style={s.detailSectionTitle}>수선 결과</Text>
            {completedDetail.repairContent ? (
              <Text style={s.repairContentText}>{completedDetail.repairContent}</Text>
            ) : null}
            {imgs.length > 0 && (
              desktopOverlay ? (
                /* ── 데스크탑: 2열 그리드 ── */
                <View style={cd.imgGrid}>
                  {imgs.map((url, i) => (
                    <Pressable
                      key={i}
                      onPress={() => setCompletedLightboxUrl(url)}
                      style={[cd.imgCell, imgs.length === 1 && cd.imgCellFull]}
                    >
                      <Image source={{ uri: url }} style={cd.imgCellImg} resizeMode="cover" />
                      <View style={cd.imgOverlay}>
                        <Ionicons name="search-outline" size={18} color="#fff" />
                      </View>
                    </Pressable>
                  ))}
                </View>
              ) : (
                /* ── 모바일: 가로 스크롤 ── */
                <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginTop: 12 }}>
                  <View style={{ flexDirection: "row", gap: 8 }}>
                    {imgs.map((url, i) => (
                      <Pressable key={i} onPress={() => setCompletedLightboxUrl(url)}>
                        <Image source={{ uri: url }} style={s.repairImage} resizeMode="cover" />
                      </Pressable>
                    ))}
                  </View>
                </ScrollView>
              )
            )}
            {imgs.length === 0 && !completedDetail.repairContent && null}
          </View>
        ) : (
          <View style={[s.detailCard, { alignItems: "center" as any, paddingVertical: 24 }]}>
            <Ionicons name="camera-outline" size={32} color="#D1D5DB" style={{ marginBottom: 8 }} />
            <Text style={[s.detailSectionTitle, { textAlign: "center" as any }]}>수선 결과 사진 없음</Text>
            <Text style={[s.emptySub, { textAlign: "center" as any }]}>아직 등록된 수선 결과 사진이 없습니다.</Text>
          </View>
        )}

        {/* ── 정산 신청 ── */}
        {pr && pr.status === "PAID" && !pr.settlementRequestedAt && (
          <View style={s.detailCard}>
            <Text style={s.detailSectionTitle}>정산 신청</Text>
            <Pressable
              style={[s.settlementBtn, settlementLoading && { opacity: 0.6 }]}
              onPress={handleSettlement}
              disabled={settlementLoading}
            >
              {settlementLoading ? <ActivityIndicator color="#fff" size="small" /> : <Text style={s.settlementBtnText}>정산 신청하기</Text>}
            </Pressable>
          </View>
        )}

        {!desktopOverlay && (
          <Pressable style={s.viewFullBtn} onPress={() => router.push("/completed-repairs" as never)}>
            <Text style={s.viewFullBtnText}>전체 화면에서 보기 →</Text>
          </Pressable>
        )}
      </ScrollView>
    );
  };

  /* ── Desktop overlay render: 캘린더 자리에 카드 목록 패널 ── */
  if (desktopOverlay) {
    const OVERLAY_TITLES: Record<SectionType, string> = {
      pending: "예약 확인 대기",
      inProgress: "수선 진행 중",
      completed: "수선 완료",
    };

    const renderOverlayPendingItems = () => {
      if (loading) return <View style={ov.center}><ActivityIndicator color={PRIMARY} /></View>;
      if (pendingList.length === 0) return (
        <View style={ov.center}>
          <Text style={ov.emptyText}>대기 중인 예약이 없습니다</Text>
        </View>
      );
      const groups = groupByDate(
        pendingList,
        r => { const d = new Date(r.createdAt); return `${d.getFullYear()}-${d.getMonth()}-${d.getDate()}`; },
        r => fmtGroupDate(r.createdAt),
      );
      return (
        <>
          {groups.map(g => (
            <View key={g.key} style={{ marginBottom: 8 }}>
              <Text style={ov.groupLabel}>{g.label}</Text>
              {g.items.map(r => (
                <Pressable
                  key={r.id}
                  style={ov.customerCard}
                  onPress={() => setSelectedId(r.id)}
                >
                  <View style={ov.cardHeader}>
                    <View style={ov.avatarWrap}>
                      <Image
                        source={require("../assets/images/icon-profile-placeholder.png")}
                        style={{ width: 36, height: 36 }}
                        resizeMode="cover"
                      />
                    </View>
                    <Text style={ov.customerName}>{r.customerName}</Text>
                    <Text style={ov.cardArrow}>›</Text>
                  </View>
                  <View style={ov.cardDivider} />
                  <View style={ov.cardRow}>
                    <Text style={ov.cardLabel}>예약번호</Text>
                    <Text style={ov.cardResvNo}>#{r.id}</Text>
                  </View>
                  <View style={ov.cardRow}>
                    <Text style={ov.cardLabel}>희망 예약일</Text>
                    <Text style={ov.cardValue}>{fmtScheduled(r.scheduledAt)}</Text>
                  </View>
                  <View style={ov.cardRow}>
                    <Text style={ov.cardLabel}>요청 서비스</Text>
                    <View style={ov.serviceTag}>
                      <Text style={ov.serviceTagText} numberOfLines={1}>{r.serviceTitle}</Text>
                    </View>
                  </View>
                  <View style={[ov.cardRow, { marginBottom: 0 }]}>
                    <Text style={ov.cardLabel}>합계</Text>
                    <Text style={ov.cardTotal}>{fmtPrice(r.totalPrice)}</Text>
                  </View>
                </Pressable>
              ))}
            </View>
          ))}
        </>
      );
    };

    const renderOverlayInProgressItems = () => {
      if (loading) return <View style={ov.center}><ActivityIndicator color={PRIMARY} /></View>;
      if (inProgressList.length === 0) return (
        <View style={ov.center}>
          <Text style={ov.emptyText}>진행 중인 수선이 없습니다</Text>
        </View>
      );
      return (
        <>
          {inProgressList.map(r => {
            const step = currentStepOf(r);
            const left = daysLeft(r.completionDate);
            return (
              <Pressable
                key={r.id}
                style={ov.customerCard}
                onPress={() => setSelectedId(r.id)}
              >
                <View style={ov.cardHeader}>
                  <View style={ov.avatarWrap}>
                    <Image
                      source={require("../assets/images/icon-profile-placeholder.png")}
                      style={{ width: 36, height: 36 }}
                      resizeMode="cover"
                    />
                  </View>
                  <Text style={ov.customerName}>{r.customerName}</Text>
                  <View style={[ov.stepBadge, { backgroundColor: step === "수선완료" ? "#E8F7EE" : "#F3F4F6" }]}>
                    <Text style={[ov.stepBadgeText, { color: step === "수선완료" ? PRIMARY : "#555" }]}>{STEP_DISPLAY[step] ?? step}</Text>
                  </View>
                  <Text style={ov.cardArrow}>›</Text>
                </View>
                <View style={ov.cardDivider} />
                <View style={ov.cardRow}>
                  <Text style={ov.cardLabel}>예약번호</Text>
                  <Text style={ov.cardResvNo}>#{r.id}</Text>
                </View>
                <View style={ov.cardRow}>
                  <Text style={ov.cardLabel}>희망 예약일</Text>
                  <Text style={ov.cardValue}>{fmtScheduled(r.scheduledAt)}</Text>
                </View>
                <View style={ov.cardRow}>
                  <Text style={ov.cardLabel}>요청 서비스</Text>
                  <View style={ov.serviceTag}>
                    <Text style={ov.serviceTagText} numberOfLines={1}>{r.serviceTitle}</Text>
                  </View>
                </View>
                <View style={[ov.cardRow, { marginBottom: 0 }]}>
                  <Text style={ov.cardLabel}>합계</Text>
                  <Text style={ov.cardTotal}>{fmtPrice(r.totalPrice)}</Text>
                </View>
                {left !== null && (
                  <Text style={[ov.daysLeftText, left <= 0 && { color: "#E53935" }]}>
                    {left <= 0 ? "D-day" : `D-${left}`}
                  </Text>
                )}
              </Pressable>
            );
          })}
        </>
      );
    };

    const renderOverlayCompletedItems = () => {
      if (loading) return <View style={ov.center}><ActivityIndicator color={PRIMARY} /></View>;
      if (completedList.length === 0) return (
        <View style={ov.center}>
          <Text style={ov.emptyText}>완료된 수선이 없습니다</Text>
        </View>
      );
      const groups = groupByDate(
        completedList,
        r => { const d = new Date(r.updatedAt); return `${d.getFullYear()}-${d.getMonth()}-${d.getDate()}`; },
        r => fmtCompletionGroup(r.updatedAt),
      );
      return (
        <>
          {groups.map(g => (
            <View key={g.key} style={{ marginBottom: 8 }}>
              <Text style={ov.groupLabel}>{g.label}</Text>
              {g.items.map(r => (
                <Pressable
                  key={r.id}
                  style={ov.customerCard}
                  onPress={() => setSelectedId(r.id)}
                >
                  <View style={ov.cardHeader}>
                    <View style={ov.avatarWrap}>
                      <Image
                        source={require("../assets/images/icon-profile-placeholder.png")}
                        style={{ width: 36, height: 36 }}
                        resizeMode="cover"
                      />
                    </View>
                    <Text style={ov.customerName}>{r.customerName}</Text>
                    <Text style={ov.cardArrow}>›</Text>
                  </View>
                  <View style={ov.cardDivider} />
                  <View style={ov.cardRow}>
                    <Text style={ov.cardLabel}>예약번호</Text>
                    <Text style={ov.cardResvNo}>#{r.id}</Text>
                  </View>
                  <View style={ov.cardRow}>
                    <Text style={ov.cardLabel}>완료일</Text>
                    <Text style={ov.cardValue}>{fmtCompletionDate(r.completionDate)}</Text>
                  </View>
                  <View style={ov.cardRow}>
                    <Text style={ov.cardLabel}>서비스</Text>
                    <View style={ov.serviceTag}>
                      <Text style={ov.serviceTagText} numberOfLines={1}>{r.serviceTitle}</Text>
                    </View>
                  </View>
                  <View style={[ov.cardRow, { marginBottom: 0 }]}>
                    <Text style={ov.cardLabel}>합계</Text>
                    <Text style={ov.cardTotal}>{fmtPrice(r.totalPrice)}</Text>
                  </View>
                </Pressable>
              ))}
            </View>
          ))}
        </>
      );
    };

    /* 헤더 타이틀: selectedId가 있으면 고객명, 없으면 섹션 타이틀 */
    const ovCustomerName = selectedId
      ? (section === "pending"
          ? pendingList.find(r => r.id === selectedId)?.customerName
          : section === "inProgress"
          ? inProgressList.find(r => r.id === selectedId)?.customerName
          : completedList.find(r => r.id === selectedId)?.customerName)
      : undefined;

    return (
      <View style={ov.root}>
        {/* 헤더 */}
        <View style={ov.header}>
          <Pressable
            style={ov.backBtn}
            onPress={() => selectedId ? setSelectedId(null) : onBack()}
            hitSlop={12}
            accessibilityLabel="뒤로가기"
            accessibilityRole="button"
          >
            <Image
              source={require("../assets/images/expert-icon-chevron-left.png")}
              style={[ov.backIcon, { tintColor: "#222" }]}
              resizeMode="contain"
            />
          </Pressable>
          <Text style={ov.headerTitle}>
            {ovCustomerName ?? OVERLAY_TITLES[section]}
          </Text>
        </View>

        {selectedId ? (
          /* ── 인라인 상세 뷰 ── */
          <View style={ov.detailWrap}>
            {section === "pending" && renderPendingDetail()}
            {section === "inProgress" && renderInProgressDetail()}
            {section === "completed" && renderCompletedDetail()}
          </View>
        ) : (
          /* ── 카드 목록 ── */
          <ScrollView
            showsVerticalScrollIndicator={false}
            contentContainerStyle={ov.scrollContent}
          >
            {/* 예약 건수 강조 텍스트 */}
            <Text style={ov.countHeadline}>
              <Text style={ov.countNumber}>{count}건</Text>
              {"의 "}
              {section === "pending" ? "예약을 확정해주세요" : section === "inProgress" ? "수선이 진행 중입니다" : "수선이 완료되었습니다"}
            </Text>

            {/* 카드 목록 */}
            {section === "pending" && renderOverlayPendingItems()}
            {section === "inProgress" && renderOverlayInProgressItems()}
            {section === "completed" && renderOverlayCompletedItems()}
          </ScrollView>
        )}

        {/* ── 완료 사진 라이트박스 ── */}
        {completedLightboxUrl && (
          <Modal visible transparent animationType="fade" onRequestClose={() => setCompletedLightboxUrl(null)}>
            <Pressable style={lb.overlay} onPress={() => setCompletedLightboxUrl(null)}>
              <Pressable style={lb.closeBtn} onPress={() => setCompletedLightboxUrl(null)}>
                <Text style={lb.closeText}>✕</Text>
              </Pressable>
              <Image source={{ uri: completedLightboxUrl }} style={lb.img} resizeMode="contain" />
            </Pressable>
          </Modal>
        )}
      </View>
    );
  }

  return (
    <View style={s.root}>
      {/* ── 헤더 (3개 섹션 모두 동일 구조) ── */}
      <View style={s.header}>
        <Pressable style={s.backBtn} onPress={onBack} hitSlop={12}>
          <Image
            source={require("../assets/images/expert-icon-chevron-left.png")}
            style={[s.backIcon, { tintColor: "#222" }]}
            resizeMode="contain"
          />
        </Pressable>
        <Text style={s.pageTitle}>{SECTION_TITLES[section]}</Text>
        <View style={s.countBadge}>
          <Text style={s.countText}>{count}건</Text>
        </View>
      </View>

      {/* ── 좌우 분할 (3개 섹션 동일 레이아웃) ── */}
      <View style={s.splitLayout}>
        {/* 왼쪽: 리스트 */}
        <View style={s.listCol}>
          {section === "pending" && renderPendingList()}
          {section === "inProgress" && renderInProgressList()}
          {section === "completed" && renderCompletedList()}
        </View>

        {/* 오른쪽: 상세 */}
        <View style={s.detailCol}>
          {section === "pending" && renderPendingDetail()}
          {section === "inProgress" && renderInProgressDetail()}
          {section === "completed" && renderCompletedDetail()}
        </View>
      </View>

      {/* ── 완료 사진 라이트박스 ── */}
      {completedLightboxUrl && (
        <Modal visible transparent animationType="fade" onRequestClose={() => setCompletedLightboxUrl(null)}>
          <Pressable style={lb.overlay} onPress={() => setCompletedLightboxUrl(null)}>
            <Pressable style={lb.closeBtn} onPress={() => setCompletedLightboxUrl(null)}>
              <Text style={lb.closeText}>✕</Text>
            </Pressable>
            <Image source={{ uri: completedLightboxUrl }} style={lb.img} resizeMode="contain" />
          </Pressable>
        </Modal>
      )}
    </View>
  );
}

const s = StyleSheet.create({
  root: {
    flex: 1,
    flexDirection: "column",
    backgroundColor: "#F5F6F8",
  },

  /* ── 헤더 ── */
  header: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 24,
    paddingVertical: 16,
    gap: 12,
    borderBottomWidth: 1,
    borderBottomColor: "#EBEBEB",
    backgroundColor: "#F5F6F8",
  },
  backBtn: { padding: 4 },
  backIcon: { width: 9, height: 16 },
  pageTitle: { flex: 1, fontSize: 20, fontWeight: "800", color: "#131415" },
  countBadge: {
    backgroundColor: "#E8F7EE",
    borderRadius: 12,
    paddingHorizontal: 10,
    paddingVertical: 4,
  },
  countText: { fontSize: 13, fontWeight: "700", color: PRIMARY },

  /* ── 분할 레이아웃 ── */
  splitLayout: {
    flex: 1,
    flexDirection: "row",
    overflow: "hidden" as any,
  },
  listCol: {
    width: 300,
    flexShrink: 0,
    borderRightWidth: 1,
    borderRightColor: "#EBEBEB",
    backgroundColor: "#fff",
    overflow: "hidden" as any,
  },
  detailCol: {
    flex: 1,
    padding: 24,
    overflow: "hidden" as any,
  },

  /* ── 리스트 아이템 ── */
  center: { flex: 1, alignItems: "center", justifyContent: "center", padding: 32, gap: 8 },
  emptyIcon: { fontSize: 36, marginBottom: 8 },
  emptyTitle: { fontSize: 14, fontWeight: "600", color: "#C0C2C6", textAlign: "center" },
  emptySub: { fontSize: 12, color: "#D0D3D8", textAlign: "center", lineHeight: 18 },
  groupLabel: {
    fontSize: 12,
    fontWeight: "700",
    color: "#999",
    paddingHorizontal: 16,
    paddingTop: 14,
    paddingBottom: 6,
    backgroundColor: "#FAFAFA",
    borderBottomWidth: 1,
    borderBottomColor: "#F0F0F0",
  },
  listItem: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: "#F5F6F8",
    position: "relative" as any,
  },
  listItemSelected: { backgroundColor: "#F0FBF4" },
  selectedBar: {
    position: "absolute" as any,
    left: 0, top: 0, bottom: 0,
    width: 3,
    backgroundColor: PRIMARY,
    borderRadius: 2,
  },
  listAvatar: {
    width: 38, height: 38,
    borderRadius: 19,
    overflow: "hidden",
    backgroundColor: "#F0F0F0",
    flexShrink: 0,
  },
  listName: { fontSize: 14, fontWeight: "700", color: "#131415" },
  listSub: { fontSize: 12, color: "#888", marginTop: 2 },
  listResvNo: { fontSize: 11, color: "#C0C2C6", marginTop: 2 },
  listDaysLeft: { fontSize: 11, color: "#888", fontWeight: "600" },
  listDateRight: { fontSize: 12, color: "#888", flexShrink: 0 },
  newBadge: {
    backgroundColor: "#FEF3C7",
    borderRadius: 8,
    paddingHorizontal: 7,
    paddingVertical: 2,
  },
  newBadgeText: { fontSize: 11, fontWeight: "700", color: "#92400E" },
  stepPill: {
    borderRadius: 8,
    paddingHorizontal: 7,
    paddingVertical: 2,
  },
  stepPillText: { fontSize: 11, fontWeight: "700" },

  /* ── 상세 패널 ── */
  detailCard: {
    backgroundColor: "#fff",
    borderRadius: 16,
    padding: 20,
    marginBottom: 16,
    borderWidth: 1,
    borderColor: "#EBEBEB",
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.04,
    shadowRadius: 4,
  },
  detailCustomerRow: { flexDirection: "row", alignItems: "center", gap: 14, marginBottom: 16 },
  detailAvatar: {
    width: 52, height: 52,
    borderRadius: 26,
    overflow: "hidden",
    backgroundColor: "#F0F0F0",
    flexShrink: 0,
  },
  detailName: { fontSize: 18, fontWeight: "700", color: "#111" },
  detailPhone: { fontSize: 14, color: "#888", marginTop: 3 },
  detailSub: { fontSize: 13, color: "#888", marginTop: 3 },
  detailServiceLink: { fontSize: 13, color: PRIMARY, marginTop: 3, textDecorationLine: "underline" as any },
  detailDivider: { height: 1, backgroundColor: "#F0F1F3", marginBottom: 14 },
  detailRow: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", marginBottom: 10 },
  detailLabel: { fontSize: 13, color: "#888", fontWeight: "500" },
  detailValue: { fontSize: 13, color: "#111", fontWeight: "600", flex: 1, textAlign: "right" as any },
  detailInfoRow: { flexDirection: "row", alignItems: "center", gap: 8, marginTop: 10 },
  detailInfoLabel: { fontSize: 13, color: "#888", width: 70 },
  detailInfoValue: { flex: 1, fontSize: 13, color: "#111", fontWeight: "600" },
  detailEditBtn: { backgroundColor: "#F0F2F5", borderRadius: 8, paddingHorizontal: 10, paddingVertical: 4 },
  detailEditBtnText: { fontSize: 12, fontWeight: "600", color: "#555" },

  /* ── 결제 섹션 ── */
  payReqBtn: { backgroundColor: PRIMARY, borderRadius: 10, paddingVertical: 11, alignItems: "center" },
  payReqBtnText: { fontSize: 14, fontWeight: "700", color: "#fff" },
  payPendingRow: { flexDirection: "row", alignItems: "center", gap: 10 },
  payPendingChip: { backgroundColor: "#FEF3C7", borderRadius: 20, paddingHorizontal: 12, paddingVertical: 6 },
  payPendingChipText: { fontSize: 13, fontWeight: "700", color: "#92400E" },
  payCancelBtn: { backgroundColor: "#F0F2F5", borderRadius: 8, paddingHorizontal: 12, paddingVertical: 7 },
  payCancelBtnText: { fontSize: 13, fontWeight: "600", color: "#555" },
  payHeldChip: { backgroundColor: "#EFF6FF", borderRadius: 10, paddingHorizontal: 14, paddingVertical: 9, alignSelf: "flex-start" as any },
  payHeldChipText: { fontSize: 13, fontWeight: "700", color: "#2563EB" },
  payReleasedChip: { backgroundColor: "#E8F7EE", borderRadius: 10, paddingHorizontal: 14, paddingVertical: 9, alignSelf: "flex-start" as any },
  payReleasedChipText: { fontSize: 13, fontWeight: "700", color: PRIMARY },

  /* ── 완료예정일 인라인 편집 ── */
  completionEditWrap: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    marginTop: 10,
  },
  completionSaveBtn: {
    backgroundColor: PRIMARY,
    borderRadius: 8,
    paddingHorizontal: 14,
    paddingVertical: 6,
    alignItems: "center",
    justifyContent: "center",
    minWidth: 48,
  },
  completionSaveBtnTxt: { fontSize: 13, fontWeight: "700", color: "#fff" },
  completionCancelBtn: {
    backgroundColor: "#F0F2F5",
    borderRadius: 8,
    paddingHorizontal: 10,
    paddingVertical: 6,
  },
  completionCancelBtnTxt: { fontSize: 13, fontWeight: "600", color: "#666" },
  detailStepBadge: { borderRadius: 10, paddingHorizontal: 10, paddingVertical: 4 },
  detailStepText: { fontSize: 13, fontWeight: "700" },

  pendingBadge: { backgroundColor: "#FEF3C7", borderRadius: 10, paddingHorizontal: 10, paddingVertical: 4 },
  pendingBadgeText: { fontSize: 12, fontWeight: "700", color: "#92400E" },
  detailSectionTitle: { fontSize: 15, fontWeight: "700", color: "#111", marginBottom: 6 },
  detailHint: { fontSize: 12, color: "#999", marginBottom: 14 },
  serviceItemRow: { flexDirection: "row", alignItems: "center", justifyContent: "space-between" },
  serviceItemName: { fontSize: 14, color: "#444" },
  serviceItemPrice: { fontSize: 14, color: "#555", fontWeight: "600" },
  actionRow: { flexDirection: "row", gap: 12, marginTop: 16 },
  rejectBtn: {
    flex: 1,
    paddingVertical: 13,
    borderRadius: 12,
    borderWidth: 1.5,
    borderColor: "#D0D0D0",
    alignItems: "center",
  },
  rejectBtnText: { fontSize: 15, fontWeight: "700", color: "#555" },
  confirmBtn: {
    flex: 2,
    paddingVertical: 13,
    borderRadius: 12,
    backgroundColor: PRIMARY,
    alignItems: "center",
  },
  confirmBtnText: { fontSize: 15, fontWeight: "700", color: "#fff" },

  /* ── Step change ── */
  warnBanner: {
    backgroundColor: "#FFF7ED",
    borderRadius: 10,
    padding: 12,
    marginBottom: 12,
    borderLeftWidth: 3,
    borderLeftColor: "#D97706",
  },
  warnText: { fontSize: 12, color: "#92400E", lineHeight: 17 },
  stepBtnRow: { flexDirection: "row", gap: 12, marginTop: 12 },
  stepPrevBtn: {
    flex: 1, paddingVertical: 12, borderRadius: 10,
    borderWidth: 1.5, borderColor: "#D0D0D0",
    alignItems: "center",
  },
  stepPrevBtnText: { fontSize: 14, fontWeight: "700", color: "#555" },
  stepNextBtn: {
    flex: 1, paddingVertical: 12, borderRadius: 10,
    backgroundColor: PRIMARY, alignItems: "center",
  },
  stepNextBtnText: { fontSize: 14, fontWeight: "700", color: "#fff" },
  stepBtnDisabled: { opacity: 0.4 },
  linkBtn: {
    backgroundColor: "#F5F6F8",
    borderRadius: 10,
    paddingVertical: 12,
    alignItems: "center",
    marginTop: 8,
    borderWidth: 1,
    borderColor: "#E0E0E0",
  },
  linkBtnText: { fontSize: 14, fontWeight: "600", color: "#555" },

  /* ── Inline repair result form ── */
  irEditBtn: {
    backgroundColor: "#F0FAF4",
    borderRadius: 8,
    paddingVertical: 6,
    paddingHorizontal: 14,
    borderWidth: 1,
    borderColor: "#2DB25E",
  },
  irEditBtnText: { fontSize: 13, fontWeight: "700", color: "#2DB25E" },
  irContentInput: {
    borderWidth: 1,
    borderColor: "#E0E0E0",
    borderRadius: 10,
    padding: 12,
    fontSize: 14,
    color: "#111",
    minHeight: 100,
    backgroundColor: "#FAFAFA",
  },
  irThumb: { width: 76, height: 76, borderRadius: 8, backgroundColor: "#EFEFEF" },
  irThumbRemove: {
    position: "absolute",
    top: -6,
    right: -6,
    backgroundColor: "#FF3B30",
    borderRadius: 10,
    width: 20,
    height: 20,
    alignItems: "center",
    justifyContent: "center",
  },
  irThumbRemoveText: { color: "#fff", fontSize: 11, fontWeight: "700" },
  irAddBtn: { alignItems: "center", justifyContent: "center", borderWidth: 1.5, borderColor: "#DDD", borderStyle: "dashed", backgroundColor: "#F9F9F9" },
  irAddBtnText: { fontSize: 12, color: "#888" },
  irSaveBtn: { flex: 1, backgroundColor: "#2DB25E", borderRadius: 10, paddingVertical: 12, alignItems: "center" },
  irSaveBtnText: { fontSize: 15, fontWeight: "700", color: "#fff" },
  irCancelBtn: { flex: 1, backgroundColor: "#F0F0F0", borderRadius: 10, paddingVertical: 12, alignItems: "center" },
  irCancelBtnText: { fontSize: 15, fontWeight: "600", color: "#555" },

  /* ── Completed detail ── */
  payStatusBadge: { borderRadius: 8, paddingHorizontal: 10, paddingVertical: 3 },
  payStatusText: { fontSize: 12, fontWeight: "700" },
  repairContentText: { fontSize: 14, color: "#444", lineHeight: 22, marginTop: 8 },
  repairImage: { width: 100, height: 100, borderRadius: 10, backgroundColor: "#E4E6EA" },
  settlementBtn: {
    backgroundColor: "#2563EB",
    borderRadius: 12,
    paddingVertical: 13,
    alignItems: "center",
    marginTop: 10,
  },
  settlementBtnText: { fontSize: 15, fontWeight: "700", color: "#fff" },

  viewFullBtn: {
    paddingVertical: 12,
    alignItems: "center",
    borderRadius: 10,
    backgroundColor: "#F5F6F8",
    borderWidth: 1,
    borderColor: "#E0E0E0",
  },
  viewFullBtnText: { fontSize: 13, color: "#888", fontWeight: "600" },

  /* ── Progress bar ── */
  progressWrap: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "#fff",
    borderRadius: 16,
    padding: 20,
    marginBottom: 16,
    borderWidth: 1,
    borderColor: "#EBEBEB",
    gap: 0,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.04,
    shadowRadius: 4,
  },
  progressStep: { alignItems: "center", gap: 6, minWidth: 52 },
  progressDot: {
    width: 18, height: 18,
    borderRadius: 9,
    backgroundColor: "#E0E0E0",
    borderWidth: 2,
    borderColor: "#D0D0D0",
    alignItems: "center",
    justifyContent: "center",
  },
  progressDotActive: { backgroundColor: PRIMARY, borderColor: PRIMARY },
  progressDotDone: { backgroundColor: "#A7D7BC", borderColor: "#A7D7BC" },
  progressDotInner: { width: 6, height: 6, borderRadius: 3, backgroundColor: "#fff" },
  progressLabel: { fontSize: 10, color: "#AAA", fontWeight: "500", textAlign: "center" },
  progressLabelActive: { color: PRIMARY, fontWeight: "700" },
  progressLine: { flex: 1, height: 2, backgroundColor: "#E0E0E0", marginBottom: 18 },
  progressLineDone: { backgroundColor: PRIMARY },
});

/* ── Desktop Overlay Styles ── */
const ov = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: "#fff",
    borderRadius: 20,
    borderWidth: 1,
    borderColor: "#EBEBEB",
    overflow: "hidden" as any,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.05,
    shadowRadius: 8,
  },

  header: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 20,
    paddingVertical: 16,
    borderBottomWidth: 1,
    borderBottomColor: "#F0F0F0",
    gap: 12,
  },
  backBtn: { padding: 4 },
  backIcon: { width: 9, height: 16 },
  headerTitle: { flex: 1, fontSize: 16, fontWeight: "700", color: "#131415", textAlign: "center" as any, marginRight: 25 },

  scrollContent: {
    padding: 20,
    paddingBottom: 40,
    gap: 4,
  },

  countHeadline: {
    fontSize: 22,
    fontWeight: "700",
    color: "#131415",
    marginBottom: 20,
    lineHeight: 30,
  },
  countNumber: {
    fontSize: 22,
    fontWeight: "900",
    color: PRIMARY,
  },

  groupLabel: {
    fontSize: 13,
    fontWeight: "700",
    color: PRIMARY,
    marginBottom: 10,
    marginTop: 4,
  },

  customerCard: {
    backgroundColor: "#fff",
    borderRadius: 14,
    borderWidth: 1,
    borderColor: "#EBEBEB",
    padding: 16,
    marginBottom: 12,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.04,
    shadowRadius: 4,
  },

  cardHeader: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    marginBottom: 12,
  },
  avatarWrap: {
    width: 36,
    height: 36,
    borderRadius: 18,
    overflow: "hidden",
    backgroundColor: "#F0F0F0",
    flexShrink: 0,
  },
  customerName: {
    flex: 1,
    fontSize: 15,
    fontWeight: "700",
    color: "#131415",
  },
  cardArrow: {
    fontSize: 18,
    color: "#BDBDBD",
    fontWeight: "400",
  },
  stepBadge: {
    borderRadius: 8,
    paddingHorizontal: 8,
    paddingVertical: 3,
  },
  stepBadgeText: {
    fontSize: 11,
    fontWeight: "700",
  },

  cardDivider: {
    height: 1,
    backgroundColor: "#F0F1F3",
    marginBottom: 10,
  },

  cardRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: 8,
  },
  cardLabel: {
    fontSize: 13,
    color: "#888",
    fontWeight: "500",
  },
  cardValue: {
    fontSize: 13,
    color: "#111",
    fontWeight: "600",
  },
  cardTotal: {
    fontSize: 14,
    fontWeight: "800",
    color: "#131415",
  },
  cardResvNo: { fontSize: 12, color: "#AAAAAA", fontWeight: "500" },

  serviceTag: {
    backgroundColor: "#F3F4F6",
    borderRadius: 8,
    paddingHorizontal: 10,
    paddingVertical: 4,
    maxWidth: 200,
  },
  serviceTagText: {
    fontSize: 12,
    color: "#444",
    fontWeight: "600",
  },

  daysLeftText: {
    fontSize: 12,
    color: "#888",
    fontWeight: "600",
    textAlign: "right" as any,
    marginTop: 6,
  },

  center: {
    alignItems: "center",
    justifyContent: "center",
    paddingVertical: 48,
  },
  emptyText: {
    fontSize: 14,
    color: "#999",
    fontWeight: "500",
  },

  detailWrap: {
    flex: 1,
    backgroundColor: "#F5F6F8",
    paddingHorizontal: 16,
    paddingTop: 16,
  },
});

const lb = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: "rgba(0,0,0,0.88)",
    justifyContent: "center",
    alignItems: "center",
  },
  img: {
    width: "90%" as any,
    height: "80%" as any,
    borderRadius: 8,
  },
  closeBtn: {
    position: "absolute" as any,
    top: 20,
    right: 20,
    zIndex: 10,
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: "rgba(255,255,255,0.18)",
    alignItems: "center",
    justifyContent: "center",
  },
  closeText: { color: "#fff", fontSize: 20, fontWeight: "700", lineHeight: 22 },
});

const cd = StyleSheet.create({
  imgGrid: {
    flexDirection: "row" as any,
    flexWrap: "wrap" as any,
    gap: 8,
    marginTop: 12,
  },
  imgCell: {
    width: "48%" as any,
    aspectRatio: 1,
    borderRadius: 10,
    overflow: "hidden" as any,
    backgroundColor: "#E4E6EA",
    position: "relative" as any,
  },
  imgCellFull: {
    width: "100%" as any,
  },
  imgCellImg: {
    width: "100%" as any,
    height: "100%" as any,
  },
  imgOverlay: {
    position: "absolute" as any,
    bottom: 6,
    right: 6,
    backgroundColor: "rgba(0,0,0,0.32)",
    borderRadius: 12,
    width: 28,
    height: 28,
    alignItems: "center",
    justifyContent: "center",
  },
  imgOverlayText: { fontSize: 13 },

  /* ── Completed section: filter + pagination ── */
  cFilterBar: {
    backgroundColor: "#F8FAF9",
    borderRadius: 10,
    padding: 10,
    marginBottom: 10,
    gap: 8,
    borderWidth: 1,
    borderColor: "#EAEAEA",
  },
  cSearchRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  cSearchWrap: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#fff",
    borderRadius: 8,
    borderWidth: 1,
    borderColor: "#E0E0E0",
    paddingHorizontal: 10,
    height: 36,
    gap: 6,
  },
  cSearchIcon: { fontSize: 13, color: "#AAAAAA" },
  cSearchInput: { flex: 1, fontSize: 13, color: "#131415", outlineStyle: "none" } as any,
  cResetBtn: {
    backgroundColor: "#EDEDED",
    borderRadius: 7,
    paddingHorizontal: 10,
    paddingVertical: 6,
  },
  cResetBtnText: { fontSize: 12, color: "#555", fontWeight: "600" },
  cDateRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
  },
  cDateInput: {
    flex: 1,
    backgroundColor: "#fff",
    borderRadius: 8,
    borderWidth: 1,
    borderColor: "#E0E0E0",
    paddingHorizontal: 10,
    height: 34,
    fontSize: 12,
    color: "#131415",
    outlineStyle: "none",
  } as any,
  cDateSep: { fontSize: 13, color: "#AAAAAA", flexShrink: 0 },
  cCountText: { fontSize: 11, color: "#999", marginTop: 2 },

  cCard: {
    flexDirection: "row",
    backgroundColor: "#fff",
    borderRadius: 10,
    borderWidth: 1,
    borderColor: "#EAEAEA",
    marginBottom: 8,
    overflow: "hidden",
  },
  cCardSelected: {
    backgroundColor: "#F0FBF4",
    borderColor: "#2DB25E",
  },
  cCardInner: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    paddingVertical: 12,
    paddingHorizontal: 12,
    gap: 10,
  },
  cCompletedBadge: {
    backgroundColor: "#E8F7EE",
    borderRadius: 5,
    paddingHorizontal: 6,
    paddingVertical: 2,
  },
  cCompletedBadgeText: { fontSize: 10, color: "#2DB25E", fontWeight: "700" },
  cPriceText: { fontSize: 11, color: "#2DB25E", fontWeight: "600" },

  cPagination: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    paddingVertical: 10,
    gap: 4,
    borderTopWidth: 1,
    borderTopColor: "#F0F0F0",
  },
  cPageBtn: {
    width: 30,
    height: 30,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: 8,
    backgroundColor: "#F4F4F4",
  },
  cPageBtnDisabled: { opacity: 0.4 },
  cPageBtnText: { fontSize: 16, color: "#444", fontWeight: "700", lineHeight: 20 },
  cPageNum: {
    width: 28,
    height: 28,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: 7,
    backgroundColor: "#F4F4F4",
  },
  cPageNumActive: { backgroundColor: "#2DB25E" },
  cPageNumText: { fontSize: 13, color: "#555", fontWeight: "600" },
  cPageNumTextActive: { color: "#fff" },
});
