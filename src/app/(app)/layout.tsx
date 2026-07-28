import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { AppShell } from "@/components/app/app-shell";
import type { AppUser, Store } from "@/lib/types";

export default async function AppLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/login");

  const [{ data: profile }, { data: stores }] = await Promise.all([
    supabase.from("app_users").select("*, stores(*)").eq("id", user.id).single(),
    supabase.from("stores").select("*").order("id"),
  ]);

  if (!profile) {
    // Authenticated but no app_users row — nothing we can safely show.
    return (
      <div className="flex min-h-svh items-center justify-center px-4 text-center text-sm text-muted-foreground">
        Your account has no linked staff profile. Contact an administrator.
      </div>
    );
  }

  const appUser = profile as unknown as AppUser;
  const allStores = (stores ?? []) as Store[];

  // Only universal admins (owner) span multiple stores; everyone else is locked
  // to their single assigned branch. This mirrors the RLS `can_access_store`.
  const accessibleStores =
    appUser.role === "owner"
      ? allStores
      : allStores.filter((s) => s.id === appUser.store_id);

  if (accessibleStores.length === 0) {
    return (
      <div className="flex min-h-svh items-center justify-center px-4 text-center text-sm text-muted-foreground">
        Your account isn&apos;t assigned to a store or region yet. Contact an administrator.
      </div>
    );
  }

  return (
    <AppShell user={appUser} stores={accessibleStores}>
      {children}
    </AppShell>
  );
}
