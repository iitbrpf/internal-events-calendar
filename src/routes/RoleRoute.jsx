import React from 'react';
import { Navigate, Outlet } from 'react-router-dom';
import { useAuth } from '../hooks/useAuth';
import { getHomePathForProfile, resolveUserPermissions } from '../utils/permissions';

export default function RoleRoute({ allowedRoles = [], requiredPermission = null }) {
  const { profile, loading } = useAuth();

  if (loading) {
    return null;
  }

  if (!profile) {
    return <Navigate to="/login" replace />;
  }

  const roleAllowed = allowedRoles.includes(profile.role);
  const permAllowed = requiredPermission
    ? Boolean(resolveUserPermissions(profile)[requiredPermission])
    : false;

  if (!roleAllowed && !permAllowed) {
    return <Navigate to={getHomePathForProfile(profile)} replace />;
  }

  return <Outlet />;
}
