import React, { useMemo, useState } from 'react';
import {
  AlertCircle,
  ArrowRight,
  CheckCircle2,
  Clock,
  GitCompare,
  History,
  XCircle,
} from 'lucide-react';
import { approveChangeRequest, rejectChangeRequest } from '../../services/eventService';
import { APP_TIMEZONE } from '../../services/supabase';
import { ROLE_LABELS } from '../../utils/permissions';

const DIFF_FIELDS = [
  { key: 'title', label: 'Event Title' },
  { key: 'start_date', label: 'Start Date & Time', isDate: true },
  { key: 'end_date', label: 'End Date & Time', isDate: true },
  { key: 'location', label: 'Location' },
  { key: 'category', label: 'Category' },
  { key: 'organizer', label: 'Organizer' },
  { key: 'description', label: 'Description' },
  { key: 'event_page_url', label: 'Event Page URL' },
  { key: 'registration_url', label: 'Registration URL' },
  { key: 'banner_url', label: 'Banner Image' },
];

function formatValue(val, isDate = false) {
  if (val === null || val === undefined || String(val).trim() === '') return '(empty)';
  if (isDate) {
    const d = new Date(val);
    if (!Number.isNaN(d.getTime())) {
      return new Intl.DateTimeFormat('en-IN', {
        timeZone: APP_TIMEZONE,
        dateStyle: 'medium',
        timeStyle: 'short',
      }).format(d);
    }
  }
  return String(val);
}

function formatTimestamp(iso) {
  return new Intl.DateTimeFormat('en-IN', {
    timeZone: APP_TIMEZONE,
    dateStyle: 'medium',
    timeStyle: 'short',
  }).format(new Date(iso));
}

export function computeFieldDiffs(previousValues = {}, proposedValues = {}) {
  const diffs = [];
  for (const field of DIFF_FIELDS) {
    const prevRaw = previousValues?.[field.key] ?? '';
    const nextRaw = proposedValues?.[field.key] ?? '';
    const prevDisplay = formatValue(prevRaw, field.isDate);
    const nextDisplay = formatValue(nextRaw, field.isDate);

    if (prevDisplay !== nextDisplay) {
      diffs.push({
        key: field.key,
        label: field.label,
        before: prevDisplay,
        after: nextDisplay,
      });
    }
  }
  return diffs;
}

