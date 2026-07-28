"use server";

import { createClient } from "@/lib/supabase/server";

export interface CreatePOInput {
  storeId: number;
  supplierName: string;
  date: string;
  items: { pid: string; name: string; qty: number; cost: number }[];
}

export async function createPurchaseOrder(input: CreatePOInput): Promise<{ ok: boolean; id?: string; error?: string }> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { ok: false, error: "Not authenticated" };
  if (input.items.length === 0) return { ok: false, error: "Add at least one item" };

  const id = `PO-${Date.now().toString(36).toUpperCase()}`;
  const total = input.items.reduce((s, i) => s + i.qty * i.cost, 0);

  const { error: poErr } = await supabase.from("purchase_orders").insert({
    id,
    store_id: input.storeId,
    supplier_name: input.supplierName,
    date: input.date,
    total,
    status: "Pending",
  });
  if (poErr) return { ok: false, error: poErr.message };

  const { error: iErr } = await supabase.from("po_items").insert(
    input.items.map((i) => ({
      po_id: id,
      product_id: i.pid,
      product_name: i.name,
      qty: i.qty,
      unit_cost: i.cost,
      line_total: i.qty * i.cost,
    })),
  );
  if (iErr) {
    await supabase.from("purchase_orders").delete().eq("id", id);
    return { ok: false, error: iErr.message };
  }

  return { ok: true, id };
}

export async function markPurchaseOrderReceived(poId: string): Promise<{ ok: boolean; error?: string }> {
  if (!poId) return { ok: false, error: "Missing purchase order id" };
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return { ok: false, error: "Not authenticated" };
  const { error } = await supabase.from("purchase_orders").update({ status: "Received" }).eq("id", poId);
  if (error) return { ok: false, error: error.message };
  return { ok: true };
}
