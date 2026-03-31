import { useState } from "react";
import { Link } from "wouter";
import { useListReservations, useGetReservation } from "@workspace/api-client-react";
import { Search, X, ExternalLink, SlidersHorizontal, ChevronUp, ChevronDown, ChevronsUpDown } from "lucide-react";
import { Button } from "@/components/ui/button";

type SortKey = "stepOrder" | "scheduledAt" | "createdAt";
type SortDir = "asc" | "desc";
type DetailedFilter = "" | "PENDING" | "방문전" | "수거완료" | "수리중" | "수거대기" | "COMPLETED" | "CANCELLED";

const STEP_STYLES: Record<string, { label: string; bg: string; color: string }> = {
  예약신청:   { label: "예약신청",  bg: "hsl(213 94% 58% / 0.12)", color: "hsl(213 80% 38%)" },
  방문전:     { label: "방문전",    bg: "hsl(35 100% 50% / 0.12)", color: "hsl(35 90% 35%)" },
  수거완료:   { label: "수거완료",  bg: "hsl(270 60% 55% / 0.12)", color: "hsl(270 60% 40%)" },
  수리중:     { label: "수리중",    bg: "hsl(186 60% 45% / 0.12)", color: "hsl(186 70% 28%)" },
  "수거 대기": { label: "수거 대기", bg: "hsl(240 50% 60% / 0.12)", color: "hsl(240 50% 40%)" },
  수선완료:   { label: "수선완료",  bg: "hsl(148 60% 40% / 0.12)", color: "hsl(148 60% 28%)" },
  취소:       { label: "취소",      bg: "hsl(0 84% 58% / 0.10)",  color: "hsl(0 70% 44%)" },
};

const PAY_STYLES: Record<string, { label: string; bg: string; color: string }> = {
  PENDING:   { label: "요청됨",   bg: "hsl(35 100% 50% / 0.12)", color: "hsl(35 90% 35%)" },
  PAID:      { label: "결제완료", bg: "hsl(148 60% 40% / 0.12)", color: "hsl(148 60% 28%)" },
  RELEASED:  { label: "정산완료", bg: "hsl(220 14% 90%)",        color: "hsl(220 14% 42%)" },
  CANCELLED: { label: "취소됨",   bg: "hsl(0 84% 58% / 0.10)",  color: "hsl(0 70% 44%)" },
  REFUNDED:  { label: "환불됨",   bg: "hsl(270 60% 55% / 0.12)", color: "hsl(270 60% 40%)" },
};

function getStatusDisplay(status: string, repairStep: string | null | undefined) {
  if (status === "CANCELLED") return STEP_STYLES["취소"];
  if (status === "COMPLETED") return STEP_STYLES["수선완료"];
  if (status === "PENDING")   return STEP_STYLES["예약신청"];
  if (status === "CONFIRMED") {
    switch (repairStep) {
      case "수거완료": return STEP_STYLES["수거완료"];
      case "수리중":   return STEP_STYLES["수리중"];
      case "수거대기": return STEP_STYLES["수거 대기"];
      default:         return STEP_STYLES["방문전"];
    }
  }
  return { label: status, bg: "hsl(220 14% 90%)", color: "hsl(220 14% 42%)" };
}

function getPayStyle(status: string | null) {
  if (!status) return null;
  return PAY_STYLES[status] ?? { label: status, bg: "hsl(220 14% 90%)", color: "hsl(220 14% 42%)" };
}

const FILTER_MAP: Record<DetailedFilter, { status?: string; repairStep?: string }> = {
  "":         {},
  "PENDING":  { status: "PENDING" },
  "방문전":   { status: "CONFIRMED", repairStep: "방문전" },
  "수거완료": { status: "CONFIRMED", repairStep: "수거완료" },
  "수리중":   { status: "CONFIRMED", repairStep: "수리중" },
  "수거대기": { status: "CONFIRMED", repairStep: "수거대기" },
  "COMPLETED":{ status: "COMPLETED" },
  "CANCELLED":{ status: "CANCELLED" },
};

interface Filters { search: string; dateFrom: string; dateTo: string; paymentStatus: string; }
const EMPTY: Filters = { search: "", dateFrom: "", dateTo: "", paymentStatus: "" };
function activeCount(f: Filters) { return Object.values(f).filter(v => v !== "").length; }

