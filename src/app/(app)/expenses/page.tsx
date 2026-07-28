"use client";

import { useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { Plus, X, Loader2 } from "lucide-react";
import { useStore } from "@/lib/store-context";
import { useExpenses } from "@/lib/hooks";
import { addExpense } from "@/app/actions/expenses";
import { fmtI, toDay } from "@/lib/format";
import { EXPENSE_CATS } from "@/lib/constants";
import { PageHeader } from "@/components/app/page-header";
import { Modal } from "@/components/app/modal";
import { Button } from "@/components/ui/button";

export default function ExpensesPage() {
  const { stores, sid: activeSid, canSwitchStores } = useStore();
  const qc = useQueryClient();
  const expensesQ = useExpenses();

  const [vs, setVs] = useState(activeSid);
  const [dayFilter, setDayFilter] = useState("");
  const [showAdd, setShowAdd] = useState(false);

  const allList = (expensesQ.data?.[vs] ?? []).slice();
  const list = dayFilter ? allList.filter((e) => e.date === dayFilter) : allList;
  const total = list.reduce((x, e) => x + Number(e.amount || 0), 0);

  return (
    <div className="flex flex-col">
      <PageHeader
        title="Expenses"
        subtitle="Track branch costs and outgoings"
        actions={
          <Button size="sm" onClick={() => setShowAdd(true)}>
            <Plus size={14} /> Add Expense
          </Button>
        }
      />

      <div className="p-6">
        <div className="mb-3 grid grid-cols-2 gap-3 md:grid-cols-3">
          <div className="rounded-xl border border-border border-l-4 border-l-red-500 bg-card p-4">
            <div className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground">Branch Expenses</div>
            <div className="mt-1 font-mono text-lg font-extrabold">{fmtI(total)}</div>
            <div className="text-[11px] text-muted-foreground">{stores.find((s) => s.id === vs)?.name}</div>
          </div>
          <div className="rounded-xl border border-border border-l-4 border-l-blue-500 bg-card p-4">
            <div className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground">Entries</div>
            <div className="mt-1 font-mono text-xl font-extrabold">{list.length}</div>
          </div>
        </div>

        <div className="mb-3 flex flex-wrap items-center gap-2">
          {canSwitchStores && (
            <select value={vs} onChange={(e) => setVs(Number(e.target.value))} className="w-44 rounded-lg border border-input bg-background px-3 py-1.5 text-[11px] outline-none">
              {stores.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name}
                </option>
              ))}
            </select>
          )}
          <input type="date" value={dayFilter} onChange={(e) => setDayFilter(e.target.value)} className="rounded-lg border border-input bg-background px-2.5 py-1.5 text-[11px] outline-none" />
          {dayFilter && (
            <button onClick={() => setDayFilter("")} className="inline-flex items-center gap-1 px-2 py-1.5 text-[11px] text-muted-foreground hover:text-foreground">
              <X size={12} /> Clear
            </button>
          )}
        </div>

        <div className="overflow-x-auto rounded-xl border border-border bg-card">
          <table className="w-full border-collapse">
            <thead>
              <tr className="border-b border-border bg-secondary/40">
                {["Date", "Category", "Amount", "Description", "Recorded By"].map((h) => (
                  <th key={h} className="px-3 py-2 text-left text-[10px] font-bold uppercase tracking-wider text-muted-foreground">{h}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {list.map((e) => (
                <tr key={e.id} className="border-b border-border/50 hover:bg-secondary/30">
                  <td className="px-3 py-2.5 text-xs text-muted-foreground">{e.date}</td>
                  <td className="px-3 py-2.5">
                    <span className="rounded-full bg-red-500/15 px-2 py-0.5 text-[10px] font-bold text-red-400">{e.cat}</span>
                  </td>
                  <td className="px-3 py-2.5 font-mono text-xs font-bold text-red-400">{fmtI(e.amount)}</td>
                  <td className="px-3 py-2.5 text-xs">{e.desc || "—"}</td>
                  <td className="px-3 py-2.5 text-xs text-muted-foreground">{e.by || "—"}</td>
                </tr>
              ))}
              {list.length === 0 && (
                <tr>
                  <td colSpan={5} className="p-6 text-center text-xs text-muted-foreground">No expenses recorded</td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      {showAdd && (
        <AddExpenseDialog
          storeId={vs}
          onClose={() => setShowAdd(false)}
          onDone={() => {
            setShowAdd(false);
            qc.invalidateQueries({ queryKey: ["expenses"] });
          }}
        />
      )}
    </div>
  );
}

function AddExpenseDialog({ storeId, onClose, onDone }: { storeId: number; onClose: () => void; onDone: () => void }) {
  const [date, setDate] = useState(toDay());
  const [cat, setCat] = useState<string>(EXPENSE_CATS[0]);
  const [amount, setAmount] = useState("");
  const [desc, setDesc] = useState("");
  const [saving, setSaving] = useState(false);

  const inputCls = "w-full rounded-lg border border-input bg-background px-3 py-2 text-xs outline-none focus:border-primary";

  const submit = async () => {
    const amt = Number(amount);
    if (!amt || amt <= 0) return toast.error("Enter a valid amount");
    setSaving(true);
    try {
      const res = await addExpense({ storeId, date, category: cat, amount: amt, description: desc.trim() || null });
      if (!res.ok) return toast.error(res.error);
      toast.success("Expense recorded");
      onDone();
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal size="sm" title="Add Expense" onClose={onClose}>
      <div className="space-y-3">
        <input type="date" value={date} onChange={(e) => setDate(e.target.value)} className={inputCls} />
        <select value={cat} onChange={(e) => setCat(e.target.value)} className={inputCls}>
          {EXPENSE_CATS.map((c) => (
            <option key={c} value={c}>
              {c}
            </option>
          ))}
        </select>
        <input type="number" min="0" value={amount} onChange={(e) => setAmount(e.target.value)} placeholder="Amount (GH₵) *" className={inputCls} />
        <input value={desc} onChange={(e) => setDesc(e.target.value)} placeholder="Description" className={inputCls} />
        <div className="flex justify-end gap-2 pt-1">
          <Button size="sm" variant="outline" onClick={onClose}>
            Cancel
          </Button>
          <Button size="sm" onClick={submit} disabled={saving}>
            {saving ? <Loader2 size={12} className="animate-spin" /> : "Add"}
          </Button>
        </div>
      </div>
    </Modal>
  );
}
