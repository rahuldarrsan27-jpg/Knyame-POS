"use server";

import { createClient } from "@/lib/supabase/server";

export interface AddProductInput {
  id: string;
  name: string;
  cat: string;
  unit: string;
  price: number;
  cost: number;
  piecePrice: number | null;
}

/** Create a product and initialise its inventory row (0) for every store. */
export async function addProduct(input: AddProductInput): Promise<{ ok: boolean; error?: string }> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { ok: false, error: "Not authenticated" };

  const id = input.id.trim().toLowerCase().replace(/\s+/g, "-");

  const { data: existing } = await supabase.from("products").select("id, name").eq("id", id).maybeSingle();
  if (existing) return { ok: false, error: `Code "${id}" already used by "${existing.name}"` };

  const { error } = await supabase.from("products").insert({
    id,
    name: input.name.trim(),
    cat: input.cat,
    unit: input.unit,
    price: input.price,
    cost: input.cost,
    piece_price: input.piecePrice,
    low_stock: 50,
  });
  if (error) return { ok: false, error: error.message };

  const { data: stores } = await supabase.from("stores").select("id");
  if (stores && stores.length > 0) {
    await supabase
      .from("inventory")
      .upsert(
        stores.map((s) => ({ store_id: s.id, product_id: id, qty: 0 })),
        { onConflict: "store_id,product_id" },
      );
  }
  return { ok: true };
}
