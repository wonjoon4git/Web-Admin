import { useState, useEffect, useCallback } from "react";
import { CheckCircle, XCircle, Clock, ZoomIn } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useToast } from "@/hooks/use-toast";

interface CareerVerificationRequest {
  id: number;
  expertId: number;
  expertName: string | null;
  expertEmail: string | null;
  businessLicenseImageUrl: string;
  status: "pending" | "approved" | "rejected";
  reviewedCareerStartYear: number | null;
  rejectionReason: string | null;
  createdAt: string;
  updatedAt: string;
}

function fmtDate(s: string) {
  return new Date(s).toLocaleString("ko-KR", { dateStyle: "short", timeStyle: "short" });
}

function StatusBadge({ status }: { status: string }) {
  const map: Record<string, { label: string; color: string; bg: string; icon: React.ReactNode }> = {
    pending:  { label: "심사 중",  color: "hsl(32 95% 38%)",  bg: "hsl(32 95% 48% / 0.1)",  icon: <Clock size={11} /> },
    approved: { label: "승인됨",  color: "hsl(148 60% 35%)", bg: "hsl(148 60% 40% / 0.1)", icon: <CheckCircle size={11} /> },
    rejected: { label: "반려됨",  color: "hsl(0 84% 50%)",   bg: "hsl(0 84% 58% / 0.1)",  icon: <XCircle size={11} /> },
  };
  const s = map[status] ?? map["pending"];
  return (
    <span style={{
      display: "inline-flex", alignItems: "center", gap: 4,
      padding: "3px 10px", borderRadius: 20,
      fontSize: 11, fontWeight: 600, color: s.color, background: s.bg,
    }}>
      {s.icon}
      {s.label}
    </span>
  );
}

type FilterTab = "all" | "pending" | "approved" | "rejected";

