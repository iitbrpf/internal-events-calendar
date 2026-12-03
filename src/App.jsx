import React from 'react';
import { Navigate, Route, Routes } from 'react-router-dom';
import { AuthProvider } from './hooks/useAuth';
import ProtectedRoute from './routes/ProtectedRoute';
import RoleRoute from './routes/RoleRoute';
import { ROLES } from './utils/permissions';

import PublicCalendarPage from './pages/public/PublicCalendarPage';
import LoginPage from './pages/auth/LoginPage';
import ResetPasswordPage from './pages/auth/ResetPasswordPage';
import SuperAdminDashboard from './pages/superadmin/SuperAdminDashboard';
import DirectCalendarEditorPage from './pages/calendar/DirectCalendarEditorPage';
import MarketingDashboard from './pages/marketing/MarketingDashboard';

export default function App() {
  return (
    <AuthProvider>
      <Routes>
        {/* Public Routes */}
        <Route path="/" element={<PublicCalendarPage />} />
        <Route path="/login" element={<LoginPage />} />
        <Route path="/reset-password" element={<ResetPasswordPage />} />

        {/* Authenticated Role-Based & Dynamic Privilege Dashboards */}
        <Route element={<ProtectedRoute />}>
          <Route
            element={
              <RoleRoute allowedRoles={[ROLES.SUPER_ADMIN]} requiredPermission="canManageUsers" />
            }
          >
            <Route path="/admin/*" element={<SuperAdminDashboard />} />
          </Route>

          <Route element={<RoleRoute allowedRoles={[ROLES.CEO]} />}>
            <Route path="/ceo/*" element={<DirectCalendarEditorPage />} />
          </Route>

          <Route element={<RoleRoute allowedRoles={[ROLES.HEAD_OF_OFFICE]} />}>
            <Route path="/head-of-office/*" element={<DirectCalendarEditorPage />} />
          </Route>

          <Route
            element={
              <RoleRoute
                allowedRoles={[ROLES.MARKETING]}
                requiredPermission="canApproveOrReject"
              />
            }
          >
            <Route path="/marketing/*" element={<MarketingDashboard />} />
          </Route>

          {/* Direct Calendar Editor for any custom role */}
          <Route path="/calendar-editor/*" element={<DirectCalendarEditorPage />} />
        </Route>

        {/* Fallback */}
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </AuthProvider>
  );
}
