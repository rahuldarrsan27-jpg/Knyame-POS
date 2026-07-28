// ─── Supabase data-access layer ───────────────────────────────────────────────
// Ported from the original src/lib/supabase-api.ts. Every function takes a typed
// Supabase client so the same code works from client components (browser client)
// and server actions / RSC (server client). RLS is enforced by the backend.

import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database, TablesUpdate } from "@/lib/database.types";
import type {
  AppUser,
  Store,
  Product,
  Bill,
  Customer,
  PurchaseOrder,
  StockReceipt,
  Transfer,
  TransferRequest,
  Expense,
  Shift,
  AuditEntry,
  DraftBill,
  BankDeposit,
  DailyCash,
  SaleEditRequest,
  Return,
  ActiveSession,
  LoginRecord,
} from "@/lib/types";

export type Db = SupabaseClient<Database>;

// ─── AUTH / PROFILE ───────────────────────────────────────────────────────────

export async function getProfile(db: Db, userId: string): Promise<AppUser> {
  const { data, error } = await db
    .from("app_users")
    .select("*, stores(*)")
    .eq("id", userId)
    .single();
  if (error) throw error;
  return data as unknown as AppUser;
}

// ─── APP USERS ────────────────────────────────────────────────────────────

export const appUsersApi = {
  getAll: async (db: Db): Promise<AppUser[]> => {
    const { data, error } = await db.from("app_users").select("*").order("name");
    if (error) throw error;
    return (data ?? []) as AppUser[];
  },
  updateNameViaEdgeFunction: async (db: Db, userId: string, newName: string, newInitials: string) => {
    const { data, error } = await db.functions.invoke("manage-user", {
      body: { action: "update_name", user_id: userId, new_name: newName, new_initials: newInitials },
    });
    if (error) throw error;
    if ((data as { error?: string })?.error) throw new Error((data as { error: string }).error);
    return data;
  },
  resetPasswordViaEdgeFunction: async (db: Db, userId: string, newPassword: string) => {
    const { data, error } = await db.functions.invoke("manage-user", {
      body: { action: "reset_password", user_id: userId, new_password: newPassword },
    });
    if (error) throw error;
    if ((data as { error?: string })?.error) throw new Error((data as { error: string }).error);
    return data;
  },
};

// ─── STORES ─────────────────────────────────────────────────────────────────

export const storesApi = {
  getAll: async (db: Db): Promise<Store[]> => {
    const { data, error } = await db.from("stores").select("*").order("id");
    if (error) throw error;
    return data as Store[];
  },
};

// ─── PRODUCTS ─────────────────────────────────────────────────────────────────

export const productsApi = {
  getAll: async (db: Db): Promise<Product[]> => {
    const { data, error } = await db.from("products").select("*").order("cat").order("name");
    if (error) throw error;
    return (data ?? []) as Product[];
  },
  updatePrice: async (
    db: Db,
    productId: string,
    price: number,
    cost: number,
    piece_price?: number | null,
  ) => {
    const updates: TablesUpdate<"products"> = { price, cost };
    if (piece_price !== undefined) updates.piece_price = piece_price;
    const { error } = await db.from("products").update(updates).eq("id", productId);
    if (error) throw error;
  },
  updateProduct: async (
    db: Db,
    productId: string,
    updates: Partial<{ name: string; price: number; cost: number; unit: string }>,
  ) => {
    const { error } = await db.from("products").update(updates).eq("id", productId);
    if (error) throw error;
  },
};

// ─── INVENTORY ────────────────────────────────────────────────────────────────

