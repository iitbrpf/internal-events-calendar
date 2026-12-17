import React, { useMemo, useState } from 'react';
import { Link, Navigate, Route, Routes, useNavigate } from 'react-router-dom';
import {
  Briefcase,
  Calendar,
  CalendarClock,
  CheckCircle2,
  Clock,
  Eye,
  FileSpreadsheet,
  FileText,
  GitCompare,
  LayoutDashboard,
  List,
  Pencil,
  PlusCircle,
  RefreshCw,
  Send,
  Settings,
  Shield,
  Trash2,
  Upload,
  Users,
} from 'lucide-react';
import DashboardLayout from '../../components/layout/DashboardLayout';
import StatCard from '../../components/dashboard/StatCard';
import StatusDistribution from '../../components/dashboard/StatusDistribution';
import EventsTableView from '../../components/dashboard/EventsTableView';
import ExcelImportPanel from '../../components/excel/ExcelImportPanel';
import ExcelExportPanel from '../../components/excel/ExcelExportPanel';
import CalendarView from '../../components/calendar/CalendarView';
import StatusBadge from '../../components/dashboard/StatusBadge';
import EventForm from '../../components/forms/EventForm';
import EditEventRoute from '../../components/events/EditEventRoute';
import ApprovalReviewModal from '../../components/events/ApprovalReviewModal';
import ChangeRequestsPanel from '../../components/events/ChangeRequestsPanel';
import UserManagementView from './UserManagementView';
import DomainsManagementView from './DomainsManagementView';
import AuditLogsView from './AuditLogsView';
import SettingsView from './SettingsView';
import { useChangeRequests, useStaffEvents } from '../../hooks/useEvents';
import { usePermissions } from '../../hooks/usePermissions';
import { useWorkspaceBase } from '../../hooks/useWorkspaceBase';
import {
  approveEvent,
  deleteEvent,
  publishEvent,
  submitEventForApproval,
  syncAspireEventsFeed,
} from '../../services/eventService';
import { formatFullDateRange, getDateKeyInTimeZone, getTodayDateKey } from '../../utils/dateUtils';

const NAV_ITEMS = [
  { to: '', label: 'Overview', icon: LayoutDashboard, end: true },
  { to: '/calendar', label: 'Event Calendar', icon: Calendar },
  { to: '/events', label: 'All Events', icon: List },
  { to: '/change-requests', label: 'Change Requests', icon: GitCompare, perm: 'canApproveOrReject' },
  { to: '/add-event', label: 'Add Event', icon: PlusCircle, perm: 'canCreateEvent' },
  { to: '/excel-import', label: 'Excel Import', icon: Upload, perm: 'canImportExcel' },
  { to: '/excel-export', label: 'Excel Export', icon: FileSpreadsheet, perm: 'canExportExcel' },
  { to: '/users', label: 'User Management', icon: Users, perm: 'canManageUsers' },
  { to: '/domains', label: 'Teams & Domains', icon: Briefcase, perm: 'canManageUsers' },
  { to: '/audit-logs', label: 'Audit Logs', icon: Shield, perm: 'canViewAuditLogs' },
  { to: '/settings', label: 'Settings', icon: Settings },
];

