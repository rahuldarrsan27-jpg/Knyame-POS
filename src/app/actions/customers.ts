"use server";

import { z } from "zod";
import { createClient } from "@/lib/supabase/server";

const CreateCustomerSchema = z.object({
  storeId: z.number().int().positive(),
  name: z.string().min(1),
  phone: z.string().default(""),
  creditLimit: z.number().nonnegative().default(0),
});
export type CreateCustomerInput = z.input<typeof CreateCustomerSchema>;

export async function createCustomer(raw: CreateCustomerInput): Promise<{ ok: boolean; error?: string }> {
  const parsed = CreateCustomerSchema.safeParse(raw);
  if (!parsed.success) return { ok: false, error: parsed.error.issues[0]?.message ?? "Invalid input" };
  const input = parsed.data;

  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return { ok: false, error: "Not authenticated" };

  const { error } = await supabase.from("customers").insert({
    store_id: input.storeId,
    name: input.name.trim(),
    phone: input.phone.trim(),
    credit_limit: input.creditLimit,
    outstanding: 0,
  });
  if (error) return { ok: false, error: error.message };
  return { ok: true };
}

const CollectSchema = z.object({
  customerId: z.string().min(1),
  amount: z.number().positive(),
});
export type CollectCustomerPaymentInput = z.input<typeof CollectSchema>;

/** Atomic collection against a customer's outstanding balance (DB fn). */
export async function collectCustomerPayment(raw: CollectCustomerPaymentInput): Promise<{ ok: boolean; newOutstanding?: number; error?: string }> {
  const parsed = CollectSchema.safeParse(raw);
  if (!parsed.success) return { ok: false, error: parsed.error.issues[0]?.message ?? "Invalid input" };
  const input = parsed.data;

  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return { ok: false, error: "Not authenticated" };

  const { data, error } = await supabase.rpc("collect_customer_payment", { p_customer_id: input.customerId, p_amount: input.amount });
  if (error) return { ok: false, error: error.message };
  return { ok: true, newOutstanding: data as number };
}