const PAYMENT_FILTER_OPTIONS = [
  { value: "",         label: "전체 (결제 상태)" },
  { value: "NONE",     label: "미요청" },
  { value: "PENDING",  label: "요청됨 (결제 대기)" },
  { value: "PAID",     label: "결제완료 (에스크로)" },
  { value: "RELEASED", label: "정산완료" },
  { value: "CANCELLED",label: "취소됨" },
  { value: "REFUNDED", label: "환불됨" },
];

function FilterChip({ label, onRemove }: { label: string; onRemove: () => void }) {
  return (
    <span className="inline-flex items-center gap-1 text-[12px] font-medium px-2.5 py-1 rounded-full" style={{ background: "hsl(var(--primary) / 0.1)", color: "hsl(var(--primary))" }}>
      {label}
      <button onClick={onRemove} className="hover:opacity-70 ml-0.5"><X size={11} /></button>
    </span>
  );
}

function SortIcon({ col, sortKey, sortDir }: { col: SortKey; sortKey: SortKey; sortDir: SortDir }) {
  if (col !== sortKey) return <ChevronsUpDown size={13} className="text-muted-foreground/40 ml-1 flex-shrink-0" />;
  return sortDir === "asc"
    ? <ChevronUp size={13} className="ml-1 flex-shrink-0" style={{ color: "hsl(var(--primary))" }} />
    : <ChevronDown size={13} className="ml-1 flex-shrink-0" style={{ color: "hsl(var(--primary))" }} />;
}

function LinkedName({ name, href }: { name: string | null | undefined; href: string }) {
  if (!name) return <span className="text-muted-foreground">-</span>;
  return (
    <Link href={href} className="inline-flex items-center gap-1 text-primary hover:underline font-medium">
      {name}<ExternalLink size={11} className="opacity-50" />
    </Link>
  );
}

function fmtDate(s: string | null | undefined) {
  if (!s) return null;
  return new Date(s).toLocaleDateString("ko-KR");
}
function fmtDateTime(s: string | null | undefined) {
  if (!s) return null;
  return new Date(s).toLocaleString("ko-KR", { dateStyle: "short", timeStyle: "short" });
}
function fmtKRW(n: number | null | undefined) {
  if (n == null) return null;
  return `${Number(n).toLocaleString("ko-KR")}원`;
}

function PayStatusBadge({ status }: { status: string }) {
  const s = getPayStyle(status);
  if (!s) return null;
  return (
    <span className="text-[12px] font-semibold px-2 py-0.5 rounded-full" style={{ background: s.bg, color: s.color }}>
      {s.label}
    </span>
  );
}

