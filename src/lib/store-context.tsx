"use client";

import { createContext, useContext, useEffect, useMemo, useState } from "react";
import type { AppUser, Store } from "@/lib/types";

interface StoreCtx {
  user: AppUser;
  /** Stores this user is allowed to see (owner=all, regional=their region, staff=one). */
  stores: Store[];
  /** Currently active branch id. Switchable only when >1 store is accessible. */
  sid: number;
  setSid: (v: number) => void;
  activeStore: Store | undefined;
  /** Universal admin — cross-store everything. */
  isOwner: boolean;
  /** Regional/store manager — admin within their accessible stores only. */
  isManager: boolean;
  /** Owner OR manager — operational admin surfaces (dashboard, alerts, admin financials). */
  isAdmin: boolean;
  /** True when the user can see more than one store (owner or regional manager). */
  canSwitchStores: boolean;
}

const Ctx = createContext<StoreCtx | null>(null);

const LS_KEY = "knyame.activeStore";

export function StoreProvider({
  user,
  stores,
  children,
}: {
  user: AppUser;
  stores: Store[];
  children: React.ReactNode;
}) {
  const isOwner = user.role === "owner";
  const isManager = user.role === "manager";
  const isAdmin = isOwner || isManager;
  const canSwitchStores = stores.length > 1;

  const defaultSid = user.store_id ?? stores[0]?.id ?? 1;
  const [sid, setSidState] = useState<number>(defaultSid);

  // Persist last-selected branch for anyone who can switch (owner or regional).
  useEffect(() => {
    if (!canSwitchStores) return;
    const saved = localStorage.getItem(LS_KEY);
    if (saved && stores.some((s) => s.id === Number(saved))) {
      setSidState(Number(saved));
    }
  }, [canSwitchStores, stores]);

  const setSid = (v: number) => {
    if (!stores.some((s) => s.id === v)) return; // never select an inaccessible store
    setSidState(v);
    if (canSwitchStores) localStorage.setItem(LS_KEY, String(v));
  };

  const value = useMemo<StoreCtx>(
    () => ({
      user,
      stores,
      sid,
      setSid,
      activeStore: stores.find((s) => s.id === sid),
      isOwner,
      isManager,
      isAdmin,
      canSwitchStores,
    }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [user, stores, sid, isOwner, isManager, isAdmin, canSwitchStores],
  );

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useStore() {
  const ctx = useContext(Ctx);
  if (!ctx) throw new Error("useStore must be used within StoreProvider");
  return ctx;
}
