-- ============================================================================
-- Migration 0007: Event Change Requests (Revision Queue + Diff Approval)
--
-- Keeps PUBLISHED events live on the public calendar while edits by PIC, CEO,
-- or other editors are queued as immutable change proposals for Marketing /
-- Super Admin review. Preserves every edit in chronological order so sequential
-- edits (e.g. PIC -> 2 Dec, CEO -> 1 Dec) never overwrite each other's history.
-- ============================================================================

-- 1. Add optimistic concurrency version counter to public.events
ALTER TABLE public.events
  ADD COLUMN IF NOT EXISTS version INTEGER NOT NULL DEFAULT 1;

-- 2. Create public.event_change_requests table
CREATE TABLE IF NOT EXISTS public.event_change_requests (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  event_id UUID NOT NULL REFERENCES public.events(id) ON DELETE CASCADE,
  base_version INTEGER NOT NULL DEFAULT 1,
  requested_by UUID NOT NULL REFERENCES public.profiles(id) ON DELETE RESTRICT,
  previous_values JSONB NOT NULL,
  proposed_values JSONB NOT NULL,
  change_note TEXT,
  status TEXT NOT NULL DEFAULT 'PENDING' CHECK (
    status IN ('PENDING', 'APPROVED', 'REJECTED', 'SUPERSEDED')
  ),
  reviewed_by UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  review_comments TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  reviewed_at TIMESTAMPTZ
);

CREATE INDEX IF NOT EXISTS idx_change_requests_event_status
  ON public.event_change_requests(event_id, status);
CREATE INDEX IF NOT EXISTS idx_change_requests_status_created
  ON public.event_change_requests(status, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_change_requests_requested_by
  ON public.event_change_requests(requested_by);

-- 3. RLS & least-privilege grants (anon has ZERO access; writes strictly via RPCs)
ALTER TABLE public.event_change_requests ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON public.event_change_requests FROM anon, authenticated;
GRANT SELECT ON public.event_change_requests TO authenticated;

DROP POLICY IF EXISTS change_requests_select_authenticated ON public.event_change_requests;
CREATE POLICY change_requests_select_authenticated
  ON public.event_change_requests
  FOR SELECT
  TO authenticated
  USING (public.is_active_user());

-- 4. RPC: Propose an edit to an existing event without unpublishing it
CREATE OR REPLACE FUNCTION public.propose_event_change(
  p_event_id UUID,
  p_proposed_values JSONB,
  p_change_note TEXT DEFAULT NULL
)
RETURNS public.event_change_requests
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_event public.events;
  v_prev JSONB;
  v_clean_proposed JSONB;
  v_title TEXT;
  v_start TIMESTAMPTZ;
  v_end TIMESTAMPTZ;
  v_request public.event_change_requests;
BEGIN
  IF NOT public.user_has_permission('can_edit_events') THEN
    RAISE EXCEPTION 'Unauthorized: your account does not have permission to edit events.'
      USING ERRCODE = '42501';
  END IF;

  SELECT * INTO v_event FROM public.events WHERE id = p_event_id;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Event not found.' USING ERRCODE = 'P0002';
  END IF;

  v_title := trim(coalesce(p_proposed_values ->> 'title', v_event.title));
  IF length(v_title) = 0 THEN
    RAISE EXCEPTION 'Event title cannot be empty.' USING ERRCODE = '22023';
  END IF;

  v_start := coalesce((p_proposed_values ->> 'start_date')::timestamptz, v_event.start_date);
  v_end := coalesce((p_proposed_values ->> 'end_date')::timestamptz, v_event.end_date);
  IF v_end < v_start THEN
    RAISE EXCEPTION 'End date/time cannot be before start date/time.' USING ERRCODE = '22023';
  END IF;

  -- Snapshot current live fields
  v_prev := jsonb_build_object(
    'title', v_event.title,
    'description', v_event.description,
    'start_date', v_event.start_date,
    'end_date', v_event.end_date,
    'location', v_event.location,
    'organizer', v_event.organizer,
    'category', v_event.category,
    'banner_url', v_event.banner_url,
    'registration_url', v_event.registration_url,
    'event_page_url', v_event.event_page_url
  );

  -- Whitelist only editable content fields in proposed_values
  v_clean_proposed := jsonb_build_object(
    'title', v_title,
    'description', CASE WHEN p_proposed_values ? 'description' THEN NULLIF(trim(coalesce(p_proposed_values ->> 'description', '')), '') ELSE v_event.description END,
    'start_date', v_start,
    'end_date', v_end,
    'location', CASE WHEN p_proposed_values ? 'location' THEN NULLIF(trim(coalesce(p_proposed_values ->> 'location', '')), '') ELSE v_event.location END,
    'organizer', CASE WHEN p_proposed_values ? 'organizer' THEN NULLIF(trim(coalesce(p_proposed_values ->> 'organizer', '')), '') ELSE v_event.organizer END,
    'category', CASE WHEN p_proposed_values ? 'category' THEN coalesce(NULLIF(trim(coalesce(p_proposed_values ->> 'category', '')), ''), 'EVENT') ELSE v_event.category END,
    'banner_url', CASE WHEN p_proposed_values ? 'banner_url' THEN NULLIF(trim(coalesce(p_proposed_values ->> 'banner_url', '')), '') ELSE v_event.banner_url END,
    'registration_url', CASE WHEN p_proposed_values ? 'registration_url' THEN NULLIF(trim(coalesce(p_proposed_values ->> 'registration_url', '')), '') ELSE v_event.registration_url END,
    'event_page_url', CASE WHEN p_proposed_values ? 'event_page_url' THEN NULLIF(trim(coalesce(p_proposed_values ->> 'event_page_url', '')), '') ELSE v_event.event_page_url END
  );

  INSERT INTO public.event_change_requests (
    event_id,
    base_version,
    requested_by,
    previous_values,
    proposed_values,
    change_note,
    status
  )
  VALUES (
    p_event_id,
    v_event.version,
    auth.uid(),
    v_prev,
    v_clean_proposed,
    NULLIF(trim(coalesce(p_change_note, '')), ''),
    'PENDING'
  )
  RETURNING * INTO v_request;

  INSERT INTO public.audit_logs (user_id, action, entity_type, entity_id, old_values, new_values)
  VALUES (auth.uid(), 'EVENT_CHANGE_REQUESTED', 'EVENT', p_event_id, v_prev, v_clean_proposed);

  RETURN v_request;
END;
$$;

-- 5. RPC: Approve a specific change request, apply it to live events, and supersede other pending requests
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

  v_p := v_req.proposed_values;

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

  -- Mark this change request APPROVED
  UPDATE public.event_change_requests
  SET status = 'APPROVED',
      reviewed_by = auth.uid(),
      review_comments = NULLIF(trim(coalesce(p_comments, '')), ''),
      reviewed_at = NOW()
  WHERE id = p_request_id;

  -- Mark any other PENDING requests on the same event as SUPERSEDED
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

-- 6. RPC: Reject a specific change request (live event stays untouched!)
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
  IF NOT public.user_has_permission('can_approve_events') THEN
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

REVOKE ALL ON FUNCTION public.propose_event_change(UUID, JSONB, TEXT) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.approve_change_request(UUID, TEXT) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.reject_change_request(UUID, TEXT) FROM PUBLIC;

GRANT EXECUTE ON FUNCTION public.propose_event_change(UUID, JSONB, TEXT) TO authenticated;
GRANT EXECUTE ON FUNCTION public.approve_change_request(UUID, TEXT) TO authenticated;
GRANT EXECUTE ON FUNCTION public.reject_change_request(UUID, TEXT) TO authenticated;
