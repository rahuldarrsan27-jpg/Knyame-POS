"use client";

import { useEffect } from "react";
import { useStore } from "@/lib/store-context";
import { registerSession, heartbeatSession } from "@/app/actions/session";

/**
 * Registers an active session for the signed-in user and heartbeats every 60s so
 * the Stores & Staff → Active Sessions panel reflects who is actually online.
 * Force-logout (deleting the row) is honoured on the next heartbeat. IP/device
 * are captured server-side from request headers.
 */
export function SessionTracker() {
  const { user } = useStore();

  useEffect(() => {
    let cancelled = false;
    void registerSession();

    const interval = setInterval(() => {
      if (!cancelled) void heartbeatSession();
    }, 60_000);

    return () => {
      cancelled = true;
      clearInterval(interval);
    };
  }, [user.id]);

  return null;
}
