# 🛡️ CougarX — Account Vault & Team Hub

A modern, bilingual (**Arabic RTL / English LTR**), **Dark / Light** secure workspace for managing personal accounts and shared team selling accounts with real-time sync.

## Features
- **Personal Vault & Shared Work Groups:** Private personal vault per user + unlimited shared work groups with multi-admin support, email invites, and toggleable invite links (`/invite/[code]`).
- **Dynamic Custom Categories & Fields Builder:** Create unified categories with custom WebP icons and drag-and-drop custom fields (`text`, `password`, `email`, `date`, `number`, `select`, `textarea`, `url`, `checkbox`), plus **Import Categories** from any group cleanly (zero accounts copied).
- **Accounts Vault & Smart Delivery Copy:** Cards/Table views, masked passwords with eye toggle, one-click field copy, **Copy for Buyer** (exports only customer-facing fields — never leaks purchase price or profit), private RLS-protected screenshots gallery with Lightbox, and optional Sales/Profit tracking.
- **Role-Based Security (PostgreSQL RLS):**
  - Regular members can view/copy group accounts, add accounts/categories, and edit/restore only their own items.
  - Group admins manage all accounts, categories, statuses, members, Trash permanent deletes, and view the live **Activity Log**.
  - **Sales & Status Visibility Role (`can_view_sales`):** Admins control which members can see account statuses, prices, and profit.
- **Server Owner Suite:**
  - **6 Verification Badge Tiers** (`owner`, `verified`, `pro`, `partner`, `vip`, `staff`) managed from `/admin/verification` (Owner + delegated verifiers).
  - **Privacy-First Owner Analytics Dashboard (`/admin/dashboard`):** Live online count (Supabase Realtime Presence), visits, signups, aggregate counts, and real-time Server Capacity & Quota bars (DB, Storage, MAU, Realtime) — with zero access to users' private account data.
- **Real-Time Sync, Search, Filters & Export:** Instant live sync across all team members via Supabase Realtime, full-text search across all custom fields, multi-filters, and 1-click **JSON / Excel (.xlsx)** export.

## Tech Stack
- **Frontend:** Next.js 16 (App Router, Turbopack), React 19, TypeScript, Tailwind CSS v4
- **Backend:** Supabase (PostgreSQL, Row Level Security, Auth, Storage, Realtime)
- **Hosting:** Vercel

## Local Development
1. Copy `.env.example` to `.env.local` and fill your Supabase URL and Publishable/Anon key.
2. Run `supabase/schema.sql` in your Supabase SQL Editor.
3. Start dev server:
   ```bash
   npm install
   npm run dev
   ```

## Deployment & Setup Guides
- [Deployment & Backup Guide](docs/DEPLOY_AND_BACKUP.md)
- [Google & Facebook OAuth Setup](docs/OAUTH_SETUP.md)
- [Branded Email Templates](docs/email-templates/)
