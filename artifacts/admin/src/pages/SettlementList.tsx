import { useState, useEffect, useCallback } from "react";
import { CheckCircle, RefreshCw } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useToast } from "@/hooks/use-toast";

interface SettlementItem {
  paymentId: number;
  reservationId: number;
  totalAmount: number;
  basePrice: number;
  extraAmount: number | null;
  extraReason: string | null;
  paidAt: string | null;
  settlementRequestedAt: string;
  customerName: string;
  serviceTitle: string;
  expertId: number | null;
  expertName: string | null;
  shopName: string | null;
}

function fmtDateTime(s: string | null | undefined) {
  if (!s) return "-";
  return new Date(s).toLocaleString("ko-KR", { dateStyle: "short", timeStyle: "short" });
}

function fmtKRW(n: number | null | undefined) {
  if (n == null) return "-";
  return `${Number(n).toLocaleString("ko-KR")}원`;
}

export default function SettlementList() {
  const { toast } = useToast();
  const [settlements, setSettlements] = useState<SettlementItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [releasing, setReleasing] = useState<number | null>(null);

  const fetchSettlements = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch("/api/settlements", { credentials: "include" });
      if (res.ok) {
        const data = await res.json() as { settlements: SettlementItem[] };
        setSettlements(data.settlements);
      }
    } catch {
      toast({ title: "오류", description: "데이터를 불러올 수 없습니다.", variant: "destructive" });
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchSettlements();
  }, [fetchSettlements]);

  const handleRelease = async (item: SettlementItem) => {
    if (releasing != null) return;
    const confirmed = window.confirm(
      `${item.expertName ?? "전문가"}의 정산 신청(${fmtKRW(item.totalAmount)})을 승인하시겠습니까?`
    );
    if (!confirmed) return;

    setReleasing(item.reservationId);
    try {
      const res = await fetch(`/api/reservations/${item.reservationId}/payment/release`, {
        method: "PATCH",
        credentials: "include",
      });
      const data = await res.json() as { error?: string };
      if (res.ok) {
        toast({ title: "정산 승인 완료", description: `${fmtKRW(item.totalAmount)} 정산이 완료되었습니다.` });
        setSettlements(prev => prev.filter(s => s.reservationId !== item.reservationId));
      } else {
        toast({ title: "오류", description: data.error ?? "정산 승인에 실패했습니다.", variant: "destructive" });
      }
    } catch {
      toast({ title: "오류", description: "네트워크 오류가 발생했습니다.", variant: "destructive" });
    } finally {
      setReleasing(null);
    }
  };

  return (
    <div>
      <div className="page-header">
        <div className="flex items-center justify-between">
          <h1>정산 관리</h1>
          <Button
            variant="outline"
            size="sm"
            className="rounded-xl gap-2"
            onClick={fetchSettlements}
            disabled={loading}
          >
            <RefreshCw size={14} className={loading ? "animate-spin" : ""} />
            새로고침
          </Button>
        </div>
        <p className="text-muted-foreground text-[13px] mt-1">
          수선완료 후 전문가가 정산을 신청한 건 목록입니다. 검토 후 승인하면 정산이 완료됩니다.
        </p>
      </div>

      <div className="admin-table-wrap">
        <table>
          <thead>
            <tr>
              <th>신청일시</th>
              <th>전문가</th>
              <th>업장</th>
              <th>고객</th>
              <th>서비스</th>
              <th>결제 완료일</th>
              <th className="text-right">정산 금액</th>
              <th className="text-center">승인</th>
            </tr>
          </thead>
          <tbody>
            {loading ? (
              Array.from({ length: 4 }).map((_, i) => (
                <tr key={i}>
                  {Array.from({ length: 8 }).map((_, j) => (
                    <td key={j}><div className="h-4 bg-muted rounded animate-pulse" /></td>
                  ))}
                </tr>
              ))
            ) : settlements.length === 0 ? (
              <tr>
                <td colSpan={8} className="text-center py-14 text-muted-foreground">
                  정산 신청 건이 없습니다.
                </td>
              </tr>
            ) : (
              settlements.map(item => (
                <tr key={item.paymentId}>
                  <td className="whitespace-nowrap text-sm">{fmtDateTime(item.settlementRequestedAt)}</td>
                  <td className="font-medium">{item.expertName ?? "-"}</td>
                  <td className="text-muted-foreground">{item.shopName ?? "-"}</td>
                  <td className="text-muted-foreground">{item.customerName}</td>
                  <td className="text-muted-foreground max-w-[180px] truncate">{item.serviceTitle}</td>
                  <td className="whitespace-nowrap text-sm text-muted-foreground">{fmtDateTime(item.paidAt)}</td>
                  <td className="text-right font-semibold whitespace-nowrap">
                    {fmtKRW(item.totalAmount)}
                    {item.extraAmount != null && item.extraAmount > 0 && (
                      <div className="text-[11px] text-muted-foreground font-normal">
                        기본 {fmtKRW(item.basePrice)} + 추가 {fmtKRW(item.extraAmount)}
                      </div>
                    )}
                  </td>
                  <td className="text-center">
                    <Button
                      size="sm"
                      className="rounded-xl gap-1.5 px-4"
                      onClick={() => handleRelease(item)}
                      disabled={releasing === item.reservationId}
                    >
                      <CheckCircle size={13} />
                      {releasing === item.reservationId ? "처리중..." : "정산 승인"}
                    </Button>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      {!loading && settlements.length > 0 && (
        <div className="mt-4 px-1">
          <p className="text-[13px] text-muted-foreground">
            총 <span className="font-semibold text-foreground">{settlements.length}건</span> ·{" "}
            합계{" "}
            <span className="font-semibold text-foreground">
              {fmtKRW(settlements.reduce((s, item) => s + item.totalAmount, 0))}
            </span>
          </p>
        </div>
      )}
    </div>
  );
}