function SuperAdminOverview({
  events,
  loading,
  syncing,
  syncNotice,
  syncError,
  onSyncFeed,
  canSync,
  canCreate,
}) {
  const base = useWorkspaceBase();
  const todayKey = getTodayDateKey();

  const stats = useMemo(() => {
    const published = events.filter((e) => e.status === 'PUBLISHED').length;
    const pending = events.filter((e) => e.status === 'PENDING_APPROVAL').length;
    const draft = events.filter((e) => e.status === 'DRAFT').length;
    const upcoming = events.filter((e) => getDateKeyInTimeZone(e.end_date) >= todayKey);
    return {
      total: events.length,
      published,
      pending,
      draft,
      upcomingCount: upcoming.length,
      upcomingList: upcoming.slice(0, 5),
    };
  }, [events, todayKey]);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <p className="text-[11px] font-bold uppercase tracking-[0.14em] text-[#b85478]">
            System Overview
          </p>
          <h1 className="mt-1 text-2xl font-extrabold tracking-tight text-[#1b2e4b]">
            Super Admin Dashboard
          </h1>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {canSync && (
            <button
              type="button"
              disabled={syncing}
              onClick={onSyncFeed}
              className="inline-flex items-center gap-1.5 rounded-xl border border-[#eddbe3] bg-[#fdf5f8] px-4 py-2.5 text-xs font-bold text-[#b85478] hover:bg-[#fce7f0] disabled:opacity-60 transition-colors cursor-pointer"
            >
              <RefreshCw className={`h-4 w-4 ${syncing ? 'animate-spin' : ''}`} />
              <span>{syncing ? 'Syncing Website...' : 'Sync Website Events'}</span>
            </button>
          )}
          {canCreate && (
            <Link
              to={`${base}/add-event`}
              className="inline-flex items-center gap-1.5 rounded-xl bg-[#1b2e4b] px-4 py-2.5 text-xs font-semibold text-white hover:bg-[#2c4368] transition-colors"
            >
              <PlusCircle className="h-4 w-4" />
              <span>Quick Add Event</span>
            </Link>
          )}
        </div>
      </div>

      {syncNotice && (
        <div className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-xs font-semibold text-emerald-800">
          {syncNotice}
        </div>
      )}
      {syncError && (
        <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs font-semibold text-rose-800">
          {syncError}
        </div>
      )}

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-5">
        <StatCard label="Total Events" value={loading ? '—' : stats.total} icon={List} accent="navy" />
        <StatCard label="Published" value={loading ? '—' : stats.published} icon={CheckCircle2} accent="emerald" />
        <StatCard label="Pending Approval" value={loading ? '—' : stats.pending} icon={Clock} accent="amber" />
        <StatCard label="Draft Events" value={loading ? '—' : stats.draft} icon={FileText} accent="pink" />
        <StatCard label="Upcoming" value={loading ? '—' : stats.upcomingCount} icon={CalendarClock} accent="sky" />
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <div className="institutional-card p-6 lg:col-span-7">
          <div className="flex items-center justify-between mb-4">
            <div>
              <p className="text-[11px] font-bold uppercase tracking-[0.14em] text-[#b85478]">
                Schedule
              </p>
              <h2 className="mt-0.5 text-base font-bold text-[#1b2e4b]">Upcoming Events</h2>
            </div>
            <Link to={`${base}/events`} className="text-xs font-semibold text-[#b85478] hover:underline">
              View all
            </Link>
          </div>

          {loading ? (
            <p className="py-8 text-center text-xs text-[#64748b]">Loading...</p>
          ) : stats.upcomingList.length === 0 ? (
            <p className="py-8 text-center text-xs text-[#64748b]">No upcoming events scheduled.</p>
          ) : (
            <ul className="divide-y divide-[#eef1f6]">
              {stats.upcomingList.map((ev) => (
                <li key={ev.id} className="flex items-center justify-between gap-4 py-3">
                  <div className="min-w-0">
                    <p className="truncate text-sm font-bold text-[#1b2e4b]">{ev.title}</p>
                    <p className="text-xs text-[#64748b]">
                      {formatFullDateRange(ev)}
                      {ev.location ? ` • ${ev.location}` : ''}
                    </p>
                  </div>
                  <StatusBadge status={ev.status} />
                </li>
              ))}
            </ul>
          )}
        </div>

        <div className="lg:col-span-5">
          <StatusDistribution events={events} />
        </div>
      </div>
    </div>
  );
}

