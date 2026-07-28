"use client";

import { useMemo, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { FileSpreadsheet, MessageCircle, X, Ban, Loader2 } from "lucide-react";
import { useStore } from "@/lib/store-context";
import { useInvoices, useProducts, useStoreRanking } from "@/lib/hooks";
import { voidInvoice, collectInvoicePayment } from "@/app/actions/invoices";
import { filterBills, periodRange, type Period } from "@/lib/selectors";
import { fmt, fmtI, shareWhatsApp, toCSV, downloadCSV } from "@/lib/format";
import { buildInvoiceWhatsApp, buildReportSummaryWhatsApp } from "@/lib/whatsapp";
import { PageHeader } from "@/components/app/page-header";
import { Modal } from "@/components/app/modal";
import { Button } from "@/components/ui/button";
import type { Bill, BillItem } from "@/lib/types";

type PeriodKey = Period | "custom";

export default function ReportsPage() {
  const { stores, sid: activeSid, canSwitchStores, activeStore } = useStore();
  const qc = useQueryClient();
  const products = useProducts();

  const [period, setPeriod] = useState<PeriodKey>("month");
  const [customFrom, setCustomFrom] = useState("");
  const [customTo, setCustomTo] = useState("");
  const [dayFilter, setDayFilter] = useState("");
  const [tab, setTab] = useState<"store" | "net">("store");
  const [view, setView] = useState<"invoices" | "segregated">("invoices");
  const [detailBill, setDetailBill] = useState<Bill | null>(null);

  // A custom range may reach further back than the default window, so widen the fetch.
  const invoices = useInvoices(period === "custom" && customFrom ? customFrom : undefined);

  const salesByStore = invoices.data ?? {};
  const productList = products.data ?? [];
  const allStoreBills = salesByStore[activeSid] ?? [];

  const filteredStoreBills = useMemo(() => {
    if (dayFilter) return allStoreBills.filter((b) => b.date === dayFilter && !b.voided);
    if (period === "custom") {
      if (!customFrom || !customTo) return allStoreBills;
      return allStoreBills.filter((b) => !b.voided && b.date >= customFrom && b.date <= customTo);
    }
    return filterBills(allStoreBills, period);
  }, [allStoreBills, dayFilter, period, customFrom, customTo]);

  const activeBills = filteredStoreBills.filter((b) => !b.voided);
  const rev = activeBills.reduce((x, b) => x + b.total, 0);

  // Cross-store ranking is aggregated server-side (no need to pull every branch's ledger).
  const rankFrom = period === "custom" && customFrom ? customFrom : periodRange(period === "custom" ? "month" : period).from;
  const rankTo = period === "custom" && customTo ? customTo : periodRange(period === "custom" ? "month" : period).to;
  const rankingQ = useStoreRanking(rankFrom, rankTo, canSwitchStores && tab === "net");
  const ranking = useMemo(() => {
    const agg = rankingQ.data ?? {};
    return stores
      .map((store) => ({ store, total: agg[store.id]?.total ?? 0, count: agg[store.id]?.count ?? 0 }))
      .sort((a, b) => b.total - a.total);
  }, [rankingQ.data, stores]);

  const groupItems = (items: BillItem[]) => {
    const map: Record<string, { name: string; qty: number; revenue: number; unit: string }> = {};
    items.forEach((i) => {
      (map[i.pid] ??= { name: i.name, qty: 0, revenue: 0, unit: i.unit }).qty += i.qty;
      map[i.pid].revenue += i.lineEx;
    });
    return Object.values(map).sort((a, b) => b.revenue - a.revenue);
  };
  const catById = useMemo(() => new Map(productList.map((p) => [p.id, p.cat])), [productList]);
  const catOf = (pid: string) => catById.get(pid);
  const cement = groupItems(activeBills.flatMap((b) => b.items.filter((i) => catOf(i.pid) === "Cement")));
  const tmt = groupItems(activeBills.flatMap((b) => b.items.filter((i) => catOf(i.pid) === "TMT")));
  const other = groupItems(activeBills.flatMap((b) => b.items.filter((i) => catOf(i.pid) && catOf(i.pid) !== "Cement" && catOf(i.pid) !== "TMT")));

  const exportBranch = () => {
    const rows = filteredStoreBills.map((b) => [b.id, b.date, b.cname, b.total, b.paid, b.mode, b.voided ? "Voided" : b.status]);
    downloadCSV(`sales_${activeStore?.name ?? activeSid}.csv`, toCSV(rows, ["Invoice", "Date", "Customer", "Total", "Paid", "Mode", "Status"]));
  };

  const periodLabel = period === "today" ? "Today" : period === "week" ? "Last 7 days" : period === "month" ? "Last 30 days" : "Custom range";

  return (
    <div className="flex flex-col">
      <PageHeader
        title="Sales Reports"
        subtitle={periodLabel}
        actions={
          <>
            <Button size="sm" variant="outline" onClick={exportBranch}>
              <FileSpreadsheet size={14} /> Export
            </Button>
            <Button size="sm" variant="secondary" onClick={() => shareWhatsApp(buildReportSummaryWhatsApp(activeStore?.name ?? "", periodLabel, dayFilter, filteredStoreBills))}>
              <MessageCircle size={14} /> WhatsApp
            </Button>
          </>
        }
      />

      <div className="p-6">
        {/* Period filters */}
        <div className="mb-3 flex flex-wrap items-center gap-2">
          {(["today", "week", "month", "custom"] as const).map((k) => (
            <button key={k} onClick={() => setPeriod(k)} className={`rounded-lg border px-3 py-1.5 text-[11px] font-bold transition-colors ${period === k ? "border-foreground bg-foreground text-background" : "border-border text-muted-foreground"}`}>
              {k === "today" ? "Today" : k === "week" ? "7 Days" : k === "month" ? "30 Days" : "Custom"}
            </button>
          ))}
          {period === "custom" && (
            <>
              <input type="date" value={customFrom} onChange={(e) => setCustomFrom(e.target.value)} className="rounded-lg border border-input bg-background px-2.5 py-1.5 text-[11px] outline-none" />
              <span className="text-[11px] text-muted-foreground">to</span>
              <input type="date" value={customTo} onChange={(e) => setCustomTo(e.target.value)} className="rounded-lg border border-input bg-background px-2.5 py-1.5 text-[11px] outline-none" />
            </>
          )}
          <input type="date" value={dayFilter} onChange={(e) => setDayFilter(e.target.value)} placeholder="Pick a day" className="rounded-lg border border-input bg-background px-2.5 py-1.5 text-[11px] outline-none" />
          {dayFilter && (
            <button onClick={() => setDayFilter("")} className="inline-flex items-center gap-1 px-2 py-1.5 text-[11px] text-muted-foreground hover:text-foreground">
              <X size={12} /> Clear
            </button>
          )}
        </div>

        {canSwitchStores && (
          <div className="mb-3 flex gap-1 rounded-lg bg-secondary/50 p-1">
            {(["store", "net"] as const).map((k) => (
              <button key={k} onClick={() => setTab(k)} className={`flex-1 rounded-lg py-1.5 text-[11px] font-bold transition-colors ${tab === k ? "bg-card text-foreground shadow-sm" : "text-muted-foreground"}`}>
                {k === "store" ? "Branch Detail" : "All Branches"}
              </button>
            ))}
          </div>
        )}

        {(!canSwitchStores || tab === "store") && (
          <>
            <div className="mb-3 rounded-xl border-2 border-primary bg-card p-4">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold uppercase text-primary">Overall Total Revenue</span>
                <span className="font-mono text-2xl font-extrabold">{fmtI(rev)}</span>
              </div>
            </div>

            <div className="mb-3 grid grid-cols-1 gap-3 md:grid-cols-2">
              <div className="rounded-xl border border-border border-l-4 border-l-amber-500 bg-card p-4">
                <div className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground">Revenue</div>
                <div className="mt-1 font-mono text-lg font-extrabold tracking-tight">{fmtI(rev)}</div>
                <div className="mt-0.5 text-[11px] text-muted-foreground">{activeStore?.name}</div>
              </div>
              <div className="rounded-xl border border-border border-l-4 border-l-blue-500 bg-card p-4">
                <div className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground">Invoices</div>
                <div className="mt-1 font-mono text-xl font-extrabold">{activeBills.length}</div>
              </div>
            </div>

            <div className="mb-3 flex gap-1 rounded-lg bg-secondary/50 p-1">
              {(["invoices", "segregated"] as const).map((k) => (
                <button key={k} onClick={() => setView(k)} className={`flex-1 rounded-lg py-1.5 text-[11px] font-bold transition-colors ${view === k ? "bg-card text-foreground shadow-sm" : "text-muted-foreground"}`}>
                  {k === "invoices" ? "Invoice List" : "Category Breakdown"}
                </button>
              ))}
            </div>

            {view === "invoices" && (
              <div className="overflow-x-auto rounded-xl border border-border bg-card">
                <div className="border-b border-border px-4 py-3 text-[13px] font-bold">Invoices — {activeStore?.name}</div>
                <table className="w-full border-collapse">
                  <thead>
                    <tr className="border-b border-border bg-secondary/40">
                      {["Invoice ID", "Date", "Customer", "Total", "Paid", "Mode", "Status", ""].map((h) => (
                        <th key={h} className="px-3 py-2 text-left text-[10px] font-bold uppercase tracking-wider text-muted-foreground">{h}</th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {filteredStoreBills.slice(-100).reverse().map((b) => (
                      <tr key={b.id} className={`border-b border-border/50 hover:bg-secondary/30 ${b.voided ? "opacity-40 line-through" : ""}`}>
                        <td className="px-3 py-2.5 font-mono text-[10px] text-muted-foreground">
                          {b.id}
                          {b.isCorrection && <span className="block text-[9px] text-blue-400 no-underline">Correction of {b.correctionOf}</span>}
                        </td>
                        <td className="px-3 py-2.5 text-xs text-muted-foreground">{b.date}</td>
                        <td className="px-3 py-2.5 text-xs font-semibold">{b.cname}</td>
                        <td className="px-3 py-2.5 font-mono text-xs font-bold">{fmtI(b.total)}</td>
                        <td className="px-3 py-2.5 font-mono text-xs">{fmtI(b.paid)}</td>
                        <td className="px-3 py-2.5"><span className="rounded-full bg-secondary px-2 py-0.5 text-[10px] font-bold text-muted-foreground">{b.mode}</span></td>
                        <td className="px-3 py-2.5">
                          <span className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${b.voided ? "bg-secondary text-muted-foreground" : b.status === "Paid" ? "bg-emerald-500/15 text-emerald-400" : b.status === "Partial" ? "bg-amber-500/15 text-amber-400" : "bg-red-500/15 text-red-400"}`}>
                            {b.voided ? "Voided" : b.status}
                          </span>
                        </td>
                        <td className="px-3 py-2.5">
                          <div className="flex gap-1">
                            <button onClick={() => setDetailBill(b)} className="rounded-lg border border-border px-2 py-1 text-[10px] font-bold hover:border-foreground/40">View</button>
                            {!b.voided && (
                              <button onClick={() => shareWhatsApp(buildInvoiceWhatsApp(b, activeStore?.name ?? ""))} className="rounded-lg border border-emerald-500/30 bg-emerald-500/10 px-1.5 py-1 text-emerald-400 hover:bg-emerald-500/20">
                                <MessageCircle size={11} />
                              </button>
                            )}
                          </div>
                        </td>
                      </tr>
                    ))}
                    {filteredStoreBills.length === 0 && (
                      <tr>
                        <td colSpan={8} className="p-8 text-center text-xs text-muted-foreground">No invoices in this period.</td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
            )}

            {view === "segregated" && (
              <div className="space-y-3">
                {[
                  { title: "🧱 Cement Sales", groups: cement, qtyLabel: "Bags Sold" },
                  { title: "🔩 TMT Rod Sales", groups: tmt, qtyLabel: "Qty Sold" },
                  { title: "📦 Other Products", groups: other, qtyLabel: "Qty Sold" },
                ].map(({ title, groups, qtyLabel }) =>
                  groups.length > 0 ? (
                    <div key={title} className="overflow-x-auto rounded-xl border border-border bg-card">
                      <div className="flex items-center justify-between border-b border-border px-4 py-3">
                        <span className="text-[13px] font-bold">{title}</span>
                        <span className="font-mono text-xs font-bold">{fmtI(groups.reduce((s, g) => s + g.revenue, 0))}</span>
                      </div>
                      <table className="w-full border-collapse">
                        <thead>
                          <tr className="border-b border-border bg-secondary/40">
                            {["Product", qtyLabel, "Revenue"].map((h) => (
                              <th key={h} className="px-3 py-2 text-left text-[10px] font-bold uppercase tracking-wider text-muted-foreground">{h}</th>
                            ))}
                          </tr>
                        </thead>
                        <tbody>
                          {groups.map((g) => (
                            <tr key={g.name} className="border-b border-border/50">
                              <td className="px-3 py-2 text-xs font-bold">{g.name}</td>
                              <td className="px-3 py-2 font-mono text-xs">{g.qty}</td>
                              <td className="px-3 py-2 font-mono text-xs font-bold">{fmtI(g.revenue)}</td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  ) : null,
                )}
                {cement.length === 0 && tmt.length === 0 && other.length === 0 && (
                  <div className="rounded-xl border border-border bg-card p-8 text-center text-xs text-muted-foreground">No sales in this period.</div>
                )}
              </div>
            )}
          </>
        )}

        {canSwitchStores && tab === "net" && (
          <div className="rounded-xl border border-border bg-card">
            <div className="border-b border-border px-4 py-3 text-[13px] font-bold">All Branches</div>
            {ranking.map((r, i) => (
              <div key={r.store.id} className="flex items-center gap-2.5 border-b border-border/50 px-4 py-2 text-[11px] last:border-0">
                <div className="min-w-[24px] font-mono text-[10px] text-muted-foreground">#{i + 1}</div>
                <div className="flex-1 font-semibold">{r.store.name}</div>
                <div className="min-w-[55px] text-[10px] text-muted-foreground">{r.store.city}</div>
                <div className="h-1 max-w-[140px] flex-1 rounded-full bg-secondary">
                  <div className="h-full rounded-full bg-primary" style={{ width: `${(r.total / (ranking[0]?.total || 1)) * 100}%` }} />
                </div>
                <div className="font-mono text-[11px] font-extrabold">{fmtI(r.total)}</div>
                <div className="min-w-[42px] text-right text-[10px] text-muted-foreground">{r.count} inv.</div>
              </div>
            ))}
          </div>
        )}
      </div>

      {detailBill && (
        <BillDetailDialog
          bill={detailBill}
          storeName={activeStore?.name ?? ""}
          onClose={() => setDetailBill(null)}
          onChanged={() => {
            setDetailBill(null);
            qc.invalidateQueries({ queryKey: ["invoices"] });
          }}
        />
      )}
    </div>
  );
}

function BillDetailDialog({ bill, storeName, onClose, onChanged }: { bill: Bill; storeName: string; onClose: () => void; onChanged: () => void }) {
  const [collectAmt, setCollectAmt] = useState(String(bill.bal || 0));
  const [busy, setBusy] = useState(false);
  const [showCollect, setShowCollect] = useState(false);

  const doVoid = async () => {
    if (!confirm(`Void invoice ${bill.id}? This cannot be undone.`)) return;
    setBusy(true);
    try {
      const res = await voidInvoice(bill.id);
      if (!res.ok) return toast.error(res.error);
      toast.success("Invoice voided");
      onChanged();
    } finally {
      setBusy(false);
    }
  };

  const doCollect = async () => {
    const amt = Number(collectAmt);
    if (!amt || amt <= 0) return toast.error("Enter a valid amount");
    setBusy(true);
    try {
      const res = await collectInvoicePayment({ invoiceId: bill.id, amount: amt });
      if (!res.ok) return toast.error(res.error);
      toast.success(`Collected ${fmt(amt)}`);
      onChanged();
    } finally {
      setBusy(false);
    }
  };

  return (
    <Modal size="lg" title={bill.id} onClose={onClose}>
        <p className="-mt-3 mb-3 text-xs text-muted-foreground">{bill.cname} · {bill.date} · {bill.mode}</p>

        <div className="mb-3 max-h-56 overflow-y-auto rounded-lg border border-border">
          <table className="w-full border-collapse text-xs">
            <thead>
              <tr className="border-b border-border bg-secondary/40">
                {["Item", "Qty", "Price", "Line"].map((h) => (
                  <th key={h} className="px-2 py-1.5 text-left font-bold text-muted-foreground">{h}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {bill.items.map((i, idx) => (
                <tr key={idx} className="border-b border-border/50">
                  <td className="px-2 py-1.5 font-semibold">{i.name}</td>
                  <td className="px-2 py-1.5 font-mono">{i.qty} {i.unit}</td>
                  <td className="px-2 py-1.5 font-mono">{fmtI(i.price)}</td>
                  <td className="px-2 py-1.5 font-mono font-bold">{fmtI(i.line)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <div className="mb-3 space-y-1 text-xs">
          <div className="flex justify-between"><span className="text-muted-foreground">Subtotal (excl. VAT)</span><span className="font-mono">{fmtI(bill.totalEx)}</span></div>
          {bill.vatApplied && <div className="flex justify-between"><span className="text-muted-foreground">VAT (21%)</span><span className="font-mono">{fmtI(bill.totalVat)}</span></div>}
          <div className="flex justify-between font-bold"><span>Total</span><span className="font-mono">{fmtI(bill.total)}</span></div>
          <div className="flex justify-between"><span className="text-muted-foreground">Paid</span><span className="font-mono text-emerald-400">{fmtI(bill.paid)}</span></div>
          {bill.bal > 0 && <div className="flex justify-between font-bold"><span className="text-red-400">Balance Due</span><span className="font-mono text-red-400">{fmtI(bill.bal)}</span></div>}
        </div>

        {showCollect && !bill.voided && (
          <div className="mb-3 flex items-center gap-2 rounded-lg border border-border p-2">
            <input type="number" min="0" value={collectAmt} onChange={(e) => setCollectAmt(e.target.value)} className="flex-1 rounded-lg border border-input bg-background px-2 py-1.5 text-xs outline-none focus:border-primary" />
            <Button size="sm" onClick={doCollect} disabled={busy}>
              {busy ? <Loader2 size={12} className="animate-spin" /> : "Collect"}
            </Button>
          </div>
        )}

        <div className="flex flex-wrap justify-end gap-2">
          <Button size="sm" variant="secondary" onClick={() => shareWhatsApp(buildInvoiceWhatsApp(bill, storeName))}>
            <MessageCircle size={12} /> WhatsApp
          </Button>
          {!bill.voided && bill.bal > 0 && (
            <Button size="sm" variant="outline" onClick={() => setShowCollect((v) => !v)}>
              Collect Payment
            </Button>
          )}
          {!bill.voided && (
            <Button size="sm" variant="destructive" onClick={doVoid} disabled={busy}>
              <Ban size={12} /> Void
            </Button>
          )}
        </div>
    </Modal>
  );
}
