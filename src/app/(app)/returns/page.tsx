"use client";

import { useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { RotateCcw, Search } from "lucide-react";
import { useStore } from "@/lib/store-context";
import { useInvoices, useReturns } from "@/lib/hooks";
import { processReturn } from "@/app/actions/returns";
import { fmtI } from "@/lib/format";
import { PageHeader } from "@/components/app/page-header";
import { Button } from "@/components/ui/button";
import type { Bill } from "@/lib/types";

interface ReturnItem {
  pid: string;
  name: string;
  qty: number;
  price: number;
  unit: string;
  maxQty: number;
}

export default function ReturnsPage() {
  const { sid: activeSid } = useStore();
  const qc = useQueryClient();
  const invoices = useInvoices();
  const returnsQ = useReturns(activeSid);

  const [q, setQ] = useState("");
  const [selectedBill, setSelectedBill] = useState<Bill | null>(null);
  const [returnItems, setReturnItems] = useState<ReturnItem[]>([]);
  const [reason, setReason] = useState("");
  const [processing, setProcessing] = useState(false);

  const storeBills = (invoices.data?.[activeSid] ?? []).filter((b) => !b.voided && b.status !== "Voided");
  const filteredBills = storeBills.filter(
    (b) => b.id.toLowerCase().includes(q.toLowerCase()) || b.cname.toLowerCase().includes(q.toLowerCase()),
  );

  const selectBill = (bill: Bill) => {
    setSelectedBill(bill);
    setReturnItems(bill.items.map((i) => ({ pid: i.pid, name: i.name, qty: 0, price: i.price, unit: i.unit, maxQty: i.qty })));
  };

  const updateQty = (pid: string, qty: number) =>
    setReturnItems((items) => items.map((i) => (i.pid === pid ? { ...i, qty: Math.min(Math.max(0, qty), i.maxQty) } : i)));

  const returnTotal = returnItems.reduce((s, i) => s + i.qty * i.price, 0);
  const hasItems = returnItems.some((i) => i.qty > 0);

  const submit = async () => {
    if (!selectedBill || !hasItems || !reason.trim()) return toast.error("Select items and provide a reason");
    setProcessing(true);
    const res = await processReturn({
      storeId: activeSid,
      invoiceId: selectedBill.id,
      customerName: selectedBill.cname,
      items: returnItems.filter((i) => i.qty > 0).map(({ pid, name, qty, price, unit }) => ({ pid, name, qty, price, unit })),
      reason: reason.trim(),
    });
    setProcessing(false);
    if (!res.ok) return toast.error(res.error);
    toast.success("Return processed");
    setSelectedBill(null);
    setReturnItems([]);
    setReason("");
    qc.invalidateQueries({ queryKey: ["returns"] });
    qc.invalidateQueries({ queryKey: ["inventory"] });
  };

  const returns = returnsQ.data ?? [];

  return (
    <div className="flex flex-col">
      <PageHeader title="Returns & Refunds" subtitle="Process product returns and adjust inventory" />

      <div className="p-6">
        <div className="grid grid-cols-1 gap-3 lg:grid-cols-2">
          {/* Invoice selection */}
          <div className="rounded-xl border border-border bg-card">
            <div className="border-b border-border px-4 py-3 text-[13px] font-bold">Select Invoice</div>
            <div className="p-3">
              <div className="mb-3 flex items-center gap-2 rounded-lg border border-border px-2.5 py-1.5">
                <Search size={14} className="text-muted-foreground" />
                <input placeholder="Search by invoice ID or customer..." value={q} onChange={(e) => setQ(e.target.value)} className="flex-1 border-none bg-transparent text-xs outline-none" />
              </div>
              <div className="max-h-[320px] space-y-1 overflow-y-auto">
                {filteredBills.slice(0, 30).map((b) => (
                  <div
                    key={b.id}
                    onClick={() => selectBill(b)}
                    className={`cursor-pointer rounded-lg border p-2.5 transition-colors ${selectedBill?.id === b.id ? "border-primary/40 bg-primary/10" : "border-transparent hover:bg-secondary/50"}`}
                  >
                    <div className="flex items-center justify-between">
                      <span className="font-mono text-[10px] text-muted-foreground">{b.id}</span>
                      <span className="font-mono text-xs font-bold">{fmtI(b.total)}</span>
                    </div>
                    <div className="mt-0.5 flex items-center justify-between">
                      <span className="text-xs font-semibold">{b.cname}</span>
                      <span className="text-[10px] text-muted-foreground">{b.date}</span>
                    </div>
                  </div>
                ))}
                {filteredBills.length === 0 && <div className="p-6 text-center text-xs text-muted-foreground">No invoices found.</div>}
              </div>
            </div>
          </div>

          {/* Return form */}
          <div className="rounded-xl border border-border bg-card">
            <div className="border-b border-border px-4 py-3 text-[13px] font-bold">Return Details</div>
            {selectedBill ? (
              <div className="p-4">
                <div className="mb-3 rounded-lg bg-secondary/50 p-3">
                  <div className="text-[10px] font-bold uppercase text-muted-foreground">Invoice: {selectedBill.id}</div>
                  <div className="mt-0.5 text-xs font-semibold">{selectedBill.cname} · {selectedBill.date}</div>
                </div>
                <div className="mb-2 text-[10px] font-bold uppercase tracking-wider text-muted-foreground">Select items to return:</div>
                {returnItems.map((item) => (
                  <div key={item.pid} className="flex items-center gap-2 border-b border-border/50 py-2">
                    <span className="flex-1 text-xs font-semibold">{item.name}</span>
                    <span className="text-[10px] text-muted-foreground">max {item.maxQty}</span>
                    <input
                      type="number"
                      min="0"
                      max={item.maxQty}
                      value={item.qty || ""}
                      placeholder="0"
                      onChange={(e) => updateQty(item.pid, Number(e.target.value))}
                      className="w-16 rounded-lg border border-input bg-background px-2 py-1 text-right font-mono text-xs outline-none focus:border-primary"
                    />
                  </div>
                ))}
                <div className="mt-3">
                  <label className="mb-1 block text-[10px] font-bold uppercase tracking-wider text-muted-foreground">Reason for return *</label>
                  <input value={reason} onChange={(e) => setReason(e.target.value)} placeholder="e.g. Damaged goods, wrong item..." className="w-full rounded-lg border border-input bg-background px-3 py-2 text-xs outline-none focus:border-primary" />
                </div>
                {hasItems && (
                  <div className="mt-3 rounded-lg bg-red-500/10 p-3">
                    <div className="flex justify-between text-sm font-bold">
                      <span>Return Total</span>
                      <span className="font-mono text-red-400">{fmtI(returnTotal)}</span>
                    </div>
                  </div>
                )}
                <Button onClick={submit} disabled={!hasItems || !reason.trim() || processing} variant="destructive" className="mt-3 w-full">
                  <RotateCcw size={14} />
                  {processing ? "Processing…" : "Process Return"}
                </Button>
              </div>
            ) : (
              <div className="p-8 text-center text-xs text-muted-foreground">Select an invoice to process a return</div>
            )}
          </div>
        </div>

        {returns.length > 0 && (
          <div className="mt-3 overflow-x-auto rounded-xl border border-border bg-card">
            <div className="border-b border-border px-4 py-3 text-[13px] font-bold">Recent Returns</div>
            <table className="w-full border-collapse">
              <thead>
                <tr className="border-b border-border bg-secondary/40">
                  {["Date", "Invoice", "Customer", "Items", "Total", "Reason", "By"].map((h) => (
                    <th key={h} className="px-3 py-2 text-left text-[10px] font-bold uppercase tracking-wider text-muted-foreground">{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {returns.map((r) => (
                  <tr key={r.id} className="border-b border-border/50">
                    <td className="px-3 py-2.5 text-xs text-muted-foreground">{r.date}</td>
                    <td className="px-3 py-2.5 font-mono text-[10px] text-muted-foreground">{r.invoiceId}</td>
                    <td className="px-3 py-2.5 text-xs font-semibold">{r.customerName}</td>
                    <td className="px-3 py-2.5 text-[11px]">{Array.isArray(r.items) ? r.items.length : 0} items</td>
                    <td className="px-3 py-2.5 font-mono text-xs font-bold text-red-400">{fmtI(r.total)}</td>
                    <td className="px-3 py-2.5 text-[11px] text-muted-foreground">{r.reason}</td>
                    <td className="px-3 py-2.5 text-[10px] text-muted-foreground">{r.processedBy}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
