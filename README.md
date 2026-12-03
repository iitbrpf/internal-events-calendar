# Institutional Event Calendar & Management System

A clean, secure, role-based Event Calendar Management Web Application built with **React + Vite + Tailwind CSS + Supabase (PostgreSQL, Auth, RLS, Storage, Edge Functions)** and **SheetJS (`xlsx`)**.

## Key Features

- **Public Calendar (`/`)**: Institutional two-column layout with Monday-to-Sunday calendar, multi-day event span highlighting, date filtering, `Asia/Kolkata` timezone formatting, and dynamic Supabase data (`PUBLISHED` events only).
- **4-Role RBAC Enforced by PostgreSQL RLS & `SECURITY DEFINER` RPCs**:
  - `SUPER_ADMIN` (`/admin`) — Full event management, bulk approve/publish, Excel import/export, user management, audit logs, settings.
  - `CEO` (`/ceo`) — Read-only event inspection, approve/reject (mandatory comment), publish approved events, bulk approve/publish, executive reports & export. Cannot edit event content.
  - `HEAD_OF_OFFICE` (`/head-of-office`) — Create/edit events across departments, bulk submit, Excel import/export, approval tracking. Cannot delete or publish.
  - `MARKETING` (`/marketing`) — Create/edit own team's events, banner uploads, RSVP/event URLs, Excel import/export, approval tracking. Cannot edit other teams' events, delete, approve, or publish.
- **Approval Workflow**: `DRAFT → PENDING_APPROVAL → APPROVED → PUBLISHED` (with `REJECTED → DRAFT` revision loop and automatic revert to `PENDING_APPROVAL` on significant edits to published events).
- **Excel Import & Export**: Downloadable `.xlsx` template, row-level validation preview, duplicate `external_id` handling (`new_only` vs `update_existing`), import history (`import_jobs`), and filtered `.xlsx`/`.csv` exports.

## Local Development

```powershell
npm install
Copy-Item .env.example .env
# Populate VITE_SUPABASE_URL and VITE_SUPABASE_PUBLISHABLE_KEY in .env
npm run dev
```

## Scripts

- `npm run dev` — Start local Vite dev server (`http://localhost:5173`)
- `npm run build` — Build production bundle into `dist/`
- `npm run preview` — Preview production build locally
- `npm run security:audit` — Run live Supabase API/RLS/RPC/Storage/Auth security verification

See [DEPLOYMENT.md](./DEPLOYMENT.md) for Vercel & Supabase production deployment steps.
