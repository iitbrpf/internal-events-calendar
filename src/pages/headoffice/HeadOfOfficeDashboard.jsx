import React, { useMemo, useState } from 'react';
import { Link, Route, Routes, useNavigate } from 'react-router-dom';
import {
  AlertCircle,
  AlertTriangle,
  Calendar,
  CheckCircle2,
  Clock,
  Eye,
  FileSpreadsheet,
  FileText,
  LayoutDashboard,
  MapPin,
  Pencil,
  PlusCircle,
  Search,
  Send,
  Upload,
} from 'lucide-react';
import DashboardLayout from '../../components/layout/DashboardLayout';
import ExcelImportPanel from '../../components/excel/ExcelImportPanel';
import ExcelExportPanel from '../../components/excel/ExcelExportPanel';
import CalendarView from '../../components/calendar/CalendarView';
import StatusBadge from '../../components/dashboard/StatusBadge';
import EventForm from '../../components/forms/EventForm';
import EditEventRoute from '../../components/events/EditEventRoute';
import ApprovalReviewModal from '../../components/events/ApprovalReviewModal';
import { useStaffEvents } from '../../hooks/useEvents';
import { submitEventForApproval } from '../../services/eventService';
import { formatFullDateRange, formatTimeInTimeZone } from '../../utils/dateUtils';

const NAV_ITEMS = [
  { to: '/head-of-office', label: 'Events Home', icon: LayoutDashboard, end: true },
  { to: '/head-of-office/create', label: 'Add New Event', icon: PlusCircle },
  { to: '/head-of-office/calendar', label: 'Calendar View', icon: Calendar },
  { to: '/head-of-office/excel-import', label: 'Upload Excel', icon: Upload },
  { to: '/head-of-office/excel-export', label: 'Download Excel', icon: FileSpreadsheet },
];

