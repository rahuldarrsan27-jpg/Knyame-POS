# K-Nyame Enterprise — POS & Operations

A full rebuild of the K-Nyame multi-store POS / inventory / financials platform on
**Next.js 16 (App Router) + React 19 + TypeScript + Tailwind v4 + shadcn/ui**, backed
by the existing **Supabase** project.

## Why this rebuild is "better" than the original Vite SPA

- **Real routing** — every module is its own App Router route (`src/app/(app)/*`)
  instead of one giant client page.
- **Server-side transactional integrity** — money/stock operations run as Server
  Actions (`src/app/actions/*`) with compensating rollback, not sequential
  client-side writes: checkout, receive-stock, adjust-stock, transfers, returns,
  PO creation, audited deposit deletion.
- **Auth at the edge** — Next 16 `proxy.ts` gates every route; sessions via
  `@supabase/ssr`.
- **Live everywhere** — `RealtimeSync` subscribes to Postgres changes and
  invalidates the matching TanStack Query caches.

## Layout

- `src/lib/` — `iron-rod.ts` (tonne↔piece), `format.ts`, `constants.ts`,
  `types.ts`, `api.ts` (data layer, takes a Supabase client), `hooks.ts`
  (TanStack Query), `selectors.ts` (analytics), `store-context.tsx`,
  `realtime.tsx`, `whatsapp.ts`, `supabase/*`.
- `src/app/(app)/` — the 16 module routes under the shared shell.
- `src/app/actions/` — Server Actions for multi-step writes.

## Develop

```bash
npm run dev      # http://localhost:3001 (see .claude/launch.json)
npm run build
npx tsc --noEmit
```

`.env.local` holds `NEXT_PUBLIC_SUPABASE_URL` / `NEXT_PUBLIC_SUPABASE_ANON_KEY`.

## Modules

Dashboard · POS · Products & Pricing · Inventory (stock/receipts/trucks/adjustment
logs/thresholds/discrepancies) · Customers · Sales Reports · Returns · Purchase
Orders · Stock Transfers (3-step) · Expenses · Financials · Admin Financials ·
Stock Alerts · Audit Log · Stores & Staff · Sale Edit Requests.

## Notes / follow-ups

- Roles come from the trusted `app_users.role` column (owner/manager = admin).
- Governance calls the existing deployed edge functions (`manage-user`,
  `approve-sale-edit`) on the shared Supabase backend.
- **Offline write queue** (from the original) is not yet ported — the app assumes
  connectivity; realtime + query invalidation cover multi-device sync. This is the
  main remaining enhancement.
