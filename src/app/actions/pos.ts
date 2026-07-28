"use server";

import { z } from "zod";
import { createClient } from "@/lib/supabase/server";

// Raw line item — the client sends what was sold, never the derived money totals.
const SaleItemSchema = z.object({
  pid: z.string().min(1),
  qty: z.number().int().positive(),
  unit: z.string().min(1),
  unitPrice: z.number().nonnegative(),
  itemDisc: z.number().nonnegative().default(0),
});

const CreateSaleSchema = z.object({
  storeId: z.number().int().positive(),
  storeCode: z.string().min(1),
  customerId: z.string().nullable(),
  customerName: z.string().min(1),
  customerPhone: z.string().nullable().optional(),
  items: z.array(SaleItemSchema).min(1),
  billDisc: z.number().nonnegative().default(0),
  payMode: z.string().min(1),
  paid: z.number().nonnegative().default(0),
  vatApplied: z.boolean(),
});

export type CreateSaleInput = z.input<typeof CreateSaleSchema>;
export type SaleItemInput = z.input<typeof SaleItemSchema>;

export interface CreateSaleResult {
  ok: boolean;
  invoiceId?: string;
  error?: string;
}

/**
 * Checkout via the atomic `pos_checkout` Postgres function. The database
 * recomputes every total from the line items (client money is never trusted)
 * and decrements inventory atomically inside a single transaction.
 */
export async function createSale(raw: CreateSaleInput): Promise<CreateSaleResult> {
  const parsed = CreateSaleSchema.safeParse(raw);
  if (!parsed.success) {
    return { ok: false, error: parsed.error.issues[0]?.message ?? "Invalid input" };
  }
  const input = parsed.data;

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { ok: false, error: "Not authenticated" };

  const { data, error } = await supabase.rpc("pos_checkout", {
    p_store_id: input.storeId,
    p_store_code: input.storeCode,
    p_customer_id: input.customerId,
    p_customer_name: input.customerName,
    p_customer_phone: input.customerPhone ?? null,
    p_items: input.items.map((i) => ({
      pid: i.pid,
      qty: i.qty,
      unit: i.unit,
      unit_price: i.unitPrice,
      item_disc: i.itemDisc ?? 0,
    })),
    p_bill_disc: input.billDisc,
    p_pay_mode: input.payMode,
    p_paid: input.paid,
    p_vat_applied: input.vatApplied,
  });

  if (error) return { ok: false, error: error.message };
  return { ok: true, invoiceId: data as string };
}

const OpenShiftSchema = z.object({
  storeId: z.number().int().positive(),
  openCash: z.number().nonnegative().default(0),
});
export type OpenShiftInput = z.input<typeof OpenShiftSchema>;

export async function openShift(raw: OpenShiftInput): Promise<{ ok: boolean; error?: string }> {
  const parsed = OpenShiftSchema.safeParse(raw);
  if (!parsed.success) return { ok: false, error: parsed.error.issues[0]?.message ?? "Invalid input" };
  const input = parsed.data;
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return { ok: false, error: "Not authenticated" };
  const { data: profile } = await supabase.from("app_users").select("name").eq("id", user.id).single();
  const { error } = await supabase.from("shifts").insert({ store_id: input.storeId, open_cash: input.openCash, opened_by: profile?.name ?? null });
  if (error) return { ok: false, error: error.message };
  return { ok: true };
}

const CloseShiftSchema = z.object({
  shiftId: z.string().min(1),
  closeCash: z.number().nonnegative().default(0),
});
export type CloseShiftInput = z.input<typeof CloseShiftSchema>;

export async function closeShift(raw: CloseShiftInput): Promise<{ ok: boolean; error?: string }> {
  const parsed = CloseShiftSchema.safeParse(raw);
  if (!parsed.success) return { ok: false, error: parsed.error.issues[0]?.message ?? "Invalid input" };
  const input = parsed.data;
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return { ok: false, error: "Not authenticated" };
  const { error } = await supabase
    .from("shifts")
    .update({ closed_at: new Date().toISOString(), close_cash: input.closeCash })
    .eq("id", input.shiftId);
  if (error) return { ok: false, error: error.message };
  return { ok: true };
}
