"use client";

import { useState } from "react";
import { toast } from "sonner";
import { Plus, Banknote, Loader2, History, Trash2, Download } from "lucide-react";
import { useDb, useDailyCashRange } from "@/lib/hooks";
import { analyticsApi } from "@/lib/api";
import { deleteBankDeposit, recordBankDeposit } from "@/app/actions/financials";
import { fmtI, toDay } from "@/lib/format";
import { Button } from "@/components/ui/button";
import { Modal } from "@/components/app/modal";
import type { BankDeposit, AuditEntry } from "@/lib/types";

const inputCls = "rounded-lg border border-input bg-background px-3 py-2 text-xs outline-none focus:border-primary";

function dayName(d: string) {
  return new Date(d + "T12:00:00").toLocaleDateString("en-US", { weekday: "long" });
}

function Row({ label, value, cls }: { label: string; value: string; cls?: string }) {
  return (
    <div className="flex justify-between">
      <span>{label}</span>
      <span className={`font-mono font-bold ${cls ?? ""}`}>{value}</span>
    </div>
  );
}

export function CashTab({
  activeSid,
  storeName,
  isAdmin,
  onSetOpening,
}: {
  activeSid: number;
  storeName: string;
  isAdmin: boolean;
  onSetOpening: (date: string, amt: number) => Promise<void>;
}) {
  const [day, setDay] = useState(toDay());
  const [showOpening, setShowOpening] = useState(false);
  const [openingAmt, setOpeningAmt] = useState("");
  const [openingDate, setOpeningDate] = useState(toDay());

  // Single-day cash breakdown, aggregated server-side.
  const cashQ = useDailyCashRange(day, day, activeSid);
  const row = cashQ.data?.[0];
  const openingCash = row?.openingCash ?? 0;
  const daySales = row?.sales ?? 0;
  const dayExp = row?.expenses ?? 0;
  const dayDeps = row?.deposits ?? 0;
  const dayRet = row?.returns ?? 0;
  const cashInStore = openingCash + daySales - dayExp - dayDeps - dayRet;

  const submitOpening = async () => {
    const amt = Number(openingAmt);
    if (amt < 0 || isNaN(amt)) return toast.error("Enter a valid amount");
    await onSetOpening(openingDate, amt);
    toast.success("Opening cash set");
    setShowOpening(false);
    setOpeningAmt("");
  };

  return (
    <div className="space-y-3">
      <input type="date" value={day} onChange={(e) => setDay(e.target.value)} className="rounded-lg border border-input bg-background px-2.5 py-1.5 text-[11px] outline-none" />
      <div className="rounded-xl border-2 border-primary bg-card p-5">
        <div className="text-[10px] font-bold uppercase tracking-wider text-primary">Cash in Store — {storeName} · {day}</div>
        <div className="mt-2 font-mono text-3xl font-extrabold tracking-tight">{fmtI(cashInStore)}</div>
        <div className="mt-3 space-y-1 text-xs text-muted-foreground">
          <Row label="Opening Cash" value={fmtI(openingCash)} />
          <Row label="+ Sales" value={`+${fmtI(daySales)}`} cls="text-emerald-400" />
          <Row label="- Expenses" value={`-${fmtI(dayExp)}`} cls="text-red-400" />
          <Row label="- Bank Deposits" value={`-${fmtI(dayDeps)}`} cls="text-blue-400" />
          <Row label="- Returns / Refunds" value={`-${fmtI(dayRet)}`} cls="text-red-400" />
          <div className="flex justify-between border-t border-border pt-1 font-extrabold text-foreground">
            <span>= Cash in Store</span>
            <span className="font-mono">{fmtI(cashInStore)}</span>
          </div>
        </div>
      </div>

      {isAdmin && (
        <div>
          <button onClick={() => setShowOpening((v) => !v)} className="mb-2 flex items-center gap-1 text-[11px] font-bold text-primary hover:opacity-80">
            <Plus size={12} /> Set Opening Cash (Seed)
          </button>
          {showOpening && (
            <div className="space-y-2 rounded-xl border border-border bg-card p-4">
              <p className="text-[10px] text-muted-foreground">Set the opening cash seed for this store.</p>
              <div className="grid grid-cols-2 gap-2">
                <input type="date" value={openingDate} onChange={(e) => setOpeningDate(e.target.value)} className="rounded-lg border border-input bg-background px-3 py-2 text-xs outline-none" />
                <input type="number" min="0" value={openingAmt} onChange={(e) => setOpeningAmt(e.target.value)} placeholder="Amount (GH₵)" className="rounded-lg border border-input bg-background px-3 py-2 text-xs outline-none" />
              </div>
              <Button size="sm" onClick={submitOpening}>
                Set
              </Button>
            </div>
          )}
        </div>
      )}
    </div>
  );
}

