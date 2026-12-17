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

const SSO_PENDING_KEY = 'microsoft-sign-in-pending';

async function isMicrosoftSignInEnabled() {
  try {
    const res = await fetch(`${import.meta.env.VITE_SUPABASE_URL}/auth/v1/settings`, {
      headers: { apikey: supabase.supabaseKey },
    });
    const settings = await res.json();
    return settings?.external?.azure !== false;
  } catch {
    return true; // Cannot tell: let the sign-in itself report the problem
  }
}

/**
 * Sends the browser to Microsoft. Supabase matches the returned email to the account
 * an admin already created; nobody can create an account this way (signups are off).
 */
export async function signInWithMicrosoft() {
  if (!(await isMicrosoftSignInEnabled())) {
    throw new Error('Microsoft sign-in is not set up yet. Please use your password for now.');
  }

  sessionStorage.setItem(SSO_PENDING_KEY, '1');
  const { error } = await supabase.auth.signInWithOAuth({
    provider: 'azure',
    options: {
      scopes: 'email',
      redirectTo: `${window.location.origin}/login`,
      // Let people on a shared computer choose whose account to use
      queryParams: { prompt: 'select_account' },
    },
  });
  if (error) {
    sessionStorage.removeItem(SSO_PENDING_KEY);
    throw new Error(error.message || 'Could not start Microsoft sign-in.');
  }
}

/** Records the login once, after Microsoft has sent the user back. */
export async function recordMicrosoftLogin() {
  if (!sessionStorage.getItem(SSO_PENDING_KEY)) return;
  sessionStorage.removeItem(SSO_PENDING_KEY);
  try {
    await supabase.rpc('log_auth_event', { p_action: 'USER_LOGIN' });
  } catch {
    // Never block a sign-in because of logging
  }
}

/** Plain-language reason when Microsoft or Supabase sent the user back with an error. */
export function getMicrosoftSignInError() {
  const query = new URLSearchParams(window.location.search);
  const hash = new URLSearchParams(window.location.hash.slice(1));
  const read = (key) => query.get(key) || hash.get(key) || '';
  if (!read('error')) return null;

  sessionStorage.removeItem(SSO_PENDING_KEY);
  const code = read('error_code');
  const description = read('error_description').toLowerCase();
  if (code === 'signup_disabled' || description.includes('signups not allowed')) {
    return 'There is no calendar account for this Microsoft email. Ask your admin to add you.';
  }
  if (description.includes('user email')) {
    return 'Microsoft did not share your email address. Ask your admin for help.';
  }
  if (description.includes('cancel') || description.includes('denied')) {
    return 'Microsoft sign-in was cancelled.';
  }
  return 'Microsoft sign-in did not work. Please try again, or use your password.';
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
