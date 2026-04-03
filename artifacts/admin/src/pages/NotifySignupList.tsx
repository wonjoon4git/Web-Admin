import { useState, useEffect, useCallback } from "react";
import { RefreshCw, Download, Bell } from "lucide-react";
import { Button } from "@/components/ui/button";

interface NotifySignup {
  id: number;
  email: string;
  appType: string;
  createdAt: string;
}

function fmtDate(s: string) {
  return new Date(s).toLocaleString("ko-KR", { dateStyle: "short", timeStyle: "short" });
}

function TypeBadge({ type }: { type: string }) {
  const isExpert = type === "expert";
  return (
    <span style={{
      display: "inline-flex", alignItems: "center",
      padding: "2px 10px", borderRadius: 20, fontSize: 11, fontWeight: 600,
      color: isExpert ? "hsl(148 60% 35%)" : "hsl(215 80% 40%)",
      background: isExpert ? "hsl(148 60% 40% / 0.1)" : "hsl(215 80% 50% / 0.1)",
    }}>
      {isExpert ? "전문가" : "이용자"}
    </span>
  );
}

export default function NotifySignupList() {
  const [signups, setSignups] = useState<NotifySignup[]>([]);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState<"all" | "expert" | "customer">("all");

  const fetchSignups = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch("/api/notify-signups", { credentials: "include" });
      if (res.ok) {
        const data = await res.json() as { signups: NotifySignup[] };
        setSignups(data.signups);
      }
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { void fetchSignups(); }, [fetchSignups]);

  const filtered = signups.filter(s =>
    filter === "all" ? true : s.appType === filter
  );

  const downloadCsv = () => {
    const rows = [["ID", "이메일", "유형", "등록일시"]];
    filtered.forEach(s => {
      rows.push([String(s.id), s.email, s.appType === "expert" ? "전문가" : "이용자", fmtDate(s.createdAt)]);
    });
    const csv = rows.map(r => r.join(",")).join("\n");
    const blob = new Blob(["\uFEFF" + csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `알림신청_${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div style={{ padding: "24px 28px", maxWidth: 860 }}>
      {/* 헤더 */}
      <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: 24 }}>
        <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
          <Bell size={20} style={{ color: "hsl(148 60% 35%)" }} />
          <h1 style={{ fontSize: 20, fontWeight: 700, margin: 0 }}>런칭 알림 신청</h1>
          <span style={{
            fontSize: 12, fontWeight: 600, padding: "2px 10px", borderRadius: 20,
            background: "hsl(148 60% 40% / 0.1)", color: "hsl(148 60% 35%)",
          }}>
            총 {signups.length}명
          </span>
        </div>
        <div style={{ display: "flex", gap: 8 }}>
          <Button variant="outline" size="sm" onClick={() => void fetchSignups()} disabled={loading}>
            <RefreshCw size={14} className={loading ? "animate-spin" : ""} />
            새로고침
          </Button>
          <Button variant="outline" size="sm" onClick={downloadCsv} disabled={filtered.length === 0}>
            <Download size={14} />
            CSV 다운로드
          </Button>
        </div>
      </div>

      {/* 필터 탭 */}
      <div style={{ display: "flex", gap: 6, marginBottom: 16 }}>
        {(["all", "expert", "customer"] as const).map(f => (
          <button
            key={f}
            onClick={() => setFilter(f)}
            style={{
              padding: "5px 14px", borderRadius: 20, border: "1.5px solid",
              fontSize: 13, fontWeight: 600, cursor: "pointer", transition: "all 0.15s",
              borderColor: filter === f ? "hsl(148 60% 35%)" : "#E5E7EB",
              background: filter === f ? "hsl(148 60% 35%)" : "white",
              color: filter === f ? "white" : "#374151",
            }}
          >
            {f === "all" ? `전체 (${signups.length})` : f === "expert" ? `전문가 (${signups.filter(s => s.appType === "expert").length})` : `이용자 (${signups.filter(s => s.appType === "customer").length})`}
          </button>
        ))}
      </div>

      {/* 테이블 */}
      <div style={{
        background: "white", borderRadius: 12, border: "1px solid #E5E7EB",
        overflow: "hidden",
      }}>
        {loading ? (
          <div style={{ padding: 48, textAlign: "center", color: "#9CA3AF" }}>불러오는 중...</div>
        ) : filtered.length === 0 ? (
          <div style={{ padding: 48, textAlign: "center", color: "#9CA3AF" }}>
            <Bell size={32} style={{ margin: "0 auto 12px", opacity: 0.3, display: "block" }} />
            <div style={{ fontSize: 14 }}>신청된 이메일이 없습니다</div>
          </div>
        ) : (
          <table style={{ width: "100%", borderCollapse: "collapse" }}>
            <thead>
              <tr style={{ background: "#F9FAFB", borderBottom: "1px solid #E5E7EB" }}>
                {["#", "이메일", "유형", "신청일시"].map(h => (
                  <th key={h} style={{
                    padding: "10px 16px", textAlign: "left",
                    fontSize: 12, fontWeight: 600, color: "#6B7280",
                  }}>
                    {h}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {filtered.map((s, i) => (
                <tr
                  key={s.id}
                  style={{
                    borderBottom: i < filtered.length - 1 ? "1px solid #F3F4F6" : "none",
                    transition: "background 0.1s",
                  }}
                  onMouseEnter={e => { (e.currentTarget as HTMLTableRowElement).style.background = "#F9FAFB"; }}
                  onMouseLeave={e => { (e.currentTarget as HTMLTableRowElement).style.background = ""; }}
                >
                  <td style={{ padding: "12px 16px", fontSize: 13, color: "#9CA3AF", width: 48 }}>
                    {i + 1}
                  </td>
                  <td style={{ padding: "12px 16px", fontSize: 14, color: "#111827", fontWeight: 500 }}>
                    {s.email}
                  </td>
                  <td style={{ padding: "12px 16px" }}>
                    <TypeBadge type={s.appType} />
                  </td>
                  <td style={{ padding: "12px 16px", fontSize: 13, color: "#6B7280" }}>
                    {fmtDate(s.createdAt)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </div>
  );
}
