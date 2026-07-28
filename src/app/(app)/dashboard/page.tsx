"use client";

import { useMemo, useState } from "react";
import dynamic from "next/dynamic";
import { TrendingUp, TrendingDown, Package, Users, AlertTriangle, ChevronRight } from "lucide-react";
import { useStore } from "@/lib/store-context";
import {
  useProducts,
  useInventory,
  useThresholds,
  useCustomers,
  useDashboardSummary,
  useRevenueSeries,
  useTopProducts,
  usePaymentModes,
  useStoreRanking,
} from "@/lib/hooks";
import { computeAlerts, periodRange, type Period } from "@/lib/selectors";
import { fmtI } from "@/lib/format";
import { PageHeader } from "@/components/app/page-header";

const RevenueBar = dynamic(() => import("@/components/dashboard/charts").then((m) => m.RevenueBar), {
  ssr: false,
  loading: () => <div className="h-[140px]" />,
});
const PaymentPie = dynamic(() => import("@/components/dashboard/charts").then((m) => m.PaymentPie), {
  ssr: false,
  loading: () => <div className="h-[120px] w-[120px]" />,
});

const PERIODS: { k: Period; label: string }[] = [
  { k: "today", label: "Today" },
  { k: "week", label: "7 Days" },
  { k: "month", label: "30 Days" },
];

const PAY_CFG = [
  { name: "Cash", mode: "Cash", fill: "#22c55e" },
  { name: "MoMo", mode: "Mobile Money", fill: "#f59e0b" },
  { name: "Bank", mode: "Bank Transfer", fill: "#3b82f6" },
  { name: "Credit", mode: "Credit", fill: "#ef4444" },
];

