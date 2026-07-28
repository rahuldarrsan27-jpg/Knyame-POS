"use client";

import { useEffect, useRef } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { useDb } from "@/lib/hooks";
import { useStore } from "@/lib/store-context";

/**
 * Subscribes to Supabase Postgres changes and invalidates the matching TanStack
 * Query caches so every branch/device sees updates live.
 *
 * Two efficiency measures over the naive "invalidate everything on every event":
 *  1. Single-store users (staff) get a server-side `store_id` filter, so they
 *     only receive events for their own branch instead of the whole company.
 *  2. Events are coalesced over a short window and flushed once, so a burst
 *     (e.g. a checkout writing invoice + inventory + customer rows) triggers one
 *     invalidation pass rather than a refetch storm.
 *
 * `invoice_items` is intentionally not subscribed: every item write is paired
 * with an `invoices` row change (insert on checkout, `voided`/correction on
 * edits), which already covers the invoice + aggregation caches.
 */
const TABLE_KEYS: Record<string, string[]> = {
  inventory: ["inventory"],
  invoices: ["invoices", "agg"],
  shifts: ["shifts"],
  customers: ["customers"],
  expenses: ["expenses", "agg"],
  products: ["products"],
  transfer_requests: ["transferRequests"],
  purchase_orders: ["purchaseOrders"],
  stock_receipts: ["stockReceipts", "inventory"],
  returns: ["returns", "agg"],
  bank_deposits: ["bankDeposits", "agg"],
  daily_cash: ["dailyCash", "agg"],
  low_stock_levels: ["thresholds"],
  sale_edit_requests: ["saleEditRequests"],
  audit_log: ["auditLog"],
};

// Tables carrying a plain `store_id` we can filter on for single-store users.
const STORE_SCOPED = new Set([
  "inventory", "invoices", "shifts", "customers", "expenses",
  "stock_receipts", "returns", "bank_deposits", "daily_cash",
  "low_stock_levels", "sale_edit_requests",
]);

export function RealtimeSync() {
  const db = useDb();
  const qc = useQueryClient();
  const { sid, canSwitchStores } = useStore();
  const pending = useRef<Set<string>>(new Set());
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    const scopeToStore = !canSwitchStores; // staff only ever act within one branch

    const flush = () => {
      const keys = Array.from(pending.current);
      pending.current.clear();
      timer.current = null;
      for (const k of keys) qc.invalidateQueries({ queryKey: [k] });
    };
    const schedule = (table: string) => {
      for (const k of TABLE_KEYS[table]) pending.current.add(k);
      if (!timer.current) timer.current = setTimeout(flush, 350);
    };

    const channel = db.channel("knyame-realtime");
    for (const table of Object.keys(TABLE_KEYS)) {
      const filter = scopeToStore && STORE_SCOPED.has(table) ? `store_id=eq.${sid}` : undefined;
      channel.on(
        "postgres_changes",
        { event: "*", schema: "public", table, ...(filter ? { filter } : {}) },
        () => schedule(table),
      );
    }
    channel.subscribe();

    return () => {
      if (timer.current) clearTimeout(timer.current);
      db.removeChannel(channel);
    };
  }, [db, qc, sid, canSwitchStores]);

  return null;
}
