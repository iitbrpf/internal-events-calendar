# Production Deployment Guide (Vercel + Supabase)

## 1. Pre-Deployment Checklist

- [ ] All 4 SQL migrations applied in Supabase (`0001` through `0004`).
- [ ] `supabase/tests/rls_and_rbac_tests.sql` passes cleanly in Supabase SQL Editor.
- [ ] `npm run security:audit` reports **14/14 passed** (including `disable_signup = true`).
- [ ] `npm run build` succeeds with exit code `0`.

## 2. Deploy the User Provisioning Edge Function (Supabase)

Required for Super Admin's **Create Staff User** button:

```powershell
npx supabase login
npx supabase link --project-ref oshhyjpjndfmcmuqzwyr
npx supabase functions deploy admin-create-user
```

Supabase automatically injects `SUPABASE_URL`, `SUPABASE_ANON_KEY`, and `SUPABASE_SERVICE_ROLE_KEY` into the Edge Function runtime — **never** add `SUPABASE_SERVICE_ROLE_KEY` to Vercel or any `VITE_` variable.

## 3. Deploy Frontend to Vercel

### Option A — GitHub + Vercel Dashboard (Recommended)
1. Push this repository to a private GitHub repository (`.env` is gitignored).
2. In [Vercel](https://vercel.com), click **Add New → Project** and import the repository.
3. Verify build settings (auto-detected from Vite):
   - **Framework Preset**: `Vite`
   - **Build Command**: `npm run build`
   - **Output Directory**: `dist`
4. Add **Environment Variables** (Production & Preview):
   - `VITE_SUPABASE_URL` = `https://oshhyjpjndfmcmuqzwyr.supabase.co`
   - `VITE_SUPABASE_PUBLISHABLE_KEY` = `your-sb-publishable-key`
   - `VITE_APP_TIMEZONE` = `Asia/Kolkata`
5. Click **Deploy**. [vercel.json](./vercel.json) automatically configures SPA rewrites and HTTP security headers.

### Option B — Vercel CLI
```powershell
npx vercel --prod
```

## 4. Configure Supabase Production Auth Redirect URLs

In **Supabase Dashboard → Authentication → URL Configuration**:
1. Set **Site URL** to your production URL, e.g.:
   `https://your-project.vercel.app`
2. Under **Redirect URLs**, add:
   - `https://your-project.vercel.app/reset-password`
   - `https://your-project.vercel.app/**`
   - `http://localhost:5173/reset-password` (for local development)
3. Click **Save**.

## 5. Post-Deployment Verification

1. Open `https://your-project.vercel.app` in an incognito window:
   - Confirm only `PUBLISHED` events render on the public calendar.
   - Refresh `/login` directly to verify Vercel SPA rewrites work without 404.
2. Log in and verify all 4 accounts:
   - **Super Admin** (`/admin`): Overview, All Events, Bulk Publish, User Management, Audit Logs.
   - **CEO** (`/ceo`): Pending Approvals, Approve/Reject (mandatory comment), Publish, Reports & Export.
   - **Head of Office** (`/head-of-office`): Create/Edit, Excel Import/Export, Approval Tracking (no Delete/Publish).
   - **Marketing** (`/marketing`): My Team's Events, Banner Upload, Excel Import/Export, Approval Tracking (no Delete/Approve/Publish).
3. Test **Forgot Password** from `/login` and confirm the email link opens `/reset-password` on your production domain.
4. Re-run `npm run security:audit` to confirm production RLS & Auth settings remain locked down.
