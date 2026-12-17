import React from 'react';
import { Navigate, Route, Routes } from 'react-router-dom';
import { AuthProvider } from './hooks/useAuth';
import ProtectedRoute from './routes/ProtectedRoute';
import WorkspaceRoute from './routes/WorkspaceRoute';
import { DASHBOARDS } from './utils/permissions';

import PublicCalendarPage from './pages/public/PublicCalendarPage';
import LoginPage from './pages/auth/LoginPage';
import ResetPasswordPage from './pages/auth/ResetPasswordPage';

export default function App() {
  return (
    <AuthProvider>
      <Routes>
        {/* Public Routes */}
        <Route path="/" element={<PublicCalendarPage />} />
        <Route path="/login" element={<LoginPage />} />
        <Route path="/reset-password" element={<ResetPasswordPage />} />

        {/* Staff workspaces: /<department>/<user-id> */}
        <Route element={<ProtectedRoute />}>
          <Route path="/:department/:userId/*" element={<WorkspaceRoute />} />
          {/* Older addresses (/admin, /ceo, /marketing...) keep working */}
          {Object.values(DASHBOARDS).map((dashboard) => (
            <Route key={dashboard} path={`/${dashboard}/*`} element={<WorkspaceRoute />} />
          ))}
        </Route>

        {/* Fallback */}
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </AuthProvider>
  );
}