export default function DashboardPage() {
  const { stores, sid, canSwitchStores, activeStore } = useStore();
  const [period, setPeriod] = useState<Period>("today");

  // Owners aggregate across every accessible branch; everyone else, their branch.
  const scopeId = canSwitchStores ? null : sid;
  const { from, to } = useMemo(() => periodRange(period), [period]);

  const products = useProducts();
  const inventory = useInventory();
  const thresholds = useThresholds();
  const customers = useCustomers();

  const summaryQ = useDashboardSummary(from, to, scopeId);
  const seriesQ = useRevenueSeries(7, scopeId);
  const topsQ = useTopProducts(from, to, 7, scopeId);
  const modesQ = usePaymentModes(from, to, scopeId);
  const rankingQ = useStoreRanking(from, to, canSwitchStores);

  const summary = summaryQ.data;
  const netRev = summary?.revenue ?? 0;
  const netProfit = summary?.grossProfit ?? 0;
  const netOwed = summary?.outstanding ?? 0;
  const invoiceCount = summary?.invoiceCount ?? 0;
  const creditCount = summary?.creditCount ?? 0;
  const totalExpenses = summary?.totalExpenses ?? 0;
  const avgTicket = invoiceCount ? netRev / invoiceCount : 0;
  const profitMargin = netRev > 0 ? ((netProfit / netRev) * 100).toFixed(1) : "0";
  const netIncome = netProfit - totalExpenses;

  const totalCustomers = useMemo(
    () => Object.values(customers.data ?? {}).flat().length,
    [customers.data],
  );

  const series7 = useMemo(() => {
    return (seriesQ.data ?? []).map((d) => ({
      lbl: new Date(d.day + "T12:00:00").toLocaleDateString("en-GH", { weekday: "short" }),
      total: d.total,
      today: d.day === to,
    }));
  }, [seriesQ.data, to]);

  const tops = useMemo(() => (topsQ.data ?? []).filter((p) => p.rev > 0), [topsQ.data]);

  const ranking = useMemo(() => {
    const agg = rankingQ.data ?? {};
    return stores
      .map((store) => ({ store, ...(agg[store.id] ?? { total: 0, count: 0 }) }))
      .sort((a, b) => b.total - a.total);
  }, [rankingQ.data, stores]);

  const payModes = useMemo(() => {
    const byMode = new Map((modesQ.data ?? []).map((m) => [m.mode, m.value]));
    return PAY_CFG.map((c) => ({ ...c, value: byMode.get(c.mode) ?? 0 })).filter((m) => m.value > 0);
  }, [modesQ.data]);

  const alerts = useMemo(
    () =>
      computeAlerts(
        products.data ?? [],
        inventory.data ?? {},
        thresholds.data ?? {},
        stores,
        canSwitchStores ? undefined : sid,
      ),
    [products.data, inventory.data, thresholds.data, stores, canSwitchStores, sid],
  );

  const loading = summaryQ.isLoading || products.isLoading;

  const stats = [
    { label: "Revenue", value: fmtI(netRev), sub: PERIODS.find((p) => p.k === period)!.label, color: "border-l-amber-500", icon: TrendingUp },
    { label: "Gross Profit", value: fmtI(netProfit), sub: `${profitMargin}% margin`, color: "border-l-emerald-500", icon: TrendingUp },
    { label: "Invoices", value: String(invoiceCount), sub: `avg ${fmtI(avgTicket)}`, color: "border-l-blue-500", icon: Package },
    { label: "Outstanding", value: fmtI(netOwed), sub: `${creditCount} credit bills`, color: "border-l-red-500", icon: TrendingDown },
    ...(canSwitchStores
      ? [{ label: "Net Income", value: fmtI(netIncome), sub: `${totalCustomers} customers`, color: "border-l-violet-500", icon: Users }]
      : []),
  ];

  return (
    <div className="flex flex-col">
      <PageHeader
        title="Dashboard"
        subtitle={canSwitchStores ? `All ${stores.length} branches` : `${activeStore?.name ?? ""} Branch`}
        actions={
          <div className="flex gap-1 rounded-lg border border-border p-0.5">
            {PERIODS.map((p) => (
              <button
                key={p.k}
                onClick={() => setPeriod(p.k)}
                className={`rounded-md px-2.5 py-1 text-xs font-semibold transition-colors ${
                  period === p.k
                    ? "bg-primary text-primary-foreground"
                    : "text-muted-foreground hover:text-foreground"
                }`}
              >
                {p.label}
              </button>
            ))}
          </div>
        }
      />

      <div className="p-6">
        {loading ? (
          <div className="py-20 text-center text-sm text-muted-foreground">Loading dashboard…</div>
        ) : (
          <>
            {/* Stat cards */}
            <div className="mb-4 grid grid-cols-2 gap-3 md:grid-cols-4 xl:grid-cols-5">
              {stats.map((s) => (
                <div key={s.label} className={`rounded-xl border border-border border-l-4 bg-card p-4 ${s.color}`}>
                  <div className="flex items-center justify-between">
                    <div className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground">{s.label}</div>
                    <s.icon size={14} className="text-muted-foreground/60" />
                  </div>
                  <div className="mt-1 font-mono text-xl font-extrabold tracking-tight">{s.value}</div>
                  <div className="mt-0.5 text-[11px] text-muted-foreground">{s.sub}</div>
                </div>
              ))}
            </div>

            {/* Charts row */}
            <div className={`mb-4 grid gap-3 ${canSwitchStores ? "lg:grid-cols-3" : "lg:grid-cols-2"}`}>
              <div className="rounded-xl border border-border bg-card">
                <div className="border-b border-border px-4 py-3 text-[13px] font-bold">7-Day Revenue Trend</div>
                <div className="p-4">
                  <RevenueBar data={series7} />
                </div>
              </div>

              <div className="rounded-xl border border-border bg-card">
                <div className="border-b border-border px-4 py-3 text-[13px] font-bold">Top Products</div>
                <div className="px-4 py-2.5">
                  {tops.length === 0 && <div className="py-6 text-center text-xs text-muted-foreground">No sales in period</div>}
                  {tops.slice(0, 7).map((p, i) => (
                    <div key={i} className="flex items-center gap-2 border-b border-border/50 py-1.5 last:border-0">
                      <span className="min-w-[16px] font-mono text-[10px] text-muted-foreground">#{i + 1}</span>
                      <span className="flex-1 truncate text-[11px] font-semibold">{p.name}</span>
                      <span className="text-[9px] text-muted-foreground">{p.qty} units</span>
                      <span className="font-mono text-[11px] font-bold">{fmtI(p.rev)}</span>
                    </div>
                  ))}
                </div>
              </div>

              {canSwitchStores && (
                <div className="rounded-xl border border-border bg-card">
                  <div className="border-b border-border px-4 py-3 text-[13px] font-bold">Payment Modes</div>
                  <div className="flex items-center gap-4 p-4">
                    {payModes.length === 0 ? (
                      <div className="w-full py-6 text-center text-xs text-muted-foreground">No sales in period</div>
                    ) : (
                      <>
                        <PaymentPie data={payModes} />
                        <div className="flex-1">
                          {payModes.map((m) => (
                            <div key={m.name} className="flex items-center gap-2 py-1">
                              <div className="size-2.5 rounded-full" style={{ backgroundColor: m.fill }} />
                              <span className="flex-1 text-[11px] text-muted-foreground">{m.name}</span>
                              <span className="font-mono text-[10px] font-bold">{fmtI(m.value)}</span>
                            </div>
                          ))}
                        </div>
                      </>
                    )}
                  </div>
                </div>
              )}
            </div>

            {/* Branch performance (owner) */}
            {canSwitchStores && (
              <div className="mb-4 rounded-xl border border-border bg-card">
                <div className="flex items-center justify-between border-b border-border px-4 py-3">
                  <span className="text-[13px] font-bold">Branch Performance</span>
                  <span className="text-[11px] text-muted-foreground">
                    {ranking.filter((r) => r.count > 0).length}/{stores.length} active
                  </span>
                </div>
                {ranking.map((r, i) => (
                  <div key={r.store.id} className="flex items-center gap-2.5 border-b border-border/50 px-4 py-2 text-[11px] last:border-0">
                    <div className="min-w-[24px] font-mono text-[10px] text-muted-foreground">#{i + 1}</div>
                    <div className="flex-1 font-semibold">{r.store.name}</div>
                    <div className="min-w-[60px] text-[10px] text-muted-foreground">{r.store.city}</div>
                    <div className="h-1 max-w-[100px] flex-1 rounded-full bg-secondary">
                      <div className="h-full rounded-full bg-primary" style={{ width: `${(r.total / (ranking[0]?.total || 1)) * 100}%` }} />
                    </div>
                    <div className="font-mono text-[11px] font-extrabold">{fmtI(r.total)}</div>
                    <div className="min-w-[42px] text-right text-[10px] text-muted-foreground">{r.count} inv.</div>
                    <ChevronRight size={11} className="text-muted-foreground" />
                  </div>
                ))}
              </div>
            )}

            {/* Low stock */}
            {alerts.length > 0 && (
              <div className="rounded-xl border border-border bg-card">
                <div className="border-b border-border px-4 py-3 text-[13px] font-bold">⚠️ Low Stock ({alerts.length})</div>
                {alerts.slice(0, 5).map((a, i) => (
                  <div key={i} className="flex items-center gap-2.5 border-b border-border/50 px-4 py-2.5 last:border-0">
                    <div className={`flex size-8 shrink-0 items-center justify-center rounded-lg ${a.crit ? "bg-red-500/15" : "bg-amber-500/15"}`}>
                      <AlertTriangle size={13} className={a.crit ? "text-red-500" : "text-amber-500"} />
                    </div>
                    <div className="flex-1">
                      <div className="text-xs font-bold">{a.prod.name}</div>
                      <div className="mt-0.5 text-[11px] text-muted-foreground">{a.store.name}</div>
                    </div>
                    <div className={`min-w-[58px] text-right font-mono text-[13px] font-extrabold ${a.crit ? "text-red-500" : "text-amber-500"}`}>
                      {a.qty} {a.prod.unit}s
                    </div>
                  </div>
                ))}
              </div>
            )}
          </>
        )}
      </div>
    </div>
  );
}
