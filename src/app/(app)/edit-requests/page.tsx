"use client";

import { useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { Check, X, Eye, AlertCircle } from "lucide-react";
import { useStore } from "@/lib/store-context";
import { useSaleEditRequests, useDb } from "@/lib/hooks";
import { saleEditRequestsApi, invoicesApi } from "@/lib/api";
import { rejectSaleEdit } from "@/app/actions/sale-edits";
import { fmtI } from "@/lib/format";
import { PageHeader } from "@/components/app/page-header";
import { Modal } from "@/components/app/modal";
import { Button } from "@/components/ui/button";
import type { SaleEditRequest } from "@/lib/types";

type Filter = "PENDING" | "APPROVED" | "REJECTED" | "ALL";

interface EditData {
  cname?: string;
  total?: number;
  mode?: string;
  items?: { name: string; qty: number; line?: number; lineEx?: number }[];
}

export default function EditRequestsPage() {
  const { stores, user } = useStore();
  const db = useDb();
  const qc = useQueryClient();
  const requestsQ = useSaleEditRequests();

  const [filter, setFilter] = useState<Filter>("PENDING");
  const [viewReq, setViewReq] = useState<SaleEditRequest | null>(null);
  const [rejectNote, setRejectNote] = useState("");
  const [rejectingId, setRejectingId] = useState<string | null>(null);
  const [processing, setProcessing] = useState(false);

  const requests = requestsQ.data ?? [];
  const filtered = filter === "ALL" ? requests : requests.filter((r) => r.status === filter);
  const pendingCount = requests.filter((r) => r.status === "PENDING").length;

  const refresh = () => qc.invalidateQueries({ queryKey: ["saleEditRequests"] });

  const approve = async (req: SaleEditRequest) => {
    setProcessing(true);
    try {
      const store = stores.find((s) => s.id === req.storeId);
      const newId = await invoicesApi.nextId(db, store?.code ?? "XX");
      await saleEditRequestsApi.approveViaEdgeFunction(db, req.id, user.name, newId);
      toast.success(`Sale edit approved. New invoice: ${newId}`);
      setViewReq(null);
      refresh();
      qc.invalidateQueries({ queryKey: ["invoices"] });
    } catch (e) {
      toast.error((e as Error).message);
    } finally {
      setProcessing(false);
    }
  };

  const reject = async (reqId: string) => {
    if (!rejectNote.trim()) return toast.error("Provide a reason for rejection");
    setProcessing(true);
    try {
      const res = await rejectSaleEdit(reqId, rejectNote.trim());
      if (!res.ok) {
        toast.error(res.error);
        return;
      }
      toast.success("Edit request rejected");
      setRejectingId(null);
      setRejectNote("");
      setViewReq(null);
      refresh();
    } finally {
      setProcessing(false);
    }
  };

  const statusBadge = (status: string) => {
    const cls = status === "PENDING" ? "bg-amber-500/15 text-amber-400" : status === "APPROVED" ? "bg-emerald-500/15 text-emerald-400" : "bg-red-500/15 text-red-400";
    return <span className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${cls}`}>{status}</span>;
  };

  return (
    <div className="flex flex-col">
      <PageHeader
        title="Sale Edit Requests"
        subtitle="Review and approve/reject sale correction requests"
        actions={pendingCount > 0 ? <span className="rounded-full bg-primary px-2 py-0.5 text-[10px] font-bold text-primary-foreground">{pendingCount} pending</span> : undefined}
      />

      <div className="p-6">
        <div className="mb-4 flex gap-1 rounded-lg bg-secondary/50 p-1">
          {(["PENDING", "APPROVED", "REJECTED", "ALL"] as const).map((k) => (
            <button key={k} onClick={() => setFilter(k)} className={`flex-1 rounded-lg py-1.5 text-[11px] font-bold transition-colors ${filter === k ? "bg-card text-foreground shadow-sm" : "text-muted-foreground"}`}>
              {k === "ALL" ? "All" : k.charAt(0) + k.slice(1).toLowerCase()}
              {k === "PENDING" && pendingCount > 0 ? ` (${pendingCount})` : ""}
            </button>
          ))}
        </div>

        {filtered.length === 0 ? (
          <div className="rounded-xl border border-border bg-card p-12 text-center">
            <AlertCircle size={32} className="mx-auto mb-2 text-muted-foreground/50" />
            <p className="text-sm font-bold text-muted-foreground">No {filter !== "ALL" ? filter.toLowerCase() : ""} edit requests</p>
          </div>
        ) : (
          <div className="space-y-3">
            {filtered.map((req) => {
              const store = stores.find((s) => s.id === req.storeId);
              const orig = (req.originalData ?? {}) as EditData;
              const requested = (req.requestedData ?? {}) as EditData;
              const diff = (requested.total ?? 0) - (orig.total ?? 0);
              return (
                <div key={req.id} className="rounded-xl border border-border bg-card p-4">
                  <div className="mb-2 flex items-start justify-between">
                    <div>
                      <div className="mb-1 flex items-center gap-2">
                        <span className="font-mono text-[11px] font-bold text-muted-foreground">{req.saleId}</span>
                        {statusBadge(req.status)}
                      </div>
                      <div className="text-[11px] text-muted-foreground">
                        {store?.name} • by <strong>{req.requestedBy}</strong> • {new Date(req.createdAt).toLocaleDateString()}
                      </div>
                    </div>
                    <Button size="sm" variant="outline" onClick={() => setViewReq(req)}>
                      <Eye size={11} /> Details
                    </Button>
                  </div>

                  <div className="mb-2 rounded-lg bg-secondary/50 px-3 py-2 text-xs">
                    <span className="font-bold text-muted-foreground">Reason:</span> {req.reason}
                  </div>

                  <div className="flex items-center gap-4 text-xs">
                    <div><span className="text-muted-foreground">Original:</span> <span className="font-mono font-bold">{fmtI(orig.total ?? 0)}</span></div>
                    <span className="text-muted-foreground">→</span>
                    <div><span className="text-muted-foreground">Requested:</span> <span className="font-mono font-bold">{fmtI(requested.total ?? 0)}</span></div>
                    <div className={`font-mono font-bold ${diff > 0 ? "text-emerald-400" : diff < 0 ? "text-red-400" : "text-muted-foreground"}`}>
                      {diff > 0 ? "+" : ""}{fmtI(diff)}
                    </div>
                  </div>

                  {req.status === "PENDING" && (
                    <div className="mt-3 flex gap-2 border-t border-border pt-3">
                      <Button size="sm" onClick={() => approve(req)} disabled={processing}>
                        <Check size={12} /> Approve
                      </Button>
                      {rejectingId === req.id ? (
                        <div className="flex flex-1 items-center gap-2">
                          <input value={rejectNote} onChange={(e) => setRejectNote(e.target.value)} placeholder="Reason for rejection..." autoFocus className="flex-1 rounded-lg border border-input bg-background px-2 py-1 text-xs outline-none focus:border-primary" />
                          <Button size="sm" variant="destructive" onClick={() => reject(req.id)} disabled={processing}>
                            Confirm
                          </Button>
                          <button onClick={() => { setRejectingId(null); setRejectNote(""); }} className="text-muted-foreground hover:text-foreground">
                            <X size={14} />
                          </button>
                        </div>
                      ) : (
                        <Button size="sm" variant="outline" onClick={() => setRejectingId(req.id)}>
                          <X size={12} /> Reject
                        </Button>
                      )}
                    </div>
                  )}

                  {req.status !== "PENDING" && req.reviewedBy && (
                    <div className="mt-2 text-[10px] text-muted-foreground">
                      {req.status === "APPROVED" ? "Approved" : "Rejected"} by {req.reviewedBy}
                      {req.reviewNote && <span> — &quot;{req.reviewNote}&quot;</span>}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>

      {viewReq && (
        <Modal size="2xl" title="Edit Request Detail" onClose={() => setViewReq(null)}>
            <p className="-mt-3 mb-4 flex items-center gap-2 text-xs text-muted-foreground">{viewReq.saleId} {statusBadge(viewReq.status)}</p>

            <div className="mb-4 grid grid-cols-2 gap-4">
              {[
                { label: "Original Sale", data: viewReq.originalData as EditData, cls: "border-border bg-secondary/50" },
                { label: "Requested Changes", data: viewReq.requestedData as EditData, cls: "border-amber-500/30 bg-amber-500/10" },
              ].map(({ label, data, cls }) => (
                <div key={label}>
                  <h4 className="mb-2 text-[10px] font-bold uppercase tracking-wider text-muted-foreground">{label}</h4>
                  <div className={`space-y-1 rounded-lg border p-3 text-xs ${cls}`}>
                    <div>Customer: <strong>{data?.cname}</strong></div>
                    <div>Total: <strong className="font-mono">{fmtI(data?.total ?? 0)}</strong></div>
                    <div>Mode: {data?.mode}</div>
                    <div className="mt-1 border-t border-border pt-1">
                      {(data?.items ?? []).map((i, idx) => (
                        <div key={idx} className="flex justify-between text-[10px]">
                          <span>{i.name} ×{i.qty}</span>
                          <span className="font-mono">{fmtI(i.line ?? i.lineEx ?? 0)}</span>
                        </div>
                      ))}
                    </div>
                  </div>
                </div>
              ))}
            </div>

            <div className="mb-4 rounded-lg bg-secondary/50 px-3 py-2 text-xs">
              <strong>Reason:</strong> {viewReq.reason}
            </div>

            {viewReq.status === "PENDING" && (
              <div className="flex gap-2 border-t border-border pt-3">
                <Button size="sm" onClick={() => approve(viewReq)} disabled={processing}>
                  <Check size={14} /> Approve &amp; Process
                </Button>
                <Button size="sm" variant="outline" onClick={() => { setRejectingId(viewReq.id); setRejectNote(""); setViewReq(null); }}>
                  <X size={14} /> Reject
                </Button>
              </div>
            )}
        </Modal>
      )}
    </div>
  );
}
