-- ============================================================================
-- Migration 0011: Job Domains (Teams), Domain Members & Dummy Email Notifications
-- Enables Super Admin to manage job domains & team members, and allows event
-- creators to tag whole teams or individuals for email notifications (currently
-- stored as SIMULATED_SENT in event_notifications, ready for SMTP/Resend later).
-- ============================================================================

-- 1. Job Domains / Teams table
CREATE TABLE IF NOT EXISTS public.job_domains (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT NOT NULL UNIQUE CHECK (length(trim(name)) > 0 AND length(trim(name)) <= 100),
  description TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 2. Members belonging to each Job Domain
CREATE TABLE IF NOT EXISTS public.domain_members (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  domain_id UUID NOT NULL REFERENCES public.job_domains(id) ON DELETE CASCADE,
  full_name TEXT NOT NULL CHECK (length(trim(full_name)) > 0),
  email TEXT NOT NULL CHECK (email ~* '^[^@\s]+@[^@\s]+\.[^@\s]+$'),
  designation TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (domain_id, email)
);

CREATE INDEX IF NOT EXISTS idx_domain_members_domain_id ON public.domain_members(domain_id);

-- 3. Event Email Notification Log (Dummy / Simulated for now)
CREATE TABLE IF NOT EXISTS public.event_notifications (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  event_id UUID NOT NULL REFERENCES public.events(id) ON DELETE CASCADE,
  recipient_name TEXT NOT NULL,
  recipient_email TEXT NOT NULL,
  domain_name TEXT,
  subject TEXT NOT NULL,
  message TEXT,
  status TEXT NOT NULL DEFAULT 'SIMULATED_SENT' CHECK (
    status IN ('SIMULATED_SENT', 'PENDING', 'SENT', 'FAILED')
  ),
  sent_by UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_event_notifications_event_id ON public.event_notifications(event_id);
CREATE INDEX IF NOT EXISTS idx_event_notifications_created_at ON public.event_notifications(created_at DESC);

-- 4. Enable RLS & explicit least-privilege grants
ALTER TABLE public.job_domains ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.domain_members ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.event_notifications ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON public.job_domains, public.domain_members, public.event_notifications FROM anon, authenticated;

GRANT SELECT, INSERT, UPDATE, DELETE ON public.job_domains TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.domain_members TO authenticated;
GRANT SELECT, INSERT ON public.event_notifications TO authenticated;
GRANT SELECT ON public.event_notifications TO anon;
GRANT ALL ON public.job_domains, public.domain_members, public.event_notifications TO service_role;

-- 5. RLS Policies
-- All active authenticated staff can view job domains & members (to select recipients)
DROP POLICY IF EXISTS job_domains_select_staff ON public.job_domains;
CREATE POLICY job_domains_select_staff
  ON public.job_domains FOR SELECT TO authenticated
  USING (public.is_active_user());

DROP POLICY IF EXISTS job_domains_manage_admin ON public.job_domains;
CREATE POLICY job_domains_manage_admin
  ON public.job_domains FOR ALL TO authenticated
  USING (public.user_has_permission('can_manage_users'))
  WITH CHECK (public.user_has_permission('can_manage_users'));

DROP POLICY IF EXISTS domain_members_select_staff ON public.domain_members;
CREATE POLICY domain_members_select_staff
  ON public.domain_members FOR SELECT TO authenticated
  USING (public.is_active_user());

DROP POLICY IF EXISTS domain_members_manage_admin ON public.domain_members;
CREATE POLICY domain_members_manage_admin
  ON public.domain_members FOR ALL TO authenticated
  USING (public.user_has_permission('can_manage_users'))
  WITH CHECK (public.user_has_permission('can_manage_users'));

DROP POLICY IF EXISTS event_notifications_select_public ON public.event_notifications;
CREATE POLICY event_notifications_select_public
  ON public.event_notifications FOR SELECT TO anon
  USING (
    EXISTS (
      SELECT 1 FROM public.events e
      WHERE e.id = event_notifications.event_id
        AND e.status = 'PUBLISHED'
    )
  );

DROP POLICY IF EXISTS event_notifications_select_staff ON public.event_notifications;
CREATE POLICY event_notifications_select_staff
  ON public.event_notifications FOR SELECT TO authenticated
  USING (public.is_active_user());

DROP POLICY IF EXISTS event_notifications_insert_staff ON public.event_notifications;
CREATE POLICY event_notifications_insert_staff
  ON public.event_notifications FOR INSERT TO authenticated
  WITH CHECK (public.is_active_user() AND sent_by = auth.uid());
