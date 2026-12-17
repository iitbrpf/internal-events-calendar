import React, { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import { supabase } from '../services/supabase';
import {
  fetchUserProfile,
  recordMicrosoftLogin,
  signInWithEmail,
  signOut as authSignOut,
} from '../services/authService';

const AuthContext = createContext(null);

async function signOutQuietly() {
  try {
    await authSignOut();
  } catch {
    // Local state is cleared by the caller even if the server cannot be reached
  }
}

export function AuthProvider({ children }) {
  const [session, setSession] = useState(null);
  const [profile, setProfile] = useState(null);
  const [loading, setLoading] = useState(true);
  const [authNotice, setAuthNotice] = useState(null);
  const loadedUserIdRef = useRef(null);

  const loadProfileForSession = useCallback(async (nextSession) => {
    if (!nextSession?.user) {
      loadedUserIdRef.current = null;
      setSession(null);
      setProfile(null);
      setLoading(false);
      return null;
    }

    try {
      const userProfile = await fetchUserProfile(nextSession.user.id);
      if (!userProfile || !userProfile.is_active) {
        loadedUserIdRef.current = null;
        await signOutQuietly();
        setSession(null);
        setProfile(null);
        setAuthNotice(
          'Your account is deactivated or not authorized for internal access. Contact your Super Admin.'
        );
        setLoading(false);
        return null;
      }

      loadedUserIdRef.current = nextSession.user.id;
      setSession(nextSession);
      setProfile(userProfile);
      setAuthNotice(null);
      recordMicrosoftLogin();
      setLoading(false);
      return userProfile;
    } catch {
      // A failed request (e.g. Wi-Fi dropped while the tab was in the background) is
      // not proof the account is invalid: keep an already verified user signed in.
      if (loadedUserIdRef.current === nextSession.user.id) {
        setSession(nextSession);
        setLoading(false);
        return null;
      }
      setSession(null);
      setProfile(null);
      setAuthNotice(
        'Unable to load your staff profile. Check your connection, then refresh or sign in again.'
      );
      setLoading(false);
      return null;
    }
  }, []);

  useEffect(() => {
    let mounted = true;

    supabase.auth
      .getSession()
      .then(({ data }) => {
        if (mounted) loadProfileForSession(data?.session ?? null);
      })
      .catch(() => {
        if (mounted) loadProfileForSession(null);
      });

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((event, nextSession) => {
      if (!mounted) return;
      if (event === 'SIGNED_OUT') {
        loadedUserIdRef.current = null;
        setSession(null);
        setProfile(null);
        setLoading(false);
        return;
      }
      if (event === 'TOKEN_REFRESHED' && !nextSession) {
        setAuthNotice('Your session expired. Please sign in again.');
        setSession(null);
        setProfile(null);
        setLoading(false);
        return;
      }
      // Defer profile fetch to avoid blocking Supabase auth lock
      setTimeout(() => {
        if (mounted) {
          loadProfileForSession(nextSession);
        }
      }, 0);
    });

    return () => {
      mounted = false;
      subscription.unsubscribe();
    };
  }, [loadProfileForSession]);

  const login = useCallback(
    async (email, password) => {
      setAuthNotice(null);
      const data = await signInWithEmail(email, password);
      const loadedProfile = await loadProfileForSession(data.session);
      if (!loadedProfile) {
        throw new Error(
          'Could not open your account. It may be inactive or missing a staff profile, or the connection failed. Try again, then contact your Super Admin.'
        );
      }
      return loadedProfile;
    },
    [loadProfileForSession]
  );

  const logout = useCallback(async () => {
    await authSignOut();
    setSession(null);
    setProfile(null);
  }, []);

  const refreshProfile = useCallback(async () => {
    if (!session?.user) return null;
    return loadProfileForSession(session);
  }, [session, loadProfileForSession]);

  return (
    <AuthContext.Provider
      value={{
        session,
        user: session?.user ?? null,
        profile,
        role: profile?.role ?? null,
        loading,
        authNotice,
        clearAuthNotice: () => setAuthNotice(null),
        login,
        logout,
        refreshProfile,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth must be used inside AuthProvider');
  }
  return ctx;
}