export const inventoryApi = {
  getAll: async (db: Db): Promise<Record<number, Record<string, number>>> => {
    const { data, error } = await db.from("inventory").select("store_id, product_id, qty");
    if (error) throw error;
    const map: Record<number, Record<string, number>> = {};
    (data ?? []).forEach((r) => {
      (map[r.store_id] ??= {})[r.product_id] = r.qty;
    });
    return map;
  },
  setQty: async (db: Db, storeId: number, productId: string, qty: number) => {
    const { error } = await db
      .from("inventory")
      .upsert({ store_id: storeId, product_id: productId, qty }, { onConflict: "store_id,product_id" });
    if (error) throw error;
  },
  adjustQty: async (db: Db, storeId: number, productId: string, delta: number) => {
    const { data: current } = await db
      .from("inventory")
      .select("qty")
      .eq("store_id", storeId)
      .eq("product_id", productId)
      .single();
    const newQty = Math.max(0, (current?.qty ?? 0) + delta);
    await inventoryApi.setQty(db, storeId, productId, newQty);
    return newQty;
  },
  getThresholds: async (db: Db): Promise<Record<number, Record<string, number>>> => {
    const { data, error } = await db.from("low_stock_levels").select("*");
    if (error) throw error;
    const map: Record<number, Record<string, number>> = {};
    (data ?? []).forEach((r) => {
      (map[r.store_id] ??= {})[r.product_id] = r.threshold;
    });
    return map;
  },
};

// ─── CUSTOMERS ────────────────────────────────────────────────────────────────

export const customersApi = {
  getAll: async (db: Db): Promise<Record<number, Customer[]>> => {
    const { data, error } = await db.from("customers").select("*").order("name");
    if (error) throw error;
    const map: Record<number, Customer[]> = {};
    (data ?? []).forEach((c) => {
      (map[c.store_id] ??= []).push(c as Customer);
    });
    return map;
  },
};

// ─── INVOICES ─────────────────────────────────────────────────────────────────

type InvoiceRow = Database["public"]["Tables"]["invoices"]["Row"] & {
  invoice_items?: Database["public"]["Tables"]["invoice_items"]["Row"][];
};

export function normalizeBill(b: InvoiceRow): Bill {
  return {
    id: b.id,
    date: b.date,
    cid: b.customer_id,
    cname: b.customer_name,
    items: (b.invoice_items ?? []).map((i) => ({
      pid: i.product_id,
      name: i.product_name,
      qty: i.qty,
      price: i.unit_price,
      cost: i.unit_cost,
      unit: i.unit,
      iDisc: i.item_disc,
      lineEx: i.line_ex_vat,
      lineVat: i.line_vat,
      line: i.line_total,
    })),
    totalEx: b.total_ex_vat,
    totalVat: b.total_vat,
    total: b.total,
    paid: b.paid,
    bal: b.balance,
    billDisc: b.bill_disc,
    mode: b.pay_mode,
    status: b.status,
    vatApplied: b.vat_applied,
    voided: b.voided,
    voidedAt: b.voided_at,
    isCorrection: b.is_correction ?? false,
    correctionOf: b.correction_of,
    storeId: b.store_id,
  };
}

export const invoicesApi = {
  nextId: async (db: Db, storeCode: string): Promise<string> => {
    const { data, error } = await db.rpc("next_invoice_id", { p_store_code: storeCode });
    if (error) throw error;
    return data as string;
  },
  getAll: async (db: Db, from?: string, to?: string): Promise<Record<number, Bill[]>> => {
    let q = db
      .from("invoices")
      .select("*, invoice_items(*)")
      .order("created_at", { ascending: false })
      .limit(5000);
    if (from) q = q.gte("date", from);
    if (to) q = q.lte("date", to);
    const { data, error } = await q;
    if (error) throw error;
    const map: Record<number, Bill[]> = {};
    (data ?? []).forEach((b) => {
      (map[b.store_id] ??= []).push(normalizeBill(b as InvoiceRow));
    });
    return map;
  },
};

// ─── ANALYTICS (server-side aggregation via SQL RPCs) ─────────────────────────
// These push the heavy reduce work into Postgres and return only summary rows,
// so the browser never pulls the whole ledger just to render a dashboard.

export interface DashboardSummary {
  revenue: number;
  grossProfit: number;
  cogs: number;
  invoiceCount: number;
  outstanding: number;
  creditCount: number;
  totalExpenses: number;
}
export interface DailyCashAgg {
  storeId: number;
  date: string;
  openingCash: number;
  sales: number;
  expenses: number;
  deposits: number;
  returns: number;
}

