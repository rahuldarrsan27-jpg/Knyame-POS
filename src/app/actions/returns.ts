"use server";

import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { qtyToPieces } from "@/lib/iron-rod";

const ReturnItemSchema = z.object({
  pid: z.string().min(1),
  name: z.string().min(1),
  qty: z.number().int().positive(),
  price: z.number().nonnegative(),
  unit: z.string().min(1),
});

const ProcessReturnSchema = z.object({
  storeId: z.number().int().positive(),
  invoiceId: z.string().min(1),
  customerName: z.string().min(1),
  items: z.array(ReturnItemSchema).min(1),
  reason: z.string().min(1),
});

export type ProcessReturnInput = z.input<typeof ProcessReturnSchema>;

/**
 * Record a return and add the returned quantities back to inventory.
 * The refund total is recomputed server-side from the line items — the client
 * value is never trusted.
 */
export async function processReturn(raw: ProcessReturnInput): Promise<{ ok: boolean; error?: string }> {
  const parsed = ProcessReturnSchema.safeParse(raw);
  if (!parsed.success) return { ok: false, error: parsed.error.issues[0]?.message ?? "Invalid input" };
  const input = parsed.data;

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { ok: false, error: "Not authenticated" };

  const { data: profile } = await supabase.from("app_users").select("name").eq("id", user.id).single();
  const id = `RET-${Date.now().toString(36).toUpperCase()}`;

  // Authoritative refund total — computed here, not taken from the client.
  const total = Math.round(input.items.reduce((s, i) => s + i.qty * i.price, 0) * 100) / 100;

  const { error: rErr } = await supabase.from("returns").insert({
    id,
    store_id: input.storeId,
    date: new Date().toISOString().split("T")[0],
    invoice_id: input.invoiceId,
    customer_name: input.customerName,
    items: input.items as never,
    total,
    reason: input.reason,
    processed_by: profile?.name ?? null,
  });
  if (rErr) return { ok: false, error: rErr.message };

  try {
    for (const item of input.items) {
      const pieces = qtyToPieces(item.qty, item.unit, item.name);
      const { data: cur } = await supabase
        .from("inventory")
        .select("qty")
        .eq("store_id", input.storeId)
        .eq("product_id", item.pid)
        .maybeSingle();
      const { error } = await supabase
        .from("inventory")
        .upsert(
          { store_id: input.storeId, product_id: item.pid, qty: (cur?.qty ?? 0) + pieces },
          { onConflict: "store_id,product_id" },
        );
      if (error) throw new Error(error.message);
    }
  } catch (e) {
    await supabase.from("returns").delete().eq("id", id);
    return { ok: false, error: (e as Error).message };
  }

  await supabase.from("audit_log").insert({
    action: "RETURN",
    detail: `Return ${id} · Invoice ${input.invoiceId} · ${input.customerName} · GH₵ ${total.toFixed(2)}`,
    user_name: profile?.name ?? null,
    store_id: input.storeId,
  });

  return { ok: true };
}
