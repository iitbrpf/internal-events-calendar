import React, { useMemo, useState } from 'react';
import { Link, Route, Routes, useNavigate } from 'react-router-dom';
import {
  AlertTriangle,
  Calendar,
  CheckCircle2,
  ClipboardCheck,
  Clock,
  Eye,
  FileSpreadsheet,
  LayoutDashboard,
  List,
  Pencil,
  PlusCircle,
  RotateCcw,
  Send,
  Upload,
} from 'lucide-react';
import DashboardLayout from '../../components/layout/DashboardLayout';
import StatCard from '../../components/dashboard/StatCard';
import EventsTableView from '../../components/dashboard/EventsTableView';
import ExcelImportPanel from '../../components/excel/ExcelImportPanel';
import ExcelExportPanel from '../../components/excel/ExcelExportPanel';
import CalendarView from '../../components/calendar/CalendarView';
import StatusBadge from '../../components/dashboard/StatusBadge';
import EventForm from '../../components/forms/EventForm';
import EditEventRoute from '../../components/events/EditEventRoute';
import ApprovalReviewModal from '../../components/events/ApprovalReviewModal';
import ChangeRequestsPanel from '../../components/events/ChangeRequestsPanel';
import { useChangeRequests, useStaffEvents } from '../../hooks/useEvents';
import { useAuth } from '../../hooks/useAuth';
import { usePermissions } from '../../hooks/usePermissions';
import { canUserEditEvent } from '../../utils/permissions';
import {
  approveEvent,
  publishEvent,
  returnRejectedToDraft,
  submitEventForApproval,
} from '../../services/eventService';
import { formatFullDateRange } from '../../utils/dateUtils';

const NAV_ITEMS = [
  { to: '/marketing', label: 'Overview', icon: LayoutDashboard, end: true },
  { to: '/marketing/calendar', label: 'Event Calendar', icon: Calendar },
  { to: '/marketing/create', label: 'Create Event', icon: PlusCircle },
  { to: '/marketing/excel-import', label: 'Excel Import', icon: Upload },
  { to: '/marketing/excel-export', label: 'Excel Export', icon: FileSpreadsheet },
  { to: '/marketing/approvals', label: 'Approval Queue', icon: ClipboardCheck },
];

