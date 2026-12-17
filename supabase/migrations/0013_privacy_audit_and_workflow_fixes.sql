-- ============================================================================
-- Migration 0013: Privacy, Login Audit & Change-Request Fixes
--
-- 1. Stops anonymous visitors reading recipient emails / message text.
-- 2. Lets log_auth_event() record last_login_at for EVERY role (0003's profile
--    protection trigger was silently blocking everyone except SUPER_ADMIN).
-- 3. Gives new standard-role profiles their default privileges when none are set.
-- 4. Applies only the fields a change request actually changed, so approving an
--    older request no longer reverts edits made after it was submitted.
-- 5. Replaces leftover hardcoded role checks with the dynamic privileges of 0006.
-- Safe to re-run.
-- ============================================================================

-- 1. Anonymous visitors: only the columns shown on the public calendar ---------
REVOKE SELECT ON public.event_notifications FROM anon;
GRANT SELECT (id, event_id, recipient_name, domain_name, duty)
  ON public.event_notifications TO anon;

-- Only staff who can create or edit events may notify people about them
DROP POLICY IF EXISTS event_notifications_insert_staff ON public.event_notifications;
CREATE POLICY event_notifications_insert_staff
  ON public.event_notifications FOR INSERT TO authenticated
  WITH CHECK (
    sent_by = auth.uid()
    AND (
      public.user_has_permission('can_create_events')
      OR public.user_has_permission('can_edit_events')
    )
  );

-- 2. Login tracking for every role --------------------------------------------
CREATE OR REPLACE FUNCTION public.protect_profile_changes()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_caller_role TEXT;
  v_remaining_admins INTEGER;
BEGIN
  -- Allow trusted service_role / postgres migrations when auth.uid() is NULL
  IF auth.uid() IS NULL THEN
    RETURN NEW;
  END IF;

  -- A user's own last_login_at stamp (written by log_auth_event) is harmless.
  -- RLS still blocks clients from updating profiles directly.
  IF NEW.id = auth.uid()
     AND (to_jsonb(NEW) - 'last_login_at' - 'updated_at')
       = (to_jsonb(OLD) - 'last_login_at' - 'updated_at') THEN
    RETURN NEW;
  END IF;

  v_caller_role := public.get_current_user_role();

  IF v_caller_role IS DISTINCT FROM 'SUPER_ADMIN' THEN
    RAISE EXCEPTION 'Only an active SUPER_ADMIN can modify user profiles or roles.'
      USING ERRCODE = '42501';
  END IF;

  -- Prevent removing or deactivating the last active SUPER_ADMIN
  IF OLD.role = 'SUPER_ADMIN' AND OLD.is_active = TRUE
     AND (NEW.role <> 'SUPER_ADMIN' OR NEW.is_active = FALSE) THEN
    SELECT COUNT(*) INTO v_remaining_admins
    FROM public.profiles
    WHERE role = 'SUPER_ADMIN'
      AND is_active = TRUE
      AND id <> OLD.id;

    IF v_remaining_admins = 0 THEN
      RAISE EXCEPTION 'Cannot demote or deactivate the last active SUPER_ADMIN.'
        USING ERRCODE = 'P0001';
    END IF;
  END IF;

  RETURN NEW;
END;
$$;

