-- ============================================================================
-- Migration 0014: Publishers Publish Directly
--
-- Anyone with the "Publish to Public Calendar" privilege can put events live and
-- change any event without an approval step. Everyone else still needs approval.
-- Requires 0013. Safe to re-run.
-- ============================================================================

-- 1. Create or change an event and publish it in one step ----------------------
--    Only the fields present in p_values are changed on an existing event.
CREATE OR REPLACE FUNCTION public.save_and_publish_event(
  p_values JSONB,
  p_event_id UUID DEFAULT NULL
)
RETURNS public.events
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_event public.events;
BEGIN
  IF NOT public.user_has_permission('can_publish_events') THEN
    RAISE EXCEPTION 'Unauthorized: your account does not have event publishing privileges.'
      USING ERRCODE = '42501';
  END IF;

  IF p_event_id IS NULL THEN
    IF NOT public.user_has_permission('can_create_events') THEN
      RAISE EXCEPTION 'Unauthorized: your account does not have permission to create events.'
        USING ERRCODE = '42501';
    END IF;

    INSERT INTO public.events (title, start_date, end_date, status, created_by)
    VALUES (
      trim(p_values ->> 'title'),
      (p_values ->> 'start_date')::timestamptz,
      (p_values ->> 'end_date')::timestamptz,
      'PENDING_APPROVAL',
      auth.uid()
    )
    RETURNING * INTO v_event;
  ELSE
    SELECT * INTO v_event FROM public.events WHERE id = p_event_id FOR UPDATE;
    IF NOT FOUND THEN
      RAISE EXCEPTION 'Event not found.' USING ERRCODE = 'P0002';
    END IF;
    IF v_event.status = 'ARCHIVED' THEN
      RAISE EXCEPTION 'This event is archived and cannot be changed.' USING ERRCODE = 'P0001';
    END IF;
  END IF;

  PERFORM set_config('app.workflow_rpc', 'true', true);

  UPDATE public.events
  SET title = coalesce(NULLIF(trim(p_values ->> 'title'), ''), title),
      start_date = coalesce((p_values ->> 'start_date')::timestamptz, start_date),
      end_date = coalesce((p_values ->> 'end_date')::timestamptz, end_date),
      category = coalesce(NULLIF(trim(p_values ->> 'category'), ''), category),
      description = CASE WHEN p_values ? 'description' THEN NULLIF(trim(coalesce(p_values ->> 'description', '')), '') ELSE description END,
      location = CASE WHEN p_values ? 'location' THEN NULLIF(trim(coalesce(p_values ->> 'location', '')), '') ELSE location END,
      organizer = CASE WHEN p_values ? 'organizer' THEN NULLIF(trim(coalesce(p_values ->> 'organizer', '')), '') ELSE organizer END,
      banner_url = CASE WHEN p_values ? 'banner_url' THEN NULLIF(trim(coalesce(p_values ->> 'banner_url', '')), '') ELSE banner_url END,
      registration_url = CASE WHEN p_values ? 'registration_url' THEN NULLIF(trim(coalesce(p_values ->> 'registration_url', '')), '') ELSE registration_url END,
      event_page_url = CASE WHEN p_values ? 'event_page_url' THEN NULLIF(trim(coalesce(p_values ->> 'event_page_url', '')), '') ELSE event_page_url END,
      status = 'PUBLISHED',
      published_at = coalesce(published_at, NOW()),
      version = version + 1,
      updated_by = auth.uid(),
      updated_at = NOW()
  WHERE id = v_event.id
  RETURNING * INTO v_event;

  PERFORM set_config('app.workflow_rpc', 'false', true);

  RETURN v_event;
END;
$$;

REVOKE ALL ON FUNCTION public.save_and_publish_event(JSONB, UUID) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.save_and_publish_event(JSONB, UUID) FROM anon;
GRANT EXECUTE ON FUNCTION public.save_and_publish_event(JSONB, UUID) TO authenticated;

-- 2. Publishers can also decide on other people's events and changes -----------
--    (publish_event already needs only the publish privilege)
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
  IF NOT public.user_has_permission('can_publish_events') THEN
    RAISE EXCEPTION 'Unauthorized: publishing privilege is required.'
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
  IF NOT (public.user_has_permission('can_approve_events') OR public.user_has_permission('can_publish_events')) THEN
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

CREATE OR REPLACE FUNCTION public.reject_change_request(
  p_request_id UUID,
  p_comments TEXT
)
RETURNS public.event_change_requests
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_req public.event_change_requests;
  v_clean TEXT;
BEGIN
  IF NOT (public.user_has_permission('can_approve_events') OR public.user_has_permission('can_publish_events')) THEN
    RAISE EXCEPTION 'Unauthorized: approval privileges are required to reject change requests.'
      USING ERRCODE = '42501';
  END IF;

  v_clean := trim(coalesce(p_comments, ''));
  IF length(v_clean) = 0 THEN
    RAISE EXCEPTION 'A rejection comment is required.' USING ERRCODE = '22023';
  END IF;

  SELECT * INTO v_req FROM public.event_change_requests WHERE id = p_request_id FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Change request not found.' USING ERRCODE = 'P0002';
  END IF;

  IF v_req.status <> 'PENDING' THEN
    RAISE EXCEPTION 'Only PENDING change requests can be rejected (current status: %).', v_req.status
      USING ERRCODE = 'P0001';
  END IF;

  UPDATE public.event_change_requests
  SET status = 'REJECTED',
      reviewed_by = auth.uid(),
      review_comments = v_clean,
      reviewed_at = NOW()
  WHERE id = p_request_id
  RETURNING * INTO v_req;

  INSERT INTO public.event_approvals (event_id, reviewer_id, action, comments)
  VALUES (v_req.event_id, auth.uid(), 'REJECTED', v_clean);

  INSERT INTO public.audit_logs (user_id, action, entity_type, entity_id, old_values, new_values)
  VALUES (auth.uid(), 'EVENT_CHANGE_REJECTED', 'EVENT', v_req.event_id, v_req.previous_values, v_req.proposed_values);

  RETURN v_req;
END;
$$;

-- 3. Publishers can give duties ------------------------------------------------
DROP POLICY IF EXISTS event_notifications_insert_staff ON public.event_notifications;
CREATE POLICY event_notifications_insert_staff
  ON public.event_notifications FOR INSERT TO authenticated
  WITH CHECK (
    sent_by = auth.uid()
    AND (
      public.user_has_permission('can_create_events')
      OR public.user_has_permission('can_edit_events')
      OR public.user_has_permission('can_publish_events')
    )
  );

-- Make the new function available to the app immediately
NOTIFY pgrst, 'reload schema';