export default function CareerVerificationList() {
  const { toast } = useToast();
  const [requests, setRequests] = useState<CareerVerificationRequest[]>([]);
  const [loading, setLoading] = useState(true);
  const [selected, setSelected] = useState<CareerVerificationRequest | null>(null);
  const [filterTab, setFilterTab] = useState<FilterTab>("all");
  const [updating, setUpdating] = useState(false);
  const [careerYearInput, setCareerYearInput] = useState("");
  const [rejectionReasonInput, setRejectionReasonInput] = useState("");
  const [imageZoomed, setImageZoomed] = useState(false);

  const fetchRequests = useCallback(async () => {
    setLoading(true);
    try {
      const url = filterTab === "all" ? "/api/career-verifications" : `/api/career-verifications?status=${filterTab}`;
      const res = await fetch(url, { credentials: "include" });
      if (res.ok) {
        const data = await res.json() as { requests: CareerVerificationRequest[] };
        setRequests(data.requests);
      }
    } catch {
      toast({ title: "오류", description: "데이터를 불러올 수 없습니다.", variant: "destructive" });
    } finally {
      setLoading(false);
    }
  }, [filterTab]);

  useEffect(() => { fetchRequests(); }, [fetchRequests]);

  const openDetail = (req: CareerVerificationRequest) => {
    setSelected(req);
    setCareerYearInput(req.reviewedCareerStartYear ? String(req.reviewedCareerStartYear) : "");
    setRejectionReasonInput(req.rejectionReason ?? "");
    setImageZoomed(false);
  };

  const handleApprove = async () => {
    if (!selected || updating) return;
    const year = Number(careerYearInput);
    if (!year || year < 1970 || year > new Date().getFullYear()) {
      toast({ title: "오류", description: "올바른 경력 시작 연도를 입력해주세요.", variant: "destructive" });
      return;
    }
    const confirmed = window.confirm(`${selected.expertName ?? "전문가"}의 경력 인증을 승인하시겠습니까?\n경력 시작 연도: ${year}년`);
    if (!confirmed) return;

    setUpdating(true);
    try {
      const res = await fetch(`/api/career-verifications/${selected.id}/approve`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({ careerStartYear: year }),
      });
      if (res.ok) {
        const data = await res.json() as CareerVerificationRequest;
        toast({ title: "승인 완료", description: `${selected.expertName ?? "전문가"}의 경력 인증이 승인되었습니다.` });
        setRequests(prev => prev.map(r => r.id === selected.id ? { ...r, ...data } : r));
        setSelected({ ...selected, ...data });
      } else {
        const err = await res.json() as { error?: string };
        toast({ title: "오류", description: err.error ?? "승인에 실패했습니다.", variant: "destructive" });
      }
    } catch {
      toast({ title: "오류", description: "네트워크 오류가 발생했습니다.", variant: "destructive" });
    } finally {
      setUpdating(false);
    }
  };

  const handleReject = async () => {
    if (!selected || updating) return;
    const confirmed = window.confirm(`${selected.expertName ?? "전문가"}의 경력 인증을 반려하시겠습니까?`);
    if (!confirmed) return;

    setUpdating(true);
    try {
      const res = await fetch(`/api/career-verifications/${selected.id}/reject`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({ rejectionReason: rejectionReasonInput.trim() || null }),
      });
      if (res.ok) {
        const data = await res.json() as CareerVerificationRequest;
        toast({ title: "반려 완료", description: `${selected.expertName ?? "전문가"}의 경력 인증 신청이 반려되었습니다.` });
        setRequests(prev => prev.map(r => r.id === selected.id ? { ...r, ...data } : r));
        setSelected({ ...selected, ...data });
      } else {
        const err = await res.json() as { error?: string };
        toast({ title: "오류", description: err.error ?? "반려에 실패했습니다.", variant: "destructive" });
      }
    } catch {
      toast({ title: "오류", description: "네트워크 오류가 발생했습니다.", variant: "destructive" });
    } finally {
      setUpdating(false);
    }
  };

  const tabs: { key: FilterTab; label: string }[] = [
    { key: "all", label: "전체" },
    { key: "pending", label: "대기중" },
    { key: "approved", label: "승인" },
    { key: "rejected", label: "반려" },
  ];

  const pendingCount = requests.filter(r => r.status === "pending").length;

  return (
    <div style={{ display: "flex", gap: 24, height: "100%", minHeight: 0 }}>
      {/* Left: list */}
      <div style={{ flex: 1, display: "flex", flexDirection: "column", minWidth: 0 }}>
        {/* Header */}
        <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: 20 }}>
          <div>
            <h1 style={{ fontSize: 22, fontWeight: 800, color: "hsl(var(--foreground))", margin: 0 }}>
              경력 인증 신청
              {pendingCount > 0 && (
                <span style={{
                  marginLeft: 10, fontSize: 12, fontWeight: 700, color: "#fff",
                  background: "hsl(0 84% 58%)", borderRadius: 12, padding: "2px 8px",
                }}>
                  {pendingCount}
                </span>
              )}
            </h1>
            <p style={{ fontSize: 13, color: "hsl(var(--muted-foreground))", margin: "4px 0 0" }}>
              전문가의 경력 인증 신청을 검토하고 승인하세요.
            </p>
          </div>
          <Button variant="outline" size="sm" onClick={fetchRequests} disabled={loading}>
            새로고침
          </Button>
        </div>

        {/* Filter tabs */}
        <div style={{ display: "flex", gap: 4, marginBottom: 16 }}>
          {tabs.map(tab => (
            <button
              key={tab.key}
              onClick={() => { setFilterTab(tab.key); setSelected(null); }}
              style={{
                padding: "6px 16px",
                borderRadius: 20,
                border: "none",
                cursor: "pointer",
                fontSize: 13,
                fontWeight: filterTab === tab.key ? 700 : 500,
                background: filterTab === tab.key ? "hsl(var(--primary))" : "hsl(var(--muted))",
                color: filterTab === tab.key ? "white" : "hsl(var(--foreground))",
                transition: "all 0.15s",
              }}
            >
              {tab.label}
            </button>
          ))}
        </div>

        {/* Table */}
        <div style={{
          background: "hsl(var(--card))",
          borderRadius: 12,
          border: "1px solid hsl(var(--border))",
          overflow: "hidden",
          flex: 1,
        }}>
          {loading ? (
            <div style={{ display: "flex", alignItems: "center", justifyContent: "center", padding: 60 }}>
              <div className="w-6 h-6 border-3 border-primary border-t-transparent rounded-full animate-spin" />
            </div>
          ) : requests.length === 0 ? (
            <div style={{ display: "flex", alignItems: "center", justifyContent: "center", padding: 60, color: "hsl(var(--muted-foreground))", fontSize: 14 }}>
              신청 내역이 없습니다.
            </div>
          ) : (
            <div style={{ overflowX: "auto" }}>
              <table style={{ width: "100%", borderCollapse: "collapse" }}>
                <thead>
                  <tr style={{ borderBottom: "1px solid hsl(var(--border))", background: "hsl(var(--muted) / 0.4)" }}>
                    {["전문가", "이메일", "신청일", "상태"].map(col => (
                      <th key={col} style={{ padding: "10px 16px", textAlign: "left", fontSize: 12, fontWeight: 600, color: "hsl(var(--muted-foreground))", whiteSpace: "nowrap" }}>{col}</th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {requests.map(req => (
                    <tr
                      key={req.id}
                      onClick={() => openDetail(req)}
                      style={{
                        borderBottom: "1px solid hsl(var(--border))",
                        cursor: "pointer",
                        background: selected?.id === req.id ? "hsl(var(--primary) / 0.06)" : undefined,
                        transition: "background 0.1s",
                      }}
                      onMouseEnter={e => { if (selected?.id !== req.id) (e.currentTarget as HTMLElement).style.background = "hsl(var(--muted) / 0.4)"; }}
                      onMouseLeave={e => { (e.currentTarget as HTMLElement).style.background = selected?.id === req.id ? "hsl(var(--primary) / 0.06)" : ""; }}
                    >
                      <td style={{ padding: "12px 16px", fontSize: 14, fontWeight: 600, color: "hsl(var(--foreground))" }}>{req.expertName ?? "-"}</td>
                      <td style={{ padding: "12px 16px", fontSize: 13, color: "hsl(var(--muted-foreground))" }}>{req.expertEmail ?? "-"}</td>
                      <td style={{ padding: "12px 16px", fontSize: 13, color: "hsl(var(--muted-foreground))", whiteSpace: "nowrap" }}>{fmtDate(req.createdAt)}</td>
                      <td style={{ padding: "12px 16px" }}><StatusBadge status={req.status} /></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>

      {/* Right: detail panel */}
      {selected && (
        <div style={{
          width: 400,
          flexShrink: 0,
          background: "hsl(var(--card))",
          borderRadius: 12,
          border: "1px solid hsl(var(--border))",
          display: "flex",
          flexDirection: "column",
          overflowY: "auto",
        }}>
          <div style={{ padding: "20px 20px 0" }}>
            <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: 16 }}>
              <h2 style={{ fontSize: 16, fontWeight: 700, margin: 0, color: "hsl(var(--foreground))" }}>신청 상세</h2>
              <button
                onClick={() => setSelected(null)}
                style={{ background: "none", border: "none", cursor: "pointer", fontSize: 18, color: "hsl(var(--muted-foreground))", lineHeight: 1, padding: 4 }}
              >
                ✕
              </button>
            </div>

            <div style={{ display: "flex", flexDirection: "column", gap: 12, marginBottom: 20 }}>
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                <span style={{ fontSize: 13, color: "hsl(var(--muted-foreground))" }}>전문가</span>
                <span style={{ fontSize: 14, fontWeight: 600 }}>{selected.expertName ?? "-"}</span>
              </div>
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                <span style={{ fontSize: 13, color: "hsl(var(--muted-foreground))" }}>이메일</span>
                <span style={{ fontSize: 13 }}>{selected.expertEmail ?? "-"}</span>
              </div>
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                <span style={{ fontSize: 13, color: "hsl(var(--muted-foreground))" }}>신청일</span>
                <span style={{ fontSize: 13 }}>{fmtDate(selected.createdAt)}</span>
              </div>
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                <span style={{ fontSize: 13, color: "hsl(var(--muted-foreground))" }}>상태</span>
                <StatusBadge status={selected.status} />
              </div>
              {selected.reviewedCareerStartYear && (
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                  <span style={{ fontSize: 13, color: "hsl(var(--muted-foreground))" }}>승인 연도</span>
                  <span style={{ fontSize: 14, fontWeight: 600, color: "hsl(148 60% 35%)" }}>{selected.reviewedCareerStartYear}년</span>
                </div>
              )}
              {selected.rejectionReason && (
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", gap: 8 }}>
                  <span style={{ fontSize: 13, color: "hsl(var(--muted-foreground))", flexShrink: 0 }}>반려 사유</span>
                  <span style={{ fontSize: 13, color: "hsl(0 84% 50%)", textAlign: "right" }}>{selected.rejectionReason}</span>
                </div>
              )}
            </div>
          </div>

          {/* Business license image */}
          <div style={{ paddingInline: 20, marginBottom: 20 }}>
            <p style={{ fontSize: 13, fontWeight: 600, color: "hsl(var(--muted-foreground))", marginBottom: 8 }}>사업자등록증</p>
            <div
              style={{
                position: "relative",
                borderRadius: 8,
                overflow: "hidden",
                border: "1px solid hsl(var(--border))",
                cursor: "pointer",
                background: "#000",
              }}
              onClick={() => setImageZoomed(true)}
            >
              <img
                src={selected.businessLicenseImageUrl}
                alt="사업자등록증"
                style={{ width: "100%", display: "block", maxHeight: 240, objectFit: "contain" }}
              />
              <div style={{
                position: "absolute", bottom: 8, right: 8,
                background: "rgba(0,0,0,0.6)", borderRadius: 6, padding: "4px 8px",
                display: "flex", alignItems: "center", gap: 4, color: "#fff", fontSize: 12,
              }}>
                <ZoomIn size={12} />
                원본 보기
              </div>
            </div>
          </div>

          {/* Action panel - only for pending */}
          {selected.status === "pending" && (
            <div style={{ padding: "0 20px 20px", display: "flex", flexDirection: "column", gap: 16 }}>
              <div style={{ height: 1, background: "hsl(var(--border))", marginBottom: 4 }} />
              
              {/* Approve */}
              <div>
                <label style={{ fontSize: 13, fontWeight: 600, display: "block", marginBottom: 8 }}>
                  경력 시작 연도 (승인 시 입력)
                </label>
                <input
                  type="number"
                  value={careerYearInput}
                  onChange={e => setCareerYearInput(e.target.value)}
                  placeholder="예: 2010"
                  min="1970"
                  max={new Date().getFullYear()}
                  style={{
                    width: "100%",
                    padding: "8px 12px",
                    borderRadius: 8,
                    border: "1px solid hsl(var(--border))",
                    fontSize: 14,
                    outline: "none",
                    background: "hsl(var(--background))",
                    color: "hsl(var(--foreground))",
                    boxSizing: "border-box",
                  }}
                />
                <Button
                  onClick={handleApprove}
                  disabled={updating || !careerYearInput}
                  style={{ marginTop: 8, width: "100%" }}
                >
                  {updating ? "처리 중..." : "승인하기"}
                </Button>
              </div>

              {/* Reject */}
              <div>
                <label style={{ fontSize: 13, fontWeight: 600, display: "block", marginBottom: 8 }}>
                  반려 사유 (선택)
                </label>
                <textarea
                  value={rejectionReasonInput}
                  onChange={e => setRejectionReasonInput(e.target.value)}
                  placeholder="반려 사유를 입력하세요 (선택)"
                  rows={3}
                  style={{
                    width: "100%",
                    padding: "8px 12px",
                    borderRadius: 8,
                    border: "1px solid hsl(var(--border))",
                    fontSize: 13,
                    outline: "none",
                    resize: "vertical",
                    background: "hsl(var(--background))",
                    color: "hsl(var(--foreground))",
                    boxSizing: "border-box",
                    fontFamily: "inherit",
                  }}
                />
                <Button
                  variant="destructive"
                  onClick={handleReject}
                  disabled={updating}
                  style={{ marginTop: 8, width: "100%" }}
                >
                  {updating ? "처리 중..." : "반려하기"}
                </Button>
              </div>
            </div>
          )}
        </div>
      )}

      {/* Image zoom modal */}
      {imageZoomed && selected && (
        <div
          style={{
            position: "fixed", inset: 0, zIndex: 1000,
            background: "rgba(0,0,0,0.85)",
            display: "flex", alignItems: "center", justifyContent: "center",
            cursor: "zoom-out",
          }}
          onClick={() => setImageZoomed(false)}
        >
          <img
            src={selected.businessLicenseImageUrl}
            alt="사업자등록증 원본"
            style={{ maxWidth: "90vw", maxHeight: "90vh", objectFit: "contain", borderRadius: 8 }}
            onClick={e => e.stopPropagation()}
          />
          <button
            onClick={() => setImageZoomed(false)}
            style={{
              position: "absolute", top: 20, right: 20,
              background: "rgba(255,255,255,0.15)", border: "none", borderRadius: 8,
              color: "#fff", fontSize: 20, cursor: "pointer", padding: "6px 12px",
            }}
          >
            ✕
          </button>
        </div>
      )}
    </div>
  );
}
