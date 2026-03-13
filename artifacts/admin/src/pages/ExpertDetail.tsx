import { useState } from "react";
import { useLocation, useParams } from "wouter";
import { useGetExpert, useApproveExpert, useRejectExpert, useUpdateExpertMemo } from "@workspace/api-client-react";
import { Button } from "@/components/ui/button";
import { ArrowLeft, CheckCircle, XCircle, Loader2, Save } from "lucide-react";
import { useQueryClient } from "@tanstack/react-query";

const statusLabels: Record<string, { label: string; cls: string }> = {
  PENDING: { label: "대기중", cls: "bg-amber-100 text-amber-700 border-amber-200" },
  APPROVED: { label: "승인", cls: "bg-green-100 text-green-700 border-green-200" },
  REJECTED: { label: "거절", cls: "bg-red-100 text-red-700 border-red-200" },
};

export default function ExpertDetail() {
  const params = useParams<{ id: string }>();
  const expertId = Number(params.id);
  const [, navigate] = useLocation();
  const qc = useQueryClient();

  const { data: expert, isLoading } = useGetExpert(expertId);
  const [memo, setMemo] = useState("");
  const [rejectReason, setRejectReason] = useState("");
  const [showRejectModal, setShowRejectModal] = useState(false);

  const invalidate = () => {
    qc.invalidateQueries({ queryKey: [`/api/experts/${expertId}`] });
    qc.invalidateQueries({ queryKey: ["/api/experts"] });
    qc.invalidateQueries({ queryKey: ["/api/dashboard/stats"] });
  };

  const { mutate: approve, isPending: approving } = useApproveExpert({ mutation: { onSuccess: invalidate } });
  const { mutate: reject, isPending: rejecting } = useRejectExpert({ mutation: { onSuccess: () => { invalidate(); setShowRejectModal(false); } } });
  const { mutate: saveMemo, isPending: savingMemo } = useUpdateExpertMemo({ mutation: { onSuccess: invalidate } });

  // Initialize memo when expert loads
  if (expert && memo === "" && expert.adminMemo) {
    setMemo(expert.adminMemo);
  }

  if (isLoading) {
    return (
      <div className="max-w-2xl animate-pulse">
        <div className="h-8 bg-muted rounded w-32 mb-4"></div>
        <div className="bg-card border border-border rounded-lg p-6 space-y-4">
          {Array.from({ length: 4 }).map((_, i) => <div key={i} className="h-6 bg-muted rounded"></div>)}
        </div>
      </div>
    );
  }

  if (!expert) return null;

  const st = statusLabels[expert.approvalStatus];

  return (
    <div className="max-w-2xl">
      <div className="flex items-center gap-3 mb-6">
        <Button variant="ghost" size="sm" className="gap-1" onClick={() => navigate("/experts")}>
          <ArrowLeft size={16} />뒤로
        </Button>
        <h1 className="text-2xl font-bold">전문가 상세</h1>
      </div>

      <div className="bg-card border border-border rounded-lg p-6 mb-4">
        <div className="flex items-start justify-between mb-4">
          <div>
            <h2 className="text-xl font-semibold">{expert.name}</h2>
            <p className="text-muted-foreground">{expert.email}</p>
          </div>
          <span className={`text-sm font-medium px-3 py-1 rounded-full border ${st.cls}`}>{st.label}</span>
        </div>

        <div className="grid grid-cols-2 gap-4 text-sm">
          <div>
            <p className="text-muted-foreground mb-1">전화번호</p>
            <p>{expert.phone || "-"}</p>
          </div>
          <div>
            <p className="text-muted-foreground mb-1">가입일</p>
            <p>{new Date(expert.createdAt).toLocaleDateString("ko-KR")}</p>
          </div>
          <div className="col-span-2">
            <p className="text-muted-foreground mb-1">전문분야</p>
            <div className="flex flex-wrap gap-1">
              {expert.specialties.length > 0
                ? expert.specialties.map(s => (
                  <span key={s} className="bg-secondary text-secondary-foreground text-xs px-2 py-1 rounded">{s}</span>
                ))
                : <span className="text-muted-foreground">없음</span>
              }
            </div>
          </div>
          {expert.rejectReason && (
            <div className="col-span-2">
              <p className="text-muted-foreground mb-1">거절 사유</p>
              <p className="text-destructive">{expert.rejectReason}</p>
            </div>
          )}
        </div>

        {/* Actions */}
        {expert.approvalStatus === "PENDING" && (
          <div className="flex gap-3 mt-6 pt-4 border-t border-border">
            <Button
              className="gap-2"
              onClick={() => approve({ expertId })}
              disabled={approving}
            >
              {approving ? <Loader2 size={14} className="animate-spin" /> : <CheckCircle size={14} />}
              승인
            </Button>
            <Button
              variant="destructive"
              className="gap-2"
              onClick={() => setShowRejectModal(true)}
            >
              <XCircle size={14} />거절
            </Button>
          </div>
        )}
      </div>

      {/* Admin Memo */}
      <div className="bg-card border border-border rounded-lg p-6">
        <h3 className="font-medium mb-3">운영자 메모</h3>
        <textarea
          rows={4}
          className="w-full px-3 py-2 text-sm border border-input rounded-md bg-background resize-none focus:outline-none focus:ring-2 focus:ring-ring"
          placeholder="내부 메모를 입력하세요..."
          value={memo}
          onChange={e => setMemo(e.target.value)}
        />
        <Button
          size="sm"
          variant="secondary"
          className="mt-2 gap-2"
          onClick={() => saveMemo({ expertId, data: { adminMemo: memo } })}
          disabled={savingMemo}
        >
          {savingMemo ? <Loader2 size={12} className="animate-spin" /> : <Save size={12} />}
          메모 저장
        </Button>
      </div>

      {/* Reject Modal */}
      {showRejectModal && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
          <div className="bg-card border border-border rounded-lg p-6 w-full max-w-md shadow-xl">
            <h3 className="font-semibold mb-3">전문가 거절</h3>
            <p className="text-sm text-muted-foreground mb-4">거절 사유를 입력해 주세요 (선택).</p>
            <textarea
              rows={3}
              className="w-full px-3 py-2 text-sm border border-input rounded-md bg-background resize-none focus:outline-none focus:ring-2 focus:ring-ring mb-4"
              placeholder="거절 사유..."
              value={rejectReason}
              onChange={e => setRejectReason(e.target.value)}
            />
            <div className="flex gap-3">
              <Button
                variant="destructive"
                onClick={() => reject({ expertId, data: { reason: rejectReason } })}
                disabled={rejecting}
                className="gap-2"
              >
                {rejecting && <Loader2 size={14} className="animate-spin" />}거절 확인
              </Button>
              <Button variant="outline" onClick={() => setShowRejectModal(false)}>취소</Button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
