"use server";

import { createClient } from "@/lib/supabase/server";

/** Reject a pending sale-edit request with a review note (owner governance). */
export async function rejectSaleEdit(reqId: string, reviewNote: string): Promise<{ ok: boolean; error?: string }> {
  if (!reqId) return { ok: false, error: "Missing request id" };
  if (!reviewNote.trim()) return { ok: false, error: "A review note is required" };

  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return { ok: false, error: "Not authenticated" };

  const { data: profile } = await supabase.from("app_users").select("name").eq("id", user.id).single();

  const { error } = await supabase
    .from("sale_edit_requests")
    .update({
      status: "REJECTED",
      reviewed_by: profile?.name ?? null,
      review_note: reviewNote.trim(),
      reviewed_at: new Date().toISOString(),
    })
    .eq("id", reqId);
  if (error) return { ok: false, error: error.message };
  return { ok: true };
}
