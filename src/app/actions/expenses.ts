"use server";

import { z } from "zod";
import { createClient } from "@/lib/supabase/server";

const AddExpenseSchema = z.object({
  storeId: z.number().int().positive(),
  date: z.string().min(1),
  category: z.string().min(1),
  amount: z.number().positive(),
  description: z.string().nullable().optional(),
});
export type AddExpenseInput = z.input<typeof AddExpenseSchema>;

export async function addExpense(raw: AddExpenseInput): Promise<{ ok: boolean; error?: string }> {
  const parsed = AddExpenseSchema.safeParse(raw);
  if (!parsed.success) return { ok: false, error: parsed.error.issues[0]?.message ?? "Invalid input" };
  const input = parsed.data;

  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return { ok: false, error: "Not authenticated" };

  const { data: profile } = await supabase.from("app_users").select("name").eq("id", user.id).single();

  const { error } = await supabase.from("expenses").insert({
    store_id: input.storeId,
    date: input.date,
    category: input.category,
    amount: input.amount,
    description: input.description?.trim() || null,
    recorded_by: profile?.name ?? null,
  });
  if (error) return { ok: false, error: error.message };
  return { ok: true };
}
