"use client";

import { isIronRod, formatRodQty } from "@/lib/iron-rod";
import { fmtI } from "@/lib/format";
import type { Product } from "@/lib/types";

const catBorder = (cat: string) =>
  cat === "Cement" ? "border-t-red-500" : cat === "TMT" ? "border-t-blue-500" : "border-t-emerald-500";

export function ProductGrid({
  products,
  stock,
  cats,
  catF,
  setCatF,
  onAdd,
}: {
  products: Product[];
  stock: Record<string, number>;
  cats: string[];
  catF: string;
  setCatF: (c: string) => void;
  onAdd: (p: Product) => void;
}) {
  return (
    <div>
      <div className="mb-3 flex flex-wrap gap-1.5">
        {cats.map((f) => (
          <button
            key={f}
            onClick={() => setCatF(f)}
            className={`rounded-lg border px-3 py-1.5 text-[11px] font-bold transition-colors ${
              catF === f ? "border-foreground bg-foreground text-background" : "border-border text-muted-foreground hover:border-foreground/40"
            }`}
          >
            {f}
          </button>
        ))}
      </div>
      <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3 xl:grid-cols-4">
        {products
          .filter((p) => catF === "All" || p.cat === catF)
          .map((p) => {
            const qty = stock[p.id] ?? 0;
            const isLow = qty > 0 && qty <= p.low_stock;
            const isOut = qty <= 0;
            const rod = isIronRod(p.cat, p.name);
            return (
              <button
                key={p.id}
                onClick={() => onAdd(p)}
                className={`cursor-pointer rounded-xl border border-border border-t-[3px] text-left ${catBorder(p.cat)} bg-card p-3 transition-all hover:-translate-y-0.5 hover:border-primary ${isOut ? "opacity-60" : ""}`}
              >
                <div className="text-[9px] font-bold uppercase tracking-wider text-muted-foreground">{p.cat}</div>
                <div className="mt-0.5 text-xs font-bold leading-tight">{p.name}</div>
                <div className="mt-1 font-mono text-sm font-extrabold">
                  {fmtI(p.price)} <span className="text-[9px] font-medium text-muted-foreground">/ {p.unit}</span>
                </div>
                <div className={`mt-0.5 text-[10px] font-semibold ${isOut ? "text-red-500" : isLow ? "text-amber-500" : "text-emerald-500"}`}>
                  {isOut ? "⚠ No stock" : rod ? formatRodQty(qty, p.name) : `${qty} ${p.unit}s`}
                </div>
              </button>
            );
          })}
      </div>
    </div>
  );
}
