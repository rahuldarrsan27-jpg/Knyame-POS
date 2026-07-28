"use client";

import { useMemo, useState } from "react";
import type { Product, CartItem } from "@/lib/types";
import type { SaleItemInput } from "@/app/actions/pos";

/**
 * Encapsulates the POS cart: line items, mutations, discount, and derived
 * totals. Keeps the POS page thin and the money math in one place.
 */
export function usePosCart() {
  const [cart, setCart] = useState<CartItem[]>([]);
  const [disc, setDisc] = useState(0);

  const add = (p: Product) =>
    setCart((prev) => {
      const existing = prev.find((i) => i.pid === p.id);
      if (existing) return prev.map((i) => (i.pid === p.id ? { ...i, qty: i.qty + 1 } : i));
      return [...prev, { pid: p.id, name: p.name, qty: 1, price: p.price, cost: p.cost, unit: p.unit, cat: p.cat, iDisc: 0 }];
    });

  const bump = (pid: string, d: number) =>
    setCart((prev) => prev.map((i) => (i.pid === pid ? { ...i, qty: Math.max(0, i.qty + d) } : i)).filter((i) => i.qty > 0));

  const setQty = (pid: string, qty: number) =>
    setCart((prev) => prev.map((i) => (i.pid === pid ? { ...i, qty: Math.max(1, qty) } : i)));

  const setItemDisc = (pid: string, v: string) =>
    setCart((prev) => prev.map((i) => (i.pid === pid ? { ...i, iDisc: Math.max(0, Number(v) || 0) } : i)));

  const setUnit = (pid: string, unit: string, price: number) =>
    setCart((prev) => prev.map((i) => (i.pid === pid ? { ...i, unit, price } : i)));

  const setPrice = (pid: string, price: number) =>
    setCart((prev) => prev.map((i) => (i.pid === pid ? { ...i, price } : i)));

  const reset = () => {
    setCart([]);
    setDisc(0);
  };

  // Money math (VAT removed — total is subtotal minus discounts).
  const totals = useMemo(() => {
    const subtotal = cart.reduce((s, i) => s + i.qty * i.price, 0);
    const itemDisc = cart.reduce((s, i) => s + (i.iDisc || 0), 0);
    const billDisc = disc || 0;
    const total = Math.max(0, subtotal - itemDisc - billDisc);
    return { subtotal, itemDisc, billDisc, total };
  }, [cart, disc]);

  /** Raw line items for the server (never money totals). */
  const saleItems = (): SaleItemInput[] =>
    cart.map((i) => ({ pid: i.pid, qty: i.qty, unit: i.unit, unitPrice: i.price, itemDisc: i.iDisc || 0 }));

  return { cart, setCart, disc, setDisc, add, bump, setQty, setItemDisc, setUnit, setPrice, reset, totals, saleItems };
}
