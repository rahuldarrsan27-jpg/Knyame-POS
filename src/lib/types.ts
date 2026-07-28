// ─── Domain types (ported from the original supabase-api.ts) ──────────────────

export interface AppUser {
  id: string;
  name: string;
  role: string;
  initials: string;
  store_id: number | null;
  region?: string | null;
  stores?: Store | null;
}

export interface Store {
  id: number;
  name: string;
  city: string;
  code: string;
}

export interface Product {
  id: string;
  name: string;
  cat: string;
  unit: string;
  price: number;
  cost: number;
  low_stock: number;
  piece_price?: number | null;
}

export interface CartItem {
  pid: string;
  name: string;
  qty: number;
  price: number;
  cost: number;
  unit: string;
  cat: string;
  iDisc: number;
}

export interface BillItem {
  pid: string;
  name: string;
  qty: number;
  price: number;
  cost: number;
  unit: string;
  iDisc: number;
  lineEx: number;
  lineVat: number;
  line: number;
}

export interface Bill {
  id: string;
  date: string;
  cid: string | null;
  cname: string;
  items: BillItem[];
  totalEx: number;
  totalVat: number;
  total: number;
  paid: number;
  bal: number;
  billDisc: number;
  mode: string;
  status: string;
  vatApplied: boolean;
  voided?: boolean;
  voidedAt?: string | null;
  isCorrection?: boolean;
  correctionOf?: string | null;
  storeId?: number;
}

export interface Customer {
  id: string;
  name: string;
  phone: string | null;
  credit_limit: number;
  outstanding: number;
  store_id: number;
}

export interface PurchaseOrder {
  id: string;
  sid: number;
  supName: string;
  date: string;
  total: number;
  status: string;
  items: { pid: string; name: string; qty: number; cost: number; line: number }[];
}

export interface StockReceipt {
  id: string;
  sid: number;
  date: string;
  waybill: string | null;
  truck: string | null;
  recordedBy: string | null;
  items: { pid: string; name: string; qty: number; unit: string }[];
}

export interface Transfer {
  id: string;
  fromSid: number;
  toSid: number;
  pid: string;
  name: string;
  qty: number;
  note: string | null;
  by: string | null;
  date: string;
}

export interface TransferRequest {
  id: string;
  requestingStore: number;
  sourceStore: number;
  status: string;
  requestedBy: string | null;
  approvedAt: string | null;
  receivedAt: string | null;
  rejectionReason: string | null;
  createdAt: string;
  items: { id: string; productId: string; productName: string; qty: number; unit: string }[];
}

export interface Expense {
  id: string;
  sid: number;
  date: string;
  cat: string;
  amount: number;
  desc: string | null;
  by: string | null;
}

export interface Shift {
  open: string;
  openCash: number;
  close: string | null;
  closeCash: number | null;
  by: string | null;
  dbId: string;
}

export interface AuditEntry {
  id: string;
  ts: string;
  action: string;
  detail: string | null;
  user: string | null;
  storeId: number | null;
}

export interface DraftBill {
  id: string;
  cname: string | null;
  items: unknown;
  total: number;
}

export interface BankDeposit {
  id: string;
  storeId: number;
  amount: number;
  depositDate: string;
  depositTime: string;
  dayOfWeek: string;
  personnelName: string;
  notes: string | null;
  recordedBy: string | null;
  createdAt: string;
}

export interface DailyCash {
  storeId: number;
  date: string;
  openingCash: number;
  totalSales: number;
  totalExpenses: number;
  closingCash: number;
}

export interface SaleEditRequest {
  id: string;
  saleId: string;
  storeId: number;
  requestedBy: string | null;
  originalData: unknown;
  requestedData: unknown;
  reason: string;
  status: string;
  reviewedBy: string | null;
  reviewNote: string | null;
  createdAt: string;
  reviewedAt: string | null;
}

export interface Return {
  id: string;
  storeId: number;
  date: string;
  invoiceId: string | null;
  customerName: string;
  items: unknown;
  total: number;
  reason: string | null;
  processedBy: string | null;
}

export interface ActiveSession {
  id: string;
  user_id: string;
  user_name: string;
  store_id: number | null;
  logged_in_at: string;
  last_active: string;
  device_info: string | null;
  ip_address: string | null;
  device_type: string | null;
}

export interface LoginRecord {
  id: string;
  user_id: string;
  user_name: string;
  store_id: number | null;
  action: string;
  created_at: string;
  detail: string | null;
  ip_address: string | null;
  device_type: string | null;
  duration_minutes: number | null;
}
