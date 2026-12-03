-- ============================================================================
-- Migration 0001: Initial Database Schema, Constraints, and Indexes
-- Institutional Event Calendar & Management System
-- ============================================================================

-- Ensure pgcrypto is available for gen_random_uuid()
CREATE EXTENSION IF NOT EXISTS pgcrypto;

-- ----------------------------------------------------------------------------
-- Reusable updated_at trigger function
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.set_updated_at()
RETURNS TRIGGER
LANGUAGE plpgsql
SET search_path = public
AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$;

-- ----------------------------------------------------------------------------
-- A. profiles
-- Linked 1:1 with auth.users. Only pre-created users can log in.
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.profiles (
  id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  full_name TEXT NOT NULL CHECK (length(trim(full_name)) > 0),
  email TEXT NOT NULL UNIQUE CHECK (email ~* '^[^@\s]+@[^@\s]+\.[^@\s]+$'),
  role TEXT NOT NULL CHECK (role IN ('SUPER_ADMIN', 'CEO', 'HEAD_OF_OFFICE', 'MARKETING')),
  department TEXT,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_profiles_role ON public.profiles(role);
CREATE INDEX IF NOT EXISTS idx_profiles_is_active ON public.profiles(is_active);

DROP TRIGGER IF EXISTS trg_profiles_updated_at ON public.profiles;
CREATE TRIGGER trg_profiles_updated_at
  BEFORE UPDATE ON public.profiles
  FOR EACH ROW
  EXECUTE FUNCTION public.set_updated_at();

-- ----------------------------------------------------------------------------
-- B. events
-- Central institutional events table.
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.events (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  external_id TEXT UNIQUE,
  title TEXT NOT NULL CHECK (length(trim(title)) > 0),
  description TEXT,
  start_date TIMESTAMPTZ NOT NULL,
  end_date TIMESTAMPTZ NOT NULL,
  location TEXT,
  organizer TEXT,
  category TEXT,
  banner_url TEXT CHECK (
    banner_url IS NULL
    OR trim(banner_url) = ''
    OR banner_url ~* '^https?://[^\s/$.?#].[^\s]*$'
  ),
  registration_url TEXT CHECK (
    registration_url IS NULL
    OR trim(registration_url) = ''
    OR registration_url ~* '^https?://[^\s/$.?#].[^\s]*$'
  ),
  event_page_url TEXT CHECK (
    event_page_url IS NULL
    OR trim(event_page_url) = ''
    OR event_page_url ~* '^https?://[^\s/$.?#].[^\s]*$'
  ),
  status TEXT NOT NULL DEFAULT 'DRAFT' CHECK (
    status IN ('DRAFT', 'PENDING_APPROVAL', 'APPROVED', 'REJECTED', 'PUBLISHED', 'ARCHIVED')
  ),
  created_by UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  updated_by UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  published_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT chk_events_date_range CHECK (end_date >= start_date)
);

CREATE INDEX IF NOT EXISTS idx_events_start_date ON public.events(start_date);
CREATE INDEX IF NOT EXISTS idx_events_end_date ON public.events(end_date);
CREATE INDEX IF NOT EXISTS idx_events_status ON public.events(status);
CREATE INDEX IF NOT EXISTS idx_events_created_by ON public.events(created_by);
CREATE INDEX IF NOT EXISTS idx_events_published_dates ON public.events(start_date, end_date)
  WHERE status = 'PUBLISHED';

DROP TRIGGER IF EXISTS trg_events_updated_at ON public.events;
CREATE TRIGGER trg_events_updated_at
  BEFORE UPDATE ON public.events
  FOR EACH ROW
  EXECUTE FUNCTION public.set_updated_at();

-- ----------------------------------------------------------------------------
-- C. event_approvals
-- Immutable approval/rejection decision trail.
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.event_approvals (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  event_id UUID NOT NULL REFERENCES public.events(id) ON DELETE CASCADE,
  reviewer_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE RESTRICT,
  action TEXT NOT NULL CHECK (action IN ('APPROVED', 'REJECTED')),
  comments TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT chk_rejection_requires_comment CHECK (
    action <> 'REJECTED' OR length(trim(coalesce(comments, ''))) > 0
  )
);

CREATE INDEX IF NOT EXISTS idx_event_approvals_event_id ON public.event_approvals(event_id);
CREATE INDEX IF NOT EXISTS idx_event_approvals_reviewer_id ON public.event_approvals(reviewer_id);
CREATE INDEX IF NOT EXISTS idx_event_approvals_created_at ON public.event_approvals(created_at DESC);

-- ----------------------------------------------------------------------------
-- D. audit_logs
-- Append-only system audit trail written exclusively by triggers/functions.
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.audit_logs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  action TEXT NOT NULL CHECK (length(trim(action)) > 0),
  entity_type TEXT NOT NULL CHECK (length(trim(entity_type)) > 0),
  entity_id UUID,
  old_values JSONB,
  new_values JSONB,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_audit_logs_entity ON public.audit_logs(entity_type, entity_id);
CREATE INDEX IF NOT EXISTS idx_audit_logs_user_id ON public.audit_logs(user_id);
CREATE INDEX IF NOT EXISTS idx_audit_logs_created_at ON public.audit_logs(created_at DESC);

-- ----------------------------------------------------------------------------
-- E. import_jobs
-- Tracks bulk Excel/CSV import runs and row-level error summaries.
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.import_jobs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  uploaded_by UUID NOT NULL REFERENCES public.profiles(id) ON DELETE RESTRICT,
  file_name TEXT NOT NULL CHECK (length(trim(file_name)) > 0),
  total_rows INTEGER NOT NULL CHECK (total_rows >= 0),
  successful_rows INTEGER NOT NULL CHECK (successful_rows >= 0),
  failed_rows INTEGER NOT NULL CHECK (failed_rows >= 0),
  status TEXT NOT NULL CHECK (status IN ('PENDING', 'COMPLETED', 'PARTIAL', 'FAILED')),
  error_summary JSONB,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT chk_import_row_totals CHECK (successful_rows + failed_rows <= total_rows)
);

CREATE INDEX IF NOT EXISTS idx_import_jobs_uploaded_by ON public.import_jobs(uploaded_by);
CREATE INDEX IF NOT EXISTS idx_import_jobs_created_at ON public.import_jobs(created_at DESC);
