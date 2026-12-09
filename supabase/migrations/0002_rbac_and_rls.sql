-- ============================================================================
-- Migration 0002: RBAC Helper Functions & Row Level Security (RLS) Policies
-- Institutional Event Calendar & Management System
-- ============================================================================

-- ----------------------------------------------------------------------------
-- 1. Non-recursive SECURITY DEFINER RBAC helper functions
--    - Safe fixed search_path = public
--    - Returns NULL for inactive or unauthenticated users
--    - Revoked from PUBLIC and anon; granted only to authenticated
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.get_current_user_role()
RETURNS TEXT
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT p.role
  FROM public.profiles p
  WHERE p.id = auth.uid()
    AND p.is_active = TRUE
  LIMIT 1;
$$;

CREATE OR REPLACE FUNCTION public.is_active_user()
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.profiles p
    WHERE p.id = auth.uid()
      AND p.is_active = TRUE
  );
$$;

CREATE OR REPLACE FUNCTION public.is_same_marketing_team(p_creator_id UUID)
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.profiles me
    JOIN public.profiles creator ON creator.id = p_creator_id
    WHERE me.id = auth.uid()
      AND me.is_active = TRUE
      AND me.role = 'MARKETING'
      AND creator.role = 'MARKETING'
      AND (
        me.id = creator.id
        OR coalesce(lower(trim(me.department)), '') = coalesce(lower(trim(creator.department)), '')
      )
  );
$$;

REVOKE ALL ON FUNCTION public.get_current_user_role() FROM PUBLIC;
REVOKE ALL ON FUNCTION public.is_active_user() FROM PUBLIC;
REVOKE ALL ON FUNCTION public.is_same_marketing_team(UUID) FROM PUBLIC;

GRANT EXECUTE ON FUNCTION public.get_current_user_role() TO authenticated;
GRANT EXECUTE ON FUNCTION public.is_active_user() TO authenticated;
GRANT EXECUTE ON FUNCTION public.is_same_marketing_team(UUID) TO authenticated;

-- ----------------------------------------------------------------------------
-- 1b. Explicit least-privilege table grants (RLS policies enforce row-level rules)
-- ----------------------------------------------------------------------------
REVOKE ALL ON public.profiles FROM anon, authenticated;
REVOKE ALL ON public.events FROM anon, authenticated;
REVOKE ALL ON public.event_approvals FROM anon, authenticated;
REVOKE ALL ON public.audit_logs FROM anon, authenticated;
REVOKE ALL ON public.import_jobs FROM anon, authenticated;

GRANT SELECT ON public.events TO anon;

GRANT SELECT, INSERT, UPDATE ON public.profiles TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.events TO authenticated;
GRANT SELECT ON public.event_approvals TO authenticated;
GRANT SELECT ON public.audit_logs TO authenticated;
GRANT SELECT, INSERT ON public.import_jobs TO authenticated;

GRANT ALL ON public.profiles, public.events, public.event_approvals, public.audit_logs, public.import_jobs TO service_role;

-- ----------------------------------------------------------------------------
-- 2. Enable RLS on all application tables
--    Note: Keep ENABLE ROW LEVEL SECURITY (without FORCE) so that anon and
--    authenticated requests are strictly enforced by RLS while SECURITY DEFINER
--    workflow/audit functions owned by postgres operate without RLS recursion.
-- ----------------------------------------------------------------------------
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.events ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.event_approvals ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.audit_logs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.import_jobs ENABLE ROW LEVEL SECURITY;

-- ----------------------------------------------------------------------------
-- 3. profiles policies
--    - Anonymous users: NO access
--    - Authenticated users: can read own profile (allows inactive-account check)
--    - Active authenticated users: can read staff directory (creator/reviewer names)
--    - Only active SUPER_ADMIN can create or update profiles/roles
--    - No client DELETE (use is_active = false to preserve audit integrity)
-- ----------------------------------------------------------------------------
DROP POLICY IF EXISTS profiles_select_own ON public.profiles;
CREATE POLICY profiles_select_own
  ON public.profiles
  FOR SELECT
  TO authenticated
  USING (id = auth.uid());

DROP POLICY IF EXISTS profiles_select_staff ON public.profiles;
CREATE POLICY profiles_select_staff
  ON public.profiles
  FOR SELECT
  TO authenticated
  USING (public.is_active_user());

DROP POLICY IF EXISTS profiles_insert_super_admin ON public.profiles;
CREATE POLICY profiles_insert_super_admin
  ON public.profiles
  FOR INSERT
  TO authenticated
  WITH CHECK (public.get_current_user_role() = 'SUPER_ADMIN');

DROP POLICY IF EXISTS profiles_update_super_admin ON public.profiles;
CREATE POLICY profiles_update_super_admin
  ON public.profiles
  FOR UPDATE
  TO authenticated
  USING (public.get_current_user_role() = 'SUPER_ADMIN')
  WITH CHECK (public.get_current_user_role() = 'SUPER_ADMIN');

-- ----------------------------------------------------------------------------
-- 4. events policies
--    - Public (anon): SELECT PUBLISHED events ONLY
--    - Active authenticated users: SELECT all events
--    - SUPER_ADMIN: full INSERT, UPDATE, DELETE
--    - HEAD_OF_OFFICE: INSERT (DRAFT/PENDING_APPROVAL), UPDATE any event (status restricted to DRAFT/PENDING_APPROVAL)
--    - MARKETING: INSERT (DRAFT/PENDING_APPROVAL), UPDATE own/team events only (status restricted to DRAFT/PENDING_APPROVAL)
--    - CEO: NO direct INSERT, UPDATE, or DELETE (approves/rejects/publishes strictly via SECURITY DEFINER RPCs)
-- ----------------------------------------------------------------------------
DROP POLICY IF EXISTS events_select_public ON public.events;
CREATE POLICY events_select_public
  ON public.events
  FOR SELECT
  TO anon
  USING (status = 'PUBLISHED');

