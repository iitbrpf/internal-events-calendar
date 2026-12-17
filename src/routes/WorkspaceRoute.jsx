import React from 'react';
import { Navigate, Route, Routes, useLocation, useParams } from 'react-router-dom';
import { useAuth } from '../hooks/useAuth';
import { WorkspaceBaseProvider } from '../hooks/useWorkspaceBase';
import {
  canOpenDashboard,
  DASHBOARDS,
  getDashboardForProfile,
  getHomePathForProfile,
} from '../utils/permissions';
import SuperAdminDashboard from '../pages/superadmin/SuperAdminDashboard';
import MarketingDashboard from '../pages/marketing/MarketingDashboard';
import DirectCalendarEditorPage from '../pages/calendar/DirectCalendarEditorPage';

const DASHBOARD_COMPONENTS = {
  [DASHBOARDS.ADMIN]: SuperAdminDashboard,
  [DASHBOARDS.MARKETING]: MarketingDashboard,
};

const UUID_PATTERN = /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;

/**
 * Serves every staff workspace at `/<department>/<user-id>/...`.
 *
 * The address is cosmetic: what a person sees always comes from their own profile,
 * so opening a colleague's address (or one with an outdated department) lands on
 * the visitor's own workspace.
 *
 * A department can share its name with an older address (`/marketing/...`), so both
 * forms are resolved here rather than by separate routes.
 */
export default function WorkspaceRoute() {
  const { profile } = useAuth();
  const { pathname, search } = useLocation();
  const { userId } = useParams();

  const home = getHomePathForProfile(profile);
  const homeDashboard = getDashboardForProfile(profile);
  const [first = '', second = '', ...rest] = pathname.split('/').filter(Boolean);
  const isPersonalAddress = UUID_PATTERN.test(second);

  let base = home;
  let dashboard = homeDashboard;

  if (!isPersonalAddress || `/${first}/${second}` !== home) {
    const subPath = (isPersonalAddress ? rest : [second, ...rest]).filter(Boolean).join('/');
    const isOldAddress = !isPersonalAddress && Object.values(DASHBOARDS).includes(first);

    const isSamePage = DASHBOARD_COMPONENTS[first] === DASHBOARD_COMPONENTS[homeDashboard];

    if (isOldAddress && !isSamePage && canOpenDashboard(profile, first)) {
      // Extra dashboard unlocked by a privilege, e.g. Marketing staff who manage users
      base = `/${first}`;
      dashboard = first;
    } else {
      const keepSubPath = subPath && (isPersonalAddress || isOldAddress);
      return <Navigate to={`${home}${keepSubPath ? `/${subPath}` : ''}${search}`} replace />;
    }
  }

  const Dashboard = DASHBOARD_COMPONENTS[dashboard];

  // The calendar editor is a single page with no sub-pages
  if (!Dashboard && pathname.replace(/\/+$/, '') !== base) {
    return <Navigate to={base} replace />;
  }

  const page = Dashboard ? <Dashboard /> : <DirectCalendarEditorPage />;

  // A department named like an older address ("Marketing") matches `/marketing/*`, so
  // the user id still has to be consumed before the dashboard's own sub-pages.
  const needsIdSegment = isPersonalAddress && !userId;

  return (
    <WorkspaceBaseProvider base={base}>
      {needsIdSegment ? (
        <Routes>
          <Route path=":userId/*" element={page} />
        </Routes>
      ) : (
        page
      )}
    </WorkspaceBaseProvider>
  );
}