function DetailModal({ reservationId, onClose }: { reservationId: number; onClose: () => void }) {
  const { data, isLoading } = useGetReservation(reservationId);
  const d = data as any;
  const st = d ? getStatusDisplay(d.status, d.repairStep) : null;
  const pr = d?.paymentRequest;

  return (
    <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4 backdrop-blur-sm">
      <div className="bg-card rounded-2xl p-6 w-full max-w-lg shadow-2xl overflow-y-auto max-h-[90vh]" style={{ border: "1px solid hsl(var(--border))" }}>
        <div className="flex items-center justify-between mb-5">
          <h3 className="text-base font-semibold">예약 상세</h3>
          <Button variant="ghost" size="sm" className="h-8 w-8 p-0 rounded-xl" onClick={onClose}><X size={15} /></Button>
        </div>
        {isLoading ? (
          <div className="space-y-3">{Array.from({ length: 4 }).map((_, i) => <div key={i} className="h-5 bg-muted rounded animate-pulse" />)}</div>
        ) : d ? (
          <div className="space-y-4 text-sm">
            {/* 기본 정보 */}
            <div className="grid grid-cols-2 gap-x-4 gap-y-3">
              <div>
                <p className="text-[11px] font-semibold uppercase tracking-wide text-muted-foreground/70 mb-1">고객명</p>
                {d.customerId ? <LinkedName name={d.customerName} href={`/users/${d.customerId}`} /> : <p className="font-medium">{d.customerName || "-"}</p>}
              </div>
              <div>
                <p className="text-[11px] font-semibold uppercase tracking-wide text-muted-foreground/70 mb-1">진행 상태</p>
                {st && (
                  <span className="text-[12px] font-semibold px-2.5 py-1 rounded-full" style={{ background: st.bg, color: st.color }}>
                    {st.label}
                  </span>
                )}
              </div>
              <div>
                <p className="text-[11px] font-semibold uppercase tracking-wide text-muted-foreground/70 mb-1">전문가</p>
                {d.expertId ? <LinkedName name={d.expertName} href={`/experts/${d.expertId}`} /> : <p>{d.expertName || "-"}</p>}
              </div>
              <div>
                <p className="text-[11px] font-semibold uppercase tracking-wide text-muted-foreground/70 mb-1">업장</p>
                {d.shopId ? <LinkedName name={d.shopName} href={`/shops/${d.shopId}/edit`} /> : <p>{d.shopName || "-"}</p>}
              </div>
              <div>
                <p className="text-[11px] font-semibold uppercase tracking-wide text-muted-foreground/70 mb-1">서비스</p>
                <p>{d.serviceTitle || "-"}</p>
              </div>
              <div>
                <p className="text-[11px] font-semibold uppercase tracking-wide text-muted-foreground/70 mb-1">완료 예정일</p>
                <p>{fmtDate(d.completionDate) ?? "-"}</p>
              </div>
              <div>
                <p className="text-[11px] font-semibold uppercase tracking-wide text-muted-foreground/70 mb-1">예약 일시</p>
                <p>{fmtDateTime(d.scheduledAt) ?? "-"}</p>
              </div>
              <div>
                <p className="text-[11px] font-semibold uppercase tracking-wide text-muted-foreground/70 mb-1">신청일</p>
                <p>{fmtDateTime(d.createdAt) ?? "-"}</p>
              </div>
            </div>

            {/* 결제 정보 */}
            <div className="pt-4 border-t border-border">
              <div className="flex items-center justify-between mb-3">
                <p className="text-[11px] font-semibold uppercase tracking-wide text-muted-foreground/70">결제 정보</p>
                {pr
                  ? <PayStatusBadge status={pr.status} />
                  : <span className="text-[12px] text-muted-foreground px-2 py-0.5 rounded-full bg-muted">미요청</span>
                }
              </div>

              {pr ? (
                <div className="rounded-xl overflow-hidden" style={{ border: "1px solid hsl(var(--border))" }}>
                  {/* 금액 분석 */}
                  <div className="divide-y divide-border">
                    <div className="flex justify-between items-center px-4 py-2.5">
                      <span className="text-[12px] text-muted-foreground">기본 금액</span>
                      <span className="text-[13px] font-medium">{fmtKRW(pr.basePrice)}</span>
                    </div>
                    {pr.extraAmount != null && pr.extraAmount > 0 && (
                      <div className="flex justify-between items-start px-4 py-2.5 gap-4">
                        <div>
                          <span className="text-[12px] text-muted-foreground">추가 금액</span>
                          {pr.extraReason && (
                            <p className="text-[11px] text-muted-foreground/60 mt-0.5">사유: {pr.extraReason}</p>
                          )}
                        </div>
                        <span className="text-[13px] font-medium text-amber-600">+{fmtKRW(pr.extraAmount)}</span>
                      </div>
                    )}
                    <div className="flex justify-between items-center px-4 py-3 bg-muted/30">
                      <span className="text-[13px] font-semibold">합계</span>
                      <span className="text-[14px] font-bold" style={{ color: "hsl(var(--primary))" }}>{fmtKRW(pr.totalAmount)}</span>
                    </div>
                  </div>

                  {/* 타임라인 */}
                  <div className="px-4 py-3 space-y-1.5 bg-muted/10 border-t border-border">
                    <p className="text-[11px] font-semibold uppercase tracking-wide text-muted-foreground/60 mb-2">이력</p>
                    <TimelineRow label="결제 요청" date={pr.requestedAt} />
                    <TimelineRow label="결제 완료" date={pr.paidAt} />
                    <TimelineRow label="정산 완료" date={pr.releasedAt} />
                    <TimelineRow label="취소/환불" date={pr.cancelledAt} warn />
                  </div>
                </div>
              ) : (
                <p className="text-[13px] text-muted-foreground">
                  결제 요청이 아직 발송되지 않았습니다.
                </p>
              )}
            </div>

            {d.adminMemo && (
              <div className="pt-4 border-t border-border">
                <p className="text-[11px] font-semibold uppercase tracking-wide text-muted-foreground/70 mb-1">운영자 메모</p>
                <p className="text-muted-foreground">{d.adminMemo}</p>
              </div>
            )}
          </div>
        ) : null}
        <div className="mt-5 flex justify-end">
          <Button variant="outline" size="sm" className="rounded-xl" onClick={onClose}>닫기</Button>
        </div>
      </div>
    </div>
  );
}