export default function SuperAdminDashboard() {
  const navigate = useNavigate();
  const perms = usePermissions();
  const base = useWorkspaceBase();
  const guard = (perm, element) =>
    perms[perm] ? element : <Navigate to={base} replace />;
  const { events, loading, error, refetch } = useStaffEvents();
  const {
    changeRequests,
    loading: loadingRequests,
    error: requestsError,
    refetch: refetchRequests,
  } = useChangeRequests();
  const [reviewEvent, setReviewEvent] = useState(null);
  const [actionError, setActionError] = useState(null);
  const [bulkBusy, setBulkBusy] = useState(false);
  const [syncing, setSyncing] = useState(false);
  const [syncNotice, setSyncNotice] = useState(null);

  const handleSyncFeed = async () => {
    setActionError(null);
    setSyncNotice(null);
    setSyncing(true);
    try {
      const res = await syncAspireEventsFeed();
      await refetch();
      setSyncNotice(
        `Checked ${res?.synced ?? 0} events from iitbresearchpark.com/data/events.json${
          res?.inserted === undefined ? '' : `: ${res.inserted} new, ${res.updated} updated`
        }.`
      );
    } catch (err) {
      setActionError(err.message || 'Website sync failed.');
    } finally {
      setSyncing(false);
    }
  };

  const handleBulkApprove = async (selectedEvents, clearSelection) => {
    const eligible = selectedEvents.filter((e) => e.status === 'PENDING_APPROVAL');
    if (eligible.length === 0) return;
    if (!window.confirm(`Approve ${eligible.length} pending event(s)?`)) return;
    setActionError(null);
    setBulkBusy(true);
    const errors = [];
    for (const ev of eligible) {
      try {
        await approveEvent(ev.id, 'Bulk approved by Super Admin');
      } catch (err) {
        errors.push(`${ev.title}: ${err.message}`);
      }
    }
    setBulkBusy(false);
    clearSelection();
    await refetch();
    if (errors.length > 0) setActionError(errors.join(' | '));
  };

  const handleBulkPublish = async (selectedEvents, clearSelection) => {
    const eligible = selectedEvents.filter((e) =>
      ['DRAFT', 'PENDING_APPROVAL', 'APPROVED'].includes(e.status)
    );
    if (eligible.length === 0) return;
    if (!window.confirm(`Publish ${eligible.length} event(s) to the public calendar?`)) return;
    setActionError(null);
    setBulkBusy(true);
    const errors = [];
    for (const ev of eligible) {
      try {
        await publishEvent(ev.id);
      } catch (err) {
        errors.push(`${ev.title}: ${err.message}`);
      }
    }
    setBulkBusy(false);
    clearSelection();
    await refetch();
    if (errors.length > 0) setActionError(errors.join(' | '));
  };

  const handleBulkDelete = async (selectedEvents, clearSelection) => {
    if (selectedEvents.length === 0) return;
    if (
      !window.confirm(
        `Permanently delete ${selectedEvents.length} selected event(s)? This cannot be undone and is recorded in audit logs.`
      )
    ) {
      return;
    }
    setActionError(null);
    setBulkBusy(true);
    const errors = [];
    for (const ev of selectedEvents) {
      try {
        await deleteEvent(ev.id);
      } catch (err) {
        errors.push(`${ev.title}: ${err.message}`);
      }
    }
    setBulkBusy(false);
    clearSelection();
    await refetch();
    if (errors.length > 0) setActionError(errors.join(' | '));
  };

  const handleSubmit = async (ev) => {
    if (!window.confirm(`Submit "${ev.title}" for approval?`)) return;
    setActionError(null);
    try {
      await submitEventForApproval(ev.id);
      await refetch();
    } catch (err) {
      setActionError(err.message);
    }
  };

  const handleDelete = async (ev) => {
    if (!window.confirm(`Permanently delete "${ev.title}"? This action is recorded in audit logs.`)) {
      return;
    }
    setActionError(null);
    try {
      await deleteEvent(ev.id);
      await refetch();
    } catch (err) {
      setActionError(err.message);
    }
  };

  return (
    <DashboardLayout
      navItems={NAV_ITEMS.filter((item) => !item.perm || perms[item.perm]).map((item) => ({
        ...item,
        to: `${base}${item.to}`,
      }))}
    >
      <Routes>
        <Route
          index
          element={
            <SuperAdminOverview
              events={events}
              loading={loading}
              syncing={syncing}
              syncNotice={syncNotice}
              syncError={actionError}
              onSyncFeed={handleSyncFeed}
              canSync={perms.canManageUsers}
              canCreate={perms.canCreateEvent}
            />
          }
        />
        <Route
          path="calendar"
          element={
            <CalendarView events={events} loading={loading} error={error} onRetry={refetch} />
          }
        />
        <Route
          path="events"
          element={
            <EventsTableView
              title="All Institutional Events"
              subtitle="Full Super Admin management across all statuses."
              events={events}
              loading={loading}
              error={actionError || error}
              headerAction={
                <div className="flex flex-wrap items-center gap-2">
                  {perms.canManageUsers && (
                    <button
                      type="button"
                      disabled={syncing}
                      onClick={handleSyncFeed}
                      className="inline-flex items-center gap-1.5 rounded-xl border border-[#eddbe3] bg-[#fdf5f8] px-3.5 py-2 text-xs font-bold text-[#b85478] hover:bg-[#fce7f0] disabled:opacity-60 cursor-pointer"
                    >
                      <RefreshCw className={`h-3.5 w-3.5 ${syncing ? 'animate-spin' : ''}`} />
                      <span>{syncing ? 'Syncing...' : 'Sync Website'}</span>
                    </button>
                  )}
                  {perms.canCreateEvent && (
                    <Link
                      to={`${base}/add-event`}
                      className="inline-flex items-center gap-1.5 rounded-xl bg-[#1b2e4b] px-3.5 py-2 text-xs font-semibold text-white hover:bg-[#2c4368]"
                    >
                      <PlusCircle className="h-3.5 w-3.5" />
                      <span>Add Event</span>
                    </Link>
                  )}
                </div>
              }
              renderBulkActions={(selected, clearSelection) => {
                const approvable = selected.filter((e) => e.status === 'PENDING_APPROVAL').length;
                const publishable = selected.filter((e) =>
                  ['DRAFT', 'PENDING_APPROVAL', 'APPROVED'].includes(e.status)
                ).length;
                return (
                  <>
                    {perms.canApproveOrReject && approvable > 0 && (
                      <button
                        type="button"
                        disabled={bulkBusy}
                        onClick={() => handleBulkApprove(selected, clearSelection)}
                        className="rounded-lg bg-emerald-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-emerald-700 disabled:opacity-50 cursor-pointer"
                      >
                        {bulkBusy ? 'Processing...' : `Approve Selected (${approvable})`}
                      </button>
                    )}
                    {perms.canPublishEvent && publishable > 0 && (
                      <button
                        type="button"
                        disabled={bulkBusy}
                        onClick={() => handleBulkPublish(selected, clearSelection)}
                        className="rounded-lg bg-[#1b2e4b] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#2c4368] disabled:opacity-50 cursor-pointer"
                      >
                        {bulkBusy ? 'Processing...' : `Publish Selected (${publishable})`}
                      </button>
                    )}
                    {perms.canDeleteEvent && (
                      <button
                        type="button"
                        disabled={bulkBusy}
                        onClick={() => handleBulkDelete(selected, clearSelection)}
                        className="inline-flex items-center gap-1 rounded-lg bg-rose-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-rose-700 disabled:opacity-50 cursor-pointer"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                        <span>{bulkBusy ? 'Deleting...' : `Delete Selected (${selected.length})`}</span>
                      </button>
                    )}
                  </>
                );
              }}
              renderRowActions={(ev) => (
                <div className="inline-flex items-center justify-end gap-1.5">
                  <button
                    type="button"
                    onClick={() => setReviewEvent(ev)}
                    title="Review / Approve / Publish"
                    className="inline-flex items-center gap-1 rounded-lg border border-[#dfe4ed] bg-white px-2.5 py-1.5 text-[11px] font-semibold text-[#1b2e4b] hover:bg-[#f3f5fa] cursor-pointer"
                  >
                    <Eye className="h-3.5 w-3.5" />
                    <span>Review</span>
                  </button>
                  {perms.canSubmitForApproval && ['DRAFT', 'REJECTED'].includes(ev.status) && (
                    <button
                      type="button"
                      onClick={() => handleSubmit(ev)}
                      title="Submit for Approval"
                      className="inline-flex items-center gap-1 rounded-lg border border-[#eddbe3] bg-white px-2.5 py-1.5 text-[11px] font-semibold text-[#b85478] hover:bg-[#fdf5f8] cursor-pointer"
                    >
                      <Send className="h-3.5 w-3.5" />
                    </button>
                  )}
                  {perms.can_edit_events && (
                    <Link
                      to={`${base}/events/${ev.id}/edit`}
                      title="Edit Event"
                      className="inline-flex items-center rounded-lg border border-[#dfe4ed] bg-white p-1.5 text-[#475569] hover:text-[#1b2e4b] hover:bg-[#f3f5fa]"
                    >
                      <Pencil className="h-3.5 w-3.5" />
                    </Link>
                  )}
                  {perms.canDeleteEvent && (
                    <button
                      type="button"
                      onClick={() => handleDelete(ev)}
                      title="Delete Event"
                      className="inline-flex items-center rounded-lg border border-rose-200 bg-white p-1.5 text-rose-600 hover:bg-rose-50 cursor-pointer"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  )}
                </div>
              )}
            />
          }
        />
        <Route
          path="change-requests"
          element={guard(
            'canApproveOrReject',
            <ChangeRequestsPanel
              changeRequests={changeRequests}
              loading={loadingRequests}
              error={requestsError}
              canApprove={perms.canApproveOrReject && perms.canPublishEvent}
              canReject={perms.canApproveOrReject}
              onUpdated={async () => {
                await Promise.all([refetch(), refetchRequests()]);
              }}
            />
          )}
        />
        <Route
          path="add-event"
          element={guard(
            'canCreateEvent',
            <EventForm
              onCancel={() => navigate(`${base}/events`)}
              onSuccess={async () => {
                await refetch();
                navigate(`${base}/events`);
              }}
            />
          )}
        />
        <Route
          path="events/:id/edit"
          element={
            <EditEventRoute
              events={events}
              loading={loading}
              returnTo={`${base}/events`}
              onSaved={refetch}
            />
          }
        />
        <Route
          path="excel-import"
          element={guard(
            'canImportExcel',
            <ExcelImportPanel existingEvents={events} onImported={refetch} />
          )}
        />
        <Route
          path="excel-export"
          element={guard(
            'canExportExcel',
            <ExcelExportPanel events={events} title="Export All Institutional Events" />
          )}
        />
        <Route path="users" element={guard('canManageUsers', <UserManagementView />)} />
        <Route path="domains" element={guard('canManageUsers', <DomainsManagementView />)} />
        <Route path="audit-logs" element={guard('canViewAuditLogs', <AuditLogsView />)} />
        <Route path="settings" element={<SettingsView />} />
        <Route path="*" element={<Navigate to={base} replace />} />
      </Routes>

      <ApprovalReviewModal
        event={reviewEvent}
        canApprove={perms.canApproveOrReject}
        canPublish={perms.canPublishEvent}
        onClose={() => setReviewEvent(null)}
        onUpdated={refetch}
      />
    </DashboardLayout>
  );
}
