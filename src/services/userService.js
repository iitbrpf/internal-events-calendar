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
  const { data, error } = await supabase.functions.invoke('admin-create-user', {
    body: { full_name, email, password, role, department, permissions },
  });

  if (error) {
    throw new Error(
      error.message ||
        'Failed to invoke admin-create-user Edge Function. Ensure the function is deployed.'
    );
  }

  if (data?.error) {
    throw new Error(data.error);
  }

  return data?.user;
}
