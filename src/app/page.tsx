import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";

export default async function RootPage() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/login");

  const { data: profile } = await supabase
    .from("app_users")
    .select("role")
    .eq("id", user.id)
    .single();

  const isAdmin = profile?.role === "owner" || profile?.role === "manager";
  redirect(isAdmin ? "/dashboard" : "/pos");
}
