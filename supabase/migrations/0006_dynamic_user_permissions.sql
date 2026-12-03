-- ============================================================================
-- Migration 0006: Dynamic Per-User Privileges (JSONB) Enforced by RLS & RPCs
-- Allows SUPER_ADMIN to dynamically assign roles and toggle granular privileges
-- per user from the Admin UI, enforced at the PostgreSQL database level.
-- ============================================================================

-- 1. Helper returning default privilege presets for each role
CREATE OR REPLACE FUNCTION public.default_permissions_for_role(p_role TEXT)
RETURNS JSONB
LANGUAGE sql
IMMUTABLE
SET search_path = public
AS $$
  SELECT CASE p_role
    WHEN 'SUPER_ADMIN' THEN jsonb_build_object(
      'can_create_events', true,
      'can_edit_events', true,
      'can_delete_events', true,
      'can_approve_events', true,
      'can_publish_events', true,
      'can_import_excel', true,
      'can_export_excel', true,
      'can_manage_users', true,
      'can_view_audit_logs', true
    )
    WHEN 'CEO' THEN jsonb_build_object(
      'can_create_events', true,
      'can_edit_events', true,
      'can_delete_events', false,
      'can_approve_events', false,
      'can_publish_events', false,
      'can_import_excel', false,
      'can_export_excel', true,
      'can_manage_users', false,
      'can_view_audit_logs', false
    )
    WHEN 'HEAD_OF_OFFICE' THEN jsonb_build_object(
      'can_create_events', true,
      'can_edit_events', true,
      'can_delete_events', false,
      'can_approve_events', false,
      'can_publish_events', false,
      'can_import_excel', true,
      'can_export_excel', true,
      'can_manage_users', false,
      'can_view_audit_logs', false
    )
    ELSE jsonb_build_object(
      'can_create_events', true,
      'can_edit_events', true,
      'can_delete_events', false,
      'can_approve_events', true,
      'can_publish_events', true,
      'can_import_excel', true,
      'can_export_excel', true,
      'can_manage_users', false,
      'can_view_audit_logs', false
    )
  END;
$$;

-- 2. Allow custom role text (drop hardcoded 4-role check, require non-empty 1-60 chars)
ALTER TABLE public.profiles
  DROP CONSTRAINT IF EXISTS profiles_role_check;

ALTER TABLE public.profiles
  ADD CONSTRAINT profiles_role_not_empty
  CHECK (length(trim(role)) > 0 AND length(trim(role)) <= 60);

-- 2b. Add permissions JSONB column to public.profiles and backfill existing rows
ALTER TABLE public.profiles
  ADD COLUMN IF NOT EXISTS permissions JSONB;

UPDATE public.profiles
SET permissions = public.default_permissions_for_role(role)
WHERE permissions IS NULL;

ALTER TABLE public.profiles
  ALTER COLUMN permissions SET DEFAULT '{}'::jsonb,
  ALTER COLUMN permissions SET NOT NULL;

-- 3. Non-recursive SECURITY DEFINER permission checker for RLS & RPCs
CREATE OR REPLACE FUNCTION public.user_has_permission(p_perm TEXT)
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
      AND (
        p.role = 'SUPER_ADMIN'
        OR coalesce((p.permissions ->> p_perm)::boolean, false) = TRUE
      )
  );
$$;

REVOKE ALL ON FUNCTION public.user_has_permission(TEXT) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.user_has_permission(TEXT) TO authenticated;

-- 4. Update dynamic RLS policies on events, audit_logs, import_jobs
DROP POLICY IF EXISTS events_insert_marketing ON public.events;
DROP POLICY IF EXISTS events_insert_ceo_pic ON public.events;
DROP POLICY IF EXISTS events_insert_dynamic ON public.events;
CREATE POLICY events_insert_dynamic
  ON public.events
  FOR INSERT
  TO authenticated
  WITH CHECK (
    public.user_has_permission('can_create_events')
    AND created_by = auth.uid()
    AND (
      public.get_current_user_role() = 'SUPER_ADMIN'
      OR (status IN ('DRAFT', 'PENDING_APPROVAL') AND published_at IS NULL)
    )
  );

