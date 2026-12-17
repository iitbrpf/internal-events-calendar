import { supabase } from './supabase';

export async function signInWithEmail(email, password) {
  const { data, error } = await supabase.auth.signInWithPassword({
    email: email.trim().toLowerCase(),
    password,
  });

  if (error) {
    throw new Error(mapAuthError(error.message));
  }

  // Record login event in append-only audit_logs (non-blocking if migration pending)
  try {
    await supabase.rpc('log_auth_event', { p_action: 'USER_LOGIN' });
  } catch {
    // Ignore if RPC not yet deployed
  }

  return data;
}

export async function signOut() {
  try {
    await supabase.rpc('log_auth_event', { p_action: 'USER_LOGOUT' });
  } catch {
    // Ignore if RPC not yet deployed or session already expired
  }

  const { error } = await supabase.auth.signOut();
  if (error) {
    throw new Error(error.message || 'Failed to sign out.');
  }
}

export async function sendPasswordResetEmail(email) {
  const redirectTo = `${window.location.origin}/reset-password`;
  const { error } = await supabase.auth.resetPasswordForEmail(
    email.trim().toLowerCase(),
    { redirectTo }
  );

  if (error) {
    throw new Error(error.message || 'Unable to send password reset email.');
  }
}

export async function updateUserPassword(newPassword) {
  const { error } = await supabase.auth.updateUser({ password: newPassword });
  if (error) {
    throw new Error(error.message || 'Unable to update password.');
  }
}

export async function fetchUserProfile(userId) {
  const { data, error } = await supabase
    .from('profiles')
    .select('id, full_name, email, role, department, is_active, permissions, created_at, updated_at')
    .eq('id', userId)
    .maybeSingle();

  if (error) {
    throw new Error(error.message || 'Failed to load user profile.');
  }

  return data;
}

function mapAuthError(message = '') {
  const lower = message.toLowerCase();
  if (lower.includes('invalid login credentials')) {
    return 'Invalid email or password. Please check your credentials and try again.';
  }
  if (lower.includes('email not confirmed')) {
    return 'Your email address has not been confirmed. Contact your Super Admin.';
  }
  if (lower.includes('too many requests')) {
    return 'Too many login attempts. Please wait a moment and try again.';
  }
  return message || 'Authentication failed. Please try again.';
}
