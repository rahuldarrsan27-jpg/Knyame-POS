"use client";

import { useMemo, useState } from "react";
import { AlertTriangle, ChevronDown, ChevronRight } from "lucide-react";
import { useStore } from "@/lib/store-context";
import { useProducts, useInventory, useThresholds } from "@/lib/hooks";
import { computeAlerts, type StockAlert } from "@/lib/selectors";
import { PageHeader } from "@/components/app/page-header";

export default function AlertsPage() {
  const { stores } = useStore();
  const products = useProducts();
  const inventory = useInventory();
  const thresholds = useThresholds();

  const alerts = useMemo(
    () => computeAlerts(products.data ?? [], inventory.data ?? {}, thresholds.data ?? {}, stores),
    [products.data, inventory.data, thresholds.data, stores],
  );

  const [cityF, setCityF] = useState("All");
  const [expandedCrit, setExpandedCrit] = useState<Set<number>>(new Set());
  const [expandedLow, setExpandedLow] = useState<Set<number>>(new Set());

  const cities = ["All", ...new Set(stores.map((s) => s.city))];
  const filtered = cityF === "All" ? alerts : alerts.filter((a) => a.store.city === cityF);
  const crit = filtered.filter((a) => a.crit);
  const low = filtered.filter((a) => !a.crit);

  const groupByStore = (items: StockAlert[]) => {
    const map: Record<number, { store: StockAlert["store"]; items: StockAlert[] }> = {};
    items.forEach((a) => {
      (map[a.store.id] ??= { store: a.store, items: [] }).items.push(a);
    });
    return Object.values(map).sort((a, b) => b.items.length - a.items.length);
  };

  const toggle = (set: Set<number>, setFn: (s: Set<number>) => void, id: number) => {
    const next = new Set(set);
    if (next.has(id)) next.delete(id);
    else next.add(id);
    setFn(next);
  };

  const branchesAffected = new Set(alerts.map((a) => a.store.id)).size;

  const sections = [
    { title: "🔴 Critical", groups: groupByStore(crit), total: crit.length, bg: "bg-red-500/15", col: "text-red-400", expanded: expandedCrit, setExpanded: setExpandedCrit },
    { title: "🟡 Low Stock", groups: groupByStore(low), total: low.length, bg: "bg-amber-500/15", col: "text-amber-400", expanded: expandedLow, setExpanded: setExpandedLow },
  ];

  return (
    <div className="flex flex-col">
      <PageHeader title="Stock Alerts" subtitle={`${alerts.length} items across all branches need attention`} />

      <div className="p-6">
        <div className="mb-3 grid grid-cols-2 gap-3 md:grid-cols-4">
          <Stat label="Critical" value={crit.length} color="border-l-red-500" />
          <Stat label="Low Stock" value={low.length} color="border-l-amber-500" />
          <Stat label="Branches Affected" value={branchesAffected} color="border-l-blue-500" />
          <Stat label="Branches Clear" value={stores.length - branchesAffected} color="border-l-emerald-500" />
        </div>

        <div className="mb-3 flex flex-wrap items-center gap-2">
          <span className="text-[11px] font-bold text-muted-foreground">Filter by city:</span>
          {cities.map((c) => (
            <button key={c} onClick={() => setCityF(c)} className={`rounded-lg border px-3 py-1.5 text-[11px] font-bold transition-colors ${cityF === c ? "border-foreground bg-foreground text-background" : "border-border text-muted-foreground"}`}>
              {c}
            </button>
          ))}
        </div>

        <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
          {sections.map(({ title, groups, total, bg, col, expanded, setExpanded }) => (
            <div key={title} className="rounded-xl border border-border bg-card">
              <div className="border-b border-border px-4 py-3 text-[13px] font-bold">{title} ({total})</div>
              <div className="max-h-[520px] overflow-y-auto">
                {groups.length === 0 ? (
                  <div className="p-6 text-center text-xs text-muted-foreground">None ✓</div>
                ) : (
                  groups.map((g) => (
                    <div key={g.store.id} className="border-b border-border/50 last:border-0">
                      <button onClick={() => toggle(expanded, setExpanded, g.store.id)} className="flex w-full items-center gap-2.5 px-4 py-3 text-left hover:bg-secondary/40">
                        {expanded.has(g.store.id) ? <ChevronDown size={14} className="text-muted-foreground" /> : <ChevronRight size={14} className="text-muted-foreground" />}
                        <div className="flex-1">
                          <div className="text-xs font-bold">{g.store.name}</div>
                          <div className="text-[10px] text-muted-foreground">{g.store.city}</div>
                        </div>
                        <span className={`font-mono text-[12px] font-extrabold ${col}`}>{g.items.length} product{g.items.length !== 1 ? "s" : ""}</span>
                      </button>
                      {expanded.has(g.store.id) && (
                        <div className="bg-secondary/30">
                          {g.items.map((a, i) => (
                            <div key={i} className="flex items-center gap-2.5 border-t border-border/50 px-4 py-2 pl-10">
                              <div className={`flex size-7 shrink-0 items-center justify-center rounded-md ${bg}`}>
                                <AlertTriangle size={12} className={col} />
                              </div>
                              <div className="flex-1 text-[11px] font-bold">{a.prod.name}</div>
                              <div className="text-right">
                                <div className={`font-mono text-[12px] font-extrabold ${col}`}>{a.qty}</div>
                                <div className="text-[9px] text-muted-foreground">alert at: {a.threshold} {a.prod.unit}s</div>
                              </div>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  ))
                )}
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

function Stat({ label, value, color }: { label: string; value: number; color: string }) {
  return (
    <div className={`rounded-xl border border-border border-l-4 bg-card p-4 ${color}`}>
      <div className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground">{label}</div>
      <div className="mt-1 font-mono text-xl font-extrabold">{value}</div>
    </div>
  );
}
