import { supabase } from './supabase';

export async function fetchAllProfiles() {
  const { data, error } = await supabase
    .from('profiles')
    .select(
      'id, full_name, email, role, department, is_active, permissions, last_login_at, created_at, updated_at'
    )
    .order('created_at', { ascending: false });

  if (error) {
    throw new Error(error.message || 'Failed to load user profiles.');
  }

  return data ?? [];
}

export async function updateUserProfile(userId, updates) {
  const { data, error } = await supabase
    .from('profiles')
    .update(updates)
    .eq('id', userId)
    .select('id, full_name, email, role, department, is_active, permissions, created_at, updated_at')
    .single();

  if (error) {
    throw new Error(error.message || 'Failed to update user profile.');
  }

  return data;
}

/**
 * Provisions a new Supabase Auth user + profile through the trusted server-side
 * Edge Function (`admin-create-user`). Never uses service_role in the browser.
 */
export async function createStaffUser({ full_name, email, password, role, department, permissions }) {
  const {
    data: { session },
  } = await supabase.auth.getSession();

  if (!session?.access_token) {
    throw new Error('Your session has expired. Please sign out and sign in again.');
  }

  const { data, error } = await supabase.functions.invoke('admin-create-user', {
    headers: {
      Authorization: `Bearer ${session.access_token}`,
    },
    body: { full_name, email, password, role, department, permissions },
  });

  if (error) {
    // Extract the actual error message returned by the Edge Function (instead of generic "non-2xx")
    let detailedMessage = error.message;
    try {
      if (error.context && typeof error.context.json === 'function') {
        const errBody = await error.context.json();
        if (errBody?.error || errBody?.message) {
          detailedMessage = errBody.error || errBody.message;
        }
      } else if (error.context && typeof error.context.text === 'function') {
        const errText = await error.context.text();
        if (errText) detailedMessage = errText;
      }
    } catch {
      // Fall back to default error.message
    }

    const status = error.context?.status ? ` (HTTP ${error.context.status})` : '';
    throw new Error(`${detailedMessage}${status}`);
  }

  if (data?.error) {
    throw new Error(data.error);
  }

  return data?.user;
}

/**
 * Permanently deletes a Supabase Auth user + profile via the server-side
 * Edge Function (`admin-delete-user`).
 */
export async function deleteStaffUser(userId) {
  const {
    data: { session },
  } = await supabase.auth.getSession();

  if (!session?.access_token) {
    throw new Error('Your session has expired. Please sign out and sign in again.');
  }

  const { data, error } = await supabase.functions.invoke('admin-delete-user', {
    headers: {
      Authorization: `Bearer ${session.access_token}`,
    },
    body: { user_id: userId },
  });

  if (error) {
    let detailedMessage = error.message;
    try {
      if (error.context && typeof error.context.json === 'function') {
        const errBody = await error.context.json();
        if (errBody?.error || errBody?.message) {
          detailedMessage = errBody.error || errBody.message;
        }
      } else if (error.context && typeof error.context.text === 'function') {
        const errText = await error.context.text();
        if (errText) detailedMessage = errText;
      }
    } catch {
      // Fall back to default error.message
    }

    const status = error.context?.status ? ` (HTTP ${error.context.status})` : '';
    throw new Error(`${detailedMessage}${status}`);
  }

  if (data?.error) {
    throw new Error(data.error);
  }

  return data;
}
