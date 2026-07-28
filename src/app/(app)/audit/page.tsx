"use client";

import { useState } from "react";
import { Search } from "lucide-react";
import { useAuditLog } from "@/lib/hooks";
import { PageHeader } from "@/components/app/page-header";

export default function AuditPage() {
  const auditQ = useAuditLog();
  const [q, setQ] = useState("");
  const log = auditQ.data ?? [];
  const filtered = log.filter((e) => !q || `${e.action} ${e.detail ?? ""}`.toLowerCase().includes(q.toLowerCase()));

  return (
    <div className="flex flex-col">
      <PageHeader title="Audit Log" subtitle="Track all system actions" />

      <div className="p-6">
        <div className="mb-3 flex items-center gap-2 rounded-lg border border-border px-2.5 py-1.5">
          <Search size={14} className="text-muted-foreground" />
          <input placeholder="Search audit log..." value={q} onChange={(e) => setQ(e.target.value)} className="flex-1 border-none bg-transparent text-xs outline-none" />
        </div>
        <div className="max-h-[640px] overflow-y-auto rounded-xl border border-border bg-card">
          {filtered.length === 0 ? (
            <div className="p-8 text-center text-xs text-muted-foreground">No audit entries.</div>
          ) : (
            filtered.slice(0, 200).map((e) => (
              <div key={e.id} className="flex items-start gap-2.5 border-b border-border/50 px-4 py-2">
                <div className="min-w-[130px] font-mono text-[10px] text-muted-foreground">{new Date(e.ts).toLocaleString()}</div>
                <div className="flex-1">
                  <div className="text-[11px] font-bold">{e.action}</div>
                  <div className="text-[11px] text-muted-foreground">{e.detail}</div>
                </div>
                <div className="text-[10px] text-muted-foreground">{e.user}</div>
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
}
