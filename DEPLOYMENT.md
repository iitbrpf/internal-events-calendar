# Production Deployment Guide (Vercel + Supabase)

## 1. Pre-Deployment Checklist

- [ ] All SQL migrations in `supabase/migrations` applied in order (`0001` through `0014`). In `0010`, replace the cron secret placeholder first (do not commit the real value).
- [ ] `supabase/tests/rls_and_rbac_tests.sql` passes cleanly in Supabase SQL Editor.
- [ ] `npm run security:audit` reports every check passed (including `disable_signup = true`).
- [ ] `npm run build` succeeds with exit code `0`.

## 2. Deploy the Edge Functions (Supabase)

| Function | Used for | Secrets |
|---|---|---|
| `admin-create-user` | Create / bulk-provision users | none |
| `admin-delete-user` | Delete users | none |
| `send-event-notifications` | Outlook duty emails | `MS_TENANT_ID`, `MS_CLIENT_ID`, `MS_CLIENT_SECRET`, `MAIL_FROM` |
| `sync-aspire-events` | Website sync (button + daily 9 AM IST cron) | `SYNC_CRON_SECRET` |

Until the `MS_*` and `MAIL_FROM` secrets are set, notifications are only logged (`SIMULATED_SENT`) and no email is sent.


```powershell
npx supabase login
npx supabase link --project-ref oshhyjpjndfmcmuqzwyr
npx supabase functions deploy admin-create-user
npx supabase functions deploy admin-delete-user
npx supabase functions deploy send-event-notifications
npx supabase functions deploy sync-aspire-events --no-verify-jwt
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

## 4b. Sign in with Microsoft

**In Microsoft Entra** (entra.microsoft.com, needs a Microsoft 365 admin):
1. **App registrations → New registration**. Name: `ASPIRE Event Calendar`.
   - Supported account types: **Accounts in this organizational directory only** (single tenant). Do not choose a multi-tenant or personal option.
   - Redirect URI: **Web**, `https://oshhyjpjndfmcmuqzwyr.supabase.co/auth/v1/callback`
2. On **Overview**, copy the **Application (client) ID** and **Directory (tenant) ID**.
3. **Certificates & secrets → New client secret**. Copy its **Value** (not the Secret ID) and note the expiry date; sign-in stops working when it expires.
4. **Token configuration → Add optional claim → ID → email**.

**In Supabase → Authentication**:
1. **Sign In / Providers → Azure (Microsoft)**: turn it on and enter the client ID, the secret value, and the tenant URL `https://login.microsoftonline.com/<tenant-id>`.
2. Keep **Allow new users to sign up** off. Only people an admin has added can then sign in.
3. **URL Configuration → Redirect URLs**: the production `/**` entry from step 4 covers this. For local development also add `http://localhost:5173/**`.

The email on the calendar account must be the same as the person's Microsoft email. Password sign-in keeps working.

## 5. Post-Deployment Verification

1. Open `https://your-project.vercel.app` in an incognito window:
   - Confirm only `PUBLISHED` events render on the public calendar.
   - Refresh `/login` directly to verify Vercel SPA rewrites work without 404.
2. Log in and verify all 4 accounts:
   - **Super Admin**: Overview, All Events, Bulk Publish, User Management, Audit Logs.
   - **CEO** and **Head of Office / PIC**: one Event Calendar page with a pen icon on events and **Create event**.
   - **Marketing**: the same page; with the publish privilege their events and edits go live at once, and they can publish events waiting from others.
3. Test **Forgot Password** from `/login` and confirm the email link opens `/reset-password` on your production domain.
4. Re-run `npm run security:audit` to confirm production RLS & Auth settings remain locked down.