DROP POLICY IF EXISTS events_select_authenticated ON public.events;
CREATE POLICY events_select_authenticated
  ON public.events
  FOR SELECT
  TO authenticated
  USING (public.is_active_user());

DROP POLICY IF EXISTS events_insert_super_admin ON public.events;
CREATE POLICY events_insert_super_admin
  ON public.events
  FOR INSERT
  TO authenticated
  WITH CHECK (public.get_current_user_role() = 'SUPER_ADMIN');

DROP POLICY IF EXISTS events_insert_editors ON public.events;
CREATE POLICY events_insert_editors
  ON public.events
  FOR INSERT
  TO authenticated
  WITH CHECK (
    public.get_current_user_role() IN ('HEAD_OF_OFFICE', 'MARKETING')
    AND status IN ('DRAFT', 'PENDING_APPROVAL')
    AND created_by = auth.uid()
    AND published_at IS NULL
  );

DROP POLICY IF EXISTS events_update_super_admin ON public.events;
CREATE POLICY events_update_super_admin
  ON public.events
  FOR UPDATE
  TO authenticated
  USING (public.get_current_user_role() = 'SUPER_ADMIN')
  WITH CHECK (public.get_current_user_role() = 'SUPER_ADMIN');

DROP POLICY IF EXISTS events_update_head_of_office ON public.events;
CREATE POLICY events_update_head_of_office
  ON public.events
  FOR UPDATE
  TO authenticated
  USING (public.get_current_user_role() = 'HEAD_OF_OFFICE')
  WITH CHECK (
    public.get_current_user_role() = 'HEAD_OF_OFFICE'
    AND status IN ('DRAFT', 'PENDING_APPROVAL')
  );

DROP POLICY IF EXISTS events_update_marketing ON public.events;
CREATE POLICY events_update_marketing
  ON public.events
  FOR UPDATE
  TO authenticated
  USING (
    public.get_current_user_role() = 'MARKETING'
    AND public.is_same_marketing_team(created_by)
  )
  WITH CHECK (
    public.get_current_user_role() = 'MARKETING'
    AND public.is_same_marketing_team(created_by)
    AND status IN ('DRAFT', 'PENDING_APPROVAL')
  );

DROP POLICY IF EXISTS events_delete_super_admin ON public.events;
CREATE POLICY events_delete_super_admin
  ON public.events
  FOR DELETE
  TO authenticated
  USING (public.get_current_user_role() = 'SUPER_ADMIN');

-- ----------------------------------------------------------------------------
-- 5. event_approvals policies
--    - Anonymous users: NO access
--    - Active authenticated users: SELECT only
--    - Direct INSERT/UPDATE/DELETE blocked; written only by workflow RPCs
-- ----------------------------------------------------------------------------
DROP POLICY IF EXISTS event_approvals_select_authenticated ON public.event_approvals;
CREATE POLICY event_approvals_select_authenticated
  ON public.event_approvals
  FOR SELECT
  TO authenticated
  USING (public.is_active_user());

-- ----------------------------------------------------------------------------
-- 6. audit_logs policies
--    - Anonymous users: NO access
--    - Active SUPER_ADMIN: SELECT only
--    - Direct INSERT/UPDATE/DELETE blocked for ALL roles; written only by triggers/functions
-- ----------------------------------------------------------------------------
DROP POLICY IF EXISTS audit_logs_select_super_admin ON public.audit_logs;
CREATE POLICY audit_logs_select_super_admin
  ON public.audit_logs
  FOR SELECT
  TO authenticated
  USING (public.get_current_user_role() = 'SUPER_ADMIN');

-- ----------------------------------------------------------------------------
-- 7. import_jobs policies
--    - Anonymous users: NO access
--    - SUPER_ADMIN: SELECT all, INSERT own
--    - HEAD_OF_OFFICE & MARKETING: SELECT own, INSERT own
--    - CEO: NO import permissions
-- ----------------------------------------------------------------------------
DROP POLICY IF EXISTS import_jobs_select_super_admin ON public.import_jobs;
CREATE POLICY import_jobs_select_super_admin
  ON public.import_jobs
  FOR SELECT
  TO authenticated
  USING (public.get_current_user_role() = 'SUPER_ADMIN');

DROP POLICY IF EXISTS import_jobs_select_own ON public.import_jobs;
CREATE POLICY import_jobs_select_own
  ON public.import_jobs
  FOR SELECT
  TO authenticated
  USING (
    public.get_current_user_role() IN ('HEAD_OF_OFFICE', 'MARKETING')
    AND uploaded_by = auth.uid()
  );

DROP POLICY IF EXISTS import_jobs_insert_authorized ON public.import_jobs;
CREATE POLICY import_jobs_insert_authorized
  ON public.import_jobs
  FOR INSERT
  TO authenticated
  WITH CHECK (
    public.get_current_user_role() IN ('SUPER_ADMIN', 'HEAD_OF_OFFICE', 'MARKETING')
    AND uploaded_by = auth.uid()
  );
