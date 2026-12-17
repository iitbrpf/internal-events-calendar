// ============================================================================
// Supabase Edge Function: admin-delete-user
// Trusted server-side user deletion for SUPER_ADMIN (or can_manage_users) only.
// Prevents self-deletion and deleting the last active SUPER_ADMIN.
// ============================================================================

import { createClient } from 'https://esm.sh/@supabase/supabase-js@2.49.1';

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
      auth: { autoRefreshToken: false, persistSession: false },
    });

    // 1. Verify caller identity
    const {
      data: { user: caller },
      error: callerError,
    } = await adminClient.auth.getUser(jwt);

    if (callerError || !caller) {
      return jsonResponse({ error: callerError?.message || 'Invalid or expired session.' }, 401);
    }

    // 2. Verify caller is an active SUPER_ADMIN or has can_manage_users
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
            : 'Forbidden: active SUPER_ADMIN or Manage Users privilege required.',
        },
        403
      );
    }

    // 3. Validate target user ID
    const payload = await req.json();
    const targetUserId = String(payload.user_id ?? '').trim();

    if (!targetUserId) {
      return jsonResponse({ error: 'Target user_id is required.' }, 400);
    }

    if (targetUserId === caller.id) {
      return jsonResponse({ error: 'You cannot delete your own account.' }, 400);
    }

    // 4. Fetch target profile and protect last active SUPER_ADMIN
    const { data: targetProfile, error: targetError } = await adminClient
      .from('profiles')
      .select('*')
      .eq('id', targetUserId)
      .single();

    if (targetError || !targetProfile) {
      return jsonResponse({ error: 'Target user profile not found.' }, 404);
    }

    if (targetProfile.role === 'SUPER_ADMIN' && callerProfile.role !== 'SUPER_ADMIN') {
      return jsonResponse({ error: 'Only a Super Admin can delete a Super Admin account.' }, 403);
    }

    if (targetProfile.role === 'SUPER_ADMIN' && targetProfile.is_active) {
      const { count } = await adminClient
        .from('profiles')
        .select('id', { count: 'exact', head: true })
        .eq('role', 'SUPER_ADMIN')
        .eq('is_active', true)
        .neq('id', targetUserId);

      if ((count ?? 0) === 0) {
        return jsonResponse(
          { error: 'Cannot delete the last remaining active SUPER_ADMIN.' },
          400
        );
      }
    }

    // 5. Delete Supabase Auth user (cascades cleanly to public.profiles)
    const { error: deleteAuthError } = await adminClient.auth.admin.deleteUser(targetUserId);
    if (deleteAuthError) {
      return jsonResponse(
        { error: deleteAuthError.message || 'Failed to delete user.' },
        400
      );
    }

    // 6. Record deletion in audit_logs
    await adminClient.from('audit_logs').insert({
      user_id: caller.id,
      action: 'USER_DELETED',
      entity_type: 'PROFILE',
      entity_id: targetUserId,
      old_values: targetProfile,
      new_values: null,
    });

    return jsonResponse({ deleted: true, user_id: targetUserId }, 200);
  } catch (err) {
    return jsonResponse(
      { error: err instanceof Error ? err.message : 'Unexpected server error.' },
      500
    );
  }
});
