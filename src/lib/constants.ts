// ─── Business constants (ported 1:1) ─────────────────────────────────────────

export const VAT_RATE = 0.21;

export const EXPENSE_CATS = [
  "Rent",
  "Utilities",
  "Staff Wages",
  "Transport",
  "Maintenance",
  "Other",
] as const;

export const PAY_MODES = [
  "Cash",
  "Mobile Money",
  "Bank Transfer",
  "Credit",
] as const;

export const SUPPLIERS = [
  { id: "sp1", name: "Dangote Cement GH", products: ["c1", "c2", "c3"] },
  { id: "sp2", name: "Fabrimetal GH", products: ["r1", "r2", "r3", "r4", "r5", "r6", "r7"] },
  { id: "sp3", name: "Accessories Supplier", products: ["a1", "a2"] },
] as const;

export type PayMode = (typeof PAY_MODES)[number];
export type ExpenseCat = (typeof EXPENSE_CATS)[number];
