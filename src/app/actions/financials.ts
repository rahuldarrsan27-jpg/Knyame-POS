"use server";

import { z } from "zod";
import { createClient } from "@/lib/supabase/server";

const RecordDepositSchema = z.object({
  storeId: z.number().int().positive(),
  amount: z.number().positive(),
  depositDate: z.string().min(1),
  depositTime: z.string().min(1),
  personnelName: z.string().min(1),
  notes: z.string().nullable().optional(),
});
export type RecordDepositInput = z.input<typeof RecordDepositSchema>;

/** Record a bank deposit (server-validated). */
export async function recordBankDeposit(raw: RecordDepositInput): Promise<{ ok: boolean; error?: string }> {
  const parsed = RecordDepositSchema.safeParse(raw);
  if (!parsed.success) return { ok: false, error: parsed.error.issues[0]?.message ?? "Invalid input" };
  const input = parsed.data;

  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return { ok: false, error: "Not authenticated" };
  const { data: profile } = await supabase.from("app_users").select("name").eq("id", user.id).single();

  const dayOfWeek = new Date(input.depositDate + "T12:00:00").toLocaleDateString("en-US", { weekday: "long" });
  const { error } = await supabase.from("bank_deposits").insert({
    store_id: input.storeId,
    amount: input.amount,
    deposit_date: input.depositDate,
    deposit_time: input.depositTime,
    personnel_name: input.personnelName.trim(),
    notes: input.notes?.trim() || null,
    recorded_by: profile?.name ?? null,
    day_of_week: dayOfWeek,
  });
  if (error) return { ok: false, error: error.message };
  return { ok: true };
}

/** Delete a bank deposit and permanently log the reason to the audit trail. */
export async function deleteBankDeposit(
  deposit: { id: string; storeId: number; amount: number; depositDate: string; personnelName: string },
  reason: string,
): Promise<{ ok: boolean; error?: string }> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { ok: false, error: "Not authenticated" };
  if (!reason.trim()) return { ok: false, error: "Reason is required" };

  const { data: profile } = await supabase.from("app_users").select("name").eq("id", user.id).single();

  const { error } = await supabase.from("bank_deposits").delete().eq("id", deposit.id);
  if (error) return { ok: false, error: error.message };

  await supabase.from("audit_log").insert({
    action: "BANK_DEPOSIT_DELETED",
    detail: `Deleted deposit GH₵ ${deposit.amount.toFixed(2)} (${deposit.depositDate}, ${deposit.personnelName}) · Reason: ${reason.trim()}`,
    user_name: profile?.name ?? null,
    store_id: deposit.storeId,
  });

  return { ok: true };
}
