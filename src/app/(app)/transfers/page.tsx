"use client";

import { useEffect, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { ArrowRightLeft, Plus, Check, X, Package } from "lucide-react";
import { useStore } from "@/lib/store-context";
import { useInventory, useProducts, useTransferRequests, useStores } from "@/lib/hooks";
import { receiveTransfer, createTransferRequest, approveTransferRequest, rejectTransferRequest } from "@/app/actions/transfers";
import { isIronRod, formatRodQty } from "@/lib/iron-rod";
import { PageHeader } from "@/components/app/page-header";
import { Button } from "@/components/ui/button";
import type { TransferRequest } from "@/lib/types";

type Tab = "request" | "inbox" | "history";

export default function TransfersPage() {
  const { stores, sid: activeSid } = useStore();
  const qc = useQueryClient();
  const inventory = useInventory();
  const products = useProducts();
  const requestsQ = useTransferRequests();
  // A transfer can be requested FROM any branch, so the source picker needs the
  // full store list — not just the ones this user is scoped to.
  const allStoresQ = useStores();

  const inv = inventory.data ?? {};
  const productList = products.data ?? [];
  const requests = requestsQ.data ?? [];
  const allStores = allStoresQ.data ?? stores;
  const storeName = (id: number) => allStores.find((s) => s.id === id)?.name ?? `Store ${id}`;

  const [tab, setTab] = useState<Tab>("request");
  const firstOther = allStores.find((s) => s.id !== activeSid)?.id ?? activeSid;
  const [sourceStore, setSourceStore] = useState(firstOther);
  const [lineItems, setLineItems] = useState<{ pid: string; qty: number }[]>([{ pid: "", qty: 1 }]);
  const [rejectingId, setRejectingId] = useState<string | null>(null);
  const [rejectReason, setRejectReason] = useState("");

  useEffect(() => {
    if (sourceStore === activeSid) {
      const next = allStores.find((s) => s.id !== activeSid)?.id;
      if (next) setSourceStore(next);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeSid]);

  useEffect(() => {
    if (!lineItems[0].pid && productList.length > 0) setLineItems([{ pid: productList[0].id, qty: 1 }]);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [productList]);

  const refresh = () => {
    qc.invalidateQueries({ queryKey: ["transferRequests"] });
    qc.invalidateQueries({ queryKey: ["inventory"] });
  };

  const submitRequest = async () => {
    if (Number(sourceStore) === Number(activeSid)) return toast.error("Source and destination must differ");
    const valid = lineItems.filter((l) => l.pid && l.qty > 0);
    if (valid.length === 0) return toast.error("Add at least one product");
    const res = await createTransferRequest({
      requestingStore: activeSid,
      sourceStore,
      items: valid.map((l) => {
        const p = productList.find((x) => x.id === l.pid);
        return { productId: l.pid, productName: p?.name ?? "", qty: l.qty, unit: p?.unit ?? "Tonne" };
      }),
    });
    if (!res.ok) return toast.error(res.error);
    toast.success("Transfer request submitted");
    setLineItems([{ pid: productList[0]?.id ?? "", qty: 1 }]);
    refresh();
  };

  const approve = async (id: string) => {
    const res = await approveTransferRequest(id);
    if (!res.ok) return toast.error(res.error);
    toast.success("Transfer approved");
    refresh();
  };
  const reject = async (id: string) => {
    const res = await rejectTransferRequest(id, rejectReason);
    if (!res.ok) return toast.error(res.error);
    toast.success("Transfer rejected");
    setRejectingId(null);
    setRejectReason("");
    refresh();
  };
  const markReceived = async (req: TransferRequest) => {
    const res = await receiveTransfer({ requestId: req.id });
    if (!res.ok) return toast.error(res.error);
    toast.success("Transfer received — inventory updated");
    refresh();
  };

  const inboxApproval = requests.filter((r) => r.sourceStore === activeSid && r.status === "PENDING_APPROVAL");
  const inboxReceipt = requests.filter((r) => r.requestingStore === activeSid && r.status === "APPROVED");
  const history = requests.filter((r) => r.status === "COMPLETED" || r.status === "REJECTED");

  const statusBadge = (status: string) => {
    const cls =
      status === "PENDING_APPROVAL"
        ? "bg-amber-500/15 text-amber-400"
        : status === "APPROVED"
          ? "bg-blue-500/15 text-blue-400"
          : status === "REJECTED"
            ? "bg-red-500/15 text-red-400"
            : "bg-emerald-500/15 text-emerald-400";
    return <span className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${cls}`}>{status.replace("_", " ")}</span>;
  };

  const renderItems = (items: TransferRequest["items"]) => (
    <div className="text-[11px] text-muted-foreground">
      {items.map((item, i) => (
        <div key={i}>
          {isIronRod("TMT", item.productName) ? formatRodQty(item.qty, item.productName) : item.qty} × {item.productName}
        </div>
      ))}
    </div>
  );

  const inputCls = "rounded-lg border border-input bg-background px-3 py-2 text-xs outline-none focus:border-primary";

  return (
    <div className="flex flex-col">
      <PageHeader title="Stock Transfer" subtitle="Request, approve, and receive stock transfers" />

      <div className="p-6">
        <div className="mb-3 flex gap-1 rounded-lg bg-secondary/50 p-1">
          {([["request", "New Request"], ["inbox", `Inbox (${inboxApproval.length + inboxReceipt.length})`], ["history", "History"]] as const).map(([k, l]) => (
            <button key={k} onClick={() => setTab(k)} className={`flex-1 rounded-lg py-1.5 text-[11px] font-bold transition-colors ${tab === k ? "bg-card text-foreground shadow-sm" : "text-muted-foreground"}`}>
              {l}
            </button>
          ))}
        </div>

        {tab === "request" && (
          <div className="rounded-xl border border-border bg-card">
            <div className="border-b border-border px-4 py-3 text-[13px] font-bold">New Transfer Request</div>
            <div className="space-y-3 p-4">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="mb-1 block text-[10px] font-bold uppercase tracking-wider text-muted-foreground">Request FROM (source)</label>
                  <select value={sourceStore} onChange={(e) => setSourceStore(Number(e.target.value))} className={`w-full ${inputCls}`}>
                    {allStores
                      .filter((s) => s.id !== activeSid)
                      .map((s) => (
                        <option key={s.id} value={s.id}>
                          {s.name}
                        </option>
                      ))}
                  </select>
                </div>
                <div>
                  <label className="mb-1 block text-[10px] font-bold uppercase tracking-wider text-muted-foreground">TO (your store)</label>
                  <div className="w-full rounded-lg border border-border bg-secondary/50 px-3 py-2 text-xs text-muted-foreground">{storeName(activeSid)}</div>
                </div>
              </div>

              <div className="space-y-2">
                <label className="block text-[10px] font-bold uppercase tracking-wider text-muted-foreground">Products</label>
                {lineItems.map((line, idx) => {
                  const p = productList.find((x) => x.id === line.pid);
                  return (
                    <div key={idx} className="flex items-center gap-2">
                      <select value={line.pid} onChange={(e) => setLineItems((l) => l.map((it, i) => (i === idx ? { ...it, pid: e.target.value } : it)))} className={`flex-1 ${inputCls}`}>
                        {productList.map((pr) => {
                          const avail = inv[sourceStore]?.[pr.id];
                          return (
                            <option key={pr.id} value={pr.id}>
                              {pr.name}
                              {avail != null ? ` (${avail} avail.)` : ""}
                            </option>
                          );
                        })}
                      </select>
                      <input type="number" min="1" value={line.qty} onChange={(e) => setLineItems((l) => l.map((it, i) => (i === idx ? { ...it, qty: Math.max(1, Number(e.target.value)) } : it)))} className={`w-20 ${inputCls}`} />
                      <span className="w-12 text-[10px] text-muted-foreground">{p?.unit}</span>
                      {lineItems.length > 1 && (
                        <button onClick={() => setLineItems((l) => l.filter((_, i) => i !== idx))} className="text-red-400 hover:text-red-300">
                          <X size={14} />
                        </button>
                      )}
                    </div>
                  );
                })}
                <button onClick={() => setLineItems((l) => [...l, { pid: productList[0]?.id ?? "", qty: 1 }])} className="flex items-center gap-1 text-[11px] font-bold text-primary hover:opacity-80">
                  <Plus size={12} /> Add another product
                </button>
              </div>

              <Button onClick={submitRequest} className="w-full">
                <ArrowRightLeft size={14} /> Submit Transfer Request
              </Button>
            </div>
          </div>
        )}

        {tab === "inbox" && (
          <div className="space-y-3">
            {inboxApproval.length > 0 && (
              <div className="rounded-xl border border-border bg-card">
                <div className="border-b border-border px-4 py-3 text-[13px] font-bold">⏳ Awaiting Your Approval ({inboxApproval.length})</div>
                {inboxApproval.map((req) => (
                  <div key={req.id} className="border-b border-border/50 px-4 py-3 last:border-0">
                    <div className="mb-2 flex items-start justify-between">
                      <div>
                        <div className="text-xs font-bold">{storeName(req.requestingStore)} requests stock</div>
                        <div className="text-[10px] text-muted-foreground">By {req.requestedBy} · {new Date(req.createdAt).toLocaleDateString()}</div>
                      </div>
                      {statusBadge(req.status)}
                    </div>
                    {renderItems(req.items)}
                    {rejectingId === req.id ? (
                      <div className="mt-2 space-y-2">
                        <input value={rejectReason} onChange={(e) => setRejectReason(e.target.value)} placeholder="Reason for rejection..." className={`w-full ${inputCls}`} />
                        <div className="flex gap-2">
                          <Button size="sm" variant="destructive" onClick={() => reject(req.id)}>
                            Confirm Reject
                          </Button>
                          <Button size="sm" variant="outline" onClick={() => setRejectingId(null)}>
                            Cancel
                          </Button>
                        </div>
                      </div>
                    ) : (
                      <div className="mt-2 flex gap-2">
                        <Button size="sm" onClick={() => approve(req.id)}>
                          <Check size={12} /> Approve
                        </Button>
                        <Button size="sm" variant="outline" onClick={() => setRejectingId(req.id)}>
                          <X size={12} /> Reject
                        </Button>
                      </div>
                    )}
                  </div>
                ))}
              </div>
            )}

            {inboxReceipt.length > 0 && (
              <div className="rounded-xl border border-border bg-card">
                <div className="border-b border-border px-4 py-3 text-[13px] font-bold">📦 Ready to Receive ({inboxReceipt.length})</div>
                {inboxReceipt.map((req) => (
                  <div key={req.id} className="border-b border-border/50 px-4 py-3 last:border-0">
                    <div className="mb-2 flex items-start justify-between">
                      <div>
                        <div className="text-xs font-bold">From {storeName(req.sourceStore)}</div>
                        <div className="text-[10px] text-muted-foreground">Approved {req.approvedAt ? new Date(req.approvedAt).toLocaleDateString() : ""}</div>
                      </div>
                      {statusBadge(req.status)}
                    </div>
                    {renderItems(req.items)}
                    <Button size="sm" onClick={() => markReceived(req)} className="mt-2">
                      <Package size={12} /> Mark as Received
                    </Button>
                  </div>
                ))}
              </div>
            )}

            {inboxApproval.length === 0 && inboxReceipt.length === 0 && (
              <div className="rounded-xl border border-border bg-card p-8 text-center text-xs text-muted-foreground">No pending transfer requests.</div>
            )}
          </div>
        )}

        {tab === "history" && (
          <div className="overflow-x-auto rounded-xl border border-border bg-card">
            <div className="border-b border-border px-4 py-3 text-[13px] font-bold">Transfer History</div>
            {history.length === 0 ? (
              <div className="p-8 text-center text-xs text-muted-foreground">No completed transfers yet.</div>
            ) : (
              <table className="w-full border-collapse">
                <thead>
                  <tr className="border-b border-border bg-secondary/40">
                    {["Date", "From", "To", "Items", "Status", "By"].map((h) => (
                      <th key={h} className="px-3 py-2 text-left text-[10px] font-bold uppercase tracking-wider text-muted-foreground">{h}</th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {history.slice(0, 50).map((req) => (
                    <tr key={req.id} className="border-b border-border/50">
                      <td className="px-3 py-2.5 text-xs text-muted-foreground">{new Date(req.createdAt).toLocaleDateString()}</td>
                      <td className="px-3 py-2.5 text-xs font-semibold">{storeName(req.sourceStore)}</td>
                      <td className="px-3 py-2.5 text-xs font-semibold">{storeName(req.requestingStore)}</td>
                      <td className="px-3 py-2.5">{renderItems(req.items)}</td>
                      <td className="px-3 py-2.5">{statusBadge(req.status)}</td>
                      <td className="px-3 py-2.5 text-xs text-muted-foreground">{req.requestedBy}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
