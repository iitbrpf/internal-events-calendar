-- ============================================================================
-- Migration 0008: Panel Login/Logout Audit Logging & Last Login Tracking
-- Securely records USER_LOGIN / USER_LOGOUT into append-only public.audit_logs
-- and tracks profiles.last_login_at without allowing arbitrary client inserts.
-- ============================================================================

-- 1. Add last_login_at to public.profiles
ALTER TABLE public.profiles
  ADD COLUMN IF NOT EXISTS last_login_at TIMESTAMPTZ;

-- 2. Secure RPC to record authenticated login / logout events
CREATE OR REPLACE FUNCTION public.log_auth_event(p_action TEXT)
RETURNS VOID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_profile public.profiles;
BEGIN
  IF auth.uid() IS NULL THEN
    RETURN;
  END IF;

  IF p_action NOT IN ('USER_LOGIN', 'USER_LOGOUT') THEN
    RAISE EXCEPTION 'Invalid auth audit action: %', p_action
      USING ERRCODE = '22023';
  END IF;

  SELECT * INTO v_profile
  FROM public.profiles
  WHERE id = auth.uid()
    AND is_active = TRUE;

  IF NOT FOUND THEN
    RETURN;
  END IF;

  IF p_action = 'USER_LOGIN' THEN
    UPDATE public.profiles
    SET last_login_at = NOW()
    WHERE id = auth.uid();
  END IF;

  INSERT INTO public.audit_logs (user_id, action, entity_type, entity_id, old_values, new_values)
  VALUES (
    auth.uid(),
    p_action,
    'AUTH',
    auth.uid(),
    NULL,
    jsonb_build_object(
      'full_name', v_profile.full_name,
      'email', v_profile.email,
      'role', v_profile.role,
      'timestamp', NOW()
    )
  );
END;
$$;

REVOKE ALL ON FUNCTION public.log_auth_event(TEXT) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.log_auth_event(TEXT) TO authenticated;
