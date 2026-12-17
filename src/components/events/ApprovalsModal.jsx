import React, { useState } from 'react';
import { ArrowRight, Check, Undo2, X } from 'lucide-react';
import {
  approveChangeRequest,
  approveEvent,
  publishEvent,
  rejectChangeRequest,
  rejectEvent,
} from '../../services/eventService';
import { formatFullDateRange, formatTimeInTimeZone } from '../../utils/dateUtils';
import { computeFieldDiffs } from './ChangeRequestsPanel';

function ApprovalItem({ kind, title, by, children, approveLabel, onApprove, onSendBack }) {
  const [busy, setBusy] = useState(false);
  const [asking, setAsking] = useState(false);
  const [reason, setReason] = useState('');
  const [error, setError] = useState(null);

  const run = async (action) => {
    setError(null);
    setBusy(true);
    try {
      await action();
    } catch (err) {
      setError(err.message || 'Something went wrong. Please try again.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <li className="rounded-2xl border border-[#e7ebf2] p-4">
      <p className="text-[11px] font-bold text-[#b85478]">{kind}</p>
      <h3 className="text-base font-extrabold text-[#1b2e4b] break-words">{title}</h3>
      {by && <p className="text-xs text-[#64748b]">From {by}</p>}
      <div className="mt-2 space-y-1 text-sm text-[#475569]">{children}</div>

      {error && (
        <p role="alert" className="mt-3 rounded-lg bg-rose-50 px-3 py-2 text-xs text-rose-800">
          {error}
        </p>
      )}

      {asking ? (
        <form
          className="mt-3 space-y-2"
          onSubmit={(e) => {
            e.preventDefault();
            if (reason.trim()) run(() => onSendBack(reason.trim()));
          }}
        >
          <input
            type="text"
            required
            autoFocus
            value={reason}
            onChange={(e) => setReason(e.target.value)}
            placeholder="What needs to change?"
            aria-label="What needs to change?"
            className="w-full rounded-xl border border-[#dfe4ed] px-3 py-2.5 text-sm text-[#1b2e4b]"
          />
          <div className="flex gap-2">
            <button
              type="submit"
              disabled={busy}
              className="rounded-xl bg-rose-600 px-4 py-2 text-sm font-bold text-white disabled:opacity-60 cursor-pointer"
            >
              Send back
            </button>
            <button
              type="button"
              onClick={() => setAsking(false)}
              className="rounded-xl px-3 py-2 text-sm font-semibold text-[#475569] cursor-pointer"
            >
              Cancel
            </button>
          </div>
        </form>
      ) : (
        <div className="mt-3 flex flex-wrap gap-2">
          {onApprove && (
            <button
              type="button"
              disabled={busy}
              onClick={() => run(onApprove)}
              className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-700 px-4 py-2 text-sm font-bold text-white hover:bg-emerald-800 disabled:opacity-60 cursor-pointer"
            >
              <Check className="h-4 w-4" />
              {busy ? 'Please wait...' : approveLabel}
            </button>
          )}
          {onSendBack && (
            <button
              type="button"
              disabled={busy}
              onClick={() => setAsking(true)}
              className="inline-flex items-center gap-1.5 rounded-xl border border-[#dfe4ed] px-4 py-2 text-sm font-semibold text-[#475569] hover:bg-[#f3f5fa] disabled:opacity-60 cursor-pointer"
            >
              <Undo2 className="h-4 w-4" />
              Send back
            </button>
          )}
        </div>
      )}
    </li>
  );
}

/** Everything waiting for a decision, or just one event's when opened from its card. */
export default function ApprovalsModal({
  title = 'Approvals',
  events,
  changeRequests,
  canApprove = false,
  canPublish = false,
  onClose,
  onUpdated,
}) {
  const refreshAfter = async (action) => {
    try {
      await action();
    } finally {
      // Also after a failure: someone else may have handled it already
      await onUpdated();
    }
  };

  const acceptEvent = (ev) =>
    refreshAfter(() => (canPublish ? publishEvent(ev.id) : approveEvent(ev.id)));
  const canDecide = canApprove || canPublish;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#1b2e4b]/40 p-4"
      role="dialog"
      aria-modal="true"
      aria-label={title}
    >
      <div className="institutional-card max-h-[90vh] w-full max-w-xl overflow-y-auto p-5 sm:p-7">
        <div className="mb-4 flex items-center justify-between gap-4">
          <h2 className="text-xl font-extrabold text-[#1b2e4b]">{title}</h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="rounded-xl p-1.5 text-[#64748b] hover:bg-[#f3f5fa] cursor-pointer"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {events.length + changeRequests.length === 0 ? (
          <p className="py-10 text-center text-sm text-[#64748b]">
            Nothing is waiting for approval.
          </p>
        ) : (
          <ul className="space-y-3">
            {events.map((ev) => (
              <ApprovalItem
                key={ev.id}
                kind="New event"
                title={ev.title}
                by={ev.creator?.full_name}
                approveLabel={canPublish ? 'Publish' : 'Approve'}
                onApprove={() => acceptEvent(ev)}
                onSendBack={
                  canDecide && ev.status === 'PENDING_APPROVAL'
                    ? (reason) => refreshAfter(() => rejectEvent(ev.id, reason))
                    : null
                }
              >
                <p>
                  {formatFullDateRange(ev)}, {formatTimeInTimeZone(ev.start_date)}
                </p>
                {ev.location && <p>{ev.location}</p>}
                {ev.description && <p className="whitespace-pre-line">{ev.description}</p>}
                {(ev.notifications || []).map((n) => (
                  <p key={n.id}>
                    <strong>{n.recipient_name}</strong>
                    {n.duty ? `: ${n.duty}` : ''}
                  </p>
                ))}
              </ApprovalItem>
            ))}

            {changeRequests.map((req) => (
              <ApprovalItem
                key={req.id}
                kind="Change to an event"
                title={req.event?.title || req.previous_values?.title || 'Event'}
                by={req.requester?.full_name}
                approveLabel="Publish change"
                onApprove={
                  canPublish
                    ? () => refreshAfter(() => approveChangeRequest(req.id))
                    : null
                }
                onSendBack={
                  canDecide
                    ? (reason) => refreshAfter(() => rejectChangeRequest(req.id, reason))
                    : null
                }
              >
                {computeFieldDiffs(req.previous_values, req.proposed_values).map((d) => (
                  <p key={d.key} className="break-words">
                    <strong>{d.label}:</strong>{' '}
                    <span className="text-[#64748b] line-through">{d.before}</span>{' '}
                    <ArrowRight className="inline h-3.5 w-3.5" aria-label="changes to" />{' '}
                    <span className="font-semibold text-[#1b2e4b]">{d.after}</span>
                  </p>
                ))}
                {req.change_note && <p>&ldquo;{req.change_note}&rdquo;</p>}
              </ApprovalItem>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}
