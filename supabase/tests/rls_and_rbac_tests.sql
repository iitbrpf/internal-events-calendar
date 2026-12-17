-- ============================================================================
-- SQL Security, RBAC & RLS Test Suite
-- Run inside Supabase SQL Editor. Wrapped in BEGIN ... ROLLBACK so it leaves
-- zero test artifacts in your database.
-- ============================================================================

BEGIN;

-- Create deterministic test UUIDs
DO $$
DECLARE
  v_admin_id      UUID := '11111111-1111-1111-1111-111111111111';
  v_ceo_id        UUID := '22222222-2222-2222-2222-222222222222';
  v_hoo_id        UUID := '33333333-3333-3333-3333-333333333333';
  v_mkt1_id       UUID := '44444444-4444-4444-4444-444444444444';
  v_mkt2_id       UUID := '55555555-5555-5555-5555-555555555555';
  v_inactive_id   UUID := '66666666-6666-6666-6666-666666666666';

  v_mkt_event_id  UUID;
  v_hoo_event_id  UUID;
  v_request_id    UUID;
  v_count         INTEGER;
  v_status        TEXT;
  v_failed        BOOLEAN;
BEGIN
  -- --------------------------------------------------------------------------
  -- Setup: Seed auth.users and public.profiles inside this transaction
  -- --------------------------------------------------------------------------
  INSERT INTO auth.users (id, email, aud, role, raw_app_meta_data, raw_user_meta_data, created_at, updated_at)
  VALUES
    (v_admin_id,    'test-admin@inst.local',    'authenticated', 'authenticated', '{}', '{}', NOW(), NOW()),
    (v_ceo_id,      'test-ceo@inst.local',      'authenticated', 'authenticated', '{}', '{}', NOW(), NOW()),
    (v_hoo_id,      'test-hoo@inst.local',      'authenticated', 'authenticated', '{}', '{}', NOW(), NOW()),
    (v_mkt1_id,     'test-mkt1@inst.local',     'authenticated', 'authenticated', '{}', '{}', NOW(), NOW()),
    (v_mkt2_id,     'test-mkt2@inst.local',     'authenticated', 'authenticated', '{}', '{}', NOW(), NOW()),
    (v_inactive_id, 'test-inactive@inst.local', 'authenticated', 'authenticated', '{}', '{}', NOW(), NOW());

  INSERT INTO public.profiles (id, full_name, email, role, department, is_active)
  VALUES
    (v_admin_id,    'Test Super Admin', 'test-admin@inst.local',    'SUPER_ADMIN',    'IT',        TRUE),
    (v_ceo_id,      'Test CEO',         'test-ceo@inst.local',      'CEO',            'Executive', TRUE),
    (v_hoo_id,      'Test HOO',         'test-hoo@inst.local',      'HEAD_OF_OFFICE', 'Operations',TRUE),
    (v_mkt1_id,     'Test Marketing 1', 'test-mkt1@inst.local',     'MARKETING',      'MarCom',    TRUE),
    (v_mkt2_id,     'Test Marketing 2', 'test-mkt2@inst.local',     'MARKETING',      'MarCom',    TRUE),
    (v_inactive_id, 'Inactive User',    'test-inactive@inst.local', 'MARKETING',      'MarCom',    FALSE);

  -- --------------------------------------------------------------------------
  -- TEST 1: MARKETING creates DRAFT event, cannot directly insert PUBLISHED
  -- --------------------------------------------------------------------------
  EXECUTE 'SET LOCAL ROLE authenticated';
  PERFORM set_config('request.jwt.claims', json_build_object('sub', v_mkt1_id, 'role', 'authenticated')::text, true);

  INSERT INTO public.events (title, description, start_date, end_date, location, category, status, created_by)
  VALUES ('Marketing Summit', 'Annual summit', '2026-12-10 09:00+05:30', '2026-12-12 17:00+05:30', 'Main Hall', 'Conference', 'DRAFT', v_mkt1_id)
  RETURNING id INTO v_mkt_event_id;

  -- Attempt direct PUBLISHED insert by Marketing (must fail)
  v_failed := FALSE;
  BEGIN
    INSERT INTO public.events (title, start_date, end_date, status, created_by)
    VALUES ('Sneaky Publish', '2026-12-15 09:00+05:30', '2026-12-15 11:00+05:30', 'PUBLISHED', v_mkt1_id);
  EXCEPTION WHEN OTHERS THEN
    v_failed := TRUE;
  END;
  ASSERT v_failed, 'FAIL: Marketing must not be able to insert a PUBLISHED event.';

  -- Attempt Marketing role self-escalation (must fail / affect 0 rows)
  UPDATE public.profiles SET role = 'SUPER_ADMIN' WHERE id = v_mkt1_id;
  SELECT COUNT(*) INTO v_count FROM public.profiles WHERE id = v_mkt1_id AND role = 'SUPER_ADMIN';
  ASSERT v_count = 0, 'FAIL: Marketing must not be able to escalate own role.';

  -- Attempt direct audit_logs insert by Marketing (must fail)
  v_failed := FALSE;
  BEGIN
    INSERT INTO public.audit_logs (user_id, action, entity_type)
    VALUES (v_mkt1_id, 'FAKE_LOG', 'EVENT');
  EXCEPTION WHEN OTHERS THEN
    v_failed := TRUE;
  END;
  ASSERT v_failed, 'FAIL: Users must not be able to insert into audit_logs directly.';

  -- --------------------------------------------------------------------------
  -- TEST 2: Second Marketing team member CAN edit same-team event, CANNOT delete
  -- --------------------------------------------------------------------------
  PERFORM set_config('request.jwt.claims', json_build_object('sub', v_mkt2_id, 'role', 'authenticated')::text, true);

  UPDATE public.events SET location = 'Auditorium A' WHERE id = v_mkt_event_id;
  SELECT COUNT(*) INTO v_count FROM public.events WHERE id = v_mkt_event_id AND location = 'Auditorium A';
  ASSERT v_count = 1, 'FAIL: Marketing teammate should be able to edit team event.';

  DELETE FROM public.events WHERE id = v_mkt_event_id;
  SELECT COUNT(*) INTO v_count FROM public.events WHERE id = v_mkt_event_id;
  ASSERT v_count = 1, 'FAIL: Marketing must not be able to delete events.';

  -- Marketing submits event for approval
  PERFORM public.submit_event_for_approval(v_mkt_event_id);
  SELECT status INTO v_status FROM public.events WHERE id = v_mkt_event_id;
  ASSERT v_status = 'PENDING_APPROVAL', 'FAIL: Submit RPC should transition DRAFT -> PENDING_APPROVAL.';

  -- --------------------------------------------------------------------------
  -- TEST 3: HEAD OF OFFICE (PIC) events always go to review; Marketing CANNOT edit them
  -- --------------------------------------------------------------------------
  PERFORM set_config('request.jwt.claims', json_build_object('sub', v_hoo_id, 'role', 'authenticated')::text, true);

  INSERT INTO public.events (title, start_date, end_date, status, created_by)
  VALUES ('Board Strategy Meet', '2026-12-20 10:00+05:30', '2026-12-20 16:00+05:30', 'DRAFT', v_hoo_id)
  RETURNING id, status INTO v_hoo_event_id, v_status;
  ASSERT v_status = 'PENDING_APPROVAL', 'FAIL: PIC events must be created as PENDING_APPROVAL.';

  PERFORM set_config('request.jwt.claims', json_build_object('sub', v_mkt1_id, 'role', 'authenticated')::text, true);
  UPDATE public.events SET title = 'Hijacked Title' WHERE id = v_hoo_event_id;
  SELECT COUNT(*) INTO v_count FROM public.events WHERE id = v_hoo_event_id AND title = 'Hijacked Title';
  ASSERT v_count = 0, 'FAIL: Marketing must not be able to edit another team''s event.';

  -- --------------------------------------------------------------------------
  -- TEST 4: CEO cannot approve/publish (0005+); Marketing rejects, approves & publishes
  -- --------------------------------------------------------------------------
  PERFORM set_config('request.jwt.claims', json_build_object('sub', v_ceo_id, 'role', 'authenticated')::text, true);
  v_failed := FALSE;
  BEGIN
    PERFORM public.publish_event(v_mkt_event_id);
  EXCEPTION WHEN insufficient_privilege THEN
    v_failed := TRUE;
  END;
  ASSERT v_failed, 'FAIL: CEO must not be able to publish without the publish privilege.';

  PERFORM set_config('request.jwt.claims', json_build_object('sub', v_mkt2_id, 'role', 'authenticated')::text, true);
  v_failed := FALSE;
  BEGIN
    PERFORM public.reject_event(v_mkt_event_id, '   ');
  EXCEPTION WHEN OTHERS THEN
    v_failed := TRUE;
  END;
  ASSERT v_failed, 'FAIL: Rejecting an event without a comment must fail.';

  PERFORM public.reject_event(v_mkt_event_id, 'Please clarify the venue details.');
  SELECT status INTO v_status FROM public.events WHERE id = v_mkt_event_id;
  ASSERT v_status = 'REJECTED', 'FAIL: Event status should be REJECTED.';

  PERFORM public.return_rejected_to_draft(v_mkt_event_id);
  PERFORM public.submit_event_for_approval(v_mkt_event_id);
  PERFORM public.approve_event(v_mkt_event_id, 'Looks great.');
  PERFORM public.publish_event(v_mkt_event_id);
  SELECT status INTO v_status FROM public.events WHERE id = v_mkt_event_id;
  ASSERT v_status = 'PUBLISHED', 'FAIL: Marketing should be able to publish an APPROVED event.';

  -- --------------------------------------------------------------------------
  -- TEST 4b: Approving an older change request keeps edits made after it
  -- --------------------------------------------------------------------------
  PERFORM set_config('request.jwt.claims', json_build_object('sub', v_ceo_id, 'role', 'authenticated')::text, true);
  SELECT id INTO v_request_id
  FROM public.propose_event_change(v_mkt_event_id, '{"title": "Renamed Summit"}'::jsonb, NULL);

  PERFORM set_config('request.jwt.claims', json_build_object('sub', v_admin_id, 'role', 'authenticated')::text, true);
  UPDATE public.events SET location = 'New Venue' WHERE id = v_mkt_event_id;

  PERFORM set_config('request.jwt.claims', json_build_object('sub', v_mkt1_id, 'role', 'authenticated')::text, true);
  PERFORM public.approve_change_request(v_request_id, NULL);
  SELECT COUNT(*) INTO v_count FROM public.events
  WHERE id = v_mkt_event_id AND title = 'Renamed Summit' AND location = 'New Venue' AND status = 'PUBLISHED';
  ASSERT v_count = 1, 'FAIL: Approving a change request must not revert later edits.';

  -- --------------------------------------------------------------------------
  -- TEST 4c: Login is recorded for non-admin roles, without allowing self-escalation
  -- --------------------------------------------------------------------------
  PERFORM public.log_auth_event('USER_LOGIN');
  SELECT COUNT(*) INTO v_count FROM public.profiles WHERE id = v_mkt1_id AND last_login_at IS NOT NULL;
  ASSERT v_count = 1, 'FAIL: last_login_at must be recorded for Marketing.';

  INSERT INTO public.event_notifications (event_id, recipient_name, recipient_email, subject, sent_by)
  VALUES (v_mkt_event_id, 'Someone', 'someone@inst.local', 'Test', v_mkt1_id);

  -- --------------------------------------------------------------------------
  -- TEST 5: Public (anon) sees ONLY PUBLISHED events and ZERO internal tables
  -- --------------------------------------------------------------------------
  EXECUTE 'RESET ROLE';
  EXECUTE 'SET LOCAL ROLE anon';
  PERFORM set_config('request.jwt.claims', '{}', true);

  SELECT COUNT(*) INTO v_count FROM public.events WHERE id IN (v_mkt_event_id, v_hoo_event_id);
  ASSERT v_count = 1, 'FAIL: Public (anon) must only see PUBLISHED events.';

  BEGIN
    SELECT COUNT(*) INTO v_count FROM public.profiles;
  EXCEPTION WHEN insufficient_privilege THEN
    v_count := 0;
  END;
  ASSERT v_count = 0, 'FAIL: Public (anon) must not read profiles.';

  BEGIN
    SELECT COUNT(*) INTO v_count FROM public.audit_logs;
  EXCEPTION WHEN insufficient_privilege THEN
    v_count := 0;
  END;
  ASSERT v_count = 0, 'FAIL: Public (anon) must not read audit_logs.';

  BEGIN
    SELECT COUNT(*) INTO v_count FROM public.event_approvals;
  EXCEPTION WHEN insufficient_privilege THEN
    v_count := 0;
  END;
  ASSERT v_count = 0, 'FAIL: Public (anon) must not read event_approvals.';

  -- Included names/duties are public; recipient emails and messages are not
  SELECT COUNT(recipient_name) INTO v_count FROM public.event_notifications WHERE event_id = v_mkt_event_id;
  ASSERT v_count = 1, 'FAIL: Public (anon) should see included people on published events.';
  v_failed := FALSE;
  BEGIN
    PERFORM recipient_email FROM public.event_notifications;
  EXCEPTION WHEN insufficient_privilege THEN
    v_failed := TRUE;
  END;
  ASSERT v_failed, 'FAIL: Public (anon) must not read recipient emails.';

  -- --------------------------------------------------------------------------
  -- TEST 6: Editing a PUBLISHED event by HOO automatically reverts to PENDING_APPROVAL
  -- --------------------------------------------------------------------------
  EXECUTE 'RESET ROLE';
  EXECUTE 'SET LOCAL ROLE authenticated';
  PERFORM set_config('request.jwt.claims', json_build_object('sub', v_hoo_id, 'role', 'authenticated')::text, true);

  UPDATE public.events SET title = 'Marketing Summit (Updated)' WHERE id = v_mkt_event_id;
  SELECT status INTO v_status FROM public.events WHERE id = v_mkt_event_id;
  ASSERT v_status = 'PENDING_APPROVAL', 'FAIL: Significant edit to PUBLISHED event must revert status to PENDING_APPROVAL.';

  -- --------------------------------------------------------------------------
  -- TEST 6b: (0014) Publishers put events live directly; others cannot
  -- --------------------------------------------------------------------------
  v_failed := FALSE;
  BEGIN
    PERFORM public.save_and_publish_event('{"title":"Hijack"}'::jsonb, v_mkt_event_id);
  EXCEPTION WHEN insufficient_privilege THEN
    v_failed := TRUE;
  END;
  ASSERT v_failed, 'FAIL: A user without the publish privilege must not publish directly.';

  PERFORM set_config('request.jwt.claims', json_build_object('sub', v_mkt1_id, 'role', 'authenticated')::text, true);
  PERFORM public.save_and_publish_event('{"title":"Summit Live"}'::jsonb, v_mkt_event_id);
  SELECT COUNT(*) INTO v_count FROM public.events
  WHERE id = v_mkt_event_id AND status = 'PUBLISHED' AND title = 'Summit Live' AND location = 'New Venue';
  ASSERT v_count = 1, 'FAIL: A publisher edit must go live and keep the fields it did not send.';

  SELECT status INTO v_status FROM public.save_and_publish_event(
    '{"title":"Direct Event","start_date":"2026-12-20T09:00:00+05:30","end_date":"2026-12-20T17:00:00+05:30"}'::jsonb
  );
  ASSERT v_status = 'PUBLISHED', 'FAIL: A publisher must be able to create a live event directly.';

  -- --------------------------------------------------------------------------
  -- TEST 7: Deactivated user is blocked from reading events
  -- --------------------------------------------------------------------------
  PERFORM set_config('request.jwt.claims', json_build_object('sub', v_inactive_id, 'role', 'authenticated')::text, true);
  SELECT COUNT(*) INTO v_count FROM public.events;
  ASSERT v_count = 0, 'FAIL: Deactivated user must not be able to read internal events.';

  -- --------------------------------------------------------------------------
  -- TEST 8: SUPER_ADMIN can read audit_logs and delete events
  -- --------------------------------------------------------------------------
  PERFORM set_config('request.jwt.claims', json_build_object('sub', v_admin_id, 'role', 'authenticated')::text, true);

  SELECT COUNT(*) INTO v_count FROM public.audit_logs WHERE entity_id = v_mkt_event_id;
  ASSERT v_count >= 1, 'FAIL: Super Admin must see automatically generated audit logs.';

  DELETE FROM public.events WHERE id = v_hoo_event_id;
  SELECT COUNT(*) INTO v_count FROM public.events WHERE id = v_hoo_event_id;
  ASSERT v_count = 0, 'FAIL: Super Admin must be able to delete events.';

  RAISE NOTICE 'ALL RBAC, RLS, AND WORKFLOW SECURITY TESTS PASSED SUCCESSFULLY.';
END;
$$;

ROLLBACK;
