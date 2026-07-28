"use server";

import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";

export async function signOut() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (user) {
    const { data: profile } = await supabase
      .from("app_users")
      .select("name, store_id")
      .eq("id", user.id)
      .single();
    // Clear the active session and log the logout (best-effort).
    await supabase.from("active_sessions").delete().eq("user_id", user.id);
    await supabase.from("login_records").insert({
      user_id: user.id,
      user_name: profile?.name ?? "unknown",
      store_id: profile?.store_id ?? null,
      action: "logout",
    });
  }

  await supabase.auth.signOut();
  redirect("/login");
}
