"use client";

import { useMemo, useState } from "react";
import { ChevronDown, ChevronUp, Download } from "lucide-react";
import { useStore } from "@/lib/store-context";
import { useDailyCashRange } from "@/lib/hooks";
import { fmtI } from "@/lib/format";
import { PageHeader } from "@/components/app/page-header";
import type { DailyCashAgg } from "@/lib/api";

function fmtDate(d: string) {
  return new Date(d + "T12:00:00").toLocaleDateString("en-GB", { day: "2-digit", month: "2-digit", year: "numeric" });
}
function dayName(d: string) {
  return new Date(d + "T12:00:00").toLocaleDateString("en-US", { weekday: "long" });
}

interface CashRow extends DailyCashAgg {
  day: string;
  closingCash: number;
}

export default function AdminFinancialsPage() {
  const { stores } = useStore();

  const today = new Date().toISOString().split("T")[0];
  const [periodKey, setPeriodKey] = useState<"week" | "month" | "lastMonth" | "year" | "custom">("month");
  const [customFrom, setCustomFrom] = useState(today);
  const [customTo, setCustomTo] = useState(today);
  const [expanded, setExpanded] = useState<Record<number, boolean>>({});

  const { from, to } = useMemo(() => {
    const now = new Date();
    const iso = (d: Date) => d.toISOString().split("T")[0];
    if (periodKey === "week") {
      const day = now.getDay();
      const monday = new Date(now.getFullYear(), now.getMonth(), now.getDate() - day + (day === 0 ? -6 : 1));
      return { from: iso(monday), to: today };
    }
    if (periodKey === "month") return { from: iso(new Date(now.getFullYear(), now.getMonth(), 1)), to: today };
    if (periodKey === "lastMonth")
      return { from: iso(new Date(now.getFullYear(), now.getMonth() - 1, 1)), to: iso(new Date(now.getFullYear(), now.getMonth(), 0)) };
    if (periodKey === "year") return { from: iso(new Date(now.getFullYear(), 0, 1)), to: today };
    return { from: customFrom, to: customTo };
  }, [periodKey, customFrom, customTo, today]);

  const cashQ = useDailyCashRange(from, to, null);
  const rows = cashQ.data ?? [];

  const storeData = useMemo(() => {
    const byStore = new Map<number, DailyCashAgg[]>();
    for (const r of rows) {
      const list = byStore.get(r.storeId);
      if (list) list.push(r);
      else byStore.set(r.storeId, [r]);
    }

    return stores.map((store) => {
      const raw = (byStore.get(store.id) ?? []).slice().sort((a, b) => a.date.localeCompare(b.date));
      const cashRows: CashRow[] = raw.map((r) => ({
        ...r,
        day: dayName(r.date),
        closingCash: r.openingCash + r.sales - r.expenses - r.deposits - r.returns,
      }));
      return {
        store,
        rows: cashRows,
        totalSales: cashRows.reduce((s, r) => s + r.sales, 0),
        totalExp: cashRows.reduce((s, r) => s + r.expenses, 0),
        totalDeps: cashRows.reduce((s, r) => s + r.deposits, 0),
        totalReturns: cashRows.reduce((s, r) => s + r.returns, 0),
      };
    });
  }, [rows, stores]);

  const overallSales = storeData.reduce((s, d) => s + d.totalSales, 0);
  const overallExp = storeData.reduce((s, d) => s + d.totalExp, 0);
  const overallDeps = storeData.reduce((s, d) => s + d.totalDeps, 0);
  const netCash = storeData.reduce((s, d) => s + (d.rows[d.rows.length - 1]?.closingCash ?? 0), 0);

  const downloadExcel = async (sd: (typeof storeData)[number]) => {
    if (sd.rows.length === 0) return;
    const XLSX = await import("xlsx");
    const wb = XLSX.utils.book_new();
    const wsData: (string | number)[][] = [
      [`${sd.store.name} — Daily Cash Summary`],
      [`Period: ${fmtDate(from)} to ${fmtDate(to)}`],
      [],
      ["Date", "Day", "Opening Cash", "Sales", "Expenses", "Deposits", "Returns", "Closing Cash"],
      ...sd.rows.map((r) => [fmtDate(r.date), r.day, r.openingCash, r.sales, r.expenses, r.deposits, r.returns, r.closingCash]),
      ["Totals", "", sd.rows.reduce((s, r) => s + r.openingCash, 0), sd.totalSales, sd.totalExp, sd.totalDeps, sd.totalReturns, sd.rows.reduce((s, r) => s + r.closingCash, 0)],
    ];
    const ws = XLSX.utils.aoa_to_sheet(wsData);
    XLSX.utils.book_append_sheet(wb, ws, "Cash Summary");
    XLSX.writeFile(wb, `${sd.store.name.replace(/[^a-zA-Z0-9]/g, "_")}_Cash_${from}_to_${to}.xlsx`);
  };

  return (
    <div className="flex flex-col">
      <PageHeader title="Admin Financials" subtitle="Cross-store financial overview · Read-only" />

      <div className="p-6">
        <div className="mb-4 flex flex-wrap gap-1.5">
          {([["week", "This Week"], ["month", "This Month"], ["lastMonth", "Last Month"], ["year", "This Year"], ["custom", "Custom"]] as const).map(([k, l]) => (
            <button key={k} onClick={() => setPeriodKey(k)} className={`rounded-lg border px-3 py-1.5 text-[11px] font-bold transition-colors ${periodKey === k ? "border-foreground bg-foreground text-background" : "border-border text-muted-foreground"}`}>
              {l}
            </button>
          ))}
          {periodKey === "custom" && (
            <div className="flex items-center gap-2">
              <input type="date" value={customFrom} onChange={(e) => setCustomFrom(e.target.value)} className="rounded-lg border border-input bg-background px-2 py-1 text-[11px] outline-none" />
              <span className="text-xs text-muted-foreground">to</span>
              <input type="date" value={customTo} onChange={(e) => setCustomTo(e.target.value)} className="rounded-lg border border-input bg-background px-2 py-1 text-[11px] outline-none" />
            </div>
          )}
        </div>

        <div className="mb-4 grid grid-cols-2 gap-3 md:grid-cols-4">
          <Stat label="Total Sales" value={fmtI(overallSales)} color="border-l-amber-500" />
          <Stat label="Total Expenses" value={fmtI(overallExp)} color="border-l-red-500" />
          <Stat label="Total Deposits" value={fmtI(overallDeps)} color="border-l-blue-500" />
          <Stat label="Net Cash in Stores" value={fmtI(netCash)} color="border-l-emerald-500" />
        </div>

        <div className="space-y-3">
          {storeData.map((sd) => (
            <div key={sd.store.id} className="overflow-hidden rounded-xl border border-border bg-card">
              <div className="flex cursor-pointer items-center justify-between px-4 py-3 hover:bg-secondary/40" onClick={() => setExpanded((e) => ({ ...e, [sd.store.id]: !e[sd.store.id] }))}>
                <div className="flex items-center gap-2">
                  {expanded[sd.store.id] ? <ChevronUp size={14} className="text-muted-foreground" /> : <ChevronDown size={14} className="text-muted-foreground" />}
                  <span className="text-sm font-extrabold">{sd.store.name}</span>
                  <span className="text-[10px] font-bold text-muted-foreground">· {sd.rows.length} days</span>
                </div>
                <div className="flex items-center gap-3">
                  <span className="font-mono text-xs font-bold text-primary">{fmtI(sd.totalSales)}</span>
                  <button
                    onClick={(e) => {
                      e.stopPropagation();
                      downloadExcel(sd);
                    }}
                    disabled={sd.rows.length === 0}
                    className="inline-flex items-center gap-1 rounded-lg border border-emerald-500/30 bg-emerald-500/10 px-2 py-1 text-[10px] font-bold text-emerald-400 hover:bg-emerald-500/20 disabled:opacity-40"
                  >
                    <Download size={10} /> Excel
                  </button>
                </div>
              </div>
              {expanded[sd.store.id] &&
                (sd.rows.length === 0 ? (
                  <div className="px-4 py-6 text-center text-xs text-muted-foreground">No data for this period</div>
                ) : (
                  <div className="overflow-x-auto border-t border-border">
                    <table className="w-full border-collapse">
                      <thead>
                        <tr className="border-b border-border bg-secondary/40">
                          {["Date", "Day", "Opening Cash", "Sales", "Expenses", "Deposits", "Returns", "Closing Cash"].map((h) => (
                            <th key={h} className="px-3 py-2 text-left text-[10px] font-bold uppercase tracking-wider text-muted-foreground">{h}</th>
                          ))}
                        </tr>
                      </thead>
                      <tbody>
                        {sd.rows.map((r) => (
                          <tr key={r.date} className="border-b border-border/50">
                            <td className="px-3 py-2 text-xs">{fmtDate(r.date)}</td>
                            <td className="px-3 py-2 text-xs text-muted-foreground">{r.day}</td>
                            <td className="px-3 py-2 font-mono text-xs">{fmtI(r.openingCash)}</td>
                            <td className="px-3 py-2 font-mono text-xs text-emerald-400">{fmtI(r.sales)}</td>
                            <td className="px-3 py-2 font-mono text-xs text-red-400">{fmtI(r.expenses)}</td>
                            <td className="px-3 py-2 font-mono text-xs text-blue-400">{fmtI(r.deposits)}</td>
                            <td className="px-3 py-2 font-mono text-xs text-red-400">{fmtI(r.returns)}</td>
                            <td className="px-3 py-2 font-mono text-xs font-bold">{fmtI(r.closingCash)}</td>
                          </tr>
                        ))}
                        <tr className="bg-secondary/60 font-extrabold">
                          <td className="px-3 py-2 text-xs" colSpan={2}>Totals</td>
                          <td className="px-3 py-2 font-mono text-xs">{fmtI(sd.rows.reduce((s, r) => s + r.openingCash, 0))}</td>
                          <td className="px-3 py-2 font-mono text-xs text-emerald-400">{fmtI(sd.totalSales)}</td>
                          <td className="px-3 py-2 font-mono text-xs text-red-400">{fmtI(sd.totalExp)}</td>
                          <td className="px-3 py-2 font-mono text-xs text-blue-400">{fmtI(sd.totalDeps)}</td>
                          <td className="px-3 py-2 font-mono text-xs text-red-400">{fmtI(sd.totalReturns)}</td>
                          <td className="px-3 py-2 font-mono text-xs">{fmtI(sd.rows.reduce((s, r) => s + r.closingCash, 0))}</td>
                        </tr>
                      </tbody>
                    </table>
                  </div>
                ))}
            </div>
          ))}
        </div>
      </div>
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
