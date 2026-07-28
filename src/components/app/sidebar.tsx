"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { LogOut } from "lucide-react";
import { NAV } from "./nav-config";
import { useStore } from "@/lib/store-context";
import { signOut } from "@/app/actions/auth";
import { cn } from "@/lib/utils";

export function Sidebar({ alertCount = 0 }: { alertCount?: number }) {
  const pathname = usePathname();
  const { user, stores, sid, setSid, isAdmin, isOwner, canSwitchStores } = useStore();
  const cities = [...new Set(stores.map((s) => s.city))];

  return (
    <aside className="flex h-svh w-[220px] shrink-0 flex-col border-r border-sidebar-border bg-sidebar">
      {/* Brand */}
      <div className="border-b border-sidebar-border px-4 pb-3 pt-4">
        <h1 className="text-[13px] font-extrabold text-sidebar-foreground">
          <span className="text-primary">KNyame</span> Group
        </h1>
        <div className="mt-0.5 text-[9px] font-bold uppercase tracking-[1.5px] text-primary">
          Distribution Manager
        </div>
      </div>

      {/* Branch selector — anyone who can see more than one store */}
      {canSwitchStores && (
        <div className="border-b border-sidebar-border px-3 py-2.5">
          <label className="mb-1 block text-[9px] font-bold uppercase tracking-wider text-muted-foreground">
            Active Branch
          </label>
          <select
            value={sid}
            onChange={(e) => setSid(Number(e.target.value))}
            className="w-full cursor-pointer rounded-lg border border-input bg-secondary px-2 py-1.5 text-[11px] text-secondary-foreground outline-none"
          >
            {cities.map((city) => (
              <optgroup key={city} label={city}>
                {stores
                  .filter((s) => s.city === city)
                  .map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.name}
                    </option>
                  ))}
              </optgroup>
            ))}
          </select>
        </div>
      )}

      {/* User card */}
      <div className="flex items-center gap-2 border-b border-sidebar-border px-3 py-2.5">
        <div className="flex size-7 items-center justify-center rounded-lg bg-primary text-[9px] font-extrabold text-primary-foreground">
          {user.initials}
        </div>
        <div className="min-w-0 flex-1">
          <div className="truncate text-[11px] font-bold text-sidebar-foreground">{user.name}</div>
          <div className="text-[9px] uppercase text-muted-foreground">{user.role}</div>
          {user.stores && (
            <div className="truncate text-[9px] text-primary/70">{user.stores.name}</div>
          )}
        </div>
      </div>

      {/* Nav */}
      <nav className="flex-1 overflow-y-auto p-2">
        {NAV.map(({ section, items }) => {
          const visible = items.filter((i) => {
            if (i.owner) return isOwner;
            if (i.admin) return isAdmin;
            return true;
          });
          if (visible.length === 0) return null;
          return (
            <div key={section || "main"}>
              {section && (
                <div className="px-2 pb-1 pt-2.5 text-[9px] font-bold uppercase tracking-wider text-muted-foreground">
                  {section}
                </div>
              )}
              {visible.map((item) => {
                const active = pathname === item.href || pathname.startsWith(item.href + "/");
                const badge = item.badge === "alerts" ? alertCount : 0;
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    className={cn(
                      "flex w-full items-center gap-2 rounded-lg px-2.5 py-2 text-left text-[11px] font-semibold transition-colors",
                      active
                        ? "bg-primary text-primary-foreground"
                        : "text-muted-foreground hover:bg-sidebar-accent hover:text-sidebar-foreground",
                    )}
                  >
                    <item.icon size={14} />
                    <span className="flex-1">{item.label}</span>
                    {badge > 0 && (
                      <span
                        className={cn(
                          "rounded-full px-1.5 py-0.5 text-[9px] font-bold",
                          active ? "bg-amber-900 text-amber-100" : "bg-red-500 text-white",
                        )}
                      >
                        {badge}
                      </span>
                    )}
                  </Link>
                );
              })}
            </div>
          );
        })}
      </nav>

      {/* Logout */}
      <div className="border-t border-sidebar-border px-3 py-2">
        <form action={signOut}>
          <button
            type="submit"
            className="flex w-full items-center gap-2 rounded-lg px-2.5 py-2 text-[11px] font-semibold text-red-400 transition-colors hover:bg-red-500/10 hover:text-red-300"
          >
            <LogOut size={14} />
            <span>Logout</span>
          </button>
        </form>
      </div>

      {/* Footer */}
      <div className="border-t border-sidebar-border px-3 py-2.5 text-[10px] text-muted-foreground">
        {new Date().toLocaleDateString("en-GH", {
          weekday: "short",
          day: "numeric",
          month: "short",
          year: "numeric",
        })}
      </div>
    </aside>
  );
}
