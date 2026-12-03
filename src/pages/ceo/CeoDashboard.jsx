import React, { useMemo, useState } from 'react';
import { Route, Routes } from 'react-router-dom';
import {
  AlertCircle,
  BarChart3,
  Calendar,
  CheckCheck,
  CheckCircle2,
  Clock,
  Eye,
  Globe,
  LayoutDashboard,
  List,
  MapPin,
  Sparkles,
  XCircle,
} from 'lucide-react';
import DashboardLayout from '../../components/layout/DashboardLayout';
import StatusDistribution from '../../components/dashboard/StatusDistribution';
import EventsTableView from '../../components/dashboard/EventsTableView';
import CalendarView from '../../components/calendar/CalendarView';
import StatusBadge from '../../components/dashboard/StatusBadge';
import ApprovalReviewModal from '../../components/events/ApprovalReviewModal';
import ExcelExportPanel from '../../components/excel/ExcelExportPanel';
import { useStaffEvents } from '../../hooks/useEvents';
import { approveEvent, publishEvent, rejectEvent } from '../../services/eventService';
import { formatFullDateRange, formatTimeInTimeZone } from '../../utils/dateUtils';

const NAV_ITEMS = [
  { to: '/ceo', label: 'Approvals Home', icon: LayoutDashboard, end: true },
  { to: '/ceo/calendar', label: 'Calendar View', icon: Calendar },
  { to: '/ceo/events', label: 'All Events', icon: List },
  { to: '/ceo/reports', label: 'Reports & Export', icon: BarChart3 },
];