function RequestStatusPill({ status }) {
  const styles = {
    PENDING: 'bg-amber-50 text-amber-700 border-amber-200',
    APPROVED: 'bg-emerald-50 text-emerald-700 border-emerald-200',
    REJECTED: 'bg-rose-50 text-rose-700 border-rose-200',
    SUPERSEDED: 'bg-slate-100 text-slate-600 border-slate-200',
  };
  return (
    <span
      className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-[10.5px] font-bold ${
        styles[status] || styles.PENDING
      }`}
    >
      {status}
    </span>
  );
}

function ChangeRequestCard({
  req,
  indexLabel,
  busyId,
  onApprove,
  onReject,
  canApprove = true,
  canReject = true,
}) {
  const [rejectOpen, setRejectOpen] = useState(false);
  const [rejectReason, setRejectReason] = useState('');
  const [localError, setLocalError] = useState(null);

  const diffs = useMemo(
    () => computeFieldDiffs(req.previous_values, req.proposed_values),
    [req.previous_values, req.proposed_values]
  );

  const isBusy = busyId === req.id;

  const submitReject = async () => {
    if (!rejectReason.trim()) {
      setLocalError('Please provide a brief rejection reason.');
      return;
    }
    setLocalError(null);
    await onReject(req, rejectReason.trim());
    setRejectOpen(false);
    setRejectReason('');
  };

  return (
    <div className="rounded-xl border border-[#e7ebf2] bg-[#fafbfd] p-4 space-y-3">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            {indexLabel && (
              <span className="rounded-md bg-[#1b2e4b] px-2 py-0.5 text-[10px] font-bold text-white">
                {indexLabel}
              </span>
            )}
            <RequestStatusPill status={req.status} />
            <span className="text-xs font-bold text-[#1b2e4b]">
              {req.requester?.full_name || 'Staff'}
            </span>
            <span className="text-[11px] font-semibold text-[#b85478]">
              ({ROLE_LABELS[req.requester?.role] || req.requester?.role || 'Editor'})
            </span>
          </div>
          <p className="mt-1 text-[11px] text-[#64748b]">
            Submitted {formatTimestamp(req.created_at)}
            {req.change_note ? ` • Note: "${req.change_note}"` : ''}
          </p>
        </div>

        {req.status === 'PENDING' && (
          <div className="flex flex-wrap items-center gap-2">
            {canApprove && (
              <button
                type="button"
                disabled={isBusy}
                onClick={() => onApprove(req)}
                className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-3.5 py-2 text-xs font-bold text-white hover:bg-emerald-700 disabled:opacity-50 cursor-pointer"
              >
                <CheckCircle2 className="h-3.5 w-3.5" />
                <span>{isBusy ? 'Applying...' : 'Approve & Apply'}</span>
              </button>
            )}
            {canReject && (
              <button
                type="button"
                disabled={isBusy}
                onClick={() => setRejectOpen((v) => !v)}
                className="inline-flex items-center gap-1.5 rounded-xl border border-rose-200 bg-white px-3 py-2 text-xs font-bold text-rose-700 hover:bg-rose-50 disabled:opacity-50 cursor-pointer"
              >
                <XCircle className="h-3.5 w-3.5" />
                <span>Reject</span>
              </button>
            )}
          </div>
        )}
      </div>

      {/* Field-by-Field Diff */}
      {diffs.length === 0 ? (
        <div className="rounded-lg border border-sky-200 bg-sky-50 px-3 py-2 text-xs text-sky-800">
          Matches current live event values (approving this keeps the live values and marks
          competing pending edits as Superseded).
        </div>
      ) : (
        <div className="space-y-2">
          {diffs.map((d) => (
            <div
              key={d.key}
              className="flex flex-col gap-1.5 rounded-lg border border-[#e7ebf2] bg-white px-3 py-2 text-xs sm:flex-row sm:items-center sm:justify-between"
            >
              <span className="font-bold text-[#1b2e4b] shrink-0 sm:w-36">{d.label}</span>
              <div className="flex flex-wrap items-center gap-2 flex-1">
                <span className="rounded-md bg-rose-50 px-2 py-0.5 text-rose-700 line-through">
                  {d.before}
                </span>
                <ArrowRight className="h-3.5 w-3.5 shrink-0 text-[#8a94a6]" />
                <span className="rounded-md bg-emerald-50 px-2 py-0.5 font-bold text-emerald-800">
                  {d.after}
                </span>
              </div>
            </div>
          ))}
        </div>
      )}

      {req.review_comments && req.status !== 'PENDING' && (
        <p className="text-[11px] text-[#64748b]">
          <strong>Review Note ({req.reviewer?.full_name || 'Reviewer'}):</strong>{' '}
          {req.review_comments}
        </p>
      )}

      {rejectOpen && (
        <div className="rounded-xl border border-rose-200 bg-rose-50/70 p-3">
          {localError && <p className="mb-1.5 text-xs font-semibold text-rose-700">{localError}</p>}
          <textarea
            rows={2}
            value={rejectReason}
            onChange={(e) => setRejectReason(e.target.value)}
            placeholder="Reason for rejecting this proposed change..."
            className="w-full rounded-lg border border-rose-200 bg-white px-3 py-2 text-xs text-[#1b2e4b]"
          />
          <div className="mt-2 flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setRejectOpen(false)}
              className="rounded-lg border border-[#dfe4ed] bg-white px-3 py-1.5 text-xs font-semibold text-[#475569] cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="button"
              disabled={isBusy}
              onClick={submitReject}
              className="rounded-lg bg-rose-600 px-3.5 py-1.5 text-xs font-bold text-white hover:bg-rose-700 disabled:opacity-50 cursor-pointer"
            >
              Confirm Reject
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

export default function ChangeRequestsPanel({
  changeRequests = [],
  loading = false,
  error = null,
  onUpdated,
  canApprove = true,
  canReject = true,
}) {
  const [tab, setTab] = useState('PENDING'); // 'PENDING' | 'HISTORY'
  const [busyId, setBusyId] = useState(null);
  const [actionError, setActionError] = useState(null);
  const [notice, setNotice] = useState(null);

  const pendingGroupedByEvent = useMemo(() => {
    const pending = changeRequests
      .filter((r) => r.status === 'PENDING')
      .sort((a, b) => new Date(a.created_at) - new Date(b.created_at)); // chronological order (#1 PIC -> #2 CEO)

    const groups = new Map();
    for (const req of pending) {
      const existing = groups.get(req.event_id) || {
        eventId: req.event_id,
        eventTitle: req.event?.title || req.proposed_values?.title || 'Event',
        requests: [],
      };
      existing.requests.push(req);
      groups.set(req.event_id, existing);
    }
    return Array.from(groups.values());
  }, [changeRequests]);

  const resolvedHistory = useMemo(
    () => changeRequests.filter((r) => r.status !== 'PENDING'),
    [changeRequests]
  );

  const pendingTotal = useMemo(
    () => changeRequests.filter((r) => r.status === 'PENDING').length,
    [changeRequests]
  );

  const handleApprove = async (req) => {
    if (
      !window.confirm(
        `Approve and apply ${req.requester?.full_name || 'this'}'s change to the live calendar? Any other pending edits on this event will be marked Superseded.`
      )
    ) {
      return;
    }
    setActionError(null);
    setNotice(null);
    setBusyId(req.id);
    try {
      await approveChangeRequest(req.id, 'Approved & applied to live calendar');
      setNotice('Change request approved and published to the live calendar.');
      await onUpdated?.();
    } catch (err) {
      setActionError(err.message);
    } finally {
      setBusyId(null);
    }
  };

  const handleReject = async (req, reason) => {
    setActionError(null);
    setNotice(null);
    setBusyId(req.id);
    try {
      await rejectChangeRequest(req.id, reason);
      setNotice('Change request rejected. The live event remains unchanged.');
      await onUpdated?.();
    } catch (err) {
      setActionError(err.message);
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div className="institutional-card p-6">
      <div className="flex flex-wrap items-start justify-between gap-4 border-b border-[#eef1f6] pb-4">
        <div>
          <p className="text-[11px] font-bold uppercase tracking-[0.14em] text-[#b85478]">
            Change Request Queue
          </p>
          <h2 className="mt-1 text-lg font-extrabold text-[#1b2e4b] flex items-center gap-2">
            <GitCompare className="h-5 w-5 text-[#b85478]" />
            <span>Proposed Event Edits (Side-by-Side Diff)</span>
          </h2>
          <p className="mt-0.5 text-xs text-[#64748b]">
            Every edit by PIC or CEO is tracked chronologically. Approving one applies it to the
            live calendar and supersedes older competing proposals.
          </p>
        </div>

        <div className="inline-flex rounded-xl border border-[#e5e9f0] bg-[#f8f9fc] p-1 text-xs font-bold">
          <button
            type="button"
            onClick={() => setTab('PENDING')}
            className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 transition-colors cursor-pointer ${
              tab === 'PENDING' ? 'bg-[#1b2e4b] text-white' : 'text-[#5f6c80] hover:text-[#1b2e4b]'
            }`}
          >
            <Clock className="h-3.5 w-3.5" />
            <span>Pending ({pendingTotal})</span>
          </button>
          <button
            type="button"
            onClick={() => setTab('HISTORY')}
            className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 transition-colors cursor-pointer ${
              tab === 'HISTORY' ? 'bg-[#1b2e4b] text-white' : 'text-[#5f6c80] hover:text-[#1b2e4b]'
            }`}
          >
            <History className="h-3.5 w-3.5" />
            <span>History ({resolvedHistory.length})</span>
          </button>
        </div>
      </div>

      {(actionError || error) && (
        <div className="mt-4 flex items-start gap-2 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs text-rose-800">
          <AlertCircle className="h-4 w-4 shrink-0 text-rose-600 mt-0.5" />
          <span>{actionError || error}</span>
        </div>
      )}

      {notice && (
        <div className="mt-4 flex items-start gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-xs text-emerald-800">
          <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600 mt-0.5" />
          <span>{notice}</span>
        </div>
      )}

      <div className="mt-5">
        {loading ? (
          <p className="py-8 text-center text-xs text-[#64748b]">Loading change requests...</p>
        ) : tab === 'PENDING' ? (
          pendingGroupedByEvent.length === 0 ? (
            <div className="py-10 text-center">
              <CheckCircle2 className="mx-auto h-8 w-8 text-emerald-500" />
              <p className="mt-2 text-sm font-bold text-[#1b2e4b]">No pending change requests</p>
              <p className="mt-0.5 text-xs text-[#64748b]">
                When PIC or CEO edits a published event, their proposed changes will appear here.
              </p>
            </div>
          ) : (
            <div className="space-y-6">
              {pendingGroupedByEvent.map((group) => (
                <div
                  key={group.eventId}
                  className="rounded-2xl border border-[#dfe4ed] bg-white p-4 sm:p-5 space-y-3"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#eef1f6] pb-3">
                    <div>
                      <p className="text-[10.5px] font-bold uppercase tracking-wider text-[#b85478]">
                        Event ({group.requests.length} pending{' '}
                        {group.requests.length === 1 ? 'proposal' : 'proposals'})
                      </p>
                      <h3 className="text-base font-extrabold text-[#1b2e4b]">
                        {group.eventTitle}
                      </h3>
                    </div>
                    {group.requests.length > 1 && (
                      <span className="rounded-full bg-amber-50 border border-amber-200 px-3 py-1 text-[11px] font-bold text-amber-800">
                        Multiple edits — compare &amp; approve one
                      </span>
                    )}
                  </div>

                  <div className="space-y-3">
                    {group.requests.map((req, idx) => (
                      <ChangeRequestCard
                        key={req.id}
                        req={req}
                        indexLabel={`Edit #${idx + 1}`}
                        canApprove={canApprove}
                        canReject={canReject}
                        busyId={busyId}
                        onApprove={handleApprove}
                        onReject={handleReject}
                      />
                    ))}
                  </div>
                </div>
              ))}
            </div>
          )
        ) : resolvedHistory.length === 0 ? (
          <p className="py-8 text-center text-xs text-[#64748b]">No resolved change requests yet.</p>
        ) : (
          <div className="space-y-3">
            {resolvedHistory.map((req) => (
              <div key={req.id} className="space-y-1">
                <p className="text-xs font-bold text-[#1b2e4b] px-1">
                  {req.event?.title || req.proposed_values?.title || 'Event'}
                </p>
                <ChangeRequestCard
                  req={req}
                  busyId={busyId}
                  onApprove={handleApprove}
                  onReject={handleReject}
                />
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
