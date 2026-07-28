"use client";

import { useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { Pencil, Check, X, Search, Plus } from "lucide-react";
import { useStore } from "@/lib/store-context";
import { useProducts, useDb } from "@/lib/hooks";
import { productsApi } from "@/lib/api";
import { addProduct } from "@/app/actions/products";
import { fmtI } from "@/lib/format";
import { PageHeader } from "@/components/app/page-header";
import { Button } from "@/components/ui/button";
import type { Product } from "@/lib/types";

const catBadge = (cat: string) =>
  cat === "Cement"
    ? "bg-red-500/15 text-red-400"
    : cat === "TMT"
      ? "bg-blue-500/15 text-blue-400"
      : "bg-emerald-500/15 text-emerald-400";

export default function ProductsPage() {
  const { isAdmin } = useStore();
  const db = useDb();
  const qc = useQueryClient();
  const products = useProducts();
  const list = products.data ?? [];

  const [q, setQ] = useState("");
  const [cat, setCat] = useState("All");
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editPrice, setEditPrice] = useState("");
  const [editPiecePrice, setEditPiecePrice] = useState("");

  const [showAdd, setShowAdd] = useState(false);
  const [nId, setNId] = useState("");
  const [nName, setNName] = useState("");
  const [nCat, setNCat] = useState("Cement");
  const [nUnit, setNUnit] = useState("Bag");
  const [nPrice, setNPrice] = useState("");
  const [nCost, setNCost] = useState("");
  const [nPiece, setNPiece] = useState("");

  const cats = ["All", ...new Set(list.map((p) => p.cat))];
  const filtered = list
    .filter((p) => cat === "All" || p.cat === cat)
    .filter((p) => p.name.toLowerCase().includes(q.toLowerCase()) || p.id.toLowerCase().includes(q.toLowerCase()));

  const startEdit = (p: Product) => {
    setEditingId(p.id);
    setEditPrice(String(p.price));
    setEditPiecePrice(String(p.piece_price ?? ""));
  };

  const saveEdit = async (p: Product) => {
    const price = Number(editPrice);
    const piecePrice = editPiecePrice.trim() ? Number(editPiecePrice) : null;
    if (isNaN(price) || price < 0) return toast.error("Invalid price");
    if (p.cat === "TMT" && (!piecePrice || piecePrice < 0))
      return toast.error("Both tonne and piece price required for iron rods");
    try {
      await productsApi.updatePrice(db, p.id, price, p.cost, p.cat === "TMT" ? piecePrice : undefined);
      toast.success(`${p.name} updated`);
      setEditingId(null);
      qc.invalidateQueries({ queryKey: ["products"] });
    } catch (e) {
      toast.error((e as Error).message);
    }
  };

  const handleAdd = async () => {
    if (!nId.trim() || !nName.trim() || !nPrice) return toast.error("Fill all required fields");
    if (isAdmin && !nCost) return toast.error("Cost price is required");
    if (nCat === "TMT" && (!nPiece.trim() || Number(nPiece) < 0))
      return toast.error("Piece price required for iron rods");
    const price = Number(nPrice);
    const cost = isAdmin ? Number(nCost) : price;
    const res = await addProduct({
      id: nId,
      name: nName,
      cat: nCat,
      unit: nUnit,
      price,
      cost,
      piecePrice: nCat === "TMT" ? Number(nPiece) : null,
    });
    if (!res.ok) return toast.error(res.error);
    toast.success(`${nName.trim()} added`);
    setNId("");
    setNName("");
    setNPrice("");
    setNCost("");
    setNPiece("");
    qc.invalidateQueries({ queryKey: ["products"] });
    qc.invalidateQueries({ queryKey: ["inventory"] });
  };

  return (
    <div className="flex flex-col">
      <PageHeader
        title="Products & Pricing"
        subtitle="Update product selling prices"
        actions={
          <Button size="sm" onClick={() => setShowAdd((v) => !v)}>
            <Plus size={14} /> Add Product
          </Button>
        }
      />

      <div className="p-6">
        {showAdd && (
          <div className="mb-3 space-y-3 rounded-xl border border-border bg-card p-4">
            <h3 className="text-sm font-bold">Add New Product</h3>
            <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
              <Field label="Product Code *">
                <input value={nId} onChange={(e) => setNId(e.target.value)} placeholder="e.g. c5" className={inputCls} />
              </Field>
              <Field label="Product Name *">
                <input value={nName} onChange={(e) => setNName(e.target.value)} placeholder="e.g. Dangote Cement" className={inputCls} />
              </Field>
              <Field label="Category *">
                <select value={nCat} onChange={(e) => setNCat(e.target.value)} className={inputCls}>
                  <option>Cement</option>
                  <option>TMT</option>
                  <option>Roofing</option>
                  <option>Accessories</option>
                  <option>Other</option>
                </select>
              </Field>
              <Field label="Unit *">
                <select value={nUnit} onChange={(e) => setNUnit(e.target.value)} className={inputCls}>
                  <option>Bag</option>
                  <option>Ton</option>
                  <option>Piece</option>
                  <option>Bundle</option>
                  <option>Sheet</option>
                  <option>Roll</option>
                  <option>Box</option>
                  <option>Each</option>
                </select>
              </Field>
            </div>
            <div className="grid grid-cols-2 gap-3 md:grid-cols-3">
              <Field label="Selling Price (GH₵) *">
                <input type="number" min="0" value={nPrice} onChange={(e) => setNPrice(e.target.value)} className={inputCls} />
              </Field>
              {isAdmin && (
                <Field label="Cost Price (GH₵) *">
                  <input type="number" min="0" value={nCost} onChange={(e) => setNCost(e.target.value)} className={inputCls} />
                </Field>
              )}
              {nCat === "TMT" && (
                <Field label="Piece Price (GH₵) *">
                  <input type="number" min="0" value={nPiece} onChange={(e) => setNPiece(e.target.value)} className={inputCls} />
                </Field>
              )}
            </div>
            <div className="flex gap-2">
              <Button size="sm" onClick={handleAdd}>
                <Check size={12} /> Add Product
              </Button>
              <Button size="sm" variant="outline" onClick={() => setShowAdd(false)}>
                Cancel
              </Button>
            </div>
          </div>
        )}

        {/* Filters */}
        <div className="mb-3 flex flex-wrap items-center gap-2">
          <div className="flex max-w-[280px] flex-1 items-center gap-2 rounded-lg border border-border px-3 py-1.5">
            <Search size={14} className="text-muted-foreground" />
            <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search products..." className="flex-1 border-none bg-transparent text-xs outline-none" />
          </div>
          {cats.map((c) => (
            <button
              key={c}
              onClick={() => setCat(c)}
              className={`rounded-lg border px-3 py-1.5 text-[11px] font-bold transition-colors ${
                cat === c ? "border-foreground bg-foreground text-background" : "border-border text-muted-foreground hover:border-foreground/40"
              }`}
            >
              {c}
            </button>
          ))}
        </div>

        <div className="overflow-x-auto rounded-xl border border-border bg-card">
          <table className="w-full border-collapse">
            <thead>
              <tr className="border-b border-border bg-secondary/40">
                {["Code", "Product Name", "Category", "Unit", "Selling Price", "Piece Price", ""].map((h) => (
                  <th key={h} className="px-3 py-2 text-left text-[10px] font-bold uppercase tracking-wider text-muted-foreground">
                    {h}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {filtered.map((p) => {
                const isEditing = editingId === p.id;
                const isTMT = p.cat === "TMT";
                return (
                  <tr key={p.id} className="border-b border-border/50 hover:bg-secondary/30">
                    <td className="px-3 py-2.5 font-mono text-[10px] text-muted-foreground">{p.id}</td>
                    <td className="px-3 py-2.5 text-xs font-bold">{p.name}</td>
                    <td className="px-3 py-2.5">
                      <span className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${catBadge(p.cat)}`}>{p.cat}</span>
                    </td>
                    <td className="px-3 py-2.5 text-xs text-muted-foreground">{p.unit}</td>
                    <td className="px-3 py-2.5">
                      {isEditing ? (
                        <input value={editPrice} onChange={(e) => setEditPrice(e.target.value)} type="number" min="0" step="0.01" autoFocus className="w-24 rounded border border-input bg-background px-2 py-1 text-xs outline-none focus:border-primary" />
                      ) : (
                        <span className="font-mono text-xs font-bold">{fmtI(p.price)}</span>
                      )}
                    </td>
                    <td className="px-3 py-2.5">
                      {isTMT ? (
                        isEditing ? (
                          <input value={editPiecePrice} onChange={(e) => setEditPiecePrice(e.target.value)} type="number" min="0" step="0.01" placeholder="per piece" className="w-32 rounded border border-input bg-background px-2 py-1 text-xs outline-none focus:border-primary" />
                        ) : p.piece_price ? (
                          <span className="font-mono text-xs font-bold">{fmtI(p.piece_price)}</span>
                        ) : (
                          <span className="text-[10px] italic text-muted-foreground">Not set</span>
                        )
                      ) : (
                        <span className="text-xs text-muted-foreground/50">—</span>
                      )}
                    </td>
                    <td className="px-3 py-2.5">
                      {isEditing ? (
                        <div className="flex gap-1">
                          <button onClick={() => saveEdit(p)} className="text-emerald-500 hover:text-emerald-400">
                            <Check size={14} />
                          </button>
                          <button onClick={() => setEditingId(null)} className="text-muted-foreground hover:text-foreground">
                            <X size={14} />
                          </button>
                        </div>
                      ) : (
                        <button onClick={() => startEdit(p)} className="text-muted-foreground transition-colors hover:text-primary">
                          <Pencil size={12} />
                        </button>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}

const inputCls =
  "w-full rounded-lg border border-input bg-background px-3 py-2 text-xs outline-none focus:border-primary";

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div>
      <label className="mb-1 block text-[10px] font-bold uppercase text-muted-foreground">{label}</label>
      {children}
    </div>
  );
}
