"use client";

import { useMemo, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { useStore } from "@/lib/store-context";
import { useExpenses, useBankDeposits, useAuditLog, useDashboardSummary, usePaymentModes, useDb } from "@/lib/hooks";
import { dailyCashApi } from "@/lib/api";
import { periodRange, type Period } from "@/lib/selectors";
import { fmtI } from "@/lib/format";
import { EXPENSE_CATS } from "@/lib/constants";
import { PageHeader } from "@/components/app/page-header";
import { CashTab, DepositsTab, ExportTab } from "@/components/financials/tabs";

type Tab = "overview" | "cash" | "deposits" | "export" | "profit";

const PERIODS: { k: Period; label: string }[] = [
  { k: "today", label: "Today" },
  { k: "week", label: "7 Days" },
  { k: "month", label: "30 Days" },
];

export default function FinancialsPage() {
  const { stores, sid: activeSid, isAdmin, canSwitchStores } = useStore();
  const db = useDb();
  const qc = useQueryClient();

  const [tab, setTab] = useState<Tab>("overview");
  const [period, setPeriod] = useState<Period>("month");

  const scopeId = canSwitchStores ? null : activeSid;
  const { from, to } = useMemo(() => periodRange(period), [period]);

  const summaryQ = useDashboardSummary(from, to, scopeId);
  const modesQ = usePaymentModes(from, to, scopeId);
  const expensesQ = useExpenses();
  const depositsQ = useBankDeposits();
  const auditQ = useAuditLog();

  const s = summaryQ.data;
  const netRev = s?.revenue ?? 0;
  const netProfit = s?.grossProfit ?? 0;
  const cogs = s?.cogs ?? 0;
  const netOwed = s?.outstanding ?? 0;
  const totalExpenses = s?.totalExpenses ?? 0;
  const netProfitAfterExp = netProfit - totalExpenses;

  const modeTotals = useMemo(() => {
    const m = new Map((modesQ.data ?? []).map((x) => [x.mode, x.value]));
    return ["Cash", "Mobile Money", "Bank Transfer", "Credit"]
      .map((mode) => ({ mode, total: m.get(mode) ?? 0 }))
      .filter((x) => x.total > 0);
  }, [modesQ.data]);

  // Expense-by-category, scoped to the same period + store window as the summary.
  const expenseByCat = useMemo(() => {
    const rows = Object.entries(expensesQ.data ?? {})
      .filter(([sid]) => scopeId === null || Number(sid) === scopeId)
      .flatMap(([, list]) => list)
      .filter((e) => e.date >= from && e.date <= to);
    const map = new Map<string, number>();
    for (const e of rows) map.set(e.cat, (map.get(e.cat) ?? 0) + Number(e.amount || 0));
    return map;
  }, [expensesQ.data, scopeId, from, to]);

  const deposits = depositsQ.data ?? [];

  const tabs: { k: Tab; label: string }[] = [
    { k: "overview", label: "Overview" },
    { k: "cash", label: "Cash" },
    { k: "deposits", label: "Deposits" },
    { k: "export", label: "Export" },
    ...(isAdmin ? ([{ k: "profit", label: "Profitability" }] as { k: Tab; label: string }[]) : []),
  ];

  return (
    <div className="flex flex-col">
      <PageHeader
        title="Financials"
        subtitle="Revenue, profit, expenses, cash & deposits"
        actions={
          <div className="flex gap-1 rounded-lg border border-border p-0.5">
            {PERIODS.map((p) => (
              <button key={p.k} onClick={() => setPeriod(p.k)} className={`rounded-md px-2.5 py-1 text-xs font-semibold transition-colors ${period === p.k ? "bg-primary text-primary-foreground" : "text-muted-foreground hover:text-foreground"}`}>
                {p.label}
              </button>
            ))}
          </div>
        }
      />

      <div className="p-6">
        <div className="mb-3 flex gap-1 rounded-lg bg-secondary/50 p-1">
          {tabs.map((tb) => (
            <button key={tb.k} onClick={() => setTab(tb.k)} className={`flex-1 rounded-lg py-1.5 text-[11px] font-bold transition-colors ${tab === tb.k ? "bg-card text-foreground shadow-sm" : "text-muted-foreground"}`}>
              {tb.label}
            </button>
          ))}
        </div>

        {tab === "overview" && (
          <>
            <div className="mb-3 grid grid-cols-2 gap-3 md:grid-cols-4">
              <FinStat label="Revenue" value={fmtI(netRev)} color="border-l-amber-500" />
              <FinStat label="Gross Profit" value={fmtI(netProfit)} color="border-l-blue-500" />
              <FinStat label="Total Expenses" value={fmtI(totalExpenses)} color="border-l-emerald-500" />
              <FinStat label="Outstanding" value={fmtI(netOwed)} color="border-l-red-500" />
            </div>
            <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
              <div className="rounded-xl border border-border bg-card">
                <div className="border-b border-border px-4 py-3 text-[13px] font-bold">Payment Channels</div>
                <div className="px-4 py-3">
                  {modeTotals.length === 0 && <div className="py-4 text-center text-xs text-muted-foreground">No sales in period</div>}
                  {modeTotals.map(({ mode, total }) => (
                    <div key={mode} className="flex justify-between border-b border-border/50 py-1.5 last:border-0">
                      <span className="text-xs font-semibold">{mode}</span>
                      <span className="font-mono text-xs font-bold">{fmtI(total)}</span>
                    </div>
                  ))}
                </div>
              </div>
              <div className="rounded-xl border border-border bg-card">
                <div className="border-b border-border px-4 py-3 text-[13px] font-bold">Expense Summary</div>
                <div className="px-4 py-3">
                  {EXPENSE_CATS.map((cat) => {
                    const total = expenseByCat.get(cat) ?? 0;
                    return total > 0 ? (
                      <div key={cat} className="flex justify-between border-b border-border/50 py-1.5 last:border-0">
                        <span className="text-xs font-semibold">{cat}</span>
                        <span className="font-mono text-xs font-bold text-red-400">{fmtI(total)}</span>
                      </div>
                    ) : null;
                  })}
                  <div className="mt-1 flex justify-between border-t-2 border-primary pt-2 text-[13px] font-extrabold">
                    <span>Total Expenses</span>
                    <span className="font-mono text-red-400">{fmtI(totalExpenses)}</span>
                  </div>
                </div>
              </div>
            </div>
          </>
        )}

        {tab === "cash" && (
          <CashTab
            activeSid={activeSid}
            storeName={stores.find((st) => st.id === activeSid)?.name ?? ""}
            isAdmin={isAdmin}
            onSetOpening={async (date, amt) => {
              await dailyCashApi.setOpeningCash(db, activeSid, date, amt);
              qc.invalidateQueries({ queryKey: ["agg", "dailyCash"] });
            }}
          />
        )}

        {tab === "deposits" && (
          <DepositsTab
            activeSid={activeSid}
            isAdmin={isAdmin}
            deposits={deposits.filter((d) => d.storeId === activeSid)}
            audit={auditQ.data ?? []}
            onRecorded={() => qc.invalidateQueries({ queryKey: ["bankDeposits"] })}
            onDeleted={() => {
              qc.invalidateQueries({ queryKey: ["bankDeposits"] });
              qc.invalidateQueries({ queryKey: ["auditLog"] });
            }}
          />
        )}

        {tab === "export" && (
          <ExportTab activeSid={activeSid} storeName={stores.find((st) => st.id === activeSid)?.name ?? "Store"} />
        )}

        {tab === "profit" && (
          <div className="rounded-xl border border-border bg-card p-5">
            <h3 className="mb-4 text-sm font-bold">Profit &amp; Loss</h3>
            <div className="space-y-2">
              {[
                ["Revenue", fmtI(netRev), false],
                ["Cost of Goods Sold", fmtI(cogs), true],
                ["Gross Profit", fmtI(netProfit), false],
                ["Total Expenses", fmtI(totalExpenses), true],
              ].map(([l, v, neg]) => (
                <div key={l as string} className="flex justify-between border-b border-border/50 py-2">
                  <span className="text-xs text-muted-foreground">{l as string}</span>
                  <span className={`font-mono text-xs font-bold ${neg ? "text-red-400" : ""}`}>{neg ? "-" : ""}{v as string}</span>
                </div>
              ))}
              <div className={`flex justify-between border-t-2 py-3 text-sm font-extrabold ${netProfitAfterExp >= 0 ? "border-emerald-500" : "border-red-500"}`}>
                <span>Net Profit</span>
                <span className={`font-mono ${netProfitAfterExp >= 0 ? "text-emerald-400" : "text-red-400"}`}>{fmtI(netProfitAfterExp)}</span>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

function FinStat({ label, value, sub, color }: { label: string; value: string; sub?: string; color: string }) {
  return (
    <div className={`rounded-xl border border-border border-l-4 bg-card p-4 ${color}`}>
      <div className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground">{label}</div>
      <div className="mt-1 font-mono text-xl font-extrabold tracking-tight">{value}</div>
      {sub && <div className="mt-0.5 text-[11px] text-muted-foreground">{sub}</div>}
    </div>
  );
}
