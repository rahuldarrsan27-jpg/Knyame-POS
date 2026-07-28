"use client";

import { useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { Search, Plus, X, Loader2 } from "lucide-react";
import { useStore } from "@/lib/store-context";
import { usePurchaseOrders, useProducts } from "@/lib/hooks";
import { createPurchaseOrder, markPurchaseOrderReceived } from "@/app/actions/purchase-orders";
import { fmtI, toDay } from "@/lib/format";
import { PageHeader } from "@/components/app/page-header";
import { Modal } from "@/components/app/modal";
import { Button } from "@/components/ui/button";
import type { Product } from "@/lib/types";

export default function PurchaseOrdersPage() {
  const { stores, sid: activeSid, canSwitchStores } = useStore();
  const qc = useQueryClient();
  const posQ = usePurchaseOrders();
  const products = useProducts();

  const [vs, setVs] = useState(0);
  const [q, setQ] = useState("");
  const [showNew, setShowNew] = useState(false);

  const pos = posQ.data ?? [];
  const fl = pos.filter(
    (p) => (vs === 0 || p.sid === vs) && (p.supName.toLowerCase().includes(q.toLowerCase()) || p.id.toLowerCase().includes(q.toLowerCase())),
  );

  const markReceived = async (id: string) => {
    const res = await markPurchaseOrderReceived(id);
    if (!res.ok) return toast.error(res.error);
    toast.success("PO marked received");
    qc.invalidateQueries({ queryKey: ["purchaseOrders"] });
  };

  return (
    <div className="flex flex-col">
      <PageHeader
        title="Purchase Orders"
        subtitle="Supplier orders & deliveries"
        actions={
          <Button size="sm" onClick={() => setShowNew(true)}>
            <Plus size={14} /> New PO
          </Button>
        }
      />

      <div className="p-6">
        <div className="mb-3 grid grid-cols-3 gap-3">
          <Stat label="Total POs" value={String(fl.length)} color="border-l-blue-500" />
          <Stat label="Pending Value" value={fmtI(fl.filter((p) => p.status === "Pending").reduce((x, p) => x + p.total, 0))} color="border-l-amber-500" />
          <Stat label="Received" value={String(fl.filter((p) => p.status === "Received").length)} color="border-l-emerald-500" />
        </div>

        <div className="mb-3 flex gap-2">
          <div className="flex flex-1 items-center gap-2 rounded-lg border border-border px-2.5 py-1.5">
            <Search size={14} className="text-muted-foreground" />
            <input placeholder="Search POs..." value={q} onChange={(e) => setQ(e.target.value)} className="flex-1 border-none bg-transparent text-xs outline-none" />
          </div>
          {canSwitchStores && (
            <select value={vs} onChange={(e) => setVs(Number(e.target.value))} className="w-40 rounded-lg border border-input bg-background px-3 py-1.5 text-[11px] outline-none">
              <option value={0}>All Branches</option>
              {stores.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name}
                </option>
              ))}
            </select>
          )}
        </div>

        <div className="overflow-x-auto rounded-xl border border-border bg-card">
          <table className="w-full border-collapse">
            <thead>
              <tr className="border-b border-border bg-secondary/40">
                {["PO ID", "Branch", "Supplier", "Date", "Total", "Status", ""].map((h) => (
                  <th key={h} className="px-3 py-2 text-left text-[10px] font-bold uppercase tracking-wider text-muted-foreground">{h}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {fl.map((p) => (
                <tr key={p.id} className="border-b border-border/50 hover:bg-secondary/30">
                  <td className="px-3 py-2.5 font-mono text-[10px] text-muted-foreground">{p.id}</td>
                  <td className="px-3 py-2.5 text-xs font-semibold">{stores.find((s) => s.id === p.sid)?.name}</td>
                  <td className="px-3 py-2.5 text-xs">{p.supName}</td>
                  <td className="px-3 py-2.5 text-xs text-muted-foreground">{p.date}</td>
                  <td className="px-3 py-2.5 font-mono text-xs font-bold">{fmtI(p.total)}</td>
                  <td className="px-3 py-2.5">
                    <span className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${p.status === "Received" ? "bg-emerald-500/15 text-emerald-400" : "bg-blue-500/15 text-blue-400"}`}>{p.status}</span>
                  </td>
                  <td className="px-3 py-2.5">
                    {p.status !== "Received" && (
                      <button onClick={() => markReceived(p.id)} className="rounded-lg border border-emerald-500/30 bg-emerald-500/10 px-2 py-1 text-[10px] font-bold text-emerald-400 hover:bg-emerald-500/20">
                        Mark Received
                      </button>
                    )}
                  </td>
                </tr>
              ))}
              {fl.length === 0 && (
                <tr>
                  <td colSpan={7} className="p-8 text-center text-xs text-muted-foreground">No purchase orders.</td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      {showNew && (
        <NewPODialog
          storeId={activeSid}
          products={products.data ?? []}
          onClose={() => setShowNew(false)}
          onDone={() => {
            setShowNew(false);
            qc.invalidateQueries({ queryKey: ["purchaseOrders"] });
          }}
        />
      )}
    </div>
  );
}

function Stat({ label, value, color }: { label: string; value: string; color: string }) {
  return (
    <div className={`rounded-xl border border-border border-l-4 bg-card p-4 ${color}`}>
      <div className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground">{label}</div>
      <div className="mt-1 font-mono text-xl font-extrabold tracking-tight">{value}</div>
    </div>
  );
}

function NewPODialog({ storeId, products, onClose, onDone }: { storeId: number; products: Product[]; onClose: () => void; onDone: () => void }) {
  const [supplier, setSupplier] = useState("");
  const [pid, setPid] = useState(products[0]?.id ?? "");
  const [qty, setQty] = useState("");
  const [cost, setCost] = useState("");
  const [items, setItems] = useState<{ pid: string; name: string; qty: number; cost: number }[]>([]);
  const [saving, setSaving] = useState(false);

  const addItem = () => {
    const prod = products.find((p) => p.id === pid);
    const n = Number(qty);
    const c = Number(cost);
    if (!prod || !n || n <= 0 || !c || c < 0) return toast.error("Pick product, quantity and cost");
    setItems((prev) => [...prev, { pid: prod.id, name: prod.name, qty: n, cost: c }]);
    setQty("");
    setCost("");
  };

  const total = items.reduce((s, i) => s + i.qty * i.cost, 0);

  const submit = async () => {
    if (!supplier.trim()) return toast.error("Supplier name required");
    if (items.length === 0) return toast.error("Add at least one item");
    setSaving(true);
    const res = await createPurchaseOrder({ storeId, supplierName: supplier.trim(), date: toDay(), items });
    setSaving(false);
    if (!res.ok) return toast.error(res.error);
    toast.success(`PO created (${res.id})`);
    onDone();
  };

  const inputCls = "rounded-lg border border-input bg-background px-2 py-1.5 text-xs outline-none focus:border-primary";

  return (
    <Modal title="New Purchase Order" onClose={onClose}>
        <input value={supplier} onChange={(e) => setSupplier(e.target.value)} placeholder="Supplier name *" className={`mb-3 w-full ${inputCls}`} />
        <div className="mb-2 grid grid-cols-[1fr_60px_70px_auto] gap-2">
          <select value={pid} onChange={(e) => setPid(e.target.value)} className={inputCls}>
            {products.map((p) => (
              <option key={p.id} value={p.id}>
                {p.name}
              </option>
            ))}
          </select>
          <input type="number" min="0" value={qty} onChange={(e) => setQty(e.target.value)} placeholder="Qty" className={inputCls} />
          <input type="number" min="0" value={cost} onChange={(e) => setCost(e.target.value)} placeholder="Cost" className={inputCls} />
          <Button size="sm" variant="secondary" onClick={addItem}>
            <Plus size={12} />
          </Button>
        </div>
        {items.length > 0 && (
          <div className="mb-3 max-h-32 space-y-1 overflow-y-auto rounded-lg border border-border p-2">
            {items.map((it, i) => (
              <div key={i} className="flex items-center justify-between text-[11px]">
                <span>{it.qty} × {it.name} @ {fmtI(it.cost)}</span>
                <div className="flex items-center gap-2">
                  <span className="font-mono font-bold">{fmtI(it.qty * it.cost)}</span>
                  <button onClick={() => setItems((prev) => prev.filter((_, x) => x !== i))} className="text-muted-foreground hover:text-red-400">
                    <X size={12} />
                  </button>
                </div>
              </div>
            ))}
            <div className="flex justify-between border-t border-border pt-1 text-xs font-bold">
              <span>Total</span>
              <span className="font-mono">{fmtI(total)}</span>
            </div>
          </div>
        )}
        <div className="flex justify-end gap-2">
          <Button size="sm" variant="outline" onClick={onClose}>
            Cancel
          </Button>
          <Button size="sm" onClick={submit} disabled={saving || items.length === 0}>
            {saving ? <Loader2 size={12} className="animate-spin" /> : "Create PO"}
          </Button>
        </div>
    </Modal>
  );
}
