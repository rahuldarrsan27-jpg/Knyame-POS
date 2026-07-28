// ─── WhatsApp message builders (ported from the original) ─────────────────────

import type { Bill } from "@/lib/types";

const money = (n: number) =>
  `GHS ${Number(n || 0).toLocaleString("en-GH", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

export function buildInvoiceWhatsApp(bill: Bill, storeName: string): string {
  const items = bill.items.map((i) => `- ${i.qty} ${i.unit} ${i.name}: ${money(i.lineEx)}`).join("\n");
  const itemDiscTotal = bill.items.reduce((s, i) => s + (i.iDisc || 0), 0);
  const totalDiscount = itemDiscTotal + (bill.billDisc || 0);
  const lines = [
    "KNyame Group - Invoice",
    `${storeName} Branch`,
    `Invoice: ${bill.id}`,
    `Date: ${bill.date}`,
    `Customer: ${bill.cname}`,
    `Payment: ${bill.mode}`,
    "",
    "Items:",
    items,
    "",
    `Subtotal: ${money(bill.totalEx + (totalDiscount > 0 ? totalDiscount : 0))}`,
  ];
  if (totalDiscount > 0) lines.push(`Discount: -${money(totalDiscount)}`);
  if (bill.vatApplied) lines.push(`VAT (21%): ${money(bill.totalVat)}`);
  lines.push(`TOTAL: ${money(bill.total)}`);
  if (bill.bal > 0) lines.push(`Balance Due: ${money(bill.bal)}`);
  lines.push("", "Thank you for your business.");
  return lines.join("\n");
}

export function buildReportSummaryWhatsApp(storeName: string, period: string, dateLabel: string, bills: Bill[]): string {
  const active = bills.filter((b) => !b.voided);
  const rev = active.reduce((s, b) => s + b.total, 0);
  const paid = active.reduce((s, b) => s + b.paid, 0);
  const outstandingAmt = rev - paid;
  const byMode: Record<string, number> = {};
  active.forEach((b) => {
    byMode[b.mode] = (byMode[b.mode] || 0) + (b.mode === "Credit" ? b.total : b.paid);
  });
  const modeLines = Object.entries(byMode).map(([m, v]) => `- ${m}: ${money(v)}`).join("\n") || "- None";
  return [
    "KNyame Group - Sales Report",
    `Branch: ${storeName}`,
    `Period: ${period}${dateLabel ? ` (${dateLabel})` : ""}`,
    "",
    `Total Revenue: ${money(rev)}`,
    `Invoices: ${active.length}`,
    `Collected: ${money(paid)}`,
    `Outstanding: ${money(outstandingAmt)}`,
    "",
    "Payment Channels:",
    modeLines,
    "",
    "- KNyame Group",
  ].join("\n");
}
