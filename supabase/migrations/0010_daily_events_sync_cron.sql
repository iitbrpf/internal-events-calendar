-- ============================================================================
-- Migration 0010: Daily 9:00 AM IST Automated Event Feed Sync (pg_cron + pg_net)
--
-- Schedule: '30 3 * * *' = 03:30 UTC every day = 09:00 AM IST (Asia/Kolkata).
--
-- BEFORE RUNNING:
-- 1. Deploy the Edge Function `sync-aspire-events` (with Verify JWT = OFF).
-- 2. In Supabase Dashboard -> Edge Functions -> Secrets, add:
--      SYNC_CRON_SECRET = <any-strong-random-string>
-- 3. Replace <YOUR_SYNC_CRON_SECRET> below with that exact same secret string,
--    then run this SQL in Supabase SQL Editor.
-- ============================================================================

CREATE EXTENSION IF NOT EXISTS pg_cron;
CREATE EXTENSION IF NOT EXISTS pg_net;

-- Remove old schedule if re-running
SELECT cron.unschedule('daily-aspire-events-sync-9am-ist')
WHERE EXISTS (
  SELECT 1 FROM cron.job WHERE jobname = 'daily-aspire-events-sync-9am-ist'
);

-- Schedule daily sync at 09:00 AM IST (03:30 UTC)
SELECT cron.schedule(
  'daily-aspire-events-sync-9am-ist',
  '30 3 * * *',
  $$
  SELECT net.http_post(
    url := 'https://oshhyjpjndfmcmuqzwyr.supabase.co/functions/v1/sync-aspire-events',
    headers := jsonb_build_object(
      'Content-Type', 'application/json',
      'x-cron-secret', '<YOUR_SYNC_CRON_SECRET>'
    ),
    body := '{}'::jsonb
  );
  $$
);