export const analyticsApi = {
  dashboardSummary: async (db: Db, from: string, to: string, storeId?: number | null): Promise<DashboardSummary> => {
    const { data, error } = await db.rpc("dashboard_summary", { p_from: from, p_to: to, p_store_id: storeId ?? null });
    if (error) throw error;
    const row = (data ?? [])[0];
    return {
      revenue: Number(row?.revenue ?? 0),
      grossProfit: Number(row?.gross_profit ?? 0),
      cogs: Number(row?.cogs ?? 0),
      invoiceCount: Number(row?.invoice_count ?? 0),
      outstanding: Number(row?.outstanding ?? 0),
      creditCount: Number(row?.credit_count ?? 0),
      totalExpenses: Number(row?.total_expenses ?? 0),
    };
  },
  revenueSeries: async (db: Db, days: number, storeId?: number | null): Promise<{ day: string; total: number }[]> => {
    const { data, error } = await db.rpc("revenue_series", { p_days: days, p_store_id: storeId ?? null });
    if (error) throw error;
    return (data ?? []).map((d) => ({ day: d.day, total: Number(d.total) }));
  },
  topProducts: async (db: Db, from: string, to: string, limit = 7, storeId?: number | null): Promise<{ name: string; qty: number; rev: number }[]> => {
    const { data, error } = await db.rpc("top_products", { p_from: from, p_to: to, p_limit: limit, p_store_id: storeId ?? null });
    if (error) throw error;
    return (data ?? []).map((d) => ({ name: d.product_name, qty: Number(d.qty), rev: Number(d.revenue) }));
  },
  paymentModes: async (db: Db, from: string, to: string, storeId?: number | null): Promise<{ mode: string; value: number }[]> => {
    const { data, error } = await db.rpc("payment_modes", { p_from: from, p_to: to, p_store_id: storeId ?? null });
    if (error) throw error;
    return (data ?? []).map((d) => ({ mode: d.pay_mode, value: Number(d.total) }));
  },
  storeRanking: async (db: Db, from: string, to: string): Promise<Record<number, { total: number; count: number }>> => {
    const { data, error } = await db.rpc("store_ranking", { p_from: from, p_to: to });
    if (error) throw error;
    const map: Record<number, { total: number; count: number }> = {};
    (data ?? []).forEach((r) => (map[r.store_id] = { total: Number(r.total), count: Number(r.invoice_count) }));
    return map;
  },
  dailyCashRange: async (db: Db, from: string, to: string, storeId?: number | null): Promise<DailyCashAgg[]> => {
    const { data, error } = await db.rpc("daily_cash_range", { p_from: from, p_to: to, p_store_id: storeId ?? null });
    if (error) throw error;
    return (data ?? []).map((d) => ({
      storeId: d.store_id,
      date: d.date,
      openingCash: Number(d.opening_cash),
      sales: Number(d.sales),
      expenses: Number(d.expenses),
      deposits: Number(d.deposits),
      returns: Number(d.returns_total),
    }));
  },
};

// ─── PURCHASE ORDERS ──────────────────────────────────────────────────────────

export const poApi = {
  getAll: async (db: Db): Promise<PurchaseOrder[]> => {
    const { data, error } = await db
      .from("purchase_orders")
      .select("*, po_items(*)")
      .order("created_at", { ascending: false });
    if (error) throw error;
    return (data ?? []).map((po) => ({
      id: po.id,
      sid: po.store_id,
      supName: po.supplier_name,
      date: po.date,
      total: po.total,
      status: po.status,
      items: (po.po_items ?? []).map((i) => ({
        pid: i.product_id,
        name: i.product_name,
        qty: i.qty,
        cost: i.unit_cost,
        line: i.line_total,
      })),
    }));
  },
};

// ─── STOCK RECEIPTS ───────────────────────────────────────────────────────────

