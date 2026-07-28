"use server";

import { z } from "zod";
import { createClient } from "@/lib/supabase/server";

export interface ReceiveTransferInput {
  requestId: string;
}

/** Complete a transfer atomically: move each item's quantity from source to
 * requesting store and mark COMPLETED — all in one DB transaction. */
export async function receiveTransfer(input: ReceiveTransferInput): Promise<{ ok: boolean; error?: string }> {
  const supabase = await createClient();
  const { error } = await supabase.rpc("receive_transfer", { p_request_id: input.requestId });
  if (error) return { ok: false, error: error.message };
  return { ok: true };
}

const RequestItemSchema = z.object({
  productId: z.string().min(1),
  productName: z.string().min(1),
  qty: z.number().int().positive(),
  unit: z.string().min(1),
});
const CreateRequestSchema = z.object({
  requestingStore: z.number().int().positive(),
  sourceStore: z.number().int().positive(),
  items: z.array(RequestItemSchema).min(1),
});
export type CreateTransferRequestInput = z.input<typeof CreateRequestSchema>;

export async function createTransferRequest(raw: CreateTransferRequestInput): Promise<{ ok: boolean; error?: string }> {
  const parsed = CreateRequestSchema.safeParse(raw);
  if (!parsed.success) return { ok: false, error: parsed.error.issues[0]?.message ?? "Invalid input" };
  const input = parsed.data;
  if (input.requestingStore === input.sourceStore) return { ok: false, error: "Source and destination must differ" };

  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return { ok: false, error: "Not authenticated" };
  const { data: profile } = await supabase.from("app_users").select("name").eq("id", user.id).single();

  const id = `TR-${Date.now().toString(36).toUpperCase()}`;
  const { error } = await supabase.from("transfer_requests").insert({
    id,
    requesting_store: input.requestingStore,
    source_store: input.sourceStore,
    requested_by: profile?.name ?? null,
    status: "PENDING_APPROVAL",
  });
  if (error) return { ok: false, error: error.message };

  const { error: iErr } = await supabase.from("transfer_request_items").insert(
    input.items.map((i) => ({ request_id: id, product_id: i.productId, product_name: i.productName, qty: i.qty, unit: i.unit })),
  );
  if (iErr) {
    await supabase.from("transfer_requests").delete().eq("id", id);
    return { ok: false, error: iErr.message };
  }
  return { ok: true };
}

export async function approveTransferRequest(reqId: string): Promise<{ ok: boolean; error?: string }> {
  if (!reqId) return { ok: false, error: "Missing request id" };
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return { ok: false, error: "Not authenticated" };
  const { error } = await supabase
    .from("transfer_requests")
    .update({ status: "APPROVED", approved_at: new Date().toISOString() })
    .eq("id", reqId);
  if (error) return { ok: false, error: error.message };
  return { ok: true };
}

export async function rejectTransferRequest(reqId: string, reason: string): Promise<{ ok: boolean; error?: string }> {
  if (!reqId) return { ok: false, error: "Missing request id" };
  if (!reason.trim()) return { ok: false, error: "A reason is required" };
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return { ok: false, error: "Not authenticated" };
  const { error } = await supabase
    .from("transfer_requests")
    .update({ status: "REJECTED", rejection_reason: reason.trim() })
    .eq("id", reqId);
  if (error) return { ok: false, error: error.message };
  return { ok: true };
}
