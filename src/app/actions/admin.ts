"use server";

import { z } from "zod";
import { createClient } from "@/lib/supabase/server";

/** Force-disconnect a user by clearing their active session (owner governance). */
export async function forceLogout(userId: string): Promise<{ ok: boolean; error?: string }> {
  if (!userId) return { ok: false, error: "Missing user id" };
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return { ok: false, error: "Not authenticated" };
  const { error } = await supabase.from("active_sessions").delete().eq("user_id", userId);
  if (error) return { ok: false, error: error.message };
  return { ok: true };
}

const RenameStoreSchema = z.object({
  storeId: z.number().int().positive(),
  name: z.string().min(1),
});
export type RenameStoreInput = z.input<typeof RenameStoreSchema>;

export async function renameStore(raw: RenameStoreInput): Promise<{ ok: boolean; error?: string }> {
  const parsed = RenameStoreSchema.safeParse(raw);
  if (!parsed.success) return { ok: false, error: parsed.error.issues[0]?.message ?? "Invalid input" };
  const input = parsed.data;
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return { ok: false, error: "Not authenticated" };
  const { error } = await supabase.from("stores").update({ name: input.name.trim() }).eq("id", input.storeId);
  if (error) return { ok: false, error: error.message };
  return { ok: true };
}