export const stockReceiptsApi = {
  getAll: async (db: Db): Promise<Record<number, StockReceipt[]>> => {
    const { data, error } = await db
      .from("stock_receipts")
      .select("*, stock_receipt_items(*)")
      .order("created_at", { ascending: false });
    if (error) throw error;
    const map: Record<number, StockReceipt[]> = {};
    (data ?? []).forEach((r) => {
      (map[r.store_id] ??= []).push({
        id: r.id,
        sid: r.store_id,
        date: r.date,
        waybill: r.waybill,
        truck: r.truck,
        recordedBy: r.recorded_by,
        items: (r.stock_receipt_items ?? []).map((i) => ({
          pid: i.product_id,
          name: i.product_name,
          qty: i.qty,
          unit: i.unit,
        })),
      });
    });
    return map;
  },
};

// ─── STOCK TRANSFERS (legacy) ─────────────────────────────────────────────────

export const transfersApi = {
  getAll: async (db: Db): Promise<Transfer[]> => {
    const { data, error } = await db
      .from("stock_transfers")
      .select("*")
      .order("created_at", { ascending: false });
    if (error) throw error;
    return (data ?? []).map((t) => ({
      id: t.id,
      fromSid: t.from_store,
      toSid: t.to_store,
      pid: t.product_id,
      name: t.product_name,
      qty: t.qty,
      note: t.note,
      by: t.transferred_by,
      date: t.date,
    }));
  },
};

// ─── TRANSFER REQUESTS (3-step workflow) ──────────────────────────────────────

export const transferRequestsApi = {
  getAll: async (db: Db): Promise<TransferRequest[]> => {
    const { data, error } = await db
      .from("transfer_requests")
      .select("*, transfer_request_items(*)")
      .order("created_at", { ascending: false });
    if (error) throw error;
    return (data ?? []).map((r) => ({
      id: r.id,
      requestingStore: r.requesting_store,
      sourceStore: r.source_store,
      status: r.status,
      requestedBy: r.requested_by,
      approvedAt: r.approved_at,
      receivedAt: r.received_at,
      rejectionReason: r.rejection_reason,
      createdAt: r.created_at,
      items: (r.transfer_request_items ?? []).map((i) => ({
        id: i.id,
        productId: i.product_id,
        productName: i.product_name,
        qty: i.qty,
        unit: i.unit,
      })),
    }));
  },
};

// ─── EXPENSES ─────────────────────────────────────────────────────────────────

export const expensesApi = {
  getAll: async (db: Db): Promise<Record<number, Expense[]>> => {
    const { data, error } = await db.from("expenses").select("*").order("date", { ascending: false });
    if (error) throw error;
    const map: Record<number, Expense[]> = {};
    (data ?? []).forEach((e) => {
      (map[e.store_id] ??= []).push({
        id: e.id,
        sid: e.store_id,
        date: e.date,
        cat: e.category,
        amount: e.amount,
        desc: e.description,
        by: e.recorded_by,
      });
    });
    return map;
  },
};

// ─── SHIFTS ───────────────────────────────────────────────────────────────────

export const shiftsApi = {
  getActive: async (db: Db): Promise<Record<number, Shift>> => {
    const { data, error } = await db.from("shifts").select("*").is("closed_at", null);
    if (error) throw error;
    const map: Record<number, Shift> = {};
    (data ?? []).forEach((s) => {
      map[s.store_id] = {
        open: s.opened_at,
        openCash: s.open_cash,
        close: s.closed_at,
        closeCash: s.close_cash,
        by: s.opened_by,
        dbId: s.id,
      };
    });
    return map;
  },
};

// ─── GHOST STOCK ──────────────────────────────────────────────────────────────

export const ghostStockApi = {
  getAll: async (db: Db) => {
    const { data, error } = await db
      .from("ghost_stock")
      .select("*")
      .order("recorded_at", { ascending: false })
      .limit(500);
    if (error) throw error;
    return data ?? [];
  },
  record: async (
    db: Db,
    entries: {
      store_id: number;
      shift_id: string;
      product_id: string;
      expected_qty: number;
      physical_count: number;
      ghost_qty: number;
      recorded_by: string;
    }[],
  ) => {
    if (entries.length === 0) return;
    const { error } = await db.from("ghost_stock").insert(entries);
    if (error) throw error;
  },
};

// ─── DAILY CASH ───────────────────────────────────────────────────────────────

