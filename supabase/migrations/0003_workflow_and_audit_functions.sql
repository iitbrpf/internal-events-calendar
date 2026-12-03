-- ============================================================================
-- Migration 0003: Approval Workflow RPCs, Integrity Triggers, and Audit Logging
-- Institutional Event Calendar & Management System
-- ============================================================================

-- ----------------------------------------------------------------------------
-- 1. Profile protection trigger (defense-in-depth against lockout & escalation)
-- ----------------------------------------------------------------------------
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

DROP TRIGGER IF EXISTS trg_protect_profile_changes ON public.profiles;
CREATE TRIGGER trg_protect_profile_changes
  BEFORE UPDATE ON public.profiles
  FOR EACH ROW
  EXECUTE FUNCTION public.protect_profile_changes();

-- ----------------------------------------------------------------------------
-- 2. Event workflow & content integrity trigger
--    - Auto-populates created_by / updated_by
--    - Prevents non-Super Admin from altering created_by or published_at
--    - Automatically returns PUBLISHED events to PENDING_APPROVAL on significant edits
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.enforce_event_workflow_rules()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_caller_role TEXT;
  v_in_workflow_rpc BOOLEAN;
  v_significant_change BOOLEAN;
BEGIN
  -- Allow migrations / service_role seeding when auth.uid() is NULL
  IF auth.uid() IS NULL THEN
    RETURN NEW;
  END IF;

  v_caller_role := public.get_current_user_role();
  v_in_workflow_rpc := coalesce(current_setting('app.workflow_rpc', true), '') = 'true';

  IF TG_OP = 'INSERT' THEN
    IF NEW.created_by IS NULL THEN
      NEW.created_by := auth.uid();
    END IF;
    NEW.updated_by := auth.uid();

    IF v_caller_role <> 'SUPER_ADMIN' THEN
      NEW.created_by := auth.uid();
      NEW.published_at := NULL;
      IF NEW.status NOT IN ('DRAFT', 'PENDING_APPROVAL') THEN
        RAISE EXCEPTION 'Only DRAFT or PENDING_APPROVAL status is allowed on creation.'
          USING ERRCODE = '42501';
      END IF;
    ELSE
      IF NEW.status = 'PUBLISHED' AND NEW.published_at IS NULL THEN
        NEW.published_at := NOW();
      END IF;
    END IF;

    RETURN NEW;
  END IF;

  IF TG_OP = 'UPDATE' THEN
    NEW.updated_by := auth.uid();

    -- Trusted RPCs (approve/reject/publish/submit/return_to_draft) handle their own checks
    IF v_in_workflow_rpc THEN
      RETURN NEW;
    END IF;

    IF v_caller_role <> 'SUPER_ADMIN' THEN
      -- Preserve immutable ownership and publication metadata
      NEW.created_by := OLD.created_by;

      -- Detect significant content edits
      v_significant_change := (
        NEW.title IS DISTINCT FROM OLD.title
        OR NEW.description IS DISTINCT FROM OLD.description
        OR NEW.start_date IS DISTINCT FROM OLD.start_date
        OR NEW.end_date IS DISTINCT FROM OLD.end_date
        OR NEW.location IS DISTINCT FROM OLD.location
        OR NEW.organizer IS DISTINCT FROM OLD.organizer
        OR NEW.category IS DISTINCT FROM OLD.category
        OR NEW.banner_url IS DISTINCT FROM OLD.banner_url
        OR NEW.registration_url IS DISTINCT FROM OLD.registration_url
        OR NEW.event_page_url IS DISTINCT FROM OLD.event_page_url
      );

      -- Published events cannot be silently modified: return to PENDING_APPROVAL
      IF OLD.status = 'PUBLISHED' AND v_significant_change THEN
        NEW.status := 'PENDING_APPROVAL';
        NEW.published_at := NULL;
      ELSIF OLD.status = 'APPROVED' AND v_significant_change THEN
        -- Editing an approved event also invalidates prior approval
        NEW.status := 'PENDING_APPROVAL';
        NEW.published_at := NULL;
      ELSE
        NEW.published_at := OLD.published_at;
      END IF;
    ELSE
      -- SUPER_ADMIN managing publication timestamp cleanly
      IF NEW.status = 'PUBLISHED' AND OLD.status <> 'PUBLISHED' AND NEW.published_at IS NULL THEN
        NEW.published_at := NOW();
      ELSIF NEW.status <> 'PUBLISHED' THEN
        NEW.published_at := NULL;
      END IF;
    END IF;

    RETURN NEW;
  END IF;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_enforce_event_workflow_rules ON public.events;
CREATE TRIGGER trg_enforce_event_workflow_rules
  BEFORE INSERT OR UPDATE ON public.events
  FOR EACH ROW
  EXECUTE FUNCTION public.enforce_event_workflow_rules();

-- ----------------------------------------------------------------------------
-- 3. Automatic append-only audit log triggers (events & profiles)
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.log_event_audit()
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
    VALUES (auth.uid(), 'EVENT_CREATED', 'EVENT', NEW.id, NULL, to_jsonb(NEW));
    RETURN NEW;
  ELSIF TG_OP = 'UPDATE' THEN
    IF OLD.status IS DISTINCT FROM NEW.status THEN
      v_action := 'EVENT_STATUS_' || NEW.status;
    ELSE
      v_action := 'EVENT_UPDATED';
    END IF;
    INSERT INTO public.audit_logs (user_id, action, entity_type, entity_id, old_values, new_values)
    VALUES (auth.uid(), v_action, 'EVENT', NEW.id, to_jsonb(OLD), to_jsonb(NEW));
    RETURN NEW;
  ELSIF TG_OP = 'DELETE' THEN
    INSERT INTO public.audit_logs (user_id, action, entity_type, entity_id, old_values, new_values)
    VALUES (auth.uid(), 'EVENT_DELETED', 'EVENT', OLD.id, to_jsonb(OLD), NULL);
    RETURN OLD;
  END IF;
  RETURN NULL;
