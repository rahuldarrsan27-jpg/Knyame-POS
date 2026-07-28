"use client";

import { useMemo } from "react";
import { useQuery, keepPreviousData } from "@tanstack/react-query";
import { createClient } from "@/lib/supabase/client";
import { dAgo } from "@/lib/format";
import {
  storesApi,
  productsApi,
  inventoryApi,
  customersApi,
  invoicesApi,
  expensesApi,
  shiftsApi,
  dailyCashApi,
  bankDepositsApi,
  transferRequestsApi,
  transfersApi,
  poApi,
  stockReceiptsApi,
  returnsApi,
  saleEditRequestsApi,
  auditApi,
  draftsApi,
  ghostStockApi,
  appUsersApi,
  sessionsApi,
  analyticsApi,
  type Db,
} from "@/lib/api";

/** Memoized browser Supabase client for the current session. */
export function useDb(): Db {
  return useMemo(() => createClient(), []);
}

// Reference/domain data changes rarely and is kept fresh by realtime + mutation
// invalidation, so hold it indefinitely — pages that need it render instantly.
export function useStores() {
  const db = useDb();
  return useQuery({ queryKey: ["stores"], queryFn: () => storesApi.getAll(db), staleTime: Infinity });
}

export function useProducts() {
  const db = useDb();
  return useQuery({ queryKey: ["products"], queryFn: () => productsApi.getAll(db), staleTime: Infinity });
}

export function useInventory() {
  const db = useDb();
  return useQuery({ queryKey: ["inventory"], queryFn: () => inventoryApi.getAll(db), staleTime: Infinity });
}

export function useThresholds() {
  const db = useDb();
  return useQuery({ queryKey: ["thresholds"], queryFn: () => inventoryApi.getThresholds(db), staleTime: Infinity });
}

export function useCustomers() {
  const db = useDb();
  return useQuery({ queryKey: ["customers"], queryFn: () => customersApi.getAll(db), staleTime: Infinity });
}

/**
 * Invoices are bounded to a rolling window by default (180 days) so pages never
 * pull the entire historical ledger into the browser. Pass an explicit `from`
 * for wider custom-range reports.
 */
export function useInvoices(from?: string, to?: string) {
  const db = useDb();
  const effFrom = from ?? dAgo(180);
  return useQuery({ queryKey: ["invoices", effFrom, to], queryFn: () => invoicesApi.getAll(db, effFrom, to) });
}

export function useExpenses() {
  const db = useDb();
  return useQuery({ queryKey: ["expenses"], queryFn: () => expensesApi.getAll(db) });
}

export function useShifts() {
  const db = useDb();
  return useQuery({ queryKey: ["shifts"], queryFn: () => shiftsApi.getActive(db) });
}

export function useDailyCash() {
  const db = useDb();
  return useQuery({ queryKey: ["dailyCash"], queryFn: () => dailyCashApi.getAll(db) });
}

export function useBankDeposits() {
  const db = useDb();
  return useQuery({ queryKey: ["bankDeposits"], queryFn: () => bankDepositsApi.getAll(db) });
}

export function useTransferRequests() {
  const db = useDb();
  return useQuery({ queryKey: ["transferRequests"], queryFn: () => transferRequestsApi.getAll(db) });
}

export function useTransfers() {
  const db = useDb();
  return useQuery({ queryKey: ["transfers"], queryFn: () => transfersApi.getAll(db) });
}

export function usePurchaseOrders() {
  const db = useDb();
  return useQuery({ queryKey: ["purchaseOrders"], queryFn: () => poApi.getAll(db) });
}

export function useStockReceipts() {
  const db = useDb();
  return useQuery({ queryKey: ["stockReceipts"], queryFn: () => stockReceiptsApi.getAll(db) });
}

export function useReturns(storeId?: number) {
  const db = useDb();
  return useQuery({ queryKey: ["returns", storeId], queryFn: () => returnsApi.getAll(db, storeId) });
}

export function useSaleEditRequests() {
  const db = useDb();
  return useQuery({ queryKey: ["saleEditRequests"], queryFn: () => saleEditRequestsApi.getAll(db) });
}

export function useAuditLog() {
  const db = useDb();
  return useQuery({ queryKey: ["auditLog"], queryFn: () => auditApi.getAll(db) });
}

export function useDrafts() {
  const db = useDb();
  return useQuery({ queryKey: ["drafts"], queryFn: () => draftsApi.getAll(db) });
}

export function useGhostStock() {
  const db = useDb();
  return useQuery({ queryKey: ["ghostStock"], queryFn: () => ghostStockApi.getAll(db) });
}

export function useAppUsers() {
  const db = useDb();
  return useQuery({ queryKey: ["appUsers"], queryFn: () => appUsersApi.getAll(db) });
}

// ─── Server-side aggregation hooks (summary rows, not the raw ledger) ─────────

export function useDashboardSummary(from: string, to: string, storeId?: number | null) {
  const db = useDb();
  return useQuery({
    queryKey: ["agg", "dashboard", from, to, storeId ?? "all"],
    queryFn: () => analyticsApi.dashboardSummary(db, from, to, storeId),
    placeholderData: keepPreviousData,
  });
}

export function useRevenueSeries(days: number, storeId?: number | null) {
  const db = useDb();
  return useQuery({
    queryKey: ["agg", "series", days, storeId ?? "all"],
    queryFn: () => analyticsApi.revenueSeries(db, days, storeId),
    placeholderData: keepPreviousData,
  });
}

export function useTopProducts(from: string, to: string, limit = 7, storeId?: number | null) {
  const db = useDb();
  return useQuery({
    queryKey: ["agg", "top", from, to, limit, storeId ?? "all"],
    queryFn: () => analyticsApi.topProducts(db, from, to, limit, storeId),
    placeholderData: keepPreviousData,
  });
}

export function usePaymentModes(from: string, to: string, storeId?: number | null) {
  const db = useDb();
  return useQuery({
    queryKey: ["agg", "modes", from, to, storeId ?? "all"],
    queryFn: () => analyticsApi.paymentModes(db, from, to, storeId),
    placeholderData: keepPreviousData,
  });
}

export function useStoreRanking(from: string, to: string, enabled = true) {
  const db = useDb();
  return useQuery({
    queryKey: ["agg", "ranking", from, to],
    queryFn: () => analyticsApi.storeRanking(db, from, to),
    enabled,
    placeholderData: keepPreviousData,
  });
}

export function useDailyCashRange(from: string, to: string, storeId?: number | null, enabled = true) {
  const db = useDb();
  return useQuery({
    queryKey: ["agg", "dailyCash", from, to, storeId ?? "all"],
    queryFn: () => analyticsApi.dailyCashRange(db, from, to, storeId),
    enabled,
    placeholderData: keepPreviousData,
  });
}

export function useActiveSessions(enabled = true) {
  const db = useDb();
  return useQuery({ queryKey: ["activeSessions"], queryFn: () => sessionsApi.getAllSessions(db), enabled });
}

export function useLoginRecords(enabled = true) {
  const db = useDb();
  return useQuery({ queryKey: ["loginRecords"], queryFn: () => sessionsApi.getLoginRecords(db), enabled });
}