export const dailyCashApi = {
  getAll: async (db: Db): Promise<DailyCash[]> => {
    const { data, error } = await db
      .from("daily_cash")
      .select("*")
      .order("date", { ascending: false })
      .limit(365);
    if (error) throw error;
    return (data ?? []).map((d) => ({
      storeId: d.store_id,
      date: d.date,
      openingCash: d.opening_cash,
      totalSales: d.total_sales,
      totalExpenses: d.total_expenses,
      closingCash: d.closing_cash,
    }));
  },
  upsert: async (
    db: Db,
    record: {
      store_id: number;
      date: string;
      opening_cash: number;
      total_sales: number;
      total_expenses: number;
      closing_cash: number;
    },
  ) => {
    const { error } = await db.from("daily_cash").upsert(record, { onConflict: "store_id,date" });
    if (error) throw error;
  },
  setOpeningCash: async (db: Db, storeId: number, date: string, openingCash: number) => {
    const { error } = await db.from("daily_cash").upsert(
      { store_id: storeId, date, opening_cash: openingCash, total_sales: 0, total_expenses: 0, closing_cash: openingCash },
      { onConflict: "store_id,date" },
    );
    if (error) throw error;
  },
};

// ─── BANK DEPOSITS ────────────────────────────────────────────────────────────

export const bankDepositsApi = {
  getAll: async (db: Db): Promise<BankDeposit[]> => {
    const { data, error } = await db
      .from("bank_deposits")
      .select("*")
      .order("created_at", { ascending: false })
      .limit(500);
    if (error) throw error;
    return (data ?? []).map((d) => ({
      id: d.id,
      storeId: d.store_id,
      amount: d.amount,
      depositDate: d.deposit_date,
      depositTime: d.deposit_time,
      dayOfWeek: d.day_of_week ?? "",
      personnelName: d.personnel_name,
      notes: d.notes,
      recordedBy: d.recorded_by,
      createdAt: d.created_at,
    }));
  },
  remove: async (db: Db, id: string) => {
    const { error } = await db.from("bank_deposits").delete().eq("id", id);
    if (error) throw error;
  },
};

// ─── SALE EDIT REQUESTS ───────────────────────────────────────────────────────

export const saleEditRequestsApi = {
  getAll: async (db: Db): Promise<SaleEditRequest[]> => {
    const { data, error } = await db
      .from("sale_edit_requests")
      .select("*")
      .order("created_at", { ascending: false });
    if (error) throw error;
    return (data ?? []).map((r) => ({
      id: r.id,
      saleId: r.sale_id,
      storeId: r.store_id,
      requestedBy: r.requested_by,
      originalData: r.original_data,
      requestedData: r.requested_data,
      reason: r.reason,
      status: r.status,
      reviewedBy: r.reviewed_by,
      reviewNote: r.review_note,
      createdAt: r.created_at,
      reviewedAt: r.reviewed_at,
    }));
  },
  create: async (
    db: Db,
    req: {
      sale_id: string;
      store_id: number;
      requested_by: string;
      original_data: unknown;
      requested_data: unknown;
      reason: string;
    },
  ) => {
    const { error } = await db.from("sale_edit_requests").insert({
      sale_id: req.sale_id,
      store_id: req.store_id,
      requested_by: req.requested_by,
      original_data: req.original_data as never,
      requested_data: req.requested_data as never,
      reason: req.reason,
      status: "PENDING",
    });
    if (error) throw error;
  },
  approveViaEdgeFunction: async (db: Db, editRequestId: string, adminName: string, newInvoiceId: string) => {
    const { data, error } = await db.functions.invoke("approve-sale-edit", {
      body: { edit_request_id: editRequestId, admin_name: adminName, new_invoice_id: newInvoiceId },
    });
    if (error) throw error;
    return data;
  },
};

// ─── AUDIT LOGS ───────────────────────────────────────────────────────────────