function MarketingOverview({ events, loading }) {
  const stats = useMemo(
    () => ({
      total: events.length,
      pending: events.filter((e) => e.status === 'PENDING_APPROVAL').length,
      rejected: events.filter((e) => e.status === 'REJECTED').length,
      published: events.filter((e) => e.status === 'PUBLISHED').length,
    }),
    [events]
  );

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <p className="text-[11px] font-bold uppercase tracking-[0.14em] text-[#b85478]">
            Marketing &amp; Communications
          </p>
          <h1 className="mt-1 text-2xl font-extrabold tracking-tight text-[#1b2e4b]">
            Marketing Dashboard
          </h1>
        </div>
        <Link
          to="/marketing/create"
          className="inline-flex items-center gap-1.5 rounded-xl bg-[#1b2e4b] px-4 py-2.5 text-xs font-semibold text-white hover:bg-[#2c4368]"
        >
          <PlusCircle className="h-4 w-4" />
          <span>Create Event</span>
        </Link>
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard label="Total Events" value={loading ? '—' : stats.total} icon={List} accent="navy" />
        <StatCard label="Pending Approval" value={loading ? '—' : stats.pending} icon={Clock} accent="amber" />
        <StatCard label="Needs Revision" value={loading ? '—' : stats.rejected} icon={AlertTriangle} accent="rose" />
        <StatCard label="Published" value={loading ? '—' : stats.published} icon={CheckCircle2} accent="emerald" />
      </div>

      <div className="institutional-card p-6">
        <div className="flex items-center justify-between mb-4">
          <h2 className="text-base font-bold text-[#1b2e4b]">Recent Events</h2>
          <Link to="/marketing/calendar" className="text-xs font-semibold text-[#b85478] hover:underline">
            View calendar
          </Link>
        </div>
        {loading ? (
          <p className="py-8 text-center text-xs text-[#64748b]">Loading...</p>
        ) : events.length === 0 ? (
          <p className="py-8 text-center text-xs text-[#64748b]">
            No events scheduled yet.
          </p>
        ) : (
          <ul className="divide-y divide-[#eef1f6]">
            {events.slice(0, 6).map((ev) => (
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
    </div>
  );
}

export default function MarketingDashboard() {
  const navigate = useNavigate();
  const { profile } = useAuth();
  const perms = usePermissions();
  const { events, loading, error, refetch } = useStaffEvents();
  const {
    changeRequests,
    loading: loadingRequests,
    error: requestsError,
    refetch: refetchRequests,
  } = useChangeRequests();
  const [inspectEvent, setInspectEvent] = useState(null);
  const [actionError, setActionError] = useState(null);
  const [bulkBusy, setBulkBusy] = useState(false);

  const handleBulkSubmit = async (selectedEvents, clearSelection) => {
    const eligible = selectedEvents.filter((e) => ['DRAFT', 'REJECTED'].includes(e.status));
    if (eligible.length === 0) return;
    if (!window.confirm(`Submit ${eligible.length} team event(s) for CEO approval?`)) return;
    setActionError(null);
    setBulkBusy(true);
    const errors = [];
    for (const ev of eligible) {
      try {
        await submitEventForApproval(ev.id);
      } catch (err) {
        errors.push(`${ev.title}: ${err.message}`);
      }
    }
    setBulkBusy(false);
    clearSelection();
    await refetch();
    if (errors.length > 0) setActionError(errors.join(' | '));
  };

  const teamEvents = useMemo(
    () => events.filter((ev) => canUserEditEvent(profile, ev)),
    [events, profile]
  );

  const handleSubmit = async (ev) => {
    if (!window.confirm(`Submit "${ev.title}" for CEO approval?`)) return;
    setActionError(null);
    try {
      await submitEventForApproval(ev.id);
      await refetch();
    } catch (err) {
      setActionError(err.message);
    }
  };

  const handleBulkApproveAndPublish = async (selectedEvents, clearSelection) => {
    const eligible = selectedEvents.filter((e) =>
      ['PENDING_APPROVAL', 'APPROVED'].includes(e.status)
    );
    if (eligible.length === 0) return;
    if (!window.confirm(`Approve and publish ${eligible.length} event(s) to the public calendar?`)) {
      return;
    }
    setActionError(null);
    setBulkBusy(true);
    const errors = [];
    for (const ev of eligible) {
      try {
        if (ev.status === 'PENDING_APPROVAL') {
          await approveEvent(ev.id, 'Approved and published by Marketing');
        }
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

  const pendingApprovalQueue = useMemo(
    () =>
      events.filter((ev) =>
        ['PENDING_APPROVAL', 'APPROVED', 'REJECTED'].includes(ev.status)
      ),
    [events]
  );
  const handleReturnToDraft = async (ev) => {
    setActionError(null);
    try {
      await returnRejectedToDraft(ev.id);
      await refetch();
    } catch (err) {
      setActionError(err.message);
    }
  };

  const handleApproveAndPublishOne = async (ev) => {
    if (!window.confirm(`Approve and publish "${ev.title}" to the public calendar?`)) return;
    setActionError(null);
    try {
      if (ev.status === 'PENDING_APPROVAL') {
        await approveEvent(ev.id, 'Approved by Marketing');
      }
      await publishEvent(ev.id);
      await refetch();
    } catch (err) {
      setActionError(err.message);
    }
  };

  const renderRowActions = (ev) => (
    <div className="inline-flex items-center justify-end gap-1.5">
      <button
        type="button"
        onClick={() => setInspectEvent(ev)}
        title="View Details & Approval Comments"
        className="inline-flex items-center rounded-lg border border-[#dfe4ed] bg-white p-1.5 text-[#475569] hover:text-[#1b2e4b] hover:bg-[#f3f5fa] cursor-pointer"
      >
        <Eye className="h-3.5 w-3.5" />
      </button>
      {perms.can_edit_events && (
        <Link
          to={`/marketing/events/${ev.id}/edit`}
          title="Edit Team Event"
          className="inline-flex items-center rounded-lg border border-[#dfe4ed] bg-white p-1.5 text-[#475569] hover:text-[#1b2e4b] hover:bg-[#f3f5fa]"
        >
          <Pencil className="h-3.5 w-3.5" />
        </Link>
      )}
      {ev.status === 'REJECTED' && (
        <button
          type="button"
          onClick={() => handleReturnToDraft(ev)}
          title="Move back to Draft"
          className="inline-flex items-center gap-1 rounded-lg border border-amber-200 bg-white px-2 py-1.5 text-[11px] font-semibold text-amber-700 hover:bg-amber-50 cursor-pointer"
        >
          <RotateCcw className="h-3.5 w-3.5" />
          <span>Draft</span>
        </button>
      )}
      {['DRAFT', 'REJECTED'].includes(ev.status) && (
        <button
          type="button"
          onClick={() => handleSubmit(ev)}
          title="Submit for CEO Approval"
          className="inline-flex items-center gap-1 rounded-lg bg-[#b85478] px-2.5 py-1.5 text-[11px] font-semibold text-white hover:bg-[#9c4263] cursor-pointer"
        >
          <Send className="h-3.5 w-3.5" />
          <span>Submit</span>
        </button>
      )}
    </div>
  );

  return (
    <DashboardLayout navItems={NAV_ITEMS}>
      <Routes>
        <Route index element={<MarketingOverview events={events} loading={loading} />} />
        <Route
          path="calendar"
          element={
            <CalendarView events={events} loading={loading} error={error} onRetry={refetch} />
          }
        />
        <Route
          path="create"
          element={
            <EventForm
              onCancel={() => navigate('/marketing')}
              onSuccess={async () => {
                await refetch();
                navigate('/marketing');
              }}
            />
          }
        />
        <Route
          path="events/:id/edit"
          element={
            <EditEventRoute
              events={events}
              loading={loading}
              returnTo="/marketing"
              onSaved={refetch}
            />
          }
        />
        <Route
          path="excel-import"
          element={<ExcelImportPanel existingEvents={events} onImported={refetch} />}
        />
        <Route
          path="excel-export"
          element={<ExcelExportPanel events={events} title="Export Permitted Events" />}
        />
        <Route
          path="approvals"
          element={
            <div className="space-y-6">
              <ChangeRequestsPanel
                changeRequests={changeRequests}
                loading={loadingRequests}
                error={requestsError}
                onUpdated={async () => {
                  await Promise.all([refetch(), refetchRequests()]);
                }}
              />

              <EventsTableView
                title="New & Pending Event Submissions"
                subtitle="Approve & publish newly created events awaiting publication."
                events={pendingApprovalQueue}
                loading={loading}
                error={actionError || error}
                renderBulkActions={(selected, clearSelection) => {
                  const count = selected.filter((e) =>
                    ['PENDING_APPROVAL', 'APPROVED'].includes(e.status)
                  ).length;
                  if (count === 0) return null;
                  return (
                    <button
                      type="button"
                      disabled={bulkBusy}
                      onClick={() => handleBulkApproveAndPublish(selected, clearSelection)}
                      className="rounded-lg bg-emerald-600 px-3 py-1.5 text-xs font-bold text-white hover:bg-emerald-700 disabled:opacity-50 cursor-pointer"
                    >
                      {bulkBusy ? 'Publishing...' : `Approve & Publish Selected (${count})`}
                    </button>
                  );
                }}
                renderRowActions={(ev) => (
                  <div className="inline-flex items-center justify-end gap-1.5">
                    <button
                      type="button"
                      onClick={() => setInspectEvent(ev)}
                      className="inline-flex items-center gap-1 rounded-lg border border-[#dfe4ed] bg-white px-2.5 py-1.5 text-[11px] font-semibold text-[#1b2e4b] hover:bg-[#f3f5fa] cursor-pointer"
                    >
                      <Eye className="h-3.5 w-3.5" />
                      <span>Review</span>
                    </button>
                    {['PENDING_APPROVAL', 'APPROVED'].includes(ev.status) && (
                      <button
                        type="button"
                        onClick={() => handleApproveAndPublishOne(ev)}
                        className="inline-flex items-center gap-1 rounded-lg bg-emerald-600 px-2.5 py-1.5 text-[11px] font-bold text-white hover:bg-emerald-700 cursor-pointer"
                      >
                        <CheckCircle2 className="h-3.5 w-3.5" />
                        <span>Approve &amp; Publish</span>
                      </button>
                    )}
                  </div>
                )}
              />
            </div>
          }
        />
      </Routes>

      <ApprovalReviewModal
        event={inspectEvent}
        canApproveOrPublish
        onClose={() => setInspectEvent(null)}
        onUpdated={refetch}
      />
    </DashboardLayout>
  );
}