END;
$$;

DROP TRIGGER IF EXISTS trg_log_event_audit ON public.events;
CREATE TRIGGER trg_log_event_audit
  AFTER INSERT OR UPDATE OR DELETE ON public.events
  FOR EACH ROW
  EXECUTE FUNCTION public.log_event_audit();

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

DROP TRIGGER IF EXISTS trg_log_profile_audit ON public.profiles;
CREATE TRIGGER trg_log_profile_audit
  AFTER INSERT OR UPDATE ON public.profiles
  FOR EACH ROW
  EXECUTE FUNCTION public.log_profile_audit();

-- ----------------------------------------------------------------------------
-- 4. Secure Approval Workflow RPC Functions
--    - Strict auth.uid() + active role validation inside every function
--    - CEO can approve/reject/publish WITHOUT any content-edit privileges
--    - Safe fixed search_path = public
--    - Explicit REVOKE/GRANT execute permissions
-- ----------------------------------------------------------------------------

-- 4a. Submit DRAFT or REJECTED event for CEO approval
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
  v_role := public.get_current_user_role();
  IF v_role NOT IN ('SUPER_ADMIN', 'HEAD_OF_OFFICE', 'MARKETING') THEN
    RAISE EXCEPTION 'Unauthorized: only Super Admin, Head of Office, or Marketing can submit events for approval.'
      USING ERRCODE = '42501';
  END IF;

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

-- 4b. Return a REJECTED event to DRAFT for revision
CREATE OR REPLACE FUNCTION public.return_rejected_to_draft(p_event_id UUID)
RETURNS public.events
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_role TEXT;
  v_event public.events;
BEGIN
  v_role := public.get_current_user_role();
  IF v_role NOT IN ('SUPER_ADMIN', 'HEAD_OF_OFFICE', 'MARKETING') THEN
    RAISE EXCEPTION 'Unauthorized: only Super Admin, Head of Office, or Marketing can return rejected events to draft.'
      USING ERRCODE = '42501';
  END IF;

  SELECT * INTO v_event FROM public.events WHERE id = p_event_id FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Event not found.' USING ERRCODE = 'P0002';
  END IF;

  IF v_role = 'MARKETING' AND NOT public.is_same_marketing_team(v_event.created_by) THEN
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

-- 4c. Approve a PENDING_APPROVAL event (CEO or SUPER_ADMIN only; content untouched)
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
  v_role TEXT;
  v_event public.events;
BEGIN
  v_role := public.get_current_user_role();
  IF v_role NOT IN ('CEO', 'SUPER_ADMIN') THEN
    RAISE EXCEPTION 'Unauthorized: only CEO or Super Admin can approve events.'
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

-- 4d. Reject a PENDING_APPROVAL event with mandatory comment (CEO or SUPER_ADMIN only)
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
  v_role TEXT;
  v_event public.events;
  v_clean_comments TEXT;
BEGIN
  v_role := public.get_current_user_role();
  IF v_role NOT IN ('CEO', 'SUPER_ADMIN') THEN
    RAISE EXCEPTION 'Unauthorized: only CEO or Super Admin can reject events.'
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

-- 4e. Publish an APPROVED event (CEO or SUPER_ADMIN only)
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
  v_role := public.get_current_user_role();
  IF v_role NOT IN ('CEO', 'SUPER_ADMIN') THEN
    RAISE EXCEPTION 'Unauthorized: only CEO or Super Admin can publish events.'
      USING ERRCODE = '42501';
  END IF;

  SELECT * INTO v_event FROM public.events WHERE id = p_event_id FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Event not found.' USING ERRCODE = 'P0002';
  END IF;

  IF v_role = 'CEO' AND v_event.status <> 'APPROVED' THEN
    RAISE EXCEPTION 'CEO can only publish APPROVED events (current status: %).', v_event.status
      USING ERRCODE = 'P0001';
  END IF;

  IF v_role = 'SUPER_ADMIN' AND v_event.status NOT IN ('DRAFT', 'PENDING_APPROVAL', 'APPROVED') THEN
    RAISE EXCEPTION 'Event cannot be published from status %.', v_event.status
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

-- Lock down execute permissions on all workflow RPCs
REVOKE ALL ON FUNCTION public.submit_event_for_approval(UUID) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.return_rejected_to_draft(UUID) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.approve_event(UUID, TEXT) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.reject_event(UUID, TEXT) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.publish_event(UUID) FROM PUBLIC;

GRANT EXECUTE ON FUNCTION public.submit_event_for_approval(UUID) TO authenticated;
GRANT EXECUTE ON FUNCTION public.return_rejected_to_draft(UUID) TO authenticated;
GRANT EXECUTE ON FUNCTION public.approve_event(UUID, TEXT) TO authenticated;
GRANT EXECUTE ON FUNCTION public.reject_event(UUID, TEXT) TO authenticated;
GRANT EXECUTE ON FUNCTION public.publish_event(UUID) TO authenticated;
