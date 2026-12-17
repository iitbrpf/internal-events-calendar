// ============================================================================
// Supabase Edge Function: admin-create-user
// Trusted server-side user provisioning for SUPER_ADMIN only.
// Never expose SUPABASE_SERVICE_ROLE_KEY in frontend code.
// ============================================================================

import { createClient } from 'https://esm.sh/@supabase/supabase-js@2.49.1';

const PERMISSION_KEYS = [
  'can_create_events',
  'can_edit_events',
  'can_delete_events',
  'can_approve_events',
  'can_publish_events',
  'can_import_excel',
  'can_export_excel',
  'can_manage_users',
  'can_view_audit_logs',
];

function sanitizePermissions(input: unknown): Record<string, boolean> | null {
  if (!input || typeof input !== 'object') return null;
  const raw = input as Record<string, unknown>;
  const clean: Record<string, boolean> = {};
  for (const key of PERMISSION_KEYS) {
    clean[key] = Boolean(raw[key]);
  }
  return clean;
}

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};

function jsonResponse(body: Record<string, unknown>, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, 'Content-Type': 'application/json' },
  });
}

Deno.serve(async (req: Request) => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders });
  }

  if (req.method !== 'POST') {
    return jsonResponse({ error: 'Method not allowed' }, 405);
  }

  try {
    const supabaseUrl = Deno.env.get('SUPABASE_URL');
    const supabaseServiceRoleKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY');

    if (!supabaseUrl || !supabaseServiceRoleKey) {
      return jsonResponse({ error: 'Server environment is misconfigured.' }, 500);
    }

    const authHeader = req.headers.get('Authorization');
    if (!authHeader || !authHeader.toLowerCase().startsWith('bearer ')) {
      return jsonResponse({ error: 'Missing Authorization Bearer token.' }, 401);
    }

    const jwt = authHeader.replace(/^Bearer\s+/i, '').trim();
    const adminClient = createClient(supabaseUrl, supabaseServiceRoleKey, {
      auth: {
        autoRefreshToken: false,
        persistSession: false,
      },
    });

    // 1. Verify caller identity using their JWT directly via adminClient
    const {
      data: { user: caller },
      error: callerError,
    } = await adminClient.auth.getUser(jwt);

    if (callerError || !caller) {
      return jsonResponse(
        { error: callerError?.message || 'Invalid or expired session.' },
        401
      );
    }

    // 2. Verify caller is an active SUPER_ADMIN or has dynamic can_manage_users privilege
    const { data: callerProfile, error: profileError } = await adminClient
      .from('profiles')
      .select('id, role, is_active, permissions')
      .eq('id', caller.id)
      .single();

    const canManage =
      callerProfile?.is_active === true &&
      (callerProfile.role === 'SUPER_ADMIN' ||
        Boolean((callerProfile.permissions as Record<string, unknown> | null)?.can_manage_users));

    if (profileError || !canManage) {
      return jsonResponse(
        {
          error: profileError
            ? `Profile check failed: ${profileError.message}`
            : `Forbidden: active SUPER_ADMIN or Manage Users privilege required (your role: "${callerProfile?.role ?? 'none'}").`,
        },
        403
      );
    }

    // 3. Validate payload
    const payload = await req.json();
    const email = String(payload.email ?? '').trim().toLowerCase();
    const password = String(payload.password ?? '');
    const fullName = String(payload.full_name ?? '').trim();
    const role = String(payload.role ?? '').trim();
    const department = payload.department ? String(payload.department).trim() : null;

    if (!email || !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) {
      return jsonResponse({ error: 'Valid email address is required.' }, 400);
    }
    if (password.length < 10) {
      return jsonResponse({ error: 'Password must be at least 10 characters long.' }, 400);
    }
    if (!fullName) {
      return jsonResponse({ error: 'Full name is required.' }, 400);
    }
    if (!role || role.length > 60) {
      return jsonResponse({ error: 'Role name must be between 1 and 60 characters.' }, 400);
    }

    // Only a SUPER_ADMIN may create another SUPER_ADMIN, and nobody else can hand
    // out privileges they do not hold themselves.
    const customPermissions = sanitizePermissions(payload.permissions);
    if (callerProfile.role !== 'SUPER_ADMIN') {
      if (role.toUpperCase() === 'SUPER_ADMIN') {
        return jsonResponse({ error: 'Only a Super Admin can create another Super Admin.' }, 403);
      }
      if (!customPermissions) {
        return jsonResponse({ error: 'Privileges must be specified for the new user.' }, 400);
      }
      const callerPermissions = (callerProfile.permissions ?? {}) as Record<string, unknown>;
      const notHeld = PERMISSION_KEYS.filter(
        (key) => customPermissions[key] && !callerPermissions[key]
      );
      if (notHeld.length > 0) {
        return jsonResponse(
          { error: `You cannot grant privileges you do not have: ${notHeld.join(', ')}.` },
          403
        );
      }
    }

    // 4. Create Supabase Auth user
    const { data: createdAuth, error: createAuthError } = await adminClient.auth.admin.createUser({
      email,
      password,
      email_confirm: true,
      user_metadata: { full_name: fullName },
    });

    if (createAuthError || !createdAuth?.user) {
      return jsonResponse({ error: createAuthError?.message || 'Failed to create auth user.' }, 400);
    }

    // 5. Insert matching profile row (with optional custom permissions)
    const profileInsert: Record<string, unknown> = {
      id: createdAuth.user.id,
      full_name: fullName,
      email,
      role,
      department,
      is_active: true,
    };
    if (customPermissions) {
      profileInsert.permissions = customPermissions;
    }

    const { data: createdProfile, error: insertProfileError } = await adminClient
      .from('profiles')
      .insert(profileInsert)
      .select()
      .single();

    if (insertProfileError) {
      // Roll back auth user to prevent orphaned accounts
      await adminClient.auth.admin.deleteUser(createdAuth.user.id);
      return jsonResponse({ error: insertProfileError.message }, 400);
    }

    // 6. Record audit log explicitly with caller's ID
    await adminClient.from('audit_logs').insert({
      user_id: caller.id,
      action: 'USER_PROVISIONED',
      entity_type: 'PROFILE',
      entity_id: createdProfile.id,
      old_values: null,
      new_values: createdProfile,
    });

    return jsonResponse({ user: createdProfile }, 201);
  } catch (err) {
    return jsonResponse(
      { error: err instanceof Error ? err.message : 'Unexpected server error.' },
      500
    );
  }
});
