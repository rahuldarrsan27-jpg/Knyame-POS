"use client";

import { StoreProvider } from "@/lib/store-context";
import { RealtimeSync } from "@/lib/realtime";
import { SessionTracker } from "@/lib/session-tracker";
import { Sidebar } from "./sidebar";
import type { AppUser, Store } from "@/lib/types";

export function AppShell({
  user,
  stores,
  children,
}: {
  user: AppUser;
  stores: Store[];
  children: React.ReactNode;
}) {
  return (
    <StoreProvider user={user} stores={stores}>
      <RealtimeSync />
      <SessionTracker />
      <div className="flex h-svh overflow-hidden bg-background">
        <Sidebar />
        <main className="flex-1 overflow-y-auto">{children}</main>
      </div>
    </StoreProvider>
  );
}
