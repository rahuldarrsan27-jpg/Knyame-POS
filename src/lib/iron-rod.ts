// ─── Iron Rod Conversion ─────────────────────────────────────────────────────
// TMT rebar inventory is stored as TOTAL PIECES. These helpers convert between
// tonnes and pieces per rod size. Single source of truth — ported 1:1 from the
// original app (iron-rod-config.ts + ironRodUtils.ts).

export const PIECES_PER_TONNE: Record<string, number> = {
  "8mm": 300,
  "10mm": 180,
  "11.5mm": 150,
  "12mm": 125,
  "14mm": 95,
  "16mm": 70,
  "20mm": 45,
};

/** Extract rod size from a product name, e.g. "Standard Rebar 12mm" -> "12mm". */
export function getRodSize(productName: string): string | null {
  const match = productName.match(/(\d+(?:\.\d+)?mm)/i);
  return match ? match[1].toLowerCase() : null;
}

/** Pieces-per-tonne for a product; null if not a known iron rod. */
export function getPPT(productName: string): number | null {
  const size = getRodSize(productName);
  if (!size) return null;
  return PIECES_PER_TONNE[size] ?? null;
}

/** Is this product a TMT iron rod with a known size? */
export function isIronRod(cat: string, name: string): boolean {
  return cat === "TMT" && getPPT(name) !== null;
}

/** Display total pieces as "X T Y pcs". */
export function formatRodQty(totalPieces: number, productName: string): string {
  const ppt = getPPT(productName);
  if (!ppt || totalPieces === 0) return "0";
  const tonnes = Math.floor(totalPieces / ppt);
  const remaining = totalPieces % ppt;
  if (tonnes === 0) return `${remaining} pcs`;
  if (remaining === 0) return `${tonnes} T`;
  return `${tonnes} T ${remaining} pcs`;
}

const PIECE_UNITS = new Set(["piece", "pieces", "pcs"]);

/**
 * Convert a sale/received quantity to pieces for inventory movement.
 * - Piece units pass through unchanged.
 * - Ton/Tonne units multiply by pieces-per-tonne.
 * - Non-rods pass through unchanged.
 */
export function qtyToPieces(qty: number, unit: string, productName: string): number {
  const ppt = getPPT(productName);
  if (!ppt) return qty;
  if (PIECE_UNITS.has(unit.toLowerCase())) return qty;
  return qty * ppt;
}

export const saleToPieces = qtyToPieces;
export const receiveToPieces = qtyToPieces;

/** Convert a user-entered value (in the given unit) to total pieces. */
export function inputToPieces(value: number, unit: string, productName: string): number {
  return qtyToPieces(value, unit, productName);
}
