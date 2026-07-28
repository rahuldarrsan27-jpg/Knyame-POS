"use client";

import { useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { Pencil, Check, X, Key, Users, Building2, Shield, Clock, LogOut } from "lucide-react";
import { useStore } from "@/lib/store-context";
import { useAppUsers, useActiveSessions, useLoginRecords, useDb } from "@/lib/hooks";
import { appUsersApi } from "@/lib/api";
import { forceLogout as forceLogoutAction, renameStore } from "@/app/actions/admin";
import { PageHeader } from "@/components/app/page-header";
import { Modal } from "@/components/app/modal";
import { Button } from "@/components/ui/button";

type Tab = "users" | "stores" | "sessions" | "loginlog";

export default function UsersPage() {
  const { stores, isOwner, isAdmin } = useStore();
  const db = useDb();
  const qc = useQueryClient();

  const [tab, setTab] = useState<Tab>("users");
  const usersQ = useAppUsers();
  const sessionsQ = useActiveSessions(isAdmin && tab === "sessions");
  const recordsQ = useLoginRecords(isAdmin && tab === "loginlog");

  const [editingUserId, setEditingUserId] = useState<string | null>(null);
  const [editUserName, setEditUserName] = useState("");
  const [resetPwUserId, setResetPwUserId] = useState<string | null>(null);
  const [newPassword, setNewPassword] = useState("");
  const [editingStoreId, setEditingStoreId] = useState<number | null>(null);
  const [editStoreName, setEditStoreName] = useState("");
  const [saving, setSaving] = useState(false);

  const users = usersQ.data ?? [];
  const cities = [...new Set(stores.map((s) => s.city))];

  const tabs: { key: Tab; label: string; Icon: typeof Users }[] = [
    { key: "users", label: "Staff Users", Icon: Users },
    { key: "stores", label: "Branches", Icon: Building2 },
    ...(isAdmin
      ? ([
          { key: "sessions" as Tab, label: "Active Sessions", Icon: Shield },
          { key: "loginlog" as Tab, label: "Login Records", Icon: Clock },
        ] as { key: Tab; label: string; Icon: typeof Users }[])
      : []),
  ];

  const saveUserName = async () => {
    if (!editingUserId || !editUserName.trim()) return;
    setSaving(true);
    try {
      const initials = editUserName.trim().split(" ").map((w) => w[0]).join("").toUpperCase().slice(0, 2);
      await appUsersApi.updateNameViaEdgeFunction(db, editingUserId, editUserName.trim(), initials);
      toast.success("Username updated");
      setEditingUserId(null);
      qc.invalidateQueries({ queryKey: ["appUsers"] });
    } catch (e) {
      toast.error((e as Error).message);
    } finally {
      setSaving(false);
    }
  };

  const resetPassword = async () => {
    if (!resetPwUserId || newPassword.length < 8) return toast.error("Password must be at least 8 characters");
    setSaving(true);
    try {
      await appUsersApi.resetPasswordViaEdgeFunction(db, resetPwUserId, newPassword);
      toast.success("Password reset");
      setResetPwUserId(null);
      setNewPassword("");
    } catch (e) {
      toast.error((e as Error).message);
    } finally {
      setSaving(false);
    }
  };

  const saveStoreName = async () => {
    if (!editingStoreId || !editStoreName.trim()) return;
    const res = await renameStore({ storeId: editingStoreId, name: editStoreName.trim() });
    if (!res.ok) return toast.error(res.error);
    toast.success("Store name updated");
    setEditingStoreId(null);
    qc.invalidateQueries({ queryKey: ["stores"] });
  };

  const forceLogout = async (userId: string, name: string) => {
    if (!confirm(`Force logout ${name}? They will be disconnected.`)) return;
    const res = await forceLogoutAction(userId);
    if (!res.ok) return toast.error(res.error);
    toast.success(`${name} logged out`);
    qc.invalidateQueries({ queryKey: ["activeSessions"] });
  };

  const roleBadge = (role: string) =>
    role === "owner" ? "bg-purple-500/15 text-purple-400" : role === "manager" ? "bg-blue-500/15 text-blue-400" : "bg-secondary text-muted-foreground";

  return (
    <div className="flex flex-col">
      <PageHeader title="Stores & Staff Management" subtitle="Manage branches, usernames, passwords, and sessions" />

      <div className="px-6 pt-4">
        <div className="mb-4 flex gap-1 rounded-lg bg-secondary/50 p-1">
          {tabs.map(({ key, label, Icon }) => (
            <button key={key} onClick={() => setTab(key)} className={`flex flex-1 items-center justify-center gap-1.5 rounded-lg py-1.5 text-[11px] font-bold transition-colors ${tab === key ? "bg-card text-foreground shadow-sm" : "text-muted-foreground"}`}>
              <Icon size={12} /> {label}
            </button>
          ))}
        </div>
      </div>

      <div className="px-6 pb-8">
        {tab === "users" && (
          <div className="overflow-x-auto rounded-xl border border-border bg-card">
            <div className="border-b border-border px-4 py-3 text-[13px] font-bold">All Staff ({users.length})</div>
            <table className="w-full border-collapse">
              <thead>
                <tr className="border-b border-border bg-secondary/40">
                  {["Name", "Role", "Store", "Actions"].map((h) => (
                    <th key={h} className="px-3 py-2 text-left text-[10px] font-bold uppercase tracking-wider text-muted-foreground">{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {users.map((u) => (
                  <tr key={u.id} className="border-b border-border/50 hover:bg-secondary/30">
                    <td className="px-3 py-2.5">
                      {editingUserId === u.id ? (
                        <div className="flex items-center gap-1.5">
                          <input value={editUserName} onChange={(e) => setEditUserName(e.target.value)} onKeyDown={(e) => e.key === "Enter" && saveUserName()} autoFocus className="w-full max-w-[200px] rounded border border-input bg-background px-2 py-1 text-xs outline-none focus:border-primary" />
                          <button onClick={saveUserName} disabled={saving} className="text-emerald-400 hover:text-emerald-300">
                            <Check size={14} />
                          </button>
                          <button onClick={() => setEditingUserId(null)} className="text-muted-foreground hover:text-foreground">
                            <X size={14} />
                          </button>
                        </div>
                      ) : (
                        <div className="flex items-center gap-2">
                          <div className="flex size-6 items-center justify-center rounded-md bg-primary text-[8px] font-extrabold text-primary-foreground">{u.initials}</div>
                          <span className="text-xs font-bold">{u.name}</span>
                        </div>
                      )}
                    </td>
                    <td className="px-3 py-2.5">
                      <span className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${roleBadge(u.role)}`}>{u.role}</span>
                    </td>
                    <td className="px-3 py-2.5 text-xs text-muted-foreground">
                      {u.store_id ? stores.find((s) => s.id === u.store_id)?.name ?? `Store ${u.store_id}` : "All Stores"}
                    </td>
                    <td className="px-3 py-2.5">
                      <div className="flex gap-1">
                        {editingUserId !== u.id && (
                          <button onClick={() => { setEditingUserId(u.id); setEditUserName(u.name); }} className="flex items-center gap-1 rounded-lg border border-border px-2 py-1 text-[10px] font-bold hover:border-foreground/40">
                            <Pencil size={10} /> Name
                          </button>
                        )}
                        <button onClick={() => { setResetPwUserId(u.id); setNewPassword(""); }} className="flex items-center gap-1 rounded-lg border border-amber-500/30 bg-amber-500/10 px-2 py-1 text-[10px] font-bold text-amber-400 hover:bg-amber-500/20">
                          <Key size={10} /> Password
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {tab === "stores" && (
          <>
            {cities.map((city) => (
              <div key={city} className="mb-4">
                <h3 className="mb-2 text-xs font-bold uppercase tracking-wider text-muted-foreground">{city} ({stores.filter((s) => s.city === city).length} branches)</h3>
                <div className="overflow-x-auto rounded-xl border border-border bg-card">
                  <table className="w-full border-collapse">
                    <thead>
                      <tr className="border-b border-border bg-secondary/40">
                        {["Code", "Branch Name", "Login"].map((h) => (
                          <th key={h} className="px-3 py-2 text-left text-[10px] font-bold uppercase tracking-wider text-muted-foreground">{h}</th>
                        ))}
                        {isOwner && <th className="w-10" />}
                      </tr>
                    </thead>
                    <tbody>
                      {stores.filter((s) => s.city === city).map((s) => (
                        <tr key={s.id} className="border-b border-border/50 hover:bg-secondary/30">
                          <td className="px-3 py-2.5 font-mono text-xs font-bold text-muted-foreground">{s.code}</td>
                          <td className="px-3 py-2.5 text-xs font-bold">
                            {editingStoreId === s.id ? (
                              <div className="flex items-center gap-1.5">
                                <input value={editStoreName} onChange={(e) => setEditStoreName(e.target.value)} onKeyDown={(e) => e.key === "Enter" && saveStoreName()} autoFocus className="w-full max-w-[200px] rounded border border-input bg-background px-2 py-1 text-xs outline-none focus:border-primary" />
                                <button onClick={saveStoreName} className="text-emerald-400 hover:text-emerald-300">
                                  <Check size={14} />
                                </button>
                                <button onClick={() => setEditingStoreId(null)} className="text-muted-foreground hover:text-foreground">
                                  <X size={14} />
                                </button>
                              </div>
                            ) : (
                              s.name
                            )}
                          </td>
                          <td className="px-3 py-2.5 text-xs text-muted-foreground">{s.code.toLowerCase()}</td>
                          {isOwner && (
                            <td className="px-3 py-2.5">
                              {editingStoreId !== s.id && (
                                <button onClick={() => { setEditingStoreId(s.id); setEditStoreName(s.name); }} className="text-muted-foreground hover:text-primary">
                                  <Pencil size={12} />
                                </button>
                              )}
                            </td>
                          )}
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            ))}
          </>
        )}

        {tab === "sessions" && isAdmin && (
          <div className="overflow-x-auto rounded-xl border border-border bg-card">
            <div className="flex items-center justify-between border-b border-border px-4 py-3">
              <span className="text-[13px] font-bold">🟢 Active Sessions ({sessionsQ.data?.length ?? 0})</span>
              <Button size="sm" variant="outline" onClick={() => sessionsQ.refetch()}>
                Refresh
              </Button>
            </div>
            {(sessionsQ.data ?? []).length === 0 ? (
              <div className="p-8 text-center text-xs text-muted-foreground">{sessionsQ.isLoading ? "Loading…" : "No active sessions"}</div>
            ) : (
              <table className="w-full border-collapse">
                <thead>
                  <tr className="border-b border-border bg-secondary/40">
                    {["User", "Store", "Device", "IP Address", "Logged In", "Last Active", "Action"].map((h) => (
                      <th key={h} className="px-3 py-2 text-left text-[10px] font-bold uppercase tracking-wider text-muted-foreground">{h}</th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {(sessionsQ.data ?? []).map((s) => {
                    const minsAgo = Math.round((Date.now() - new Date(s.last_active).getTime()) / 60000);
                    return (
                      <tr key={s.id} className="border-b border-border/50">
                        <td className="px-3 py-2.5">
                          <div className="flex items-center gap-2">
                            <div className="size-2 animate-pulse rounded-full bg-emerald-500" />
                            <span className="text-xs font-bold">{s.user_name}</span>
                          </div>
                        </td>
                        <td className="px-3 py-2.5 text-xs text-muted-foreground">{stores.find((st) => st.id === s.store_id)?.name ?? "All Stores"}</td>
                        <td className="px-3 py-2.5 text-[10px] text-muted-foreground">{s.device_type || "—"}</td>
                        <td className="px-3 py-2.5 font-mono text-[10px] text-muted-foreground">{s.ip_address || "—"}</td>
                        <td className="whitespace-nowrap px-3 py-2.5 font-mono text-[10px] text-muted-foreground">{new Date(s.logged_in_at).toLocaleString()}</td>
                        <td className="px-3 py-2.5 text-[10px] font-bold text-muted-foreground">{minsAgo <= 1 ? "Just now" : `${minsAgo}m ago`}</td>
                        <td className="px-3 py-2.5">
                          <button onClick={() => forceLogout(s.user_id, s.user_name)} className="flex items-center gap-1 rounded-lg border border-red-500/30 bg-red-500/10 px-2.5 py-1 text-[10px] font-bold text-red-400 hover:bg-red-500/20">
                            <LogOut size={10} /> Force Logout
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            )}
          </div>
        )}

        {tab === "loginlog" && isAdmin && (
          <div className="max-h-[560px] overflow-auto rounded-xl border border-border bg-card">
            <div className="flex items-center justify-between border-b border-border px-4 py-3">
              <span className="text-[13px] font-bold">📋 Login Records (Last 200)</span>
              <Button size="sm" variant="outline" onClick={() => recordsQ.refetch()}>
                Refresh
              </Button>
            </div>
            {(recordsQ.data ?? []).length === 0 ? (
              <div className="p-8 text-center text-xs text-muted-foreground">{recordsQ.isLoading ? "Loading…" : "No login records yet"}</div>
            ) : (
              <table className="w-full border-collapse">
                <thead className="sticky top-0 bg-secondary">
                  <tr className="border-b border-border">
                    {["Time", "User", "Store", "Device", "IP", "Action", "Detail"].map((h) => (
                      <th key={h} className="px-3 py-2 text-left text-[10px] font-bold uppercase tracking-wider text-muted-foreground">{h}</th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {(recordsQ.data ?? []).map((r) => (
                    <tr key={r.id} className="border-b border-border/50">
                      <td className="whitespace-nowrap px-3 py-2 font-mono text-[10px] text-muted-foreground">{new Date(r.created_at).toLocaleString()}</td>
                      <td className="px-3 py-2 text-xs font-bold">{r.user_name}</td>
                      <td className="px-3 py-2 text-xs text-muted-foreground">{stores.find((st) => st.id === r.store_id)?.name ?? "All Stores"}</td>
                      <td className="px-3 py-2 text-[10px] text-muted-foreground">{r.device_type || "—"}</td>
                      <td className="px-3 py-2 font-mono text-[10px] text-muted-foreground">{r.ip_address || "—"}</td>
                      <td className="px-3 py-2">
                        <span className="rounded-full bg-secondary px-2 py-0.5 text-[9px] font-bold uppercase text-muted-foreground">{r.action}</span>
                      </td>
                      <td className="max-w-[200px] truncate px-3 py-2 text-[10px] text-muted-foreground">{r.detail || "—"}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>
        )}
      </div>

      {resetPwUserId && (
        <Modal size="sm" title="Reset Password" onClose={() => setResetPwUserId(null)}>
          <p className="-mt-3 mb-4 text-xs text-muted-foreground">
            For: <strong>{users.find((u) => u.id === resetPwUserId)?.name}</strong>
          </p>
          <input
            type="password"
            placeholder="New password (min 8 chars)"
            value={newPassword}
            onChange={(e) => setNewPassword(e.target.value)}
            onKeyDown={(e) => e.key === "Enter" && resetPassword()}
            autoFocus
            className="mb-4 w-full rounded-lg border border-input bg-background px-3 py-2 text-sm outline-none focus:border-primary"
          />
          <div className="flex justify-end gap-2">
            <Button size="sm" variant="outline" onClick={() => setResetPwUserId(null)}>
              Cancel
            </Button>
            <Button size="sm" onClick={resetPassword} disabled={saving || newPassword.length < 8}>
              {saving ? "Resetting…" : "Reset Password"}
            </Button>
          </div>
        </Modal>
      )}
    </div>
  );
}
