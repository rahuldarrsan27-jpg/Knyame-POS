"use server";

import { z } from "zod";
import { createClient } from "@/lib/supabase/server";

/** Void an invoice atomically (restores stock + reverses outstanding) via DB fn. */
export async function voidInvoice(invoiceId: string): Promise<{ ok: boolean; error?: string }> {
  if (!invoiceId) return { ok: false, error: "Missing invoice id" };
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return { ok: false, error: "Not authenticated" };

  const { error } = await supabase.rpc("void_invoice", { p_invoice_id: invoiceId });
  if (error) return { ok: false, error: error.message };
  return { ok: true };
}

const CollectSchema = z.object({
  invoiceId: z.string().min(1),
  amount: z.number().positive(),
});
export type CollectInvoicePaymentInput = z.input<typeof CollectSchema>;

/** Atomic payment collection against an invoice balance (DB fn). Returns new balance. */
export async function collectInvoicePayment(raw: CollectInvoicePaymentInput): Promise<{ ok: boolean; newBalance?: number; error?: string }> {
  const parsed = CollectSchema.safeParse(raw);
  if (!parsed.success) return { ok: false, error: parsed.error.issues[0]?.message ?? "Invalid input" };
  const input = parsed.data;

  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return { ok: false, error: "Not authenticated" };

  const { data, error } = await supabase.rpc("collect_payment", { p_invoice_id: input.invoiceId, p_amount: input.amount });
  if (error) return { ok: false, error: error.message };
  return { ok: true, newBalance: data as number };
}