export const adminAuditApi = {
  log: async (db: Db, actionType: string, performedBy: string, targetId: string, oldValue: unknown, newValue: unknown) => {
    await db.from("admin_audit_log").insert({
      action_type: actionType,
      performed_by: performedBy,
      target_id: targetId,
      old_value: oldValue as never,
      new_value: newValue as never,
    });
  },
  getAll: async (db: Db) => {
    const { data, error } = await db
      .from("admin_audit_log")
      .select("*")
      .order("created_at", { ascending: false })
      .limit(200);
    if (error) throw error;
    return data ?? [];
  },
};

export const auditApi = {
  getAll: async (db: Db): Promise<AuditEntry[]> => {
    const { data, error } = await db.from("audit_log").select("*").order("created_at", { ascending: false }).limit(500);
    if (error) throw error;
    return (data ?? []).map((e) => ({
      id: e.id,
      ts: e.created_at,
      action: e.action,
      detail: e.detail,
      user: e.user_name,
      storeId: e.store_id,
    }));
  },
  add: (db: Db, action: string, detail: string, userName: string, storeId: number) => {
    void db
      .from("audit_log")
      .insert({ action, detail, user_name: userName, store_id: storeId })
      .then(({ error }) => {
        if (error) console.warn("Audit log error:", error);
      });
  },
};

// ─── DRAFT BILLS ──────────────────────────────────────────────────────────────

export const draftsApi = {
  getAll: async (db: Db): Promise<Record<number, DraftBill[]>> => {
    const { data, error } = await db.from("draft_bills").select("*").order("created_at");
    if (error) throw error;
    const map: Record<number, DraftBill[]> = {};
    (data ?? []).forEach((d) => {
      (map[d.store_id] ??= []).push({ id: d.id, cname: d.customer_name, items: d.items, total: d.total });
    });
    return map;
  },
  save: async (db: Db, draft: { id: string; storeId: number; cname: string | null; items: unknown; total: number }) => {
    const { error } = await db.from("draft_bills").insert({
      id: draft.id,
      store_id: draft.storeId,
      customer_name: draft.cname,
      items: draft.items as never,
      total: draft.total,
    });
    if (error) throw error;
  },
  delete: async (db: Db, draftId: string) => {
    const { error } = await db.from("draft_bills").delete().eq("id", draftId);
    if (error) throw error;
  },
};

// ─── RETURNS ──────────────────────────────────────────────────────────────────

export const returnsApi = {
  getAll: async (db: Db, storeId?: number): Promise<Return[]> => {
    let q = db.from("returns").select("*").order("created_at", { ascending: false });
    if (storeId) q = q.eq("store_id", storeId);
    const { data, error } = await q;
    if (error) throw error;
    return (data ?? []).map((r) => ({
      id: r.id,
      storeId: r.store_id,
      date: r.date,
      invoiceId: r.invoice_id,
      customerName: r.customer_name,
      items: r.items,
      total: r.total,
      reason: r.reason,
      processedBy: r.processed_by,
    }));
  },
  create: async (
    db: Db,
    ret: {
      id: string;
      storeId: number;
      date: string;
      invoiceId: string | null;
      customerName: string;
      items: unknown;
      total: number;
      reason: string | null;
      processedBy: string | null;
    },
  ) => {
    const { error } = await db.from("returns").insert({
      id: ret.id,
      store_id: ret.storeId,
      date: ret.date,
      invoice_id: ret.invoiceId,
      customer_name: ret.customerName,
      items: ret.items as never,
      total: ret.total,
      reason: ret.reason,
      processed_by: ret.processedBy,
    });
    if (error) throw error;
  },
};

// ─── SESSIONS ─────────────────────────────────────────────────────────────────

export const sessionsApi = {
  getAllSessions: async (db: Db): Promise<ActiveSession[]> => {
    const { data, error } = await db
      .from("active_sessions")
      .select("*")
      .order("logged_in_at", { ascending: false });
    if (error) throw error;
    return (data ?? []) as ActiveSession[];
  },
  getLoginRecords: async (db: Db): Promise<LoginRecord[]> => {
    const { data, error } = await db
      .from("login_records")
      .select("*")
      .order("created_at", { ascending: false })
      .limit(200);
    if (error) throw error;
    return (data ?? []) as LoginRecord[];
  },
};
