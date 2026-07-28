// ─── Formatting & export helpers (ported 1:1) ────────────────────────────────

/** Currency with 2 decimals, e.g. "GH₵ 1,250.00". */
export function fmt(n: number): string {
  return (
    "GH₵ " +
    Number(n || 0).toLocaleString("en-GH", {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    })
  );
}

/** Currency with no decimals, e.g. "GH₵ 1,250". */
export function fmtI(n: number): string {
  return (
    "GH₵ " +
    Number(n || 0).toLocaleString("en-GH", {
      minimumFractionDigits: 0,
      maximumFractionDigits: 0,
    })
  );
}

/** Today as YYYY-MM-DD. */
export function toDay(): string {
  return new Date().toISOString().split("T")[0];
}

/** N days ago as YYYY-MM-DD. */
export function dAgo(n: number): string {
  const d = new Date();
  d.setDate(d.getDate() - n);
  return d.toISOString().split("T")[0];
}

// ─── CSV ──────────────────────────────────────────────────────────────────────

export function toCSV(rows: unknown[][], headers: string[]): string {
  const esc = (v: unknown) => `"${String(v ?? "").replace(/"/g, '""')}"`;
  return [
    headers.map(esc).join(","),
    ...rows.map((r) => headers.map((_, i) => esc(r[i])).join(",")),
  ].join("\n");
}

export function downloadCSV(filename: string, csv: string): void {
  const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

// ─── WhatsApp ───────────────────────────────────────────────────────────────

export function shareWhatsApp(text: string, number = ""): void {
  const encoded = encodeURIComponent(text);
  const url = number
    ? `https://wa.me/${number}?text=${encoded}`
    : `https://wa.me/?text=${encoded}`;
  window.open(url, "_blank");
}
