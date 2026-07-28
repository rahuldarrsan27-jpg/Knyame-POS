"use client";

import { useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { Minus, Plus, Printer, Users, X, Save, Loader2 } from "lucide-react";
import { useStore } from "@/lib/store-context";
import { useProducts, useInventory, useCustomers, useDrafts, useShifts, useDb } from "@/lib/hooks";
import { draftsApi } from "@/lib/api";
import { getPPT } from "@/lib/iron-rod";
import { fmtI } from "@/lib/format";
import { PAY_MODES } from "@/lib/constants";
import { createSale, openShift as openShiftAction, closeShift as closeShiftAction } from "@/app/actions/pos";
import { usePosCart } from "@/lib/use-pos-cart";
import { ProductGrid } from "@/components/pos/product-grid";
import { PageHeader } from "@/components/app/page-header";
import type { Customer, CartItem } from "@/lib/types";

export default function POSPage() {
  const { sid, activeStore } = useStore();
  const db = useDb();
  const qc = useQueryClient();

  const products = useProducts();
  const inventory = useInventory();
  const customers = useCustomers();
  const drafts = useDrafts();
  const shifts = useShifts();

  const productList = products.data ?? [];
  const stock = inventory.data?.[sid] ?? {};
  const sc = customers.data?.[sid] ?? [];
  const draftList = drafts.data?.[sid] ?? [];
  const shift = shifts.data?.[sid];
  const shiftOpen = shift && !shift.close;

  const cart = usePosCart();
  const [catF, setCatF] = useState("All");
  const [cCust, setCCust] = useState<Customer | null>(null);
  const [q, setQ] = useState("");
  const [walkInName, setWalkInName] = useState("");
  const [walkInPhone, setWalkInPhone] = useState("");
  const [mode, setMode] = useState<string>("Cash");
  const [partial, setPartial] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [confirm, setConfirm] = useState(false);
  const [openCashInput, setOpenCashInput] = useState("");
  const [shiftPrompt, setShiftPrompt] = useState(false);
  const [closePrompt, setClosePrompt] = useState(false);
  const [closeCashInput, setCloseCashInput] = useState("");

  const cats = ["All", ...new Set(productList.map((p) => p.cat))];
  const fl = sc.filter((c) => c.name.toLowerCase().includes(q.toLowerCase()));

  const paid = mode === "Credit" ? Number(partial) || 0 : cart.totals.total;
  const balance = Math.max(0, cart.totals.total - paid);

  const resetSale = () => {
    cart.reset();
    setCCust(null);
    setQ("");
    setWalkInName("");
    setWalkInPhone("");
    setPartial("");
    setMode("Cash");
    setConfirm(false);
  };

  const validateCustomer = () => {
    if (cCust) return true;
    if (walkInName.trim().length > 0 && walkInPhone.trim().length >= 5) return true;
    toast.error("Enter customer name and phone number to generate a bill");
    return false;
  };

  const handleCheckout = async () => {
    if (!validateCustomer()) return;
    setSubmitting(true);
    try {
      const res = await createSale({
        storeId: sid,
        storeCode: activeStore?.code ?? "",
        customerId: cCust?.id ?? null,
        customerName: cCust?.name ?? walkInName.trim(),
        customerPhone: cCust ? cCust.phone : walkInPhone.trim(),
        items: cart.saleItems(),
        billDisc: cart.totals.billDisc,
        payMode: mode,
        paid,
        vatApplied: false,
      });
      if (!res.ok) {
        toast.error("Checkout failed", { description: res.error });
        return;
      }
      toast.success(`Invoice ${res.invoiceId} created`);
      resetSale();
      qc.invalidateQueries({ queryKey: ["invoices"] });
      qc.invalidateQueries({ queryKey: ["inventory"] });
      qc.invalidateQueries({ queryKey: ["customers"] });
    } finally {
      setSubmitting(false);
    }
  };

  const saveDraft = async () => {
    if (cart.cart.length === 0) return;
    const id = `DR-${Date.now().toString(36).toUpperCase()}`;
    try {
      await draftsApi.save(db, { id, storeId: sid, cname: cCust?.name ?? walkInName.trim() ?? null, items: cart.cart, total: cart.totals.total });
      toast.success("Draft saved");
      resetSale();
      qc.invalidateQueries({ queryKey: ["drafts"] });
    } catch (e) {
      toast.error("Could not save draft", { description: (e as Error).message });
    }
  };

  const loadDraft = (id: string) => {
    const d = draftList.find((x) => x.id === id);
    if (!d || !Array.isArray(d.items)) return;
    cart.setCart((d.items as CartItem[]).map((i) => ({ ...i, cat: productList.find((p) => p.id === i.pid)?.cat ?? i.cat ?? "" })));
    setWalkInName(d.cname ?? "");
    draftsApi.delete(db, id).then(() => qc.invalidateQueries({ queryKey: ["drafts"] }));
  };

  const openShift = async () => {
    const res = await openShiftAction({ storeId: sid, openCash: Number(openCashInput) || 0 });
    if (!res.ok) return toast.error(res.error);
    setShiftPrompt(false);
    setOpenCashInput("");
    qc.invalidateQueries({ queryKey: ["shifts"] });
    toast.success("Shift opened");
  };
  const confirmCloseShift = async () => {
    if (!shift) return;
    const res = await closeShiftAction({ shiftId: shift.dbId, closeCash: Number(closeCashInput) || 0 });
    if (!res.ok) return toast.error(res.error);
    setClosePrompt(false);
    setCloseCashInput("");
    qc.invalidateQueries({ queryKey: ["shifts"] });
    toast.success("Shift closed");
  };

  return (
    <div className="flex flex-col">
      <PageHeader title="POS — New Invoice" subtitle={`${activeStore?.name ?? ""} Branch`} />

      <div className="p-6">
        {/* Shift banner */}
        {shiftOpen ? (
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-emerald-500/30 bg-emerald-500/10 px-4 py-2.5">
            <span className="text-xs font-bold text-emerald-400">🟢 Shift open — by {shift.by} · Opening cash {fmtI(shift.openCash)}</span>
            {closePrompt ? (
              <div className="flex items-center gap-2">
                <span className="text-[11px] font-bold text-emerald-400">Closing cash:</span>
                <input type="number" min="0" value={closeCashInput} onChange={(e) => setCloseCashInput(e.target.value)} placeholder="0" className="w-28 rounded-lg border border-input bg-background px-2 py-1 text-xs outline-none focus:border-primary" />
                <button onClick={confirmCloseShift} className="rounded-lg bg-primary px-3 py-1.5 text-[11px] font-bold text-primary-foreground">
                  Confirm
                </button>
                <button onClick={() => { setClosePrompt(false); setCloseCashInput(""); }} className="rounded-lg border border-border px-2.5 py-1 text-[11px] font-bold">
                  Cancel
                </button>
              </div>
            ) : (
              <button onClick={() => setClosePrompt(true)} className="rounded-lg border border-border px-2.5 py-1 text-[11px] font-bold hover:border-foreground/40">
                Close Shift
              </button>
            )}
          </div>
        ) : shiftPrompt ? (
          <div className="mb-3 flex items-center gap-2 rounded-xl border border-amber-500/30 bg-amber-500/10 px-4 py-2.5">
            <span className="text-xs font-bold text-amber-400">Opening cash:</span>
            <input type="number" value={openCashInput} onChange={(e) => setOpenCashInput(e.target.value)} placeholder="0" className="w-28 rounded-lg border border-input bg-background px-2 py-1 text-xs outline-none focus:border-primary" />
            <button onClick={openShift} className="rounded-lg bg-primary px-3 py-1.5 text-[11px] font-bold text-primary-foreground">
              Open
            </button>
            <button onClick={() => setShiftPrompt(false)} className="rounded-lg border border-border px-2.5 py-1 text-[11px] font-bold">
              Cancel
            </button>
          </div>
        ) : (
          <div className="mb-3 flex items-center justify-between rounded-xl border border-red-500/30 bg-red-500/10 px-4 py-2.5">
            <span className="text-xs font-bold text-red-400">🔴 No shift open</span>
            <button onClick={() => setShiftPrompt(true)} className="rounded-lg bg-primary px-3 py-1.5 text-[11px] font-bold text-primary-foreground">
              Open Shift
            </button>
          </div>
        )}

        {/* Drafts */}
        {draftList.length > 0 && (
          <div className="mb-3 rounded-xl border border-border bg-card">
            <div className="border-b border-border px-4 py-3 text-[13px] font-bold">📝 Saved Drafts ({draftList.length})</div>
            {draftList.map((d) => (
              <div key={d.id} onClick={() => loadDraft(d.id)} className="flex cursor-pointer items-center gap-2.5 border-b border-border/50 px-4 py-2 last:border-0 hover:bg-secondary/50">
                <span className="font-mono text-[10px] text-muted-foreground">{d.id}</span>
                <span className="flex-1 text-xs">{d.cname} · {Array.isArray(d.items) ? d.items.length : 0} items</span>
                <span className="font-mono text-[11px] font-bold">{fmtI(d.total)}</span>
                <span className="rounded-full bg-blue-500/20 px-2 py-0.5 text-[9px] font-bold text-blue-400">Load</span>
              </div>
            ))}
          </div>
        )}

        <div className="grid grid-cols-1 gap-3 lg:grid-cols-[1fr_360px]">
          <ProductGrid products={productList} stock={stock} cats={cats} catF={catF} setCatF={setCatF} onAdd={cart.add} />

          {/* Cart panel */}
          <div className="flex flex-col self-start rounded-xl border border-border">
            <div className="rounded-t-xl bg-secondary px-3.5 py-3">
              <h3 className="text-xs font-bold">Invoice — {activeStore?.code}</h3>
              <p className="mt-0.5 text-[10px] text-muted-foreground">{cart.cart.length} line{cart.cart.length !== 1 ? "s" : ""}</p>
            </div>

            {/* Customer */}
            <div className="relative border-b border-border bg-card px-3 py-2">
              <div className="flex items-center gap-2 rounded-lg border border-input px-2.5 py-1.5">
                <Users size={13} className="text-muted-foreground" />
                <input placeholder="Search saved customer..." value={cCust ? cCust.name : q} onChange={(e) => { if (cCust) setCCust(null); setQ(e.target.value); }} className="flex-1 border-none bg-transparent text-[11px] outline-none" />
                {cCust && (
                  <button onClick={() => { setCCust(null); setQ(""); }} className="text-muted-foreground hover:text-foreground">
                    <X size={12} />
                  </button>
                )}
              </div>
              {!cCust && q && fl.length > 0 && (
                <div className="absolute inset-x-0 top-full z-50 max-h-[130px] overflow-y-auto rounded-xl border border-border bg-popover shadow-xl">
                  {fl.map((c) => (
                    <div key={c.id} onClick={() => { setCCust(c); setQ(""); setWalkInName(""); setWalkInPhone(""); }} className="cursor-pointer border-b border-border/50 px-3 py-2 text-[11px] hover:bg-secondary">
                      <strong>{c.name}</strong>
                      <span className="ml-1.5 text-[10px] text-muted-foreground">{c.phone || "—"} · Owed {fmtI(c.outstanding || 0)}</span>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Walk-in */}
            {!cCust && (
              <div className="grid grid-cols-2 gap-2 border-b border-border bg-card px-3 py-2">
                <input placeholder="Customer name *" value={walkInName} onChange={(e) => setWalkInName(e.target.value)} className={`rounded-lg border px-2.5 py-1.5 text-[11px] outline-none focus:border-primary ${!walkInName.trim() ? "border-red-500/40" : "border-input"}`} />
                <input placeholder="Phone *" inputMode="tel" value={walkInPhone} onChange={(e) => setWalkInPhone(e.target.value)} className={`rounded-lg border px-2.5 py-1.5 text-[11px] outline-none focus:border-primary ${walkInPhone.trim().length < 5 ? "border-red-500/40" : "border-input"}`} />
              </div>
            )}

            {/* Cart items */}
            <div className="max-h-[260px] min-h-[80px] flex-1 overflow-y-auto bg-card">
              {cart.cart.length === 0 ? (
                <div className="p-7 text-center text-xs text-muted-foreground">Tap a product to add to invoice</div>
              ) : (
                cart.cart.map((item) => {
                  const isTMT = item.cat === "TMT";
                  const product = productList.find((p) => p.id === item.pid);
                  return (
                    <div key={item.pid} className="flex items-center gap-2 border-b border-border/50 px-3 py-2">
                      <div className="flex-1">
                        <div className="text-[11px] font-bold">{item.name}</div>
                        <div className="flex items-center gap-1.5 text-[9px] text-muted-foreground">
                          {isTMT && product ? (
                            <select
                              value={item.unit}
                              onChange={(e) => {
                                const u = e.target.value;
                                const ppt = getPPT(product.name);
                                const piecePrice = product.piece_price ?? (ppt ? Math.round(product.price / ppt) : product.price);
                                cart.setUnit(item.pid, u, u === "Ton" ? product.price : piecePrice);
                              }}
                              className="cursor-pointer rounded border border-amber-500/40 bg-amber-500/10 px-1 py-0.5 text-[9px] font-bold text-amber-400 outline-none"
                            >
                              <option value="Ton">Ton</option>
                              <option value="Piece">Piece</option>
                            </select>
                          ) : (
                            <span>{item.unit}</span>
                          )}
                          <span>· disc:</span>
                          <input type="number" min="0" value={item.iDisc} onChange={(e) => cart.setItemDisc(item.pid, e.target.value)} className="w-11 bg-transparent text-[9px] font-bold outline-none" />
                        </div>
                      </div>
                      <div className="flex items-center gap-1">
                        <button onClick={() => cart.bump(item.pid, -1)} className="flex size-[22px] items-center justify-center rounded border border-border hover:border-primary">
                          <Minus size={10} />
                        </button>
                        <input type="text" inputMode="numeric" value={String(item.qty)} onChange={(e) => cart.setQty(item.pid, parseInt(e.target.value.replace(/[^\d]/g, "") || "1", 10))} className="w-[38px] rounded border border-border bg-transparent text-center font-mono text-[11px] font-bold outline-none focus:border-primary" />
                        <button onClick={() => cart.bump(item.pid, 1)} className="flex size-[22px] items-center justify-center rounded border border-border hover:border-primary">
                          <Plus size={10} />
                        </button>
                      </div>
                      {isTMT ? (
                        <input type="number" min="0" step="0.01" value={item.price} onChange={(e) => { const v = parseFloat(e.target.value); if (!isNaN(v) && v >= 0) cart.setPrice(item.pid, v); }} className="w-[70px] rounded border border-border bg-transparent px-1 text-right font-mono text-[11px] font-extrabold outline-none focus:border-primary" />
                      ) : (
                        <div className="min-w-[60px] text-right font-mono text-[11px] font-extrabold">{fmtI(item.qty * item.price - item.iDisc)}</div>
                      )}
                    </div>
                  );
                })
              )}
            </div>

            {/* Footer */}
            <div className="rounded-b-xl border-t-2 border-primary bg-card p-3">
              <div className="mb-2 flex items-center gap-2">
                <span className="text-[11px] font-semibold text-muted-foreground">Bill Disc:</span>
                <input type="number" min="0" value={cart.disc} onChange={(e) => cart.setDisc(Math.max(0, Number(e.target.value)))} className="w-[72px] rounded-lg border border-input px-2 py-1 text-xs outline-none focus:border-primary" />
              </div>
              <div className="mb-0.5 flex justify-between text-[11px] text-muted-foreground">
                <span>Subtotal</span>
                <span className="font-mono">{fmtI(cart.totals.subtotal)}</span>
              </div>
              {cart.totals.itemDisc + cart.totals.billDisc > 0 && (
                <div className="mb-0.5 flex justify-between text-[11px] text-emerald-500">
                  <span>Total Discount</span>
                  <span className="font-mono">-{fmtI(cart.totals.itemDisc + cart.totals.billDisc)}</span>
                </div>
              )}
              <div className="mb-2.5 mt-1.5 flex items-center justify-between">
                <span className="text-xs font-bold">Total</span>
                <span className="font-mono text-[17px] font-extrabold">{fmtI(cart.totals.total)}</span>
              </div>
              <div className="mb-2 flex flex-wrap gap-1">
                {PAY_MODES.map((m) => (
                  <button key={m} onClick={() => setMode(m)} className={`rounded-lg border px-2 py-1 text-[10px] font-bold transition-colors ${mode === m ? "border-foreground bg-foreground text-background" : "border-border text-muted-foreground"}`}>
                    {m}
                  </button>
                ))}
              </div>
              {mode === "Credit" && (
                <input className="mb-2 w-full rounded-lg border border-input px-3 py-2 text-xs outline-none focus:border-primary" type="number" placeholder="Advance payment (0 = full credit)" value={partial} onChange={(e) => setPartial(e.target.value)} />
              )}
              {balance > 0 && (
                <div className="mb-2 flex justify-between text-[11px] font-bold text-red-500">
                  <span>Balance Due</span>
                  <span className="font-mono">{fmtI(balance)}</span>
                </div>
              )}

              {confirm && (
                <div className="mb-2 rounded-xl border border-amber-500/30 bg-amber-500/10 p-3">
                  <p className="mb-2 text-xs font-bold text-amber-300">
                    Confirm sale of {cart.cart.length} item{cart.cart.length !== 1 ? "s" : ""} for {fmtI(cart.totals.total)}? This cannot be undone.
                  </p>
                  <div className="flex gap-2">
                    <button onClick={handleCheckout} disabled={submitting} className="flex flex-1 items-center justify-center gap-1 rounded-lg bg-primary py-2 text-[11px] font-bold text-primary-foreground disabled:opacity-50">
                      {submitting ? <Loader2 size={12} className="animate-spin" /> : <Printer size={12} />}
                      {submitting ? "Processing…" : "Confirm"}
                    </button>
                    <button onClick={() => setConfirm(false)} disabled={submitting} className="flex-1 rounded-lg border border-border py-2 text-[11px] font-bold disabled:opacity-50">
                      Cancel
                    </button>
                  </div>
                </div>
              )}

              <button
                onClick={() => {
                  if (!validateCustomer()) return;
                  setConfirm(true);
                }}
                disabled={cart.cart.length === 0 || submitting || confirm}
                className="flex w-full items-center justify-center gap-2 rounded-lg bg-primary py-2.5 text-sm font-bold text-primary-foreground transition-colors hover:opacity-90 disabled:opacity-40"
              >
                <Printer size={14} />
                Complete &amp; Print Invoice
              </button>
              <div className="mt-1.5 flex gap-1.5">
                <button onClick={saveDraft} disabled={cart.cart.length === 0} className="flex flex-1 items-center justify-center gap-1.5 rounded-lg border border-border py-2 text-[11px] font-bold text-muted-foreground hover:border-foreground/40 disabled:opacity-40">
                  <Save size={12} />
                  Save Draft
                </button>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
