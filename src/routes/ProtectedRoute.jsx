import React from 'react';
import { Navigate, Outlet } from 'react-router-dom';
import { useAuth } from '../hooks/useAuth';

export default function ProtectedRoute() {
  const { session, profile, loading } = useAuth();

  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#f6f7fb]">
        <div className="flex flex-col items-center gap-3">
          <div className="h-8 w-8 animate-spin rounded-full border-2 border-[#1b2e4b] border-t-transparent" />
          <p className="text-xs font-medium text-[#64748b]">Verifying session...</p>
        </div>
      </div>
    );
  }

  if (!session || !profile || !profile.is_active) {
    return <Navigate to="/login" replace />;
  }

  return <Outlet />;
}
