// ─── Derived analytics selectors (reused by Dashboard, Reports, Alerts) ───────

import type { Bill, Product, Store, DailyCash, Expense, BankDeposit, Return, StockReceipt } from "@/lib/types";

export type Period = "today" | "week" | "month";

export interface StockAlert {
  prod: Product;
  store: Store;
  qty: number;
  threshold: number;
  crit: boolean;
}

export interface StoreRankRow {
  store: Store;
  total: number;
  count: number;
  bills: Bill[];
}

function startOfPeriod(period: Period): string {
  const d = new Date();
  if (period === "today") {
    // keep today only
  } else if (period === "week") {
    d.setDate(d.getDate() - 6);
  } else {
    d.setDate(d.getDate() - 29);
  }
  return d.toISOString().split("T")[0];
}

const today = () => new Date().toISOString().split("T")[0];

/** Period → inclusive {from,to} date strings, for the aggregation RPCs. */
export function periodRange(period: Period): { from: string; to: string } {
  return { from: startOfPeriod(period), to: today() };
}

/** Non-voided bills whose date falls within the period. */
export function filterBills(bills: Bill[], period: Period): Bill[] {
  const from = startOfPeriod(period);
  const to = today();
  return bills.filter((b) => !b.voided && b.date >= from && b.date <= to);
}

export function grossProfit(bills: Bill[]): number {
  return bills.reduce(
    (s, b) => s + b.items.reduce((s2, i) => s2 + (i.price - i.cost) * i.qty, 0),
    0,
  );
}

export function revenue(bills: Bill[]): number {
  return bills.reduce((s, b) => s + b.total, 0);
}

export function outstanding(bills: Bill[]): number {
  return bills.reduce((s, b) => s + (b.bal || 0), 0);
}

/** Last-7-days revenue series for a set of bills. */
export function chart7(bills: Bill[]): { lbl: string; total: number; today: boolean }[] {
  const days: { lbl: string; total: number; today: boolean; key: string }[] = [];
  const t = today();
  for (let i = 6; i >= 0; i--) {
    const d = new Date();
    d.setDate(d.getDate() - i);
    const key = d.toISOString().split("T")[0];
    days.push({
      key,
      lbl: d.toLocaleDateString("en-GH", { weekday: "short" }),
      total: 0,
      today: key === t,
    });
  }
  const byDay = new Map(days.map((d) => [d.key, d]));
  bills.forEach((b) => {
    if (b.voided) return;
    const row = byDay.get(b.date);
    if (row) row.total += b.total;
  });
  return days.map(({ lbl, total, today }) => ({ lbl, total, today }));
}

export function topProducts(
  bills: Bill[],
): { name: string; rev: number; qty: number }[] {
  const m: Record<string, { rev: number; qty: number }> = {};
  bills.forEach((b) =>
    b.items.forEach((i) => {
      (m[i.name] ??= { rev: 0, qty: 0 });
      m[i.name].rev += i.lineEx;
      m[i.name].qty += i.qty;
    }),
  );
  return Object.entries(m)
    .map(([name, v]) => ({ name, ...v }))
    .sort((a, b) => b.rev - a.rev);
}

export function storeRanking(
  salesByStore: Record<number, Bill[]>,
  stores: Store[],
  period: Period,
): StoreRankRow[] {
  return stores
    .map((store) => {
      const bills = filterBills(salesByStore[store.id] ?? [], period);
      return {
        store,
        bills,
        total: revenue(bills),
        count: bills.length,
      };
    })
    .sort((a, b) => b.total - a.total);
}

/**
 * Low-stock alerts. Effective threshold = per-store override, else product default.
 * Critical when at/below half the threshold (or zero).
 */
export interface TruckDelivery {
  key: string;
  waybill: string;
  truck: string;
  date: string;
  storeNames: string[];
  items: { name: string; qty: number; unit: string }[];
  totalUnits: number;
  receiptCount: number;
}

/**
 * Collapse stock receipts into unique truck deliveries. A single truck that
 * drops at several stores files one receipt per store with the *same* waybill +
 * truck number + date, so we group on that key — the truck is counted once and
 * the delivery lists every destination store.
 */
