import { useState, useEffect, useCallback } from "react";
import { RefreshCw, CheckCircle, XCircle, Clock, ExternalLink } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useToast } from "@/hooks/use-toast";

interface ShopApplication {
  id: number;
  shopName: string;
  ownerName: string;
  phone: string;
  email: string;
  address: string;
  businessType: string | null;
  message: string | null;
  status: string;
  adminMemo: string | null;
  createdAt: string;
  updatedAt: string;
}

function fmtDate(s: string) {
  return new Date(s).toLocaleString("ko-KR", { dateStyle: "short", timeStyle: "short" });
}

function StatusBadge({ status }: { status: string }) {
  const map: Record<string, { label: string; color: string; bg: string; icon: React.ReactNode }> = {
    PENDING: { label: "검토 대기", color: "hsl(32 95% 38%)", bg: "hsl(32 95% 48% / 0.1)", icon: <Clock size={11} /> },
    REVIEWED: { label: "검토 완료", color: "hsl(148 60% 35%)", bg: "hsl(148 60% 40% / 0.1)", icon: <CheckCircle size={11} /> },
    REJECTED: { label: "반려됨", color: "hsl(0 84% 50%)", bg: "hsl(0 84% 58% / 0.1)", icon: <XCircle size={11} /> },
  };
  const s = map[status] ?? map["PENDING"];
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

export default function ShopApplicationList() {
  const { toast } = useToast();
  const [applications, setApplications] = useState<ShopApplication[]>([]);
  const [loading, setLoading] = useState(true);
  const [selected, setSelected] = useState<ShopApplication | null>(null);
  const [updating, setUpdating] = useState(false);
  const [memo, setMemo] = useState("");
  const [filterStatus, setFilterStatus] = useState<string>("all");

  const fetchApplications = useCallback(async () => {
    setLoading(true);
    try {
      const url = filterStatus !== "all"
        ? `/api/shop-applications?status=${filterStatus}`
        : `/api/shop-applications`;
      const res = await fetch(url, { credentials: "include" });
      if (res.ok) {
        const data = await res.json() as { applications: ShopApplication[] };
        setApplications(data.applications);
      }
    } catch {
      toast({ title: "오류", description: "데이터를 불러올 수 없습니다.", variant: "destructive" });
    } finally {
      setLoading(false);
    }
  }, [filterStatus]);

  useEffect(() => { fetchApplications(); }, [fetchApplications]);

  const openDetail = (app: ShopApplication) => {
    setSelected(app);
    setMemo(app.adminMemo ?? "");
  };

  const handleAction = async (action: "review" | "reject") => {
    if (!selected || updating) return;
    const actionLabel = action === "review" ? "검토 완료" : "반려";
    const confirmed = window.confirm(`${selected.shopName} 신청을 ${actionLabel} 처리하시겠습니까?`);
    if (!confirmed) return;

    setUpdating(true);
    try {
      const res = await fetch(`/api/shop-applications/${selected.id}/${action}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({ adminMemo: memo }),
      });
      const data = await res.json() as ShopApplication;
      if (res.ok) {
        toast({ title: `${actionLabel} 완료`, description: `${selected.shopName} 신청이 처리되었습니다.` });
        setApplications(prev => prev.map(a => a.id === selected.id ? data : a));
        setSelected(data);
      } else {
        toast({ title: "오류", description: "처리에 실패했습니다.", variant: "destructive" });
      }
    } catch {
      toast({ title: "오류", description: "네트워크 오류가 발생했습니다.", variant: "destructive" });
    } finally {
      setUpdating(false);
    }
  };

  const handleSaveMemo = async () => {
    if (!selected || updating) return;
    setUpdating(true);
    try {
      const res = await fetch(`/api/shop-applications/${selected.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({ adminMemo: memo }),
      });
      if (res.ok) {
        const data = await res.json() as ShopApplication;
        setApplications(prev => prev.map(a => a.id === selected.id ? data : a));
        setSelected(data);
        toast({ title: "저장 완료", description: "관리자 메모가 저장되었습니다." });
      }
    } catch {
      toast({ title: "오류", description: "저장에 실패했습니다.", variant: "destructive" });
    } finally {
      setUpdating(false);
    }
  };

  const displayed = filterStatus === "all" ? applications : applications.filter(a => a.status === filterStatus);
  const counts = {
    all: applications.length,
    PENDING: applications.filter(a => a.status === "PENDING").length,
    REVIEWED: applications.filter(a => a.status === "REVIEWED").length,
    REJECTED: applications.filter(a => a.status === "REJECTED").length,
  };

  return (
    <div style={{ display: "flex", gap: 0, height: "100%", position: "relative" }}>
      {/* List panel */}
      <div style={{ flex: 1, minWidth: 0, display: "flex", flexDirection: "column", gap: 0 }}>
        <div className="page-header">
          <div className="flex items-center justify-between">
            <h1>입점 신청 관리</h1>
            <Button variant="outline" size="sm" className="rounded-xl gap-2" onClick={fetchApplications} disabled={loading}>
              <RefreshCw size={14} className={loading ? "animate-spin" : ""} />
              새로고침
            </Button>
          </div>
          <p className="text-muted-foreground text-[13px] mt-1">
            수선집 랜딩 웹사이트를 통해 접수된 입점 신청 목록입니다.
          </p>
        </div>

        {/* Filter tabs */}
        <div style={{ display: "flex", gap: 6, marginBottom: 16, flexWrap: "wrap" }}>
          {[
            { key: "all", label: `전체 (${counts.all})` },
            { key: "PENDING", label: `검토 대기 (${counts.PENDING})` },
            { key: "REVIEWED", label: `검토 완료 (${counts.REVIEWED})` },
            { key: "REJECTED", label: `반려됨 (${counts.REJECTED})` },
          ].map(tab => (
            <button
              key={tab.key}
              onClick={() => setFilterStatus(tab.key)}
              style={{
                background: filterStatus === tab.key ? "hsl(var(--primary))" : "hsl(var(--card))",
                color: filterStatus === tab.key ? "white" : "hsl(var(--muted-foreground))",
                border: `1px solid ${filterStatus === tab.key ? "hsl(var(--primary))" : "hsl(var(--border))"}`,
                borderRadius: 8, padding: "5px 14px", fontSize: 12, fontWeight: 600,
                cursor: "pointer", transition: "all 0.15s",
              }}
            >
              {tab.label}
            </button>
          ))}
        </div>

        <div className="admin-table-wrap">
          <table>
            <thead>
              <tr>
                <th>신청일시</th>
                <th>업체명</th>
                <th>대표자</th>
                <th>연락처</th>
                <th>수선 분야</th>
                <th className="text-center">상태</th>
                <th className="text-center">상세</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                Array.from({ length: 4 }).map((_, i) => (
                  <tr key={i}>
                    {Array.from({ length: 7 }).map((_, j) => (
                      <td key={j}><div className="h-4 bg-muted rounded animate-pulse" /></td>
                    ))}
                  </tr>
                ))
              ) : displayed.length === 0 ? (
                <tr>
                  <td colSpan={7} className="text-center py-14 text-muted-foreground">
                    신청 내역이 없습니다.
                  </td>
                </tr>
              ) : (
                displayed.map(app => (
                  <tr key={app.id} style={{ cursor: "pointer" }} onClick={() => openDetail(app)}>
                    <td className="text-sm whitespace-nowrap text-muted-foreground">{fmtDate(app.createdAt)}</td>
                    <td className="font-medium">{app.shopName}</td>
                    <td className="text-muted-foreground">{app.ownerName}</td>
                    <td className="text-muted-foreground whitespace-nowrap">{app.phone}</td>
                    <td className="text-muted-foreground">{app.businessType ?? "-"}</td>
                    <td className="text-center"><StatusBadge status={app.status} /></td>
                    <td className="text-center">
                      <button
                        onClick={e => { e.stopPropagation(); openDetail(app); }}
                        style={{ background: "none", border: "none", cursor: "pointer", color: "hsl(var(--muted-foreground))", display: "inline-flex", alignItems: "center" }}
                      >
                        <ExternalLink size={14} />
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        {!loading && displayed.length > 0 && (
          <div className="mt-3 px-1">
            <p className="text-[13px] text-muted-foreground">
              총 <span className="font-semibold text-foreground">{displayed.length}건</span>
            </p>
          </div>
        )}
      </div>

      {/* Detail panel */}
      {selected && (
        <div style={{
          width: 360, flexShrink: 0,
          borderLeft: "1px solid hsl(var(--border))",
          background: "hsl(var(--card))",
          overflowY: "auto",
          marginLeft: 24,
          borderRadius: 16,
          padding: "24px",
          height: "fit-content",
          position: "sticky",
          top: 0,
          maxHeight: "calc(100vh - 180px)",
          boxShadow: "0 2px 12px rgba(0,0,0,0.06)",
        }}>
          <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: 20 }}>
            <h2 style={{ fontSize: 16, fontWeight: 700 }}>신청 상세</h2>
            <button
              onClick={() => setSelected(null)}
              style={{ background: "none", border: "none", cursor: "pointer", fontSize: 18, color: "hsl(var(--muted-foreground))" }}
            >
              ×
            </button>
          </div>

          <div style={{ marginBottom: 16 }}>
            <StatusBadge status={selected.status} />
          </div>

          {[
            { label: "업체명", value: selected.shopName },
            { label: "대표자명", value: selected.ownerName },
            { label: "연락처", value: selected.phone },
            { label: "이메일", value: selected.email },
            { label: "주소", value: selected.address },
            { label: "수선 분야", value: selected.businessType ?? "-" },
            { label: "신청일시", value: fmtDate(selected.createdAt) },
          ].map(row => (
            <div key={row.label} style={{ marginBottom: 12 }}>
              <p style={{ fontSize: 11, fontWeight: 600, color: "hsl(var(--muted-foreground))", textTransform: "uppercase", letterSpacing: "0.06em", marginBottom: 2 }}>{row.label}</p>
              <p style={{ fontSize: 14, color: "hsl(var(--foreground))" }}>{row.value}</p>
            </div>
          ))}

          {selected.message && (
            <div style={{ marginBottom: 16 }}>
              <p style={{ fontSize: 11, fontWeight: 600, color: "hsl(var(--muted-foreground))", textTransform: "uppercase", letterSpacing: "0.06em", marginBottom: 4 }}>추가 메시지</p>
              <p style={{ fontSize: 14, color: "hsl(var(--foreground))", background: "hsl(var(--muted))", borderRadius: 8, padding: "10px 12px", lineHeight: 1.6 }}>{selected.message}</p>
            </div>
          )}

          <div style={{ borderTop: "1px solid hsl(var(--border))", paddingTop: 16, marginTop: 8 }}>
            <p style={{ fontSize: 11, fontWeight: 600, color: "hsl(var(--muted-foreground))", textTransform: "uppercase", letterSpacing: "0.06em", marginBottom: 6 }}>관리자 메모</p>
            <textarea
              value={memo}
              onChange={e => setMemo(e.target.value)}
              rows={3}
              placeholder="메모를 입력하세요..."
              style={{
                width: "100%", borderRadius: 8, border: "1px solid hsl(var(--border))",
                padding: "8px 10px", fontSize: 13, resize: "vertical", fontFamily: "inherit",
                background: "hsl(var(--background))", color: "hsl(var(--foreground))", outline: "none",
              }}
            />
            <Button size="sm" variant="outline" className="mt-2 rounded-xl w-full" onClick={handleSaveMemo} disabled={updating}>
              메모 저장
            </Button>
          </div>

          {selected.status === "PENDING" && (
            <div style={{ display: "flex", gap: 8, marginTop: 16 }}>
              <Button
                size="sm"
                className="flex-1 rounded-xl gap-1.5"
                onClick={() => handleAction("review")}
                disabled={updating}
              >
                <CheckCircle size={13} />
                {updating ? "처리중..." : "검토 완료"}
              </Button>
              <Button
                size="sm"
                variant="destructive"
                className="flex-1 rounded-xl gap-1.5"
                onClick={() => handleAction("reject")}
                disabled={updating}
              >
                <XCircle size={13} />
                {updating ? "처리중..." : "반려"}
              </Button>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