function PicSimpleHome({
  events,
  loading,
  error,
  busyId,
  bulkBusy,
  onSubmitOne,
  onSubmitAllDrafts,
  onInspect,
}) {
  const [tab, setTab] = useState('ALL');
  const [search, setSearch] = useState('');

  const counts = useMemo(
    () => ({
      ALL: events.length,
      NEEDS_ACTION: events.filter((e) => ['DRAFT', 'REJECTED'].includes(e.status)).length,
      PENDING_APPROVAL: events.filter((e) => e.status === 'PENDING_APPROVAL').length,
      PUBLISHED: events.filter((e) => e.status === 'PUBLISHED').length,
    }),
    [events]
  );

  const submittableDrafts = useMemo(
    () => events.filter((e) => ['DRAFT', 'REJECTED'].includes(e.status)),
    [events]
  );

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return events.filter((ev) => {
      if (tab === 'NEEDS_ACTION' && !['DRAFT', 'REJECTED'].includes(ev.status)) return false;
      if (tab === 'PENDING_APPROVAL' && ev.status !== 'PENDING_APPROVAL') return false;
      if (tab === 'PUBLISHED' && ev.status !== 'PUBLISHED') return false;
      if (!q) return true;
      return (
        ev.title?.toLowerCase().includes(q) ||
        ev.location?.toLowerCase().includes(q) ||
        ev.category?.toLowerCase().includes(q)
      );
    });
  }, [events, tab, search]);

  return (
    <div className="space-y-6">
      {/* Big Clear Action Header */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <p className="text-[11px] font-bold uppercase tracking-[0.14em] text-[#b85478]">
            Prof-in-Charge Workspace
          </p>
          <h1 className="mt-1 text-2xl sm:text-3xl font-extrabold tracking-tight text-[#1b2e4b]">
            Manage Events
          </h1>
          <p className="mt-1 text-sm text-[#5f6c80]">
            Add an event, edit any detail, or send drafts to the CEO in one click.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <Link
            to="/head-of-office/create"
            className="inline-flex items-center gap-2 rounded-xl bg-[#1b2e4b] px-5 py-3 text-sm font-bold text-white shadow-xs hover:bg-[#2c4368]"
          >
            <PlusCircle className="h-4 w-4" />
            <span>Add New Event</span>
          </Link>
          <Link
            to="/head-of-office/excel-import"
            className="inline-flex items-center gap-2 rounded-xl border border-[#dfe4ed] bg-white px-4 py-3 text-sm font-semibold text-[#1b2e4b] hover:bg-[#f3f5fa]"
          >
            <Upload className="h-4 w-4 text-[#b85478]" />
            <span>Upload Excel</span>
          </Link>
        </div>
      </div>

      {error && (
        <div className="flex items-start gap-2 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs text-rose-800">
          <AlertCircle className="h-4 w-4 shrink-0 text-rose-600 mt-0.5" />
          <span>{error}</span>
        </div>
      )}

      {/* 4 Big Friendly Filter Tabs */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <button
          type="button"
          onClick={() => setTab('ALL')}
          className={`text-left rounded-2xl p-4 border-2 transition-all cursor-pointer ${
            tab === 'ALL'
              ? 'border-[#1b2e4b] bg-[#f3f5fa]'
              : 'border-[#eaedf3] bg-white hover:border-[#cbd5e1]'
          }`}
        >
          <p className="text-xs font-bold text-[#475569]">All Events</p>
          <p className="mt-1 text-2xl font-extrabold text-[#1b2e4b]">
            {loading ? '—' : counts.ALL}
          </p>
        </button>

        <button
          type="button"
          onClick={() => setTab('NEEDS_ACTION')}
          className={`text-left rounded-2xl p-4 border-2 transition-all cursor-pointer ${
            tab === 'NEEDS_ACTION'
              ? 'border-[#b85478] bg-[#fdf5f8]'
              : 'border-[#eaedf3] bg-white hover:border-[#e5b8c9]'
          }`}
        >
          <div className="flex items-center justify-between">
            <p className="text-xs font-bold text-[#b85478]">Drafts &amp; Rejected</p>
            <FileText className="h-4 w-4 text-[#b85478]" />
          </div>
          <p className="mt-1 text-2xl font-extrabold text-[#1b2e4b]">
            {loading ? '—' : counts.NEEDS_ACTION}
          </p>
        </button>

        <button
          type="button"
          onClick={() => setTab('PENDING_APPROVAL')}
          className={`text-left rounded-2xl p-4 border-2 transition-all cursor-pointer ${
            tab === 'PENDING_APPROVAL'
              ? 'border-amber-500 bg-amber-50/70'
              : 'border-[#eaedf3] bg-white hover:border-amber-300'
          }`}
        >
          <div className="flex items-center justify-between">
            <p className="text-xs font-bold text-amber-700">With CEO</p>
            <Clock className="h-4 w-4 text-amber-600" />
          </div>
          <p className="mt-1 text-2xl font-extrabold text-[#1b2e4b]">
            {loading ? '—' : counts.PENDING_APPROVAL}
          </p>
        </button>

        <button
          type="button"
          onClick={() => setTab('PUBLISHED')}
          className={`text-left rounded-2xl p-4 border-2 transition-all cursor-pointer ${
            tab === 'PUBLISHED'
              ? 'border-emerald-500 bg-emerald-50/70'
              : 'border-[#eaedf3] bg-white hover:border-emerald-300'
          }`}
        >
          <div className="flex items-center justify-between">
            <p className="text-xs font-bold text-emerald-700">Live on Website</p>
            <CheckCircle2 className="h-4 w-4 text-emerald-600" />
          </div>
          <p className="mt-1 text-2xl font-extrabold text-[#1b2e4b]">
            {loading ? '—' : counts.PUBLISHED}
          </p>
        </button>
      </div>

      {/* Quick 1-Click Send All Drafts Bar */}
      {submittableDrafts.length > 0 && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#eddbe3] bg-[#fdf5f8] px-5 py-3.5">
          <p className="text-sm font-bold text-[#1b2e4b]">
            {submittableDrafts.length} draft/rejected{' '}
            {submittableDrafts.length === 1 ? 'event is' : 'events are'} ready to send to the CEO.
          </p>
          <button
            type="button"
            disabled={bulkBusy}
            onClick={() => onSubmitAllDrafts(submittableDrafts)}
            className="inline-flex items-center gap-2 rounded-xl bg-[#b85478] px-5 py-2.5 text-sm font-bold text-white hover:bg-[#9c4263] disabled:opacity-50 cursor-pointer"
          >
            <Send className="h-4 w-4" />
            <span>
              {bulkBusy
                ? 'Sending...'
                : `Send All to CEO (${submittableDrafts.length})`}
            </span>
          </button>
        </div>
      )}

      {/* Simple Search Bar */}
      <div className="relative max-w-md">
        <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#8a94a6]" />
        <input
          type="text"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Search events by name or venue..."
          className="w-full rounded-xl border border-[#dfe4ed] bg-white py-2.5 pl-10 pr-4 text-sm text-[#1b2e4b] placeholder:text-[#9aa5b6] focus:border-[#1b2e4b] focus:outline-none"
        />
      </div>

      {/* Big, Clear Event Cards */}
      {loading ? (
        <div className="institutional-card p-10 text-center text-sm text-[#64748b]">
          Loading events...
        </div>
      ) : filtered.length === 0 ? (
        <div className="institutional-card p-12 text-center">
          <Calendar className="mx-auto h-10 w-10 text-[#9aa5b6]" />
          <h2 className="mt-3 text-lg font-bold text-[#1b2e4b]">No events here</h2>
          <p className="mt-1 text-sm text-[#64748b]">
            Click <strong>Add New Event</strong> above to create one.
          </p>
        </div>
      ) : (
        <div className="space-y-4">
          {filtered.map((ev) => {
            const latestComment = ev.approvals?.length
              ? [...ev.approvals].sort(
                  (a, b) => new Date(b.created_at) - new Date(a.created_at)
                )[0]
              : null;
            const isBusy = busyId === ev.id;

            return (
              <div key={ev.id} className="institutional-card p-5 sm:p-6">
                <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <StatusBadge status={ev.status} />
                      <span className="text-[11px] font-bold uppercase tracking-wider text-[#b85478]">
                        {ev.category || 'EVENT'}
                      </span>
                    </div>

                    <h3 className="mt-2 text-lg font-extrabold text-[#1b2e4b] leading-snug">
                      {ev.title}
                    </h3>

                    <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-sm text-[#475569]">
                      <span className="inline-flex items-center gap-1.5 font-medium">
                        <Calendar className="h-4 w-4 text-[#b85478]" />
                        {formatFullDateRange(ev)} ({formatTimeInTimeZone(ev.start_date)})
                      </span>
                      {ev.location && (
                        <span className="inline-flex items-center gap-1.5">
                          <MapPin className="h-4 w-4 text-[#b85478]" />
                          {ev.location}
                        </span>
                      )}
                    </div>

                    {ev.status === 'REJECTED' && latestComment?.comments && (
                      <div className="mt-3 flex items-start gap-2 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs text-rose-900">
                        <AlertTriangle className="h-4 w-4 shrink-0 text-rose-600 mt-0.5" />
                        <span>
                          <strong>CEO Feedback:</strong> {latestComment.comments}
                        </span>
                      </div>
                    )}
                  </div>

                  {/* Big, Unmistakable Labeled Buttons */}
                  <div className="flex flex-wrap items-center gap-2.5 shrink-0">
                    <Link
                      to={`/head-of-office/events/${ev.id}/edit`}
                      className="inline-flex items-center gap-2 rounded-xl bg-[#1b2e4b] px-4 py-2.5 text-sm font-bold text-white hover:bg-[#2c4368]"
                    >
                      <Pencil className="h-4 w-4" />
                      <span>Edit Event</span>
                    </Link>

                    {['DRAFT', 'REJECTED'].includes(ev.status) && (
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => onSubmitOne(ev)}
                        className="inline-flex items-center gap-2 rounded-xl bg-[#b85478] px-4 py-2.5 text-sm font-bold text-white hover:bg-[#9c4263] disabled:opacity-50 cursor-pointer"
                      >
                        <Send className="h-4 w-4" />
                        <span>{isBusy ? 'Sending...' : 'Send to CEO'}</span>
                      </button>
                    )}

                    <button
                      type="button"
                      onClick={() => onInspect(ev)}
                      className="inline-flex items-center gap-1.5 rounded-xl border border-[#dfe4ed] bg-white px-3.5 py-2.5 text-xs font-semibold text-[#475569] hover:bg-[#f3f5fa] cursor-pointer"
                    >
                      <Eye className="h-4 w-4" />
                      <span>Details</span>
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

export default function HeadOfOfficeDashboard() {
  const navigate = useNavigate();
  const { events, loading, error, refetch } = useStaffEvents();
  const [inspectEvent, setInspectEvent] = useState(null);
  const [actionError, setActionError] = useState(null);
  const [busyId, setBusyId] = useState(null);
  const [bulkBusy, setBulkBusy] = useState(false);

  const handleSubmitOne = async (ev) => {
    setActionError(null);
    setBusyId(ev.id);
    try {
      await submitEventForApproval(ev.id);
      await refetch();
    } catch (err) {
      setActionError(err.message);
    } finally {
      setBusyId(null);
    }
  };

  const handleSubmitAllDrafts = async (list) => {
    if (!window.confirm(`Send all ${list.length} draft/rejected events to the CEO for approval?`)) {
      return;
    }
    setActionError(null);
    setBulkBusy(true);
    const errors = [];
    for (const ev of list) {
      try {
        await submitEventForApproval(ev.id);
      } catch (err) {
        errors.push(`${ev.title}: ${err.message}`);
      }
    }
    setBulkBusy(false);
    await refetch();
    if (errors.length > 0) setActionError(errors.join(' | '));
  };

  const homeElement = (
    <PicSimpleHome
      events={events}
      loading={loading}
      error={actionError || error}
      busyId={busyId}
      bulkBusy={bulkBusy}
      onSubmitOne={handleSubmitOne}
      onSubmitAllDrafts={handleSubmitAllDrafts}
      onInspect={setInspectEvent}
    />
  );

  return (
    <DashboardLayout navItems={NAV_ITEMS}>
      <Routes>
        <Route index element={homeElement} />
        <Route path="events" element={homeElement} />
        <Route path="approvals" element={homeElement} />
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
              onCancel={() => navigate('/head-of-office')}
              onSuccess={async () => {
                await refetch();
                navigate('/head-of-office');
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
              returnTo="/head-of-office"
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
          element={<ExcelExportPanel events={events} title="Download Events (Excel / CSV)" />}
        />
      </Routes>

      <ApprovalReviewModal
        event={inspectEvent}
        canApproveOrPublish={false}
        onClose={() => setInspectEvent(null)}
      />
    </DashboardLayout>
  );
}
