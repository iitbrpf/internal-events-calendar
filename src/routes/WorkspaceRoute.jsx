import React from 'react';
import { Navigate, Route, Routes, useLocation, useParams } from 'react-router-dom';
import { useAuth } from '../hooks/useAuth';
import { WorkspaceBaseProvider } from '../hooks/useWorkspaceBase';
import { getHomePathForProfile, OLD_ADDRESSES, usesAdminDashboard } from '../utils/permissions';
import SuperAdminDashboard from '../pages/superadmin/SuperAdminDashboard';
import StaffCalendarPage from '../pages/calendar/StaffCalendarPage';

const UUID_PATTERN = /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;

/**
 * Serves every staff member at `/<department>/<user-id>`: the full dashboard for
 * admins, one simple calendar page for everyone else.
 *
 * The address is cosmetic: what a person sees always comes from their own profile,
 * so opening a colleague's address (or one with an outdated department) lands on
 * the visitor's own page.
 */
export default function WorkspaceRoute() {
  const { profile } = useAuth();
  const { pathname, search } = useLocation();
  const { userId } = useParams();

  const base = getHomePathForProfile(profile);
  const isAdmin = usesAdminDashboard(profile);
  const [first = '', second = '', ...rest] = pathname.split('/').filter(Boolean);
  const isPersonalAddress = UUID_PATTERN.test(second);

  if (!isPersonalAddress || `/${first}/${second}` !== base) {
    const keepSubPath = isAdmin && (isPersonalAddress || OLD_ADDRESSES.includes(first));
    const subPath = (isPersonalAddress ? rest : [second, ...rest]).filter(Boolean).join('/');
    return (
      <Navigate to={`${base}${keepSubPath && subPath ? `/${subPath}` : ''}${search}`} replace />
    );
  }

  // The staff calendar is a single page
  if (!isAdmin && rest.length > 0) {
    return <Navigate to={base} replace />;
  }

  const page = isAdmin ? <SuperAdminDashboard /> : <StaffCalendarPage />;

  // A department named like an older address ("Marketing") matches `/marketing/*`, so
  // the user id still has to be consumed before the dashboard's own sub-pages.
  return (
    <WorkspaceBaseProvider base={base}>
      {userId ? (
        page
      ) : (
        <Routes>
          <Route path=":userId/*" element={page} />
        </Routes>
      )}
    </WorkspaceBaseProvider>
  );
}
