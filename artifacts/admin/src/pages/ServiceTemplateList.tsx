import { useState } from "react";
import {
  useListServiceTemplates,
  useCreateServiceTemplate,
  useUpdateServiceTemplate,
  useDeleteServiceTemplate,
  useToggleServiceTemplate,
} from "@workspace/api-client-react";
import { Plus, Pencil, Trash2, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";
import { useQueryClient } from "@tanstack/react-query";

const CATEGORIES = ["의류수선", "가방수선", "신발수선", "가죽수선", "기타"];

interface TemplateForm {
  category: string;
  title: string;
  guideText: string;
  isActive: boolean;
}

const emptyForm: TemplateForm = { category: "의류수선", title: "", guideText: "", isActive: true };

export default function ServiceTemplateList() {
  const [catFilter, setCatFilter] = useState("");
  const [showModal, setShowModal] = useState(false);
  const [editId, setEditId] = useState<number | null>(null);
  const [form, setForm] = useState<TemplateForm>(emptyForm);
  const qc = useQueryClient();

  const { data, isLoading } = useListServiceTemplates({
    category: catFilter || undefined,
  });

  const invalidate = () => qc.invalidateQueries({ queryKey: ["/api/service-templates"] });

  const { mutate: create, isPending: creating } = useCreateServiceTemplate({ mutation: { onSuccess: () => { invalidate(); closeModal(); } } });
  const { mutate: update, isPending: updating } = useUpdateServiceTemplate({ mutation: { onSuccess: () => { invalidate(); closeModal(); } } });
  const { mutate: remove } = useDeleteServiceTemplate({ mutation: { onSuccess: invalidate } });
  const { mutate: toggle } = useToggleServiceTemplate({ mutation: { onSuccess: invalidate } });

  const openCreate = () => { setEditId(null); setForm(emptyForm); setShowModal(true); };
  const openEdit = (t: any) => { setEditId(t.id); setForm({ category: t.category, title: t.title, guideText: t.guideText || "", isActive: t.isActive }); setShowModal(true); };
  const closeModal = () => { setShowModal(false); setEditId(null); setForm(emptyForm); };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const body = { ...form, guideText: form.guideText || undefined };
    if (editId !== null) {
      update({ templateId: editId, data: body });
    } else {
      create({ data: body as any });
    }
  };

  const inputCls = "w-full px-3 py-2 text-sm border border-input rounded-md bg-background focus:outline-none focus:ring-2 focus:ring-ring";
  const labelCls = "block text-sm font-medium text-foreground mb-1";

  const groupedTemplates = data?.templates.reduce((acc: Record<string, any[]>, t) => {
    if (!acc[t.category]) acc[t.category] = [];
    acc[t.category].push(t);
    return acc;
  }, {}) ?? {};

  return (
    <div>
      <div className="flex items-center justify-between mb-6">
        <div>
          <h1 className="text-2xl font-bold">서비스 템플릿</h1>
          <p className="text-muted-foreground mt-1">표준 서비스명 및 가이드 관리</p>
        </div>
        <Button className="gap-2" onClick={openCreate}><Plus size={16} />템플릿 추가</Button>
      </div>

      {/* Category filter tabs */}
      <div className="flex gap-1 border-b border-border mb-4">
        <button
          className={`px-4 py-2 text-sm font-medium border-b-2 -mb-px transition-colors ${catFilter === "" ? "border-primary text-primary" : "border-transparent text-muted-foreground hover:text-foreground"}`}
          onClick={() => setCatFilter("")}
        >
          전체
        </button>
        {CATEGORIES.map(c => (
          <button
            key={c}
            className={`px-4 py-2 text-sm font-medium border-b-2 -mb-px transition-colors ${catFilter === c ? "border-primary text-primary" : "border-transparent text-muted-foreground hover:text-foreground"}`}
            onClick={() => setCatFilter(c)}
          >
            {c}
          </button>
        ))}
      </div>

      {isLoading ? (
        <div className="space-y-3">
          {Array.from({ length: 3 }).map((_, i) => <div key={i} className="h-16 bg-muted rounded-lg animate-pulse"></div>)}
        </div>
      ) : data?.templates.length === 0 ? (
        <div className="text-center py-16 text-muted-foreground">
          <p className="text-lg mb-2">템플릿이 없습니다</p>
          <p className="text-sm">서비스 템플릿을 추가해 주세요.</p>
        </div>
      ) : (
        <div className="space-y-6">
          {Object.entries(groupedTemplates).map(([category, templates]) => (
            <div key={category}>
              <h3 className="text-sm font-semibold text-muted-foreground uppercase tracking-wide mb-2">{category}</h3>
              <div className="bg-card border border-border rounded-lg overflow-hidden">
                <table className="w-full text-sm">
                  <thead className="bg-muted/50 border-b border-border">
                    <tr>
                      <th className="text-left px-4 py-3 font-medium text-muted-foreground">서비스명</th>
                      <th className="text-left px-4 py-3 font-medium text-muted-foreground">가이드 문구</th>
                      <th className="text-center px-4 py-3 font-medium text-muted-foreground">활성</th>
                      <th className="text-right px-4 py-3 font-medium text-muted-foreground">액션</th>
                    </tr>
                  </thead>
                  <tbody>
                    {templates.map(t => (
                      <tr key={t.id} className="border-b border-border last:border-0 hover:bg-muted/30 transition-colors">
                        <td className="px-4 py-3 font-medium">{t.title}</td>
                        <td className="px-4 py-3 text-muted-foreground max-w-xs truncate">{t.guideText || "-"}</td>
                        <td className="px-4 py-3 text-center">
                          <Switch checked={t.isActive} onCheckedChange={() => toggle({ templateId: t.id })} />
                        </td>
                        <td className="px-4 py-3">
                          <div className="flex items-center justify-end gap-2">
                            <Button variant="ghost" size="sm" className="h-8 w-8 p-0" onClick={() => openEdit(t)}><Pencil size={14} /></Button>
                            <Button
                              variant="ghost"
                              size="sm"
                              className="h-8 w-8 p-0 text-destructive hover:text-destructive"
                              onClick={() => { if (confirm(`"${t.title}" 템플릿을 삭제하시겠습니까?`)) remove({ templateId: t.id }); }}
                            ><Trash2 size={14} /></Button>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Modal */}
      {showModal && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
          <div className="bg-card border border-border rounded-lg p-6 w-full max-w-md shadow-xl">
            <h3 className="font-semibold mb-4">{editId ? "템플릿 수정" : "템플릿 추가"}</h3>
            <form onSubmit={handleSubmit} className="space-y-4">
              <div>
                <label className={labelCls}>카테고리</label>
                <select className={inputCls} value={form.category} onChange={e => setForm(f => ({ ...f, category: e.target.value }))}>
                  {CATEGORIES.map(c => <option key={c} value={c}>{c}</option>)}
                </select>
              </div>
              <div>
                <label className={labelCls}>서비스명 <span className="text-destructive">*</span></label>
                <input required className={inputCls} value={form.title} onChange={e => setForm(f => ({ ...f, title: e.target.value }))} placeholder="예: 바지 밑단 수선" />
              </div>
              <div>
                <label className={labelCls}>가이드 문구</label>
                <textarea
                  rows={3}
                  className={`${inputCls} resize-none`}
                  value={form.guideText}
                  onChange={e => setForm(f => ({ ...f, guideText: e.target.value }))}
                  placeholder="고객에게 안내할 내용..."
                />
              </div>
              <div className="flex items-center gap-3">
                <Switch checked={form.isActive} onCheckedChange={v => setForm(f => ({ ...f, isActive: v }))} />
                <span className="text-sm">{form.isActive ? "활성" : "비활성"}</span>
              </div>
              <div className="flex gap-3 pt-2">
                <Button type="submit" disabled={creating || updating} className="gap-2">
                  {(creating || updating) && <Loader2 size={14} className="animate-spin" />}
                  {editId ? "수정 완료" : "추가"}
                </Button>
                <Button type="button" variant="outline" onClick={closeModal}>취소</Button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
