import React, { useEffect, useState } from 'react';
import {
  AlertCircle,
  ArrowUpRight,
  Calendar,
  CheckCircle2,
  Clock,
  Globe,
  MapPin,
  X,
  XCircle,
} from 'lucide-react';
import StatusBadge from '../dashboard/StatusBadge';
import { formatFullDateRange, formatTimeInTimeZone } from '../../utils/dateUtils';
import { APP_TIMEZONE } from '../../services/supabase';
import { approveEvent, publishEvent, rejectEvent } from '../../services/eventService';

function formatHistoryDate(iso) {
  return new Intl.DateTimeFormat('en-IN', {
    timeZone: APP_TIMEZONE,
    dateStyle: 'medium',
    timeStyle: 'short',
  }).format(new Date(iso));
}

export default function ApprovalReviewModal({
  event,
  canApproveOrPublish = false,
  canApprove = canApproveOrPublish,
  canPublish = canApproveOrPublish,
  onClose,
  onUpdated,
}) {
  const [comments, setComments] = useState('');
  const [busyAction, setBusyAction] = useState(null); // 'approve' | 'reject' | 'publish'
  const [error, setError] = useState(null);

  // The modal stays mounted between events: never carry a note or error over
  useEffect(() => {
    setComments('');
    setError(null);
  }, [event?.id]);

  if (!event) return null;

  const sortedHistory = [...(event.approvals || [])].sort(
    (a, b) => new Date(b.created_at) - new Date(a.created_at)
  );

  const handleApprove = async () => {
    setError(null);
    setBusyAction('approve');
    try {
      await approveEvent(event.id, comments);
      onUpdated?.();
      onClose();
    } catch (err) {
      setError(err.message || 'Failed to approve event.');
    } finally {
      setBusyAction(null);
    }
  };

  const handleReject = async () => {
    setError(null);
    if (!comments.trim()) {
      setError('A rejection comment is required so the team knows what to revise.');
      return;
    }
    setBusyAction('reject');
    try {
      await rejectEvent(event.id, comments.trim());
      onUpdated?.();
      onClose();
    } catch (err) {
      setError(err.message || 'Failed to reject event.');
    } finally {
      setBusyAction(null);
    }
  };

  const handlePublish = async () => {
    setError(null);
    const ok = window.confirm('Publish this event to the public calendar?');
    if (!ok) return;
    setBusyAction('publish');
    try {
      await publishEvent(event.id);
      onUpdated?.();
      onClose();
    } catch (err) {
      setError(err.message || 'Failed to publish event.');
    } finally {
      setBusyAction(null);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#1b2e4b]/40 p-4 backdrop-blur-[1px]"
      role="dialog"
      aria-modal="true"
      aria-label="Event Details and Approval Review"
    >
      <div className="institutional-card relative max-h-[90vh] w-full max-w-2xl overflow-y-auto p-6 sm:p-7">
        {/* Header */}
        <div className="flex items-start justify-between gap-4 border-b border-[#eef1f6] pb-4">
          <div>
            <div className="flex items-center gap-2">
              <span className="text-[11px] font-bold uppercase tracking-[0.14em] text-[#b85478]">
                {event.category || 'EVENT'}
              </span>
              <StatusBadge status={event.status} />
            </div>
            <h2 className="mt-1.5 text-xl font-extrabold text-[#1b2e4b]">{event.title}</h2>
            <p className="mt-0.5 text-xs text-[#64748b]">
              Created by {event.creator?.full_name || 'Unknown'}
              {event.organizer ? ` • Organizer: ${event.organizer}` : ''}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close modal"
            className="rounded-xl p-1.5 text-[#64748b] hover:bg-[#f3f5fa] cursor-pointer"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Event Banner */}
        {event.banner_url && (
          <div className="mt-4 overflow-hidden rounded-xl border border-[#eaedf3]">
            <img
              src={event.banner_url}
              alt={`${event.title} banner`}
              className="max-h-56 w-full object-cover"
            />
          </div>
        )}

        {/* Details */}
        <div className="mt-5 grid grid-cols-1 gap-3 rounded-xl bg-[#f8f9fc] p-4 text-xs sm:grid-cols-2">
          <div className="flex items-start gap-2 text-[#334155]">
            <Calendar className="h-4 w-4 shrink-0 text-[#b85478] mt-0.5" />
            <div>
              <p className="font-semibold text-[#1b2e4b]">Dates (IST)</p>
              <p>{formatFullDateRange(event)}</p>
            </div>
          </div>
          <div className="flex items-start gap-2 text-[#334155]">
            <Clock className="h-4 w-4 shrink-0 text-[#b85478] mt-0.5" />
            <div>
              <p className="font-semibold text-[#1b2e4b]">Time</p>
              <p>
                {formatTimeInTimeZone(event.start_date)} – {formatTimeInTimeZone(event.end_date)}
              </p>
            </div>
          </div>
          <div className="flex items-start gap-2 text-[#334155] sm:col-span-2">
            <MapPin className="h-4 w-4 shrink-0 text-[#b85478] mt-0.5" />
            <div>
              <p className="font-semibold text-[#1b2e4b]">Location</p>
              <p>{event.location || 'Not specified'}</p>
            </div>
          </div>
        </div>

        {event.description && (
          <div className="mt-4">
            <p className="text-[11px] font-bold uppercase tracking-wider text-[#8a94a6]">
              Description
            </p>
            <p className="mt-1 whitespace-pre-line text-xs leading-relaxed text-[#475569]">
              {event.description}
            </p>
          </div>
        )}

        {/* External Links */}
        {(event.registration_url || event.event_page_url) && (
          <div className="mt-4 flex flex-wrap gap-3">
            {event.registration_url && (
              <a
                href={event.registration_url}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 rounded-lg border border-[#eddbe3] px-3 py-1.5 text-xs font-semibold text-[#b85478] hover:bg-[#fdf5f8]"
              >
                <span>Registration Link</span>
                <ArrowUpRight className="h-3.5 w-3.5" />
              </a>
            )}
            {event.event_page_url && (
              <a
                href={event.event_page_url}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 rounded-lg border border-[#dfe4ed] px-3 py-1.5 text-xs font-semibold text-[#1b2e4b] hover:bg-[#f3f5fa]"
              >
                <span>Event Page</span>
                <ArrowUpRight className="h-3.5 w-3.5" />
              </a>
            )}
          </div>
        )}

        {error && (
          <div className="mt-6 flex items-start gap-2 rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-800">
            <AlertCircle className="h-4 w-4 shrink-0 text-rose-600 mt-0.5" />
            <span>{error}</span>
          </div>
        )}

        {/* Reviewer Decision Controls (strictly read-only content) */}
        {canApprove && event.status === 'PENDING_APPROVAL' && (
          <div className="mt-6 rounded-xl border border-[#e5e9f0] bg-[#fafbfd] p-4">
            <p className="text-xs font-bold text-[#1b2e4b]">Approval Decision</p>
            <p className="mt-0.5 text-[11px] text-[#64748b]">
              Comments are optional for approval and required for rejection.
            </p>

            <textarea
              rows={3}
              value={comments}
              onChange={(e) => setComments(e.target.value)}
              placeholder="Enter approval note or required rejection feedback..."
              className="mt-3 w-full rounded-xl border border-[#dfe4ed] bg-white px-3 py-2 text-xs text-[#1b2e4b] focus:border-[#1b2e4b] focus:outline-none"
            />

            <div className="mt-3 flex flex-wrap justify-end gap-2.5">
              <button
                type="button"
                disabled={Boolean(busyAction)}
                onClick={handleReject}
                className="inline-flex items-center gap-1.5 rounded-xl border border-rose-200 bg-white px-4 py-2 text-xs font-semibold text-rose-700 hover:bg-rose-50 disabled:opacity-60 cursor-pointer"
              >
                <XCircle className="h-4 w-4" />
                <span>{busyAction === 'reject' ? 'Rejecting...' : 'Reject Event'}</span>
              </button>

              <button
                type="button"
                disabled={Boolean(busyAction)}
                onClick={handleApprove}
                className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-4 py-2 text-xs font-semibold text-white hover:bg-emerald-700 disabled:opacity-60 cursor-pointer"
              >
                <CheckCircle2 className="h-4 w-4" />
                <span>{busyAction === 'approve' ? 'Approving...' : 'Approve Event'}</span>
              </button>
            </div>
          </div>
        )}

        {canPublish && event.status === 'APPROVED' && (
          <div className="mt-6 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-sky-200 bg-sky-50 px-4 py-3.5">
            <div>
              <p className="text-xs font-bold text-[#1b2e4b]">Ready for Public Calendar</p>
              <p className="text-[11px] text-[#475569]">
                Publishing makes this event immediately visible on the public institutional calendar.
              </p>
            </div>
            <button
              type="button"
              disabled={Boolean(busyAction)}
              onClick={handlePublish}
              className="inline-flex items-center gap-1.5 rounded-xl bg-[#1b2e4b] px-4 py-2 text-xs font-semibold text-white hover:bg-[#2c4368] disabled:opacity-60 cursor-pointer"
            >
              <Globe className="h-4 w-4" />
              <span>{busyAction === 'publish' ? 'Publishing...' : 'Publish Event'}</span>
            </button>
          </div>
        )}

        {/* Approval History */}
        <div className="mt-6 border-t border-[#eef1f6] pt-4">
          <p className="text-[11px] font-bold uppercase tracking-wider text-[#8a94a6]">
            Approval History ({sortedHistory.length})
          </p>
          {sortedHistory.length === 0 ? (
            <p className="mt-2 text-xs text-[#64748b]">No approval decisions recorded yet.</p>
          ) : (
            <ul className="mt-2.5 space-y-2.5">
              {sortedHistory.map((item) => (
                <li
                  key={item.id}
                  className="rounded-xl border border-[#eef1f6] bg-[#fafbfd] px-3.5 py-2.5 text-xs"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span
                      className={`font-bold ${
                        item.action === 'APPROVED' ? 'text-emerald-700' : 'text-rose-700'
                      }`}
                    >
                      {item.action}
                    </span>
                    <span className="text-[11px] text-[#64748b]">
                      {item.reviewer?.full_name || 'Reviewer'} • {formatHistoryDate(item.created_at)}
                    </span>
                  </div>
                  {item.comments && (
                    <p className="mt-1 text-[#475569]">{item.comments}</p>
                  )}
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>
    </div>
  );
}
