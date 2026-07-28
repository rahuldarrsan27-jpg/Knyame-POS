"use client";

import { useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { Search, Plus, FileSpreadsheet, History, AlertTriangle, Truck, X, Loader2 } from "lucide-react";
import { useStore } from "@/lib/store-context";
import {
  useProducts,
  useInventory,
  useThresholds,
  useStockReceipts,
  useAuditLog,
  useGhostStock,
} from "@/lib/hooks";
import { adjustStock, receiveStock, setThreshold as setThresholdAction } from "@/app/actions/inventory";
import { isIronRod, formatRodQty, getPPT, inputToPieces } from "@/lib/iron-rod";
import { dedupeDeliveries } from "@/lib/selectors";
import { fmtI, toDay, toCSV, downloadCSV } from "@/lib/format";
import { PageHeader } from "@/components/app/page-header";
import { Modal } from "@/components/app/modal";
import { Button } from "@/components/ui/button";
import type { Product } from "@/lib/types";

type Tab = "stock" | "receipts" | "deliveries" | "history";

/** Stock value for a product: rods value by tonne (pieces / PPT × price), else qty × price. */
function stockValue(p: Product, qty: number): number {
  if (isIronRod(p.cat, p.name)) {
    const ppt = getPPT(p.name);
    return ppt ? (qty / ppt) * p.price : qty * p.price;
  }
  return qty * p.price;
}

const catBadge = (cat: string) =>
  cat === "Cement"
    ? "bg-red-500/15 text-red-400"
    : cat === "TMT"
      ? "bg-blue-500/15 text-blue-400"
      : "bg-emerald-500/15 text-emerald-400";

export default function InventoryPage() {
  const { stores, sid: activeSid, isAdmin, canSwitchStores } = useStore();
  const qc = useQueryClient();

  const products = useProducts();
  const inventory = useInventory();
  const thresholds = useThresholds();
  const receiptsQ = useStockReceipts();
  const auditQ = useAuditLog();
  const ghostQ = useGhostStock();

  const inv = inventory.data ?? {};
  const list = products.data ?? [];
  const lowLevels = thresholds.data ?? {};

  const [tab, setTab] = useState<Tab>("stock");
  const [q, setQ] = useState("");
  const [cat, setCat] = useState("All");
  const [viewSid, setViewSid] = useState(activeSid);
  const sid = canSwitchStores ? viewSid : activeSid;

  const [adjProd, setAdjProd] = useState<Product | null>(null);
  const [showRecv, setShowRecv] = useState(false);

  const cats = ["All", ...new Set(list.map((p) => p.cat))];
  const receipts = receiptsQ.data?.[sid] ?? [];
  const viewStore = stores.find((s) => s.id === sid);

  const qtyOf = (pid: string) => inv[sid]?.[pid] ?? 0;
  const threshOf = (p: Product) => lowLevels[sid]?.[p.id] ?? p.low_stock;

  const totalValue = list.reduce((s, p) => s + stockValue(p, qtyOf(p.id)), 0);
  const lowCount = list.filter((p) => qtyOf(p.id) <= threshOf(p)).length;
  const outCount = list.filter((p) => qtyOf(p.id) === 0).length;

  const setThreshold = async (pid: string, val: string) => {
    const n = Math.max(0, Number(val) || 0);
    const res = await setThresholdAction({ storeId: sid, productId: pid, threshold: n });
    if (!res.ok) return toast.error(res.error);
    qc.setQueryData(["thresholds"], (prev: Record<number, Record<string, number>> = {}) => ({
      ...prev,
      [sid]: { ...(prev[sid] ?? {}), [pid]: n },
    }));
  };

  const exportStock = () => {
    const rows = list.map((p) => {
      const qty = qtyOf(p.id);
      return [p.id, p.name, p.cat, isIronRod(p.cat, p.name) ? formatRodQty(qty, p.name) : qty, p.unit, p.price, stockValue(p, qty).toFixed(2)];
    });
    downloadCSV(`stock_${viewStore?.name ?? sid}.csv`, toCSV(rows, ["Code", "Product", "Category", "Stock", "Unit", "Unit Price", "Stock Value"]));
  };

  const shown = list.filter((p) => (cat === "All" || p.cat === cat) && p.name.toLowerCase().includes(q.toLowerCase()));
  const adjEntries = (auditQ.data ?? []).filter((e) => e.action === "STOCK_ADJ" && (isAdmin || e.storeId === sid || e.storeId === null));
  const ghost = ghostQ.data ?? [];
  // Unique truck deliveries deduped across the stores this user can see.
  const deliveries = dedupeDeliveries(receiptsQ.data ?? {}, stores);

  const tabs: { k: Tab; label: string }[] = [
    { k: "stock", label: "Stock" },
    { k: "receipts", label: "Receipts" },
    ...(isAdmin ? [{ k: "deliveries" as Tab, label: `Deliveries (${deliveries.length})` }, { k: "history" as Tab, label: "History" }] : []),
  ];

  return (
    <div className="flex flex-col">
      <PageHeader
        title="Inventory"
        subtitle={`${viewStore?.name ?? ""} · stock, thresholds & receipts`}
        actions={
          <>
            {canSwitchStores && (
              <select value={sid} onChange={(e) => setViewSid(Number(e.target.value))} className="rounded-lg border border-input bg-background px-3 py-1.5 text-[11px] outline-none">
                {stores.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name}
                  </option>
                ))}
              </select>
            )}
            <Button size="sm" onClick={() => setShowRecv(true)}>
              <Plus size={14} /> Receive Stock
            </Button>
            <Button size="sm" variant="outline" onClick={exportStock}>
              <FileSpreadsheet size={14} /> Export
            </Button>
          </>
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

        {tab === "stock" && (
          <>
            <div className="mb-3 grid grid-cols-2 gap-3 md:grid-cols-4">
              <Stat label="Total Value" value={fmtI(totalValue)} color="border-l-amber-500" />
              <Stat label="Products" value={String(list.length)} color="border-l-blue-500" />
              <Stat label="Low Stock" value={String(lowCount)} color="border-l-red-500" />
              <Stat label="Out of Stock" value={String(outCount)} color="border-l-emerald-500" />
            </div>

            <div className="mb-3 flex flex-wrap items-center gap-2">
              <div className="flex flex-1 items-center gap-2 rounded-lg border border-border px-2.5 py-1.5">
                <Search size={14} className="text-muted-foreground" />
                <input placeholder="Search products…" value={q} onChange={(e) => setQ(e.target.value)} className="flex-1 border-none bg-transparent text-xs outline-none" />
              </div>
              {cats.map((c) => (
                <button key={c} onClick={() => setCat(c)} className={`rounded-lg border px-3 py-1.5 text-[11px] font-bold transition-colors ${cat === c ? "border-foreground bg-foreground text-background" : "border-border text-muted-foreground"}`}>
                  {c}
                </button>
              ))}
            </div>

            <div className="overflow-x-auto rounded-xl border border-border bg-card">
              <table className="w-full border-collapse">
                <thead>
                  <tr className="border-b border-border bg-secondary/40">
                    {["Product", "Cat", "Stock", "Alert ≤", "Status", "Unit Price", "Stock Value", ""].map((h) => (
                      <th key={h} className="px-3 py-2 text-left text-[10px] font-bold uppercase tracking-wider text-muted-foreground">{h}</th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {shown.map((p) => {
                    const qty = qtyOf(p.id);
                    const threshold = threshOf(p);
                    const status = qty === 0 ? "Out" : qty <= threshold * 0.4 ? "Critical" : qty <= threshold ? "Low" : "OK";
                    const statusCls =
                      status === "OK" ? "bg-emerald-500/15 text-emerald-400" : status === "Low" ? "bg-amber-500/15 text-amber-400" : "bg-red-500/15 text-red-400";
                    return (
                      <tr key={p.id} className="border-b border-border/50 hover:bg-secondary/30">
                        <td className="px-3 py-2.5 text-xs font-bold">{p.name}</td>
                        <td className="px-3 py-2.5">
                          <span className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${catBadge(p.cat)}`}>{p.cat}</span>
                        </td>
                        <td className={`px-3 py-2.5 font-mono text-xs font-extrabold ${qty <= threshold ? "text-red-500" : ""}`}>{isIronRod(p.cat, p.name) ? formatRodQty(qty, p.name) : `${qty} ${p.unit}`}</td>
                        <td className="px-3 py-2.5">
                          <input type="number" min="0" defaultValue={threshold} onBlur={(e) => setThreshold(p.id, e.target.value)} className="w-[64px] rounded-lg border border-input bg-background px-2 py-1 text-xs outline-none focus:border-primary" />
                        </td>
                        <td className="px-3 py-2.5">
                          <span className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${statusCls}`}>{status}</span>
                        </td>
                        <td className="px-3 py-2.5 font-mono text-xs">{fmtI(p.price)}</td>
                        <td className="px-3 py-2.5 font-mono text-xs font-bold">{fmtI(stockValue(p, qty))}</td>
                        <td className="px-3 py-2.5">
                          <button onClick={() => setAdjProd(p)} className="rounded-lg border border-emerald-500/30 bg-emerald-500/10 px-2 py-1 text-[10px] font-bold text-emerald-400 hover:bg-emerald-500/20">
                            Adjust
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </>
        )}

        {tab === "receipts" && (
          <div className="overflow-x-auto rounded-xl border border-border bg-card">
            <div className="border-b border-border px-4 py-3 text-[13px] font-bold">Stock Receipts — {viewStore?.name}</div>
            {receipts.length === 0 ? (
              <div className="p-8 text-center text-xs text-muted-foreground">No stock receipts recorded yet.</div>
            ) : (
              <table className="w-full border-collapse">
                <thead>
                  <tr className="border-b border-border bg-secondary/40">
                    {["Date", "Waybill #", "Truck #", "Products", "Total Units", "Recorded By"].map((h) => (
                      <th key={h} className="px-3 py-2 text-left text-[10px] font-bold uppercase tracking-wider text-muted-foreground">{h}</th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {receipts.map((r) => (
                    <tr key={r.id} className="border-b border-border/50">
                      <td className="px-3 py-2.5 text-xs text-muted-foreground">{r.date}</td>
                      <td className="px-3 py-2.5 font-mono text-xs font-bold">{r.waybill || "—"}</td>
                      <td className="px-3 py-2.5 font-mono text-xs">{r.truck || "—"}</td>
                      <td className="px-3 py-2.5 text-[11px]">{r.items.map((i) => `${i.qty}× ${i.name}`).join(", ")}</td>
                      <td className="px-3 py-2.5 font-mono text-xs font-bold">{r.items.reduce((x, i) => x + i.qty, 0)}</td>
                      <td className="px-3 py-2.5 text-xs text-muted-foreground">{r.recordedBy}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>
        )}

        {tab === "deliveries" && isAdmin && (
          <div className="space-y-3">
            <div className="grid grid-cols-2 gap-3 md:grid-cols-3">
              <Stat label="Unique Trucks" value={String(deliveries.length)} color="border-l-blue-500" />
              <Stat label="Total Receipts" value={String(deliveries.reduce((s, d) => s + d.receiptCount, 0))} color="border-l-amber-500" />
              <Stat label="Units Received" value={deliveries.reduce((s, d) => s + d.totalUnits, 0).toLocaleString()} color="border-l-emerald-500" />
            </div>
            {deliveries.length === 0 ? (
              <div className="rounded-xl border border-border bg-card p-8 text-center text-xs text-muted-foreground">
                No truck deliveries yet. Trucks are grouped by waybill + truck number + date, so one truck serving several stores counts once.
              </div>
            ) : (
              deliveries.map((d) => (
                <div key={d.key} className="overflow-hidden rounded-xl border border-border bg-card">
                  <div className="flex items-center justify-between border-b border-border px-4 py-3">
                    <div className="flex items-center gap-3">
                      <div className="flex size-8 items-center justify-center rounded-lg bg-blue-500/15">
                        <Truck size={16} className="text-blue-400" />
                      </div>
                      <div>
                        <div className="flex items-center gap-2 text-xs font-extrabold">
                          Waybill: {d.waybill} <span className="text-muted-foreground">·</span> <span className="font-bold text-muted-foreground">Truck: {d.truck}</span>
                        </div>
                        <div className="mt-0.5 text-[10px] text-muted-foreground">
                          {d.date} · delivered to {d.storeNames.length} store{d.storeNames.length > 1 ? "s" : ""} · {d.receiptCount} receipt{d.receiptCount > 1 ? "s" : ""}
                        </div>
                      </div>
                    </div>
                    <div className="text-right">
                      <div className="font-mono text-lg font-extrabold">{d.totalUnits.toLocaleString()}</div>
                      <div className="text-[10px] font-bold text-muted-foreground">TOTAL UNITS</div>
                    </div>
                  </div>
                  <div className="px-4 py-2">
                    <div className="mb-2 flex flex-wrap gap-1">
                      {d.storeNames.map((s) => (
                        <span key={s} className="rounded-full bg-blue-500/10 px-2 py-0.5 text-[10px] font-bold text-blue-400">{s}</span>
                      ))}
                    </div>
                    <div className="grid grid-cols-2 gap-1 md:grid-cols-3">
                      {d.items.map((item) => (
                        <div key={item.name} className="text-[11px] text-muted-foreground">
                          <span className="font-bold text-foreground">{item.qty.toLocaleString()}</span> × {item.name}
                        </div>
                      ))}
                    </div>
                  </div>
                </div>
              ))
            )}
          </div>
        )}

        {tab === "history" && isAdmin && (
          <div className="space-y-3">
            <div className="overflow-x-auto rounded-xl border border-border bg-card">
              <div className="flex items-center gap-2 border-b border-border px-4 py-3">
                <History size={14} className="text-emerald-500" />
                <span className="text-[13px] font-bold">Stock Adjustments</span>
                <span className="text-[10px] text-muted-foreground">({adjEntries.length})</span>
              </div>
              {adjEntries.length === 0 ? (
                <div className="p-6 text-center text-xs text-muted-foreground">No adjustments recorded yet.</div>
              ) : (
                <table className="w-full border-collapse">
                  <thead>
                    <tr className="border-b border-border bg-secondary/40">
                      {["Date / Time", "Detail", "By"].map((h) => (
                        <th key={h} className="px-3 py-2 text-left text-[10px] font-bold uppercase tracking-wider text-muted-foreground">{h}</th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {adjEntries.map((e) => (
                      <tr key={e.id} className="border-b border-border/50">
                        <td className="whitespace-nowrap px-3 py-2.5 align-top font-mono text-[10px] text-muted-foreground">{new Date(e.ts).toLocaleString()}</td>
                        <td className="px-3 py-2.5 align-top text-[11px]">{e.detail}</td>
                        <td className="whitespace-nowrap px-3 py-2.5 align-top text-[10px] text-muted-foreground">{e.user || "—"}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
            </div>

            <div className="overflow-x-auto rounded-xl border border-border bg-card">
              <div className="flex items-center gap-2 border-b border-border px-4 py-3">
                <AlertTriangle size={14} className="text-amber-500" />
                <span className="text-[13px] font-bold">Ghost Stock Discrepancies</span>
                <span className="text-[10px] text-muted-foreground">({ghost.length})</span>
              </div>
              {ghost.length === 0 ? (
                <div className="p-6 text-center text-xs text-muted-foreground">No discrepancies recorded yet.</div>
              ) : (
                <table className="w-full border-collapse">
                  <thead>
                    <tr className="border-b border-border bg-secondary/40">
                      {["Date", "Store", "Product", "Expected", "Physical", "Discrepancy", "By"].map((h) => (
                        <th key={h} className="px-3 py-2 text-left text-[10px] font-bold uppercase tracking-wider text-muted-foreground">{h}</th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {ghost.map((g) => {
                      const prod = list.find((p) => p.id === g.product_id);
                      const isRod = prod ? isIronRod(prod.cat, prod.name) : false;
                      const fmtQty = (v: number) => (isRod && prod ? formatRodQty(v, prod.name) : String(v));
                      return (
                        <tr key={g.id} className="border-b border-border/50">
                          <td className="px-3 py-2.5 text-xs text-muted-foreground">{new Date(g.recorded_at).toLocaleDateString()}</td>
                          <td className="px-3 py-2.5 text-xs font-semibold">{stores.find((s) => s.id === g.store_id)?.name ?? `Store ${g.store_id}`}</td>
                          <td className="px-3 py-2.5 text-xs font-bold">{prod?.name ?? g.product_id}</td>
                          <td className="px-3 py-2.5 font-mono text-xs">{fmtQty(g.expected_qty)}</td>
                          <td className="px-3 py-2.5 font-mono text-xs">{fmtQty(g.physical_count)}</td>
                          <td className={`px-3 py-2.5 font-mono text-xs font-bold ${g.ghost_qty < 0 ? "text-red-500" : g.ghost_qty > 0 ? "text-amber-500" : "text-muted-foreground"}`}>
                            {g.ghost_qty > 0 ? `+${fmtQty(g.ghost_qty)}` : g.ghost_qty < 0 ? `-${fmtQty(Math.abs(g.ghost_qty))}` : "0"}
                          </td>
                          <td className="px-3 py-2.5 text-[10px] text-muted-foreground">{g.recorded_by}</td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              )}
            </div>
          </div>
        )}
      </div>

      {adjProd && (
        <AdjustDialog
          product={adjProd}
          storeId={sid}
          currentQty={qtyOf(adjProd.id)}
          onClose={() => setAdjProd(null)}
          onDone={() => {
            setAdjProd(null);
            qc.invalidateQueries({ queryKey: ["inventory"] });
            qc.invalidateQueries({ queryKey: ["auditLog"] });
          }}
        />
      )}

      {showRecv && (
        <ReceiveDialog
          storeId={sid}
          products={list}
          onClose={() => setShowRecv(false)}
          onDone={() => {
            setShowRecv(false);
            qc.invalidateQueries({ queryKey: ["inventory"] });
            qc.invalidateQueries({ queryKey: ["stockReceipts"] });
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


const inputCls = "rounded-lg border border-input bg-background px-2 py-1.5 text-xs outline-none focus:border-primary";

function AdjustDialog({ product, storeId, currentQty, onClose, onDone }: { product: Product; storeId: number; currentQty: number; onClose: () => void; onDone: () => void }) {
  const rod = isIronRod(product.cat, product.name);
  const ppt = getPPT(product.name) ?? 1;
  const [tonnes, setTonnes] = useState(rod ? String(Math.floor(currentQty / ppt)) : "");
  const [pieces, setPieces] = useState(rod ? String(currentQty % ppt) : String(currentQty));
  const [reason, setReason] = useState("");
  const [saving, setSaving] = useState(false);

  const newQty = rod ? inputToPieces(Number(tonnes) || 0, "Ton", product.name) + (Number(pieces) || 0) : Number(pieces) || 0;

  const submit = async () => {
    if (!reason.trim()) return toast.error("A reason is required");
    setSaving(true);
    const res = await adjustStock({ storeId, productId: product.id, newQty, reason: reason.trim(), productName: product.name });
    setSaving(false);
    if (!res.ok) return toast.error(res.error);
    toast.success("Stock adjusted");
    onDone();
  };

  return (
    <Modal title={`Adjust — ${product.name}`} onClose={onClose}>
      <p className="mb-3 text-xs text-muted-foreground">
        Current: <span className="font-mono font-bold text-foreground">{rod ? formatRodQty(currentQty, product.name) : currentQty}</span>
      </p>
      {rod ? (
        <div className="mb-3 grid grid-cols-2 gap-2">
          <label className="text-[10px] font-bold uppercase text-muted-foreground">
            Tonnes
            <input type="number" min="0" value={tonnes} onChange={(e) => setTonnes(e.target.value)} className={`mt-1 w-full ${inputCls}`} />
          </label>
          <label className="text-[10px] font-bold uppercase text-muted-foreground">
            Pieces
            <input type="number" min="0" value={pieces} onChange={(e) => setPieces(e.target.value)} className={`mt-1 w-full ${inputCls}`} />
          </label>
        </div>
      ) : (
        <label className="mb-3 block text-[10px] font-bold uppercase text-muted-foreground">
          New Quantity
          <input type="number" min="0" value={pieces} onChange={(e) => setPieces(e.target.value)} className={`mt-1 w-full ${inputCls}`} />
        </label>
      )}
      <label className="mb-4 block text-[10px] font-bold uppercase text-muted-foreground">
        Reason
        <input value={reason} onChange={(e) => setReason(e.target.value)} placeholder="e.g. Physical count correction" className={`mt-1 w-full ${inputCls}`} />
      </label>
      <div className="flex justify-end gap-2">
        <Button size="sm" variant="outline" onClick={onClose}>
          Cancel
        </Button>
        <Button size="sm" onClick={submit} disabled={saving}>
          {saving ? <Loader2 size={12} className="animate-spin" /> : "Save Adjustment"}
        </Button>
      </div>
    </Modal>
  );
}

function ReceiveDialog({ storeId, products, onClose, onDone }: { storeId: number; products: Product[]; onClose: () => void; onDone: () => void }) {
  const [waybill, setWaybill] = useState("");
  const [truck, setTruck] = useState("");
  const [pid, setPid] = useState(products[0]?.id ?? "");
  const [qty, setQty] = useState("");
  const [unit, setUnit] = useState(products[0]?.unit ?? "Bag");
  const [items, setItems] = useState<{ pid: string; name: string; qty: number; unit: string }[]>([]);
  const [saving, setSaving] = useState(false);

  const addItem = () => {
    const prod = products.find((p) => p.id === pid);
    const n = Number(qty);
    if (!prod || !n || n <= 0) return toast.error("Pick a product and quantity");
    setItems((prev) => [...prev, { pid: prod.id, name: prod.name, qty: n, unit }]);
    setQty("");
  };

  const submit = async () => {
    if (items.length === 0) return toast.error("Add at least one item");
    setSaving(true);
    const res = await receiveStock({ storeId, date: toDay(), waybill: waybill.trim() || null, truck: truck.trim() || null, items });
    setSaving(false);
    if (!res.ok) return toast.error(res.error);
    toast.success(`Stock received (${res.id})`);
    onDone();
  };

  return (
    <Modal title="Receive Stock" onClose={onClose}>
      <div className="mb-3 grid grid-cols-2 gap-2">
        <input value={waybill} onChange={(e) => setWaybill(e.target.value)} placeholder="Waybill #" className={inputCls} />
        <input value={truck} onChange={(e) => setTruck(e.target.value)} placeholder="Truck #" className={inputCls} />
      </div>
      <div className="mb-2 grid grid-cols-[1fr_70px_80px_auto] gap-2">
        <select
          value={pid}
          onChange={(e) => {
            setPid(e.target.value);
            setUnit(products.find((p) => p.id === e.target.value)?.unit ?? "Bag");
          }}
          className={inputCls}
        >
          {products.map((p) => (
            <option key={p.id} value={p.id}>
              {p.name}
            </option>
          ))}
        </select>
        <input type="number" min="0" value={qty} onChange={(e) => setQty(e.target.value)} placeholder="Qty" className={inputCls} />
        <select value={unit} onChange={(e) => setUnit(e.target.value)} className={inputCls}>
          <option>Bag</option>
          <option>Ton</option>
          <option>Piece</option>
          <option>Bundle</option>
          <option>Roll</option>
          <option>Box</option>
        </select>
        <Button size="sm" variant="secondary" onClick={addItem}>
          <Plus size={12} />
        </Button>
      </div>
      {items.length > 0 && (
        <div className="mb-3 max-h-32 space-y-1 overflow-y-auto rounded-lg border border-border p-2">
          {items.map((it, i) => (
            <div key={i} className="flex items-center justify-between text-[11px]">
              <span>{it.qty} {it.unit} · {it.name}</span>
              <button onClick={() => setItems((prev) => prev.filter((_, x) => x !== i))} className="text-muted-foreground hover:text-red-400">
                <X size={12} />
              </button>
            </div>
          ))}
        </div>
      )}
      <div className="flex justify-end gap-2">
        <Button size="sm" variant="outline" onClick={onClose}>
          Cancel
        </Button>
        <Button size="sm" onClick={submit} disabled={saving || items.length === 0}>
          {saving ? <Loader2 size={12} className="animate-spin" /> : "Receive Stock"}
        </Button>
      </div>
    </Modal>
  );
}