DROP POLICY IF EXISTS events_update_ceo_pic ON public.events;
DROP POLICY IF EXISTS events_update_marketing ON public.events;
DROP POLICY IF EXISTS events_update_dynamic ON public.events;
CREATE POLICY events_update_dynamic
  ON public.events
  FOR UPDATE
  TO authenticated
  USING (
    public.user_has_permission('can_edit_events')
    AND (
      public.get_current_user_role() <> 'MARKETING'
      OR public.is_same_marketing_team(created_by)
    )
  )
  WITH CHECK (
    public.user_has_permission('can_edit_events')
    AND (
      public.get_current_user_role() = 'SUPER_ADMIN'
      OR status IN ('DRAFT', 'PENDING_APPROVAL')
    )
  );

DROP POLICY IF EXISTS events_delete_super_admin ON public.events;
DROP POLICY IF EXISTS events_delete_authorized ON public.events;
CREATE POLICY events_delete_authorized
  ON public.events
  FOR DELETE
  TO authenticated
  USING (public.user_has_permission('can_delete_events'));

DROP POLICY IF EXISTS audit_logs_select_super_admin ON public.audit_logs;
DROP POLICY IF EXISTS audit_logs_select_authorized ON public.audit_logs;
CREATE POLICY audit_logs_select_authorized
  ON public.audit_logs
  FOR SELECT
  TO authenticated
  USING (public.user_has_permission('can_view_audit_logs'));

DROP POLICY IF EXISTS import_jobs_insert_authorized ON public.import_jobs;
CREATE POLICY import_jobs_insert_authorized
  ON public.import_jobs
  FOR INSERT
  TO authenticated
  WITH CHECK (
    public.user_has_permission('can_import_excel')
    AND uploaded_by = auth.uid()
  );

-- 4b. Allow any user with create/edit privileges to submit/revise events
CREATE OR REPLACE FUNCTION public.submit_event_for_approval(p_event_id UUID)
RETURNS public.events
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_role TEXT;
  v_event public.events;
BEGIN
  IF NOT (public.user_has_permission('can_create_events') OR public.user_has_permission('can_edit_events')) THEN
    RAISE EXCEPTION 'Unauthorized: your account does not have permission to submit events.'
      USING ERRCODE = '42501';
  END IF;

  v_role := public.get_current_user_role();
  SELECT * INTO v_event FROM public.events WHERE id = p_event_id FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Event not found.' USING ERRCODE = 'P0002';
  END IF;

  IF v_role = 'MARKETING' AND NOT public.is_same_marketing_team(v_event.created_by) THEN
    RAISE EXCEPTION 'Unauthorized: Marketing can only submit events created by their own team.'
      USING ERRCODE = '42501';
  END IF;

  IF v_event.status NOT IN ('DRAFT', 'REJECTED') THEN
    RAISE EXCEPTION 'Only DRAFT or REJECTED events can be submitted for approval (current status: %).', v_event.status
      USING ERRCODE = 'P0001';
  END IF;

  PERFORM set_config('app.workflow_rpc', 'true', true);

  UPDATE public.events
  SET status = 'PENDING_APPROVAL',
      updated_by = auth.uid(),
      updated_at = NOW()
  WHERE id = p_event_id
  RETURNING * INTO v_event;

  PERFORM set_config('app.workflow_rpc', 'false', true);

  RETURN v_event;
END;
$$;