function TimelineRow({ label, date, warn }: { label: string; date: string | null | undefined; warn?: boolean }) {
  if (!date) return null;
  return (
    <div className="flex items-center justify-between">
      <span className="text-[11px]" style={{ color: warn ? "hsl(0 70% 44%)" : "hsl(var(--muted-foreground))" }}>{label}</span>
      <span className="text-[11px] font-medium text-foreground/70">{fmtDateTime(date)}</span>
    </div>
  );
}

export default function ReservationList() {
  const [page, setPage]           = useState(1);
  const [filter, setFilter]       = useState<DetailedFilter>("");
  const [applied, setApplied]     = useState<Filters>(EMPTY);
  const [draft, setDraft]         = useState<Filters>(EMPTY);
  const [selectedId, setSelectedId] = useState<number | null>(null);
  const [sortKey, setSortKey]     = useState<SortKey>("stepOrder");
  const [sortDir, setSortDir]     = useState<SortDir>("asc");

  const apiParams = FILTER_MAP[filter];

  const { data, isLoading } = useListReservations({
    page, limit: 20,
    status:        apiParams.status     || undefined,
    repairStep:    apiParams.repairStep  || undefined,
    search:        applied.search        || undefined,
    dateFrom:      applied.dateFrom      || undefined,
    dateTo:        applied.dateTo        || undefined,
    paymentStatus: applied.paymentStatus || undefined,
    sortBy:        sortKey,
    sortDir,
  } as any);

  const set = (k: keyof Filters, v: string) => setDraft(d => ({ ...d, [k]: v }));
  const applyFilters = () => { setApplied({ ...draft }); setPage(1); };
  const resetFilters = () => { setDraft(EMPTY); setApplied(EMPTY); setPage(1); };

  const handleSort = (key: SortKey) => {
    if (sortKey === key) setSortDir(d => d === "asc" ? "desc" : "asc");
    else { setSortKey(key); setSortDir("asc"); }
    setPage(1);
  };

  const tabs: { value: DetailedFilter; label: string }[] = [
    { value: "",         label: "전체" },
    { value: "PENDING",  label: "예약신청" },
    { value: "방문전",   label: "방문전" },
    { value: "수거완료", label: "수거완료" },
    { value: "수리중",   label: "수리중" },
    { value: "수거대기", label: "수거 대기" },
    { value: "COMPLETED",label: "수선완료" },
    { value: "CANCELLED",label: "취소" },
  ];

  const ac = activeCount(applied);
  const thClass = "cursor-pointer select-none hover:bg-muted/60 transition-colors";

  return (
    <div>
      <div className="page-header">
        <h1>예약 모니터링</h1>
        <div className="mt-2 space-y-1.5">
          <p className="text-muted-foreground text-[13px]">
            <span className="font-medium text-foreground/60 mr-1.5">수선 진행</span>
            예약신청 → 방문전 → 수거완료 → 수리중 → 수거대기 → 수선완료
          </p>
          <p className="text-muted-foreground text-[13px]">
            <span className="font-medium text-foreground/60 mr-1.5">결제 흐름</span>
            <span style={{ color: "hsl(270 60% 40%)" }}>수거완료</span>
            {" "}단계에서 전문가가 결제 요청 →{" "}
            <span style={{ color: "hsl(35 90% 35%)" }}>이용자 결제 대기(요청됨)</span>
            {" "}→{" "}
            <span style={{ color: "hsl(148 60% 28%)" }}>결제 완료 · 에스크로 보관</span>
            {" "}→{" "}
            <span className="text-muted-foreground">수선완료 후 정산완료</span>
          </p>
        </div>
      </div>

      <div className="tab-bar" style={{ overflowX: "auto", flexWrap: "nowrap" }}>
        {tabs.map(t => (
          <button
            key={t.value}
            className={`tab-item ${filter === t.value ? "active" : ""}`}
            style={{ whiteSpace: "nowrap" }}
            onClick={() => { setFilter(t.value); setPage(1); }}
          >
            {t.label}
          </button>
        ))}
      </div>

      <div className="bg-card rounded-2xl mb-5" style={{ border: "1px solid hsl(var(--border))" }}>
        <div className="flex items-center justify-between px-5 py-3.5" style={{ borderBottom: "1px solid hsl(var(--border))" }}>
          <div className="flex items-center gap-2 text-[13px] font-semibold">
            <SlidersHorizontal size={14} className="text-muted-foreground" />
            필터
            {ac > 0 && <span className="text-[11px] font-bold px-1.5 py-0.5 rounded-full text-white" style={{ background: "hsl(var(--primary))" }}>{ac}</span>}
          </div>
          {ac > 0 && (
            <button onClick={resetFilters} className="text-[12px] text-muted-foreground hover:text-foreground flex items-center gap-1 transition-colors">
              <X size={12} />전체 초기화
            </button>
          )}
        </div>
        <div className="p-5 grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-3">
          <div className="xl:col-span-2">
            <label className="filter-label">고객명 · 전문가 · 업장 · 서비스</label>
            <div className="relative">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" size={14} />
              <input type="search" placeholder="검색..." className="filter-input w-full text-[13px]"
                value={draft.search} onChange={e => set("search", e.target.value)}
                onKeyDown={e => e.key === "Enter" && applyFilters()} />
            </div>
          </div>
          <div>
            <label className="filter-label">결제 상태</label>
            <select
              className="filter-input w-full text-[13px]"
              value={draft.paymentStatus}
              onChange={e => set("paymentStatus", e.target.value)}
            >
              {PAYMENT_FILTER_OPTIONS.map(o => (
                <option key={o.value} value={o.value}>{o.label}</option>
              ))}
            </select>
          </div>
          <div>
            <label className="filter-label">예약 일시</label>
            <div className="flex gap-1.5 items-center">
              <input type="date" className="filter-input flex-1 text-[12px] px-2" value={draft.dateFrom} onChange={e => set("dateFrom", e.target.value)} />
              <span className="text-muted-foreground/50 text-xs flex-shrink-0">~</span>
              <input type="date" className="filter-input flex-1 text-[12px] px-2" value={draft.dateTo} onChange={e => set("dateTo", e.target.value)} />
            </div>
          </div>
        </div>
        <div className="px-5 pb-4 flex justify-end">
          <Button size="sm" className="rounded-xl px-5 gap-2" onClick={applyFilters}>
            <Search size={13} />필터 적용
          </Button>
        </div>
      </div>

      {ac > 0 && (
        <div className="flex flex-wrap gap-1.5 mb-4">
          {applied.search && <FilterChip label={`검색: "${applied.search}"`} onRemove={() => { setApplied(a => ({...a, search:""})); setDraft(d => ({...d, search:""})); setPage(1); }} />}
          {applied.paymentStatus && <FilterChip label={`결제: ${PAYMENT_FILTER_OPTIONS.find(o => o.value === applied.paymentStatus)?.label ?? applied.paymentStatus}`} onRemove={() => { setApplied(a => ({...a, paymentStatus:""})); setDraft(d => ({...d, paymentStatus:""})); setPage(1); }} />}
          {(applied.dateFrom || applied.dateTo) && <FilterChip label={`예약일시: ${applied.dateFrom || "~"} ~ ${applied.dateTo || "~"}`} onRemove={() => { setApplied(a => ({...a, dateFrom:"", dateTo:""})); setDraft(d => ({...d, dateFrom:"", dateTo:""})); setPage(1); }} />}
        </div>
      )}

      <div className="admin-table-wrap">
        <table>
          <thead>
            <tr>
              <th>고객명</th>
              <th>전문가</th>
              <th>서비스</th>
              <th className={thClass} onClick={() => handleSort("stepOrder")}>
                <span className="inline-flex items-center">진행 상태 <SortIcon col="stepOrder" sortKey={sortKey} sortDir={sortDir} /></span>
              </th>
              <th className={thClass} onClick={() => handleSort("scheduledAt")}>
                <span className="inline-flex items-center">예약 일시 <SortIcon col="scheduledAt" sortKey={sortKey} sortDir={sortDir} /></span>
              </th>
              <th>결제 상태</th>
              <th className="text-right">결제 금액</th>
              <th>완료 예정일</th>
              <th className={thClass} onClick={() => handleSort("createdAt")}>
                <span className="inline-flex items-center">신청일 <SortIcon col="createdAt" sortKey={sortKey} sortDir={sortDir} /></span>
              </th>
            </tr>
          </thead>
          <tbody>
            {isLoading ? (
              Array.from({ length: 5 }).map((_, i) => (
                <tr key={i}>{Array.from({ length: 9 }).map((_, j) => <td key={j}><div className="h-4 bg-muted rounded animate-pulse" /></td>)}</tr>
              ))
            ) : data?.reservations.length === 0 ? (
              <tr><td colSpan={9} className="text-center py-12 text-muted-foreground">조건에 맞는 예약이 없습니다.</td></tr>
            ) : (
              data?.reservations.map(r => {
                const rv = r as any;
                const st = getStatusDisplay(r.status, rv.repairStep);
                const payStatus: string | null = rv.paymentRequestStatus ?? null;
                const payStyle = getPayStyle(payStatus);
                const amt = rv.paymentTotalAmount ?? rv.totalPrice;

                return (
                  <tr key={r.id} className="cursor-pointer" onClick={() => setSelectedId(r.id)}>
                    <td className="font-medium" onClick={e => rv.customerId && e.stopPropagation()}>
                      {rv.customerId
                        ? <Link href={`/users/${rv.customerId}`} className="inline-flex items-center gap-1 text-primary hover:underline">{r.customerName}<ExternalLink size={11} className="opacity-50" /></Link>
                        : r.customerName}
                    </td>
                    <td className="text-muted-foreground" onClick={e => rv.expertId && e.stopPropagation()}>
                      {rv.expertId
                        ? <Link href={`/experts/${rv.expertId}`} className="inline-flex items-center gap-1 text-primary hover:underline">{r.expertName}<ExternalLink size={11} className="opacity-50" /></Link>
                        : (r.expertName || "-")}
                    </td>
                    <td className="text-muted-foreground">{r.serviceTitle}</td>
                    <td>
                      <span className="text-[12px] font-semibold px-2.5 py-1 rounded-full whitespace-nowrap" style={{ background: st.bg, color: st.color }}>
                        {st.label}
                      </span>
                    </td>
                    <td className="text-muted-foreground whitespace-nowrap">
                      {r.scheduledAt ? new Date(r.scheduledAt).toLocaleDateString("ko-KR") : "-"}
                    </td>
                    <td>
                      {payStyle
                        ? <span className="text-[12px] font-semibold px-2.5 py-1 rounded-full whitespace-nowrap" style={{ background: payStyle.bg, color: payStyle.color }}>{payStyle.label}</span>
                        : <span className="text-[12px] text-muted-foreground/50">미요청</span>
                      }
                    </td>
                    <td className="text-muted-foreground whitespace-nowrap text-right">
                      {amt != null
                        ? <span className="font-semibold text-foreground">{Number(amt).toLocaleString("ko-KR")}원</span>
                        : <span className="text-[12px] text-muted-foreground/50">미정</span>
                      }
                    </td>
                    <td className="text-muted-foreground whitespace-nowrap">
                      {rv.completionDate ? new Date(rv.completionDate).toLocaleDateString("ko-KR") : "-"}
                    </td>
                    <td className="text-muted-foreground whitespace-nowrap">
                      {new Date(r.createdAt).toLocaleDateString("ko-KR")}
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>

      {data && data.totalPages > 1 && (
        <div className="pagination-bar">
          <p className="text-muted-foreground">총 {data.total}개</p>
          <div className="flex gap-1">
            <Button variant="outline" size="sm" className="rounded-xl" disabled={page === 1} onClick={() => setPage(p => p - 1)}>이전</Button>
            <span className="px-3 py-1 text-muted-foreground">{page} / {data.totalPages}</span>
            <Button variant="outline" size="sm" className="rounded-xl" disabled={page === data.totalPages} onClick={() => setPage(p => p + 1)}>다음</Button>
          </div>
        </div>
      )}

      {selectedId !== null && <DetailModal reservationId={selectedId} onClose={() => setSelectedId(null)} />}
    </div>
  );
}