-- Do not log a "User updated" row for every login (USER_LOGIN is already logged)
CREATE OR REPLACE FUNCTION public.log_profile_audit()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_action TEXT;
BEGIN
  IF TG_OP = 'INSERT' THEN
    INSERT INTO public.audit_logs (user_id, action, entity_type, entity_id, old_values, new_values)
    VALUES (auth.uid(), 'USER_CREATED', 'PROFILE', NEW.id, NULL, to_jsonb(NEW));
    RETURN NEW;
  ELSIF TG_OP = 'UPDATE' THEN
    IF (to_jsonb(NEW) - 'last_login_at' - 'updated_at')
     = (to_jsonb(OLD) - 'last_login_at' - 'updated_at') THEN
      RETURN NEW;
    END IF;

    IF OLD.role IS DISTINCT FROM NEW.role THEN
      v_action := 'USER_ROLE_CHANGED';
    ELSIF OLD.is_active IS DISTINCT FROM NEW.is_active THEN
      v_action := CASE WHEN NEW.is_active THEN 'USER_ACTIVATED' ELSE 'USER_DEACTIVATED' END;
    ELSE
      v_action := 'USER_UPDATED';
    END IF;
    INSERT INTO public.audit_logs (user_id, action, entity_type, entity_id, old_values, new_values)
    VALUES (auth.uid(), v_action, 'PROFILE', NEW.id, to_jsonb(OLD), to_jsonb(NEW));
    RETURN NEW;
  END IF;
  RETURN NULL;
END;
$$;

-- 3. Default privileges for new standard-role profiles -------------------------
--    Custom role names stay at zero privileges until an admin grants them.
CREATE OR REPLACE FUNCTION public.set_default_profile_permissions()
RETURNS TRIGGER
LANGUAGE plpgsql
SET search_path = public
AS $$
BEGIN
  IF coalesce(NEW.permissions, '{}'::jsonb) = '{}'::jsonb THEN
    IF NEW.role IN ('SUPER_ADMIN', 'CEO', 'HEAD_OF_OFFICE', 'MARKETING') THEN
      NEW.permissions := public.default_permissions_for_role(NEW.role);
    ELSE
      NEW.permissions := '{}'::jsonb;
    END IF;
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_set_default_profile_permissions ON public.profiles;
CREATE TRIGGER trg_set_default_profile_permissions
  BEFORE INSERT ON public.profiles
  FOR EACH ROW
  EXECUTE FUNCTION public.set_default_profile_permissions();

-- 4. Approve a change request: apply only what the requester changed ------------
CREATE OR REPLACE FUNCTION public.approve_change_request(
  p_request_id UUID,
  p_comments TEXT DEFAULT NULL
)
RETURNS public.events
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_req public.event_change_requests;
  v_event public.events;
  v_p JSONB;