-- 5. Update approve_event, reject_event, publish_event RPCs to check dynamic permissions
CREATE OR REPLACE FUNCTION public.approve_event(
  p_event_id UUID,
  p_comments TEXT DEFAULT NULL
)
RETURNS public.events
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_event public.events;
BEGIN
  IF NOT public.user_has_permission('can_approve_events') THEN
    RAISE EXCEPTION 'Unauthorized: your account does not have event approval privileges.'
      USING ERRCODE = '42501';
  END IF;

  SELECT * INTO v_event FROM public.events WHERE id = p_event_id FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Event not found.' USING ERRCODE = 'P0002';
  END IF;

  IF v_event.status <> 'PENDING_APPROVAL' THEN
    RAISE EXCEPTION 'Only PENDING_APPROVAL events can be approved (current status: %).', v_event.status
      USING ERRCODE = 'P0001';
  END IF;

  PERFORM set_config('app.workflow_rpc', 'true', true);

  UPDATE public.events
  SET status = 'APPROVED',
      updated_by = auth.uid(),
      updated_at = NOW()
  WHERE id = p_event_id
  RETURNING * INTO v_event;

  PERFORM set_config('app.workflow_rpc', 'false', true);

  INSERT INTO public.event_approvals (event_id, reviewer_id, action, comments)
  VALUES (p_event_id, auth.uid(), 'APPROVED', NULLIF(trim(coalesce(p_comments, '')), ''));

  RETURN v_event;
END;
$$;

CREATE OR REPLACE FUNCTION public.reject_event(
  p_event_id UUID,
  p_comments TEXT
)
RETURNS public.events
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_event public.events;
  v_clean_comments TEXT;
BEGIN
  IF NOT public.user_has_permission('can_approve_events') THEN
    RAISE EXCEPTION 'Unauthorized: your account does not have event rejection privileges.'
      USING ERRCODE = '42501';
  END IF;

  v_clean_comments := trim(coalesce(p_comments, ''));
  IF length(v_clean_comments) = 0 THEN
    RAISE EXCEPTION 'A rejection comment is required.'
      USING ERRCODE = '22023';
  END IF;

  SELECT * INTO v_event FROM public.events WHERE id = p_event_id FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Event not found.' USING ERRCODE = 'P0002';
  END IF;

  IF v_event.status <> 'PENDING_APPROVAL' THEN
    RAISE EXCEPTION 'Only PENDING_APPROVAL events can be rejected (current status: %).', v_event.status
      USING ERRCODE = 'P0001';
  END IF;

  PERFORM set_config('app.workflow_rpc', 'true', true);

  UPDATE public.events
  SET status = 'REJECTED',
      updated_by = auth.uid(),
      updated_at = NOW()
  WHERE id = p_event_id
  RETURNING * INTO v_event;

  PERFORM set_config('app.workflow_rpc', 'false', true);

  INSERT INTO public.event_approvals (event_id, reviewer_id, action, comments)
  VALUES (p_event_id, auth.uid(), 'REJECTED', v_clean_comments);

  RETURN v_event;
END;
$$;

CREATE OR REPLACE FUNCTION public.publish_event(p_event_id UUID)
RETURNS public.events
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_role TEXT;
  v_event public.events;
BEGIN
  IF NOT public.user_has_permission('can_publish_events') THEN
    RAISE EXCEPTION 'Unauthorized: your account does not have event publishing privileges.'
      USING ERRCODE = '42501';
  END IF;

  v_role := public.get_current_user_role();

  SELECT * INTO v_event FROM public.events WHERE id = p_event_id FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Event not found.' USING ERRCODE = 'P0002';
  END IF;

  IF v_role <> 'SUPER_ADMIN' AND v_event.status NOT IN ('APPROVED', 'PENDING_APPROVAL') THEN
    RAISE EXCEPTION 'Cannot publish event from status %.', v_event.status
      USING ERRCODE = 'P0001';
  END IF;

  PERFORM set_config('app.workflow_rpc', 'true', true);

  UPDATE public.events
  SET status = 'PUBLISHED',
      published_at = NOW(),
      updated_by = auth.uid(),
      updated_at = NOW()
  WHERE id = p_event_id
  RETURNING * INTO v_event;

  PERFORM set_config('app.workflow_rpc', 'false', true);

  RETURN v_event;
END;
$$;
