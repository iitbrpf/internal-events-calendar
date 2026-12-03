-- ============================================================================
-- Migration 0005: CEO & PIC Direct Calendar Edits -> Marketing Team Approval
--
-- Workflow:
-- - CEO and PIC (HEAD_OF_OFFICE) can create/edit events directly from the
--   calendar page, which automatically puts the event into PENDING_APPROVAL.
-- - MARKETING (and SUPER_ADMIN) review, approve/reject, and publish events
--   to the public calendar.
-- - DELETE remains strictly SUPER_ADMIN only.
-- - Public (anon) still sees ONLY PUBLISHED events.
-- ============================================================================

-- 1. Update RLS policies on public.events
DROP POLICY IF EXISTS events_insert_editors ON public.events;
DROP POLICY IF EXISTS events_insert_marketing ON public.events;
CREATE POLICY events_insert_marketing
  ON public.events
  FOR INSERT
  TO authenticated
  WITH CHECK (
    public.get_current_user_role() = 'MARKETING'
    AND status IN ('DRAFT', 'PENDING_APPROVAL')
    AND created_by = auth.uid()
    AND published_at IS NULL
  );

DROP POLICY IF EXISTS events_insert_ceo_pic ON public.events;
CREATE POLICY events_insert_ceo_pic
  ON public.events
  FOR INSERT
  TO authenticated
  WITH CHECK (
    public.get_current_user_role() IN ('CEO', 'HEAD_OF_OFFICE')
    AND status = 'PENDING_APPROVAL'
    AND created_by = auth.uid()
    AND published_at IS NULL
  );

DROP POLICY IF EXISTS events_update_head_of_office ON public.events;
DROP POLICY IF EXISTS events_update_ceo_pic ON public.events;
CREATE POLICY events_update_ceo_pic
  ON public.events
  FOR UPDATE
  TO authenticated
  USING (public.get_current_user_role() IN ('CEO', 'HEAD_OF_OFFICE'))
  WITH CHECK (
    public.get_current_user_role() IN ('CEO', 'HEAD_OF_OFFICE')
    AND status = 'PENDING_APPROVAL'
  );

-- 2. Enforce that any CEO or PIC insert/update automatically goes to PENDING_APPROVAL
CREATE OR REPLACE FUNCTION public.enforce_event_workflow_rules()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_caller_role TEXT;
  v_in_workflow_rpc BOOLEAN;
BEGIN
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

    IF v_caller_role IN ('CEO', 'HEAD_OF_OFFICE') THEN
      NEW.created_by := auth.uid();
      NEW.status := 'PENDING_APPROVAL';
      NEW.published_at := NULL;
    ELSIF v_caller_role = 'MARKETING' THEN
      NEW.created_by := auth.uid();
      NEW.published_at := NULL;
      IF NEW.status NOT IN ('DRAFT', 'PENDING_APPROVAL') THEN
        RAISE EXCEPTION 'Marketing can only create DRAFT or PENDING_APPROVAL events.'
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

    IF v_in_workflow_rpc THEN
      RETURN NEW;
    END IF;

    IF v_caller_role IN ('CEO', 'HEAD_OF_OFFICE') THEN
      -- Any event updated by CEO or PIC must be approved & published by Marketing
      NEW.created_by := OLD.created_by;
      NEW.status := 'PENDING_APPROVAL';
      NEW.published_at := NULL;
    ELSIF v_caller_role = 'MARKETING' THEN
      NEW.created_by := OLD.created_by;
      IF NEW.status = 'PUBLISHED' AND OLD.status <> 'PUBLISHED' THEN
        RAISE EXCEPTION 'Use the publish_event approval workflow to publish events.'
          USING ERRCODE = '42501';
      END IF;
      NEW.published_at := OLD.published_at;
    ELSE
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

-- 3. Grant MARKETING & SUPER_ADMIN approval, rejection, and publishing authority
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
  IF v_role NOT IN ('MARKETING', 'SUPER_ADMIN') THEN
    RAISE EXCEPTION 'Unauthorized: only Marketing or Super Admin can approve events.'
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
  v_role TEXT;
  v_event public.events;
  v_clean_comments TEXT;
BEGIN
  v_role := public.get_current_user_role();
  IF v_role NOT IN ('MARKETING', 'SUPER_ADMIN') THEN
    RAISE EXCEPTION 'Unauthorized: only Marketing or Super Admin can reject events.'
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
  v_role := public.get_current_user_role();
  IF v_role NOT IN ('MARKETING', 'SUPER_ADMIN') THEN
    RAISE EXCEPTION 'Unauthorized: only Marketing or Super Admin can publish events.'
      USING ERRCODE = '42501';
  END IF;

  SELECT * INTO v_event FROM public.events WHERE id = p_event_id FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Event not found.' USING ERRCODE = 'P0002';
  END IF;

  IF v_role = 'MARKETING' AND v_event.status NOT IN ('APPROVED', 'PENDING_APPROVAL') THEN
    RAISE EXCEPTION 'Marketing can only publish APPROVED or PENDING_APPROVAL events (current status: %).', v_event.status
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