function CeoActionCard({ event, busyId, onApproveAndPublish, onApproveOnly, onPublish, onReject, onInspect }) {
  const [rejectOpen, setRejectOpen] = useState(false);
  const [rejectReason, setRejectReason] = useState('');
  const [localError, setLocalError] = useState(null);

  const isBusy = busyId === event.id;

  const submitReject = async () => {
    if (!rejectReason.trim()) {
      setLocalError('Please type a short reason so the team knows what to fix.');
      return;
    }
    setLocalError(null);
    await onReject(event, rejectReason.trim());
    setRejectOpen(false);
    setRejectReason('');
  };

  return (
    <div className="institutional-card p-5 sm:p-6 transition-all">
      <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
        {/* Left: Clear Event Summary */}
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <StatusBadge status={event.status} />
            <span className="text-[11px] font-bold uppercase tracking-wider text-[#b85478]">
              {event.category || 'EVENT'}
            </span>
          </div>

          <h3 className="mt-2 text-lg font-extrabold text-[#1b2e4b] leading-snug">
            {event.title}
          </h3>

          <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1.5 text-sm text-[#475569]">
            <span className="inline-flex items-center gap-1.5 font-medium">
              <Calendar className="h-4 w-4 text-[#b85478]" />
              {formatFullDateRange(event)} ({formatTimeInTimeZone(event.start_date)})
            </span>
            {event.location && (
              <span className="inline-flex items-center gap-1.5">
                <MapPin className="h-4 w-4 text-[#b85478]" />
                {event.location}
              </span>
            )}
          </div>

          {event.description && (
            <p className="mt-2.5 text-sm leading-relaxed text-[#5f6c80] line-clamp-2">
              {event.description}
            </p>
          )}

          <p className="mt-2 text-xs text-[#8a94a6]">
            Submitted by <strong>{event.creator?.full_name || 'Staff'}</strong>
            {event.organizer ? ` • Organizer: ${event.organizer}` : ''}
          </p>
        </div>

        {/* Right: Big, Unmistakable Action Buttons */}
        <div className="flex flex-wrap items-center gap-2.5 lg:flex-col lg:items-stretch lg:w-56 shrink-0">
          {event.status === 'PENDING_APPROVAL' && (
            <>
              <button
                type="button"
                disabled={isBusy}
                onClick={() => onApproveAndPublish(event)}
                className="inline-flex items-center justify-center gap-2 rounded-xl bg-emerald-600 px-4 py-3 text-sm font-bold text-white shadow-xs hover:bg-emerald-700 disabled:opacity-50 cursor-pointer"
              >
                <Sparkles className="h-4 w-4" />
                <span>{isBusy ? 'Working...' : 'Approve & Publish'}</span>
              </button>

              <button
                type="button"
                disabled={isBusy}
                onClick={() => onApproveOnly(event)}
                className="inline-flex items-center justify-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-2.5 text-xs font-bold text-emerald-800 hover:bg-emerald-100 disabled:opacity-50 cursor-pointer"
              >
                <CheckCircle2 className="h-4 w-4" />
                <span>Approve Only (Publish Later)</span>
              </button>

              <button
                type="button"
                disabled={isBusy}
                onClick={() => setRejectOpen((v) => !v)}
                className="inline-flex items-center justify-center gap-2 rounded-xl border border-rose-200 bg-rose-50 px-4 py-2.5 text-xs font-bold text-rose-700 hover:bg-rose-100 disabled:opacity-50 cursor-pointer"
              >
                <XCircle className="h-4 w-4" />
                <span>Reject &amp; Ask Changes</span>
              </button>
            </>
          )}

          {event.status === 'APPROVED' && (
            <button
              type="button"
              disabled={isBusy}
              onClick={() => onPublish(event)}
              className="inline-flex items-center justify-center gap-2 rounded-xl bg-[#1b2e4b] px-4 py-3 text-sm font-bold text-white shadow-xs hover:bg-[#2c4368] disabled:opacity-50 cursor-pointer"
            >
              <Globe className="h-4 w-4" />
              <span>{isBusy ? 'Publishing...' : 'Publish to Website'}</span>
            </button>
          )}

          <button
            type="button"
            onClick={() => onInspect(event)}
            className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-[#dfe4ed] bg-white px-4 py-2 text-xs font-semibold text-[#475569] hover:bg-[#f3f5fa] cursor-pointer"
          >
            <Eye className="h-3.5 w-3.5" />
            <span>View Full Details</span>
          </button>
        </div>
      </div>

      {/* Inline Rejection Box (no extra modal needed!) */}
      {rejectOpen && (
        <div className="mt-4 rounded-xl border border-rose-200 bg-rose-50/70 p-4">
          <label className="block text-xs font-bold text-rose-900 mb-1.5">
            What should the team change? (Required)
          </label>
          {localError && (
            <p className="mb-2 text-xs font-semibold text-rose-700">{localError}</p>
          )}
          <textarea
            rows={2}
            value={rejectReason}
            onChange={(e) => setRejectReason(e.target.value)}
            placeholder="e.g. Please update the venue name or confirm the start time..."
            className="w-full rounded-xl border border-rose-200 bg-white px-3 py-2 text-sm text-[#1b2e4b] focus:border-rose-400 focus:outline-none"
          />
          <div className="mt-2.5 flex items-center justify-end gap-2">
            <button
              type="button"
              onClick={() => {
                setRejectOpen(false);
                setLocalError(null);
              }}
              className="rounded-lg border border-[#dfe4ed] bg-white px-3.5 py-2 text-xs font-semibold text-[#475569] cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="button"
              disabled={isBusy}
              onClick={submitReject}
              className="rounded-lg bg-rose-600 px-4 py-2 text-xs font-bold text-white hover:bg-rose-700 disabled:opacity-50 cursor-pointer"
            >
              {isBusy ? 'Sending...' : 'Send Back to Team'}
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

function CeoSimpleHome({
  events,
  loading,
  error,
  busyId,
  bulkBusy,
  onApproveAndPublish,
  onApproveOnly,
  onPublish,
  onReject,
  onBulkApproveAndPublish,
  onBulkPublishApproved,
  onInspect,
}) {
  const [activeTab, setActiveTab] = useState('PENDING_APPROVAL');

  const groups = useMemo(
    () => ({
      PENDING_APPROVAL: events.filter((e) => e.status === 'PENDING_APPROVAL'),
      APPROVED: events.filter((e) => e.status === 'APPROVED'),
      PUBLISHED: events.filter((e) => e.status === 'PUBLISHED'),
    }),
    [events]
  );

  const visibleEvents = groups[activeTab] || [];

  return (
    <div className="space-y-6">
      <div>
        <p className="text-[11px] font-bold uppercase tracking-[0.14em] text-[#b85478]">
          CEO Quick Review
        </p>
        <h1 className="mt-1 text-2xl sm:text-3xl font-extrabold tracking-tight text-[#1b2e4b]">
          Event Approvals
        </h1>
        <p className="mt-1 text-sm text-[#5f6c80]">
          Review submitted events and approve or publish them in one click.
        </p>
      </div>

      {error && (
        <div className="flex items-start gap-2 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs text-rose-800">
          <AlertCircle className="h-4 w-4 shrink-0 text-rose-600 mt-0.5" />
          <span>{error}</span>
        </div>
      )}

      {/* 3 Big Friendly Clickable Tabs */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <button
          type="button"
          onClick={() => setActiveTab('PENDING_APPROVAL')}
          className={`text-left rounded-2xl p-5 border-2 transition-all cursor-pointer ${
            activeTab === 'PENDING_APPROVAL'
              ? 'border-amber-500 bg-amber-50/70 shadow-sm'
              : 'border-[#eaedf3] bg-white hover:border-amber-300'
          }`}
        >
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold uppercase tracking-wider text-amber-700">
              1. Waiting for You
            </span>
            <Clock className="h-5 w-5 text-amber-600" />
          </div>
          <p className="mt-2 text-3xl font-extrabold text-[#1b2e4b]">
            {loading ? '—' : groups.PENDING_APPROVAL.length}
          </p>
          <p className="mt-1 text-xs text-[#64748b]">Click to approve or reject</p>
        </button>

        <button
          type="button"
          onClick={() => setActiveTab('APPROVED')}
          className={`text-left rounded-2xl p-5 border-2 transition-all cursor-pointer ${
            activeTab === 'APPROVED'
              ? 'border-sky-500 bg-sky-50/70 shadow-sm'
              : 'border-[#eaedf3] bg-white hover:border-sky-300'
          }`}
        >
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold uppercase tracking-wider text-sky-700">
              2. Ready to Publish
            </span>
            <CheckCheck className="h-5 w-5 text-sky-600" />
          </div>
          <p className="mt-2 text-3xl font-extrabold text-[#1b2e4b]">
            {loading ? '—' : groups.APPROVED.length}
          </p>
          <p className="mt-1 text-xs text-[#64748b]">Approved, not yet on website</p>
        </button>

        <button
          type="button"
          onClick={() => setActiveTab('PUBLISHED')}
          className={`text-left rounded-2xl p-5 border-2 transition-all cursor-pointer ${
            activeTab === 'PUBLISHED'
              ? 'border-emerald-500 bg-emerald-50/70 shadow-sm'
              : 'border-[#eaedf3] bg-white hover:border-emerald-300'
          }`}
        >
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold uppercase tracking-wider text-emerald-700">
              3. Live on Website
            </span>
            <Globe className="h-5 w-5 text-emerald-600" />
          </div>
          <p className="mt-2 text-3xl font-extrabold text-[#1b2e4b]">
            {loading ? '—' : groups.PUBLISHED.length}
          </p>
          <p className="mt-1 text-xs text-[#64748b]">Visible on public calendar</p>
        </button>
      </div>

      {/* One-Click Bulk Bar when multiple items need action */}
      {activeTab === 'PENDING_APPROVAL' && groups.PENDING_APPROVAL.length > 1 && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-emerald-200 bg-emerald-50 px-5 py-3.5">
          <p className="text-sm font-bold text-emerald-900">
            You have {groups.PENDING_APPROVAL.length} events waiting for approval.
          </p>
          <button
            type="button"
            disabled={bulkBusy}
            onClick={() => onBulkApproveAndPublish(groups.PENDING_APPROVAL)}
            className="inline-flex items-center gap-2 rounded-xl bg-emerald-600 px-5 py-2.5 text-sm font-bold text-white hover:bg-emerald-700 disabled:opacity-50 cursor-pointer"
          >
            <Sparkles className="h-4 w-4" />
            <span>
              {bulkBusy
                ? 'Approving & Publishing...'
                : `Approve & Publish All (${groups.PENDING_APPROVAL.length})`}
            </span>
          </button>
        </div>
      )}

      {activeTab === 'APPROVED' && groups.APPROVED.length > 1 && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-sky-200 bg-sky-50 px-5 py-3.5">
          <p className="text-sm font-bold text-[#1b2e4b]">
            {groups.APPROVED.length} approved events are ready to go live.
          </p>
          <button
            type="button"
            disabled={bulkBusy}
            onClick={() => onBulkPublishApproved(groups.APPROVED)}
            className="inline-flex items-center gap-2 rounded-xl bg-[#1b2e4b] px-5 py-2.5 text-sm font-bold text-white hover:bg-[#2c4368] disabled:opacity-50 cursor-pointer"
          >
            <Globe className="h-4 w-4" />
            <span>
              {bulkBusy ? 'Publishing...' : `Publish All (${groups.APPROVED.length})`}
            </span>
          </button>
        </div>
      )}

      {/* Event Cards */}
      {loading ? (
        <div className="institutional-card p-10 text-center text-sm text-[#64748b]">
          Loading events...
        </div>
      ) : visibleEvents.length === 0 ? (
        <div className="institutional-card p-12 text-center">
          <CheckCircle2 className="mx-auto h-10 w-10 text-emerald-500" />
          <h2 className="mt-3 text-lg font-bold text-[#1b2e4b]">All caught up!</h2>
          <p className="mt-1 text-sm text-[#64748b]">
            {activeTab === 'PENDING_APPROVAL'
              ? 'There are no events waiting for your approval right now.'
              : activeTab === 'APPROVED'
                ? 'There are no unpublished approved events.'
                : 'No events are published on the website yet.'}
          </p>
        </div>
      ) : (
        <div className="space-y-4">
          {visibleEvents.map((ev) => (
            <CeoActionCard
              key={ev.id}
              event={ev}
              busyId={busyId}
              onApproveAndPublish={onApproveAndPublish}
              onApproveOnly={onApproveOnly}
              onPublish={onPublish}
              onReject={onReject}
              onInspect={onInspect}
            />
          ))}
        </div>
      )}
    </div>
  );
}

function CeoReportsView({ events }) {
  const byCategory = useMemo(() => {
    const map = {};
    for (const ev of events) {
      const cat = ev.category?.trim() || 'Uncategorized';
      map[cat] = (map[cat] || 0) + 1;
    }
    return Object.entries(map).sort((a, b) => b[1] - a[1]);
  }, [events]);

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <StatusDistribution events={events} />
        <div className="institutional-card p-6">
          <p className="text-[11px] font-bold uppercase tracking-[0.14em] text-[#b85478]">
            Category Breakdown
          </p>
          <h2 className="mt-1 text-base font-bold text-[#1b2e4b]">Events by Category</h2>
          {byCategory.length === 0 ? (
            <p className="mt-6 text-xs text-[#64748b]">No event records available yet.</p>
          ) : (
            <ul className="mt-5 divide-y divide-[#eef1f6] text-xs">
              {byCategory.map(([cat, count]) => (
                <li key={cat} className="flex items-center justify-between py-2.5">
                  <span className="font-semibold text-[#1b2e4b]">{cat}</span>
                  <span className="rounded-lg bg-[#f3f5fa] px-2.5 py-1 font-bold text-[#1b2e4b]">
                    {count}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>

      <ExcelExportPanel events={events} title="Download Event List (Excel / CSV)" />
    </div>
  );
}

export default function CeoDashboard() {
  const { events, loading, error, refetch } = useStaffEvents();
  const [reviewEvent, setReviewEvent] = useState(null);
  const [actionError, setActionError] = useState(null);
  const [busyId, setBusyId] = useState(null);
  const [bulkBusy, setBulkBusy] = useState(false);

  const handleApproveAndPublish = async (ev) => {
    setActionError(null);
    setBusyId(ev.id);
    try {
      await approveEvent(ev.id, 'Approved and published by CEO');
      await publishEvent(ev.id);
      await refetch();
    } catch (err) {
      setActionError(err.message);
    } finally {
      setBusyId(null);
    }
  };

  const handleApproveOnly = async (ev) => {
    setActionError(null);
    setBusyId(ev.id);
    try {
      await approveEvent(ev.id, 'Approved by CEO');
      await refetch();
    } catch (err) {
      setActionError(err.message);
    } finally {
      setBusyId(null);
    }
  };

  const handlePublish = async (ev) => {
    setActionError(null);
    setBusyId(ev.id);
    try {
      await publishEvent(ev.id);
      await refetch();
    } catch (err) {
      setActionError(err.message);
    } finally {
      setBusyId(null);
    }
  };

  const handleReject = async (ev, reason) => {
    setActionError(null);
    setBusyId(ev.id);
    try {
      await rejectEvent(ev.id, reason);
      await refetch();
    } catch (err) {
      setActionError(err.message);
    } finally {
      setBusyId(null);
    }
  };

  const handleBulkApproveAndPublish = async (list) => {
    if (!window.confirm(`Approve and publish all ${list.length} pending events to the website?`)) {
      return;
    }
    setActionError(null);
    setBulkBusy(true);
    const errors = [];
    for (const ev of list) {
      try {
        await approveEvent(ev.id, 'Bulk approved by CEO');
        await publishEvent(ev.id);
      } catch (err) {
        errors.push(`${ev.title}: ${err.message}`);
      }
    }
    setBulkBusy(false);
    await refetch();
    if (errors.length > 0) setActionError(errors.join(' | '));
  };

  const handleBulkPublishApproved = async (list) => {
    if (!window.confirm(`Publish all ${list.length} approved events to the website?`)) {
      return;
    }
    setActionError(null);
    setBulkBusy(true);
    const errors = [];
    for (const ev of list) {
      try {
        await publishEvent(ev.id);
      } catch (err) {
        errors.push(`${ev.title}: ${err.message}`);
      }
    }
    setBulkBusy(false);
    await refetch();
    if (errors.length > 0) setActionError(errors.join(' | '));
  };

  const renderBulkActions = (selected, clearSelection) => {
    const pending = selected.filter((e) => e.status === 'PENDING_APPROVAL');
    const approved = selected.filter((e) => e.status === 'APPROVED');
    return (
      <>
        {pending.length > 0 && (
          <button
            type="button"
            disabled={bulkBusy}
            onClick={async () => {
              await handleBulkApproveAndPublish(pending);
              clearSelection();
            }}
            className="rounded-lg bg-emerald-600 px-3 py-1.5 text-xs font-bold text-white hover:bg-emerald-700 disabled:opacity-50 cursor-pointer"
          >
            {bulkBusy ? 'Working...' : `Approve & Publish (${pending.length})`}
          </button>
        )}
        {approved.length > 0 && (
          <button
            type="button"
            disabled={bulkBusy}
            onClick={async () => {
              await handleBulkPublishApproved(approved);
              clearSelection();
            }}
            className="rounded-lg bg-[#1b2e4b] px-3 py-1.5 text-xs font-bold text-white hover:bg-[#2c4368] disabled:opacity-50 cursor-pointer"
          >
            {bulkBusy ? 'Working...' : `Publish (${approved.length})`}
          </button>
        )}
      </>
    );
  };

  return (
    <DashboardLayout navItems={NAV_ITEMS}>
      <Routes>
        <Route
          index
          element={
            <CeoSimpleHome
              events={events}
              loading={loading}
              error={actionError || error}
              busyId={busyId}
              bulkBusy={bulkBusy}
              onApproveAndPublish={handleApproveAndPublish}
              onApproveOnly={handleApproveOnly}
              onPublish={handlePublish}
              onReject={handleReject}
              onBulkApproveAndPublish={handleBulkApproveAndPublish}
              onBulkPublishApproved={handleBulkPublishApproved}
              onInspect={setReviewEvent}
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
              subtitle="Select multiple events or click Review on any row."
              events={events}
              loading={loading}
              error={actionError || error}
              renderBulkActions={renderBulkActions}
              renderRowActions={(ev) => (
                <button
                  type="button"
                  onClick={() => setReviewEvent(ev)}
                  className="inline-flex items-center gap-1 rounded-lg border border-[#dfe4ed] bg-white px-3 py-1.5 text-xs font-semibold text-[#1b2e4b] hover:bg-[#f3f5fa] cursor-pointer"
                >
                  <Eye className="h-3.5 w-3.5" />
                  <span>Review</span>
                </button>
              )}
            />
          }
        />
        <Route path="reports" element={<CeoReportsView events={events} />} />
        {/* Keep deep links working cleanly */}
        <Route
          path="pending"
          element={
            <CeoSimpleHome
              events={events}
              loading={loading}
              error={actionError || error}
              busyId={busyId}
              bulkBusy={bulkBusy}
              onApproveAndPublish={handleApproveAndPublish}
              onApproveOnly={handleApproveOnly}
              onPublish={handlePublish}
              onReject={handleReject}
              onBulkApproveAndPublish={handleBulkApproveAndPublish}
              onBulkPublishApproved={handleBulkPublishApproved}
              onInspect={setReviewEvent}
            />
          }
        />
        <Route
          path="approved"
          element={
            <EventsTableView
              title="Approved Events"
              events={events}
              loading={loading}
              error={actionError || error}
              defaultStatusFilter="APPROVED"
              lockStatusFilter
              renderBulkActions={renderBulkActions}
              renderRowActions={(ev) => (
                <button
                  type="button"
                  onClick={() => handlePublish(ev)}
                  className="inline-flex items-center gap-1 rounded-lg bg-[#1b2e4b] px-3 py-1.5 text-xs font-bold text-white hover:bg-[#2c4368] cursor-pointer"
                >
                  <Globe className="h-3.5 w-3.5" />
                  <span>Publish</span>
                </button>
              )}
            />
          }
        />
        <Route
          path="published"
          element={
            <EventsTableView
              title="Published Events"
              events={events}
              loading={loading}
              error={error}
              defaultStatusFilter="PUBLISHED"
              lockStatusFilter
            />
          }
        />
      </Routes>

      <ApprovalReviewModal
        event={reviewEvent}
        canApproveOrPublish
        onClose={() => setReviewEvent(null)}
        onUpdated={refetch}
      />
    </DashboardLayout>
  );
}
