"use client";

import { useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { Search, Plus, Loader2 } from "lucide-react";
import { useStore } from "@/lib/store-context";
import { useCustomers } from "@/lib/hooks";
import { createCustomer, collectCustomerPayment } from "@/app/actions/customers";
import { fmtI } from "@/lib/format";
import { PageHeader } from "@/components/app/page-header";
import { Modal } from "@/components/app/modal";
import { Button } from "@/components/ui/button";
import type { Customer } from "@/lib/types";

export default function CustomersPage() {
  const { stores, sid: activeSid, canSwitchStores } = useStore();
  const qc = useQueryClient();
  const customers = useCustomers();

  const [vs, setVs] = useState(activeSid);
  const [q, setQ] = useState("");
  const [showAdd, setShowAdd] = useState(false);
  const [collectCust, setCollectCust] = useState<Customer | null>(null);

  const list = (customers.data?.[vs] ?? []).filter((c) => c.name.toLowerCase().includes(q.toLowerCase()));
  const totalOwed = list.reduce((x, c) => x + (c.outstanding || 0), 0);

  return (
    <div className="flex flex-col">
      <PageHeader
        title="Customers & Credit"
        subtitle="Credit limits and outstanding dues"
        actions={
          <Button size="sm" onClick={() => setShowAdd(true)}>
            <Plus size={14} /> Add Customer
          </Button>
        }
      />

      <div className="p-6">
        <div className="mb-3 grid grid-cols-3 gap-3">
          <Stat label="Customers" value={String(list.length)} color="border-l-blue-500" />
          <Stat label="Total Outstanding" value={fmtI(totalOwed)} color="border-l-red-500" />
          <Stat label="With Credit" value={String(list.filter((c) => c.credit_limit > 0).length)} color="border-l-amber-500" />
        </div>

        <div className="mb-3 flex gap-2">
          <div className="flex flex-1 items-center gap-2 rounded-lg border border-border px-2.5 py-1.5">
            <Search size={14} className="text-muted-foreground" />
            <input placeholder="Search customers..." value={q} onChange={(e) => setQ(e.target.value)} className="flex-1 border-none bg-transparent text-xs outline-none" />
          </div>
          {canSwitchStores && (
            <select value={vs} onChange={(e) => setVs(Number(e.target.value))} className="w-40 rounded-lg border border-input bg-background px-3 py-1.5 text-[11px] outline-none">
              {stores.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name}
                </option>
              ))}
            </select>
          )}
        </div>

        <div className="overflow-x-auto rounded-xl border border-border bg-card">
          <table className="w-full border-collapse">
            <thead>
              <tr className="border-b border-border bg-secondary/40">
                {["Customer", "Phone", "Credit Limit", "Outstanding", "Status", ""].map((h) => (
                  <th key={h} className="px-3 py-2 text-left text-[10px] font-bold uppercase tracking-wider text-muted-foreground">{h}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {list.map((c) => (
                <tr key={c.id} className="border-b border-border/50 hover:bg-secondary/30">
                  <td className="px-3 py-2.5">
                    <div className="text-xs font-bold">{c.name}</div>
                    <div className="text-[10px] text-muted-foreground">{c.id}</div>
                  </td>
                  <td className="px-3 py-2.5 text-[11px] text-muted-foreground">{c.phone}</td>
                  <td className="px-3 py-2.5 font-mono text-xs">{c.credit_limit > 0 ? fmtI(c.credit_limit) : "—"}</td>
                  <td className={`px-3 py-2.5 font-mono text-xs font-bold ${(c.outstanding || 0) > 0 ? "text-red-500" : "text-emerald-500"}`}>{fmtI(c.outstanding || 0)}</td>
                  <td className="px-3 py-2.5">
                    <span className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${(c.outstanding || 0) > 0 ? "bg-red-500/15 text-red-400" : "bg-emerald-500/15 text-emerald-400"}`}>
                      {(c.outstanding || 0) > 0 ? "Has Dues" : "Clear"}
                    </span>
                  </td>
                  <td className="px-3 py-2.5">
                    {(c.outstanding || 0) > 0 && (
                      <button onClick={() => setCollectCust(c)} className="rounded-lg border border-emerald-500/30 bg-emerald-500/10 px-2 py-1 text-[10px] font-bold text-emerald-400 hover:bg-emerald-500/20">
                        Collect
                      </button>
                    )}
                  </td>
                </tr>
              ))}
              {list.length === 0 && (
                <tr>
                  <td colSpan={6} className="p-8 text-center text-xs text-muted-foreground">No customers yet.</td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      {showAdd && (
        <AddCustomerDialog
          storeId={vs}
          onClose={() => setShowAdd(false)}
          onDone={() => {
            setShowAdd(false);
            qc.invalidateQueries({ queryKey: ["customers"] });
          }}
        />
      )}
      {collectCust && (
        <CollectDialog
          customer={collectCust}
          onClose={() => setCollectCust(null)}
          onDone={() => {
            setCollectCust(null);
            qc.invalidateQueries({ queryKey: ["customers"] });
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


const inputCls = "w-full rounded-lg border border-input bg-background px-3 py-2 text-xs outline-none focus:border-primary";

function AddCustomerDialog({ storeId, onClose, onDone }: { storeId: number; onClose: () => void; onDone: () => void }) {
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [creditLimit, setCreditLimit] = useState("");
  const [saving, setSaving] = useState(false);

  const submit = async () => {
    if (!name.trim()) return toast.error("Name is required");
    setSaving(true);
    try {
      const res = await createCustomer({ storeId, name: name.trim(), phone: phone.trim(), creditLimit: Number(creditLimit) || 0 });
      if (!res.ok) return toast.error(res.error);
      toast.success("Customer added");
      onDone();
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal size="sm" title="Add Customer" onClose={onClose}>
      <div className="space-y-3">
        <input value={name} onChange={(e) => setName(e.target.value)} placeholder="Customer name *" className={inputCls} />
        <input value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="Phone" inputMode="tel" className={inputCls} />
        <input value={creditLimit} onChange={(e) => setCreditLimit(e.target.value)} placeholder="Credit limit (GH₵)" type="number" min="0" className={inputCls} />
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

function CollectDialog({ customer, onClose, onDone }: { customer: Customer; onClose: () => void; onDone: () => void }) {
  const [amount, setAmount] = useState(String(customer.outstanding || 0));
  const [saving, setSaving] = useState(false);

  const submit = async () => {
    const amt = Number(amount);
    if (!amt || amt <= 0) return toast.error("Enter a valid amount");
    setSaving(true);
    try {
      const res = await collectCustomerPayment({ customerId: customer.id, amount: amt });
      if (!res.ok) return toast.error(res.error);
      toast.success(`Collected ${fmtI(amt)} from ${customer.name}`);
      onDone();
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal size="sm" title={`Collect — ${customer.name}`} onClose={onClose}>
      <p className="mb-3 text-xs text-muted-foreground">
        Outstanding: <span className="font-mono font-bold text-red-400">{fmtI(customer.outstanding || 0)}</span>
      </p>
      <label className="mb-4 block text-[10px] font-bold uppercase text-muted-foreground">
        Amount to collect
        <input type="number" min="0" value={amount} onChange={(e) => setAmount(e.target.value)} className={`mt-1 ${inputCls}`} />
      </label>
      <div className="flex justify-end gap-2">
        <Button size="sm" variant="outline" onClick={onClose}>
          Cancel
        </Button>
        <Button size="sm" onClick={submit} disabled={saving}>
          {saving ? <Loader2 size={12} className="animate-spin" /> : "Collect Payment"}
        </Button>
      </div>
    </Modal>
  );
}
