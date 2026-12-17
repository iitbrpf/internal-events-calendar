# Institutional Event Calendar & Management System

A clean, secure, role-based Event Calendar Management Web Application built with **React + Vite + Tailwind CSS + Supabase (PostgreSQL, Auth, RLS, Storage, Edge Functions)** and **SheetJS (`xlsx`)**.

## Key Features

- **Public Calendar (`/`)**: Institutional two-column layout with Monday-to-Sunday calendar, multi-day event span highlighting, date filtering, `Asia/Kolkata` timezone formatting, and dynamic Supabase data (`PUBLISHED` events only).
- **Roles & Per-User Privileges Enforced by PostgreSQL RLS & `SECURITY DEFINER` RPCs**:
  - `SUPER_ADMIN` — Full event management, bulk approve/publish, Excel import/export, user management, audit logs, settings.
  - Everyone else gets one page, the **Event Calendar**. What they see on it depends on their privileges: a pen icon (Edit Events), **Create event** with duties (Create Events), and **Approvals** (Approve only). Anyone with **Publish** skips approval: their events and edits go live at once, and waiting events from others show a Publish button. For everyone else, new events and edits wait, and published events stay live meanwhile.
  - Anyone given Manage Users or View Audit Logs also gets the admin dashboard, limited to what they may use.
  - Custom roles — Any role name, with privileges ticked per user in User Management.
- **Workspace addresses**: each user works at `/<department>/<user-id>` (e.g. `/finance/<user-id>`), or `/staff/<user-id>` with no department set. The address never grants access; older addresses such as `/admin` redirect.
- **Approval Workflow**: `DRAFT → PENDING_APPROVAL → APPROVED → PUBLISHED` (with a `REJECTED → DRAFT` revision loop). CEO/PIC edits are queued as change requests; a direct Marketing edit to a published event returns it to `PENDING_APPROVAL`.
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