export function dedupeDeliveries(receiptsByStore: Record<number, StockReceipt[]>, stores: Store[]): TruckDelivery[] {
  const map = new Map<string, TruckDelivery & { itemMap: Record<string, { name: string; qty: number; unit: string }> }>();
  for (const [sidStr, receipts] of Object.entries(receiptsByStore)) {
    const storeName = stores.find((s) => s.id === Number(sidStr))?.name ?? `Store ${sidStr}`;
    for (const r of receipts) {
      if (!r.waybill && !r.truck) continue; // only receipts with a truck/waybill are deliveries
      const key = `${(r.waybill ?? "").trim().toLowerCase()}|${(r.truck ?? "").trim().toLowerCase()}|${r.date}`;
      let d = map.get(key);
      if (!d) {
        d = { key, waybill: r.waybill || "—", truck: r.truck || "—", date: r.date, storeNames: [], items: [], totalUnits: 0, receiptCount: 0, itemMap: {} };
        map.set(key, d);
      }
      if (!d.storeNames.includes(storeName)) d.storeNames.push(storeName);
      if (r.date > d.date) d.date = r.date;
      d.receiptCount++;
      for (const it of r.items) {
        (d.itemMap[it.pid] ??= { name: it.name, qty: 0, unit: it.unit }).qty += it.qty;
        d.totalUnits += it.qty;
      }
    }
  }
  return Array.from(map.values())
    .map(({ itemMap, ...d }) => ({ ...d, items: Object.values(itemMap) }))
    .sort((a, b) => b.date.localeCompare(a.date));
}

export interface DailyCashRow {
  date: string;
  openingCash: number;
  sales: number;
  expenses: number;
  deposits: number;
  returns: number;
  closingCash: number;
}

/**
 * Canonical cash-in-store calculation — the single source of truth used by the
 * Financials cash tab, the Financials export, and Admin Financials.
 * closing = opening + sales − expenses − deposits − returns.
 */
export function computeDailyCash(
  storeId: number,
  date: string,
  dailyCash: DailyCash[],
  storeSales: Bill[],
  storeExpenses: Expense[],
  deposits: BankDeposit[],
  returns: Return[],
): DailyCashRow {
  const openingCash = dailyCash.find((d) => d.storeId === storeId && d.date === date)?.openingCash ?? 0;
  const sales = storeSales.filter((b) => !b.voided && b.date === date).reduce((s, b) => s + b.total, 0);
  const expenses = storeExpenses.filter((e) => e.date === date).reduce((s, e) => s + Number(e.amount), 0);
  const dep = deposits.filter((d) => d.storeId === storeId && d.depositDate === date).reduce((s, d) => s + Number(d.amount), 0);
  const ret = returns.filter((r) => r.storeId === storeId && r.date === date).reduce((s, r) => s + Number(r.total || 0), 0);
  return {
    date,
    openingCash,
    sales,
    expenses,
    deposits: dep,
    returns: ret,
    closingCash: openingCash + sales - expenses - dep - ret,
  };
}

export function computeAlerts(
  products: Product[],
  inventory: Record<number, Record<string, number>>,
  thresholds: Record<number, Record<string, number>>,
  stores: Store[],
  scopeStoreId?: number,
): StockAlert[] {
  const alerts: StockAlert[] = [];
  const scoped = scopeStoreId ? stores.filter((s) => s.id === scopeStoreId) : stores;
  for (const store of scoped) {
    const inv = inventory[store.id] ?? {};
    const th = thresholds[store.id] ?? {};
    for (const prod of products) {
      const qty = inv[prod.id] ?? 0;
      const threshold = th[prod.id] ?? prod.low_stock ?? 0;
      if (threshold > 0 && qty <= threshold) {
        alerts.push({
          prod,
          store,
          qty,
          threshold,
          crit: qty === 0 || qty <= Math.floor(threshold / 2),
        });
      }
    }
  }
  return alerts.sort((a, b) => a.qty - b.qty);
}
