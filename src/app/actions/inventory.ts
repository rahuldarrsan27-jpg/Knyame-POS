"use server";

import { z } from "zod";
import { createClient } from "@/lib/supabase/server";

const AdjustSchema = z.object({
  storeId: z.number().int().positive(),
  productId: z.string().min(1),
  newQty: z.number().int().nonnegative(),
  reason: z.string().min(1),
  productName: z.string().min(1),
});
export type AdjustStockInput = z.input<typeof AdjustSchema>;

/** Set an absolute stock quantity + log the delta — atomic in the DB. */
export async function adjustStock(raw: AdjustStockInput): Promise<{ ok: boolean; error?: string }> {
  const parsed = AdjustSchema.safeParse(raw);
  if (!parsed.success) return { ok: false, error: parsed.error.issues[0]?.message ?? "Invalid input" };
  const input = parsed.data;
  const supabase = await createClient();
  const { error } = await supabase.rpc("adjust_stock", {
    p_store_id: input.storeId,
    p_product_id: input.productId,
    p_new_qty: input.newQty,
    p_reason: input.reason,
    p_product_name: input.productName,
  });
  if (error) return { ok: false, error: error.message };
  return { ok: true };
}

const ReceiveItemSchema = z.object({
  pid: z.string().min(1),
  name: z.string().min(1),
  qty: z.number().int().positive(),
  unit: z.string().min(1),
});
const ReceiveSchema = z.object({
  storeId: z.number().int().positive(),
  date: z.string().min(1),
  waybill: z.string().nullable(),
  truck: z.string().nullable(),
  items: z.array(ReceiveItemSchema).min(1),
});
export type ReceiveStockInput = z.input<typeof ReceiveSchema>;

/** Record a stock receipt + increment inventory (rods in pieces) — atomic. */
export async function receiveStock(raw: ReceiveStockInput): Promise<{ ok: boolean; id?: string; error?: string }> {
  const parsed = ReceiveSchema.safeParse(raw);
  if (!parsed.success) return { ok: false, error: parsed.error.issues[0]?.message ?? "Invalid input" };
  const input = parsed.data;
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("receive_stock", {
    p_store_id: input.storeId,
    p_date: input.date,
    p_waybill: input.waybill,
    p_truck: input.truck,
    p_items: input.items,
  });
  if (error) return { ok: false, error: error.message };
  return { ok: true, id: data as string };
}

const ThresholdSchema = z.object({
  storeId: z.number().int().positive(),
  productId: z.string().min(1),
  threshold: z.number().int().nonnegative(),
});
export type SetThresholdInput = z.input<typeof ThresholdSchema>;

/** Set a per-store low-stock alert threshold for a product. */
export async function setThreshold(raw: SetThresholdInput): Promise<{ ok: boolean; error?: string }> {
  const parsed = ThresholdSchema.safeParse(raw);
  if (!parsed.success) return { ok: false, error: parsed.error.issues[0]?.message ?? "Invalid input" };
  const input = parsed.data;
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return { ok: false, error: "Not authenticated" };
  const { error } = await supabase
    .from("low_stock_levels")
    .upsert({ store_id: input.storeId, product_id: input.productId, threshold: input.threshold }, { onConflict: "store_id,product_id" });
  if (error) return { ok: false, error: error.message };
  return { ok: true };
}
