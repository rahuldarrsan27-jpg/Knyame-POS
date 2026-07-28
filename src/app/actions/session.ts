"use server";

import { headers } from "next/headers";
import { createClient } from "@/lib/supabase/server";

/** Client IP + device, derived from request headers (no external lookup). */
async function requestMeta() {
  const h = await headers();
  const fwd = h.get("x-forwarded-for");
  const ip = (fwd ? fwd.split(",")[0] : h.get("x-real-ip"))?.trim() || "unknown";
  const ua = h.get("user-agent") ?? "";
  const deviceType = /Mobi|Android.*Mobile|iPhone|iPod/i.test(ua)
    ? "Mobile"
    : /iPad|Tablet|Android(?!.*Mobile)/i.test(ua)
      ? "Tablet"
      : "Desktop";
  return { ip, ua: ua.slice(0, 80), deviceType };
}

async function currentProfile() {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return { supabase, user: null, name: null as string | null, storeId: null as number | null };
  const { data: profile } = await supabase.from("app_users").select("name, store_id").eq("id", user.id).single();
  return { supabase, user, name: profile?.name ?? null, storeId: profile?.store_id ?? null };
}

/** Upsert the caller's active session row (IP/device from headers). */
export async function registerSession(): Promise<void> {
  const { supabase, user, name, storeId } = await currentProfile();
  if (!user) return;
  const { ip, ua, deviceType } = await requestMeta();
  const now = new Date().toISOString();
  await supabase.from("active_sessions").upsert(
    {
      user_id: user.id,
      user_name: name ?? "unknown",
      store_id: storeId,
      logged_in_at: now,
      last_active: now,
      device_info: ua || null,
      ip_address: ip,
      device_type: deviceType,
    },
    { onConflict: "user_id" },
  );
}

/** Bump last_active for the caller's session. */
export async function heartbeatSession(): Promise<void> {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return;
  await supabase.from("active_sessions").update({ last_active: new Date().toISOString() }).eq("user_id", user.id);
}

/** Append a login/logout record for the caller (IP/device from headers). */
export async function logLogin(action: "login" | "logout", detail?: string): Promise<void> {
  const { supabase, user, name, storeId } = await currentProfile();
  if (!user) return;
  const { ip, deviceType } = await requestMeta();
  await supabase.from("login_records").insert({
    user_id: user.id,
    user_name: name ?? "unknown",
    store_id: storeId,
    action,
    detail: detail ?? null,
    ip_address: ip,
    device_type: deviceType,
  });
}