export function DepositsTab({
  activeSid,
  isAdmin,
  deposits,
  audit,
  onRecorded,
  onDeleted,
}: {
  activeSid: number;
  isAdmin: boolean;
  deposits: BankDeposit[];
  audit: AuditEntry[];
  onRecorded: () => void;
  onDeleted: () => void;
}) {
  const [showForm, setShowForm] = useState(false);
  const [amount, setAmount] = useState("");
  const [date, setDate] = useState(toDay());
  const [time, setTime] = useState(new Date().toTimeString().slice(0, 5));
  const [personnel, setPersonnel] = useState("");
  const [notes, setNotes] = useState("");
  const [saving, setSaving] = useState(false);
  const [delTarget, setDelTarget] = useState<BankDeposit | null>(null);
  const [delReason, setDelReason] = useState("");

  const todayLocal = toDay();
  const canDelete = (d: BankDeposit) => isAdmin || d.depositDate === todayLocal;

  const record = async () => {
    if (!amount || Number(amount) <= 0 || !personnel.trim()) return toast.error("Fill all required fields");
    setSaving(true);
    try {
      const res = await recordBankDeposit({
        storeId: activeSid,
        amount: Number(amount),
        depositDate: date,
        depositTime: time,
        personnelName: personnel.trim(),
        notes: notes.trim() || null,
      });
      if (!res.ok) return toast.error(res.error);
      toast.success("Deposit recorded");
      setShowForm(false);
      setAmount("");
      setPersonnel("");
      setNotes("");
      onRecorded();
    } finally {
      setSaving(false);
    }
  };

  const doDelete = async () => {
    if (!delTarget || !delReason.trim()) return toast.error("Reason is required");
    const res = await deleteBankDeposit(
      { id: delTarget.id, storeId: delTarget.storeId, amount: delTarget.amount, depositDate: delTarget.depositDate, personnelName: delTarget.personnelName },
      delReason.trim(),
    );
    if (!res.ok) return toast.error(res.error);
    toast.success("Deposit deleted");
    setDelTarget(null);
    setDelReason("");
    onDeleted();
  };

  const delEntries = audit.filter((e) => e.action === "BANK_DEPOSIT_DELETED" && (isAdmin || e.storeId === activeSid || e.storeId === null));

  return (
    <div className="space-y-3">
      <Button size="sm" variant="secondary" onClick={() => setShowForm((v) => !v)}>
        <Banknote size={13} /> New Bank Deposit
      </Button>
      {showForm && (
        <div className="space-y-3 rounded-xl border border-border bg-card p-4">
          <div className="grid grid-cols-2 gap-3">
            <input type="number" min="0" value={amount} onChange={(e) => setAmount(e.target.value)} placeholder="Amount (GH₵) *" className={inputCls} />
            <input value={personnel} onChange={(e) => setPersonnel(e.target.value)} placeholder="Deposited by / Handed to *" className={inputCls} />
            <input type="date" value={date} onChange={(e) => setDate(e.target.value)} className={inputCls} />
            <input type="time" value={time} onChange={(e) => setTime(e.target.value)} className={inputCls} />
          </div>
          <input value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="Notes (optional)" className={`w-full ${inputCls}`} />
          <div className="flex gap-2">
            <Button size="sm" onClick={record} disabled={saving}>
              {saving ? <Loader2 size={12} className="animate-spin" /> : "Record Deposit"}
            </Button>
            <Button size="sm" variant="outline" onClick={() => setShowForm(false)}>
              Cancel
            </Button>
          </div>
        </div>
      )}

      <div className="overflow-x-auto rounded-xl border border-border bg-card">
        <div className="border-b border-border px-4 py-3 text-[13px] font-bold">Deposit History</div>
        {deposits.length === 0 ? (
          <div className="p-8 text-center text-xs text-muted-foreground">No deposits recorded yet.</div>
        ) : (
          <table className="w-full border-collapse">
            <thead>
              <tr className="border-b border-border bg-secondary/40">
                {["Date", "Time", "Amount", "Personnel", "Notes", "By", ""].map((h) => (
                  <th key={h} className="px-3 py-2 text-left text-[10px] font-bold uppercase tracking-wider text-muted-foreground">{h}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {deposits.map((d) => (
                <tr key={d.id} className="border-b border-border/50">
                  <td className="px-3 py-2.5 text-xs">{d.depositDate}</td>
                  <td className="px-3 py-2.5 text-xs text-muted-foreground">{d.depositTime}</td>
                  <td className="px-3 py-2.5 font-mono text-xs font-bold text-blue-400">{fmtI(d.amount)}</td>
                  <td className="px-3 py-2.5 text-xs font-semibold">{d.personnelName}</td>
                  <td className="px-3 py-2.5 text-xs text-muted-foreground">{d.notes || "—"}</td>
                  <td className="px-3 py-2.5 text-xs text-muted-foreground">{d.recordedBy}</td>
                  <td className="px-3 py-2.5 text-right">
                    {canDelete(d) ? (
                      <button onClick={() => setDelTarget(d)} className="text-red-400 hover:text-red-300">
                        <Trash2 size={13} />
                      </button>
                    ) : (
                      <span className="text-[10px] text-muted-foreground/40">—</span>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>

      <div className="overflow-x-auto rounded-xl border border-border bg-card">
        <div className="flex items-center gap-2 border-b border-border px-4 py-3">
          <History size={14} className="text-red-500" />
          <span className="text-[13px] font-bold">Deletion Log</span>
          <span className="text-[10px] text-muted-foreground">({delEntries.length})</span>
        </div>
        {delEntries.length === 0 ? (
          <div className="p-6 text-center text-xs text-muted-foreground">No deposit deletions recorded yet.</div>
        ) : (
          <table className="w-full border-collapse">
            <thead>
              <tr className="border-b border-border bg-secondary/40">
                {["Deleted At", "Detail", "By"].map((h) => (
                  <th key={h} className="px-3 py-2 text-left text-[10px] font-bold uppercase tracking-wider text-muted-foreground">{h}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {delEntries.map((e) => (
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

      {delTarget && (
        <Modal title="Delete Bank Deposit" onClose={() => setDelTarget(null)}>
          <p className="mb-3 text-xs text-muted-foreground">This deletion is permanently recorded in the audit log. Provide a reason to continue.</p>
          <div className="mb-3 space-y-1 rounded-lg border border-red-500/20 bg-red-500/10 p-3 text-xs">
            <div className="flex justify-between"><span className="text-muted-foreground">Amount</span><span className="font-mono font-bold text-red-400">{fmtI(delTarget.amount)}</span></div>
            <div className="flex justify-between"><span className="text-muted-foreground">Date</span><span className="font-semibold">{delTarget.depositDate}</span></div>
            <div className="flex justify-between"><span className="text-muted-foreground">Personnel</span><span className="font-semibold">{delTarget.personnelName}</span></div>
          </div>
          <textarea value={delReason} onChange={(e) => setDelReason(e.target.value)} rows={3} placeholder="Reason for deletion *" className={`mb-3 w-full ${inputCls}`} />
          <div className="flex justify-end gap-2">
            <Button size="sm" variant="outline" onClick={() => setDelTarget(null)}>
              Cancel
            </Button>
            <Button size="sm" variant="destructive" onClick={doDelete} disabled={!delReason.trim()}>
              Delete Deposit
            </Button>
          </div>
        </Modal>
      )}
    </div>
  );
}

export function ExportTab({ activeSid, storeName }: { activeSid: number; storeName: string }) {
  const db = useDb();
  const [key, setKey] = useState<"week" | "month" | "lastMonth" | "year" | "custom">("month");
  const [from, setFrom] = useState(toDay());
  const [to, setTo] = useState(toDay());

  const download = async () => {
    const now = new Date();
    const todayStr = toDay();
    let f: string, t: string;
    if (key === "week") {
      const d = now.getDay();
      f = new Date(now.getFullYear(), now.getMonth(), now.getDate() - d + (d === 0 ? -6 : 1)).toISOString().split("T")[0];
      t = todayStr;
    } else if (key === "month") {
      f = new Date(now.getFullYear(), now.getMonth(), 1).toISOString().split("T")[0];
      t = todayStr;
    } else if (key === "lastMonth") {
      f = new Date(now.getFullYear(), now.getMonth() - 1, 1).toISOString().split("T")[0];
      t = new Date(now.getFullYear(), now.getMonth(), 0).toISOString().split("T")[0];
    } else if (key === "year") {
      f = new Date(now.getFullYear(), 0, 1).toISOString().split("T")[0];
      t = todayStr;
    } else {
      f = from;
      t = to;
    }

    const agg = await analyticsApi.dailyCashRange(db, f, t, activeSid);
    const rows = agg
      .slice()
      .sort((a, b) => a.date.localeCompare(b.date))
      .map((r) => ({ ...r, day: dayName(r.date), closingCash: r.openingCash + r.sales - r.expenses - r.deposits - r.returns }));

    if (rows.length === 0) return toast.info(`No records for ${storeName} in this period.`);

    const XLSX = await import("xlsx");
    const wb = XLSX.utils.book_new();
    const wsData: (string | number)[][] = [
      [`${storeName} — Daily Cash Summary`],
      [`Period: ${f} to ${t}`],
      [],
      ["Date", "Day", "Opening Cash", "Sales", "Expenses", "Deposits", "Returns", "Closing Cash"],
      ...rows.map((r) => [r.date, r.day, r.openingCash, r.sales, r.expenses, r.deposits, r.returns, r.closingCash]),
      ["Totals", "", rows.reduce((s, r) => s + r.openingCash, 0), rows.reduce((s, r) => s + r.sales, 0), rows.reduce((s, r) => s + r.expenses, 0), rows.reduce((s, r) => s + r.deposits, 0), rows.reduce((s, r) => s + r.returns, 0), rows.reduce((s, r) => s + r.closingCash, 0)],
    ];
    const ws = XLSX.utils.aoa_to_sheet(wsData);
    XLSX.utils.book_append_sheet(wb, ws, "Cash Summary");
    XLSX.writeFile(wb, `${storeName.replace(/[^a-zA-Z0-9]/g, "_")}_Cash_${f}_to_${t}.xlsx`);
  };

  return (
    <div className="rounded-xl border border-border bg-card p-5">
      <h3 className="mb-3 text-sm font-bold">Download Cash Summary</h3>
      <p className="mb-3 text-xs text-muted-foreground">Export daily cash summary for {storeName} as Excel.</p>
      <div className="mb-3 flex flex-wrap gap-1.5">
        {([["week", "This Week"], ["month", "This Month"], ["lastMonth", "Last Month"], ["year", "This Year"], ["custom", "Custom"]] as const).map(([k, l]) => (
          <button key={k} onClick={() => setKey(k)} className={`rounded-lg border px-3 py-1.5 text-[11px] font-bold transition-colors ${key === k ? "border-foreground bg-foreground text-background" : "border-border text-muted-foreground"}`}>
            {l}
          </button>
        ))}
      </div>
      {key === "custom" && (
        <div className="mb-3 flex items-center gap-2">
          <input type="date" value={from} onChange={(e) => setFrom(e.target.value)} className="rounded-lg border border-input bg-background px-2 py-1 text-[11px] outline-none" />
          <span className="text-xs text-muted-foreground">to</span>
          <input type="date" value={to} onChange={(e) => setTo(e.target.value)} className="rounded-lg border border-input bg-background px-2 py-1 text-[11px] outline-none" />
        </div>
      )}
      <Button size="sm" onClick={download}>
        <Download size={13} /> Download Excel
      </Button>
    </div>
  );
}