BEGIN
  IF NOT (public.user_has_permission('can_approve_events') AND public.user_has_permission('can_publish_events')) THEN
    RAISE EXCEPTION 'Unauthorized: approval and publishing privileges are required.'
      USING ERRCODE = '42501';
  END IF;

  SELECT * INTO v_req FROM public.event_change_requests WHERE id = p_request_id FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Change request not found.' USING ERRCODE = 'P0002';
  END IF;

  IF v_req.status <> 'PENDING' THEN
    RAISE EXCEPTION 'Only PENDING change requests can be approved (current status: %).', v_req.status
      USING ERRCODE = 'P0001';
  END IF;

  SELECT * INTO v_event FROM public.events WHERE id = v_req.event_id FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Parent event not found.' USING ERRCODE = 'P0002';
  END IF;

  -- Keep only fields whose proposed value differs from the snapshot the
  -- requester was editing; everything else stays as it is on the live event.
  SELECT coalesce(jsonb_object_agg(p.key, p.value), '{}'::jsonb)
  INTO v_p
  FROM jsonb_each(v_req.proposed_values) AS p
  WHERE p.value IS DISTINCT FROM (v_req.previous_values -> p.key);

  IF coalesce((v_p ->> 'end_date')::timestamptz, v_event.end_date)
   < coalesce((v_p ->> 'start_date')::timestamptz, v_event.start_date) THEN
    RAISE EXCEPTION 'The event dates changed after this request was submitted, and applying it would put the end before the start. Reject it and ask for a new edit.'
      USING ERRCODE = '22023';
  END IF;

  PERFORM set_config('app.workflow_rpc', 'true', true);

  UPDATE public.events
  SET title = coalesce(v_p ->> 'title', title),
      description = CASE WHEN v_p ? 'description' THEN v_p ->> 'description' ELSE description END,
      start_date = coalesce((v_p ->> 'start_date')::timestamptz, start_date),
      end_date = coalesce((v_p ->> 'end_date')::timestamptz, end_date),
      location = CASE WHEN v_p ? 'location' THEN v_p ->> 'location' ELSE location END,
      organizer = CASE WHEN v_p ? 'organizer' THEN v_p ->> 'organizer' ELSE organizer END,
      category = coalesce(v_p ->> 'category', category),
      banner_url = CASE WHEN v_p ? 'banner_url' THEN v_p ->> 'banner_url' ELSE banner_url END,
      registration_url = CASE WHEN v_p ? 'registration_url' THEN v_p ->> 'registration_url' ELSE registration_url END,
      event_page_url = CASE WHEN v_p ? 'event_page_url' THEN v_p ->> 'event_page_url' ELSE event_page_url END,
      status = 'PUBLISHED',
      published_at = coalesce(published_at, NOW()),
      version = version + 1,
      updated_by = auth.uid(),
      updated_at = NOW()
  WHERE id = v_req.event_id
  RETURNING * INTO v_event;

  PERFORM set_config('app.workflow_rpc', 'false', true);

  UPDATE public.event_change_requests
  SET status = 'APPROVED',
      reviewed_by = auth.uid(),
      review_comments = NULLIF(trim(coalesce(p_comments, '')), ''),
      reviewed_at = NOW()
  WHERE id = p_request_id;

  UPDATE public.event_change_requests
  SET status = 'SUPERSEDED',
      reviewed_by = auth.uid(),
      review_comments = 'Superseded by approved change request ' || p_request_id::text,
      reviewed_at = NOW()
  WHERE event_id = v_req.event_id
    AND id <> p_request_id
    AND status = 'PENDING';

  INSERT INTO public.event_approvals (event_id, reviewer_id, action, comments)
  VALUES (
    v_req.event_id,
    auth.uid(),
    'APPROVED',
    coalesce(NULLIF(trim(coalesce(p_comments, '')), ''), 'Approved change request')
  );

  RETURN v_event;
END;
$$;

-- 5. Dynamic privileges instead of hardcoded roles ------------------------------
CREATE OR REPLACE FUNCTION public.return_rejected_to_draft(p_event_id UUID)
RETURNS public.events
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_event public.events;
BEGIN
  IF NOT public.user_has_permission('can_edit_events') THEN
    RAISE EXCEPTION 'Unauthorized: your account does not have permission to revise events.'
      USING ERRCODE = '42501';
  END IF;

  SELECT * INTO v_event FROM public.events WHERE id = p_event_id FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Event not found.' USING ERRCODE = 'P0002';
  END IF;

  IF public.get_current_user_role() = 'MARKETING'
     AND NOT public.is_same_marketing_team(v_event.created_by) THEN
    RAISE EXCEPTION 'Unauthorized: Marketing can only revise events created by their own team.'
      USING ERRCODE = '42501';
  END IF;

  IF v_event.status <> 'REJECTED' THEN
    RAISE EXCEPTION 'Only REJECTED events can be returned to DRAFT (current status: %).', v_event.status
      USING ERRCODE = 'P0001';
  END IF;

  PERFORM set_config('app.workflow_rpc', 'true', true);

  UPDATE public.events
  SET status = 'DRAFT',
      updated_by = auth.uid(),
      updated_at = NOW()
  WHERE id = p_event_id
  RETURNING * INTO v_event;

  PERFORM set_config('app.workflow_rpc', 'false', true);

  RETURN v_event;
END;
$$;

DROP POLICY IF EXISTS import_jobs_select_own ON public.import_jobs;
CREATE POLICY import_jobs_select_own
  ON public.import_jobs
  FOR SELECT
  TO authenticated
  USING (
    public.user_has_permission('can_import_excel')
    AND uploaded_by = auth.uid()
  );
