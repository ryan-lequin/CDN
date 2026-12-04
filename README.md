# Dugenio-Nadela Accounting System (staff-only)

React + Vite + Tailwind + TanStack Query + Supabase.

## Setup
1. Run `schema.sql` in your Supabase SQL editor (already done) and make yourself admin.
2. `cp .env.example .env` and fill in your project URL and anon key
   (Supabase Dashboard → Project Settings → API).
3. `npm install`
4. `npm run dev`

## Included so far
- Staff login (Supabase Auth) with protected routes
- Dashboard: counts, engagements and tax filings due in 14 days
- Clients: search, add, edit, activate/deactivate, admin-only delete
- Engagements: filter, search, create from the seeded service list, update status inline

## Next modules
Tax filings page · Documents (Storage upload) · Chart of accounts + journal entries · Financial statements · Invoices & payments · Staff management (admin)
