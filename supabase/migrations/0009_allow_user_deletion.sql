-- ============================================================================
-- Migration 0009: Safe User Deletion (Preserve Events, Approvals & Audit Logs)
-- Switches user foreign keys from ON DELETE RESTRICT to ON DELETE SET NULL so
-- Super Admin can permanently delete a staff account without breaking history.
-- ============================================================================

-- 1. event_approvals.reviewer_id -> nullable + ON DELETE SET NULL
ALTER TABLE public.event_approvals
  ALTER COLUMN reviewer_id DROP NOT NULL;

ALTER TABLE public.event_approvals
  DROP CONSTRAINT IF EXISTS event_approvals_reviewer_id_fkey;

ALTER TABLE public.event_approvals
  ADD CONSTRAINT event_approvals_reviewer_id_fkey
  FOREIGN KEY (reviewer_id) REFERENCES public.profiles(id) ON DELETE SET NULL;

-- 2. import_jobs.uploaded_by -> nullable + ON DELETE SET NULL
ALTER TABLE public.import_jobs
  ALTER COLUMN uploaded_by DROP NOT NULL;

ALTER TABLE public.import_jobs
  DROP CONSTRAINT IF EXISTS import_jobs_uploaded_by_fkey;

ALTER TABLE public.import_jobs
  ADD CONSTRAINT import_jobs_uploaded_by_fkey
  FOREIGN KEY (uploaded_by) REFERENCES public.profiles(id) ON DELETE SET NULL;

-- 3. event_change_requests.requested_by -> nullable + ON DELETE SET NULL
ALTER TABLE public.event_change_requests
  ALTER COLUMN requested_by DROP NOT NULL;

ALTER TABLE public.event_change_requests
  DROP CONSTRAINT IF EXISTS event_change_requests_requested_by_fkey;

ALTER TABLE public.event_change_requests
  ADD CONSTRAINT event_change_requests_requested_by_fkey
  FOREIGN KEY (requested_by) REFERENCES public.profiles(id) ON DELETE SET NULL;
